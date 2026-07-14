import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import ChatList from './ChatList'
import ChatWindow from './ChatWindow'
import NewChatModal from './NewChatModal'
import CallModal from '../Call/CallModal'

// Главный экран мессенджера: слева список чатов, справа окно сообщений.
export default function Messenger() {
  const { user, profile } = useAuth()
  const [chats, setChats] = useState([])
  const [activeChat, setActiveChat] = useState(null)
  const [showNewChat, setShowNewChat] = useState(false)
  // Состояние звонка: null | { chatId, mode: 'audio'|'video', role: 'caller'|'callee', offer? }
  const [call, setCall] = useState(null)

  async function loadChats() {
    // Берём чаты текущего пользователя + участников и последнее сообщение
    const { data, error } = await supabase
      .from('chats')
      .select(`
        id, name, is_group, created_at,
        chat_members ( user_id, profiles ( id, username, avatar_url ) ),
        messages ( id, content, created_at, sender_id )
      `)
      .order('created_at', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' })
    if (!error) setChats(data ?? [])
  }

  useEffect(() => {
    loadChats()
  }, [user.id])

  // Глобальный канал входящих звонков: каждый пользователь слушает свой канал
  useEffect(() => {
    const channel = supabase.channel(`incoming-calls:${user.id}`)
    channel
      .on('broadcast', { event: 'call-offer' }, ({ payload }) => {
        // Входящий звонок — показываем модалку принятия
        setCall({
          chatId: payload.chatId,
          mode: payload.mode,
          role: 'callee',
          offer: payload.offer,
          fromUsername: payload.fromUsername,
        })
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [user.id])

  function startCall(chat, mode) {
    setCall({ chatId: chat.id, mode, role: 'caller', chat })
  }

  return (
    <div className="messenger">
      <aside className="sidebar">
        <header className="sidebar-header">
          <Link to="/profile" className="me">
            <div className="avatar">{profile?.username?.[0]?.toUpperCase() ?? '?'}</div>
            <span>{profile?.username}</span>
          </Link>
          <button className="icon-btn" title="Новый чат" onClick={() => setShowNewChat(true)}>
            ✏️
          </button>
        </header>
        <ChatList
          chats={chats}
          currentUserId={user.id}
          activeChatId={activeChat?.id}
          onSelect={setActiveChat}
        />
      </aside>

      <main className="chat-area">
        {activeChat ? (
          <ChatWindow
            key={activeChat.id}
            chat={activeChat}
            onStartCall={(mode) => startCall(activeChat, mode)}
          />
        ) : (
          <div className="center muted">Выберите чат, чтобы начать общение</div>
        )}
      </main>

      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onCreated={(chat) => {
            setShowNewChat(false)
            loadChats().then(() => setActiveChat(chat))
          }}
        />
      )}

      {call && <CallModal call={call} onEnd={() => setCall(null)} />}
    </div>
  )
}
