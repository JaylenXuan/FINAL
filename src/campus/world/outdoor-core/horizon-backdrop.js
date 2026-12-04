import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 百万大道东北尽头三层框景（行政楼与教学楼 A/B 之间）
 *
 * 三层结构：
 *   1. 近景收口：东北广场外侧花岗岩过渡平台 + 低矮灌木绿篱带 + 校景矮墙与 3 根旗杆（登记 stepPads）
 *   2. 中景树冠墙：30 棵高低错落的岭南乔木（20）与棕榈（10），仅用 2 个 InstancedMesh 合批，树干半径 0.3m 登记 colliders
 *   3. 远景天际线：520m–880m 外围「神仙岭连绵青山剪影」（1 个合并 Mesh）+ 少量远景城市天际线楼影（1 个合并 Mesh）
 *
 * 性能红线：全模块共 7 个 Mesh（7 draw calls <= 8），零 PointLight。
 * 导出签名：
 *   buildHorizonBackdrop(scene, { layout, heightAt })
 * 返回：
 *   { group, stepPads, colliders, interactables: [], anchors: [] }
 */

const TERRACE_LIFT = 0.055 // 略低于百万大道 0.06，消除接缝 Z-fighting
const TRUNK_RADIUS = 0.3 // 树干碰撞半径 0.3m

// 经 OSM 1.02× 建筑勒脚与水体零冲突校验的 30 棵中景树冠墙默认排布（位于 HORIZON_NE.treeBand [-24..28]×[66..126]）
const DEFAULT_TREES = [
  // 西北翼（行政楼南侧与道路西北缘，避让行政楼勒脚）
  [21, 68, 'broadleaf'],
  [25, 75, 'palm'],
  [19, 82, 'broadleaf'],
  [24, 89, 'broadleaf'],
  [17, 96, 'palm'],
  [18, 104, 'broadleaf'],
  [15, 112, 'broadleaf'],
  [16, 120, 'palm'],
  [20, 125, 'broadleaf'],
  [11, 124, 'broadleaf'],
  // 东南翼（教学楼 B 北侧至教学楼 A 前绿带，避让 TB 勒脚）
  [-14, 70, 'palm'],
  [-16, 78, 'broadleaf'],
  [-19, 85, 'broadleaf'],
  [-13, 91, 'palm'],
  [-22, 97, 'broadleaf'],
  [-17, 104, 'broadleaf'],
  [-23, 111, 'palm'],
  [-16, 117, 'broadleaf'],
  [-22, 123, 'broadleaf'],
  [-12, 124, 'palm'],
  // 中轴背景错落冠层（自然遮挡远端空旷地平线切口，同时保留通透纵深）
  [-6, 76, 'broadleaf'],
  [7, 78, 'palm'],
  [-1, 86, 'broadleaf'],
  [10, 90, 'broadleaf'],
  [-8, 96, 'palm'],
  [2, 102, 'broadleaf'],
  [-5, 109, 'broadleaf'],
  [8, 113, 'palm'],
  [-1, 119, 'broadleaf'],
  [5, 125, 'broadleaf'],
  // 图书馆与行政楼之间的 NW 视野缺口（对应图 2 远景空草地，合批进同一 InstancedMesh，零新增 draw call）
  [30, 58, 'broadleaf'],
  [38, 60, 'palm'],
  [47, 56, 'broadleaf'],
  [56, 59, 'broadleaf'],
  [65, 57, 'palm'],
  [34, 69, 'broadleaf'],
  [44, 71, 'broadleaf'],
  [53, 68, 'palm'],
  [63, 72, 'broadleaf'],
  [72, 66, 'broadleaf'],
  [39, 80, 'palm'],
  [50, 79, 'broadleaf'],
  [61, 81, 'broadleaf'],
  [74, 77, 'palm'],
  [78, 56, 'broadleaf'],
  [85, 62, 'palm'],
  [80, 70, 'broadleaf'],
  [90, 58, 'broadleaf'],
  [86, 74, 'palm']
]

/* ------------------------------------------------------------------ *
 * 基础工具：随机数、顶点色合并（保留 color 属性）、贴坡面与程序化贴图
 * ------------------------------------------------------------------ */

function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** 为几何体写入单色顶点色 */
function paintGeo(geo, hex, mul = 1) {
  const c = new THREE.Color(hex).multiplyScalar(mul)
  const n = geo.attributes.position.count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r
    arr[i * 3 + 1] = c.g
    arr[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return geo
}

/** 安全合并带顶点色的几何体集合（保留 position / normal / uv / color） */
function mergeColoredGeos(rawGeos) {
  const clean = []
  for (const raw of rawGeos) {
    if (!raw) continue
    const g = raw.index ? raw.toNonIndexed() : raw.clone()
    if (!g.attributes.normal) g.computeVertexNormals()
    const count = g.attributes.position.count
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
    }
    if (!g.attributes.color) {
      const col = new Float32Array(count * 3)
      col.fill(1)
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        g.deleteAttribute(key)
      }
    }
    clean.push(g)
  }
  if (!clean.length) return null
  const merged = mergeGeometries(clean, false)
  for (const g of clean) g.dispose()
  return merged
}

