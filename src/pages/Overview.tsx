import { useStore } from '../lib/store'
import { AddFab, PageHeader } from '../components/Chrome'
import { MapCard } from '../components/MapCard'
import { StatGrid } from '../components/StatGrid'
import { ErrorBlock, LoadingBlock } from '../components/StateBlocks'

interface OverviewProps {
  onAdd: () => void
}

export function Overview({ onAdd }: OverviewProps) {
  const { status, error, records, stats, reload } = useStore()

  if (status === 'loading') {
    return (
      <div className="page">
        <PageHeader eyebrow="TRAVEL LOG / 旅行证件" title="旅行足迹" subtitle="正在打开你的旅行档案…" />
        <LoadingBlock lines={4} label="正在读取本地足迹…" />
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="page">
        <PageHeader eyebrow="TRAVEL LOG / 旅行证件" title="旅行足迹" subtitle="本地数据读取失败" />
        <ErrorBlock message={error ?? '未知错误'} onRetry={() => void reload()} />
      </div>
    )
  }

  return (
    <div className="page page--overview">
      <PageHeader
        eyebrow="TRAVEL LOG / 旅行证件"
        title="旅行足迹"
        subtitle={
          records.length
            ? `已到访 ${stats.countryCount} 国 · ${stats.provinceCount} 省区 · ${stats.visitedContinents.length} 大洲`
            : '从第一枚脚印开始，记录你去过的世界'
        }
        aside={
          <div className="page-head__aside">
            <div className="entry-stamp" aria-hidden="true">
              <span>TRAVEL</span>
              <strong>{stats.visitedCount}</strong>
              <span>ENTRIES</span>
            </div>
          </div>
        }
      />

      <div className="overview-body">
        <MapCard stats={stats} />
        <aside className="overview-side">
          <StatGrid stats={stats} />
          <p className="footnote">数据仅保存在当前浏览器 · 无账号 · 建议定期在「我的」导出备份</p>
        </aside>
      </div>

      <AddFab onClick={onAdd} />
    </div>
  )
}
