import * as THREE from 'three'

/**
 * 国旗走廊 v2（L 形双段，对标 docs/reference/R7、R8、R8b）
 *
 * 每段局部坐标：+Z 沿走廊走向（seg1: NW→SE；seg2: 东南端折向 NE），
 * +X 为面向镜面水池的一侧（seg1 东北侧 / seg2 西北侧），-X 为外侧竖向格栅挑檐。
 * seg1 在东南端多延伸半个走廊宽度包住转角方块，seg2 从转角外缘起步，两段屋面不重叠。
 *
 * 全部几何直接以世界坐标合批（group 位于原点），同材质只出 1 个 Mesh，全模块 10 个 draw call。
 */

const COL = 0.55
const MAIN_D = 0.65
const ROOF_T = 0.22
const EAVE = 1.6
const SLAT_PITCH = 0.32
const FLAG_W = 2.05
const FLAG_H = 1.37

const CJK_FONT = '"Microsoft YaHei","PingFang SC","Noto Sans SC","SimHei",sans-serif'
const KAI_FONT = '"STKaiti","KaiTi","楷体","Kaiti SC","SimSun",serif'
const WELCOME = 'Welcome to The Chinese University of Hong Kong, Shenzhen'

/* ---------------- 小工具 ---------------- */

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function canvasTex(c, { repeatX = 1 } = {}) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeatX !== 1) {
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(repeatX, 1)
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

function star(g, cx, cy, R, r, n = 5, rot = -Math.PI / 2) {
  g.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n
    const rad = i % 2 ? r : R
    const x = cx + Math.cos(a) * rad
    const y = cy + Math.sin(a) * rad
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.closePath()
  g.fill()
}

/* ---------------- 国旗图集（4 × 3 格，每格 3:2） ---------------- */

const CW = 384
const CH = 256
const FLAG_ORDER = ['cn', 'ca', 'my', 'in', 'gb', 'us', 'au', 'de', 'dk', 'kr']

function drawUnion(g, w, h) {
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  g.fillStyle = '#012169'
  g.fillRect(0, 0, w, h)
  const u = h / 30
  g.lineCap = 'butt'
  g.strokeStyle = '#ffffff'
  g.lineWidth = 6 * u
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(w, h)
  g.moveTo(w, 0)
  g.lineTo(0, h)
  g.stroke()
  // 红色斜十字（逆向错位：旗杆侧白在上、红在下）
  g.strokeStyle = '#C8102E'
  g.lineWidth = 2 * u
  const cx = w / 2
  const cy = h / 2
  const off = u * 1.2
  g.beginPath()
  g.moveTo(0, 0 + off)
  g.lineTo(cx, cy + off)
  g.moveTo(0, h + off)
  g.lineTo(cx, cy + off)
  g.moveTo(w, 0 - off)
  g.lineTo(cx, cy - off)
  g.moveTo(w, h - off)
  g.lineTo(cx, cy - off)
  g.stroke()
  g.fillStyle = '#ffffff'
  g.fillRect(cx - 5 * u, 0, 10 * u, h)
  g.fillRect(0, cy - 5 * u, w, 10 * u)
  g.fillStyle = '#C8102E'
  g.fillRect(cx - 3 * u, 0, 6 * u, h)
  g.fillRect(0, cy - 3 * u, w, 6 * u)
  g.restore()
}

const MAPLE_HALF = [
  [0, -1.0],
  [0.13, -0.76],
  [0.3, -0.85],
  [0.24, -0.38],
  [0.45, -0.58],
  [0.5, -0.46],
  [0.72, -0.52],
  [0.64, -0.3],
  [0.75, -0.24],
  [0.42, 0.08],
  [0.48, 0.24],
  [0.05, 0.18],
  [0.05, 0.55]
]

const FLAG_DRAW = {
  cn(g, w, h) {
    g.fillStyle = '#EE1C25'
    g.fillRect(0, 0, w, h)
    const u = w / 30
    g.fillStyle = '#FFDE00'
    star(g, 5 * u, 5 * u, 3 * u, 3 * u * 0.382)
    for (const [x, y] of [
      [10, 2],
      [12, 4],
      [12, 7],
      [10, 9]
    ]) {
      star(g, x * u, y * u, u, u * 0.382, 5, Math.atan2(5 - y, 5 - x))
    }
  },
  ca(g, w, h) {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#D80621'
    g.fillRect(0, 0, w / 4, h)
    g.fillRect((w * 3) / 4, 0, w / 4, h)
    const s = h * 0.4
    const cx = w / 2
    const cy = h * 0.5
    const pts = [...MAPLE_HALF, ...MAPLE_HALF.slice().reverse().map(([x, y]) => [-x, y])]
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s)))
    g.closePath()
    g.fill()
  },
  my(g, w, h) {
    const sh = h / 14
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#CC0001'
      g.fillRect(0, i * sh, w, sh + 0.5)
    }
    const cw = w / 2
    const ch = sh * 8
    g.fillStyle = '#010066'
    g.fillRect(0, 0, cw, ch)
    g.fillStyle = '#FFCC00'
    g.beginPath()
    g.arc(cw * 0.32, ch * 0.5, ch * 0.38, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#010066'
    g.beginPath()
    g.arc(cw * 0.32 + ch * 0.1, ch * 0.5, ch * 0.32, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#FFCC00'
    star(g, cw * 0.68, ch * 0.5, ch * 0.3, ch * 0.13, 14)
  },
  in(g, w, h) {
    g.fillStyle = '#FF9933'
    g.fillRect(0, 0, w, h / 3)
    g.fillStyle = '#ffffff'
    g.fillRect(0, h / 3, w, h / 3)
    g.fillStyle = '#138808'
    g.fillRect(0, (h * 2) / 3, w, h / 3 + 1)
    const r = (h / 3) * 0.44
    g.strokeStyle = '#000080'
    g.lineWidth = Math.max(2, r * 0.12)
    g.beginPath()
    g.arc(w / 2, h / 2, r, 0, Math.PI * 2)
    g.stroke()
    g.lineWidth = Math.max(1, r * 0.05)
    g.beginPath()
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24
      g.moveTo(w / 2, h / 2)
      g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r)
    }
    g.stroke()
    g.fillStyle = '#000080'
    g.beginPath()
    g.arc(w / 2, h / 2, r * 0.2, 0, Math.PI * 2)
    g.fill()
  },
  gb(g, w, h) {
    drawUnion(g, w, h)
  },
  us(g, w, h) {
    const sh = h / 13
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#B22234'
      g.fillRect(0, i * sh, w, sh + 0.5)
    }
    const cw = w * 0.4
    const ch = sh * 7
    g.fillStyle = '#3C3B6E'
    g.fillRect(0, 0, cw, ch)
    g.fillStyle = '#ffffff'
    for (let r = 0; r < 9; r++) {
      const six = r % 2 === 0
      const n = six ? 6 : 5
      for (let k = 0; k < n; k++) {
        const x = six ? (cw * (2 * k + 1)) / 12 : (cw * (2 * k + 2)) / 12
        star(g, x, (ch * (r + 1)) / 10, ch * 0.055, ch * 0.022)
      }
    }
  },
  au(g, w, h) {
    g.fillStyle = '#012169'
    g.fillRect(0, 0, w, h)
    drawUnion(g, w / 2, h / 2)
    g.fillStyle = '#ffffff'
    star(g, w / 4, (h * 3) / 4, h * 0.15, h * 0.066, 7)
    for (const [fx, fy, R] of [
      [0.75, 0.17, 0.065],
      [0.75, 0.82, 0.065],
      [0.62, 0.46, 0.06],
      [0.87, 0.38, 0.06]
    ]) {
      star(g, w * fx, h * fy, h * R, h * R * 0.44, 7)
    }
    star(g, w * 0.81, h * 0.56, h * 0.035, h * 0.015, 5)
  },
  de(g, w, h) {
    g.fillStyle = '#000000'
    g.fillRect(0, 0, w, h / 3)
    g.fillStyle = '#DD0000'
    g.fillRect(0, h / 3, w, h / 3)
    g.fillStyle = '#FFCE00'
    g.fillRect(0, (h * 2) / 3, w, h / 3 + 1)
  },
  dk(g, w, h) {
    g.fillStyle = '#C8102E'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffffff'
    g.fillRect((w * 12) / 37, 0, (w * 4) / 37, h)
    g.fillRect(0, (h * 12) / 28, w, (h * 4) / 28)
  },
  kr(g, w, h) {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, w, h)
    const R = h / 4
    const ang = Math.atan2(2, 3)
    g.save()
    g.translate(w / 2, h / 2)
    g.rotate(ang)
    g.fillStyle = '#CD2E3A'
    g.beginPath()
    g.arc(0, 0, R, Math.PI, 0)
    g.fill()
    g.fillStyle = '#0047A0'
    g.beginPath()
    g.arc(0, 0, R, 0, Math.PI)
    g.fill()
    g.fillStyle = '#CD2E3A'
    g.beginPath()
    g.arc(-R / 2, 0, R / 2, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#0047A0'
    g.beginPath()
    g.arc(R / 2, 0, R / 2, 0, Math.PI * 2)
    g.fill()
    g.restore()
    // 四卦：乾(左上) 坤(右下) 坎(右上) 离(左下)
    const bars = {
      geon: [0, 0, 0],
      gon: [1, 1, 1],
      gam: [1, 0, 1],
      ri: [0, 1, 0]
    }
    const D = h * 0.37
    const BL = h * 0.25
    const t = h / 24
    const place = [
      ['geon', -1, -1],
      ['gon', 1, 1],
      ['gam', 1, -1],
      ['ri', -1, 1]
    ]
    g.fillStyle = '#000000'
    for (const [k, sx, sy] of place) {
      const dir = Math.atan2(sy * 2, sx * 3)
      g.save()
      g.translate(w / 2 + Math.cos(dir) * D, h / 2 + Math.sin(dir) * D)
      g.rotate(dir + Math.PI / 2)
      bars[k].forEach((broken, i) => {
        const y = (i - 1) * t * 1.5 - t / 2
        if (broken) {
          g.fillRect(-BL / 2, y, BL / 2 - t / 4, t)
          g.fillRect(t / 4, y, BL / 2 - t / 4, t)
        } else {
          g.fillRect(-BL / 2, y, BL, t)
        }
      })
      g.restore()
    }
  }
}

