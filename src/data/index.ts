import countriesJson from './countries.json'
import provincesJson from './provinces.json'
import metaJson from './meta.json'
import type { Country, DictionaryMeta, Province } from '../types'

export const COUNTRIES = countriesJson as Country[]
export const PROVINCES = provincesJson as unknown as Province[]
export const META = metaJson as DictionaryMeta

export const countryByCode = new Map(COUNTRIES.map((c) => [c.code, c]))
export const provinceByCode = new Map(PROVINCES.map((p) => [p.code, p]))

export const CONTINENT_ORDER = ['亚洲', '欧洲', '非洲', '北美洲', '南美洲', '大洋洲', '南极洲', '其他']
export const BIG_REGION_ORDER = ['华北', '东北', '华东', '华中', '华南', '西南', '西北', '港澳台']

export function groupCountriesByContinent(): { key: string; items: Country[] }[] {
  const groups = new Map<string, Country[]>()
  for (const c of COUNTRIES) {
    const list = groups.get(c.continent) ?? []
    list.push(c)
    groups.set(c.continent, list)
  }
  return [...groups.entries()]
    .sort((a, b) => {
      const ai = CONTINENT_ORDER.indexOf(a[0])
      const bi = CONTINENT_ORDER.indexOf(b[0])
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
    })
    .map(([key, items]) => ({
      key,
      items: [...items].sort((a, b) => a.name_zh.localeCompare(b.name_zh, 'zh-Hans-CN')),
    }))
}

export function groupProvincesByRegion(): { key: string; items: Province[] }[] {
  const groups = new Map<string, Province[]>()
  for (const p of PROVINCES) {
    const list = groups.get(p.big_region) ?? []
    list.push(p)
    groups.set(p.big_region, list)
  }
  return [...groups.entries()]
    .sort((a, b) => BIG_REGION_ORDER.indexOf(a[0]) - BIG_REGION_ORDER.indexOf(b[0]))
    .map(([key, items]) => ({
      key,
      items: [...items].sort((a, b) => a.code.localeCompare(b.code)),
    }))
}
