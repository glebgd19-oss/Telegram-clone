import { createClient } from '@supabase/supabase-js'

// Переменные берутся из .env (локально) или из GitHub Secrets (при сборке в CI).
// Vite подставляет их на этапе сборки: в браузер попадают уже готовые строки.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Не заданы VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Создайте файл .env по образцу .env.example'
  )
}

// anon key безопасно хранить на фронтенде:
// доступ к данным ограничивается Row Level Security политиками в БД.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true, // автообновление JWT
  },
})
