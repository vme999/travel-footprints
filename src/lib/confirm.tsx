import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export interface ConfirmOptions {
  title: string
  message?: ReactNode
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

type Resolver = (value: boolean) => void

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ options: ConfirmOptions; resolver: Resolver } | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      stateRef.current?.resolver(false)
      setState({ options, resolver: resolve })
    })
  }, [])

  const close = useCallback((value: boolean) => {
    setState((s) => {
      s?.resolver(value)
      return null
    })
  }, [])

  useEffect(() => {
    if (!state) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state, close])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="dialog-layer" role="presentation">
          <div className="dialog-backdrop" onClick={() => close(false)} />
          <div className="dialog" role="alertdialog" aria-modal="true" aria-label={state.options.title}>
            <h3 className="dialog__title">{state.options.title}</h3>
            {state.options.message && <div className="dialog__message">{state.options.message}</div>}
            <div className="dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={() => close(false)}>
                {state.options.cancelText ?? '取消'}
              </button>
              <button
                type="button"
                className={`btn ${state.options.danger ? 'btn--danger' : 'btn--primary'}`}
                onClick={() => close(true)}
              >
                {state.options.confirmText ?? '确认'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  return useContext(ConfirmContext)
}
