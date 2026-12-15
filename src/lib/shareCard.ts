import { geoGraticule10, geoPath } from 'd3-geo'
import { COUNTRIES, PROVINCES } from '../data'
import {
  CHINA_SIZE,
  SOUTH_SEA_SIZE,
  WORLD_SIZE,
  createChinaProjection,
  createSouthSeaProjection,
  createWorldProjection,
  loadGeoData,
  splitSouthSea,
  type MapData,
} from './geo'
import { SOUTH_SEA_DASHES } from './southSeaDashes'
import type { FootprintStats } from './stats'

export type ShareMapKind = 'world' | 'china'

export interface ShareCard {
  blob: Blob
  /** 预览地址，调用方负责在不用时 revoke */
  url: string
  fileName: string
}

export type SaveResult = 'shared' | 'downloaded' | 'cancelled'

/* ---------- 画布与版式（单位：卡片像素，约为页面 CSS 像素的 2.4 倍） ---------- */

const CARD_W = 1080
const CARD_H = 1440
const EXPORT_SCALE = 2

const PAD = 64
const CONTENT_W = CARD_W - PAD * 2
const MAP_CARD_Y = 296
const MAP_CARD_H = 776
const MAP_CARD_PAD = 38
const MAP_FRAME = { x: PAD + MAP_CARD_PAD, y: 432, w: CONTENT_W - MAP_CARD_PAD * 2, h: 556 }
const MAP_FRAME_RADIUS = 29
const STATS_Y = 1104
const STAT_H = 224
const STAT_GAP = 28
const FOOT_Y = 1372

/* ---------- 设计变量：直接读取 :root，卡片不维护第二套色值 ---------- */

const TOKEN_NAMES = [
  '--paper',
  '--cream',
  '--ink',
  '--ink-soft',
  '--muted',
  '--line',
  '--line-strong',
  '--stamp',
  '--stamp-deep',
  '--pine',
  '--pine-deep',
  '--stat-scope-from',
  '--stat-scope-to',
  '--map-sea',
  '--map-sea-from',
  '--map-sea-to',
  '--map-empty',
  '--map-line',
  '--map-province-line',
  '--serif',
  '--sans',
  '--mono',
] as const

type TokenName = (typeof TOKEN_NAMES)[number]
type Tokens = Record<TokenName, string>

function readTokens(): Tokens {
  const style = getComputedStyle(document.documentElement)
  const tokens = {} as Tokens
  for (const name of TOKEN_NAMES) tokens[name] = style.getPropertyValue(name).trim()
  return tokens
}

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** 字体与字号走 class，填充色一律用属性，避免 CSS 规则盖掉属性 */
function styleText(t: Tokens): string {
  return `
    .c-eyebrow { font-family: ${t['--mono']}; font-size: 24px; letter-spacing: 4.8px; }
    .c-title { font-family: ${t['--serif']}; font-size: 84px; font-weight: 700; letter-spacing: 1.7px; }
    .c-sub { font-family: ${t['--sans']}; font-size: 30px; }
    .c-stamp-label { font-family: ${t['--mono']}; font-size: 23px; letter-spacing: 3.2px; text-anchor: middle; }
    .c-stamp-label--wide { font-size: 20px; letter-spacing: 1px; }
    .c-stamp-num { font-family: ${t['--serif']}; font-size: 60px; font-weight: 700; text-anchor: middle; }
    .c-card-eyebrow { font-family: ${t['--mono']}; font-size: 22px; letter-spacing: 4.4px; }
    .c-card-title { font-family: ${t['--serif']}; font-size: 41px; font-weight: 700; }
    .c-legend { font-family: ${t['--sans']}; font-size: 26px; }
    .c-stat-label { font-family: ${t['--sans']}; font-size: 29px; letter-spacing: 2.3px; }
    .c-stat-value { font-family: ${t['--serif']}; font-size: 78px; font-weight: 600; letter-spacing: -1.6px; }
    .c-stat-sub { font-family: ${t['--mono']}; font-size: 24px; }
    .c-foot { font-family: ${t['--mono']}; font-size: 24px; text-anchor: middle; }
    .c-grid { fill: none; stroke: ${t['--ink']}; stroke-opacity: 0.09; stroke-width: 0.7; }
    .c-outline { fill: none; stroke: ${t['--ink']}; stroke-opacity: 0.22; stroke-width: 1; }
    .c-land { fill: ${t['--map-empty']}; stroke: ${t['--map-line']}; stroke-width: 0.55; }
    .c-land.is-visited { fill: ${t['--pine']}; stroke: ${t['--pine-deep']}; }
    .c-province { fill: ${t['--map-empty']}; stroke: ${t['--map-province-line']}; stroke-width: 0.7; }
    .c-province.is-visited { fill: ${t['--pine']}; stroke: ${t['--pine-deep']}; }
    .c-marker-ring { fill: none; stroke: ${t['--stamp']}; stroke-width: 1.3; stroke-dasharray: 2.4 2.4; opacity: 0.9; }
    .c-marker-dot { fill: ${t['--stamp']}; stroke: ${t['--cream']}; stroke-width: 1.1; }
    .c-inset-bg { fill: ${t['--cream']}; stroke: ${t['--line']}; stroke-width: 0.8; }
    .c-inset-dash { fill: none; stroke: ${t['--ink-soft']}; stroke-opacity: 0.6; stroke-width: 1.05; stroke-linecap: round; }
  `
}

