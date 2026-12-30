import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './styles/modal-sheets.css'
import './styles/solid-surface.css'
import './styles/theme-dark.css'
import App from './app/App.tsx'
import { installKeyboardInset } from './lib/keyboard-inset'
import { installQuietScrollbars } from './lib/quiet-scrollbars'

installQuietScrollbars()
installKeyboardInset()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
