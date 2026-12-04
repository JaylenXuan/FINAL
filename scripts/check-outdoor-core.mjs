// 室外核心区几何空间校验（纯 Node，不依赖浏览器 / three）
// 用法：node scripts/check-outdoor-core.mjs
//
// 校验内容：
//   1. LANDMARKS 里所有门头、出生点、2026 标牌、图书馆台阶起终点、
//      国旗走廊双段采样点、3 块木牌 —— 不得落在任何 OSM 1.018× 建筑勒脚多边形内，也不得落在水池多边形内；
//   2. 百万大道铺装区（含东北端主广场）逐 2m 采样 —— 不得被任何建筑勒脚 / 水池侵入；
//   3. 14 棵行道树、8 根旗灯杆、2026 底座四角 —— 同上。
// 失败：打印精确冲突坐标并 exit 1；通过：打印 ✓ outdoor-core 几何空间校验全部通过
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { LANDMARKS as L, localToWorld } from '../src/campus/world/outdoor-core/layout.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const osm = JSON.parse(fs.readFileSync(path.join(root, 'data/campus-osm.json'), 'utf8'))

/* ------------------------------------------------------------------ *
 * 与 src/campus/world/outdoor-core/million-avenue.js 保持一致的平面常量
 * ------------------------------------------------------------------ */
const AVE_C = {
  xSE: -16.0,
  xNW: 19.4,
  lawnHalf: 9.5,
  lawnZ1: 34.8,
  plazaZ1: 48.6,
  treeLX: 11.6,
  treeCount: 7,
  treeZ0: -44,
  treeZ1: 32,
  lampNWX: 17.8,
  lampSEX: -14.8,
  lampNWZ: [-38, -16, 6, 28],
  lampSEZ: [-27, -5, 17, 36.5]
}

/* ------------------------------------------------------------------ *
 * 几何工具
 * ------------------------------------------------------------------ */
function centroid(poly) {
  let cx = 0
  let cz = 0
  for (const p of poly) {
    cx += p[0]
    cz += p[1]
  }
  return { x: cx / poly.length, z: cz / poly.length }
}

/** 以质心等比放大 k 倍（OSM 建筑勒脚 1.018×） */
function scalePolygon(poly, k) {
  const c = centroid(poly)
  return poly.map(([x, z]) => [c.x + (x - c.x) * k, c.z + (z - c.z) * k])
}

function pointInPolygon(x, z, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const zi = poly[i][1]
    const xj = poly[j][0]
    const zj = poly[j][1]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

function bboxOf(poly) {
  let minX = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxZ = -Infinity
  for (const [x, z] of poly) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  return { minX, minZ, maxX, maxZ }
}

function pointSegDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax
  const dz = bz - az
  const len2 = dx * dx + dz * dz
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t))
}

function polygonClearance(x, z, poly) {
  if (pointInPolygon(x, z, poly)) return 0
  let min = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    min = Math.min(min, pointSegDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]))
  }
  return min
}

/* ------------------------------------------------------------------ *
 * 障碍物：建筑（1.018× 勒脚）+ 水池
 * ------------------------------------------------------------------ */
const obstacles = []
for (const b of osm.buildings || []) {
  if (!Array.isArray(b.polygon) || b.polygon.length < 3) continue
  const poly = scalePolygon(b.polygon, 1.018)
  obstacles.push({
    kind: 'building',
    name: b.name || b.nameEn || b.id,
    id: b.id,
    poly,
    bbox: bboxOf(poly)
  })
}
for (const w of osm.water || []) {
  if (!Array.isArray(w.polygon) || w.polygon.length < 3) continue
  const poly =
    L.MIRROR_POOL?.osmId && w.id === L.MIRROR_POOL.osmId && Array.isArray(L.MIRROR_POOL.expandedPoly)
      ? L.MIRROR_POOL.expandedPoly.map((p) => [p[0], p[1]])
      : w.polygon
  obstacles.push({
    kind: 'water',
    name: w.name || w.id,
    id: w.id,
    poly,
    bbox: bboxOf(poly)
  })
}