/** 浅灰花岗岩贴图 + bumpMap（供东北近景过渡平台与校景矮墙共用） */
function createTerraceGraniteMaps() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')

  const b = document.createElement('canvas')
  b.width = b.height = S
  const bg = b.getContext('2d')

  g.fillStyle = '#c0bdb4'
  g.fillRect(0, 0, S, S)
  bg.fillStyle = '#c4c4c4'
  bg.fillRect(0, 0, S, S)

  const rnd = prng(6137)
  const step = S / 4
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 4; k++) {
      const v = 0.94 + rnd() * 0.1
      const col = new THREE.Color('#c0bdb4').multiplyScalar(v)
      g.fillStyle = `#${col.getHexString()}`
      g.fillRect(k * step + 0.8, r * step + 0.8, step - 1.6, step - 1.6)
      const bv = Math.round(184 + (rnd() - 0.5) * 20)
      bg.fillStyle = `rgb(${bv},${bv},${bv})`
      bg.fillRect(k * step + 1, r * step + 1, step - 2, step - 2)
    }
  }
  for (let i = 0; i < 2400; i++) {
    const px = rnd() * S
    const py = rnd() * S
    const bright = rnd() > 0.5
    g.fillStyle = bright ? 'rgba(255,255,255,0.055)' : 'rgba(20,20,22,0.055)'
    g.fillRect(px, py, 1.4, 1.4)
  }
  g.strokeStyle = 'rgba(104,98,90,0.45)'
  g.lineWidth = 1.4
  bg.strokeStyle = '#3c3c3c'
  bg.lineWidth = 2
  for (let i = 0; i <= S; i += step) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i, S)
    g.moveTo(0, i)
    g.lineTo(S, i)
    g.stroke()
    bg.beginPath()
    bg.moveTo(i, 0)
    bg.lineTo(i, S)
    bg.moveTo(0, i)
    bg.lineTo(S, i)
    bg.stroke()
  }

  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8

  const bumpMap = new THREE.CanvasTexture(b)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.colorSpace = THREE.NoColorSpace
  bumpMap.anisotropy = 4

  return { map, bumpMap }
}

