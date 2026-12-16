#!/usr/bin/env node
/**
 * 数据构建脚本：生成真实字典与地图数据
 *  - 国家：world-countries（ISO 3166-1 alpha-2 + 中文名 + 大洲）
 *  - 世界地图：world-atlas countries-110m（TopoJSON -> GeoJSON）
 *  - 中国省级：阿里云 DataV areas_v3（34 个省级行政区，真实行政区划代码）
 *
 * 运行：node scripts/build-data.mjs
 * 产物：public/geo/*.json、src/data/*.json
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import * as topojson from 'topojson-client'

const run = promisify(execFile)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const cacheDir = path.join(__dirname, '.cache')
const geoOut = path.join(root, 'public', 'geo')
const dataOut = path.join(root, 'src', 'data')

const CONTINENT_ZH = {
  Asia: '亚洲',
  Europe: '欧洲',
  Africa: '非洲',
  Oceania: '大洋洲',
  Antarctic: '南极洲',
}

const BIG_REGION = {
  110000: '华北', 120000: '华北', 130000: '华北', 140000: '华北', 150000: '华北',
  210000: '东北', 220000: '东北', 230000: '东北',
  310000: '华东', 320000: '华东', 330000: '华东', 340000: '华东', 350000: '华东', 360000: '华东', 370000: '华东',
  410000: '华中', 420000: '华中', 430000: '华中',
  440000: '华南', 450000: '华南', 460000: '华南',
  500000: '西南', 510000: '西南', 520000: '西南', 530000: '西南', 540000: '西南',
  610000: '西北', 620000: '西北', 630000: '西北', 640000: '西北', 650000: '西北',
  710000: '港澳台', 810000: '港澳台', 820000: '港澳台',
}

const MUNICIPALITIES = new Set(['110000', '120000', '310000', '500000'])

const round = (n) => Math.round(n * 1000) / 1000
function roundCoords(coords) {
  if (typeof coords[0] === 'number') return [round(coords[0]), round(coords[1])]
  return coords.map(roundCoords)
}
function roundGeometry(geom) {
  if (!geom) return geom
  if (geom.type === 'GeometryCollection') {
    return { type: geom.type, geometries: geom.geometries.map(roundGeometry) }
  }
  return { type: geom.type, coordinates: roundCoords(geom.coordinates) }
}

/** 平面 shoelace 面积（经度展开跨 180° 的情况），>0 表示逆时针 */
function ringArea(ring) {
  let sum = 0
  let prevLon = ring[0][0]
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0]
    while (lon - prevLon > 180) lon -= 360
    while (lon - prevLon < -180) lon += 360
    sum += prevLon * ring[i][1] - lon * ring[i - 1][1]
    prevLon = lon
  }
  return sum / 2
}

/**
 * d3-geo 的球面多边形使用“外环顺时针、内环逆时针”的约定（与 RFC 7946 相反）。
 * DataV / Natural Earth 的外环方向不一致，必须统一，否则地图会渲染成“整个球面减去该区域”。
 * 同时丢弃坐标过少/面积近似为零的碎片环（如极小岛屿）。
 */
function rewindPolygon(rings) {
  const valid = rings.filter((ring) => ring.length >= 4 && Math.abs(ringArea(ring)) > 1e-9)
  if (!valid.length) return []
  return valid.map((ring, i) => {
    const wantCW = i === 0
    const isCW = ringArea(ring) < 0
    return isCW === wantCW ? ring : [...ring].reverse()
  })
}

function rewindGeometry(geom) {
  if (!geom) return geom
  if (geom.type === 'Polygon') {
    const rings = rewindPolygon(geom.coordinates)
    return rings.length ? { type: 'Polygon', coordinates: rings } : null
  }
  if (geom.type === 'MultiPolygon') {
    const polys = geom.coordinates.map(rewindPolygon).filter((p) => p.length)
    return polys.length ? { type: 'MultiPolygon', coordinates: polys } : null
  }
  return geom
}

