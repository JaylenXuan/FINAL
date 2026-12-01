// 坐标审计：把外部地图取到的经纬度，投到游戏 local meters，和 OSM 建筑中心比残差。
// 用法：
//   node scripts/audit-coords.mjs data/coord-audit.json
//   node scripts/audit-coords.mjs --self-test
//
// 输入 JSON：
// {
//   "points": [
//     { "name": "教学楼B", "lat": 22.6908, "lon": 114.2099, "crs": "gcj02" },
//     { "name": "大学图书馆", "lat": 22.6902, "lon": 114.2086, "crs": "wgs84" }
//   ]
// }
// crs 省略时按 wgs84；gcj02 会先转 wgs84。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const campus = JSON.parse(fs.readFileSync(path.join(root, 'data/campus-osm.json'), 'utf8'))
const meta = campus.meta
const LAT0 = meta.center.lat
const LON0 = meta.center.lon
const M_PER_DEG_LAT = 110540
const M_PER_DEG_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180)

const PI = Math.PI
const A = 6378245.0
const EE = 0.00669342162296594323

function outOfChina(lat, lon) {
  return lon < 72.004 || lon > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x, y) {
  let ret = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
  ret += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3
  ret += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3
  return ret
}

function transformLon(x, y) {
  let ret = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3
  ret += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3
  ret += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3
  return ret
}

function wgs84ToGcj02(lat, lon) {
  if (outOfChina(lat, lon)) return [lat, lon]
  let dLat = transformLat(lon - 105, lat - 35)
  let dLon = transformLon(lon - 105, lat - 35)
  const radLat = (lat / 180) * PI
  let magic = Math.sin(radLat)
  magic = 1 - EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI)
  dLon = (dLon * 180) / ((A / sqrtMagic) * Math.cos(radLat) * PI)
  return [lat + dLat, lon + dLon]
}

// GCJ-02 没有官方逆算；用正算迭代逼近，比一次近似稳
function gcj02ToWgs84(lat, lon) {
  if (outOfChina(lat, lon)) return [lat, lon]
  let wLat = lat
  let wLon = lon
  for (let i = 0; i < 8; i++) {
    const [gLat, gLon] = wgs84ToGcj02(wLat, wLon)
    const dLat = lat - gLat
    const dLon = lon - gLon
    wLat += dLat
    wLon += dLon
    if (Math.abs(dLat) < 1e-7 && Math.abs(dLon) < 1e-7) break
  }
  return [wLat, wLon]
}

function toLocal(lat, lon) {
  return {
    x: (lon - LON0) * M_PER_DEG_LON,
    z: -(lat - LAT0) * M_PER_DEG_LAT
  }
}

function fromLocal(x, z) {
  return {
    lat: LAT0 - z / M_PER_DEG_LAT,
    lon: LON0 + x / M_PER_DEG_LON
  }
}

function centroid(b) {
  const xs = b.polygon.map((p) => p[0])
  const zs = b.polygon.map((p) => p[1])
  return {
    x: xs.reduce((a, v) => a + v, 0) / xs.length,
    z: zs.reduce((a, v) => a + v, 0) / zs.length
  }
}

function findBuilding(name) {
  return campus.buildings.find((b) => b.name === name || b.nameEn === name)
}

// 二维相似变换：x' = a*x - b*z + tx, z' = b*x + a*z + tz
// 用质心 + Procrustes 闭式解，避免正规方程在近共线时病态
function fitSimilarity(pairs) {
  const n = pairs.length
  if (n < 2) return null
  let gcx = 0, gcz = 0, rcx = 0, rcz = 0
  for (const p of pairs) {
    gcx += p.gx; gcz += p.gz; rcx += p.rx; rcz += p.rz
  }
  gcx /= n; gcz /= n; rcx /= n; rcz /= n

  let num1 = 0, num2 = 0, den = 0
  for (const p of pairs) {
    const gx = p.gx - gcx, gz = p.gz - gcz
    const rx = p.rx - rcx, rz = p.rz - rcz
    num1 += gx * rx + gz * rz
    num2 += gx * rz - gz * rx
    den += gx * gx + gz * gz
  }
  if (den < 1e-9) return null

  const a = num1 / den
  const b = num2 / den
  return {
    a,
    b,
    tx: rcx - (a * gcx - b * gcz),
    tz: rcz - (b * gcx + a * gcz),
    scale: Math.hypot(a, b),
    rotationDeg: (Math.atan2(b, a) * 180) / PI
  }
}

