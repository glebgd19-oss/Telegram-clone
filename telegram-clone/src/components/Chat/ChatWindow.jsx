import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

// Окно сообщений + realtime-подписка на новые сообщения через Supabase Realtime
export default function ChatWindow({ chat, onStartCall }) {
  const { user } = useAuth()
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [profilesById, setProfilesById] = useState(new Map())
  const bottomRef = useRef(null)

  const title = chat.is_group
    ? chat.name
    : chat.chat_members.find((m) => m.user_id !== user.id)?.profiles?.username ?? 'Чат'

  // 1) Загрузка истории сообщений
  useEffect(() => {
    const map = new Map(chat.chat_members.map((m) => [m.user_id, m.profiles]))
    setProfilesById(map)

    supabase
      .from('messages')
      .select('*')
      .eq('chat_id', chat.id)
      .order('created_at', { ascending: true })
      .limit(200)
      .then(({ data }) => setMessages(data ?? []))
  }, [chat.id])

  // 2) REALTIME: подписка на INSERT в таблице messages для этого чата.
  // Новые сообщения появляются без перезагрузки страницы.
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${chat.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `chat_id=eq.${chat.id}`,
        },
        (payload) => {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]
          )
        }
      )
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [chat.id])

  // Автоскролл вниз
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  async function sendMessage(e) {
    e.preventDefault()
    const content = text.trim()
    if (!content) return
    setText('')
    const { error } = await supabase.from('messages').insert({
      chat_id: chat.id,
      sender_id: user.id,
      content,
    })
    if (error) alert('Ошибка отправки: ' + error.message)
  }

  return (
    <div className="chat-window">
      <header className="chat-header">
        <div className="chat-header-title">{title}</div>
        <div className="chat-header-actions">
          <button className="icon-btn" title="Голосовой звонок" onClick={() => onStartCall('audio')}>
            📞
          </button>
          <button className="icon-btn" title="Видеозвонок" onClick={() => onStartCall('video')}>
            🎥
          </button>
        </div>
      </header>

      <div className="messages">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={msg.sender_id === user.id ? 'bubble mine' : 'bubble'}
          >
            {msg.sender_id !== user.id && chat.is_group && (
              <div className="bubble-author">
                {profilesById.get(msg.sender_id)?.username ?? '…'}
              </div>
            )}
            <div>{msg.content}</div>
            <div className="bubble-time">
              {new Date(msg.created_at).toLocaleTimeString('ru-RU', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form className="composer" onSubmit={sendMessage}>
        <input
          placeholder="Написать сообщение..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit">➤</button>
      </form>
    </div>
  )
}