async function fetchJson(url, cacheName) {
  await fs.mkdir(cacheDir, { recursive: true })
  const cached = path.join(cacheDir, cacheName)
  try {
    const buf = await fs.readFile(cached, 'utf8')
    return JSON.parse(buf)
  } catch {
    let lastErr
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        // 使用 curl：自动继承 HTTPS_PROXY 等环境变量，比 Node fetch 更稳定
        const { stdout } = await run('curl', ['-sSL', '--retry', '2', '--max-time', '60', url], {
          maxBuffer: 32 * 1024 * 1024,
        })
        const text = stdout
        if (!text || text.trimStart().startsWith('<')) throw new Error(`非 JSON 响应 ${url}`)
        const json = JSON.parse(text)
        await fs.writeFile(cached, text)
        return json
      } catch (err) {
        lastErr = err
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
      }
    }
    throw lastErr
  }
}

function continentOf(c) {
  if (c.region === 'Americas') {
    return c.subregion === 'South America' ? '南美洲' : '北美洲'
  }
  return CONTINENT_ZH[c.region] || '其他'
}

async function buildCountries() {
  const { default: countries } = await import('world-countries')
  // 仅保留主权国家口径：193 个联合国会员国 + 2 个观察员国（梵蒂冈、巴勒斯坦）。
  // 属地、海外领地、自治领、科索沃与南极洲等特殊区域不计入；港澳台归入中国省级行政区。
  const list = countries
    .filter((c) => c.cca2 && /^[A-Z]{2}$/.test(c.cca2) && (c.unMember || c.cca2 === 'VA' || c.cca2 === 'PS'))
    .map((c) => ({
      code: c.cca2,
      name_zh: c.translations?.zho?.common || c.name.common,
      name_en: c.name.common,
      continent: continentOf(c),
      ccn3: c.ccn3,
      latlng: [round(c.latlng?.[0] ?? 0), round(c.latlng?.[1] ?? 0)],
    }))
    .sort((a, b) => a.code.localeCompare(b.code))
  await fs.writeFile(path.join(dataOut, 'countries.json'), JSON.stringify(list))
  console.log(`countries: ${list.length}`)
  return list
}

/**
 * 边界数据对齐：世界地图（Natural Earth 110m）与中国省级地图（DataV）对
 * IN / BT / CN 共享边界段的采样不同，此处统一取 DataV 西藏自治区省级面南缘
 * （91.3E-97.5E）作为三国共享边界链，保证两张地图渲染一致。
 *
 * 边界链中：南端尖点为链上最南点，尖点以东与以北各为一段共享边界。
 */
