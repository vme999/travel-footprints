import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  getStorageMode,
  loadAllRecords,
  putRecord,
  putRecords,
  deleteRecordPermanently,
  replaceAllRecords,
  type StorageMode,
} from './db'
import { isValidVisitDate, nowISO, sortRecords } from './date'
import { getPlace, placeKey } from './place'
import { deriveFootprints, type FootprintStats } from './stats'
import { downloadExport } from './transfer'
import type { DatePrecision, VisitInput, VisitRecord } from '../types'

type Status = 'loading' | 'ready' | 'error'

interface StoreState {
  status: Status
  error: string | null
  records: VisitRecord[]
  storage: StorageMode
}

export interface ImportResult {
  added: number
  skipped: number
  replaced: boolean
}

interface StoreValue extends StoreState {
  stats: FootprintStats
  addVisit: (input: VisitInput) => Promise<VisitRecord>
  updateVisit: (
    id: string,
    patch: { date_precision: DatePrecision; visit_start: string; visit_end?: string | null; note: string },
  ) => Promise<VisitRecord>
  removeVisit: (id: string) => Promise<void>
  importRecords: (list: VisitRecord[], mode: 'merge' | 'replace') => Promise<ImportResult>
  reload: () => Promise<void>
  exportJson: () => { count: number; fileName: string }
}

const StoreContext = createContext<StoreValue | null>(null)

export function errMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  return '操作失败，请稍后重试'
}

/** 旧版本用 deleted_at 标记「回收站中的记录」，升级后按删除处理 */
type LegacyRecord = VisitRecord & { deleted_at?: string | null }

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>({
    status: 'loading',
    error: null,
    records: [],
    storage: 'indexeddb',
  })
  const stateRef = useRef(state)
  stateRef.current = state
  const started = useRef(false)

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }))
    try {
      const all = (await loadAllRecords()) as LegacyRecord[]
      // 回收站已下线：库里遗留的已删除记录直接清掉，避免重新出现在时间线上
      const legacyDeleted = all.filter((r) => !!r.deleted_at)
      if (legacyDeleted.length) {
        await Promise.all(legacyDeleted.map((r) => deleteRecordPermanently(r.id))).catch((err) => {
          console.warn('[travel-footprints] 清理旧的回收站记录失败', err)
        })
      }
      const records = sortRecords(all.filter((r) => !r.deleted_at))
      setState({ status: 'ready', error: null, records, storage: getStorageMode() })
    } catch (err) {
      setState((s) => ({ ...s, status: 'error', error: errMessage(err) }))
    }
  }, [])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void load()
  }, [load])

  const addVisit = useCallback(async (input: VisitInput): Promise<VisitRecord> => {
    const place = getPlace(input.target_type, input.target_code)
    if (!place) throw new Error('地点不在字典中，请重新选择')
    if (!isValidVisitDate(input.visit_start, input.date_precision)) {
      throw new Error('时间格式不正确，请重新选择')
    }
    const key = placeKey(input.target_type, input.target_code)
    if (stateRef.current.records.some((r) => placeKey(r.target_type, r.target_code) === key)) {
      throw new Error('这个地点已经记过了，直接编辑原有记录即可')
    }
    const now = nowISO()
    const record: VisitRecord = {
      id: newId(),
      target_type: input.target_type,
      target_code: input.target_code,
      country_code: place.country_code,
      region_code: place.region_code,
      visit_start: input.visit_start,
      visit_end: input.date_precision === 'year' ? null : input.visit_end ?? null,
      date_precision: input.date_precision,
      note: (input.note ?? '').trim(),
      created_at: now,
      updated_at: now,
    }
    await putRecord(record)
    setState((s) => ({ ...s, records: sortRecords([record, ...s.records]) }))
    return record
  }, [])

  const updateVisit = useCallback<StoreValue['updateVisit']>(async (id, patch) => {
    const current = stateRef.current.records.find((r) => r.id === id)
    if (!current) throw new Error('记录不存在或已被删除')
    if (!isValidVisitDate(patch.visit_start, patch.date_precision)) {
      throw new Error('时间格式不正确，请重新选择')
    }
    const updated: VisitRecord = {
      ...current,
      date_precision: patch.date_precision,
      visit_start: patch.visit_start,
      visit_end: patch.date_precision === 'year' ? null : patch.visit_end ?? null,
      note: patch.note.trim(),
      updated_at: nowISO(),
    }
    await putRecord(updated)
    setState((s) => ({ ...s, records: sortRecords(s.records.map((r) => (r.id === id ? updated : r))) }))
    return updated
  }, [])

  const removeVisit = useCallback(async (id: string) => {
    await deleteRecordPermanently(id)
    setState((s) => ({ ...s, records: s.records.filter((r) => r.id !== id) }))
  }, [])

  const importRecords = useCallback<StoreValue['importRecords']>(async (list, mode) => {
    // 一个地点只保留一条记录：同一份备份里重复的地点只取第一条
    const seen = new Set<string>()
    const unique = list.filter((r) => {
      const key = placeKey(r.target_type, r.target_code)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

    if (mode === 'replace') {
      await replaceAllRecords(unique)
      setState((s) => ({ ...s, records: sortRecords(unique) }))
      return { added: unique.length, skipped: list.length - unique.length, replaced: true }
    }
    const existing = new Set(stateRef.current.records.map((r) => placeKey(r.target_type, r.target_code)))
    const incoming = unique.filter((r) => !existing.has(placeKey(r.target_type, r.target_code)))
    await putRecords(incoming)
    setState((s) => ({ ...s, records: sortRecords([...incoming, ...s.records]) }))
    return { added: incoming.length, skipped: list.length - incoming.length, replaced: false }
  }, [])

  const exportJson = useCallback(() => downloadExport(stateRef.current.records), [])

  const stats = useMemo(() => deriveFootprints(state.records), [state.records])

  const value = useMemo<StoreValue>(
    () => ({
      ...state,
      stats,
      addVisit,
      updateVisit,
      removeVisit,
      importRecords,
      reload: load,
      exportJson,
    }),
    [state, stats, addVisit, updateVisit, removeVisit, importRecords, load, exportJson],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore 必须在 StoreProvider 内使用')
  return ctx
}
