# ЧАСТЬ 2: Реализация функционала

Весь код уже лежит в `src/` — здесь разбор, как он работает и куда смотреть.

---

## 2.1 Система пользователей (регистрация, JWT, профиль)

### Как работает JWT в Supabase
- При `signUp` / `signInWithPassword` Supabase выдаёт **access token (JWT)** + **refresh token**.
- SDK сам хранит их в `localStorage` и обновляет (`autoRefreshToken: true`) — вручную с токенами работать не нужно.
- Каждый запрос к БД идёт с JWT, и PostgreSQL через `auth.uid()` знает, кто спрашивает → работают RLS-политики.

### Файлы
| Файл | Что делает |
|---|---|
| `src/context/AuthContext.jsx` | Провайдер: следит за сессией (`onAuthStateChange`), подгружает профиль, отдаёт `signUp/signIn/signOut` |
| `src/components/Auth/Register.jsx` | Регистрация. `username` передаётся в `options.data` → триггер в БД создаёт строку в `profiles` |
| `src/components/Auth/Login.jsx` | Вход по email+паролю |
| `src/components/Auth/Profile.jsx` | Редактирование username / bio / аватара (`update` по таблице `profiles`) |
| `src/App.jsx` | Компонент `Protected` — редирект на `/login`, если сессии нет |

Ключевой фрагмент регистрации:
```js
supabase.auth.signUp({
  email,
  password,
  options: { data: { username } }, // попадёт в raw_user_meta_data
})
```

---

## 2.2 Чаты в реальном времени

### Файлы
| Файл | Что делает |
|---|---|
| `src/components/Chat/Messenger.jsx` | Каркас: загрузка списка чатов (join с участниками и последним сообщением), выбор активного чата |
| `src/components/Chat/ChatList.jsx` | Левая колонка: название чата (username собеседника для личных), последнее сообщение |
| `src/components/Chat/ChatWindow.jsx` | Окно сообщений: история + **realtime-подписка** + отправка |
| `src/components/Chat/NewChatModal.jsx` | Создание личного чата по username |

### Realtime-подписка (сердце чата)
В `ChatWindow.jsx` — подписка на INSERT в `messages` только для текущего чата:
```js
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
      setMessages((prev) => [...prev, payload.new])
    }
  )
  .subscribe()

// при размонтировании обязательно:
return () => supabase.removeChannel(channel)
```
Отправка сообщения — обычный `insert`; собеседнику оно прилетит по WebSocket, а вам вернётся тем же событием (в коде есть защита от дублей по `id`).

> Чтобы это работало, таблица `messages` должна быть в публикации `supabase_realtime` — это уже сделано в `schema.sql`.

### Как проверить
Откройте приложение в двух браузерах (или обычное + инкогнито) под двумя аккаунтами, создайте чат и пишите — сообщения появляются мгновенно без перезагрузки.

---

## 2.3 Звонки (WebRTC)

### Архитектура
1. **Медиапотоки идут P2P** — напрямую между браузерами, Supabase их не видит и не тарифицирует.
2. **Сигналинг** (обмен служебными данными для установки соединения) — через **Supabase Realtime Broadcast**: это простые WebSocket-сообщения «все подписчики канала получают payload». Отдельный сигнальный сервер не нужен.
3. **Каналы:**
   - `incoming-calls:<userId>` — личный канал каждого пользователя; сюда прилетает `call-offer` (входящий звонок).
   - `call:<chatId>` — канал конкретного звонка; в нём ходят `answer`, `ice-candidate`, `hang-up`.
4. **STUN** (`stun.l.google.com:19302`) помогает узнать публичный IP за NAT. Для симметричных NAT/корпоративных сетей добавьте **TURN** (бесплатный тариф на metered.ca) в `ICE_SERVERS` в `src/hooks/useWebRTC.js`.

### Последовательность звонка
```
Звонящий (A)                              Принимающий (B)
────────────                              ───────────────
getUserMedia (камера/микрофон)
RTCPeerConnection + addTrack
createOffer → setLocalDescription
─── broadcast 'call-offer' ──────────────► модалка «Входящий звонок»
                                          [Принять]: getUserMedia
                                          setRemoteDescription(offer)
                                          createAnswer → setLocalDescription
setRemoteDescription(answer) ◄──────────── broadcast 'answer'
─── broadcast 'ice-candidate' ◄══════════► (обмен кандидатами, много раз)
        соединение установлено — медиа течёт P2P (pc.ontrack)
─── broadcast 'hang-up' ─────────────────► закрытие соединения
```

### Файлы
| Файл | Что делает |
|---|---|
| `src/hooks/useWebRTC.js` | Вся логика: `RTCPeerConnection`, getUserMedia, offer/answer, ICE, hang-up, mute/камера |
| `src/components/Call/CallModal.jsx` | UI звонка: видео-элементы, «Принять/Завершить», микрофон/камера |
| `src/components/Chat/Messenger.jsx` | Глобальная подписка на `incoming-calls:<userId>` — показывает входящий звонок из любого места приложения |

Голосовой звонок отличается от видео одним флагом: `getUserMedia({ audio: true, video: mode === 'video' })`.

### Ограничения базовой версии (честно, как senior)
- Звонки 1-на-1 (для групповых нужен SFU, например LiveKit — у него есть free tier).
- Без TURN-сервера звонок может не соединиться за строгим NAT (~10–15% случаев).
- WebRTC требует **HTTPS** — GitHub Pages его даёт из коробки, локально работает на `localhost`.

➡️ Далее: **ЧАСТЬ 3 — Хостинг и деплой** (`CHAST-3-hosting-i-deploy.md`).
