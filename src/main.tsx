import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import './index.css'
import App from './App.tsx'

// A tab opened before a deploy can request code chunks that no longer exist: reload once to get
// the new build (guarded so a genuinely missing file cannot cause a reload loop).
window.addEventListener('vite:preloadError', (e) => {
  if (sessionStorage.getItem('atlas-reloaded')) return
  sessionStorage.setItem('atlas-reloaded', '1')
  e.preventDefault()
  location.reload()
})
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('atlas-reloaded'), 10_000))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      <App />
      <Toaster position="bottom-center" />
    </TooltipProvider>
  </StrictMode>,
)
