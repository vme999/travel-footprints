import { useEffect, useState } from 'react'
import { errMessage, useStore } from '../lib/store'
import { useToast } from '../lib/toast'
import { renderShareCard, saveShareCard, type ShareCard, type ShareMapKind } from '../lib/shareCard'
import { Sheet } from './Sheet'
import { Segmented } from './Segmented'
import { ErrorBlock } from './StateBlocks'
import { IconDownload } from './Icons'

interface ShareSheetProps {
  open: boolean
  onClose: () => void
}

export function ShareSheet({ open, onClose }: ShareSheetProps) {
  const { stats } = useStore()
  const toast = useToast()
  const [kind, setKind] = useState<ShareMapKind>('world')
  const [card, setCard] = useState<ShareCard | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [nonce, setNonce] = useState(0)

  const empty = stats.visitedCount === 0

  // 预览与保存共用同一个 PNG：切换地图时重新生成，关闭或切换时释放旧图
  useEffect(() => {
    if (!open || empty) return
    let alive = true
    let current: ShareCard | null = null
    setStatus('loading')
    setCard(null)
    renderShareCard(kind, stats)
      .then((result) => {
        if (!alive) {
          URL.revokeObjectURL(result.url)
          return
        }
        current = result
        setCard(result)
        setStatus('ready')
      })
      .catch((err: unknown) => {
        if (!alive) return
        setError(errMessage(err))
        setStatus('error')
      })
    return () => {
      alive = false
      if (current) URL.revokeObjectURL(current.url)
    }
  }, [open, kind, stats, empty, nonce])

  async function handleSave() {
    if (!card || saving) return
    setSaving(true)
    try {
      const result = await saveShareCard(card.blob, card.fileName)
      if (result === 'downloaded') toast('图片已保存到下载目录')
      else if (result === 'shared') toast('已调起系统分享，可保存到相册')
    } catch (err) {
      toast(errMessage(err), { tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="SHARE / 分享"
      title="分享卡片"
      footer={
        <div className="sheet__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleSave()}
            disabled={!card || saving || status !== 'ready'}
          >
            <IconDownload size={18} />
            {saving ? '保存中…' : status === 'loading' ? '生成中…' : '保存图片'}
          </button>
        </div>
      }
    >
      {empty ? (
        <p className="card__note">还没有足迹记录，先记一笔再来生成卡片。</p>
      ) : (
        <>
          <div className="share-tools">
            <Segmented
              compact
              value={kind}
              options={[
                { value: 'world', label: '世界' },
                { value: 'china', label: '中国' },
              ]}
              onChange={setKind}
              ariaLabel="切换卡片地图"
            />
          </div>
          <div className="share-preview">
            {status === 'loading' && <p className="share-preview__hint">正在生成卡片…</p>}
            {status === 'error' && <ErrorBlock message={error} onRetry={() => setNonce((n) => n + 1)} />}
            {card && <img className="share-preview__img" src={card.url} alt="分享卡片预览" />}
          </div>
          <p className="card__note">卡片只包含聚合数字，不含任何日期与行程备注。</p>
        </>
      )}
    </Sheet>
  )
}
