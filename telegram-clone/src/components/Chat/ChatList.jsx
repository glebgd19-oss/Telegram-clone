// Список чатов (левая колонка, как в Telegram)
export default function ChatList({ chats, currentUserId, activeChatId, onSelect }) {
  // Имя чата: для личного чата — username собеседника, для группы — название
  function chatTitle(chat) {
    if (chat.is_group) return chat.name ?? 'Группа'
    const other = chat.chat_members.find((m) => m.user_id !== currentUserId)
    return other?.profiles?.username ?? 'Чат'
  }

  function lastMessage(chat) {
    const msg = chat.messages?.[0]
    if (!msg) return 'Нет сообщений'
    return msg.content.length > 40 ? msg.content.slice(0, 40) + '…' : msg.content
  }

  if (!chats.length) {
    return <div className="muted pad">Чатов пока нет. Нажмите ✏️, чтобы создать.</div>
  }

  return (
    <ul className="chat-list">
      {chats.map((chat) => (
        <li
          key={chat.id}
          className={chat.id === activeChatId ? 'chat-item active' : 'chat-item'}
          onClick={() => onSelect(chat)}
        >
          <div className="avatar">{chatTitle(chat)[0]?.toUpperCase()}</div>
          <div className="chat-item-body">
            <div className="chat-item-title">{chatTitle(chat)}</div>
            <div className="chat-item-last muted">{lastMessage(chat)}</div>
          </div>
        </li>
      ))}
    </ul>
  )
}