/** 返回该点落入（或压线）的所有障碍；margin>0 时把「贴线」也算进去 */
function hits(x, z, margin = 0) {
  const out = []
  for (const o of obstacles) {
    if (x < o.bbox.minX - margin || x > o.bbox.maxX + margin) continue
    if (z < o.bbox.minZ - margin || z > o.bbox.maxZ + margin) continue
    const d = polygonClearance(x, z, o.poly)
    if (d <= margin) out.push({ obstacle: o, dist: d })
  }
  return out
}

/* ------------------------------------------------------------------ *
 * 待校验点
 * ------------------------------------------------------------------ */
const points = []
const add = (label, x, z) => points.push({ label, x, z })

// —— 门头 / 出生点 / 2026 / 图书馆台阶 / 国旗走廊 / 木牌（任务要求项）——
add('教学楼B 门头', L.TEACHING_B.portal.x, L.TEACHING_B.portal.z)
add('教学楼B 门前交互点', L.TEACHING_B.interact.x, L.TEACHING_B.interact.z)
add('出生点', L.TEACHING_B.spawn.x, L.TEACHING_B.spawn.z)
add('2026 标牌', L.AVENUE.sign2026.x, L.AVENUE.sign2026.z)
add('图书馆台阶起点(阶脚)', L.LIBRARY_GATE.stepsFoot.x, L.LIBRARY_GATE.stepsFoot.z)
add('图书馆台阶终点(入口)', L.LIBRARY_GATE.x, L.LIBRARY_GATE.z)
add('国旗走廊主段起点', L.FLAG_CORRIDOR.seg1.start.x, L.FLAG_CORRIDOR.seg1.start.z)
add('国旗走廊主段终点', L.FLAG_CORRIDOR.seg1.end.x, L.FLAG_CORRIDOR.seg1.end.z)
add('国旗走廊折段起点', L.FLAG_CORRIDOR.seg2.start.x, L.FLAG_CORRIDOR.seg2.start.z)
add('国旗走廊折段终点', L.FLAG_CORRIDOR.seg2.end.x, L.FLAG_CORRIDOR.seg2.end.z)
for (const pq of L.PLAQUES) add(`木牌 ${pq.id}`, pq.x, pq.z)
for (const bk of L.BIKE_SPOTS || []) add(`单车点 ${bk.id}`, bk.x, bk.z)

// —— 百万大道：轴网换算 ——
const A = L.AVENUE
const rotY = A.rotY
const cx = A.center.x
const cz = A.center.z
const toWorld = (lx, lz) => localToWorld(cx, cz, rotY, lx, lz)
const half = A.length / 2

// 主广场四角 + 回纹带两端 + 2 条嵌草绿带
const plazaCorners = [
  [AVE_C.xSE, AVE_C.lawnZ1],
  [AVE_C.xNW, AVE_C.lawnZ1],
  [AVE_C.xSE, AVE_C.plazaZ1],
  [AVE_C.xNW, AVE_C.plazaZ1]
]
plazaCorners.forEach(([lx, lz], i) => {
  const w = toWorld(lx, lz)
  add(`主广场角${i + 1}`, w.x, w.z)
})
for (const lz of [44.2, 46.0]) {
  for (const lx of [AVE_C.xSE, AVE_C.xNW]) {
    const w = toWorld(lx, lz)
    add(`回纹带 ${lx}/${lz}`, w.x, w.z)
  }
}
for (const [z0, z1] of [
  [38.2, 39.1],
  [41.0, 41.9]
]) {
  for (const lx of [AVE_C.xSE, AVE_C.xNW]) {
    const w = toWorld(lx, z0)
    add(`嵌草绿带 ${lx}/${z0}`, w.x, w.z)
    const w2 = toWorld(lx, z1)
    add(`嵌草绿带 ${lx}/${z1}`, w2.x, w2.z)
  }
}

// 2026 底座四角（宽 5.4 × 深 1.15，正面朝 SW）
{
  const s = A.sign2026
  for (const dx of [-s.width / 2, s.width / 2]) {
    for (const dz of [-s.baseDepth / 2, s.baseDepth / 2]) {
      // 底座局部 +Z 朝 SW：先按 rotY 旋转再贴到标牌中心
      const wx = s.x + Math.sin(s.rotY) * dz + Math.cos(s.rotY) * dx
      const wz = s.z + Math.cos(s.rotY) * dz - Math.sin(s.rotY) * dx
      add(`2026 底座角 ${dx}/${dz}`, wx, wz)
    }
  }
}

