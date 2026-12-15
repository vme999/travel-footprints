import { useRef, useState } from 'react'
import { META } from '../data'
import { formatDateTime } from '../lib/date'
import { errMessage, useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import { parseImportPayload, type ImportSummary } from '../lib/transfer'
import { PageHeader } from '../components/Chrome'
import { Sheet } from '../components/Sheet'
import { ShareSheet } from '../components/ShareSheet'
import { ErrorBlock, LoadingBlock } from '../components/StateBlocks'
import { IconDownload, IconInfo, IconPin, IconRefresh, IconShare, IconUpload } from '../components/Icons'

export function Profile() {
  const { status, error, records, storage, exportJson, importRecords, reload } = useStore()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [exporting, setExporting] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [preview, setPreview] = useState<ImportSummary | null>(null)
  const [importing, setImporting] = useState<'merge' | 'replace' | null>(null)
  const [shareOpen, setShareOpen] = useState(false)

  function handleExport() {
    if (exporting) return
    setExporting(true)
    window.setTimeout(() => {
      try {
        const result = exportJson()
        toast(`已导出 ${result.count} 条记录 · ${result.fileName}`)
      } catch (err) {
        toast(errMessage(err), { tone: 'error' })
      } finally {
        setExporting(false)
      }
    }, 30)
  }

  async function handleFile(file: File | null | undefined) {
    if (!file) return
    setParsing(true)
    try {
      const text = await file.text()
      const summary = parseImportPayload(text)
      if (!summary.records.length) throw new Error('备份文件里没有可导入的记录')
      setPreview(summary)
    } catch (err) {
      toast(errMessage(err), { tone: 'error' })
    } finally {
      setParsing(false)
    }
  }

  async function doImport(mode: 'merge' | 'replace') {
    if (!preview || importing) return
    setImporting(mode)
    try {
      const result = await importRecords(preview.records, mode)
      setPreview(null)
      toast(
        mode === 'replace'
          ? `已覆盖导入 ${result.added} 条记录`
          : `已合并 ${result.added} 条记录${result.skipped ? `，跳过 ${result.skipped} 条重复` : ''}`,
      )
    } catch (err) {
      toast(errMessage(err), { tone: 'error' })
    } finally {
      setImporting(null)
    }
  }

  return (
    <div className="page">
      <PageHeader eyebrow="PROFILE / 我的档案" title="我的" subtitle="本地存储 · 无需账号 · 数据只属于你" />

      {status === 'loading' && <LoadingBlock lines={4} label="正在整理档案…" />}
      {status === 'error' && <ErrorBlock message={error ?? '未知错误'} onRetry={() => void reload()} />}

      {status === 'ready' && (
        <>
          {storage === 'localstorage' && (
            <div className="notice" role="status">
              <IconInfo size={16} />
              <span>当前浏览器无法使用 IndexedDB，已自动降级为 localStorage，功能不受影响。</span>
            </div>
          )}

          <section className="card">
            <div className="card__head">
              <p className="eyebrow">SHARE</p>
              <h2 className="card__title">分享卡片</h2>
            </div>
            <p className="card__note">生成一张只含聚合数字的足迹地图卡片，可保存到相册或分享给朋友。</p>
            <div className="card__actions">
              <button type="button" className="btn btn--primary" onClick={() => setShareOpen(true)}>
                <IconShare size={18} />
                生成分享卡片
              </button>
            </div>
          </section>

          <section className="card">
            <div className="card__head">
              <p className="eyebrow">ARCHIVE</p>
              <h2 className="card__title">本地档案</h2>
            </div>
            <dl className="kv">
              <div className="kv__row">
                <dt>到访地点</dt>
                <dd>{records.length} 个</dd>
              </div>
              <div className="kv__row">
                <dt>存储方式</dt>
                <dd>{storage === 'indexeddb' ? 'IndexedDB（本机浏览器）' : 'localStorage（降级）'}</dd>
              </div>
              <div className="kv__row">
                <dt>字典版本</dt>
                <dd>
                  v{META.version}
                  <span className="kv__sub">
                    {META.counts.countries} 国家 · {META.counts.provinces} 省区
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="card">
            <div className="card__head">
              <p className="eyebrow">BACKUP</p>
              <h2 className="card__title">备份与迁移</h2>
            </div>
            <div className="action-grid">
              <button type="button" className="action-tile" onClick={handleExport} disabled={exporting}>
                <span className="action-tile__icon">
                  <IconDownload size={20} />
                </span>
                <span className="action-tile__label">{exporting ? '导出中…' : '导出 JSON'}</span>
                <span className="action-tile__desc">包含全部记录，可跨设备迁移</span>
              </button>
              <button
                type="button"
                className="action-tile"
                onClick={() => fileRef.current?.click()}
                disabled={parsing}
              >
                <span className="action-tile__icon">
                  <IconUpload size={20} />
                </span>
                <span className="action-tile__label">{parsing ? '校验中…' : '导入 JSON'}</span>
                <span className="action-tile__desc">选择本应用导出的备份文件</span>
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                void handleFile(file)
              }}
            />
            <p className="card__note">
              导入前会校验每条记录的地点、时间精度与日期；无法识别的记录会被跳过并提示数量。
            </p>
          </section>

          <section className="card card--plain">
            <div className="card__head">
              <p className="eyebrow">ABOUT</p>
              <h2 className="card__title">关于这本旅行档案</h2>
            </div>
            <p className="about-text">
              足迹数据保存在当前浏览器的本地数据库，不上传服务器，也没有账号体系。清理浏览器数据会一起清除，请定期导出备份。
            </p>
            <ul className="about-list">
              <li>
                <IconPin size={15} /> 国家使用 ISO 3166-1 两位代码；中国省级行政区使用行政区划代码。
              </li>
              <li>
                <IconRefresh size={15} /> 字典版本 v{META.version}，更新字典不会影响已记录的数据。
              </li>
              <li>
                <IconInfo size={15} /> 地图仅作足迹示意，不作为行政边界依据。
              </li>
            </ul>
          </section>

          <p className="footnote">Travel Footprints · 纯静态网页 · 数据不离开这台设备</p>
        </>
      )}

      <Sheet
        open={!!preview}
        onClose={() => (importing ? undefined : setPreview(null))}
        eyebrow="IMPORT BACKUP"
        title="导入备份"
        footer={
          preview ? (
            <div className="sheet__actions sheet__actions--split">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => void doImport('replace')}
                disabled={!!importing}
              >
                {importing === 'replace' ? '覆盖中…' : '覆盖导入'}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void doImport('merge')}
                disabled={!!importing}
              >
                {importing === 'merge' ? '合并中…' : '合并导入'}
              </button>
            </div>
          ) : null
        }
      >
        {preview && (
          <div className="import-preview">
            <dl className="kv">
              <div className="kv__row">
                <dt>文件记录</dt>
                <dd>{preview.total} 条</dd>
              </div>
              <div className="kv__row">
                <dt>可导入</dt>
                <dd>{preview.records.length} 条</dd>
              </div>
              {preview.skipped > 0 && (
                <div className="kv__row">
                  <dt>跳过</dt>
                  <dd className="is-warn">{preview.skipped} 条（地点或时间无法识别）</dd>
                </div>
              )}
              {preview.normalized > 0 && (
                <div className="kv__row">
                  <dt>自动修复</dt>
                  <dd>{preview.normalized} 条（补齐编号或时间范围）</dd>
                </div>
              )}
              <div className="kv__row">
                <dt>时间范围</dt>
                <dd>
                  {preview.oldest && preview.newest
                    ? `${preview.oldest.replaceAll('-', '.')} — ${preview.newest.replaceAll('-', '.')}`
                    : '—'}
                </dd>
              </div>
              <div className="kv__row">
                <dt>来源字典</dt>
                <dd>{preview.dictionaryVersion ? `v${preview.dictionaryVersion}` : '未知版本'}</dd>
              </div>
              {preview.exportedAt && (
                <div className="kv__row">
                  <dt>导出时间</dt>
                  <dd>{formatDateTime(preview.exportedAt)}</dd>
                </div>
              )}
            </dl>
            <p className="card__note">
              合并导入会跳过同编号记录，不影响现有数据；覆盖导入会清空当前全部记录后写入备份。
            </p>
          </div>
        )}
      </Sheet>

      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  )
}
