import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ВАЖНО: base должен совпадать с именем вашего репозитория на GitHub!
// Если репозиторий называется "telegram-clone", то base: '/telegram-clone/'
// Если деплоите на username.github.io (корневой сайт), то base: '/'
export default defineConfig({
  plugins: [react()],
  base: '/telegram-clone/',
})
