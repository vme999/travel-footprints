import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconClose } from '../components/Icons'

interface ToastOptions {
  actionLabel?: string
  onAction?: () => void
  tone?: 'ink' | 'error'
}

interface ToastItem extends ToastOptions {
  id: number
  text: string
}

const ToastContext = createContext<(text: string, options?: ToastOptions) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const seq = useRef(0)
  const timer = useRef<number | null>(null)

  const show = useCallback((text: string, options?: ToastOptions) => {
    seq.current += 1
    setToast({ id: seq.current, text, ...options })
  }, [])

  useEffect(() => {
    if (!toast) return
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), toast.tone === 'error' ? 5200 : 4200)
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast-layer ${toast ? 'is-open' : ''}`} aria-live="polite">
        {toast && (
          <div className={`toast toast--${toast.tone ?? 'ink'}`} key={toast.id} role="status">
            <span className="toast__text">{toast.text}</span>
            {toast.actionLabel && (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  toast.onAction?.()
                  setToast(null)
                }}
              >
                {toast.actionLabel}
              </button>
            )}
            <button type="button" className="toast__close" aria-label="关闭提示" onClick={() => setToast(null)}>
              <IconClose size={15} />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
