import { COUNTRIES, PROVINCES } from '../data'
import type { FootprintStats } from '../lib/stats'

export function StatGrid({ stats }: { stats: FootprintStats }) {
  return (
    <div className="stat-grid">
      <div className="stat">
        <span className="stat__label">国家</span>
        <span className="stat__value">{stats.countryCount}</span>
        <span className="stat__sub">共 {COUNTRIES.length}</span>
      </div>
      <div className="stat">
        <span className="stat__label">省级行政区</span>
        <span className="stat__value">{stats.provinceCount}</span>
        <span className="stat__sub">
          覆盖 {Math.round((stats.provinceCount / PROVINCES.length) * 100)}% <em>共 {PROVINCES.length}</em>
        </span>
      </div>
    </div>
  )
}
