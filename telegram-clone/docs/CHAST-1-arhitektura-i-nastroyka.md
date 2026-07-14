# ЧАСТЬ 1: Архитектура и настройка проекта

## 1.1 Стек технологий

| Слой | Технология | Почему |
|---|---|---|
| Фронтенд | **React 18 + Vite** | Быстрая сборка, HMR, статический бандл — идеально для GitHub Pages |
| Роутинг | **react-router-dom (HashRouter)** | HashRouter не требует SPA-fallback на сервере — критично для GitHub Pages |
| BaaS (бэкенд) | **Supabase (Free Tier)** | PostgreSQL + Auth (JWT) + Realtime (WebSocket) + Storage — всё бесплатно до лимитов |
| Авторизация | **Supabase Auth** | Готовые JWT access/refresh токены, email+password из коробки |
| Realtime-чаты | **Supabase Realtime (postgres_changes)** | Подписка на INSERT в таблицу messages — сообщения приходят без перезагрузки |
| Звонки | **WebRTC + Supabase Realtime Broadcast** | Медиапотоки P2P между браузерами; Broadcast-канал выступает бесплатным сигнальным сервером |
| NAT traversal | **STUN (Google) + опционально TURN (metered.ca free)** | STUN бесплатен; TURN нужен для строгих NAT |
| Хостинг | **GitHub Pages + GitHub Actions** | Бесплатный статический хостинг с автодеплоем |

### Общая схема архитектуры

```
┌─────────────────┐         ┌─────────────────┐
│  Браузер A       │ WebRTC  │  Браузер B       │
│  (GitHub Pages)  │◄═══════►│  (GitHub Pages)  │   медиапотоки P2P
└────────┬────────┘         └────────┬────────┘
         │  HTTPS / WebSocket        │
         ▼                           ▼
┌──────────────────────────────────────────────┐
│                 SUPABASE                     │
│  • Auth (JWT)      — регистрация/вход        │
│  • PostgreSQL      — profiles/chats/messages │
│  • Realtime        — новые сообщения (CDC)   │
│  • Realtime Broadcast — сигналинг звонков    │
│    (SDP offer/answer, ICE-кандидаты)         │
└──────────────────────────────────────────────┘
```

## 1.2 Инициализация проекта (пошагово)

> В этом архиве проект уже собран — шаги ниже нужны, если создаёте с нуля, либо просто выполните шаг 5.

1. Установите Node.js 20+ (`node -v` для проверки).
2. Создайте проект Vite:
   ```bash
   npm create vite@latest telegram-clone -- --template react
   cd telegram-clone
   ```
3. Установите зависимости:
   ```bash
   npm install @supabase/supabase-js react-router-dom
   npm install -D gh-pages
   ```
4. Структура папок (создайте): `src/lib`, `src/context`, `src/hooks`, `src/components/Auth`, `src/components/Chat`, `src/components/Call`.
5. **Если используете этот архив:**
   ```bash
   cd telegram-clone
   npm install
   cp .env.example .env    # затем вставьте ключи (см. п. 1.4)
   npm run dev             # http://localhost:5173
   ```

## 1.3 Создание проекта и таблиц в Supabase

### Создание проекта
1. Зайдите на **https://supabase.com** → «Start your project» → войдите через GitHub.
2. Нажмите зелёную кнопку **New project**.
3. Заполните: Name = `telegram-clone`, Database Password = придумайте и сохраните, Region = ближайший (например, `Central EU (Frankfurt)`). План — **Free**.
4. Подождите 1–2 минуты, пока проект развернётся.

### Создание таблиц
1. В левом меню откройте **SQL Editor** (иконка `>_`).
2. Нажмите **New query**.
3. Вставьте содержимое файла **`supabase/schema.sql`** из этого архива целиком и нажмите **Run** (или Ctrl+Enter).

Что создаёт скрипт:
- **`profiles`** — публичный профиль (username, аватар, bio). Таблица пользователей `auth.users` создаётся Supabase автоматически и хранит email/пароль; `profiles` ссылается на неё. Триггер `on_auth_user_created` автоматически создаёт профиль при регистрации.
- **`chats`** + **`chat_members`** — чаты (личные и групповые) и их участники.
- **`messages`** — сообщения с индексом по `(chat_id, created_at)`.
- **RLS-политики** (Row Level Security) — пользователь видит только свои чаты и сообщения. Именно поэтому anon-ключ безопасно хранить на фронтенде.
- **Realtime-публикация** — `alter publication supabase_realtime add table messages` включает трансляцию новых сообщений по WebSocket.

### Настройка Auth
1. **Authentication → Sign In / Up → Email** — убедитесь, что провайдер Email включён.
2. Для быстрого тестирования можно отключить **Confirm email** (Authentication → Sign In / Up → Email → выключить «Confirm email»), тогда вход происходит сразу после регистрации.

## 1.4 Конфигурация подключения к Supabase

1. В Supabase откройте **Project Settings (шестерёнка) → API**.
2. Скопируйте:
   - **Project URL** (вида `https://abcdefgh.supabase.co`)
   - **anon public** ключ (длинный JWT)
3. Создайте файл `.env` в корне проекта (по образцу `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJI...
   ```
   > Префикс `VITE_` обязателен — только такие переменные Vite пробрасывает в браузерный код.

4. Код клиента — файл **`src/lib/supabase.js`**:
   ```js
   import { createClient } from '@supabase/supabase-js'

   const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
   const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

   export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
     auth: { persistSession: true, autoRefreshToken: true },
   })
   ```

✅ Проверка: запустите `npm run dev`, откройте приложение — форма входа должна открыться без ошибок в консоли.

➡️ Далее: **ЧАСТЬ 2 — Реализация функционала** (`CHAST-2-realizatsiya-funktsionala.md`).
