import * as THREE from 'three'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import helvetikerBold from 'three/examples/fonts/helvetiker_bold.typeface.json'

/**
 * 百万大道（Million Avenue）——outdoor-core v2 第 2 波
 *
 * 坐标全部来自 layout.LANDMARKS.AVENUE（OSM w732726606 中央草坪轴网）：
 *   世界中心 center = (-270.2, -152.4)，长 94.4m，总宽 38.8m，中央草坪宽 20.5m；
 *   局部 +Z 指向东北（沿大道 SW -> NE），局部 +X 指向西北（图书馆 / 水池一侧），
 *   局部 -X 指向东南（教学楼 B/C/D 一侧）。
 *
 * 本模块只做四件事：
 *   1. 分段贴坡铺装（8m 一段，顶点逐点采样 heightAt，杜绝斜坡露角 / 陷脚）；
 *   2. 东北端花岗岩主广场：浅灰石板 + 中式回纹拼花石带 + 2 条 0.9m 嵌草绿带；
 *   3. 中央 19m × 82m 草坪（OSM w732726606）+ 灰石收边路缘；
 *   4. 2026 I♥CUHKSZ 立体标志、14 棵多枝行道树（InstancedMesh）、8 根紫红旗灯杆。
 *
 * 性能：所有同材质几何合并，全模块 draw call = 12（≤12），不新增 PointLight。
 * 返回：{ group, stepPads, colliders, interactables: [], anchors: [] }
 */

const FONT = new FontLoader().parse(helvetikerBold)

/* ------------------------------------------------------------------ *
 * 平面几何常量（scripts/check-outdoor-core.mjs 内的 AVE_C 必须与此一致）
 * ------------------------------------------------------------------ */
const X_SE = -16.0          // 东南外侧：教学楼 C/D 勒脚最外点 -17.2（1.018× 后 -16.43），留 0.43m 净距
const X_NW = 19.4           // 西北外侧：水池最近边 21.8，留 2.4m 净距
const LAWN_HALF = 9.5       // 草坪半宽（19m）
const CURB_W = 0.25         // 草坪灰石收边
const LAWN_Z1 = 34.8        // 草坪东北端（82m 长：-47.2 -> 34.8）
const PLAZA_Z1 = 48.6       // 主广场东北沿（比大道端头多出 1.4m，托住 2026 底座）
const SEG_LEN = 8           // 铺装分段长度（沿纵轴）
const PAD_SLICE = 2         // stepPad 细分步长（2m：3.5% 坡上平顶误差 ≤ 3.5cm，脚不会陷进石板）
const LIFT = 0.06           // 铺装整体抬升（覆盖地形网格 6m 一格的三角面）
const LAWN_LIFT = 0.10      // 草坪顶面（比石板高 4cm，路缘收边看得出厚度）
const TREE_LX = 11.6        // 行道树距中轴（草坪边外 2.1m，不挡中轴视线）
const TREE_COUNT = 7        // 每侧 7 棵
const TREE_Z0 = -44
const TREE_Z1 = 32
const LAMP_NW_X = 17.8
const LAMP_SE_X = -14.8
const LAMP_NW_Z = [-38, -16, 6, 28]
const LAMP_SE_Z = [-27, -5, 17, 36.5]
const GREEN_STRIPS = [
  [38.2, 39.1],
  [41.0, 41.9]
]
const KEY_BAND = [44.2, 46.0]
const DARK_BANDS = [-36.2, -3.4, 25.6]

/* ------------------------------------------------------------------ *
 * 纯数据平面：给校验脚本与建模共用（不依赖 THREE / DOM）
 * ------------------------------------------------------------------ */
