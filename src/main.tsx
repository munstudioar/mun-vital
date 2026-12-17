import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/jost'
import './index.css'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)

// PWA: registra el service worker en producción (no en la vista previa de archivo único)
if (import.meta.env.PROD && import.meta.env.MODE !== 'preview' && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true })).catch(() => {})
}
