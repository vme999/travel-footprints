import { useEffect, useMemo, useState } from 'react'
import { groupCountriesByContinent, groupProvincesByRegion } from '../data'
import { currentMonth, currentYear, formatVisit, isValidVisitDate, todayISO, yearsBack } from '../lib/date'
import { getPlace, placeKey, searchPlaces, type PlaceEntry } from '../lib/place'
import { useStore, errMessage } from '../lib/store'
import { useToast } from '../lib/toast'
import { useConfirm } from '../lib/confirm'
import type { DatePrecision, TargetType, VisitRecord } from '../types'
import { Sheet } from './Sheet'
import { Segmented } from './Segmented'
import { IconPin, IconSearch, IconTrash } from './Icons'

interface VisitSheetProps {
  open: boolean
  editing: VisitRecord | null
  preset: { type: TargetType; code: string } | null
  onClose: () => void
}

const TYPE_OPTIONS: { value: TargetType; label: string }[] = [
  { value: 'country', label: '国家' },
  { value: 'region', label: '省份' },
]

const PRECISION_OPTIONS: { value: DatePrecision; label: string }[] = [
  { value: 'year', label: '年' },
  { value: 'month', label: '月' },
  { value: 'day', label: '日' },
]

export function VisitSheet({ open, editing, preset, onClose }: VisitSheetProps) {
  const { addVisit, updateVisit, removeVisit, stats } = useStore()
  const toast = useToast()
  const confirm = useConfirm()

  const [type, setType] = useState<TargetType>('country')
  const [place, setPlace] = useState<PlaceEntry | null>(null)
  const [keyword, setKeyword] = useState('')
  const [picking, setPicking] = useState(true)
  const [precision, setPrecision] = useState<DatePrecision>('month')
  const [dateValue, setDateValue] = useState(currentMonth())
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setKeyword('')
    setError(null)
    setSaving(false)
    if (editing) {
      setType(editing.target_type)
      setPlace(getPlace(editing.target_type, editing.target_code))
      setPicking(false)
      setPrecision(editing.date_precision)
      setDateValue(editing.visit_start)
      setNote(editing.note)
      return
    }
    const initial = preset ? getPlace(preset.type, preset.code) : null
    setType(preset?.type ?? 'country')
    setPlace(initial)
    setPicking(!initial)
    setPrecision('month')
    setDateValue(currentMonth())
    setNote('')
  }, [open, editing, preset])

  const groups = useMemo<{ key: string; items: PlaceEntry[] }[]>(() => {
    const q = keyword.trim()
    if (q) return [{ key: '搜索结果', items: searchPlaces(type, q) }]
    if (type === 'country') {
      return groupCountriesByContinent().map((g) => ({
        key: g.key,
        items: g.items.map((c) => getPlace('country', c.code)).filter((x): x is PlaceEntry => !!x),
      }))
    }
    if (type === 'region') {
      return groupProvincesByRegion().map((g) => ({
        key: g.key,
        items: g.items.map((p) => getPlace('region', p.code)).filter((x): x is PlaceEntry => !!x),
      }))
    }
    return []
  }, [type, keyword])

  const years = useMemo(() => {
    const list = yearsBack(currentYear(), 90)
    const selectedYear = Number(dateValue.slice(0, 4))
    if (selectedYear && !list.includes(selectedYear)) list.push(selectedYear)
    return list
  }, [dateValue])

  const maxValue = precision === 'year' ? String(currentYear()) : precision === 'month' ? currentMonth() : todayISO()

  function changeType(next: TargetType) {
    setType(next)
    setPlace(null)
    setPicking(true)
    setKeyword('')
    setError(null)
  }

  function choosePlace(entry: PlaceEntry) {
    setPlace(entry)
    setPicking(false)
    setError(null)
  }

  function changePrecision(next: DatePrecision) {
    setPrecision(next)
    setError(null)
    setDateValue((prev) => {
      if (next === 'year') return prev.slice(0, 4)
      if (next === 'month') return prev.length >= 7 ? prev.slice(0, 7) : `${prev.slice(0, 4)}-01`
      return prev.length >= 10 ? prev : `${prev.slice(0, 7)}-01`
    })
  }

  async function handleSave() {
    if (!place) {
      setError('请先选择一个地点')
      return
    }
    if (!isValidVisitDate(dateValue, precision)) {
      setError('时间格式不正确，请重新选择')
      return
    }
    if (dateValue > maxValue) {
      setError('到访时间不能晚于今天')
      return
    }
    setSaving(true)
    setError(null)
    try {
      if (editing) {
        await updateVisit(editing.id, {
          date_precision: precision,
          visit_start: dateValue,
          visit_end: null,
          note,
        })
        toast('记录已更新')
      } else {
        await addVisit({
          target_type: place.type,
          target_code: place.code,
          date_precision: precision,
          visit_start: dateValue,
          visit_end: null,
          note,
        })
        toast(`已记下 ${place.name} · ${formatVisit(dateValue, precision)}`)
      }
      onClose()
    } catch (err) {
      setSaving(false)
      setError(errMessage(err))
    }
  }

  async function handleDelete() {
    if (!editing) return
    const ok = await confirm({
      title: '删除这条记录？',
      message: '删除后无法恢复，请确认不再需要这条记录。',
      confirmText: '删除',
      danger: true,
    })
    if (!ok) return
    setSaving(true)
    try {
      await removeVisit(editing.id)
      onClose()
      toast('已删除')
    } catch (err) {
      setSaving(false)
      setError(errMessage(err))
    }
  }

  const placeVisited = place ? stats.visitedPlaces.has(placeKey(place.type, place.code)) : false

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow={editing ? 'EDIT ENTRY' : 'NEW ENTRY'}
      title={editing ? '编辑记录' : '记一笔'}
      footer={
        <div className={`sheet__actions ${editing ? 'sheet__actions--split' : ''}`}>
          {editing && (
            <button type="button" className="btn btn--danger-ghost" onClick={handleDelete} disabled={saving}>
              <IconTrash size={17} /> 删除
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleSave}
            disabled={saving || !place || (!editing && placeVisited)}
          >
            {saving ? '保存中…' : editing ? '保存修改' : '保存这一笔'}
          </button>
        </div>
      }
    >
      <div className="step">
        <p className="step__label">
          <span>01</span> 地点
        </p>
        {place && !picking && !editing && placeVisited && (
          <p className="card__note">这个地点已经记过了，每个地点只记一次；可在「到访记录」里编辑那条记录。</p>
        )}
        {place && !picking ? (
          <div className="picked">
            <span className="picked__icon">
              <IconPin size={19} />
            </span>
            <div className="picked__body">
              <p className="picked__name">{place.name}</p>
              <p className="picked__path">
                {place.path}
                {placeVisited ? ' · 已到访' : ' · 尚未到访'}
              </p>
            </div>
            {!editing && (
              <button type="button" className="text-btn" onClick={() => setPicking(true)}>
                更换
              </button>
            )}
          </div>
        ) : (
          <div className="place-picker">
            <Segmented value={type} options={TYPE_OPTIONS} onChange={changeType} ariaLabel="选择地点类型" compact />
            <div className="search-field">
              <IconSearch size={16} />
              <input
                type="search"
                value={keyword}
                placeholder={type === 'region' ? '搜索省份，如 广东' : '搜索国家，如 日本 / JP'}
                onChange={(e) => setKeyword(e.target.value)}
                aria-label="搜索地点"
              />
            </div>
            <div className="place-list">
              {groups.every((g) => g.items.length === 0) ? (
                <p className="place-list__empty">没有匹配的地点，换个关键词试试</p>
              ) : (
                groups.map((group) =>
                  group.items.length ? (
                    <div key={group.key} className="place-group">
                      <p className="place-group__label">{group.key}</p>
                      {group.items.map((entry) => {
                        const visited = stats.visitedPlaces.has(placeKey(entry.type, entry.code))
                        return (
                          <button
                            type="button"
                            key={entry.code}
                            className="place-opt"
                            onClick={() => choosePlace(entry)}
                          >
                            <span className="place-opt__name">{entry.name}</span>
                            {entry.type === 'country' && (
                              <span className="place-opt__path">{`${entry.meta} · ${entry.en ?? ''}`}</span>
                            )}
                            {visited && <span className="place-opt__badge">已到访</span>}
                          </button>
                        )
                      })}
                    </div>
                  ) : null,
                )
              )}
            </div>
          </div>
        )}
      </div>

      <div className="step">
        <p className="step__label">
          <span>02</span> 到访时间
        </p>
        <Segmented value={precision} options={PRECISION_OPTIONS} onChange={changePrecision} ariaLabel="时间精度" />
        <div className="date-row">
          {precision === 'year' && (
            <select
              className="field field--select"
              value={dateValue}
              onChange={(e) => setDateValue(e.target.value)}
              aria-label="到访年份"
            >
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y} 年
                </option>
              ))}
            </select>
          )}
          {precision === 'month' && (
            <input
              type="month"
              className="field"
              value={dateValue}
              max={currentMonth()}
              onChange={(e) => setDateValue(e.target.value)}
              aria-label="到访月份"
            />
          )}
          {precision === 'day' && (
            <input
              type="date"
              className="field"
              value={dateValue}
              max={todayISO()}
              onChange={(e) => setDateValue(e.target.value)}
              aria-label="到访日期"
            />
          )}
        </div>
      </div>

      <div className="step">
        <p className="step__label">
          <span>03</span> 备注 <em>选填</em>
        </p>
        <textarea
          className="field field--area"
          rows={2}
          maxLength={200}
          value={note}
          placeholder="和谁一起、吃了什么、最难忘的一刻……"
          onChange={(e) => setNote(e.target.value)}
          aria-label="备注"
        />
        <p className="step__counter">{note.length}/200</p>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Sheet>
  )
}
