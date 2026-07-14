-- ============================================================
-- TELEGRAM CLONE: СХЕМА БАЗЫ ДАННЫХ ДЛЯ SUPABASE
-- Выполните этот скрипт целиком в Supabase Dashboard:
-- SQL Editor -> New query -> вставить -> Run
-- ============================================================

-- ------------------------------------------------------------
-- 1. ПРОФИЛИ ПОЛЬЗОВАТЕЛЕЙ
-- Таблица auth.users создаётся Supabase автоматически.
-- profiles — публичная «витрина» пользователя (username, аватар).
-- ------------------------------------------------------------
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  avatar_url text,
  bio text,
  last_seen timestamptz default now(),
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Профили видны всем авторизованным"
  on public.profiles for select
  to authenticated using (true);

create policy "Пользователь создаёт свой профиль"
  on public.profiles for insert
  to authenticated with check (auth.uid() = id);

create policy "Пользователь редактирует свой профиль"
  on public.profiles for update
  to authenticated using (auth.uid() = id);

-- Автосоздание профиля при регистрации
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. ЧАТЫ И УЧАСТНИКИ
-- ------------------------------------------------------------
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  name text,                        -- для групповых чатов; null для личных
  is_group boolean default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

create table public.chat_members (
  chat_id uuid references public.chats(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (chat_id, user_id)
);

-- Вспомогательная функция (security definer, чтобы избежать рекурсии RLS)
create or replace function public.is_chat_member(_chat_id uuid, _user_id uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.chat_members
    where chat_id = _chat_id and user_id = _user_id
  );
$$;

alter table public.chats enable row level security;
alter table public.chat_members enable row level security;

create policy "Участник видит свои чаты"
  on public.chats for select
  to authenticated using (public.is_chat_member(id, auth.uid()));

create policy "Любой авторизованный может создать чат"
  on public.chats for insert
  to authenticated with check (created_by = auth.uid());

create policy "Участник видит состав своих чатов"
  on public.chat_members for select
  to authenticated using (public.is_chat_member(chat_id, auth.uid()) or user_id = auth.uid());

create policy "Создатель чата добавляет участников, либо себя"
  on public.chat_members for insert
  to authenticated with check (
    user_id = auth.uid()
    or exists (select 1 from public.chats c where c.id = chat_id and c.created_by = auth.uid())
  );

-- ------------------------------------------------------------
-- 3. СООБЩЕНИЯ
-- ------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid references public.chats(id) on delete cascade not null,
  sender_id uuid references public.profiles(id) not null,
  content text not null,
  created_at timestamptz default now()
);

create index messages_chat_id_created_at_idx on public.messages (chat_id, created_at);

alter table public.messages enable row level security;

create policy "Участник читает сообщения чата"
  on public.messages for select
  to authenticated using (public.is_chat_member(chat_id, auth.uid()));

create policy "Участник пишет в свой чат от своего имени"
  on public.messages for insert
  to authenticated with check (
    sender_id = auth.uid() and public.is_chat_member(chat_id, auth.uid())
  );

-- ------------------------------------------------------------
-- 4. REALTIME
-- Включаем трансляцию INSERT/UPDATE/DELETE по таблице messages
-- ------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.chats;
