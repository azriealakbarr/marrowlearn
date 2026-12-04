import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { HubShell } from './hub/HubShell'

// The service worker is registered automatically by vite-plugin-pwa (injectRegister: 'auto').
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HubShell />
  </StrictMode>,
)
