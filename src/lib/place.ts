import { COUNTRIES, PROVINCES, countryByCode, provinceByCode } from '../data'
import type { PlaceRef, TargetType, VisitRecord } from '../types'

export interface PlaceEntry extends PlaceRef {
  search: string
  /** 国家英文名，用于清单次要说明 */
  en?: string
}

function makeCountryEntry(code: string): PlaceEntry | null {
  const c = countryByCode.get(code)
  if (!c) return null
  return {
    type: 'country',
    code,
    name: c.name_zh,
    path: c.continent,
    meta: code,
    country_code: code,
    region_code: null,
    en: c.name_en,
    search: `${c.name_zh} ${c.name_en} ${code} ${c.continent}`.toLowerCase(),
  }
}

function makeProvinceEntry(code: string): PlaceEntry | null {
  const p = provinceByCode.get(code)
  if (!p) return null
  return {
    type: 'region',
    code,
    name: p.name,
    path: '中国',
    meta: p.type,
    country_code: 'CN',
    region_code: code,
    search: `${p.name} ${code} 中国 ${p.big_region}`.toLowerCase(),
  }
}

const cache = new Map<string, PlaceEntry | null>()

export function placeKey(type: TargetType, code: string): string {
  return `${type}:${code}`
}

export function getPlace(type: TargetType, code: string): PlaceEntry | null {
  const key = placeKey(type, code)
  if (cache.has(key)) return cache.get(key) ?? null
  const entry = type === 'country' ? makeCountryEntry(code) : makeProvinceEntry(code)
  cache.set(key, entry)
  return entry
}

export function recordPlace(record: VisitRecord): PlaceEntry | null {
  return getPlace(record.target_type, record.target_code)
}

export const ALL_PLACES: PlaceEntry[] = COUNTRIES.map((c) => makeCountryEntry(c.code)).filter(
  (x): x is PlaceEntry => !!x,
)

export const PLACES_BY_TYPE: Record<TargetType, PlaceEntry[]> = {
  country: ALL_PLACES,
  region: PROVINCES.map((p) => makeProvinceEntry(p.code)).filter((x): x is PlaceEntry => !!x),
}

export function searchPlaces(type: TargetType, keyword: string, limit = 60): PlaceEntry[] {
  const q = keyword.trim().toLowerCase()
  const list = PLACES_BY_TYPE[type]
  if (!q) return list.slice(0, limit)
  const starts: PlaceEntry[] = []
  const contains: PlaceEntry[] = []
  for (const p of list) {
    if (p.name.toLowerCase().startsWith(q) || p.code.toLowerCase().startsWith(q)) starts.push(p)
    else if (p.search.includes(q)) contains.push(p)
  }
  return [...starts, ...contains].slice(0, limit)
}
