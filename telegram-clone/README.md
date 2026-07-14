# Telegram Clone — мессенджер на React + Supabase + WebRTC

Клон Telegram с базовым функционалом:

- Система пользователей: регистрация, авторизация (JWT), профиль
- Чаты в реальном времени (Supabase Realtime / postgres_changes)
- Голосовые и видеозвонки (WebRTC, сигналинг через Supabase Realtime Broadcast)
- Хостинг фронтенда на GitHub Pages (бесплатно), бэкенд — Supabase Free Tier

## С чего начать

Читайте документацию по порядку:

1. `docs/CHAST-1-arhitektura-i-nastroyka.md` — стек, инициализация проекта, создание таблиц в Supabase, подключение
2. `docs/CHAST-2-realizatsiya-funktsionala.md` — разбор кода: авторизация, чаты, звонки
3. `docs/CHAST-3-hosting-i-deploy.md` — сборка, GitHub Actions, секреты, полный туториал до рабочей ссылки

## Быстрый старт (локально)

```bash
npm install
cp .env.example .env   # вставьте свои ключи Supabase
npm run dev
```

Перед этим выполните `supabase/schema.sql` в SQL Editor вашего проекта Supabase.

## Структура проекта

```
telegram-clone/
├── docs/                      # Три части туториала
├── supabase/schema.sql        # SQL-схема БД (profiles, chats, messages + RLS + Realtime)
├── .github/workflows/deploy.yml  # Автодеплой на GitHub Pages
├── src/
│   ├── lib/supabase.js        # Подключение к Supabase
│   ├── context/AuthContext.jsx # Сессия, JWT, профиль
│   ├── components/
│   │   ├── Auth/              # Login, Register, Profile
│   │   ├── Chat/              # Messenger, ChatList, ChatWindow, NewChatModal
│   │   └── Call/              # CallModal (звонки)
│   └── hooks/useWebRTC.js     # Вся логика WebRTC + сигналинг
└── vite.config.js             # base: '/telegram-clone/' для GitHub Pages
```
