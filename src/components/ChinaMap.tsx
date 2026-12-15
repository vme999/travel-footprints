import { useMemo, useState } from 'react'
import { geoPath } from 'd3-geo'
import { provinceByCode } from '../data'
import {
  CHINA_SIZE,
  SOUTH_SEA_SIZE,
  createChinaProjection,
  createSouthSeaProjection,
  splitSouthSea,
  useGeoData,
} from '../lib/geo'
import type { FootprintStats } from '../lib/stats'
import { SOUTH_SEA_DASHES } from '../lib/southSeaDashes'
import type { TargetType } from '../types'
import { ErrorBlock, LoadingBlock } from './StateBlocks'

const W = CHINA_SIZE.w
const H = CHINA_SIZE.h

/** 南海诸岛附图尺寸（主图 viewBox 坐标系内） */
const INSET_W = SOUTH_SEA_SIZE.w
const INSET_H = SOUTH_SEA_SIZE.h

interface ChinaMapProps {
  stats: FootprintStats
  onQuickToggle: (type: TargetType, code: string) => void
}

export function ChinaMap({ stats, onQuickToggle }: ChinaMapProps) {
  const { status, data: rawData, error, retry } = useGeoData('china-provinces')
  const [selected, setSelected] = useState<string | null>(null)

  const { main, south } = useMemo(
    () => (rawData ? splitSouthSea(rawData) : { main: null, south: null }),
    [rawData],
  )

  const projection = useMemo(() => (main ? createChinaProjection(main) : null), [main])
  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection])

  const insetProjection = useMemo(
    () => (south ? createSouthSeaProjection(south, SOUTH_SEA_DASHES) : null),
    [south],
  )
  const insetPath = useMemo(() => (insetProjection ? geoPath(insetProjection) : null), [insetProjection])

  if (status === 'loading') {
    return (
      <div className="map-stage">
        <div className="map-skeleton" aria-hidden="true" />
        <LoadingBlock lines={1} label="正在加载中国地图…" />
      </div>
    )
  }
  if (status === 'error' || !main || !path) {
    return <ErrorBlock message={error || '地图数据加载失败'} onRetry={retry} />
  }

  const province = selected ? provinceByCode.get(selected) : null
  const visited = selected ? stats.visitedProvinces.has(selected) : false

  return (
    <div className="map-wrap">
      <svg
        className="map-svg map-svg--china"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`中国地图，已到访 ${stats.provinceCount} 个省级行政区`}
      >
        <rect width={W} height={H} style={{ fill: 'var(--map-sea)' }} />
        {main.features.map((feature) => {
          const code = feature.properties.code ?? ''
          const visited = stats.visitedProvinces.has(code)
          return (
            <path
              key={code}
              d={path(feature) ?? ''}
              className={`map-province ${visited ? 'is-visited' : ''} ${
                selected && code === selected ? 'is-selected' : ''
              }`}
              onClick={() => setSelected((prev) => (prev === code ? null : code))}
              onDoubleClick={() => {
                setSelected(code)
                void onQuickToggle('region', code)
              }}
            >
              <title>{feature.properties.name}</title>
            </path>
          )
        })}
      </svg>
      {south && insetPath && (
        <svg className="map-inset" viewBox={`0 0 ${INSET_W} ${INSET_H}`} aria-label="南海诸岛附图">
          <rect x={0.5} y={0.5} width={INSET_W - 1} height={INSET_H - 1} className="map-inset__bg" />
          {south.features.map((feature, i) => {
            const code = feature.properties.code ?? ''
            const visited = stats.visitedProvinces.has(code)
            return (
              <path
                key={`south-${i}`}
                d={insetPath(feature) ?? ''}
                className={`map-province ${visited ? 'is-visited' : ''}`}
              >
                <title>{feature.properties.name}</title>
              </path>
            )
          })}
          <path d={insetPath(SOUTH_SEA_DASHES) ?? ''} className="map-inset__dash" />
        </svg>
      )}
      <div className="map-caption" aria-live="polite">
        {province ? (
          <>
            <strong>{province.name}</strong>
            <span>{visited ? '已到访' : '未到访'}</span>
            <button
              type="button"
              className="text-btn map-caption__action"
              onClick={() => void onQuickToggle('region', province.code)}
            >
              {visited ? '取消标记' : '标记为到访'}
            </button>
            <span className="map-caption__hint">再次点按取消选中 · 双击快速标记</span>
          </>
        ) : (
          <span className="map-caption__hint">点按省份查看足迹状态 · 双击快速标记 / 取消</span>
        )}
      </div>
    </div>
  )
}