export function avenuePlan(layout) {
  const A = layout.LANDMARKS.AVENUE
  const rotY = A.rotY
  const cx = A.center.x
  const cz = A.center.z
  const toWorld = (lx, lz) => layout.localToWorld(cx, cz, rotY, lx, lz)
  const half = A.length / 2

  const segments = []
  for (let z = -half; z < LAWN_Z1 - 1e-6; z += SEG_LEN) {
    segments.push({ z0: z, z1: Math.min(z + SEG_LEN, LAWN_Z1) })
  }

  const trees = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < TREE_COUNT; i++) {
      const lz = TREE_Z0 + ((TREE_Z1 - TREE_Z0) * i) / (TREE_COUNT - 1)
      const lx = side * TREE_LX
      const w = toWorld(lx, lz)
      trees.push({ side, lx, lz, x: w.x, z: w.z })
    }
  }

  const lamps = []
  for (const lz of LAMP_NW_Z) {
    const w = toWorld(LAMP_NW_X, lz)
    lamps.push({ side: 1, lx: LAMP_NW_X, lz, x: w.x, z: w.z })
  }
  for (const lz of LAMP_SE_Z) {
    const w = toWorld(LAMP_SE_X, lz)
    lamps.push({ side: -1, lx: LAMP_SE_X, lz, x: w.x, z: w.z })
  }

  return {
    cx,
    cz,
    rotY,
    half,
    xSE: X_SE,
    xNW: X_NW,
    lawnHalf: LAWN_HALF,
    lawn: { x0: -LAWN_HALF, x1: LAWN_HALF, z0: -half, z1: LAWN_Z1 },
    plaza: { x0: X_SE, x1: X_NW, z0: LAWN_Z1, z1: PLAZA_Z1 },
    keyBand: { x0: X_SE, x1: X_NW, z0: KEY_BAND[0], z1: KEY_BAND[1] },
    greenStrips: GREEN_STRIPS.map(([z0, z1]) => ({ x0: X_SE, x1: X_NW, z0, z1 })),
    darkBands: DARK_BANDS,
    segments,
    trees,
    lamps,
    toWorld
  }
}

/* ------------------------------------------------------------------ *
 * CanvasTexture：花岗岩 / 草坪 / 回纹拼花 / 旗面图集 / 2026 底座字
 * ------------------------------------------------------------------ */
function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function finishTexture(canvas, { repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas)
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = aniso
  return t
}

/** 花岗岩：256px 代表 2.4m（4 块 600mm 石板），带细骨料与石缝 */
function graniteTexture({ base = '#bdb9b0', joint = 'rgba(112,106,96,0.45)', seed = 13 } = {}) {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')
  g.fillStyle = base
  g.fillRect(0, 0, S, S)
  const rnd = prng(seed)
  // 4×4 块石板，各自亮度微差
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 64) {
      const v = 0.94 + rnd() * 0.1
      const col = new THREE.Color(base).multiplyScalar(v)
      g.fillStyle = `#${col.getHexString()}`
      g.fillRect(x + 0.6, y + 0.6, 62.8, 62.8)
    }
  }
  // 骨料
  for (let i = 0; i < 2600; i++) {
    const v = rnd() > 0.5 ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.05})`
    g.fillRect(rnd() * S, rnd() * S, 1.4, 1.4)
  }
  // 石缝
  g.strokeStyle = joint
  g.lineWidth = 1.4
  for (let i = 0; i <= S; i += 64) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i, S)
    g.moveTo(0, i)
    g.lineTo(S, i)
    g.stroke()
  }
  return finishTexture(c)
}

/** 草坪：细颗粒 + 短笔触，远看是绒面 */
function lawnTexture() {
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')
  const base = [0x78, 0x9a, 0x4e]
  g.fillStyle = '#789a4e'
  g.fillRect(0, 0, S, S)
  const rnd = prng(4517)
  const img = g.getImageData(0, 0, S, S)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 16
    d[i] = base[0] + n
    d[i + 1] = base[1] + n
    d[i + 2] = base[2] + n * 0.7
  }
  g.putImageData(img, 0, 0)
  for (let i = 0; i < 12000; i++) {
    const v = 0.82 + rnd() * 0.34
    const col = new THREE.Color('#789a4e').multiplyScalar(v)
    g.fillStyle = `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},0.18)`
    g.fillRect(rnd() * S, rnd() * S, 1, 1.4 + rnd() * 2.6)
  }
  return finishTexture(c)
}

/** 中式回纹拼花：深色石板底 + 浅色方形回纹，256px 代表 1.8m 一格 */
function keyBandTexture() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')
  g.fillStyle = '#77767a'
  g.fillRect(0, 0, S, S)
  const rnd = prng(907)
  for (let i = 0; i < 1800; i++) {
    const v = rnd() > 0.5 ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},${0.02 + rnd() * 0.04})`
    g.fillRect(rnd() * S, rnd() * S, 1.4, 1.4)
  }
  // 浅灰回纹：一条方形螺旋 + 外框，lineWidth 够粗，远看清楚
  g.strokeStyle = '#efe9db'
  g.lineWidth = 20
  g.lineJoin = 'miter'
  g.lineCap = 'square'
  g.beginPath()
  g.moveTo(128, 44)
  g.lineTo(44, 44)
  g.lineTo(44, 212)
  g.lineTo(212, 212)
  g.lineTo(212, 116)
  g.lineTo(108, 116)
  g.lineTo(108, 164)
  g.lineTo(164, 164)
  g.stroke()
  g.lineWidth = 8
  g.strokeStyle = 'rgba(239,233,219,0.6)'
  g.strokeRect(12, 12, S - 24, S - 24)
  return finishTexture(c)
}

