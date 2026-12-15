import type { ReactNode } from 'react'
import { IconCompass, IconLayers, IconClock, IconUser, IconPlus } from './Icons'

export type TabKey = 'overview' | 'footprints' | 'records' | 'profile'

const TABS: { key: TabKey; label: string; icon: typeof IconCompass }[] = [
  { key: 'overview', label: '概览', icon: IconCompass },
  { key: 'footprints', label: '足迹', icon: IconLayers },
  { key: 'records', label: '记录', icon: IconClock },
  { key: 'profile', label: '我的', icon: IconUser },
]

export function TabBar({ active, onChange }: { active: TabKey; onChange: (tab: TabKey) => void }) {
  return (
    <nav className="tabbar" aria-label="主导航">
      <div className="tabbar__inner">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`tabbar__item ${active === key ? 'is-active' : ''}`}
            aria-current={active === key ? 'page' : undefined}
            onClick={() => onChange(key)}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export function AddFab({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="fab" onClick={onClick} aria-label="记一笔">
      <span className="fab__icon">
        <IconPlus size={18} />
      </span>
      <span>记一笔</span>
    </button>
  )
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  aside,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  aside?: ReactNode
}) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {aside}
    </header>
  )
}
