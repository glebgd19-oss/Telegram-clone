import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './styles.css'

// HashRouter используется специально для GitHub Pages:
// обычный BrowserRouter ломается при обновлении страницы (404),
// так как GitHub Pages не умеет делать SPA-fallback на index.html.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>
)
