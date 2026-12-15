import { countryByCode, provinceByCode } from '../data'
import { META } from '../data'
import { isValidVisitDate, nowISO, todayISO } from './date'
import type { DatePrecision, TargetType, VisitRecord } from '../types'

export const EXPORT_SCHEMA = 'travel-footprints/v1'

export interface ExportPayload {
  schema: typeof EXPORT_SCHEMA
  exported_at: string
  dictionary_version: string
  counts: { records: number }
  records: VisitRecord[]
}

export interface ImportSummary {
  records: VisitRecord[]
  total: number
  skipped: number
  normalized: number
  exportedAt: string | null
  dictionaryVersion: string | null
  oldest: string | null
  newest: string | null
}

const TYPES: TargetType[] = ['country', 'region']
const PRECISIONS: DatePrecision[] = ['year', 'month', 'day']

export function buildExportPayload(records: VisitRecord[]): ExportPayload {
  return {
    schema: EXPORT_SCHEMA,
    exported_at: nowISO(),
    dictionary_version: META.version,
    counts: { records: records.length },
    records,
  }
}

export function exportFileName(): string {
  return `travel-footprints-${todayISO()}.json`
}

export function downloadExport(records: VisitRecord[]): { count: number; fileName: string } {
  const payload = buildExportPayload(records)
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = exportFileName()
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { count: payload.records.length, fileName: a.download }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function knownPlace(type: TargetType, code: string): boolean {
  if (type === 'country') return countryByCode.has(code)
  return provinceByCode.has(code)
}

function deriveCodes(type: TargetType, code: string): { country_code: string; region_code: string | null } {
  if (type === 'country') return { country_code: code, region_code: null }
  return { country_code: 'CN', region_code: code }
}

/** 宽松但严格校验字段：非法记录丢弃，可修复的字段做归一化 */
export function parseImportPayload(text: string): ImportSummary {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('文件不是合法的 JSON，请选择由本应用导出的备份文件')
  }

  let list: unknown
  let exportedAt: string | null = null
  let dictionaryVersion: string | null = null
  if (Array.isArray(raw)) {
    list = raw
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    list = obj.records
    if (typeof obj.exported_at === 'string') exportedAt = obj.exported_at
    if (typeof obj.dictionary_version === 'string') dictionaryVersion = obj.dictionary_version
    if (!Array.isArray(list)) throw new Error('备份文件缺少 records 数组')
  } else {
    throw new Error('备份文件格式不正确')
  }

  const records: VisitRecord[] = []
  const seen = new Set<string>()
  let skipped = 0
  let normalized = 0

  for (const item of list as unknown[]) {
    if (!item || typeof item !== 'object') {
      skipped++
      continue
    }
    const r = item as Record<string, unknown>
    // 旧版备份可能包含回收站里的记录，回收站已下线，这类记录不再导入
    if (r.deleted_at) {
      skipped++
      continue
    }
    const type = r.target_type as TargetType
    const code = typeof r.target_code === 'string' ? r.target_code : ''
    const precision = r.date_precision as DatePrecision
    if (!TYPES.includes(type) || !PRECISIONS.includes(precision) || !knownPlace(type, code)) {
      skipped++
      continue
    }
    let start = typeof r.visit_start === 'string' ? r.visit_start.trim() : ''
    if (!isValidVisitDate(start, precision)) {
      skipped++
      continue
    }
    const codes = deriveCodes(type, code)
    let note = typeof r.note === 'string' ? r.note : ''
    if (note.length > 2000) {
      note = note.slice(0, 2000)
      normalized++
    }

    let id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : newId()
    if (seen.has(id)) {
      id = newId()
      normalized++
    }
    seen.add(id)

    let visitEnd = typeof r.visit_end === 'string' && r.visit_end ? r.visit_end : null
    if (precision === 'year') {
      if (visitEnd) {
        visitEnd = null
        normalized++
      }
    } else if (visitEnd) {
      if (!isValidVisitDate(visitEnd, precision) || visitEnd < start) {
        visitEnd = null
        normalized++
      }
    }

    const createdAt = typeof r.created_at === 'string' && !Number.isNaN(Date.parse(r.created_at)) ? r.created_at : nowISO()
    const updatedAt = typeof r.updated_at === 'string' && !Number.isNaN(Date.parse(r.updated_at)) ? r.updated_at : createdAt

    records.push({
      id,
      target_type: type,
      target_code: code,
      country_code: codes.country_code,
      region_code: codes.region_code,
      visit_start: start,
      visit_end: visitEnd,
      date_precision: precision,
      note,
      created_at: createdAt,
      updated_at: updatedAt,
    })
  }

  const starts = records.map((r) => r.visit_start).sort()

  return {
    records,
    total: (list as unknown[]).length,
    skipped,
    normalized,
    exportedAt,
    dictionaryVersion,
    oldest: starts[0] ?? null,
    newest: starts[starts.length - 1] ?? null,
  }
}
