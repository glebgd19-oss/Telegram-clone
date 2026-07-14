import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

// ============================================================
// WebRTC + Supabase Realtime (broadcast) как сигнальный сервер
//
// Архитектура:
// 1. Медиапотоки (аудио/видео) идут НАПРЯМУЮ между браузерами (P2P).
// 2. Сигналинг (обмен SDP offer/answer и ICE-кандидатами) — через
//    Supabase Realtime Broadcast (канал `call:<chatId>`), без своего сервера.
// 3. STUN-серверы Google помогают узнать публичный IP за NAT.
//    Для строгих NAT в проде нужен TURN (например, бесплатный тариф metered.ca).
// ============================================================

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    // TURN для надёжности (зарегистрируйтесь на metered.ca и вставьте свои данные):
    // { urls: 'turn:a.relay.metered.ca:80', username: '...', credential: '...' },
  ],
}

export function useWebRTC({ call, user, remoteUserId, onEnded }) {
  const [status, setStatus] = useState(call.role === 'caller' ? 'calling' : 'incoming')
  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const pcRef = useRef(null)
  const channelRef = useRef(null)
  const localStreamRef = useRef(null)

  // Отправка сигнального сообщения через Supabase Broadcast
  function sendSignal(event, payload) {
    channelRef.current?.send({ type: 'broadcast', event, payload })
  }

  async function getLocalStream() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: call.mode === 'video',
    })
    localStreamRef.current = stream
    if (localVideoRef.current) localVideoRef.current.srcObject = stream
    return stream
  }

  function createPeerConnection(stream) {
    const pc = new RTCPeerConnection(ICE_SERVERS)
    pcRef.current = pc

    // Добавляем свои треки (микрофон/камера)
    stream.getTracks().forEach((track) => pc.addTrack(track, stream))

    // Получаем удалённый поток
    pc.ontrack = (event) => {
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0]
    }

    // Каждый найденный ICE-кандидат отправляем собеседнику
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal('ice-candidate', { candidate: event.candidate, from: user.id })
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setStatus('connected')
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        hangUp(false)
      }
    }
    return pc
  }

  async function hangUp(notify = true) {
    if (notify) sendSignal('hang-up', { from: user.id })
    pcRef.current?.close()
    localStreamRef.current?.getTracks().forEach((t) => t.stop())
    onEnded()
  }

  useEffect(() => {
    // Канал сигналинга — общий для обоих участников звонка
    const channel = supabase.channel(`call:${call.chatId}`)
    channelRef.current = channel

    channel
      // Собеседник прислал answer (мы — звонящий)
      .on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (payload.from === user.id) return
        await pcRef.current?.setRemoteDescription(new RTCSessionDescription(payload.answer))
      })
      // Пришёл ICE-кандидат от собеседника
      .on('broadcast', { event: 'ice-candidate' }, async ({ payload }) => {
        if (payload.from === user.id) return
        try {
          await pcRef.current?.addIceCandidate(new RTCIceCandidate(payload.candidate))
        } catch (err) {
          console.warn('ICE error:', err)
        }
      })
      // Собеседник положил трубку
      .on('broadcast', { event: 'hang-up' }, ({ payload }) => {
        if (payload.from !== user.id) hangUp(false)
      })
      .subscribe(async (subStatus) => {
        if (subStatus !== 'SUBSCRIBED') return

        // ===== СЦЕНАРИЙ ЗВОНЯЩЕГО =====
        if (call.role === 'caller') {
          const stream = await getLocalStream()
          const pc = createPeerConnection(stream)
          const offer = await pc.createOffer()
          await pc.setLocalDescription(offer)

          // Отправляем offer в ЛИЧНЫЙ канал собеседника — у него зазвонит модалка
          const inviteChannel = supabase.channel(`incoming-calls:${remoteUserId}`)
          inviteChannel.subscribe((s) => {
            if (s === 'SUBSCRIBED') {
              inviteChannel.send({
                type: 'broadcast',
                event: 'call-offer',
                payload: {
                  chatId: call.chatId,
                  mode: call.mode,
                  offer,
                  fromUsername: user.email,
                },
              })
            }
          })
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // ===== СЦЕНАРИЙ ПРИНИМАЮЩЕГО: вызывается по кнопке «Принять» =====
  async function acceptCall() {
    setStatus('connecting')
    const stream = await getLocalStream()
    const pc = createPeerConnection(stream)
    await pc.setRemoteDescription(new RTCSessionDescription(call.offer))
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    sendSignal('answer', { answer, from: user.id })
  }

  function toggleMute() {
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !t.enabled))
  }

  function toggleCamera() {
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !t.enabled))
  }

  return {
    status,
    localVideoRef,
    remoteVideoRef,
    acceptCall,
    hangUp,
    toggleMute,
    toggleCamera,
  }
}
