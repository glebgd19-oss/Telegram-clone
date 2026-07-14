import { useAuth } from '../../context/AuthContext'
import { useWebRTC } from '../../hooks/useWebRTC'

// Модальное окно звонка (голос / видео)
export default function CallModal({ call, onEnd }) {
  const { user } = useAuth()

  // Для звонящего определяем ID собеседника из состава чата
  const remoteUserId =
    call.role === 'caller'
      ? call.chat?.chat_members?.find((m) => m.user_id !== user.id)?.user_id
      : null

  const rtc = useWebRTC({ call, user, remoteUserId, onEnded: onEnd })

  return (
    <div className="call-overlay">
      <div className="call-box">
        <h2>
          {call.mode === 'video' ? 'Видеозвонок' : 'Голосовой звонок'}
          {call.fromUsername ? ` от ${call.fromUsername}` : ''}
        </h2>
        <p className="muted">
          {rtc.status === 'calling' && 'Вызываем…'}
          {rtc.status === 'incoming' && 'Входящий звонок'}
          {rtc.status === 'connecting' && 'Соединение…'}
          {rtc.status === 'connected' && 'На связи'}
        </p>

        <div className="videos">
          <video ref={rtc.remoteVideoRef} autoPlay playsInline className="video-remote" />
          <video ref={rtc.localVideoRef} autoPlay playsInline muted className="video-local" />
        </div>

        <div className="call-actions">
          {rtc.status === 'incoming' && (
            <button className="accept" onClick={rtc.acceptCall}>Принять</button>
          )}
          <button className="icon-btn" onClick={rtc.toggleMute} title="Микрофон вкл/выкл">🎙️</button>
          {call.mode === 'video' && (
            <button className="icon-btn" onClick={rtc.toggleCamera} title="Камера вкл/выкл">📷</button>
          )}
          <button className="reject" onClick={() => rtc.hangUp(true)}>Завершить</button>
        </div>
      </div>
    </div>
  )
}
