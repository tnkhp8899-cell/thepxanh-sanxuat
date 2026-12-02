import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { initStore } from './core/store'
import './pwa/install'
import { apply as applyPrefs } from './core/prefs'
import { installFx } from './ui/fx'

applyPrefs()
installFx()

initStore().then(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