/* ---------- 地图（无交互版，与页面地图共用投影与数据） ---------- */

function worldMap(data: MapData, stats: FootprintStats): string {
  const projection = createWorldProjection()
  const path = geoPath(projection)
  const taiwanVisited = stats.visitedProvinces.has('710000')
  const geoCodes = new Set(data.features.map((f) => String(f.id ?? '')).filter(Boolean))

  const lands = data.features
    .map((feature) => {
      const code = feature.properties.code
      const visited = code ? (code === 'TW' ? taiwanVisited : stats.visitedCountries.has(code)) : false
      return `<path class="c-land${visited ? ' is-visited' : ''}" d="${path(feature) ?? ''}"/>`
    })
    .join('')

  const markers = COUNTRIES.filter((c) => stats.visitedCountries.has(c.code) && !geoCodes.has(c.code))
    .map((c) => {
      const point = projection(c.latlng)
      if (!point) return ''
      const [x, y] = [point[0].toFixed(1), point[1].toFixed(1)]
      return `<circle class="c-marker-ring" cx="${x}" cy="${y}" r="10"/><circle class="c-marker-dot" cx="${x}" cy="${y}" r="4.6"/>`
    })
    .join('')

  return `<svg x="${MAP_FRAME.x}" y="${MAP_FRAME.y}" width="${MAP_FRAME.w}" height="${MAP_FRAME.h}" viewBox="0 0 ${WORLD_SIZE.w} ${WORLD_SIZE.h}" preserveAspectRatio="xMidYMid meet">
      <path class="c-grid" d="${path(geoGraticule10()) ?? ''}"/>
      ${lands}${markers}
      <path class="c-outline" d="${path({ type: 'Sphere' }) ?? ''}"/>
    </svg>`
}

function chinaMap(data: MapData, stats: FootprintStats): string {
  const { main, south } = splitSouthSea(data)
  const projection = createChinaProjection(main)
  const path = geoPath(projection)

  const provinces = main.features
    .map((feature) => {
      const code = feature.properties.code ?? ''
      const visited = stats.visitedProvinces.has(code)
      return `<path class="c-province${visited ? ' is-visited' : ''}" d="${path(feature) ?? ''}"/>`
    })
    .join('')

  const insetPath = geoPath(createSouthSeaProjection(south, SOUTH_SEA_DASHES))
  const insetW = 90
  const insetH = 120
  // 附图锚定在地图框右下角，与页面地图的 .map-inset 一致
  const insetX = MAP_FRAME.x + MAP_FRAME.w - insetW - 28
  const insetY = MAP_FRAME.y + MAP_FRAME.h - insetH - 28
  const islets = south.features
    .map((feature) => {
      const code = feature.properties.code ?? ''
      const visited = stats.visitedProvinces.has(code)
      return `<path class="c-province${visited ? ' is-visited' : ''}" d="${insetPath(feature) ?? ''}"/>`
    })
    .join('')
  const inset = `<svg x="${insetX}" y="${insetY}" width="${insetW}" height="${insetH}" viewBox="0 0 ${SOUTH_SEA_SIZE.w} ${SOUTH_SEA_SIZE.h}">
      <rect class="c-inset-bg" x="0.5" y="0.5" width="${SOUTH_SEA_SIZE.w - 1}" height="${SOUTH_SEA_SIZE.h - 1}"/>
      ${islets}
      <path class="c-inset-dash" d="${insetPath(SOUTH_SEA_DASHES) ?? ''}"/>
    </svg>`

  return `<svg x="${MAP_FRAME.x}" y="${MAP_FRAME.y}" width="${MAP_FRAME.w}" height="${MAP_FRAME.h}" viewBox="0 0 ${CHINA_SIZE.w} ${CHINA_SIZE.h}" preserveAspectRatio="xMidYMid meet">
      ${provinces}
    </svg>${inset}`
}

