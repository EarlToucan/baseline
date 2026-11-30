import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter-tight/400.css'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import App from './App'

const start = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Demo builds (VITE_DEMO=1) answer the API from bundled made-up data, so they need no server.
// The import only happens in demo builds, so the real app doesn't carry the demo data.
if (import.meta.env.VITE_DEMO === '1') import('./demo/demoApi').then((m) => { m.install(); start() })
else start()