function flagAtlasTexture() {
  const c = makeCanvas(CW * 4, CH * 3)
  const g = c.getContext('2d')
  g.fillStyle = '#888888'
  g.fillRect(0, 0, c.width, c.height)
  FLAG_ORDER.forEach((id, i) => {
    const col = i % 4
    const row = Math.floor(i / 4)
    g.save()
    g.translate(col * CW, row * CH)
    g.beginPath()
    g.rect(0, 0, CW, CH)
    g.clip()
    FLAG_DRAW[id](g, CW, CH)
    // 布纹明暗
    const sh = g.createLinearGradient(0, 0, CW, 0)
    for (let k = 0; k <= 6; k++) sh.addColorStop(k / 6, k % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)')
    g.fillStyle = sh
    g.fillRect(0, 0, CW, CH)
    g.restore()
  })
  return canvasTex(c)
}

/* ---------------- 柱面竖幅（黄 / 紫 / 绿 3 张复用） ---------------- */

function emblem(g, x, y, r, ring, fill) {
  g.fillStyle = fill
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = ring
  g.lineWidth = 4
  g.beginPath()
  g.arc(x, y, r - 5, 0, Math.PI * 2)
  g.stroke()
}

function verticalText(g, text, x, y0, y1, color, font) {
  const chars = [...text]
  const step = (y1 - y0) / chars.length
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `bold ${Math.floor(Math.min(step * 0.86, 70))}px ${font}`
  chars.forEach((ch, i) => g.fillText(ch, x, y0 + step * (i + 0.5)))
}