/** 旗面贴图：512×1024 高清 CanvasTexture，深紫 / 深红底 + 金线 + 竖排中文 + 英文 */
function bannerTexture(bg, accent, cn, en) {
  const W = 512
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')

  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  // 顶部校徽色带
  g.fillStyle = accent
  g.fillRect(0, 0, W, 14)
  g.fillStyle = 'rgba(255,255,255,0.16)'
  g.fillRect(26, 40, 460, 2)
  // 竖排中文（按字数自动排，5 字也不会撞到底部英文）
  g.fillStyle = '#f6f1f7'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '700 128px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif'
  const chars = [...cn]
  const step = chars.length > 1 ? (806 - 186) / (chars.length - 1) : 0
  chars.forEach((ch, i) => g.fillText(ch, 256, 186 + i * step))
  // 分隔线 + 英文
  g.fillStyle = accent
  g.fillRect(96, 852, 320, 3)
  g.font = '600 38px "Helvetica Neue", Arial, sans-serif'
  g.fillStyle = '#f2eaf5'
  const words = en.split(' ')
  if (words.length > 1) {
    g.fillText(words[0], 256, 902)
    g.fillText(words.slice(1).join(' '), 256, 948)
  } else {
    g.fillText(en, 256, 926)
  }
  // 底部色块
  g.fillStyle = accent
  g.fillRect(0, H - 8, W, 8)
  return finishTexture(c, { repeat: false })
}

/** 2026 底座正面：I ♥ CUHKSZ（红心 + 白紫字，1024×128 高分辨率无锯齿） */
function signFaceTexture() {
  const W = 1024
  const H = 128
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = '#17181c'
  g.fillRect(0, 0, W, H)
  g.textAlign = 'center'
  g.textBaseline = 'middle'

  // "I"
  g.fillStyle = '#f1ecfb'
  g.font = '700 74px "Helvetica Neue", Arial, sans-serif'
  g.fillText('I', 138, 68)

  // 红心（贝塞尔心形，避免字体缺 ♥ 字形）
  const hx = 214
  const hy = 72
  const s = 30
  g.fillStyle = '#e23b3b'
  g.beginPath()
  g.moveTo(hx, hy + s * 0.86)
  g.bezierCurveTo(hx - s * 1.5, hy - s * 0.28, hx - s * 0.44, hy - s * 1.32, hx, hy - s * 0.4)
  g.bezierCurveTo(hx + s * 0.44, hy - s * 1.32, hx + s * 1.5, hy - s * 0.28, hx, hy + s * 0.86)
  g.fill()

  // "CUHKSZ"：白紫
  g.fillStyle = '#efe9fb'
  g.font = '800 84px "Helvetica Neue", Arial, sans-serif'
  g.textAlign = 'left'
  g.fillText('CUHKSZ', 292, 70)
  return finishTexture(c, { repeat: false })
}

/* ------------------------------------------------------------------ *
 * 贴坡网格：顶点逐点采样 heightAt（解决斜坡露角 / 陷脚）
 * ------------------------------------------------------------------ */