/* ---------- 卡片各区块 ---------- */

function header(stats: FootprintStats, kind: ShareMapKind, t: Tokens): string {
  const cx = CARD_W - PAD - 91
  const cy = 158
  const isWorld = kind === 'world'
  const parts = isWorld
    ? [`${stats.countryCount} 国`, `${stats.visitedContinents.length} 大洲`]
    : [`${stats.provinceCount} 省区`, `${stats.visitedRegions.length} 个区域`]
  const subtitle = stats.visitedCount ? `已到访 ${parts.join(' · ')}` : '从第一枚脚印开始，记录你去过的世界'
  const stampNumber = isWorld ? stats.countryCount : stats.provinceCount
  const stampLabel = isWorld ? 'COUNTRIES' : 'PROVINCES'
  return `
    <text class="c-eyebrow" x="${PAD}" y="100" fill="${t['--stamp']}">TRAVEL LOG / 旅行证件</text>
    <text class="c-title" x="${PAD}" y="200" fill="${t['--ink']}">旅行足迹</text>
    <text class="c-sub" x="${PAD}" y="252" fill="${t['--muted']}">${esc(subtitle)}</text>
    <g transform="rotate(-9 ${cx} ${cy})" opacity="0.9">
      <circle cx="${cx}" cy="${cy}" r="90" fill="none" stroke="${t['--stamp']}" stroke-width="3.6" stroke-dasharray="10 8"/>
      <text class="c-stamp-label" x="${cx}" y="${cy - 30}" fill="${t['--stamp']}">TRAVEL</text>
      <text class="c-stamp-num" x="${cx}" y="${cy + 22}" fill="${t['--stamp']}">${stampNumber}</text>
      <text class="c-stamp-label c-stamp-label--wide" x="${cx}" y="${cy + 56}" fill="${t['--stamp']}">${stampLabel}</text>
    </g>`
}

function mapCard(map: string, kind: ShareMapKind, t: Tokens): string {
  const { x, y, w, h } = MAP_FRAME
  const sea = kind === 'world' ? 'url(#ocean)' : t['--map-sea']
  const legendY = y + h + 44
  return `
    <rect x="${PAD}" y="${MAP_CARD_Y}" width="${CONTENT_W}" height="${MAP_CARD_H}" rx="38" fill="${t['--cream']}" stroke="${t['--line']}" stroke-width="2"/>
    <text class="c-card-eyebrow" x="${x}" y="${MAP_CARD_Y + 60}" fill="${t['--stamp']}">ATLAS / 地图</text>
    <text class="c-card-title" x="${x}" y="${MAP_CARD_Y + 112}" fill="${t['--ink']}">足迹地图</text>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${MAP_FRAME_RADIUS}" fill="${sea}"/>
    <g clip-path="url(#frameClip)">${map}</g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${MAP_FRAME_RADIUS}" fill="none" stroke="${t['--line']}" stroke-width="2"/>
    <rect x="${x}" y="${legendY - 19}" width="24" height="24" rx="5" fill="${t['--pine']}" stroke="${t['--pine']}"/>
    <text class="c-legend" x="${x + 34}" y="${legendY}" fill="${t['--muted']}">已到访</text>
    <rect x="${x + 150}" y="${legendY - 19}" width="24" height="24" rx="5" fill="${t['--map-empty']}" stroke="${t['--line']}"/>
    <text class="c-legend" x="${x + 184}" y="${legendY}" fill="${t['--muted']}">未到访</text>`
}

interface StatItem {
  label: string
  value: number
  /** 说明文字，最多两行 */
  sub: string[]
}

/** 名称列表按每行 4 个拆行，避免超出卡片宽度 */
function nameLines(names: string[]): string[] {
  if (!names.length) return ['还没有记录']
  const lines: string[] = []
  for (let i = 0; i < names.length; i += 4) lines.push(names.slice(i, i + 4).join(' · '))
  return lines.slice(0, 2)
}

