// 中心线净空检查：输入一条折线中心线和道路宽度，输出与 OSM 建筑/道路的冲突。
// 用法：
//   node scripts/check-clearance.mjs data/avenue-centerline.json
//
// 输入 JSON：
// {
//   "width": 18.3,          // 铺装总宽（米）
//   "clearance": 3.0,       // 两侧建筑净空（米），总半宽 = width/2 + clearance
//   "centerline": [[-270,-330], [-270,-80]]
// }
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const half = (input.width || 18.3) / 2 + (input.clearance ?? 3)
const line = input.centerline || []

function segSegDist(a, b, c, d) {
  // 2D 线段最短距离：端点投影 + 相交判断
  const cross = (px, pz, qx, qz) => px * qz - pz * qx
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1]]
  const r = sub(b, a)
  const s = sub(d, c)
  const denom = cross(r[0], r[1], s[0], s[1])
  const qp = sub(c, a)
  if (Math.abs(denom) > 1e-9) {
    const t = cross(qp[0], qp[1], s[0], s[1]) / denom
    const u = cross(qp[0], qp[1], r[0], r[1]) / denom
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0
  }
  const ptSeg = (p, x1, z1, x2, z2) => {
    const dx = x2 - x1
    const dz = z2 - z1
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

const buildings = JSON.parse(
  fs.readFileSync(path.join(root, 'data/campus-osm.json'), 'utf8')
).buildings

const conflicts = []
for (let i = 0; i < line.length - 1; i++) {
  const a = line[i]
  const b = line[i + 1]
  for (const bl of buildings) {
    const poly = bl.polygon
    let min = Infinity
    for (let k = 0; k < poly.length; k++) {
      const c = poly[k]
      const d = poly[(k + 1) % poly.length]
      min = Math.min(min, segSegDist(a, b, c, d))
    }
    if (min < half) {
      conflicts.push({
        seg: i,
        name: bl.name || bl.nameEn || bl.id,
        min: +min.toFixed(2),
        need: +half.toFixed(2)
      })
    }
  }
}

console.log(`中心线 ${line.length} 点，半宽 ${half.toFixed(2)}m（含净空）`)
if (!conflicts.length) {
  console.log('✓ 无建筑冲突')
} else {
  const byName = new Map()
  for (const c of conflicts) {
    if (!byName.has(c.name) || byName.get(c.name).min > c.min) byName.set(c.name, c)
  }
  console.log(`✗ ${byName.size} 栋建筑进入净空带：`)
  for (const [name, c] of byName) {
    console.log(`  - ${name}: 最近 ${c.min}m（需要 ≥${c.need}m）`)
  }
  process.exitCode = 1
}