// 14 棵行道树
for (const side of [-1, 1]) {
  for (let i = 0; i < AVE_C.treeCount; i++) {
    const lz = AVE_C.treeZ0 + ((AVE_C.treeZ1 - AVE_C.treeZ0) * i) / (AVE_C.treeCount - 1)
    const w = toWorld(side * AVE_C.treeLX, lz)
    add(`行道树 ${side > 0 ? '西北' : '东南'}#${i + 1}`, w.x, w.z)
  }
}
// 8 根旗灯杆
for (const lz of AVE_C.lampNWZ) {
  const w = toWorld(AVE_C.lampNWX, lz)
  add(`旗灯杆 西北/${lz}`, w.x, w.z)
}
for (const lz of AVE_C.lampSEZ) {
  const w = toWorld(AVE_C.lampSEX, lz)
  add(`旗灯杆 东南/${lz}`, w.x, w.z)
}

/* ------------------------------------------------------------------ *
 * 逐点校验
 * ------------------------------------------------------------------ */
const conflicts = []
let minClear = { label: '', dist: Infinity, name: '' }

for (const p of points) {
  const h = hits(p.x, p.z, 0)
  if (h.length) {
    for (const it of h) {
      conflicts.push({
        label: p.label,
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        kind: it.obstacle.kind,
        name: it.obstacle.name
      })
    }
  }
  // 顺带记录最近净距，方便调坐标
  for (const o of obstacles) {
    const d = polygonClearance(p.x, p.z, o.poly)
    if (d < minClear.dist) minClear = { label: p.label, dist: d, name: o.name }
  }
}

// 铺装区逐 2m 采样：任何建筑勒脚 / 水池压进来都算失败
const gridHits = []
let samples = 0
for (let lz = -half; lz <= AVE_C.plazaZ1 + 1e-6; lz += 2) {
  for (let lx = AVE_C.xSE; lx <= AVE_C.xNW + 1e-6; lx += 2) {
    const w = toWorld(lx, lz)
    samples++
    const h = hits(w.x, w.z, 0)
    for (const it of h) {
      gridHits.push({
        label: `铺装区采样 lx=${lx.toFixed(1)} lz=${lz.toFixed(1)}`,
        x: +w.x.toFixed(2),
        z: +w.z.toFixed(2),
        kind: it.obstacle.kind,
        name: it.obstacle.name
      })
    }
  }
}

