import { PRECISION_LABEL, formatStamp, formatVisit } from '../lib/date'
import { recordPlace } from '../lib/place'
import type { VisitRecord } from '../types'
import { IconTrash } from './Icons'

interface RecordLineProps {
  record: VisitRecord
  onEdit: () => void
  onDelete?: () => void
  showPlace?: boolean
}

export function RecordLine({ record, onEdit, onDelete, showPlace = true }: RecordLineProps) {
  const place = recordPlace(record)
  const stamp = formatStamp(record.visit_start, record.date_precision)

  return (
    <div className="rec-line">
      <div className={`rec-stamp ${record.date_precision === 'day' ? 'rec-stamp--day' : ''}`} aria-hidden="true">
        <span className="rec-stamp__top">{stamp.top}</span>
        <span className="rec-stamp__bottom">{stamp.bottom}</span>
      </div>
      <button type="button" className="rec-line__main" onClick={onEdit} aria-label={`编辑 ${place?.name ?? ''} 的记录`}>
        <span className="rec-line__title">
          {showPlace ? place?.name ?? record.target_code : record.note || '这次没有留备注'}
        </span>
        <span className="rec-line__meta">
          {showPlace ? (
            <>
              {place?.path ?? ''}
              {record.note ? <span className="rec-line__note"> · {record.note}</span> : null}
            </>
          ) : (
            <>
              按{PRECISION_LABEL[record.date_precision]}记录
              {record.visit_end ? ` · 至 ${formatVisit(record.visit_end, record.date_precision)}` : ''}
            </>
          )}
        </span>
      </button>
      {onDelete && (
        <button type="button" className="icon-btn icon-btn--quiet" aria-label="删除记录" onClick={onDelete}>
          <IconTrash size={17} />
        </button>
      )}
    </div>
  )
}
