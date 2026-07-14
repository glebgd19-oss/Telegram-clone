import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

// Создание личного чата по username собеседника
export default function NewChatModal({ onClose, onCreated }) {
  const { user } = useAuth()
  const [username, setUsername] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleCreate(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    // 1. Ищем пользователя по username
    const { data: other, error: findErr } = await supabase
      .from('profiles')
      .select('id, username')
      .eq('username', username.trim().toLowerCase())
      .single()

    if (findErr || !other) {
      setBusy(false)
      return setError('Пользователь не найден')
    }
    if (other.id === user.id) {
      setBusy(false)
      return setError('Нельзя создать чат с самим собой')
    }

    // 2. Создаём чат
    const { data: chat, error: chatErr } = await supabase
      .from('chats')
      .insert({ is_group: false, created_by: user.id })
      .select()
      .single()
    if (chatErr) {
      setBusy(false)
      return setError(chatErr.message)
    }

    // 3. Добавляем обоих участников
    const { error: memErr } = await supabase.from('chat_members').insert([
      { chat_id: chat.id, user_id: user.id },
      { chat_id: chat.id, user_id: other.id },
    ])
    setBusy(false)
    if (memErr) return setError(memErr.message)

    onCreated(chat)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
        <h2>Новый чат</h2>
        <input
          placeholder="Username собеседника"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
          required
        />
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>Отмена</button>
          <button type="submit" disabled={busy}>{busy ? 'Создаём...' : 'Создать'}</button>
        </div>
      </form>
    </div>
  )
}