function columnBannerTextures() {
  const W = 160
  const H = 900
  // 黄
  const cy = makeCanvas(W, H)
  {
    const g = cy.getContext('2d')
    g.fillStyle = '#d6dc2b'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#4a2a7a'
    g.fillRect(W - 20, 0, 20, H)
    emblem(g, W / 2 - 10, 70, 30, '#d9b54f', '#5a2d82')
    g.font = `bold 15px ${CJK_FONT}`
    g.textAlign = 'center'
    g.fillStyle = '#4a2a7a'
    g.fillText('香港中文大學（深圳）', W / 2 - 10, 120)
    verticalText(g, '在創新之都砥礪奮進', W / 2 - 10, 150, H - 40, '#3d1f66', KAI_FONT)
  }
  // 紫
  const cp = makeCanvas(W, H)
  {
    const g = cp.getContext('2d')
    const bg = g.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#3b1d63')
    bg.addColorStop(1, '#5a2f8a')
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(200,170,240,0.25)'
    g.lineWidth = 3
    for (let k = 0; k < 6; k++) {
      g.beginPath()
      g.arc(W * 0.3 + k * 18, H - 70 + (k % 2) * 20, 30 + k * 4, 0, Math.PI * 1.5)
      g.stroke()
    }
    emblem(g, W / 2, 70, 30, '#e7c75f', '#2a1247')
    verticalText(g, '大鵬展翅迎南來紫鳳', W / 2, 140, H - 110, '#f2d36b', KAI_FONT)
  }
  // 绿
  const cg = makeCanvas(W, H)
  {
    const g = cg.getContext('2d')
    g.fillStyle = '#1f7a4c'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#d6dc2b'
    g.fillRect(0, 0, 12, H)
    emblem(g, W / 2 + 6, 70, 30, '#ffffff', '#16603a')
    g.save()
    g.translate(W / 2 + 6, H / 2 + 60)
    g.rotate(-Math.PI / 2)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#ffffff'
    g.font = `bold 46px "Segoe UI","Arial",sans-serif`
    g.fillText('Inherit And Create', 0, -28)
    g.font = `600 38px "Segoe UI","Arial",sans-serif`
    g.fillText('www.cuhk.edu.cn', 0, 32)
    g.restore()
  }
  return [canvasTex(cy), canvasTex(cp), canvasTex(cg)]
}

