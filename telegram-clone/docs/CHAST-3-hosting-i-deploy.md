# ЧАСТЬ 3: Хостинг и деплой на GitHub Pages

## 3.1 Сборка проекта

```bash
npm run build
```
- Vite соберёт продакшн-бандл в папку **`dist/`**.
- Локальная проверка сборки: `npm run preview` (поднимет http://localhost:4173).
- ВАЖНО: в `vite.config.js` должен быть `base: '/telegram-clone/'` — точное имя вашего репозитория со слешами с обеих сторон. Без этого на GitHub Pages будет белый экран (браузер не найдёт JS/CSS).

## 3.2 Два способа деплоя

### Способ А (рекомендуется): GitHub Actions — автодеплой при каждом push
Файл **`.github/workflows/deploy.yml`** уже лежит в архиве. Он:
1. Срабатывает на каждый `push` в ветку `main` (и вручную через `workflow_dispatch`).
2. Ставит Node 20, делает `npm ci` и `npm run build`, подставляя секреты как переменные окружения:
   ```yaml
   - name: Build
     run: npm run build
     env:
       VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
       VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
   ```
3. Публикует `dist/` в GitHub Pages через официальные actions `upload-pages-artifact` + `deploy-pages`.

### Способ Б (проще, вручную): пакет `gh-pages`
Скрипты уже добавлены в `package.json`:
```bash
npm run deploy   # сам выполнит build и запушит dist/ в ветку gh-pages
```
После первого запуска зайдите в **Settings → Pages** и выберите Source: `Deploy from a branch`, Branch: `gh-pages` / `(root)`.
Минус: секреты берутся из вашего локального `.env`, а деплой нужно запускать руками.

## 3.3 Переменные окружения на GitHub Pages

Ключевое понимание: GitHub Pages — статический хостинг, там НЕТ сервера и нет «runtime env». Переменные `VITE_*` вшиваются в JS-бандл **на этапе сборки**.

- Локально: файл `.env` (он в `.gitignore` и в репозиторий не попадает).
- В CI: **GitHub Secrets** → передаются в шаг Build через `env:` (см. выше).
- Это безопасно для `anon`-ключа Supabase: он и так публичный, а данные защищаются RLS-политиками в БД. Никогда не кладите во фронтенд `service_role`-ключ!

Как добавить секреты:
1. Откройте репозиторий на GitHub → вкладка **Settings** (справа вверху).
2. Слева: **Secrets and variables → Actions**.
3. Кнопка **New repository secret**:
   - Name: `VITE_SUPABASE_URL`, Secret: ваш Project URL → **Add secret**
   - Ещё раз: Name: `VITE_SUPABASE_ANON_KEY`, Secret: ваш anon-ключ → **Add secret**

## 3.4 Туториал «Pro-уровня»: от нуля до рабочей ссылки

### Шаг 1. Создайте репозиторий
1. На github.com нажмите **+** (правый верхний угол) → **New repository**.
2. Repository name: `telegram-clone` (именно так, чтобы совпадало с `base` в vite.config.js).
3. Видимость: **Public** (Pages на приватных репо — только в платных планах).
4. НИЧЕГО не добавляйте (без README/.gitignore) → **Create repository**.

### Шаг 2. Залейте код
В папке проекта (распакованный архив):
```bash
git init
git add .
git commit -m "feat: telegram clone (react + supabase + webrtc)"
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/telegram-clone.git
git push -u origin main
```

### Шаг 3. Добавьте секреты
См. раздел 3.3 — два секрета: `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY`.

### Шаг 4. Включите GitHub Pages через Actions
1. Репозиторий → **Settings** → слева пункт **Pages**.
2. В блоке «Build and deployment» в выпадающем списке **Source** выберите **GitHub Actions** (не «Deploy from a branch»).

### Шаг 5. Запустите деплой
- Вкладка **Actions** → workflow «Deploy to GitHub Pages». Если он не запустился автоматически после push — нажмите **Run workflow**.
- Ждём зелёные галочки у джоб `build` и `deploy` (~1–2 минуты).
- В джобе `deploy` будет ссылка вида:
  `https://ВАШ_ЛОГИН.github.io/telegram-clone/`

### Шаг 6. Настройте Supabase под прод-домен
1. Supabase → **Authentication → URL Configuration**.
2. **Site URL**: `https://ВАШ_ЛОГИН.github.io/telegram-clone/`
3. В **Redirect URLs** добавьте тот же адрес (и `http://localhost:5173` для разработки) — иначе ссылки подтверждения email будут вести не туда.

### Шаг 7. Финальная проверка
1. Откройте ссылку в двух браузерах, зарегистрируйте два аккаунта.
2. Создайте чат по username, обменяйтесь сообщениями — они появляются мгновенно.
3. Нажмите 📞 или 🎥 — браузер спросит доступ к микрофону/камере, у второго пользователя появится окно входящего звонка.

### Частые проблемы
| Симптом | Причина / лечение |
|---|---|
| Белый экран на Pages | Неверный `base` в vite.config.js — должен быть `/ИМЯ_РЕПОЗИТОРИЯ/` |
| 404 при обновлении страницы | Используйте HashRouter (уже сделано), а не BrowserRouter |
| Ошибка «Не заданы VITE_SUPABASE_URL…» в проде | Секреты не добавлены или названы иначе, чем в workflow |
| Сообщения не приходят без перезагрузки | Не выполнен блок Realtime в schema.sql (`alter publication supabase_realtime…`) |
| Звонок «висит» на Соединении | Строгий NAT — добавьте TURN-сервер в `ICE_SERVERS` (src/hooks/useWebRTC.js) |
| Камера не запрашивается | WebRTC работает только по HTTPS или на localhost |
