import { useMemo, useState } from 'react'
import { COUNTRIES, PROVINCES, groupCountriesByContinent, groupProvincesByRegion } from '../data'
import { currentMonth, formatVisit } from '../lib/date'
import { getPlace, type PlaceEntry } from '../lib/place'
import { errMessage, useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import type { TargetType } from '../types'
import { PageHeader } from '../components/Chrome'
import { Segmented } from '../components/Segmented'
import { EmptyState, ErrorBlock, LoadingBlock } from '../components/StateBlocks'
import { IconCheck, IconChevronDown, IconPin, IconPlus, IconSearch } from '../components/Icons'

type Filter = 'all' | 'visited' | 'unvisited'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'visited', label: '已到访' },
  { value: 'unvisited', label: '未到访' },
]

interface FootprintsProps {
  onOpenPlace: (target: { type: TargetType; code: string }) => void
}

export function Footprints({ onOpenPlace }: FootprintsProps) {
  const { status, error, records, stats, reload, addVisit, removeVisit } = useStore()
  const toast = useToast()
  const [tab, setTab] = useState<TargetType>('country')
  const [filter, setFilter] = useState<Filter>('all')
  const [keyword, setKeyword] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [adding, setAdding] = useState<string | null>(null)

  const isVisited = (type: TargetType, code: string) => {
    if (type === 'country') return stats.visitedCountries.has(code)
    return stats.visitedProvinces.has(code)
  }

  const groups = useMemo(() => {
    const raw =
      tab === 'country'
        ? groupCountriesByContinent().map((g) => ({
            key: g.key,
            items: g.items.map((c) => getPlace('country', c.code)).filter((x): x is PlaceEntry => !!x),
          }))
        : groupProvincesByRegion().map((g) => ({
            key: g.key,
            items: g.items.map((p) => getPlace('region', p.code)).filter((x): x is PlaceEntry => !!x),
          }))

    const q = keyword.trim().toLowerCase()
    const visitedOf = (type: TargetType, code: string) => {
      if (type === 'country') return stats.visitedCountries.has(code)
      return stats.visitedProvinces.has(code)
    }
    return raw
      .map((group) => ({
        key: group.key,
        items: group.items.filter((entry) => {
          const visited = visitedOf(entry.type, entry.code)
          if (filter === 'visited' && !visited) return false
          if (filter === 'unvisited' && visited) return false
          if (q && !entry.search.includes(q)) return false
          return true
        }),
      }))
      .filter((group) => group.items.length > 0)
  }, [tab, filter, keyword, stats.visitedCountries, stats.visitedProvinces])

  const tabCounts = useMemo(() => {
    const total = tab === 'country' ? COUNTRIES.length : PROVINCES.length
    const visited = tab === 'country' ? stats.visitedCountries.size : stats.visitedProvinces.size
    return { total, visited, unvisited: Math.max(total - visited, 0) }
  }, [tab, stats])

  const filterCounts: Record<Filter, number> = {
    all: tabCounts.total,
    visited: tabCounts.visited,
    unvisited: tabCounts.unvisited,
  }

  async function quickAdd(entry: PlaceEntry) {
    if (adding) return
    setAdding(entry.code)
    try {
      const record = await addVisit({
        target_type: entry.type,
        target_code: entry.code,
        date_precision: 'month',
        visit_start: currentMonth(),
        note: '',
      })
      toast(`已记下 ${entry.name} · ${formatVisit(currentMonth(), 'month')}`, {
        actionLabel: '撤销',
        onAction: () => {
          removeVisit(record.id).catch((err) => toast(errMessage(err), { tone: 'error' }))
        },
      })
    } catch (err) {
      toast(errMessage(err), { tone: 'error' })
    } finally {
      setAdding(null)
    }
  }

  function handleRowClick(entry: PlaceEntry) {
    if (isVisited(entry.type, entry.code)) {
      onOpenPlace({ type: entry.type, code: entry.code })
    } else {
      void quickAdd(entry)
    }
  }

  function toggleGroup(key: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const groupCollapsed = (key: string) => collapsed.has(`${tab}:${key}`)

  return (
    <div className="page">
      <PageHeader
        eyebrow="FOOTPRINTS / 足迹清单"
        title="足迹"
        subtitle={`已到访 ${stats.countryCount} 国 · ${stats.provinceCount} 个省级行政区`}
      />

      {status === 'loading' && <LoadingBlock lines={5} label="正在读取足迹清单…" />}
      {status === 'error' && <ErrorBlock message={error ?? '未知错误'} onRetry={() => void reload()} />}

      {status === 'ready' && (
        <>
          <div className="stick-tools">
            <Segmented
              value={tab}
              options={[
                { value: 'country', label: `国家 ${stats.countryCount}` },
                { value: 'region', label: `省份 ${stats.provinceCount}` },
              ]}
              onChange={(value) => {
                setTab(value)
                setKeyword('')
              }}
              ariaLabel="清单类型"
            />

            <div className="filter-row">
              <div className="chips" role="group" aria-label="到访筛选">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    className={`chip ${filter === f.value ? 'is-active' : ''}`}
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                  >
                    {f.label}
                    <em>{filterCounts[f.value]}</em>
                  </button>
                ))}
              </div>
            </div>

            <div className="search-field">
              <IconSearch size={16} />
              <input
                type="search"
                value={keyword}
                placeholder="搜索名称或代码"
                onChange={(e) => setKeyword(e.target.value)}
                aria-label="搜索足迹"
              />
            </div>
          </div>

          {filter === 'unvisited' && (
            <p className="hint-line">
              <IconPin size={13} /> 点选任意地点即可补录为「{formatVisit(currentMonth(), 'month')}」到访，可撤销
            </p>
          )}

          {groups.length === 0 ? (
            <EmptyState
              icon={<IconSearch size={26} />}
              title={keyword ? '没有匹配的地点' : filter === 'visited' ? '这一栏还没有足迹' : '这一栏已全部到访'}
              description={keyword ? '换个关键词试试，或切换筛选条件。' : '记一笔后，这里会自动更新。'}
            />
          ) : (
            <div className="fp-groups">
              {groups.map((group) => {
                const visitedCount = group.items.filter((i) => isVisited(i.type, i.code)).length
                const isCollapsed = groupCollapsed(group.key)
                return (
                  <section className="fp-group" key={group.key}>
                    <button
                      type="button"
                      className="fp-group__head"
                      onClick={() => toggleGroup(group.key)}
                      aria-expanded={!isCollapsed}
                    >
                      <span className="fp-group__name">{group.key}</span>
                      <span className="fp-group__stat">
                        {visitedCount}/{group.items.length}
                      </span>
                      <span className={`fp-group__caret ${isCollapsed ? 'is-collapsed' : ''}`} aria-hidden="true">
                        <IconChevronDown size={15} />
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div className="fp-list">
                        {group.items.map((entry) => {
                          const visited = isVisited(entry.type, entry.code)
                          return (
                            <button
                              type="button"
                              key={entry.code}
                              className={`fp-row ${visited ? 'is-visited' : ''}`}
                              onClick={() => handleRowClick(entry)}
                              aria-label={
                                visited ? `查看 ${entry.name} 的到访记录` : `把 ${entry.name} 记为已到访`
                              }
                            >
                              <span className={`fp-mark ${visited ? 'is-on' : ''}`} aria-hidden="true">
                                {visited && <IconCheck size={11} />}
                              </span>
                              <span className="fp-row__body">
                                <span className="fp-row__name">{entry.name}</span>
                                {entry.type === 'country' && (
                                  <span className="fp-row__path">{`${entry.meta} · ${entry.en ?? ''}`}</span>
                                )}
                              </span>
                              {visited ? (
                                <span className="fp-row__count">已到访</span>
                              ) : (
                                <span className="fp-row__count fp-row__count--empty" aria-hidden="true">
                                  {adding === entry.code ? '…' : <IconPlus size={14} />}
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
          )}

          <p className="footnote">
            {records.length > 0
              ? '每个地点只记一次：已到访的地点点按可查看或修改日期'
              : '还没有记录，先从「概览」记一笔吧'}
          </p>
        </>
      )}
    </div>
  )
}