/** 紫色 Welcome 横幅：一张贴图写一次全文，沿横幅横向重复 2 次 */
function welcomeTexture() {
  const c = makeCanvas(4096, 128)
  const g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, c.width, 0)
  bg.addColorStop(0, '#3a185f')
  bg.addColorStop(0.5, '#6a2c9c')
  bg.addColorStop(1, '#3a185f')
  g.fillStyle = bg
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#d8b65a'
  g.fillRect(0, 6, c.width, 3)
  g.fillRect(0, c.height - 9, c.width, 3)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `italic bold 76px "Segoe UI","Arial",sans-serif`
  g.fillStyle = 'rgba(20,0,40,0.55)'
  g.fillText(WELCOME, c.width / 2 + 3, c.height / 2 + 4)
  g.fillStyle = '#ffffff'
  g.fillText(WELCOME, c.width / 2, c.height / 2 + 1)
  return canvasTex(c, { repeatX: 2 })
}

/** 灰石板铺装：一张贴图对应一跨（约 7.15m × 6.8m，600×300 错缝） */
function pavingTexture() {
  const S = 512
  const c = makeCanvas(S, S)
  const g = c.getContext('2d')
  g.fillStyle = '#6f6e6a'
  g.fillRect(0, 0, S, S)
  const rnd = prng(7321)
  const rows = 23
  const cols = 12
  const rh = S / rows
  const cw = S / cols
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5
    for (let k = -1; k <= cols; k++) {
      const v = 150 + Math.floor(rnd() * 22)
      g.fillStyle = `rgb(${v},${v - 1},${v - 5})`
      g.fillRect(k * cw + off + 1, r * rh + 1, cw - 2, rh - 2)
    }
  }
  return canvasTex(c)
}

/* ---------------- 主构建 ---------------- */

