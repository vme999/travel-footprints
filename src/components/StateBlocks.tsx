import type { ReactNode } from 'react'
import { IconRefresh } from './Icons'

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty__badge" aria-hidden="true">
        {icon}
      </div>
      <p className="empty__title">{title}</p>
      {description && <p className="empty__desc">{description}</p>}
      {action && <div className="empty__action">{action}</div>}
    </div>
  )
}

export function LoadingBlock({ lines = 3, label }: { lines?: number; label?: string }) {
  return (
    <div className="loading-block" role="status" aria-live="polite">
      {label && <p className="loading-block__label">{label}</p>}
      {Array.from({ length: lines }, (_, i) => (
        <div className="skeleton" key={i} style={{ width: `${100 - (i % 3) * 12}%` }} />
      ))}
    </div>
  )
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-block" role="alert">
      <p className="error-block__title">加载失败</p>
      <p className="error-block__desc">{message}</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          <IconRefresh size={16} /> 重试
        </button>
      )}
    </div>
  )
}
