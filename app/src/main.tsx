import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonte Geist (licença OFL), a mesma da referência, servida pelo próprio app.
import '@fontsource-variable/geist'
import './index.css'
import './workspace.css'
import App from './App.tsx'
import { startPwa } from './lib/pwa'

startPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