export function buildFlagCorridorV2(scene, { layout, heightAt }) {
  const FC = layout.LANDMARKS.FLAG_CORRIDOR
  const hAt = (x, z) => (heightAt ? heightAt(x, z) : 0)
  const HW = FC.width / 2
  const SLAB_HALF = HW + COL / 2 + 0.5
  const EXT = SLAB_HALF - HW
  const s1 = FC.seg1
  const s2 = FC.seg2
  const d2x = (s2.end.x - s2.start.x) / s2.length
  const d2z = (s2.end.z - s2.start.z) / s2.length

  const segs = [
    {
      ox: s1.start.x,
      oz: s1.start.z,
      rotY: s1.rotY,
      colLen: s1.length + HW,
      floor0: -0.5,
      floor1: s1.length + SLAB_HALF,
      skipCol0: false,
      fascia: [-0.3, s1.length - SLAB_HALF - 0.15],
      banner: true,
      grille: [-0.5, s1.length + SLAB_HALF],
      yOff: 0
    },
    {
      ox: s2.start.x + d2x * HW,
      oz: s2.start.z + d2z * HW,
      rotY: s2.rotY,
      colLen: s2.length - HW,
      floor0: EXT,
      floor1: s2.length - HW + 0.5,
      skipCol0: true,
      fascia: [EXT + 0.2, s2.length - HW + 0.5],
      banner: false,
      grille: [-(HW + SLAB_HALF + EAVE), s2.length - HW + 0.5],
      yOff: 0.012
    }
  ]

  const W = (seg, lx, lz) => layout.localToWorld(seg.ox, seg.oz, seg.rotY, lx, lz)

  // 分跨采样地形：每跨一块贴地石板
  for (const seg of segs) {
    seg.n = Math.max(1, Math.round(seg.colLen / FC.bayStep))
    seg.bay = seg.colLen / seg.n
    seg.bays = []
    for (let i = 0; i < seg.n; i++) {
      const z0 = i === 0 ? seg.floor0 : i * seg.bay
      const z1 = i === seg.n - 1 ? seg.floor1 : (i + 1) * seg.bay
      const c = W(seg, 0, (z0 + z1) / 2)
      const f = layout.sampleFootprintY(hAt, c.x, c.z, SLAB_HALF, (z1 - z0) / 2, seg.rotY)
      seg.bays.push({ z0, z1, top: f.max + 0.06 - seg.yOff * 0.4, bot: f.min - 0.3 })
    }
  }
  let refFloor = -Infinity
  for (const seg of segs) for (const b of seg.bays) refFloor = Math.max(refFloor, b.top)
  const SOFFIT = refFloor + FC.height
  const BEAM_TOP = SOFFIT + MAIN_D
  const ROOF_TOP = BEAM_TOP + ROOF_T

  /* ---------- 材质 ---------- */
  const bannerTexs = columnBannerTextures()
  const mats = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xd3d0c8, roughness: 0.9 }),
    paving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: pavingTexture(), roughness: 0.93 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x4a2c1d, roughness: 0.8 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x3f7a35, roughness: 0.9, flatShading: true }),
    trim: new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.45, metalness: 0.5 }),
    flags: new THREE.MeshStandardMaterial({ map: flagAtlasTexture(), side: THREE.DoubleSide, roughness: 0.85 }),
    welcome: (() => {
      const t = welcomeTexture()
      return new THREE.MeshStandardMaterial({
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.3,
        roughness: 0.6
      })
    })(),
    banner0: new THREE.MeshStandardMaterial({ map: bannerTexs[0], roughness: 0.75 }),
    banner1: new THREE.MeshStandardMaterial({ map: bannerTexs[1], roughness: 0.75 }),
    banner2: new THREE.MeshStandardMaterial({ map: bannerTexs[2], roughness: 0.75 })
  }
  const G = {}
  for (const k of Object.keys(mats)) G[k] = []

  const box = (key, seg, w, h, d, lx, y, lz) => {
    const p = W(seg, lx, lz)
    G[key].push(layout.makeTransformedBox(w, h, d, p.x, y, p.z, seg.rotY))
  }
  const place = (key, seg, geo, lx, y, lz, rotLocal = 0) => {
    if (rotLocal) geo.rotateY(rotLocal)
    geo.translate(lx, y, lz)
    geo.rotateY(seg.rotY)
    geo.translate(seg.ox, 0, seg.oz)
    G[key].push(geo)
  }

  const stepPads = []
  let flagLine = 0
  const rnd = prng(5577)

  for (const seg of segs) {
    const { n, bay } = seg
    const bayTopAt = (z) => {
      for (const b of seg.bays) if (z >= b.z0 - 1e-6 && z <= b.z1 + 1e-6) return b.top
      return z < seg.bays[0].z0 ? seg.bays[0].top : seg.bays[seg.bays.length - 1].top
    }

    /* 地面灰石板（每跨贴地 + stepPad） */
    for (const b of seg.bays) {
      const zc = (b.z0 + b.z1) / 2
      const depth = b.z1 - b.z0
      box('paving', seg, SLAB_HALF * 2, b.top - b.bot, depth, 0, (b.top + b.bot) / 2, zc)
      const wp = W(seg, 0, zc)
      stepPads.push(layout.makeStepPad(wp.x, wp.z, SLAB_HALF, depth / 2, seg.rotY, b.top))
    }

    /* 双排方柱 + 竖幅 + 柱脚花箱 */
    for (let i = seg.skipCol0 ? 1 : 0; i <= n; i++) {
      const z = i * bay
      for (const side of [-1, 1]) {
        const lx = side * HW
        const p = W(seg, lx, z)
        const g = hAt(p.x, p.z)
        const colBot = g - 0.35
        box('concrete', seg, COL, BEAM_TOP - colBot, COL, lx, (BEAM_TOP + colBot) / 2, z)
        const floorY = Math.max(g + 0.06, bayTopAt(z))
        box('concrete', seg, COL + 0.04, 0.3, COL + 0.04, lx, floorY + 0.15, z) // 柱脚勒脚

        // 竖幅：±Z 两面 + 朝走廊内侧一面
        const faces = [
          [0, COL / 2 + 0.012, 0],
          [0, -(COL / 2 + 0.012), Math.PI],
          [-side * (COL / 2 + 0.012), 0, -side * (Math.PI / 2)]
        ]
        faces.forEach(([ox, oz, rot], f) => {
          const t = (i + f + (side > 0 ? 1 : 0)) % 3
          place(`banner${t}`, seg, new THREE.PlaneGeometry(COL - 0.02, 3.0), lx + ox, floorY + 0.9 + 1.5, z + oz, rot)
        })

        // 深木花箱 + 绿植（柱子沿走廊一侧）
        const pz = i < n ? z + 0.68 : z - 0.68
        const py = bayTopAt(pz)
        box('wood', seg, 0.62, 0.56, 0.62, lx, py + 0.28, pz)
        box('wood', seg, 0.68, 0.04, 0.68, lx, py + 0.58, pz)
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + rnd()
          const r = k === 0 ? 0 : 0.17
          const geo = new THREE.IcosahedronGeometry(0.2 + rnd() * 0.08, 0)
          geo.scale(1, 0.8 + rnd() * 0.5, 1)
          place('foliage', seg, geo, lx + Math.cos(a) * r, py + 0.72 + (k === 0 ? 0.14 : 0), pz + Math.sin(a) * r)
        }
      }
    }

    /* 柱顶纵梁 / 横梁 / 井字次梁 / 平屋顶 */
    const beam0 = seg.skipCol0 ? 0 : -COL / 2
    const beam1 = seg.colLen + COL / 2
    for (const side of [-1, 1]) {
      box('concrete', seg, 0.5, MAIN_D, beam1 - beam0, side * HW, SOFFIT + MAIN_D / 2, (beam0 + beam1) / 2)
    }
    for (let i = seg.skipCol0 ? 1 : 0; i <= n; i++) {
      box('concrete', seg, HW * 2 + 0.5, MAIN_D, 0.45, 0, SOFFIT + MAIN_D / 2, i * bay)
    }
    box('concrete', seg, 0.3, 0.45, beam1 - beam0, 0, BEAM_TOP - 0.225, (beam0 + beam1) / 2)
    for (let i = 0; i < n; i++) {
      box('concrete', seg, HW * 2, 0.45, 0.3, 0, BEAM_TOP - 0.225, (i + 0.5) * bay)
    }
    box(
      'concrete',
      seg,
      SLAB_HALF * 2,
      ROOF_T,
      seg.floor1 - seg.floor0,
      0,
      BEAM_TOP + ROOF_T / 2 + seg.yOff,
      (seg.floor0 + seg.floor1) / 2
    )

    /* 水池侧（+X）檐口封板 + 紫色 Welcome 横幅 */
    const [f0, f1] = seg.fascia
    box('concrete', seg, 0.14, 1.12, f1 - f0, SLAB_HALF + 0.07, ROOF_TOP - 0.5 + seg.yOff, (f0 + f1) / 2)
    if (seg.banner) {
      const bl = f1 - f0 - 0.4
      place('welcome', seg, new THREE.PlaneGeometry(bl, 0.95), SLAB_HALF + 0.148, ROOF_TOP - 0.5, (f0 + f1) / 2, Math.PI / 2)
    }

    /* 外侧（-X）竖向格栅挑檐 */
    const [g0, g1] = seg.grille
    const glen = g1 - g0
    const gmid = (g0 + g1) / 2
    box('concrete', seg, 0.12, 0.3, glen, -(SLAB_HALF + 0.06), ROOF_TOP - 0.15 + seg.yOff, gmid)
    box('concrete', seg, 0.16, 0.36, glen, -(SLAB_HALF + EAVE), ROOF_TOP - 0.18 + seg.yOff, gmid)
    const outLen = SLAB_HALF + EAVE - HW
    for (let i = seg.skipCol0 ? 1 : 0; i <= n; i++) {
      box('concrete', seg, outLen, 0.3, 0.2, -(HW + outLen / 2), ROOF_TOP - 0.15 + seg.yOff, i * bay)
    }
    for (let z = g0 + SLAT_PITCH / 2; z < g1; z += SLAT_PITCH) {
      box('concrete', seg, EAVE, 0.42, 0.07, -(SLAB_HALF + EAVE / 2), ROOF_TOP - 0.21 + seg.yOff, z)
      box('concrete', seg, 0.22, 0.75, 0.06, -(SLAB_HALF + EAVE - 0.11), ROOF_TOP - 0.42 - 0.375 + seg.yOff, z)
    }

    /* 屋顶下左右双排悬垂国旗（每条横梁下并排 2 面，面向走廊纵轴，双面可见） */
    for (let i = 1; i < n; i++) {
      const z = i * bay
      const rod = new THREE.CylinderGeometry(0.022, 0.022, HW * 2 - 0.6, 8)
      rod.rotateZ(Math.PI / 2)
      place('trim', seg, rod, 0, SOFFIT - 0.1, z)
      for (const hx of [-2.0, 0, 2.0]) box('trim', seg, 0.02, 0.1, 0.02, hx, SOFFIT - 0.05, z)
      for (let s = 0; s < 2; s++) {
        const id = (flagLine * 2 + s) % FLAG_ORDER.length
        const col = id % 4
        const row = Math.floor(id / 4)
        const geo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 10, 5)
        const pos = geo.attributes.position
        const uv = geo.attributes.uv
        const phase = flagLine * 1.7 + s * 2.3
        for (let k = 0; k < pos.count; k++) {
          const u = uv.getX(k)
          const v = uv.getY(k)
          pos.setZ(k, Math.sin(u * Math.PI * 2.2 + phase) * 0.06 * (0.35 + 0.65 * (1 - v)))
          uv.setXY(k, (col + 0.004 + u * 0.992) / 4, 1 - (row + 1) / 3 + (0.004 + v * 0.992) / 3)
        }
        geo.computeVertexNormals()
        place('flags', seg, geo, (s ? 1 : -1) * 1.22, SOFFIT - 0.13 - FLAG_H / 2, z)
      }
      flagLine++
    }
  }

  /* ---------- 合批（每材质 1 个 Mesh，共 10 个 draw call） ---------- */
  const group = new THREE.Group()
  group.name = 'outdoor_v2_flag_corridor'
  for (const key of Object.keys(G)) {
    const mesh = layout.mergeMaterialGeos(G[key], mats[key], {
      name: `flag_corridor_${key}`,
      castShadow: key !== 'paving' && key !== 'welcome',
      receiveShadow: true
    })
    if (mesh) group.add(mesh)
    for (const g of G[key]) g.dispose()
  }
  scene.add(group)

  return { group, stepPads, colliders: [], interactables: [], anchors: [] }
}
