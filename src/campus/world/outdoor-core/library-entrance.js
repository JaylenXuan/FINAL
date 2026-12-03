import * as THREE from 'three'

/**
 * 大学图书馆 45° 斜向主入口（对标 docs/reference/R1、R2、R3）
 *
 * 局部坐标（group 原点 = LIBRARY_GATE，绕 Y 旋转 rotY）：
 *   +Z 指向门前广场 / 百万大道（下台阶方向），-Z 指向楼内；
 *   +X 为面朝大门时的右手侧（青砖镂空侧墙），-X 为左手侧（水池、白色壁柱）。
 *   y = 0 为台阶前脚的地面高度 baseY。
 *
 * 台阶（totalRise 2.85m，共 18 级踢面，每级 0.158m，踏面 0.38m，宽 20m）：
 *   顶平台   z ∈ [-1.3, +1.3]                top 2.850
 *   上段     6 级踢面：5 个踏面 top 2.692 → 2.058，第 6 级落到中平台
 *   中平台   深 1.8m、宽 21.6m                top 1.900（外挑，实心石基落到地面下 0.3m）
 *   下段     12 级踢面：11 个踏面 top 1.742 → 0.158，第 12 级落到地面
 * 每个踏面 / 平台各占独立的 Z 区间（严格单调、互不重叠），石基一律落到地面以下 0.3m。
 */

const STEP_W = 20.0
const MID_W = 21.6
const CAP_T = 0.04
const NOSING = 0.025

// 上层弧形悬挑体：8 段折面逼近大曲面
const NF = 8
const ARC_X0 = -15
const ARC_X1 = 15
const BACK_Z = -6.0
const GL_Z = -1.4 // 底层玻璃幕墙平面
const GL_HALF = 7.0
const ROWS = [10.6, 12.75, 14.9]
const ROW_H = 1.45
const WIN_PATTERNS = [
  [['A', 0.35], ['B', 2.6]],
  [['B', 0.45], ['A', 1.55]],
  [['A', 0.95], ['B', 3.0]]
]

const COUPLET_LEFT = '青春正好学文学武学圣贤'
const COUPLET_RIGHT = '書館雖小可家可國可天下'
const KAI_FONT = '"STKaiti","KaiTi","楷体","Kaiti SC","SimSun",serif'

/* ---------------- 小工具 ---------------- */

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function canvasTex(c, repeat = false) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
  }
  t.needsUpdate = true
  return t
}

function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** 自定义四边形收集器：自动按 hint 法线校正绕序，UV 按米制平面投影 */
class QuadBuilder {
  constructor(su = 1, sv = 1) {
    this.su = su
    this.sv = sv
    this.pos = []
    this.uv = []
  }

  projUV(p, hint) {
    if (Math.abs(hint[1]) > 0.7) return [p[0] / this.su, p[2] / this.sv]
    const len = Math.hypot(hint[0], hint[2]) || 1
    const tx = hint[2] / len
    const tz = -hint[0] / len
    return [(p[0] * tx + p[2] * tz) / this.su, p[1] / this.sv]
  }

  quad(a, b, c, d, hint, uvs = null) {
    const ux = b[0] - a[0]
    const uy = b[1] - a[1]
    const uz = b[2] - a[2]
    const vx = c[0] - a[0]
    const vy = c[1] - a[1]
    const vz = c[2] - a[2]
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    let pts = [a, b, c, d]
    let tuv = uvs || pts.map((p) => this.projUV(p, hint))
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) {
      pts = [a, d, c, b]
      tuv = [tuv[0], tuv[3], tuv[2], tuv[1]]
    }
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(pts[i][0], pts[i][1], pts[i][2])
      this.uv.push(tuv[i][0], tuv[i][1])
    }
  }

  geometry() {
    if (!this.pos.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    return g
  }
}

/** 两点之间的圆台（树干 / 枝条） */
function cylBetween(p0, p1, r0, r1, seg = 7) {
  const a = new THREE.Vector3(...p0)
  const b = new THREE.Vector3(...p1)
  const dir = b.clone().sub(a)
  const len = dir.length()
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  g.applyQuaternion(q)
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  return g
}

function blob(x, y, z, sx, sy, sz, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail)
  g.scale(sx, sy, sz)
  g.translate(x, y, z)
  return g
}

/* ---------------- 程序化贴图 ---------------- */