function alignWorldBoundaries(worldFeatures, chinaFeatures) {
  const tibet = chinaFeatures.find((f) => f.properties.name === '西藏自治区')
  if (!tibet) throw new Error('alignWorld: 中国省级面中未找到西藏自治区')

  // 共享边界链（DataV 西藏面外环序，自东向西）
  let ring = null
  let maxN = 0
  const walk = (c) => {
    if (typeof c[0] === 'number') return c
    const r = c.map(walk)
    if (typeof r[0][0] === 'number' && r.length > maxN) {
      maxN = r.length
      ring = r
    }
    return r
  }
  walk(tibet.geometry.coordinates)
  const C = ring.filter((p) => p[0] >= 91.3 && p[0] <= 97.5 && p[1] <= 29.5)
  if (C.length < 100) throw new Error(`alignWorld: 边界链提取异常 (${C.length} 点)`)
  for (let i = 1; i < C.length; i++) {
    if ((C[i][0] - C[i - 1][0]) ** 2 + (C[i][1] - C[i - 1][1]) ** 2 > 0.5 ** 2) {
      throw new Error(`alignWorld: 边界链不连续（索引 ${i} 处）`)
    }
  }

  let tipIdx = 0
  for (let i = 1; i < C.length; i++) if (C[i][1] < C[tipIdx][1]) tipIdx = i
  const TIP = C[tipIdx] // 三界交界尖点（链上最南点）
  const EAST = C[0] // 东端交界点
  const A = C[C.length - 1] // 西端锚点

  const P_EAST = [...C.slice(0, tipIdx + 1)].reverse() // 尖点 -> 东端段
  const P_BT = [...C.slice(tipIdx)].reverse() // 西锚 -> 尖点段
  const P_CN = [...P_BT.slice(0, -1), ...P_EAST] // 西锚 -> 尖点 -> 东端整链

  const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
  const hasPoint = (geom, pt) => {
    let found = false
    const walkP = (c) => {
      if (typeof c[0] === 'number') {
        if (Math.abs(c[0] - pt[0]) < 1e-9 && Math.abs(c[1] - pt[1]) < 1e-9) found = true
      } else c.forEach(walkP)
    }
    walkP(geom.coordinates)
    return found
  }

  const byId = new Map(worldFeatures.map((f) => [String(f.id), f]))
  const ind = byId.get('IN')
  const btn = byId.get('BT')
  const cn = byId.get('CN')
  if (!ind || !btn || !cn) throw new Error('alignWorld: world 面缺少 IN/BT/CN')
  if (hasPoint(ind.geometry, TIP)) {
    console.log('alignWorld: 边界已对齐，跳过')
    return
  }

  // 在某面的环中定位同时贴合全部锚点的环（主环）
  const findRing = (feature, anchors) => {
    const ringsArr = []
    const walkR = (c) => {
      if (typeof c[0] === 'number') return c
      const r = c.map(walkR)
      if (typeof r[0][0] === 'number') {
        ringsArr.push(c) // 收集原始环引用，保证原地修改能写回 geometry
        return c
      }
      return r
    }
    if (feature.geometry.type === 'Polygon') feature.geometry.coordinates.map(walkR)
    else if (feature.geometry.type === 'MultiPolygon')
      feature.geometry.coordinates.forEach((poly) => poly.map(walkR))
    let best = null
    for (const r of ringsArr) {
      const found = anchors.map((a) => {
        let bi = -1
        let bd = Infinity
        for (let i = 0; i < r.length; i++) {
          const dd = dist2(r[i], a)
          if (dd < bd) {
            bd = dd
            bi = i
          }
        }
        return { idx: bi, d: Math.sqrt(bd) }
      })
      if (found.every((o) => o.d < 0.55)) {
        const total = found.reduce((s, o) => s + o.d, 0)
        if (!best || total < best.total) best = { ring: r, anchors: found, total }
      }
    }
    if (!best) {
      throw new Error(
        `alignWorld: ${feature.id} 未找到贴合锚点的环 (${anchors.map((a) => `[${a.map((v) => v.toFixed(2))}]`).join(' ')})`,
      )
    }
    return best
  }

  // 旧链弧段（环序自 sIdx 向前走到 eIdx，含端点，可回绕）中间点必须落在目标范围内
  const inBox = (p) => p[0] >= 90.5 && p[0] <= 98.5 && p[1] >= 26.9 && p[1] <= 29.6
  const arcLength = (featureId, r, sIdx, eIdx) => {
    const n = r.length
    let i = sIdx
    let count = 0
    while (true) {
      if (count > 0 && i !== eIdx && !inBox(r[i])) {
        throw new Error(`alignWorld: ${featureId} 弧段越界 [${r[i]}]`)
      }
      count++
      if (i === eIdx) break
      i = (i + 1) % n
      if (count > n) throw new Error('alignWorld: 弧段遍历异常')
    }
    return count
  }

  const splice = (r, sIdx, eIdx, seg) => {
    const n = r.length
    const kept =
      eIdx >= sIdx
        ? [...r.slice(0, sIdx), ...seg, ...r.slice(eIdx + 1)]
        : [...seg, ...r.slice(eIdx + 1, sIdx)]
    return kept.filter((p, i) => i === 0 || p[0] !== kept[i - 1][0] || p[1] !== kept[i - 1][1])
  }

  const patch = (feature, anchors, sOff, eOff, seg) => {
    const { ring: r, anchors: found } = findRing(feature, anchors)
    const n = r.length
    const sA = found[0]
    const eA = found[1]
    const run = (sIdx, eIdx, chain, label) => {
      const oldLen = arcLength(feature.id, r, sIdx, eIdx)
      const newRing = splice(r, sIdx, eIdx, chain)
      r.length = 0
      r.push(...newRing) // 原地写回（ring 引用即 geometry 内的数组）
      console.log(
        `alignWorld: ${feature.id}${label} 替换 ${oldLen} 点 -> ${chain.length} 点（锚点偏差 ${found.map((o) => o.d.toFixed(2)).join('/')}°）`,
      )
    }
    try {
      // 正向：自 startAnchor 侧沿环序走向 endAnchor 侧
      run((sA.idx + sOff + n) % n, (eA.idx + eOff + n) % n, seg, '')
    } catch {
      // 环向相反：自 endAnchor 侧走向 startAnchor 侧，链反向
      run((eA.idx + eOff + n) % n, (sA.idx - sOff + n) % n, [...seg].reverse(), '（反向）')
    }
  }

  // IN：替换为共享边界段（尖点 -> 东端），旧尖点侧锚点一并移除
  patch(ind, [TIP, EAST], 0, 0, P_EAST)
  // BT：保留西锚点，替换东侧边界段（西锚 -> 尖点）
  patch(btn, [A, TIP], 1, 0, P_BT)
  // CN：保留西锚点，替换整条共享边界（西锚 -> 尖点 -> 东端）
  patch(cn, [A, EAST], 1, 0, P_CN)
}