function makeSurface({ layout, cx, cz, rotY, x0, x1, z0, z1, lift, nx = 2, nz = 4, uv = 2.4, H }) {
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

/** 外围落地裙边：从铺装顶面垂直落到地形以下 0.5m，任何角度都不露缝 */
function makeSkirt({ layout, cx, cz, rotY, ax, az, bx, bz, lift, H, drop = 0.5 }) {
  const len = Math.hypot(bx - ax, bz - az)
  const n = Math.max(1, Math.ceil(len / 4))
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
    const b = a + 1
    const c = a + 2
    const d = a + 3
    idx.push(a, b, c, c, b, d)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/* ------------------------------------------------------------------ *
 * 2026 立体字
 * ------------------------------------------------------------------ */
function textGeos(text, { size = 1.2, depth = 0.28, tracking = 0.08, scaleX = 1 } = {}) {
  const items = []
  let total = 0
  for (const ch of text) {
    if (ch === ' ') {
      items.push(null)
      total += size * 0.32
      continue
    }
    const g = new TextGeometry(ch, {
      font: FONT,
      size,
      depth,
      curveSegments: 6,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 2
    })
    if (scaleX !== 1) g.scale(scaleX, 1, 1)
    g.computeBoundingBox()
    const w = g.boundingBox.max.x - g.boundingBox.min.x
    items.push({ g, w, min: g.boundingBox.min.x })
    total += w + tracking
  }
  total -= tracking
  let cursor = -total / 2
  const out = []
  for (const it of items) {
    if (!it) {
      cursor += size * 0.32
      continue
    }
    it.g.translate(cursor - it.min, 0, 0)
    out.push(it.g)
    cursor += it.w + tracking
  }
  return { geos: out, width: total, height: size }
}

/* ------------------------------------------------------------------ *
 * 主入口
 * ------------------------------------------------------------------ */
export function buildMillionAvenue(scene, { layout, heightAt }) {
  const A = layout.LANDMARKS.AVENUE
  const plan = avenuePlan(layout)
  const H = (x, z) => (heightAt ? heightAt(x, z) : 0)
  const { cx, cz, rotY } = plan

  const group = new THREE.Group()
  group.name = 'outdoor_v2_million_avenue'

  /* ---------- 材质 ---------- */
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: graniteTexture({ base: '#bdb9b0', joint: 'rgba(112,106,96,0.42)', seed: 13 }),
    roughness: 0.93,
    metalness: 0.02,
    side: THREE.DoubleSide
  })
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: graniteTexture({ base: '#5f5d59', joint: 'rgba(28,28,28,0.55)', seed: 29 }),
    roughness: 0.9,
    metalness: 0.03,
    side: THREE.DoubleSide
  })
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lawnTexture(),
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide
  })
  const keyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: keyBandTexture(),
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide
  })
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x8b9095, roughness: 0.42, metalness: 0.62 })
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d5238, roughness: 0.92 })
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c8a45, roughness: 0.94, flatShading: true })
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf3f5f8, roughness: 0.34, metalness: 0.12 })
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.55, metalness: 0.18 })
  const faceMat = new THREE.MeshStandardMaterial({ map: signFaceTexture(), roughness: 0.52, metalness: 0.05 })

  const stoneGeos = []
  const darkGeos = []
  const lawnGeos = []
  const keyGeos = []

  /* ---------- 1. 分段贴坡铺装 ---------- */
  for (const seg of plan.segments) {
    const z0 = seg.z0
    const z1 = seg.z1
    const nz = Math.max(1, Math.round((z1 - z0) / 2))
    // 东南侧步道
    stoneGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: X_SE, x1: -LAWN_HALF - CURB_W, z0, z1, lift: LIFT, nx: 2, nz, uv: 2.4, H })
    )
    // 西北侧步道
    stoneGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: LAWN_HALF + CURB_W, x1: X_NW, z0, z1, lift: LIFT, nx: 3, nz, uv: 2.4, H })
    )
    // 草坪两侧灰石收边（比石板高 8cm，看得见厚度）
    stoneGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: -LAWN_HALF - CURB_W, x1: -LAWN_HALF, z0, z1, lift: LIFT + 0.08, nx: 1, nz, uv: 1.2, H })
    )
    stoneGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: LAWN_HALF, x1: LAWN_HALF + CURB_W, z0, z1, lift: LIFT + 0.08, nx: 1, nz, uv: 1.2, H })
    )
    // 中央草坪
    lawnGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: -LAWN_HALF, x1: LAWN_HALF, z0, z1, lift: LAWN_LIFT, nx: 3, nz, uv: 4, H })
    )
  }

  // 深色横带：两侧步道各断一次，像实景里横切的深灰石带
  for (const bz of plan.darkBands) {
    for (const [x0, x1] of [
      [X_SE, -LAWN_HALF - CURB_W],
      [LAWN_HALF + CURB_W, X_NW]
    ]) {
      darkGeos.push(
        makeSurface({ layout, cx, cz, rotY, x0, x1, z0: bz - 0.6, z1: bz + 0.6, lift: LIFT + 0.012, nx: 2, nz: 1, uv: 2.4, H })
      )
    }
  }

  /* ---------- 2. 东北端花岗岩主广场 ---------- */
  const P = plan.plaza
  stoneGeos.push(
    makeSurface({ layout, cx, cz, rotY, x0: P.x0, x1: P.x1, z0: P.z0, z1: P.z1, lift: LIFT, nx: 8, nz: 6, uv: 2.4, H })
  )
  // 广场南沿的深色过渡带
  darkGeos.push(
    makeSurface({ layout, cx, cz, rotY, x0: P.x0, x1: P.x1, z0: LAWN_Z1 + 0.6, z1: LAWN_Z1 + 1.8, lift: LIFT + 0.012, nx: 8, nz: 1, uv: 2.4, H })
  )
  // 2 条 0.9m 嵌草绿带
  for (const s of plan.greenStrips) {
    lawnGeos.push(
      makeSurface({ layout, cx, cz, rotY, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, lift: LIFT + 0.02, nx: 8, nz: 1, uv: 4, H })
    )
  }
  // 标志性中式回纹深浅拼花石带
  keyGeos.push(
    makeSurface({
      layout,
      cx,
      cz,
      rotY,
      x0: plan.keyBand.x0,
      x1: plan.keyBand.x1,
      z0: plan.keyBand.z0,
      z1: plan.keyBand.z1,
      lift: LIFT + 0.02,
      nx: 24,
      nz: 2,
      uv: 1.8,
      H
    })
  )

  // 行道树树池深灰石框（1.5m×1.5m 贴坡收口，合批进 darkGeos，零新增 draw call）
  for (const t of plan.trees) {
    darkGeos.push(
      makeSurface({
        layout,
        cx,
        cz,
        rotY,
        x0: t.lx - 0.75,
        x1: t.lx + 0.75,
        z0: t.lz - 0.75,
        z1: t.lz + 0.75,
        lift: LIFT + 0.015,
        nx: 1,
        nz: 1,
        uv: 1.5,
        H
      })
    )
  }

  /* ---------- 3. 外围落地裙边 ---------- */
  for (const [ax, az, bx, bz] of [
    [X_SE, -plan.half, X_SE, PLAZA_Z1],
    [X_NW, -plan.half, X_NW, PLAZA_Z1],
    [X_SE, -plan.half, X_NW, -plan.half],
    [X_SE, PLAZA_Z1, X_NW, PLAZA_Z1]
  ]) {
    stoneGeos.push(makeSkirt({ layout, cx, cz, rotY, ax, az, bx, bz, lift: LIFT, H }))
  }

  const stoneMesh = layout.mergeMaterialGeos(stoneGeos, stoneMat, { name: 'avenue_stone', castShadow: false })
  const darkMesh = layout.mergeMaterialGeos(darkGeos, darkMat, { name: 'avenue_dark_band', castShadow: false })
  const lawnMesh = layout.mergeMaterialGeos(lawnGeos, lawnMat, { name: 'avenue_lawn', castShadow: false })
  const keyMesh = layout.mergeMaterialGeos(keyGeos, keyMat, { name: 'avenue_key_band', castShadow: false })
  for (const m of [stoneMesh, darkMesh, lawnMesh, keyMesh]) if (m) group.add(m)

  /* ---------- 4. 2026 I♥CUHKSZ 立体标志 ---------- */
  const sign = new THREE.Group()
  sign.name = 'avenue_sign_2026'
  {
    const sx = A.sign2026.x
    const sz = A.sign2026.z
    // 底座沉入地形 0.18m：斜坡上也不会露底
    sign.position.set(sx, H(sx, sz) + LIFT, sz)
    sign.rotation.y = A.sign2026.rotY

    const base = new THREE.Mesh(new THREE.BoxGeometry(A.sign2026.width, 0.9, A.sign2026.baseDepth), baseMat)
    base.position.set(0, 0.72 - 0.45, 0)
    base.castShadow = true
    base.receiveShadow = true
    sign.add(base)

    const face = new THREE.Mesh(new THREE.PlaneGeometry(A.sign2026.width - 0.4, 0.5), faceMat)
    face.position.set(0, 0.43, A.sign2026.baseDepth / 2 + 0.004)
    sign.add(face)

    const year = textGeos('2026', { size: 1.12, depth: 0.28, tracking: 0.1, scaleX: 1.62 })
    const yearMesh = layout.mergeMaterialGeos(year.geos, whiteMat, { name: 'sign_2026_letters' })
    if (yearMesh) {
      yearMesh.position.set(0, 0.72, -0.04)
      sign.add(yearMesh)
    }
  }
  group.add(sign)

  /* ---------- 5. 行道树（InstancedMesh 合批） ---------- */
  const treeTrunkGeo = (() => {
    const parts = []
    const trunk = new THREE.CylinderGeometry(0.15, 0.24, 4.6, 7)
    trunk.translate(0, 2.3, 0)
    parts.push(trunk)
    for (const [ang, len, tilt] of [
      [0.5, 2.1, 0.62],
      [2.4, 1.9, 0.7],
      [4.2, 2.0, 0.66]
    ]) {
      const b = new THREE.CylinderGeometry(0.06, 0.11, len, 5)
      b.translate(0, len / 2, 0)
      b.rotateZ(tilt)
      b.rotateY(ang)
      b.translate(0, 3.3, 0)
      parts.push(b)
    }
    const merged = layout.mergeMaterialGeos(parts, trunkMat, { name: 'avenue_tree_trunk_geo' })
    return merged.geometry
  })()

  const treeCanopyGeo = (() => {
    const blobs = [
      [0, 0.3, 0, 1.62],
      [0.78, 0.86, 0.28, 1.18],
      [-0.82, 0.72, -0.2, 1.24],
      [0.16, 1.62, 0.12, 1.06],
      [-0.3, 1.34, 0.72, 0.92],
      [0.42, 0.2, -0.86, 0.98]
    ]
    const parts = blobs.map(([x, y, z, r]) => {
      const g = new THREE.IcosahedronGeometry(r, 1)
      g.translate(x, y, z)
      return g
    })
    const merged = layout.mergeMaterialGeos(parts, leafMat, { name: 'avenue_tree_canopy_geo' })
    return merged.geometry
  })()

  const trunks = new THREE.InstancedMesh(treeTrunkGeo, trunkMat, plan.trees.length)
  const canopies = new THREE.InstancedMesh(treeCanopyGeo, leafMat, plan.trees.length)
  trunks.name = 'avenue_tree_trunks'
  canopies.name = 'avenue_tree_canopies'
  trunks.castShadow = true
  trunks.receiveShadow = true
  canopies.castShadow = true
  canopies.receiveShadow = false

  const mat4 = new THREE.Matrix4()
  const quat = new THREE.Quaternion()
  const scl = new THREE.Vector3()
  const vec = new THREE.Vector3()
  const axisY = new THREE.Vector3(0, 1, 0)
  const colliders = []
  // 2026 I♥CUHKSZ 底座沿 42.25° 切 3 个紧贴小盒，避免穿模且不卡绕行
  for (const lx of [-1.8, 0, 1.8]) {
    const p = layout.localToWorld(A.sign2026.x, A.sign2026.z, A.sign2026.rotY, lx, 0)
    colliders.push({
      min: new THREE.Vector3(p.x - 0.65, 0, p.z - 0.65),
      max: new THREE.Vector3(p.x + 0.65, 2.2, p.z + 0.65)
    })
  }
  plan.trees.forEach((t, i) => {
    const y = H(t.x, t.z)
    const rot = ((i * 37) % 17) * 0.11
    const s = 0.92 + ((i * 13) % 7) * 0.035
    quat.setFromAxisAngle(axisY, rot)
    scl.set(s, s, s)
    vec.set(t.x, y - 0.05, t.z)
    mat4.compose(vec, quat, scl)
    trunks.setMatrixAt(i, mat4)

    quat.setFromAxisAngle(axisY, rot + 0.9)
    scl.set(s * 1.04, s * 0.96, s * 1.04)
    vec.set(t.x, y + 4.35 * s, t.z)
    mat4.compose(vec, quat, scl)
    canopies.setMatrixAt(i, mat4)

    colliders.push({
      min: new THREE.Vector3(t.x - 0.32, 0, t.z - 0.32),
      max: new THREE.Vector3(t.x + 0.32, 3.0, t.z + 0.32)
    })
  })
  trunks.instanceMatrix.needsUpdate = true
  canopies.instanceMatrix.needsUpdate = true
  group.add(trunks)
  group.add(canopies)

  /* ---------- 6. 紫红旗灯杆 + 双面竖旗 ---------- */
  const poleGeos = []
  const bannerGeos = { academic: [], industry: [] }
  const bannerMats = {
    academic: new THREE.MeshStandardMaterial({
      map: bannerTexture('#4b1c50', '#d9b45a', '学术界对话', 'Academic Dialogue'),
      roughness: 0.78,
      metalness: 0,
      side: THREE.FrontSide
    }),
    industry: new THREE.MeshStandardMaterial({
      map: bannerTexture('#5d1620', '#e0a24a', '工业界对话', 'Industry Dialogue'),
      roughness: 0.78,
      metalness: 0,
      side: THREE.FrontSide
    })
  }

  const PANEL_W = 0.82
  const PANEL_H = 1.9
  const PANEL_Y = 5.1

  plan.lamps.forEach((lamp, idx) => {
    const y = H(lamp.x, lamp.z)
    const px = lamp.x
    const pz = lamp.z
    // 灯杆本体
    const pole = new THREE.CylinderGeometry(0.072, 0.105, 6.5, 8)
    pole.translate(px, y + 3.25, pz)
    poleGeos.push(pole)
    const foot = new THREE.CylinderGeometry(0.17, 0.2, 0.42, 8)
    foot.translate(px, y + 0.21, pz)
    poleGeos.push(foot)
    // 顶部横臂 + 灯头 + 旗杆横托
    poleGeos.push(layout.makeTransformedBox(1.15, 0.07, 0.07, px, y + 6.02, pz, rotY))
    const armEnd = layout.localToWorld(px, pz, rotY, 0.52, 0)
    poleGeos.push(layout.makeTransformedBox(0.34, 0.14, 0.2, armEnd.x, y + 5.94, armEnd.z, rotY))
    poleGeos.push(layout.makeTransformedBox(1.35, 0.05, 0.05, px, y + 5.55, pz, rotY))

    colliders.push({
      min: new THREE.Vector3(px - 0.16, 0, pz - 0.16),
      max: new THREE.Vector3(px + 0.16, 4.0, pz + 0.16)
    })

    // 每根杆挂两面旗（正反背靠背 FrontSide 各偏 ±6mm，零 Z-fighting 且双面文字不镜像），学术 / 工业隔杆交替
    const design = idx % 2 === 0 ? 'academic' : 'industry'
    for (const side of [-1, 1]) {
      const w = layout.localToWorld(px, pz, rotY, side * 0.52, 0)
      for (const face of [0, 1]) {
        const yaw = rotY + side * 0.1 + (face ? Math.PI : 0)
        const g = new THREE.PlaneGeometry(PANEL_W, PANEL_H)
        g.translate(0, 0, 0.006)
        g.rotateY(yaw)
        g.translate(w.x, y + PANEL_Y, w.z)
        bannerGeos[design].push(g)
      }
    }
  })

  const poleMesh = layout.mergeMaterialGeos(poleGeos, metalMat, { name: 'avenue_lamp_poles' })
  const bannerAcademic = layout.mergeMaterialGeos(bannerGeos.academic, bannerMats.academic, {
    name: 'avenue_banners_academic',
    castShadow: false,
    receiveShadow: false
  })
  const bannerIndustry = layout.mergeMaterialGeos(bannerGeos.industry, bannerMats.industry, {
    name: 'avenue_banners_industry',
    castShadow: false,
    receiveShadow: false
  })
  if (poleMesh) group.add(poleMesh)
  if (bannerAcademic) group.add(bannerAcademic)
  if (bannerIndustry) group.add(bannerIndustry)

  /* ---------- 7. stepPad：所有可踩表面都登记精确顶面 ---------- */
  const stepPads = []
  /**
   * 把一个局部矩形铺装面切成 4m × 2m 的小块分别登记 stepPad。
   * 平顶块在斜坡上的误差 ≈ 坂坡率 × 半边长：纵向 3.5%×1m≈3.5cm、横向 ~1%×2m≈2cm，
   * 脚既不会浮在石板上方，也不会陷进去。
   */
  const pushGridPads = (lx0, lx1, lz0, lz1, lift, cellX = 4) => {
    const nx = Math.max(1, Math.ceil((lx1 - lx0) / cellX))
    const nz = Math.max(1, Math.ceil((lz1 - lz0) / PAD_SLICE))
    for (let i = 0; i < nx; i++) {
      const a = lx0 + ((lx1 - lx0) * i) / nx
      const b = lx0 + ((lx1 - lx0) * (i + 1)) / nx
      for (let j = 0; j < nz; j++) {
        const za = lz0 + ((lz1 - lz0) * j) / nz
        const zb = lz0 + ((lz1 - lz0) * (j + 1)) / nz
        const mid = layout.localToWorld(cx, cz, rotY, (a + b) / 2, (za + zb) / 2)
        stepPads.push(
          layout.makeStepPad(mid.x, mid.z, (b - a) / 2, (zb - za) / 2, rotY, H(mid.x, mid.z) + lift)
        )
      }
    }
  }

  for (const seg of plan.segments) {
    pushGridPads(X_SE, -LAWN_HALF - CURB_W, seg.z0, seg.z1, LIFT)
    pushGridPads(LAWN_HALF + CURB_W, X_NW, seg.z0, seg.z1, LIFT)
    // 灰石收边也是可踩面：不登记的话，跨草坪边缘会陷进 14cm 的路缘里
    pushGridPads(-LAWN_HALF - CURB_W, -LAWN_HALF, seg.z0, seg.z1, LIFT + 0.08)
    pushGridPads(LAWN_HALF, LAWN_HALF + CURB_W, seg.z0, seg.z1, LIFT + 0.08)
    pushGridPads(-LAWN_HALF, LAWN_HALF, seg.z0, seg.z1, LAWN_LIFT)
  }
  // 主广场
  pushGridPads(plan.plaza.x0, plan.plaza.x1, plan.plaza.z0, plan.plaza.z1, LIFT)
  // 深色横带 / 回纹带 单独登记（顶面比主石板高 1~2cm）
  for (const bz of plan.darkBands) {
    pushGridPads(X_SE, -LAWN_HALF - CURB_W, bz - 0.6, bz + 0.6, LIFT + 0.012)
    pushGridPads(LAWN_HALF + CURB_W, X_NW, bz - 0.6, bz + 0.6, LIFT + 0.012)
  }
  pushGridPads(X_SE, X_NW, LAWN_Z1 + 0.6, LAWN_Z1 + 1.8, LIFT + 0.012)
  pushGridPads(plan.keyBand.x0, plan.keyBand.x1, plan.keyBand.z0, plan.keyBand.z1, LIFT + 0.02)

  scene.add(group)

  return { group, stepPads, colliders, interactables: [], anchors: [] }
}
