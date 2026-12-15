import type { DatePrecision, VisitRecord } from '../types'

export const PRECISION_LABEL: Record<DatePrecision, string> = {
  year: '年',
  month: '月',
  day: '日',
}

const pad = (n: number) => String(n).padStart(2, '0')

export function nowISO(): string {
  return new Date().toISOString()
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function currentYear(): number {
  return new Date().getFullYear()
}

export function defaultDateFor(precision: DatePrecision): string {
  if (precision === 'year') return String(currentYear())
  if (precision === 'month') return currentMonth()
  return todayISO()
}

const YEAR_RE = /^\d{4}$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export function isValidVisitDate(value: string, precision: DatePrecision): boolean {
  if (!value) return false
  if (precision === 'year') return YEAR_RE.test(value)
  if (precision === 'month') return MONTH_RE.test(value)
  if (!DAY_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

export function formatVisit(start: string, precision: DatePrecision): string {
  if (!start) return '时间未填'
  if (precision === 'year') return `${start} 年`
  if (precision === 'month') {
    const [y, m] = start.split('-')
    return `${y} 年 ${Number(m)} 月`
  }
  const [y, m, d] = start.split('-')
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日`
}

export function formatStamp(start: string, precision: DatePrecision): { top: string; bottom: string } {
  if (!start) return { top: '—', bottom: '' }
  if (precision === 'year') return { top: start, bottom: 'YEAR' }
  const [y, m, d] = start.split('-')
  if (precision === 'month') return { top: `${y}.${m}`, bottom: 'MONTH' }
  return { top: `${Number(m)}/${Number(d)}`, bottom: y }
}

export function yearOf(start: string): string {
  return start.slice(0, 4)
}

/** 时间线排序：到访时间倒序，同时间按创建时间倒序 */
export function sortRecords(records: VisitRecord[]): VisitRecord[] {
  return [...records].sort((a, b) => {
    if (a.visit_start !== b.visit_start) return a.visit_start < b.visit_start ? 1 : -1
    return a.created_at < b.created_at ? 1 : -1
  })
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function yearsBack(from = currentYear(), count = 80): number[] {
  return Array.from({ length: count }, (_, i) => from - i)
}
