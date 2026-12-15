import { useCallback, useEffect, useState } from 'react'
import { geoMercator, geoNaturalEarth1 } from 'd3-geo'
import type { FeatureCollection, Geometry, MultiLineString } from 'geojson'

export interface MapFeature {
  type: 'Feature'
  id?: string | number | null
  properties: { code: string | null; name: string }
  geometry: Geometry
}

export type MapData = FeatureCollection<Geometry, { code: string | null; name: string }>

const cache = new Map<string, MapData>()
const pending = new Map<string, Promise<MapData>>()

function urlFor(name: string): string {
  return `${import.meta.env.BASE_URL}geo/${name}.json`
}

export function loadGeoData(name: 'world' | 'china-provinces'): Promise<MapData> {
  const cached = cache.get(name)
  if (cached) return Promise.resolve(cached)
  const running = pending.get(name)
  if (running) return running
  const promise = fetch(urlFor(name))
    .then((res) => {
      if (!res.ok) throw new Error(`地图数据请求失败（HTTP ${res.status}）`)
      return res.text()
    })
    .then((text) => {
      try {
        return JSON.parse(text) as MapData
      } catch {
        throw new Error('地图数据不完整，请检查部署文件')
      }
    })
    .then((data) => {
      cache.set(name, data)
      pending.delete(name)
      return data
    })
    .catch((err) => {
      pending.delete(name)
      throw err
    })
  pending.set(name, promise)
  return promise
}

export function useGeoData(name: 'world' | 'china-provinces') {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data: MapData | null; error: string }>({
    status: 'loading',
    data: null,
    error: '',
  })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let alive = true
    setState({ status: 'loading', data: null, error: '' })
    loadGeoData(name)
      .then((data) => {
        if (alive) setState({ status: 'ready', data, error: '' })
      })
      .catch((err: unknown) => {
        if (alive) {
          setState({
            status: 'error',
            data: null,
            error: err instanceof Error ? err.message : '地图数据加载失败',
          })
        }
      })
    return () => {
      alive = false
    }
  }, [name, nonce])

  const retry = useCallback(() => {
    cache.delete(name)
    setNonce((n) => n + 1)
  }, [name])

  return { ...state, retry }
}

/* ---------- 地图版式：页面地图与分享卡片共用同一套投影，保证形态一致 ---------- */

export const WORLD_SIZE = { w: 1000, h: 520 } as const
export const CHINA_SIZE = { w: 820, h: 720 } as const
export const SOUTH_SEA_SIZE = { w: 120, h: 160 } as const

/** 南海诸岛纬度阈值：低于该纬度的岛礁多边形移入附图，主图仅保留大陆与本岛 */
const SCS_MAX_LAT = 17.8

type Ring = [number, number][]
type Poly = Ring[]

function keepPolygon(poly: Poly): boolean {
  return poly[0]?.some(([, lat]) => lat >= SCS_MAX_LAT) ?? false
}

/** 主图与附图数据拆分：附图仅含南海岛礁（海南本岛已在主图上） */
export function splitSouthSea(data: MapData): { main: MapData; south: MapData } {
  const mainFeatures: MapData['features'] = []
  const southFeatures: MapData['features'] = []
  for (const f of data.features) {
    const g = f.geometry
    if (g.type === 'Polygon') {
      ;(keepPolygon(g.coordinates as Poly) ? mainFeatures : southFeatures).push(f)
      continue
    }
    if (g.type === 'MultiPolygon') {
      const kept: Poly[] = []
      const south: Poly[] = []
      for (const poly of g.coordinates as Poly[]) (keepPolygon(poly) ? kept : south).push(poly)
      if (kept.length) mainFeatures.push({ ...f, geometry: { ...g, coordinates: kept } })
      if (south.length) southFeatures.push({ ...f, geometry: { ...g, coordinates: south } })
      continue
    }
    mainFeatures.push(f)
  }
  return { main: { ...data, features: mainFeatures }, south: { ...data, features: southFeatures } }
}

export function createWorldProjection() {
  return geoNaturalEarth1().fitExtent(
    [
      [6, 6],
      [WORLD_SIZE.w - 6, WORLD_SIZE.h - 6],
    ],
    { type: 'Sphere' },
  )
}

export function createChinaProjection(main: MapData) {
  // 主图按内容等比放大 10%；右侧留出安全区：右下角要放南海诸岛附图，避免附图压盖台湾岛
  return geoMercator().fitExtent(
    [
      [12, 80],
      [776, 641],
    ],
    main,
  )
}

export function createSouthSeaProjection(south: MapData, dashes: MultiLineString) {
  // 范围线比岛礁范围大，需与岛礁一起拟合，否则会被裁到视图外
  const line: MapData['features'][number] = {
    type: 'Feature',
    properties: { code: null, name: '南海诸岛范围线' },
    geometry: dashes,
  }
  const target: MapData = { ...south, features: [...south.features, line] }
  return geoMercator().fitExtent(
    [
      [8, 8],
      [SOUTH_SEA_SIZE.w - 8, SOUTH_SEA_SIZE.h - 10],
    ],
    target,
  )
}