function statRow(stats: FootprintStats, kind: ShareMapKind, t: Tokens): string {
  const isWorld = kind === 'world'
  const scopeItem: StatItem = isWorld
    ? {
        label: '国家',
        value: stats.countryCount,
        sub: [`共 ${COUNTRIES.length}`],
      }
    : {
        label: '省级行政区',
        value: stats.provinceCount,
        sub: [`覆盖 ${Math.round((stats.provinceCount / PROVINCES.length) * 100)}% · 共 ${PROVINCES.length}`],
      }
  const items: StatItem[] = [
    scopeItem,
    {
      label: isWorld ? '大洲' : '区域',
      value: (isWorld ? stats.visitedContinents : stats.visitedRegions).length,
      sub: nameLines(isWorld ? stats.visitedContinents : stats.visitedRegions),
    },
  ]
  const statW = (CONTENT_W - STAT_GAP * (items.length - 1)) / items.length

  return items
    .map((item, i) => {
      const x = PAD + i * (statW + STAT_GAP)
      const subs = item.sub
        .map(
          (line, index) =>
            `<text class="c-stat-sub" x="${x + 30}" y="${STATS_Y + 170 + index * 26}" fill="${t['--muted']}">${esc(line)}</text>`,
        )
        .join('')
      return `
    <rect x="${x}" y="${STATS_Y}" width="${statW}" height="${STAT_H}" rx="34" fill="url(#statScope)" stroke="${t['--line']}" stroke-width="2"/>
    <text class="c-stat-label" x="${x + 30}" y="${STATS_Y + 56}" fill="${t['--muted']}">${esc(item.label)}</text>
    <text class="c-stat-value" x="${x + 30}" y="${STATS_Y + 136}" fill="${t['--stamp-deep']}">${item.value}</text>
    ${subs}`
    })
    .join('')
}

function buildCardSvg(kind: ShareMapKind, stats: FootprintStats, data: MapData, t: Tokens): string {
  const map = kind === 'world' ? worldMap(data, stats) : chinaMap(data, stats)
  const { x, y, w, h } = MAP_FRAME
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
  <style>${styleText(t)}</style>
  <defs>
    <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="6" cy="6" r="1.7" fill="${t['--ink']}" fill-opacity="0.05"/>
    </pattern>
    <linearGradient id="ocean" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${t['--map-sea-from']}"/>
      <stop offset="100%" stop-color="${t['--map-sea-to']}"/>
    </linearGradient>
    <linearGradient id="statScope" x1="0.33" y1="0.03" x2="0.67" y2="0.97">
      <stop offset="0%" stop-color="${t['--stat-scope-from']}"/>
      <stop offset="100%" stop-color="${t['--stat-scope-to']}"/>
    </linearGradient>
    <clipPath id="frameClip">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${MAP_FRAME_RADIUS}"/>
    </clipPath>
  </defs>
  <rect width="${CARD_W}" height="${CARD_H}" fill="${t['--paper']}"/>
  <rect width="${CARD_W}" height="${CARD_H}" fill="url(#dots)"/>
  ${header(stats, kind, t)}
  ${mapCard(map, kind, t)}
  ${statRow(stats, kind, t)}
  <text class="c-foot" x="${CARD_W / 2}" y="${FOOT_Y}" fill="${t['--muted']}">旅行足迹 · 足迹示意，不作边界依据</text>
</svg>`
}

/* ---------- 渲染与保存 ---------- */

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('卡片渲染失败，请重试'))
    image.src = src
  })
}

async function svgToPng(svg: string): Promise<Blob> {
  const source = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = await loadImage(source)
    const canvas = document.createElement('canvas')
    canvas.width = CARD_W * EXPORT_SCALE
    canvas.height = CARD_H * EXPORT_SCALE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('当前浏览器不支持导出图片')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败，请重试'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(source)
  }
}

/** 预览与导出共用同一个 PNG，避免两条渲染链路产生差异 */
export async function renderShareCard(kind: ShareMapKind, stats: FootprintStats): Promise<ShareCard> {
  const data = await loadGeoData(kind === 'world' ? 'world' : 'china-provinces')
  const blob = await svgToPng(buildCardSvg(kind, stats, data, readTokens()))
  return { blob, url: URL.createObjectURL(blob), fileName: `travel-footprints-${kind}.png` }
}

export async function saveShareCard(blob: Blob, fileName: string): Promise<SaveResult> {
  const file = new File([blob], fileName, { type: 'image/png' })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '旅行足迹' })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
