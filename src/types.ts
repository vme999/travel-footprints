export type DatePrecision = 'year' | 'month' | 'day'
export type TargetType = 'country' | 'region'

export interface VisitRecord {
  id: string
  target_type: TargetType
  target_code: string
  country_code: string | null
  region_code: string | null
  /** year: 2024 / month: 2024-05 / day: 2024-05-12 */
  visit_start: string
  visit_end: string | null
  date_precision: DatePrecision
  note: string
  created_at: string
  updated_at: string
}

export interface Country {
  code: string
  name_zh: string
  name_en: string
  continent: string
  ccn3: string
  latlng: [number, number]
}

export interface Province {
  code: string
  name: string
  type: '省' | '自治区' | '直辖市' | '特别行政区'
  big_region: string
  center: [number, number] | null
  is_direct_municipality: boolean
}

export interface DictionaryMeta {
  version: string
  generated_at: string
  source: Record<string, string>
  counts: { countries: number; provinces: number }
}

export interface PlaceRef {
  type: TargetType
  code: string
  name: string
  /** 层级路径，如 中国 · 广东省 · 广州市 */
  path: string
  country_code: string | null
  region_code: string | null
  /** 次级说明 */
  meta: string
}

export interface VisitInput {
  target_type: TargetType
  target_code: string
  date_precision: DatePrecision
  visit_start: string
  visit_end?: string | null
  note?: string
}
