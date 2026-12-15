import { useMemo, useState } from 'react'
import { geoGraticule10, geoPath } from 'd3-geo'
import { COUNTRIES, countryByCode } from '../data'
import { WORLD_SIZE, createWorldProjection, useGeoData } from '../lib/geo'
import type { FootprintStats } from '../lib/stats'
import type { TargetType } from '../types'
import { ErrorBlock, LoadingBlock } from './StateBlocks'

const W = WORLD_SIZE.w
const H = WORLD_SIZE.h

interface WorldMapProps {
  stats: FootprintStats
  taiwanVisited: boolean
  onQuickToggle: (type: TargetType, code: string) => void
}

/** 台湾在世界地图上没有国家记录，快速标记落到省份 710000 */
function targetOf(code: string): { type: TargetType; code: string } {
  return code === 'TW' ? { type: 'region', code: '710000' } : { type: 'country', code }
}

export function WorldMap({ stats, taiwanVisited, onQuickToggle }: WorldMapProps) {
  const { status, data, error, retry } = useGeoData('world')
  const [selected, setSelected] = useState<string | null>(null)

  const projection = useMemo(() => createWorldProjection(), [])
  const path = useMemo(() => geoPath(projection), [projection])
  const graticule = useMemo(() => path(geoGraticule10()) ?? '', [path])
  const outline = useMemo(() => path({ type: 'Sphere' }) ?? '', [path])

  const geoCodes = useMemo(() => {
    if (!data) return new Set<string>()
    return new Set(data.features.map((f) => String(f.id ?? '')).filter(Boolean))
  }, [data])

  const markers = useMemo(() => {
    if (!data) return []
    return COUNTRIES.filter((c) => stats.visitedCountries.has(c.code) && !geoCodes.has(c.code))
      .map((c) => {
        const point = projection(c.latlng)
        return point ? { code: c.code, name: c.name_zh, x: point[0], y: point[1] } : null
      })
      .filter((x): x is { code: string; name: string; x: number; y: number } => !!x)
  }, [data, geoCodes, projection, stats.visitedCountries])

  if (status === 'loading') {
    return (
      <div className="map-stage">
        <div className="map-skeleton" aria-hidden="true" />
        <LoadingBlock lines={1} label="正在加载世界地图…" />
      </div>
    )
  }
  if (status === 'error' || !data) {
    return <ErrorBlock message={error || '地图数据加载失败'} onRetry={retry} />
  }

  const selectedCountry = selected ? countryByCode.get(selected) : null
  const selectedName =
    selected === 'TW' ? '台湾' : selectedCountry?.name_zh ?? (selected ? '未知地区' : '')
  const selectedVisited =
    selected === 'TW' ? taiwanVisited : selected ? stats.visitedCountries.has(selected) : false

  return (
    <div className="map-wrap map-wrap--world">
      <svg
        className="map-svg map-svg--world"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`世界地图，已到访 ${stats.countryCount} 个国家`}
      >
        <path d={graticule} className="map-grid" />
        {data.features.map((feature) => {
          const code = feature.properties.code
          const visited = code ? (code === 'TW' ? taiwanVisited : stats.visitedCountries.has(code)) : false
          return (
            <path
              key={`${feature.properties.name}-${String(feature.id)}`}
              d={path(feature) ?? ''}
              className={`map-country ${visited ? 'is-visited' : ''} ${selected && code === selected ? 'is-selected' : ''} ${
                code ? '' : 'is-unknown'
              }`}
              onClick={() => code && setSelected((prev) => (prev === code ? null : code))}
              onDoubleClick={() => {
                if (!code) return
                setSelected(code)
                const target = targetOf(code)
                void onQuickToggle(target.type, target.code)
              }}
            >
              <title>{feature.properties.name}</title>
            </path>
          )
        })}
        {markers.map((marker) => (
          <g
            key={marker.code}
            className={`map-marker ${selected === marker.code ? 'is-selected' : ''}`}
            onClick={() => setSelected((prev) => (prev === marker.code ? null : marker.code))}
            onDoubleClick={() => {
              setSelected(marker.code)
              const target = targetOf(marker.code)
              void onQuickToggle(target.type, target.code)
            }}
          >
            <circle cx={marker.x} cy={marker.y} r={10} className="map-marker__ring" />
            <circle cx={marker.x} cy={marker.y} r={4.6} className="map-marker__dot" />
            <title>{marker.name}</title>
          </g>
        ))}
        <path d={outline} className="map-outline" />
      </svg>
      <div className="map-caption" aria-live="polite">
        {selected ? (
          <>
            <strong>{selectedName}</strong>
            <span>{selectedVisited ? '已到访' : '未到访'}</span>
            <button
              type="button"
              className="text-btn map-caption__action"
              onClick={() => {
                const target = targetOf(selected)
                void onQuickToggle(target.type, target.code)
              }}
            >
              {selectedVisited ? '取消标记' : '标记为到访'}
            </button>
            <span className="map-caption__hint">再次点按取消选中 · 双击快速标记</span>
          </>
        ) : (
          <span className="map-caption__hint">点按国家查看足迹状态 · 双击快速标记 / 取消</span>
        )}
      </div>
    </div>
  )
}
