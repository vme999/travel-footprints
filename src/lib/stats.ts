import { countryByCode, provinceByCode } from '../data'
import { sortRecords } from './date'
import { placeKey } from './place'
import type { VisitRecord } from '../types'

/** 固定顺序，保证卡片与大洲/区域列表每次输出一致 */
const CONTINENT_ORDER = ['亚洲', '欧洲', '非洲', '北美洲', '南美洲', '大洋洲', '南极洲']
const REGION_ORDER = ['华北', '东北', '华东', '华中', '华南', '西南', '西北', '港澳台']

export interface FootprintStats {
  /** 到访地点数：每个地点最多一条记录 */
  visitedCount: number
  countryCount: number
  provinceCount: number
  visitedCountries: Set<string>
  visitedProvinces: Set<string>
  /** placeKey 集合，用于判断某个地点是否已到访 */
  visitedPlaces: Set<string>
  /** 已到访的大洲名称，按固定顺序 */
  visitedContinents: string[]
  /** 已到访的省级行政区所属大区，按固定顺序 */
  visitedRegions: string[]
  lastVisit: VisitRecord | null
}

export function deriveFootprints(records: VisitRecord[]): FootprintStats {
  const visitedCountries = new Set<string>()
  const visitedProvinces = new Set<string>()
  const visitedPlaces = new Set<string>()

  for (const r of records) {
    visitedPlaces.add(placeKey(r.target_type, r.target_code))

    if (r.target_type === 'country') {
      visitedCountries.add(r.target_code)
    } else {
      visitedProvinces.add(r.target_code)
      if (r.country_code) visitedCountries.add(r.country_code)
    }
  }

  const continents = new Set<string>()
  for (const code of visitedCountries) {
    const c = countryByCode.get(code)
    if (c) continents.add(c.continent)
  }

  const regions = new Set<string>()
  for (const code of visitedProvinces) {
    const p = provinceByCode.get(code)
    if (p) regions.add(p.big_region)
  }

  const sorted = sortRecords(records)

  return {
    visitedCount: records.length,
    countryCount: visitedCountries.size,
    provinceCount: visitedProvinces.size,
    visitedCountries,
    visitedProvinces,
    visitedPlaces,
    visitedContinents: CONTINENT_ORDER.filter((name) => continents.has(name)),
    visitedRegions: REGION_ORDER.filter((name) => regions.has(name)),
    lastVisit: sorted[0] ?? null,
  }
}
