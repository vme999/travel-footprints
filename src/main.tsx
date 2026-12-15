import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/app.css'
import App from './App'
import { StoreProvider } from './lib/store'
import { ToastProvider } from './lib/toast'
import { ConfirmProvider } from './lib/confirm'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <ConfirmProvider>
        <StoreProvider>
          <App />
        </StoreProvider>
      </ConfirmProvider>
    </ToastProvider>
  </StrictMode>,
)