/** 深灰铝板：一块 1.25m × 1.5m 板 + 板缝 */
function metalPanelTexture() {
  const S = 256
  const c = makeCanvas(S, S)
  const g = c.getContext('2d')
  const grd = g.createLinearGradient(0, 0, S, S)
  grd.addColorStop(0, '#6d7278')
  grd.addColorStop(1, '#63686e')
  g.fillStyle = grd
  g.fillRect(0, 0, S, S)
  const rnd = prng(2718)
  for (let i = 0; i < 1400; i++) {
    const v = rnd() > 0.5 ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},0.035)`
    g.fillRect(rnd() * S, rnd() * S, 2, 2)
  }
  g.fillStyle = '#383c41'
  g.fillRect(0, 0, S, 3)
  g.fillRect(0, 0, 3, S)
  g.fillStyle = 'rgba(255,255,255,0.10)'
  g.fillRect(3, 3, S - 3, 1)
  g.fillRect(3, 3, 1, S - 3)
  return canvasTex(c, true)
}

/** 深灰青砖：2.4m × 2.4m 一块（10 砖 × 30 皮） */
function brickTexture() {
  const S = 256
  const c = makeCanvas(S, S)
  const g = c.getContext('2d')
  g.fillStyle = '#3b3f44'
  g.fillRect(0, 0, S, S)
  const rnd = prng(9091)
  const rows = 30
  const cols = 10
  const bh = S / rows
  const bw = S / cols
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw * 0.5
    for (let k = -1; k < cols; k++) {
      const v = 78 + Math.floor(rnd() * 22)
      g.fillStyle = `rgb(${v},${v + 5},${v + 11})`
      g.fillRect(k * bw + off + 1, r * bh + 1, bw - 2, bh - 1.6)
    }
  }
  return canvasTex(c, true)
}

/** 深红金字竖联：左右两联画在同一张贴图上（左半 / 右半） */
function coupletTexture() {
  const W = 256
  const H = 1600
  const c = makeCanvas(W * 2, H)
  const g = c.getContext('2d')
  const texts = [COUPLET_LEFT, COUPLET_RIGHT]
  for (let k = 0; k < 2; k++) {
    const x0 = k * W
    const bg = g.createLinearGradient(x0, 0, x0 + W, 0)
    bg.addColorStop(0, '#5e120e')
    bg.addColorStop(0.5, '#86201a')
    bg.addColorStop(1, '#5e120e')
    g.fillStyle = bg
    g.fillRect(x0, 0, W, H)
    g.strokeStyle = '#d9b25a'
    g.lineWidth = 8
    g.strokeRect(x0 + 14, 14, W - 28, H - 28)
    g.lineWidth = 2
    g.strokeRect(x0 + 28, 28, W - 56, H - 56)
    const chars = [...texts[k]]
    const top = 90
    const step = (H - 2 * top) / chars.length
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `bold ${Math.floor(step * 0.8)}px ${KAI_FONT}`
    chars.forEach((ch, i) => {
      const y = top + step * (i + 0.5)
      g.fillStyle = 'rgba(40,6,4,0.55)'
      g.fillText(ch, x0 + W / 2 + 3, y + 3)
      g.fillStyle = '#f2cf6e'
      g.fillText(ch, x0 + W / 2, y)
    })
  }
  return canvasTex(c)
}

/* ---------------- 主构建 ---------------- */

export function buildLibraryEntrance(scene, { layout, heightAt }) {
  const L = layout.LANDMARKS.LIBRARY_GATE
  const GX = L.x
  const GZ = L.z
  const rotY = L.rotY
  const TOP = L.totalRise
  const RISE = L.stepRise
  const TREAD = L.treadDepth
  const topHalf = L.topLandingDepth / 2
  const upperRisers = L.upperSteps
  const lowerRisers = L.lowerSteps
  const midDepth = L.midLandingDepth

  const zMid0 = topHalf + (upperRisers - 1) * TREAD
  const zMid1 = zMid0 + midDepth
  const zFoot = zMid1 + (lowerRisers - 1) * TREAD
  const midTop = TOP - upperRisers * RISE

  const groundAt = (lx, lz) => {
    if (!heightAt) return 0
    const p = layout.localToWorld(GX, GZ, rotY, lx, lz)
    return heightAt(p.x, p.z)
  }
  const baseY = groundAt(0, zFoot)

  // 整个入口占地内的最低地面 → 所有石基 / 墙体统一落到它下面 0.3m，绝不浮空
  let minRel = 0
  for (let lx = -17; lx <= 17.01; lx += 1.7) {
    for (let lz = -1.4; lz <= zFoot + 0.3; lz += 1.0) {
      minRel = Math.min(minRel, groundAt(lx, lz) - baseY)
    }
  }
  const BOT = minRel - 0.3

  const group = new THREE.Group()
  group.name = 'outdoor_v2_library_entrance'
  group.position.set(GX, baseY, GZ)
  group.rotation.y = rotY

  /* ---------- 材质（全模块 12 个，一材质一 draw call） ---------- */
  const metalTex = metalPanelTexture()
  const mats = {
    stoneLight: new THREE.MeshStandardMaterial({ color: 0xc9c8c2, roughness: 0.9 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x8d8f8c, roughness: 0.93 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xffffff, map: metalTex, roughness: 0.5, metalness: 0.35 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xc8692e, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x7d9cb0,
      roughness: 0.06,
      metalness: 0.55,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.55, metalness: 0.3 }),
    couplet: new THREE.MeshStandardMaterial({ map: coupletTexture(), roughness: 0.6 }),
    brick: new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTexture(), roughness: 0.95 }),
    pot: new THREE.MeshStandardMaterial({ color: 0x7e2a1d, roughness: 0.55 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x35552c, roughness: 0.92, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ color: 0x3e2a20, roughness: 0.82 }),
    emissive: new THREE.MeshBasicMaterial({ color: 0xfff0cf })
  }

  const G = {
    stoneLight: [],
    stoneDark: [],
    metal: [],
    orange: [],
    glass: [],
    trim: [],
    couplet: [],
    brick: [],
    pot: [],
    foliage: [],
    wood: [],
    emissive: []
  }
  const Q = {
    metal: new QuadBuilder(1.25, 1.5),
    orange: new QuadBuilder(1, 1),
    glass: new QuadBuilder(1, 1),
    trim: new QuadBuilder(1, 1),
    brick: new QuadBuilder(2.4, 2.4)
  }
  const box = (key, w, h, d, x, y, z, ry = 0) => G[key].push(layout.makeTransformedBox(w, h, d, x, y, z, ry))

  /* ---------- 1. 台阶与平台（严格单调、互不重叠） ---------- */
  const treads = []
  treads.push({ z0: -topHalf, z1: topHalf, top: TOP, w: STEP_W, kind: 'top' })
  for (let k = 1; k < upperRisers; k++) {
    const z0 = topHalf + (k - 1) * TREAD
    treads.push({ z0, z1: z0 + TREAD, top: TOP - k * RISE, w: STEP_W, kind: 'upper' })
  }
  treads.push({ z0: zMid0, z1: zMid1, top: midTop, w: MID_W, kind: 'mid' })
  for (let k = 1; k < lowerRisers; k++) {
    const z0 = zMid1 + (k - 1) * TREAD
    treads.push({ z0, z1: z0 + TREAD, top: midTop - k * RISE, w: STEP_W, kind: 'lower' })
  }

  const stepPads = []
  for (const t of treads) {
    const depth = t.z1 - t.z0
    const zc = (t.z0 + t.z1) / 2
    const bodyTop = t.top - CAP_T
    // 深色实体石基（落到地面下 0.3m）
    box('stoneDark', t.w, bodyTop - BOT, depth, 0, (bodyTop + BOT) / 2, zc)
    // 浅色水平踏面石（带 2.5cm 前缘挑口，只悬在下一级上方，不与实体相交）
    const nose = t.kind === 'top' ? 0 : NOSING
    box('stoneLight', t.w, CAP_T, depth + nose, 0, t.top - CAP_T / 2, zc + nose / 2)
    // 世界 stepPad：与几何同中心、同旋转
    const wp = layout.localToWorld(GX, GZ, rotY, 0, zc)
    stepPads.push(layout.makeStepPad(wp.x, wp.z, t.w / 2, depth / 2 + 0.004, rotY, baseY + t.top))
    // 踢面嵌入式小地灯（R2）
    if (t.kind === 'upper' || t.kind === 'lower') {
      for (const lx of [-6.6, -2.2, 2.2, 6.6]) {
        box('emissive', 0.2, 0.035, 0.012, lx, t.top - CAP_T - 0.06, t.z1 + 0.006)
      }
    }
  }
  // 中平台两侧外挑的端面石条（深色压边，强调外挑轮廓）
  for (const sx of [-1, 1]) {
    box('stoneLight', 0.06, CAP_T, midDepth, sx * (MID_W / 2 + 0.03), midTop - CAP_T / 2, (zMid0 + zMid1) / 2)
  }

  /* ---------- 2. 弧形多段折面金属铝板悬挑上层 ---------- */
  const xs = []
  for (let i = 0; i <= NF; i++) xs.push(ARC_X0 + ((ARC_X1 - ARC_X0) * i) / NF)
  const zf = (x) => 0.5 + 0.0105 * x * x
  const ybQ = (x) => 8.55 + 0.04 * x + 0.0035 * x * x
  const ytQ = (x) => {
    const t = (x - ARC_X0) / (ARC_X1 - ARC_X0)
    return 19.4 - 2.6 * t * t * (3 - 2 * t)
  }
  const facetAt = (x) => Math.min(NF - 1, Math.max(0, Math.floor(((x - ARC_X0) / (ARC_X1 - ARC_X0)) * NF)))
  const ybLin = (x) => {
    const i = facetAt(x)
    const t = (x - xs[i]) / (xs[i + 1] - xs[i])
    return ybQ(xs[i]) + (ybQ(xs[i + 1]) - ybQ(xs[i])) * t
  }
  const breaks = (x0, x1) => {
    const out = [x0]
    for (const x of xs) if (x > x0 + 1e-3 && x < x1 - 1e-3) out.push(x)
    out.push(x1)
    return out
  }

  let sCum = 0
  for (let i = 0; i < NF; i++) {
    const ax = xs[i]
    const bx = xs[i + 1]
    const az = zf(ax)
    const bz = zf(bx)
    const len = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / len
    const dz = (bz - az) / len
    const nx = -dz
    const nz = dx
    const N = [nx, 0, nz]
    const DIR = [dx, 0, dz]
    const rf = Math.atan2(-dz, dx)
    const F = (u, y, w) => [ax + dx * u + nx * w, y, az + dz * u + nz * w]
    const fbox = (key, w, h, d, u, y, wOff) => {
      const p = F(u, y, wOff)
      box(key, w, h, d, p[0], y, p[2], rf)
    }
    const yA = ybQ(ax)
    const yB = ybQ(bx)
    const tA = ytQ(ax)
    const tB = ytQ(bx)
    const s0 = sCum
    const fuv = (u, y) => [(s0 + u) / 1.25, y / 1.5]
    const front = (u0, u1, y0a, y0b, y1a, y1b) => {
      if (u1 - u0 < 1e-3) return
      Q.metal.quad(F(u0, y0a, 0), F(u1, y0b, 0), F(u1, y1b, 0), F(u0, y1a, 0), N, [
        fuv(u0, y0a),
        fuv(u1, y0b),
        fuv(u1, y1b),
        fuv(u0, y1a)
      ])
    }

    // 窗下墙（底边沿弧线倾斜）
    front(0, len, yA, yB, ROWS[0], ROWS[0])
    for (let r = 0; r < ROWS.length; r++) {
      const y0 = ROWS[r]
      const y1 = y0 + ROW_H
      const ops = WIN_PATTERNS[(r + i) % WIN_PATTERNS.length].map(([type, u0]) => ({
        type,
        u0,
        u1: u0 + (type === 'A' ? 1.5 : 0.5)
      }))
      let cur = 0
      for (const op of ops) {
        front(cur, op.u0, y0, y0, y1, y1)
        cur = op.u1
        const { u0, u1 } = op
        if (op.type === 'A') {
          // 深窗洞：左侧橙色斜内壁 + 右侧玻璃
          const D = 0.6
          const ug = u1 - 0.55
          Q.orange.quad(F(u0, y0, 0), F(ug, y0, -D), F(ug, y1, -D), F(u0, y1, 0), [nx + dx, 0, nz + dz])
          Q.metal.quad(F(u1, y0, 0), F(u1, y0, -D), F(u1, y1, -D), F(u1, y1, 0), [-dx, 0, -dz])
          Q.metal.quad(F(u0, y0, 0), F(u1, y0, 0), F(u1, y0, -D), F(ug, y0, -D), [0, 1, 0])
          Q.metal.quad(F(u0, y1, 0), F(u1, y1, 0), F(u1, y1, -D), F(ug, y1, -D), [0, -1, 0])
          Q.glass.quad(F(ug, y0, -D + 0.02), F(u1, y0, -D + 0.02), F(u1, y1, -D + 0.02), F(ug, y1, -D + 0.02), N)
          Q.trim.quad(
            F(ug - 0.05, y0 - 0.05, -D - 0.03),
            F(u1 + 0.05, y0 - 0.05, -D - 0.03),
            F(u1 + 0.05, y1 + 0.05, -D - 0.03),
            F(ug - 0.05, y1 + 0.05, -D - 0.03),
            N
          )
          fbox('trim', 0.55, 0.045, 0.04, ug + 0.275, y0 + ROW_H * 0.62, -D + 0.04)
          fbox('trim', 0.04, ROW_H, 0.04, ug + 0.02, y0 + ROW_H / 2, -D + 0.04)
        } else {
          // 窄条竖窗
          const D = 0.35
          Q.metal.quad(F(u0, y0, -D), F(u0, y0, 0), F(u0, y1, 0), F(u0, y1, -D), DIR)
          Q.metal.quad(F(u1, y0, 0), F(u1, y0, -D), F(u1, y1, -D), F(u1, y1, 0), [-dx, 0, -dz])
          Q.metal.quad(F(u0, y0, 0), F(u1, y0, 0), F(u1, y0, -D), F(u0, y0, -D), [0, 1, 0])
          Q.metal.quad(F(u0, y1, 0), F(u1, y1, 0), F(u1, y1, -D), F(u0, y1, -D), [0, -1, 0])
          Q.glass.quad(F(u0, y0, -D + 0.02), F(u1, y0, -D + 0.02), F(u1, y1, -D + 0.02), F(u0, y1, -D + 0.02), N)
          Q.trim.quad(
            F(u0 - 0.05, y0 - 0.05, -D - 0.03),
            F(u1 + 0.05, y0 - 0.05, -D - 0.03),
            F(u1 + 0.05, y1 + 0.05, -D - 0.03),
            F(u0 - 0.05, y1 + 0.05, -D - 0.03),
            N
          )
          fbox('trim', 0.5, 0.045, 0.04, (u0 + u1) / 2, y0 + ROW_H * 0.7, -D + 0.04)
        }
      }
      front(cur, len, y0, y0, y1, y1)
      if (r < ROWS.length - 1) front(0, len, y1, y1, ROWS[r + 1], ROWS[r + 1])
      else front(0, len, y1, y1, tA, tB)
    }

    // 底面（悬挑吊顶）、顶面与两端封板
    Q.metal.quad(F(0, yA, 0), F(len, yB, 0), [bx, yB, BACK_Z], [ax, yA, BACK_Z], [0, -1, 0])
    Q.metal.quad(F(0, tA, 0), F(len, tB, 0), [bx, tB, BACK_Z], [ax, tA, BACK_Z], [0, 1, 0])
    if (i === 0) Q.metal.quad([ax, yA, az], [ax, tA, az], [ax, tA, BACK_Z], [ax, yA, BACK_Z], [-1, 0, 0])
    if (i === NF - 1) Q.metal.quad([bx, yB, bz], [bx, tB, bz], [bx, tB, BACK_Z], [bx, yB, BACK_Z], [1, 0, 0])
    // 顶部压顶细线（沿 tA -> tB 真实斜率贴合弧面顶沿，不再用水平 box 导致悬空阶梯）
    const ct = 0.08
    const cd = 0.05
    Q.trim.quad(F(0, tA, cd), F(len, tB, cd), F(len, tB + ct, cd), F(0, tA + ct, cd), N)
    Q.trim.quad(F(0, tA + ct, cd), F(len, tB + ct, cd), F(len, tB + ct, -cd), F(0, tA + ct, -cd), [0, 1, 0])

    sCum += len
  }

  // 吊顶筒灯（贴悬挑底面）
  for (let x = -12; x <= 12.01; x += 2.4) {
    for (const z of [-0.6, 0.9]) {
      if (z > zf(x) - 0.45) continue
      box('emissive', 0.22, 0.03, 0.22, x, ybLin(x) - 0.016, z)
    }
  }

  /* ---------- 3. 底层玻璃幕墙、大门、竖联、门厅 ---------- */
  const GL_TOP = TOP + 5.3
  // 幕墙上方到悬挑吊顶之间的铝板门楣
  const hb = breaks(-GL_HALF - 0.2, GL_HALF + 0.2)
  for (let k = 0; k < hb.length - 1; k++) {
    const x0 = hb[k]
    const x1 = hb[k + 1]
    Q.metal.quad([x0, GL_TOP, GL_Z], [x1, GL_TOP, GL_Z], [x1, ybLin(x1), GL_Z], [x0, ybLin(x0), GL_Z], [0, 0, 1])
  }
  // 幕墙左右两侧青砖实墙（R2 左侧灰砖墙）
  for (const [x0, x1] of [
    [-11.45, -GL_HALF],
    [GL_HALF, 10.4]
  ]) {
    const b = breaks(x0, x1)
    for (let k = 0; k < b.length - 1; k++) {
      Q.brick.quad([b[k], BOT, GL_Z], [b[k + 1], BOT, GL_Z], [b[k + 1], ybLin(b[k + 1]), GL_Z], [b[k], ybLin(b[k]), GL_Z], [0, 0, 1])
    }
  }

  // 玻璃幕墙主体
  box('glass', GL_HALF * 2, 5.3, 0.03, 0, TOP + 2.65, GL_Z)
  // 细黑竖梃与横档
  for (let k = 0; k <= 10; k++) {
    const x = -GL_HALF + 1.4 * k
    const edge = k === 0 || k === 10
    if (Math.abs(x) < 1.6) {
      box('trim', 0.07, 5.3 - 2.95, 0.12, x, TOP + 2.95 + (5.3 - 2.95) / 2, GL_Z + 0.05)
    } else {
      box('trim', edge ? 0.16 : 0.07, 5.3, 0.12, x, TOP + 2.65, GL_Z + 0.05)
    }
  }
  for (const y of [0.04, 2.95, 5.26]) box('trim', GL_HALF * 2, 0.08, 0.12, 0, TOP + y, GL_Z + 0.05)

  // 中央双开玻璃门
  for (const sx of [-1, 1]) {
    box('trim', 0.1, 2.9, 0.16, sx * 1.5, TOP + 1.45, GL_Z + 0.08)
    box('glass', 1.4, 2.78, 0.03, sx * 0.72, TOP + 1.41, GL_Z + 0.1)
    box('trim', 0.05, 2.78, 0.05, sx * 0.04, TOP + 1.41, GL_Z + 0.11)
    box('trim', 0.05, 2.78, 0.05, sx * 1.42, TOP + 1.41, GL_Z + 0.11)
    box('trim', 1.4, 0.06, 0.05, sx * 0.72, TOP + 0.05, GL_Z + 0.11)
    box('trim', 0.03, 0.9, 0.04, sx * 0.16, TOP + 1.15, GL_Z + 0.15)
  }
  box('trim', 3.1, 0.14, 0.18, 0, TOP + 2.9, GL_Z + 0.08)
  box('trim', 3.2, 0.012, 1.6, 0, TOP + 0.006, GL_Z + 0.9) // 门前深色地垫

  // 紧贴大门两侧的深红金字竖联（左「青春正好…」右「書館雖小…」）
  for (const sx of [-1, 1]) {
    box('trim', 0.52, 2.72, 0.06, sx * 1.88, TOP + 1.42, GL_Z + 0.12)
    const pg = new THREE.PlaneGeometry(0.44, 2.6)
    const uv = pg.attributes.uv
    const off = sx < 0 ? 0 : 0.5
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + off)
    pg.translate(sx * 1.88, TOP + 1.42, GL_Z + 0.152)
    G.couplet.push(pg)
  }

  // 门厅内景（透过玻璃可见的地面 / 吊顶 / 灯带 / 书架）
  const LOBBY_D = 4.0
  const lobbyZ = GL_Z - 0.05 - LOBBY_D / 2
  box('stoneLight', GL_HALF * 2, 0.06, LOBBY_D, 0, TOP - 0.03, lobbyZ)
  box('metal', GL_HALF * 2, 0.1, LOBBY_D, 0, TOP + 5.0, lobbyZ)
  box('trim', GL_HALF * 2, 5.0, 0.1, 0, TOP + 2.5, lobbyZ - LOBBY_D / 2 - 0.05)
  for (const sx of [-1, 1]) box('stoneLight', 0.1, 5.0, LOBBY_D, sx * (GL_HALF + 0.05), TOP + 2.5, lobbyZ)
  for (const x of [-5.6, -2.8, 0, 2.8, 5.6]) {
    for (const z of [GL_Z - 1.0, GL_Z - 2.6]) box('emissive', 1.2, 0.02, 0.06, x, TOP + 4.94, z)
  }
  for (const sx of [-1, 1]) {
    for (const x of [3.2, 4.6, 6.0]) {
      box('wood', 1.25, 2.2, 0.4, sx * x, TOP + 1.1, lobbyZ - LOBBY_D / 2 + 0.25)
      for (const y of [0.55, 1.1, 1.65]) box('stoneLight', 1.2, 0.03, 0.36, sx * x, TOP + y, lobbyZ - LOBBY_D / 2 + 0.28)
    }
  }
  box('wood', 2.4, 1.05, 0.7, 0, TOP + 0.525, lobbyZ - 0.6) // 服务台

  /* ---------- 4. 右侧深灰青砖镂空侧墙 + 左侧白色壁柱 ---------- */
  {
    const P0 = [10.4, GL_Z]
    const P1 = [16.6, 7.4]
    const wl = Math.hypot(P1[0] - P0[0], P1[1] - P0[1])
    const ex = (P1[0] - P0[0]) / wl
    const ez = (P1[1] - P0[1]) / wl
    const mx = ez
    const mz = -ex
    const T = 0.45
    const top0 = ybLin(P0[0]) - 0.03
    const top1 = 3.4
    const topAt = (a) => top0 + ((top1 - top0) * a) / wl
    const Pt = (a, y, off) => [P0[0] + ex * a + mx * off, y, P0[1] + ez * a + mz * off]
    const IN = [-mx, 0, -mz]
    const OUT = [mx, 0, mz]
    Q.brick.quad(Pt(0, BOT, 0), Pt(wl, BOT, 0), Pt(wl, top1, 0), Pt(0, top0, 0), IN)
    Q.brick.quad(Pt(0, BOT, T), Pt(wl, BOT, T), Pt(wl, top1, T), Pt(0, top0, T), OUT)
    Q.brick.quad(Pt(0, top0, 0), Pt(wl, top1, 0), Pt(wl, top1, T), Pt(0, top0, T), [0, 1, 0])
    Q.brick.quad(Pt(wl, BOT, 0), Pt(wl, BOT, T), Pt(wl, top1, T), Pt(wl, top1, 0), [ex, 0, ez])
    // 压顶
    {
      const a = wl / 2
      const p = Pt(a, 0, T / 2)
      const slope = Math.atan2(top1 - top0, wl)
      const g = new THREE.BoxGeometry(Math.hypot(wl, top1 - top0) + 0.04, 0.06, T + 0.06)
      g.rotateZ(slope)
      g.rotateY(Math.atan2(-ez, ex))
      g.translate(p[0], topAt(a) + 0.03, p[2])
      G.stoneDark.push(g)
    }
    // 镂空砌块：错缝留空的砖位（两面各一层深色洞口）
    const rnd = prng(4411)
    let row = 0
    for (let y = 1.3; y < top0 - 0.9; y += 0.16, row++) {
      for (let a = 0.9 + (row % 2) * 0.24; a < wl - 0.9; a += 0.48) {
        if (y + 0.075 > topAt(a) - 0.8) continue
        if ((a < 1.7 || y < 1.7) && rnd() < 0.45) continue
        for (const [off, hint] of [
          [-0.006, IN],
          [T + 0.006, OUT]
        ]) {
          Q.trim.quad(Pt(a - 0.12, y, off), Pt(a + 0.12, y, off), Pt(a + 0.12, y + 0.075, off), Pt(a - 0.12, y + 0.075, off), hint)
        }
      }
    }
  }
  {
    const px = -12.2
    const ph = ybLin(px) - BOT
    box('stoneLight', 1.5, ph, 1.5, px, BOT + ph / 2, 0.2)
  }

  /* ---------- 5. 顶平台左右两盆造型松（深红盆 + 分层针叶冠） ---------- */
  const addPine = (px, pz, mir) => {
    const y0 = TOP
    G.pot.push(new THREE.CylinderGeometry(0.56, 0.42, 0.62, 18).translate(px, y0 + 0.31, pz))
    G.pot.push(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 18).translate(px, y0 + 0.6, pz))
    const P = (x, y, z) => [px + x * mir, y0 + y, pz + z]
    G.wood.push(cylBetween(P(0, 0.55, 0), P(0.18, 1.35, 0.05), 0.15, 0.12))
    G.wood.push(cylBetween(P(0.18, 1.35, 0.05), P(-0.12, 2.25, -0.02), 0.12, 0.09))
    G.wood.push(cylBetween(P(-0.12, 2.25, -0.02), P(0.05, 3.05, 0.0), 0.09, 0.05))
    G.wood.push(cylBetween(P(0.18, 1.35, 0.05), P(1.05, 1.75, 0.15), 0.07, 0.04))
    G.wood.push(cylBetween(P(-0.05, 1.95, 0.0), P(-1.0, 2.25, -0.2), 0.06, 0.035))
    G.wood.push(cylBetween(P(-0.1, 2.4, 0.0), P(0.85, 2.7, 0.35), 0.05, 0.03))
    G.wood.push(cylBetween(P(0.15, 1.6, 0.0), P(0.2, 1.75, 0.95), 0.05, 0.03))
    const pads = [
      [0.05, 3.15, 0.0, 0.85, 0.32, 0.75],
      [0.95, 2.72, 0.32, 0.8, 0.26, 0.62],
      [-1.0, 2.3, -0.2, 0.9, 0.28, 0.7],
      [1.15, 1.8, 0.12, 0.85, 0.26, 0.66],
      [0.2, 1.8, 1.0, 0.62, 0.22, 0.5],
      [-0.55, 1.55, -0.75, 0.55, 0.2, 0.5],
      [-0.25, 2.6, 0.55, 0.55, 0.2, 0.45]
    ]
    for (const [x, y, z, sx, sy, sz] of pads) {
      G.foliage.push(blob(px + x * mir, y0 + y, pz + z, sx, sy, sz))
      G.foliage.push(blob(px + (x + 0.35 * sx) * mir, y0 + y + 0.06, pz + z - 0.2 * sz, sx * 0.6, sy * 0.85, sz * 0.6, 0))
      G.foliage.push(blob(px + (x - 0.4 * sx) * mir, y0 + y + 0.03, pz + z + 0.22 * sz, sx * 0.55, sy * 0.8, sz * 0.55, 0))
    }
  }
  addPine(-5.6, -0.25, -1)
  addPine(5.6, -0.25, 1)

  /* ---------- 6. 台阶前广场：低矮方形花箱 + 矮灯柱 ---------- */
  const rel = (lx, lz) => groundAt(lx, lz) - baseY
  const planters = [
    [-9.4, 10.5],
    [-11.3, 10.5],
    [-13.2, 10.5],
    [9.4, 10.5],
    [11.3, 10.5],
    [13.2, 10.5],
    [-7.6, 14.2],
    [7.6, 14.2]
  ]
  for (const [lx, lz] of planters) {
    const gy = rel(lx, lz)
    box('wood', 0.86, 0.68, 0.86, lx, gy - 0.06 + 0.34, lz)
    box('wood', 0.94, 0.05, 0.94, lx, gy + 0.62 + 0.025, lz)
    G.foliage.push(blob(lx, gy + 1.02, lz, 0.6, 0.5, 0.6))
    G.foliage.push(blob(lx + 0.2, gy + 1.22, lz - 0.1, 0.38, 0.32, 0.38, 0))
  }
  const bollards = [
    [-8.4, 12.2],
    [8.4, 12.2],
    [-12.3, 12.4],
    [12.3, 12.4]
  ]
  for (const [lx, lz] of bollards) {
    const gy = rel(lx, lz)
    box('metal', 0.16, 1.05, 0.12, lx, gy - 0.1 + 0.525, lz)
    box('emissive', 0.06, 0.6, 0.012, lx, gy + 0.55, lz + 0.066)
    box('emissive', 0.06, 0.6, 0.012, lx, gy + 0.55, lz - 0.066)
  }

  /* ---------- 合批：每材质 1 个 Mesh（≤ 12 draw calls） ---------- */
  for (const key of Object.keys(Q)) {
    const g = Q[key].geometry()
    if (g) G[key].push(g)
  }
  const noShadow = new Set(['glass', 'emissive', 'couplet'])
  for (const key of Object.keys(G)) {
    const mesh = layout.mergeMaterialGeos(G[key], mats[key], {
      name: `lib_entrance_${key}`,
      castShadow: !noShadow.has(key),
      receiveShadow: key !== 'emissive'
    })
    if (mesh) {
      if (key === 'glass') mesh.renderOrder = 2
      group.add(mesh)
    }
    for (const g of G[key]) g.dispose()
  }

  scene.add(group)

  /* ---------- 幕墙背后的薄 collider（分成小段 AABB 贴合斜向幕墙，不挡台阶） ---------- */
  const colliders = []
  const SEG = 0.6
  const CZ = GL_Z - 0.4
  for (let x0 = -10.4; x0 < 10.4 - 1e-6; x0 += SEG) {
    const x1 = Math.min(x0 + SEG, 10.4)
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const [lx, lz] of [
      [x0, CZ - 0.1],
      [x1, CZ - 0.1],
      [x0, CZ + 0.1],
      [x1, CZ + 0.1]
    ]) {
      const p = layout.localToWorld(GX, GZ, rotY, lx, lz)
      minX = Math.min(minX, p.x)
      maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z)
      maxZ = Math.max(maxZ, p.z)
    }
    colliders.push({
      min: new THREE.Vector3(minX, baseY + BOT, minZ),
      max: new THREE.Vector3(maxX, baseY + TOP + 5.3, maxZ)
    })
  }

  return { group, stepPads, colliders, interactables: [], anchors: [] }
}