async function buildWorldGeo(countries, chinaFeatures) {
  const topo = JSON.parse(await fs.readFile(path.join(root, 'node_modules/world-atlas/countries-110m.json'), 'utf8'))
  const fc = topojson.feature(topo, topo.objects.countries)
  const byCcn3 = new Map(countries.map((c) => [c.ccn3, c.code]))
  let missing = 0
  const features = fc.features.map((f) => {
    const name = f.properties?.name ?? ''
    let code = byCcn3.get(String(f.id).padStart(3, '0')) || null
    if (!code && name === 'Taiwan') code = 'TW' // 台湾：由中国地图展示，世界地图按台湾省数据着色
    if (!code) missing++
    return {
      type: 'Feature',
      id: code,
      properties: { code, name },
      geometry:
        name === 'Antarctica'
          ? roundGeometry(f.geometry) // 极区环不适用平面绕向判定，保持原始数据
          : rewindGeometry(roundGeometry(f.geometry)),
    }
  })
  const out = { type: 'FeatureCollection', features }
  alignWorldBoundaries(features, chinaFeatures)
  await fs.writeFile(path.join(geoOut, 'world.json'), JSON.stringify(out))
  console.log(`world features: ${features.length}, unmatched iso: ${missing}`)
}

async function buildChina() {
  const raw = await fetchJson('https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json', 'china-100000.json')
  const provinces = []
  const features = []
  for (const f of raw.features) {
    const p = f.properties
    if (!p || typeof p.adcode !== 'number' || String(p.adcode).includes('_')) continue
    const code = String(p.adcode)
    const isMunicipality = MUNICIPALITIES.has(code)
    const isSar = code === '810000' || code === '820000'
    provinces.push({
      code,
      name: p.name,
      type: isMunicipality ? '直辖市' : isSar ? '特别行政区' : /自治区$/.test(p.name) ? '自治区' : '省',
      big_region: BIG_REGION[code] || '其他',
      center: p.centroid || p.center || null,
      is_direct_municipality: isMunicipality,
    })
    features.push({
      type: 'Feature',
      id: code,
      properties: { code, name: p.name },
      geometry: rewindGeometry(roundGeometry(f.geometry)),
    })
  }
  provinces.sort((a, b) => a.code.localeCompare(b.code))
  if (provinces.length !== 34) throw new Error(`省级行政区数量异常: ${provinces.length}`)
  await fs.writeFile(path.join(dataOut, 'provinces.json'), JSON.stringify(provinces))
  await fs.writeFile(
    path.join(geoOut, 'china-provinces.json'),
    JSON.stringify({ type: 'FeatureCollection', features }),
  )
  console.log(`provinces: ${provinces.length}`)
  return features
}

async function main() {
  await fs.mkdir(geoOut, { recursive: true })
  await fs.mkdir(dataOut, { recursive: true })
  const countries = await buildCountries()
  const chinaFeatures = await buildChina()
  await buildWorldGeo(countries, chinaFeatures)
  const meta = {
    version: '2026.12',
    generated_at: new Date().toISOString(),
    source: {
      countries: 'ISO 3166-1 / world-countries 5.x（193 个联合国会员国 + 2 个观察员国）',
      china_regions: '阿里云 DataV.GeoAtlas areas_v3（GB/T 2260 行政区划代码）',
      world_map: 'Natural Earth 110m (world-atlas)',
    },
    counts: { countries: countries.length, provinces: 34 },
  }
  await fs.writeFile(path.join(dataOut, 'meta.json'), JSON.stringify(meta, null, 2))
  console.log('meta:', meta.counts)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
