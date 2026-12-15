import { useMemo } from 'react'
import { yearOf } from '../lib/date'
import { errMessage, useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import { useConfirm } from '../lib/confirm'
import type { VisitRecord } from '../types'
import { PageHeader } from '../components/Chrome'
import { RecordLine } from '../components/RecordLine'
import { EmptyState, ErrorBlock, LoadingBlock } from '../components/StateBlocks'
import { IconClock, IconPlus } from '../components/Icons'

interface RecordsProps {
  onEdit: (record: VisitRecord) => void
  onAdd: () => void
}

export function Records({ onEdit, onAdd }: RecordsProps) {
  const { status, error, records, reload, removeVisit } = useStore()
  const toast = useToast()
  const confirm = useConfirm()

  const groups = useMemo(() => {
    const map = new Map<string, VisitRecord[]>()
    for (const record of records) {
      const year = yearOf(record.visit_start)
      const list = map.get(year) ?? []
      list.push(record)
      map.set(year, list)
    }
    return [...map.entries()]
  }, [records])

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
    <div className="page">
      <PageHeader
        eyebrow="TIMELINE / 时间线"
        title="到访记录"
        subtitle={records.length ? `按时间倒序 · 共 ${records.length} 条` : '每一次出发，都值得留下日期'}
        aside={
          <button type="button" className="round-btn" onClick={onAdd} aria-label="新增记录">
            <IconPlus size={19} />
          </button>
        }
      />

      {status === 'loading' && <LoadingBlock lines={5} label="正在读取记录…" />}
      {status === 'error' && <ErrorBlock message={error ?? '未知错误'} onRetry={() => void reload()} />}

      {status === 'ready' &&
        (groups.length === 0 ? (
          <EmptyState
            icon={<IconClock size={26} />}
            title="时间线还是空的"
            description="记下第一笔到访，这里会按年份自动归档。"
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={onAdd}>
                <IconPlus size={16} /> 记一笔
              </button>
            }
          />
        ) : (
          <div className="timeline">
            {groups.map(([year, list]) => (
              <section className="tl-group" key={year}>
                <div className="tl-year">
                  <span className="tl-year__num">{year}</span>
                  <span className="tl-year__count">{list.length} 条</span>
                </div>
                <div className="tl-items">
                  {list.map((record) => (
                    <RecordLine
                      key={record.id}
                      record={record}
                      onEdit={() => onEdit(record)}
                      onDelete={() => handleDelete(record)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ))}

      {status === 'ready' && records.length > 0 && (
        <p className="footnote">点按任意记录可编辑时间与备注 · 删除后不可恢复</p>
      )}
    </div>
  )
}