function applyFit(fit, gx, gz) {
  return {
    x: fit.a * gx - fit.b * gz + fit.tx,
    z: fit.b * gx + fit.a * gz + fit.tz
  }
}

function fmt(n, d = 2) {
  return Number(n).toFixed(d)
}

function run(points, fitCountArg = null) {
  const rows = []
  for (const p of points) {
    const b = findBuilding(p.name)
    if (!b) {
      console.log(`! 找不到建筑：${p.name}`)
      continue
    }
    const [lat, lon] = p.crs === 'gcj02' ? gcj02ToWgs84(p.lat, p.lon) : [p.lat, p.lon]
    const ref = toLocal(lat, lon)
    const game = centroid(b)
    rows.push({
      name: p.name,
      crs: p.crs || 'wgs84',
      ref,
      game,
      dx: ref.x - game.x,
      dz: ref.z - game.z,
      res: Math.hypot(ref.x - game.x, ref.z - game.z)
    })
  }

  console.log('\n地标审计（ref = 外部坐标投到 local meters，game = OSM 建筑中心）')
  console.log('name'.padEnd(12), 'ref x/z'.padEnd(18), 'game x/z'.padEnd(18), 'dx'.padStart(8), 'dz'.padStart(8), 'res'.padStart(8))
  for (const r of rows) {
    console.log(
      r.name.padEnd(12),
      `${fmt(r.ref.x, 1)} / ${fmt(r.ref.z, 1)}`.padEnd(18),
      `${fmt(r.game.x, 1)} / ${fmt(r.game.z, 1)}`.padEnd(18),
      fmt(r.dx).padStart(8),
      fmt(r.dz).padStart(8),
      fmt(r.res).padStart(8)
    )
  }

  if (rows.length >= 3) {
    const fitCount = Math.min(fitCountArg ?? rows.length - 1, rows.length - 1)
    const fitRows = rows.slice(0, fitCount)
    const holds = rows.slice(fitCount)
    const fit = fitSimilarity(
      fitRows.map((r) => ({ gx: r.game.x, gz: r.game.z, rx: r.ref.x, rz: r.ref.z }))
    )
    if (fit) {
      console.log(`\n相似变换拟合（前 ${fitRows.length} 点，${holds.length} 个留出点）`)
      console.log(`  scale=${fmt(fit.scale, 5)} rotation=${fmt(fit.rotationDeg, 3)}° tx=${fmt(fit.tx)} tz=${fmt(fit.tz)}`)
      for (const hold of holds) {
        const t = applyFit(fit, hold.game.x, hold.game.z)
        const holdRes = Math.hypot(t.x - hold.ref.x, t.z - hold.ref.z)
        console.log(`  留出点 ${hold.name}: 拟合后 (${fmt(t.x)}, ${fmt(t.z)}) vs ref (${fmt(hold.ref.x)}, ${fmt(hold.ref.z)}) → 残差 ${fmt(holdRes)}m`)
      }
    }
  }

  const mean = rows.reduce((a, r) => a + r.res, 0) / (rows.length || 1)
  console.log(`\n平均残差 ${fmt(mean)}m；阈值：≤5m 视为对齐，5–20m 查投影/控制点，>20m 先查坐标系或数据源。`)
}

const arg = process.argv[2]
if (arg === '--self-test') {
  // 用本地坐标反投影生成“外部坐标”，跑通后残差应接近 0
  const names = ['教学楼B', '大学图书馆', '行政楼', '大学体育馆']
  const pts = names.map((name) => {
    const b = findBuilding(name)
    const c = centroid(b)
    const ll = fromLocal(c.x, c.z)
    return { name, lat: ll.lat, lon: ll.lon, crs: 'wgs84' }
  })
  console.log('self-test: 4 个地标由本地坐标反投影，期望残差 ~0')
  run(pts)
} else if (arg) {
  const input = JSON.parse(fs.readFileSync(path.resolve(arg), 'utf8'))
  run(input.points || [], input.fit ?? null)
} else {
  console.log('用法：node scripts/audit-coords.mjs <points.json>  |  --self-test')
}