/** 贴坡矩形铺装面 */
function makeSlopeSurface({ layout, cx, cz, rotY, x0, x1, z0, z1, lift, nx, nz, uv = 2.4, H }) {
  const cols = nx + 1
  const rows = nz + 1
  const pos = new Float32Array(cols * rows * 3)
  const uvArr = new Float32Array(cols * rows * 2)
  const idx = []
  let p = 0
  let q = 0
  for (let j = 0; j < rows; j++) {
    const lz = z0 + ((z1 - z0) * j) / nz
    for (let i = 0; i < cols; i++) {
      const lx = x0 + ((x1 - x0) * i) / nx
      const w = layout.localToWorld(cx, cz, rotY, lx, lz)
      pos[p++] = w.x
      pos[p++] = H(w.x, w.z) + lift
      pos[p++] = w.z
      uvArr[q++] = (lx - x0) / uv
      uvArr[q++] = (lz - z0) / uv
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * cols + i
      const b = a + 1
      const d = a + cols
      const c = d + 1
      idx.push(a, d, b, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** 平台外沿接地裙边 */
function makeEdgeSkirt({ layout, cx, cz, rotY, ax, az, bx, bz, lift, H, drop = 0.55 }) {
  const len = Math.hypot(bx - ax, bz - az)
  const n = Math.max(1, Math.ceil(len / 3.5))
  const pos = []
  const uvArr = []
  const idx = []
  for (let i = 0; i <= n; i++) {
    const lx = ax + ((bx - ax) * i) / n
    const lz = az + ((bz - az) * i) / n
    const w = layout.localToWorld(cx, cz, rotY, lx, lz)
    const y = H(w.x, w.z)
    pos.push(w.x, y + lift, w.z, w.x, y - drop, w.z)
    uvArr.push(i * 0.5, 1, i * 0.5, 0)
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/* ------------------------------------------------------------------ *
 * 中景树冠墙原型：岭南乔木（1 合并几何）+ 棕榈（1 合并几何），各占 1 draw call
 * ------------------------------------------------------------------ */

function createLingnanBroadleafGeometry() {
  const parts = []

  // 主干与 4 根斜出枝干（暖棕树皮顶点色）
  const trunk = new THREE.CylinderGeometry(0.18, 0.30, 4.8, 7)
  trunk.translate(0, 2.35, 0)
  parts.push(paintGeo(trunk, 0x674e38))

  const rootFlare = new THREE.CylinderGeometry(0.30, 0.44, 0.55, 7)
  rootFlare.translate(0, 0.22, 0)
  parts.push(paintGeo(rootFlare, 0x5c4632))

  const branches = [
    [0.4, 2.5, 0.58, 3.3],
    [2.1, 2.2, 0.66, 3.5],
    [3.8, 2.4, 0.62, 3.2],
    [5.3, 2.0, 0.54, 3.7]
  ]
  for (const [ang, len, tilt, y0] of branches) {
    const b = new THREE.CylinderGeometry(0.07, 0.13, len, 5)
    b.translate(0, len * 0.5, 0)
    b.rotateZ(tilt)
    b.rotateY(ang)
    b.translate(0, y0, 0)
    parts.push(paintGeo(b, 0x6c533c))
  }

  // 岭南阔叶丰满树冠（多团错落，明暗渐变绿色顶点色）
  const crownBlobs = [
    [0.0, 5.4, 0.0, 2.45, 1.85, 2.45, 0x4b7b3c],
    [1.45, 5.1, 0.55, 1.85, 1.42, 1.75, 0x548642],
    [-1.55, 5.2, -0.42, 1.92, 1.48, 1.82, 0x457337],
    [0.35, 6.45, -0.25, 1.95, 1.45, 1.90, 0x5f924a],
    [-0.55, 6.0, 1.25, 1.62, 1.28, 1.55, 0x508140],
    [0.75, 4.95, -1.38, 1.65, 1.25, 1.60, 0x426d35],
    [-0.1, 7.15, 0.15, 1.38, 1.05, 1.38, 0x679a50]
  ]
  for (const [x, y, z, sx, sy, sz, col] of crownBlobs) {
    const g = new THREE.IcosahedronGeometry(1, 1)
    g.scale(sx, sy, sz)
    g.translate(x, y, z)
    parts.push(paintGeo(g, col))
  }

  const merged = mergeColoredGeos(parts)
  for (const g of parts) g.dispose()
  return merged
}

function createPalmTreeGeometry() {
  const parts = []

  // 带环纹的岭南大王椰子/棕榈主干
  const trunk = new THREE.CylinderGeometry(0.16, 0.30, 8.0, 8)
  trunk.translate(0, 3.95, 0)
  parts.push(paintGeo(trunk, 0x7c6b58))

  const root = new THREE.CylinderGeometry(0.30, 0.48, 0.55, 8)
  root.translate(0, 0.22, 0)
  parts.push(paintGeo(root, 0x6b5c4b))

  for (const y of [1.4, 2.7, 4.0, 5.3, 6.5]) {
    const ring = new THREE.CylinderGeometry(0.21, 0.24, 0.10, 8)
    ring.translate(0, y, 0)
    parts.push(paintGeo(ring, 0x8e7d68))
  }

  // 顶部绿色叶鞘柱（大王椰子特征）
  const shaft = new THREE.CylinderGeometry(0.21, 0.20, 1.15, 8)
  shaft.translate(0, 8.2, 0)
  parts.push(paintGeo(shaft, 0x55843f))

  // 双层羽状拱形棕榈叶片（锯齿叶缘）
  const addFrond = (angle, len, baseY, droop, hex) => {
    const seg = 6
    const pos = []
    const uvs = []
    const idx = []
    for (let i = 0; i <= seg; i++) {
      const t = i / seg
      const x = t * len
      const y = baseY + Math.sin(t * 1.45) * 0.52 - t * t * droop
      const lobe = 0.72 + 0.28 * Math.cos(t * Math.PI * 8)
      const w = (0.48 * (1 - t) + 0.05) * lobe
      pos.push(x, y, -w, x, y, w)
      uvs.push(t, 0, t, 1)
      if (i < seg) {
        const b = i * 2
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    geo.rotateY(angle)
    parts.push(paintGeo(geo, hex))
  }

  for (let f = 0; f < 11; f++) {
    addFrond((f / 11) * Math.PI * 2, 3.45, 8.55, 2.0, f % 2 ? 0x53863d : 0x5d9244)
  }
  for (let f = 0; f < 6; f++) {
    addFrond((f / 6) * Math.PI * 2 + 0.28, 2.35, 8.85, 1.15, 0x6ba14e)
  }

  const merged = mergeColoredGeos(parts)
  for (const g of parts) g.dispose()
  return merged
}

/* ------------------------------------------------------------------ *
 * 远景天际线：神仙岭连绵青山剪影（1 合并 Mesh）+ 城市天际线楼影（1 合并 Mesh）
 * ------------------------------------------------------------------ */

function buildShenxianlingMountains({
  centerX,
  centerZ,
  minDist = 540,
  maxDist = 860,
  ridgeHeightMin = 48,
  ridgeHeightMax = 128,
  baseY = 0
}) {
  const parts = []

  // 生成一条连绵低模山脊带（环绕校园北/东北/西北/东外围，240° 宽弧彻底封死平直地图边）
  const buildRidgeBand = ({ radius, radialAmp, minH, maxH, segs, startAng, endAng, seed, colLow, colMid, colHigh }) => {
    const pos = []
    const col = []
    const idx = []
    const cLow = new THREE.Color(colLow)
    const cMid = new THREE.Color(colMid)
    const cHigh = new THREE.Color(colHigh)
    const tmp = new THREE.Color()

    const rings = 4 // 山脚下探 -> 低坡 -> 中坡 -> 山脊顶 -> 背面缓坡收口
    const colCount = segs + 1

    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const ang = startAng + (endAng - startAng) * t
      // 两端平滑渐降入地平线，避免山脉在视野侧边突兀截断
      const edgeFade = Math.sin(Math.min(1, t * 5) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - t) * 5) * (Math.PI / 2))

      // 多频谐波叠加构造真实岭南丘陵「神仙岭」起伏轮廓
      const wave =
        0.44 * Math.sin(ang * 5.0 + seed) +
        0.28 * Math.sin(ang * 11.0 + seed * 1.7 + 0.8) +
        0.18 * Math.cos(ang * 19.0 - seed * 0.9) +
        0.10 * Math.sin(ang * 31.0 + seed * 2.3)
      const normH = Math.max(0.08, Math.min(1, 0.52 + wave * 0.52))
      const peakH = (minH + (maxH - minH) * normH) * (0.25 + 0.75 * edgeFade)

      const rRidge = radius + Math.sin(ang * 7.0 + seed * 1.3) * radialAmp
      const cosA = Math.cos(ang)
      const sinA = Math.sin(ang)

      // 4 条纵向 profile 顶点：前山脚(内侧，下探防悬空)、前中坡、山脊主峰、后坡脚(外侧下探)
      const profile = [
        [rRidge - 115, baseY - 42, 0.0],
        [rRidge - 48, baseY + peakH * 0.46, 0.48],
        [rRidge, baseY + peakH, 1.0],
        [rRidge + 85, baseY - 36, 0.05]
      ]

      for (let r = 0; r < rings; r++) {
        const [rad, y, hNorm] = profile[r]
        pos.push(centerX + cosA * rad, y, centerZ + sinA * rad)
        if (hNorm < 0.5) {
          tmp.copy(cLow).lerp(cMid, hNorm * 2)
        } else {
          tmp.copy(cMid).lerp(cHigh, (hNorm - 0.5) * 2)
        }
        col.push(tmp.r, tmp.g, tmp.b)
      }
    }

    for (let i = 0; i < segs; i++) {
      const a0 = i * rings
      const b0 = (i + 1) * rings
      for (let r = 0; r < rings - 1; r++) {
        const v00 = a0 + r
        const v01 = a0 + r + 1
        const v10 = b0 + r
        const v11 = b0 + r + 1
        idx.push(v00, v10, v01, v10, v11, v01)
      }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }

  // 方位角约定：0 = +X（东），-PI/2 = -Z（正北），-PI/4 = 东北（百万大道正前方！）
  // 覆盖从正西偏北 (-2.85 rad) 经正北 (-1.57) 与东北 (-0.78) 延伸至东南偏东 (+0.75 rad)
  // 1) 近层丘陵（距核心 540–650m，柔和青绿灰）
  parts.push(
    buildRidgeBand({
      radius: Math.max(520, minDist + 35),
      radialAmp: 36,
      minH: Math.max(22, ridgeHeightMin * 0.56),
      maxH: Math.max(54, ridgeHeightMax * 0.52),
      segs: 54,
      startAng: -2.75,
      endAng: 0.65,
      seed: 1.4,
      colLow: 0x7e958d,
      colMid: 0x5d7a74,
      colHigh: 0x7a969d
    })
  )

  // 2) 远层神仙岭主脉（距核心 740–870m，更高、更淡的青灰远山剪影，自然融入天空雾）
  parts.push(
    buildRidgeBand({
      radius: Math.min(880, maxDist - 20),
      radialAmp: 44,
      minH: ridgeHeightMin,
      maxH: ridgeHeightMax,
      segs: 64,
      startAng: -2.95,
      endAng: 0.85,
      seed: 4.1,
      colLow: 0x8ea3aa,
      colMid: 0x758f9b,
      colHigh: 0x9eb3be
    })
  )

  const merged = mergeColoredGeos(parts)
  for (const g of parts) g.dispose()
  return merged
}

function buildDistantUrbanSkyline({ centerX, centerZ, baseY = 0 }) {
  const parts = []
  const rnd = prng(202604)

  // 参考 R8b 远景东北方向的大运/龙岗高层剪影：3 组疏密有致的远景楼群（600m–810m）
  const clusters = [
    // 主轴东北方（百万大道尽头视觉焦点附近，对应 R8b 远景双塔与楼群）
    { baseAng: -0.82, spread: 0.24, count: 10, distMin: 615, distMax: 735, hMin: 56, hMax: 108 },
    // 东偏北楼群
    { baseAng: -0.32, spread: 0.22, count: 7, distMin: 640, distMax: 790, hMin: 48, hMax: 92 },
    // 北偏东远景剪影
    { baseAng: -1.32, spread: 0.20, count: 5, distMin: 660, distMax: 810, hMin: 44, hMax: 84 }
  ]

  const cBase = new THREE.Color(0x889aa8)
  const cTop = new THREE.Color(0xb8c6d0)
  const tmp = new THREE.Color()

  for (const cl of clusters) {
    for (let i = 0; i < cl.count; i++) {
      const ang = cl.baseAng + ((i / Math.max(1, cl.count - 1)) - 0.5) * cl.spread + (rnd() - 0.5) * 0.03
      const dist = cl.distMin + rnd() * (cl.distMax - cl.distMin)
      const w = 13 + rnd() * 14
      const d = 11 + rnd() * 11
      const h = cl.hMin + rnd() * (cl.hMax - cl.hMin)
      const wx = centerX + Math.cos(ang) * dist
      const wz = centerZ + Math.sin(ang) * dist
      const yaw = ang + (rnd() - 0.5) * 0.35

      const addTowerBox = (bw, bh, bd, yBottom) => {
        const g = new THREE.BoxGeometry(bw, bh, bd)
        g.rotateY(yaw)
        g.translate(wx, yBottom + bh * 0.5, wz)
        // 按高度写垂直雾灰渐变顶点色（底部略深，顶部柔亮融入天际）
        const pos = g.attributes.position
        const col = new Float32Array(pos.count * 3)
        for (let k = 0; k < pos.count; k++) {
          const t = Math.max(0, Math.min(1, (pos.getY(k) - baseY) / 110))
          tmp.copy(cBase).lerp(cTop, t)
          col[k * 3] = tmp.r
          col[k * 3 + 1] = tmp.g
          col[k * 3 + 2] = tmp.b
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        parts.push(g)
      }

      // 塔楼主体（底座下探至 baseY - 32，杜绝远景悬空）
      addTowerBox(w, h + 32, d, baseY - 32)
      // 约一半高楼加退台屋顶冠体，增强天际线剪影轮廓感
      if (rnd() > 0.45) {
        addTowerBox(w * 0.62, 6 + rnd() * 10, d * 0.62, baseY + h)
      }
    }
  }

  const merged = mergeColoredGeos(parts)
  for (const g of parts) g.dispose()
  return merged
}

/* ------------------------------------------------------------------ *
 * 主入口：buildHorizonBackdrop
 * ------------------------------------------------------------------ */

export function buildHorizonBackdrop(scene, { layout, heightAt } = {}) {
  const H = (x, z) => (heightAt ? heightAt(x, z) : 0)
  const ave = layout.LANDMARKS.AVENUE
  const cfg = layout?.LANDMARKS?.HORIZON_NE || {}

  // 直接读取 layout.LANDMARKS.HORIZON_NE（plazaExt / treeBand / mountainArc），同时保留安全兜底
  const rawTerrace = cfg.plazaExt || cfg.terrace || cfg.plaza || {}
  const useAveOrigin =
    !cfg.origin &&
    !cfg.center &&
    typeof cfg.x !== 'number'
      ? true
      : typeof (rawTerrace.lz0 ?? rawTerrace.z0) === 'number' && (rawTerrace.lz0 ?? rawTerrace.z0) > 25

  const cx = useAveOrigin ? ave.center.x : (cfg.origin?.x ?? cfg.center?.x ?? cfg.x ?? ave.center.x)
  const cz = useAveOrigin ? ave.center.z : (cfg.origin?.z ?? cfg.center?.z ?? cfg.z ?? ave.center.z)
  const rotY = typeof cfg.rotY === 'number' ? cfg.rotY : ave.rotY
  const toW = (lx, lz) => layout.localToWorld(cx, cz, rotY, lx, lz)

  const tx0 = rawTerrace.x0 ?? rawTerrace.lx0 ?? (useAveOrigin ? -16.0 : -(rawTerrace.width ?? 32) * 0.5)
  const tx1 = rawTerrace.x1 ?? rawTerrace.lx1 ?? (useAveOrigin ? 21.5 : (rawTerrace.width ?? 32) * 0.5)
  const tz0 = rawTerrace.z0 ?? rawTerrace.lz0 ?? (useAveOrigin ? 48.2 : -(rawTerrace.depth ?? 14) * 0.5)
  const tz1 = rawTerrace.z1 ?? rawTerrace.lz1 ?? (useAveOrigin ? 66.0 : (rawTerrace.depth ?? 14) * 0.5)
  const terraceLift = typeof rawTerrace.lift === 'number' ? rawTerrace.lift : TERRACE_LIFT
  const tMidX = (tx0 + tx1) * 0.5

  const group = new THREE.Group()
  group.name = 'outdoor_v2_horizon_backdrop'

  const stepPads = []
  const colliders = []

  /* ---------- 1. 近景收口：花岗岩过渡平台 + 校景矮墙（Draw Call 1） ---------- */
  const graniteMaps = createTerraceGraniteMaps()
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: graniteMaps.map,
    bumpMap: graniteMaps.bumpMap,
    bumpScale: 0.014,
    roughness: 0.90,
    metalness: 0.03,
    side: THREE.DoubleSide
  })

  const stoneGeos = []
  const tNx = Math.max(4, Math.round((tx1 - tx0) / 4))
  const tNz = Math.max(4, Math.round((tz1 - tz0) / 2))
  stoneGeos.push(
    makeSlopeSurface({ layout, cx, cz, rotY, x0: tx0, x1: tx1, z0: tz0, z1: tz1, lift: terraceLift, nx: tNx, nz: tNz, uv: 2.4, H })
  )
  // 过渡平台外侧三条边接地裙边（南缘与百万大道主广场平滑衔接）
  for (const [ax, az, bx, bz] of [
    [tx0, tz0, tx0, tz1],
    [tx1, tz0, tx1, tz1],
    [tx0, tz1, tx1, tz1]
  ]) {
    stoneGeos.push(makeEdgeSkirt({ layout, cx, cz, rotY, ax, az, bx, bz, lift: terraceLift, H, drop: 0.55 }))
  }

  // 东北端低矮花岗岩收边路缘条
  stoneGeos.push(
    makeSlopeSurface({
      layout,
      cx,
      cz,
      rotY,
      x0: tx0,
      x1: tx1,
      z0: tz1 - 0.35,
      z1: tz1,
      lift: terraceLift + 0.06,
      nx: tNx,
      nz: 1,
      uv: 1.2,
      H
    })
  )

  // 校景矮墙（坐落平台东北中段，左右留出宽阔通道通往中景与行政楼/教学楼）
  const wallZ = tz1 - 1.65
  const wallCenter = toW(tMidX, wallZ)
  const wallGroundY = H(wallCenter.x, wallCenter.z)
  const wallH = 1.18
  const wallW = 9.2
  const wallD = 0.52
  // 主景墙体 + 顶压石帽 + 两侧阶梯式低翼墙
  stoneGeos.push(layout.makeTransformedBox(wallW, wallH + 0.45, wallD, wallCenter.x, wallGroundY + (wallH - 0.45) * 0.5, wallCenter.z, rotY))
  stoneGeos.push(layout.makeTransformedBox(wallW + 0.24, 0.11, wallD + 0.16, wallCenter.x, wallGroundY + wallH + 0.055, wallCenter.z, rotY))
  for (const sx of [-1, 1]) {
    const wing = toW(tMidX + sx * (wallW * 0.5 + 1.15), wallZ)
    const wy = H(wing.x, wing.z)
    stoneGeos.push(layout.makeTransformedBox(2.3, 0.68 + 0.45, 0.44, wing.x, wy + (0.68 - 0.45) * 0.5, wing.z, rotY))
    stoneGeos.push(layout.makeTransformedBox(2.42, 0.09, 0.54, wing.x, wy + 0.68 + 0.045, wing.z, rotY))
  }
  // 矮墙分段薄碰撞体（沿 42.25° 斜向贴合，不挡两侧通行）
  for (let lx = tMidX - 6.8; lx <= tMidX + 6.8 + 1e-3; lx += 1.7) {
    const p = toW(lx, wallZ)
    const py = H(p.x, p.z)
    colliders.push({
      min: new THREE.Vector3(p.x - 0.48, py - 0.2, p.z - 0.48),
      max: new THREE.Vector3(p.x + 0.48, py + 1.4, p.z + 0.48)
    })
  }

  // 过渡平台 stepPads（4m × 2m 切分，确保脚不陷石板）
  const padNx = Math.max(1, Math.ceil((tx1 - tx0) / 4))
  const padNz = Math.max(1, Math.ceil((tz1 - tz0) / 2))
  for (let i = 0; i < padNx; i++) {
    const a = tx0 + ((tx1 - tx0) * i) / padNx
    const b = tx0 + ((tx1 - tx0) * (i + 1)) / padNx
    for (let j = 0; j < padNz; j++) {
      const za = tz0 + ((tz1 - tz0) * j) / padNz
      const zb = tz0 + ((tz1 - tz0) * (j + 1)) / padNz
      const mid = toW((a + b) * 0.5, (za + zb) * 0.5)
      stepPads.push(layout.makeStepPad(mid.x, mid.z, (b - a) * 0.5, (zb - za) * 0.5, rotY, H(mid.x, mid.z) + terraceLift))
    }
  }

  const terraceMesh = layout.mergeMaterialGeos(stoneGeos, stoneMat, {
    name: 'horizon_ne_terrace_stone',
    castShadow: true,
    receiveShadow: true
  })
  if (terraceMesh) group.add(terraceMesh)
  for (const g of stoneGeos) g.dispose()

  /* ---------- 2. 近景低矮灌木绿篱带（Draw Call 2） ---------- */
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x3b6331,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true
  })
  const hedgeGeos = []
  const hedgeRnd = prng(9157)

  const addHedgeRun = (lx0, lz0, lx1, lz1, width = 1.05, height = 0.72) => {
    const len = Math.hypot(lx1 - lx0, lz1 - lz0)
    const runRotY = rotY + Math.atan2(lx1 - lx0, lz1 - lz0)
    const steps = Math.max(2, Math.ceil(len / 2.2))
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps
      const lx = lx0 + (lx1 - lx0) * t
      const lz = lz0 + (lz1 - lz0) * t
      const segLen = len / steps
      const w = toW(lx, lz)
      const gy = H(w.x, w.z)
      // 规整修剪绿篱主体
      hedgeGeos.push(layout.makeTransformedBox(width, height + 0.25, segLen + 0.08, w.x, gy + (height - 0.25) * 0.5, w.z, runRotY))
      // 顶面与侧缘叠低多边形灌木球，柔化生硬棱角
      for (let b = 0; b < 2; b++) {
        const offL = (b - 0.5) * segLen * 0.45
        const wp = toW(
          lx + ((lx1 - lx0) / len) * offL,
          lz + ((lz1 - lz0) / len) * offL
        )
        const blob = new THREE.IcosahedronGeometry(0.42 + hedgeRnd() * 0.14, 1)
        blob.scale(1.15, 0.72, 1.15)
        blob.translate(wp.x, H(wp.x, wp.z) + height * 0.78, wp.z)
        hedgeGeos.push(blob)
      }
      colliders.push({
        min: new THREE.Vector3(w.x - 0.52, gy - 0.2, w.z - 0.52),
        max: new THREE.Vector3(w.x + 0.52, gy + 0.95, w.z + 0.52)
      })
    }
  }

  // 校景矮墙左右两翼绿篱收口 + 平台西北侧回折绿篱（东南侧紧邻 TB 左前坪，不再竖回折绿篱挡木牌）
  addHedgeRun(tx0 + 0.55, tz1 - 0.7, tMidX - 7.4, tz1 - 0.7, 1.05, 0.72)
  addHedgeRun(tMidX + 7.4, tz1 - 0.7, tx1 - 0.55, tz1 - 0.7, 1.05, 0.72)
  addHedgeRun(tx1 - 0.55, tz1 - 7.8, tx1 - 0.55, tz1 - 1.1, 0.95, 0.65)

  const hedgeMesh = layout.mergeMaterialGeos(hedgeGeos, hedgeMat, {
    name: 'horizon_ne_hedges',
    castShadow: true,
    receiveShadow: true
  })
  if (hedgeMesh) group.add(hedgeMesh)
  for (const g of hedgeGeos) g.dispose()

  /* ---------- 3. 3 根礼仪旗杆 + 校色旗帜（合并为 1 个顶点色 Mesh，Draw Call 3） ---------- */
  const poleGeos = []
  const poleOffsets = Array.isArray(cfg.flagpoles) && cfg.flagpoles.length
    ? cfg.flagpoles
    : [
        { lx: tMidX - 2.9, lz: tz1 - 0.65, h: 10.2 },
        { lx: tMidX, lz: tz1 - 0.55, h: 11.4 },
        { lx: tMidX + 2.9, lz: tz1 - 0.65, h: 10.2 }
      ]

  poleOffsets.forEach((fp, idx) => {
    const wp = typeof fp.x === 'number' && typeof fp.z === 'number' ? { x: fp.x, z: fp.z } : toW(fp.lx, fp.lz)
    const gy = H(wp.x, wp.z)
    const h = fp.h || (idx === 1 ? 11.4 : 10.2)

    // 石材底座台 + 不锈钢锥形旗杆 + 金顶球
    const plinth = new THREE.CylinderGeometry(0.24, 0.30, 0.55, 8)
    plinth.translate(wp.x, gy + 0.22, wp.z)
    poleGeos.push(paintGeo(plinth, 0x868a8e))

    const mast = new THREE.CylinderGeometry(0.055, 0.115, h, 8)
    mast.translate(wp.x, gy + h * 0.5, wp.z)
    poleGeos.push(paintGeo(mast, 0xd4dae0))

    const finial = new THREE.SphereGeometry(0.13, 8, 6)
    finial.translate(wp.x, gy + h + 0.08, wp.z)
    poleGeos.push(paintGeo(finial, 0xd9b45a))

    // 迎风舒展的校色礼仪旗（中杆主紫金，侧杆深紫/暗红，柔和波浪起伏）
    const flagW = idx === 1 ? 2.1 : 1.85
    const flagH = idx === 1 ? 1.35 : 1.18
    const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 6, 2)
    const fpos = flagGeo.attributes.position
    for (let k = 0; k < fpos.count; k++) {
      const fx = fpos.getX(k) + flagW * 0.5 // 左缘贴杆 x=0 -> 尾端 x=flagW
      const fy = fpos.getY(k)
      const wave = Math.sin((fx / flagW) * Math.PI * 2.2 + idx * 0.9) * 0.11 * (fx / flagW)
      fpos.setXYZ(k, fx, fy, wave)
    }
    flagGeo.computeVertexNormals()
    flagGeo.rotateY(rotY + 0.42)
    flagGeo.translate(wp.x, gy + h - flagH * 0.55 - 0.12, wp.z)
    const flagColor = idx === 1 ? 0x5c2469 : idx === 0 ? 0x6f1d28 : 0x4b1e58
    poleGeos.push(paintGeo(flagGeo, flagColor))

    // 顶部细金边条
    const trim = new THREE.BoxGeometry(flagW, 0.08, 0.02)
    trim.translate(flagW * 0.5, 0, 0)
    trim.rotateY(rotY + 0.42)
    trim.translate(wp.x, gy + h - 0.12, wp.z)
    poleGeos.push(paintGeo(trim, 0xdab458))

    colliders.push({
      min: new THREE.Vector3(wp.x - 0.24, gy - 0.2, wp.z - 0.24),
      max: new THREE.Vector3(wp.x + 0.24, gy + 3.2, wp.z + 0.24)
    })
  })

  const poleMerged = mergeColoredGeos(poleGeos)
  for (const g of poleGeos) g.dispose()
  if (poleMerged) {
    const poleMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.36,
      side: THREE.DoubleSide
    })
    const poleMesh = new THREE.Mesh(poleMerged, poleMat)
    poleMesh.name = 'horizon_ne_flagpoles'
    poleMesh.castShadow = true
    poleMesh.receiveShadow = true
    group.add(poleMesh)
  }

  /* ---------- 4. 中景树冠墙：30 棵岭南乔木与棕榈（仅 2 个 InstancedMesh，Draw Calls 4 & 5） ---------- */
  const rawTrees = Array.isArray(cfg.trees) && cfg.trees.length >= 26 && cfg.trees.length <= 34
    ? cfg.trees
    : DEFAULT_TREES

  const broadleafList = []
  const palmList = []
  rawTrees.forEach((item, idx) => {
    let wx
    let wz
    let kind
    let scaleOverride = null
    if (Array.isArray(item)) {
      const w = toW(item[0], item[1])
      wx = w.x
      wz = w.z
      kind = item[2] === 'palm' ? 'palm' : 'broadleaf'
    } else {
      if (typeof item.x === 'number' && typeof item.z === 'number') {
        wx = item.x
        wz = item.z
      } else {
        const w = toW(item.lx ?? 0, item.lz ?? 90)
        wx = w.x
        wz = w.z
      }
      kind = item.kind === 'palm' || item.type === 'palm' ? 'palm' : 'broadleaf'
      if (typeof item.scale === 'number') scaleOverride = item.scale
    }
    const entry = { x: wx, z: wz, idx, scaleOverride }
    if (kind === 'palm') palmList.push(entry)
    else broadleafList.push(entry)
  })

  const treeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide
  })

  const populateTreeInstanced = (list, geo, name, { minS, maxS, seed }) => {
    if (!list.length || !geo) return
    const inst = new THREE.InstancedMesh(geo, treeMat, list.length)
    inst.name = name
    inst.castShadow = true
    inst.receiveShadow = true

    const rnd = prng(seed)
    const mat4 = new THREE.Matrix4()
    const quat = new THREE.Quaternion()
    const pos = new THREE.Vector3()
    const scl = new THREE.Vector3()
    const axisY = new THREE.Vector3(0, 1, 0)
    const tint = new THREE.Color()

    list.forEach((t, i) => {
      const gy = H(t.x, t.z)
      const s = t.scaleOverride ?? (minS + rnd() * (maxS - minS))
      const sy = s * (0.94 + rnd() * 0.16)
      const yaw = rnd() * Math.PI * 2
      quat.setFromAxisAngle(axisY, yaw)
      scl.set(s, sy, s)
      pos.set(t.x, gy - 0.12, t.z)
      mat4.compose(pos, quat, scl)
      inst.setMatrixAt(i, mat4)

      // 每棵树微调明度与色温，冠层层次更自然
      const shade = 0.88 + rnd() * 0.24
      tint.setRGB(shade, shade * (0.97 + rnd() * 0.06), shade * 0.95)
      inst.setColorAt(i, tint)

      // 树干半径 0.3m 登记 colliders
      colliders.push({
        min: new THREE.Vector3(t.x - TRUNK_RADIUS, gy - 0.2, t.z - TRUNK_RADIUS),
        max: new THREE.Vector3(t.x + TRUNK_RADIUS, gy + 3.2, t.z + TRUNK_RADIUS)
      })
    })

    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    group.add(inst)
  }

  populateTreeInstanced(broadleafList, createLingnanBroadleafGeometry(), 'horizon_ne_broadleaf_trees', {
    minS: 0.92,
    maxS: 1.42,
    seed: 3109
  })
  populateTreeInstanced(palmList, createPalmTreeGeometry(), 'horizon_ne_palm_trees', {
    minS: 0.92,
    maxS: 1.32,
    seed: 7411
  })

  /* ---------- 5. 远景天际线：神仙岭连绵青山剪影（Draw Call 6）+ 远景城市楼影（Draw Call 7） ---------- */
  const mCfg = cfg.mountainArc || cfg.mountains || cfg.hills || {}
  const coreCenterX = mCfg.centerX ?? mCfg.center?.x ?? ave.center.x
  const coreCenterZ = mCfg.centerZ ?? mCfg.center?.z ?? ave.center.z
  const coreBaseY = H(coreCenterX, coreCenterZ)

  const mountainGeo = buildShenxianlingMountains({
    centerX: coreCenterX,
    centerZ: coreCenterZ,
    minDist: mCfg.minR ?? mCfg.minDist ?? 540,
    maxDist: mCfg.maxR ?? mCfg.maxDist ?? 860,
    ridgeHeightMin: mCfg.ridgeHeightMin ?? 48,
    ridgeHeightMax: mCfg.ridgeHeightMax ?? 128,
    baseY: coreBaseY
  })
  if (mountainGeo) {
    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
      fog: true,
      side: THREE.DoubleSide
    })
    const mountainMesh = new THREE.Mesh(mountainGeo, mountainMat)
    mountainMesh.name = 'horizon_ne_mountains'
    mountainMesh.castShadow = false
    mountainMesh.receiveShadow = false
    group.add(mountainMesh)
  }

  const skylineGeo = buildDistantUrbanSkyline({
    centerX: coreCenterX,
    centerZ: coreCenterZ,
    baseY: coreBaseY
  })
  if (skylineGeo) {
    const skylineMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.06,
      fog: true
    })
    const skylineMesh = new THREE.Mesh(skylineGeo, skylineMat)
    skylineMesh.name = 'horizon_ne_skyline'
    skylineMesh.castShadow = false
    skylineMesh.receiveShadow = false
    group.add(skylineMesh)
  }

  scene.add(group)

  return {
    group,
    stepPads,
    colliders,
    interactables: [],
    anchors: []
  }
}
