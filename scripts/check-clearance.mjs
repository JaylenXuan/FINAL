// 中心线净空检查：支持固定宽度，也支持按里程分段的变宽断面。
// 用法：
//   node scripts/check-clearance.mjs data/avenue-centerline.json
//
// 输入（固定宽度）：
// { "width": 12, "clearance": 3, "centerline": [[x,z], ...] }
//
// 输入（变宽）：
// {
//   "centerline": [[x,z], ...],
//   "widthSections": [
//     { "startM": 0, "endM": 16.5, "widthM": 2.4, "clearanceM": 3.0 },
//     { "startM": 16.5, "endM": 240, "widthM": 12, "clearanceM": 3.0 }
//   ],
//   "extraObstacles": [
//     { "name": "入口翼", "polygon": [[x,z], ...] }
//   ]
// }
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const campus = JSON.parse(fs.readFileSync(path.join(root, 'data/campus-osm.json'), 'utf8'))
const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const line = input.centerline || []
if (line.length < 2) {
  console.error('centerline 至少需要 2 个点')
  process.exit(1)
}

// 逐段累计里程
const segs = []
let s = 0
for (let i = 0; i < line.length - 1; i++) {
  const a = line[i]
  const b = line[i + 1]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  segs.push({ a, b, len, s0: s, s1: s + len })
  s += len
}
const totalLen = s

// 每段需要的半宽（取该段覆盖的所有区间最大值）
function halfFor(seg) {
  if (input.widthSections?.length) {
    let need = 0
    for (const sec of input.widthSections) {
      const lo = Math.max(seg.s0, sec.startM)
      const hi = Math.min(seg.s1, sec.endM)
      if (hi > lo) need = Math.max(need, (sec.widthM || 0) / 2 + (sec.clearanceM ?? 3))
    }
    return need
  }
  return (input.width || 12) / 2 + (input.clearance ?? 3)
}

function segSegDist(a, b, c, d) {
  const cross = (px, pz, qx, qz) => px * qz - pz * qx
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]]
  const r = sub(b, a)
  const sq = sub(d, c)
  const denom = cross(r[0], r[1], sq[0], sq[1])
  const qp = sub(c, a)
  if (Math.abs(denom) > 1e-9) {
    const t = cross(qp[0], qp[1], sq[0], sq[1]) / denom
    const u = cross(qp[0], qp[1], r[0], r[1]) / denom
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0
  }
  const ptSeg = (p, x1, z1, x2, z2) => {
    const dx = x2 - x1, dz = z2 - z1
    const len2 = dx * dx + dz * dz
    let t = len2 > 0 ? ((p[0] - x1) * dx + (p[1] - z1) * dz) / len2 : 0
    t = Math.max(0, Math.min(1, t))
    return Math.hypot(p[0] - (x1 + dx * t), p[1] - (z1 + dz * t))
  }
  return Math.min(
    ptSeg(a, c[0], c[1], d[0], d[1]),
    ptSeg(b, c[0], c[1], d[0], d[1]),
    ptSeg(c, a[0], a[1], b[0], b[1]),
    ptSeg(d, a[0], a[1], b[0], b[1])
  )
}

const obstacles = []
for (const b of campus.buildings || []) obstacles.push({ kind: 'building', name: b.name || b.nameEn || b.id, polygon: b.polygon })
for (const w of campus.water || []) obstacles.push({ kind: 'water', name: w.name || w.id, polygon: w.polygon })
for (const e of input.extraObstacles || []) obstacles.push({ kind: e.kind || 'extra', name: e.name || '(extra)', polygon: e.polygon })

const conflicts = []
for (const seg of segs) {
  const need = halfFor(seg)
  if (!need) continue
  for (const o of obstacles) {
    let min = Infinity
    const poly = o.polygon
    for (let k = 0; k < poly.length; k++) {
      min = Math.min(min, segSegDist(seg.a, seg.b, poly[k], poly[(k + 1) % poly.length]))
    }
    if (min < need) {
      conflicts.push({
        kind: o.kind,
        name: o.name,
        min: +min.toFixed(2),
        need: +need.toFixed(2),
        s0: +seg.s0.toFixed(1),
        s1: +seg.s1.toFixed(1)
      })
    }
  }
}

console.log(`中心线 ${line.length} 点，总长 ${totalLen.toFixed(1)}m`)
if (!conflicts.length) {
  console.log('✓ 无冲突（建筑 / 水体 / 额外障碍）')
} else {
  const worst = new Map()
  for (const c of conflicts) {
    const key = `${c.kind}:${c.name}`
    if (!worst.has(key) || worst.get(key).min > c.min) worst.set(key, c)
  }
  console.log(`✗ ${worst.size} 个障碍进入净空带：`)
  for (const c of worst.values()) {
    console.log(`  - [${c.kind}] ${c.name}: 最近 ${c.min}m（需要 ${c.need}m，里程 ${c.s0}–${c.s1}m）`)
  }
  process.exitCode = 1
}