// —— 扩容镜面水池 expandedPoly 与 1.13m 压顶石采样校验（不得侵入图书馆 1.018× 勒脚）——
const poolHits = []
let poolSamples = 0
let minPoolLibClear = Infinity
const expandedPoly = L.MIRROR_POOL?.expandedPoly
const libObs = obstacles.find((o) => o.kind === 'building' && o.id === 'w544063811')
if (Array.isArray(expandedPoly) && expandedPoly.length >= 3 && libObs) {
  const COPING_OFFSET = 1.13
  const ring = expandedPoly.map((p) => [p[0], p[1]])
  let signedArea = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    signedArea += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
  }
  const areaSign = signedArea < 0 ? 1 : -1

  const checkPoolPt = (label, px, pz) => {
    poolSamples++
    const d = polygonClearance(px, pz, libObs.poly)
    if (d < minPoolLibClear) minPoolLibClear = d
    if (d <= 0) {
      poolHits.push({
        label,
        x: +px.toFixed(2),
        z: +pz.toFixed(2),
        kind: libObs.kind,
        name: libObs.name
      })
    }
  }

  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len = Math.hypot(dx, dz)
    let nx = (-areaSign * dz) / len
    let nz = (areaSign * dx) / len
    if (pointInPolygon((a[0] + b[0]) * 0.5 + nx * 0.18, (a[1] + b[1]) * 0.5 + nz * 0.18, ring)) {
      nx = -nx
      nz = -nz
    }
    return { a, b, dx, dz, len, nx, nz }
  })

  // 逐边每 1m 采样水岸本体与 1.13m 压顶石外缘
  edges.forEach((e, idx) => {
    const n = Math.max(1, Math.ceil(e.len))
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const bx = e.a[0] + e.dx * t
      const bz = e.a[1] + e.dz * t
      checkPoolPt(`扩容水池边#${idx} 水岸`, bx, bz)
      checkPoolPt(`扩容水池边#${idx} 1.13m压顶`, bx + e.nx * COPING_OFFSET, bz + e.nz * COPING_OFFSET)
    }
  })

  // 逐角检查 1.13m 斜接/倒角外扩顶点
  const MITER_LIMIT = 1.65
  for (let i = 0; i < edges.length; i++) {
    const prev = edges[(i - 1 + edges.length) % edges.length]
    const curr = edges[i]
    const v = curr.a
    const bx = prev.nx + curr.nx
    const bz = prev.nz + curr.nz
    const blen = Math.hypot(bx, bz)
    const denom = 1 + prev.nx * curr.nx + prev.nz * curr.nz
    const ux = blen > 1e-4 ? bx / blen : curr.nx
    const uz = blen > 1e-4 ? bz / blen : curr.nz
    const miterScale = denom > 1e-3 ? Math.hypot(bx / denom, bz / denom) : 10
    const isConvex = !pointInPolygon(v[0] + ux * 0.2, v[1] + uz * 0.2, ring)
    if ((!isConvex || miterScale <= MITER_LIMIT) && denom > 1e-3) {
      checkPoolPt(`扩容水池角#${i} 1.13m压顶`, v[0] + (bx / denom) * COPING_OFFSET, v[1] + (bz / denom) * COPING_OFFSET)
    } else {
      const cutDist = MITER_LIMIT * COPING_OFFSET
      const d0x = prev.dx / prev.len
      const d0z = prev.dz / prev.len
      const d1x = curr.dx / curr.len
      const d1z = curr.dz / curr.len
      const den0 = d0x * ux + d0z * uz
      const den1 = d1x * ux + d1z * uz
      const t0 = Math.abs(den0) > 1e-4 ? (cutDist - (prev.nx * COPING_OFFSET * ux + prev.nz * COPING_OFFSET * uz)) / den0 : 0
      const t1 = Math.abs(den1) > 1e-4 ? (cutDist - (curr.nx * COPING_OFFSET * ux + curr.nz * COPING_OFFSET * uz)) / den1 : 0
      checkPoolPt(`扩容水池角#${i}a 1.13m切角`, v[0] + prev.nx * COPING_OFFSET + d0x * t0, v[1] + prev.nz * COPING_OFFSET + d0z * t0)
      checkPoolPt(`扩容水池角#${i}b 1.13m切角`, v[0] + curr.nx * COPING_OFFSET + d1x * t1, v[1] + curr.nz * COPING_OFFSET + d1z * t1)
    }
  }

  // 校验水中白色双峰雕塑位于 expandedPoly 内部
  const sc = L.MIRROR_POOL?.sculpture
  if (sc && !pointInPolygon(sc.x, sc.z, ring)) {
    poolHits.push({
      label: '水中双峰雕塑不在 expandedPoly 内',
      x: +sc.x.toFixed(2),
      z: +sc.z.toFixed(2),
      kind: 'water',
      name: L.MIRROR_POOL.osmId
    })
  }
}

/* ------------------------------------------------------------------ *
 * 输出
 * ------------------------------------------------------------------ */
console.log(`OSM 障碍物：建筑 ${obstacles.filter((o) => o.kind === 'building').length} 栋（1.018× 勒脚）、水体 ${obstacles.filter((o) => o.kind === 'water').length} 处`)
console.log(`地标点 ${points.length} 个（含 ${(L.BIKE_SPOTS || []).length} 处单车点）+ 铺装区采样 ${samples} 点 + 扩容水池/压顶石采样 ${poolSamples} 点`)

const all = conflicts.concat(gridHits, poolHits)
if (all.length) {
  console.error(`\n✗ 发现 ${all.length} 处几何冲突：`)
  for (const c of all.slice(0, 40)) {
    console.error(`  - ${c.label} @ (${c.x}, ${c.z}) 落入 [${c.kind}] ${c.name}`)
  }
  if (all.length > 40) console.error(`  ... 另有 ${all.length - 40} 处`)
  process.exit(1)
}

console.log(
  `最近净距：${minClear.label} 距 [${minClear.name}] ${minClear.dist.toFixed(2)}m` +
    (Number.isFinite(minPoolLibClear) ? `；扩容水池/1.13m压顶距图书馆 1.018× 勒脚 ${minPoolLibClear.toFixed(2)}m` : '')
)
console.log('✓ outdoor-core 几何空间校验全部通过')
