import { useCallback } from 'react'
import { currentMonth, formatVisit } from './date'
import { getPlace } from './place'
import { useStore, errMessage } from './store'
import { useToast } from './toast'
import type { TargetType } from '../types'

/** 地图双击快速标记：未到访→记当月；已到访→删除那条记录；均支持撤销 */
export function useQuickMark() {
  const { records, addVisit, removeVisit } = useStore()
  const toast = useToast()

  return useCallback(
    async (type: TargetType, code: string) => {
      const place = getPlace(type, code)
      if (!place) return
      const record = records.find((r) => r.target_type === type && r.target_code === code)

      if (!record) {
        try {
          const created = await addVisit({
            target_type: type,
            target_code: code,
            date_precision: 'month',
            visit_start: currentMonth(),
            note: '',
          })
          toast(`已标记 ${place.name} · ${formatVisit(created.visit_start, created.date_precision)}`, {
            actionLabel: '撤销',
            onAction: () => {
              removeVisit(created.id).catch((err) => toast(errMessage(err), { tone: 'error' }))
            },
          })
        } catch (err) {
          toast(errMessage(err), { tone: 'error' })
        }
        return
      }

      try {
        await removeVisit(record.id)
      } catch (err) {
        toast(errMessage(err), { tone: 'error' })
        return
      }
      toast(`已取消标记 ${place.name}`, {
        actionLabel: '撤销',
        onAction: () => {
          // 记录已从库里删除，撤销需要重新记一笔
          addVisit({
            target_type: record.target_type,
            target_code: record.target_code,
            date_precision: record.date_precision,
            visit_start: record.visit_start,
            visit_end: record.visit_end,
            note: record.note,
          }).catch((err) => toast(errMessage(err), { tone: 'error' }))
        },
      })
    },
    [records, addVisit, removeVisit, toast],
  )
}
