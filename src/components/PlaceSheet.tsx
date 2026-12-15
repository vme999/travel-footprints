import { useMemo } from 'react'
import { formatVisit } from '../lib/date'
import { getPlace } from '../lib/place'
import { useStore, errMessage } from '../lib/store'
import { useToast } from '../lib/toast'
import { useConfirm } from '../lib/confirm'
import type { TargetType, VisitRecord } from '../types'
import { Sheet } from './Sheet'
import { RecordLine } from './RecordLine'
import { EmptyState } from './StateBlocks'
import { IconPin } from './Icons'

interface PlaceSheetProps {
  open: boolean
  target: { type: TargetType; code: string } | null
  onClose: () => void
  onEdit: (record: VisitRecord) => void
  onAdd: (target: { type: TargetType; code: string }) => void
}

export function PlaceSheet({ open, target, onClose, onEdit, onAdd }: PlaceSheetProps) {
  const { records, removeVisit } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const place = target ? getPlace(target.type, target.code) : null
  const list = useMemo(
    () => (target ? records.filter((r) => r.target_type === target.type && r.target_code === target.code) : []),
    [records, target],
  )

  async function handleDelete(record: VisitRecord) {
    const ok = await confirm({
      title: '删除这条记录？',
      message: '删除后无法恢复，请确认不再需要这条记录。',
      confirmText: '删除',
      danger: true,
    })
    if (!ok) return
    try {
      await removeVisit(record.id)
      toast('已删除')
    } catch (err) {
      toast(errMessage(err), { tone: 'error' })
    }
  }

  return (
    <Sheet
      open={open && !!place}
      onClose={onClose}
      eyebrow="PLACE ARCHIVE"
      title={place?.name ?? '地点'}
      footer={
        place && list.length === 0 ? (
          <button type="button" className="btn btn--primary" onClick={() => onAdd({ type: place.type, code: place.code })}>
            记一笔
          </button>
        ) : null
      }
    >
      {place && (
        <>
          <div className="place-hero">
            <div>
              <p className="place-hero__path">{place.path}</p>
              <p className="place-hero__meta">
                {list[0]
                  ? `到访于 ${formatVisit(list[0].visit_start, list[0].date_precision)}`
                  : '还没有记录'}
              </p>
            </div>
            <span className="stamp" aria-hidden="true">
              <IconPin size={20} />
            </span>
          </div>
          {list.length === 0 ? (
            <EmptyState icon={<IconPin size={26} />} title="还没有记录" description="点下方按钮补上第一次到访。" />
          ) : (
            <div className="rec-list">
              {list.map((record) => (
                <RecordLine
                  key={record.id}
                  record={record}
                  showPlace={false}
                  onEdit={() => onEdit(record)}
                  onDelete={() => handleDelete(record)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}
