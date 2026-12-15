import { useState } from 'react'
import type { FootprintStats } from '../lib/stats'
import { useQuickMark } from '../lib/quickMark'
import { ChinaMap } from './ChinaMap'
import { WorldMap } from './WorldMap'
import { Segmented } from './Segmented'

type MapTab = 'world' | 'china'

export function MapCard({ stats }: { stats: FootprintStats }) {
  const [tab, setTab] = useState<MapTab>('world')
  const quickToggle = useQuickMark()

  return (
    <section className="card map-card">
      <div className="map-card__head">
        <div>
          <p className="eyebrow">ATLAS / 地图</p>
          <h2 className="card__title">足迹地图</h2>
        </div>
        <Segmented
          compact
          value={tab}
          options={[
            { value: 'world', label: '世界' },
            { value: 'china', label: '中国' },
          ]}
          onChange={setTab}
          ariaLabel="切换地图"
        />
      </div>
      {tab === 'world' ? (
        <WorldMap stats={stats} taiwanVisited={stats.visitedProvinces.has('710000')} onQuickToggle={quickToggle} />
      ) : (
        <ChinaMap stats={stats} onQuickToggle={quickToggle} />
      )}
      <div className="map-legend">
        <span>
          <i className="swatch swatch--visited" /> 已到访
        </span>
        <span>
          <i className="swatch swatch--empty" /> 未到访
        </span>
        <span className="map-legend__note">足迹示意，不作边界依据</span>
      </div>
    </section>
  )
}
