import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 95m+ 扩容镜面水池（OSM w732726579 / layout.LANDMARKS.MIRROR_POOL.expandedPoly）
 * + 图书馆 45° 台阶前连片花岗岩硬质广场（覆盖东北/西北/西南全部残余边角，零草坪缝隙）
 *
 * 视觉对标：docs/reference/R8-pool-welcome.jpg、R8b-pool-long.jpg、R5-avenue-admin.jpg
 * 性能红线：全模块共 6 个 Mesh（6 draw calls <= 8），零 PointLight。
 *
 * 导出签名：
 *   buildMirrorPool(scene, { layout, heightAt, waterPoly, waterSurface, demoSafe = false })
 * 返回：
 *   { group, stepPads, colliders, interactables: [], anchors: [], update(dt) }
 */

// 扩容镜面水池 7 顶点默认轮廓（与 layout.LANDMARKS.MIRROR_POOL.expandedPoly 严格同步）
const DEFAULT_WATER_POLY = [
  [-319.75, -128.37],
  [-253.65, -201.13],
  [-301.67, -200.44],
  [-303.93, -170.89],
  [-316.42, -168.45],
  [-326.48, -165.7],
  [-341.03, -150.28]
]

// 图书馆 OSM w544063811 原始轮廓（放大 1.018× 作为勒脚默认排除多边形）
const DEFAULT_LIB_RAW = [
  [-350.12, -148.43],
  [-345.81, -153.11],
  [-336.27, -164.63],
  [-329.62, -170.2],
  [-325.33, -172.08],
  [-318.78, -172.59],
  [-306.18, -172.8],
  [-306.2, -201.55],
  [-310.93, -204.49],
  [-315.18, -208.63],
  [-319.33, -214.91],
  [-310.79, -219.68],
  [-304.79, -222.82],
  [-298.84, -227.66],
  [-298.51, -241.12],
  [-310.24, -235.88],
  [-320.76, -233.67],
  [-320.59, -238.37],
  [-344.05, -238.11],
  [-344.09, -207.96],
  [-342.82, -200.39],
  [-357.41, -194.64],
  [-367.46, -181.93],
  [-358.52, -198.07],
  [-373.44, -212.18],
  [-390.97, -195.26],
  [-387.59, -192.36],
  [-391.23, -188.63],
  [-357.37, -155.52]
]

const LIP_W = 0.10 // 内侧细石挡水边
const TROUGH_W = 0.45 // R8 池边 0.45m 宽鹅卵石暗槽
const COPING_W = 0.58 // 外侧深灰花岗岩压顶石沿宽度（总外扩 1.13m，东南岸正好落 lx=19.39 咬合百万大道 19.40）
const PLAZA_LIFT = 0.055 // 与百万大道 0.060 衔接，微低 5mm 避免边缘 Z-fighting
const CELL_SIZE = 2.0 // 主网格 2m×2m 贴坡细分，stepPads 优先合并为 4m×2m
const SUB_DIV = 4 // 边界格 4×4（0.5m×0.5m）细分，彻底吃掉斜岸与狭缝残余绿草
const MITER_LIMIT = 1.65 // 锐角凸角（如东北 45° 角）自动平切倒角，零尖刺零自交

/* ------------------------------------------------------------------ *
 * 几何与多边形小工具
 * ------------------------------------------------------------------ */

function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function cleanRing(raw) {
  if (!Array.isArray(raw) || raw.length < 3) return DEFAULT_WATER_POLY
  const pts = raw.map((p) => (Array.isArray(p) ? [p[0], p[1]] : [p.x, p.z]))
  const out = []
  for (const p of pts) {
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 1e-4) {
      out.push(p)
    }
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-4) {
    out.pop()
  }
  return out.length >= 3 ? out : DEFAULT_WATER_POLY
}

function polyCentroid(pts) {
  let x = 0
  let z = 0
  for (const [px, pz] of pts) {
    x += px
    z += pz
  }
  return [x / pts.length, z / pts.length]
}

function scalePoly(pts, k) {
  const [cx, cz] = polyCentroid(pts)
  return pts.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k])
}

function signedAreaXZ(pts) {
  let a = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]
  }
  return a * 0.5
}

function pointInPoly(x, z, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0]
    const zi = pts[i][1]
    const xj = pts[j][0]
    const zj = pts[j][1]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

function pointSegDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax
  const dz = bz - az
  const len2 = dx * dx + dz * dz
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t))
}

function polyClearance(x, z, pts) {
  if (pointInPoly(x, z, pts)) return -1
  let min = Infinity
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    min = Math.min(min, pointSegDist(x, z, pts[j][0], pts[j][1], pts[i][0], pts[i][1]))
  }
  return min
}

/**
 * 为多边形生成一组「同拓扑」等距外扩环（支持凸角斜接、凹角内收、锐角自动平切倒角）。
 * 所有偏移距离共享相同顶点数与绕序，确保挡水沿/暗槽/压顶石无缝拼接、零自交、边角饱满。
 */
function buildMatchedOffsetRings(poly, edges, offsets, miterLimit = MITER_LIMIT) {
  const rings = offsets.map(() => [])
  for (let i = 0; i < edges.length; i++) {
    const prev = edges[(i - 1 + edges.length) % edges.length]
    const curr = edges[i]
    const v = curr.a
    const bx = prev.nx + curr.nx
    const bz = prev.nz + curr.nz
    const blen = Math.hypot(bx, bz)
    const dot = prev.nx * curr.nx + prev.nz * curr.nz
    const denom = 1 + dot
    const ux = blen > 1e-4 ? bx / blen : curr.nx
    const uz = blen > 1e-4 ? bz / blen : curr.nz
    const miterScale = denom > 1e-3 ? Math.hypot(bx / denom, bz / denom) : 10
    const isConvex = !pointInPoly(v[0] + ux * 0.2, v[1] + uz * 0.2, poly)
    const needBevel = isConvex && miterScale > miterLimit

    if (!needBevel && denom > 1e-3) {
      const mx = bx / denom
      const mz = bz / denom
      for (let k = 0; k < offsets.length; k++) {
        const d = offsets[k]
        rings[k].push([v[0] + mx * d, v[1] + mz * d])
      }
    } else {
      // 锐角凸角：以垂直平分线的平切线截取两侧偏移直线，形成饱满的建筑切角
      const d0x = prev.dx / prev.len
      const d0z = prev.dz / prev.len
      const d1x = curr.dx / curr.len
      const d1z = curr.dz / curr.len
      const den0 = d0x * ux + d0z * uz
      const den1 = d1x * ux + d1z * uz
      for (let k = 0; k < offsets.length; k++) {
        const d = offsets[k]
        const cutDist = miterLimit * d
        const p0x = v[0] + prev.nx * d
        const p0z = v[1] + prev.nz * d
        const p1x = v[0] + curr.nx * d
        const p1z = v[1] + curr.nz * d
        const num0 = cutDist - (prev.nx * d * ux + prev.nz * d * uz)
        const num1 = cutDist - (curr.nx * d * ux + curr.nz * d * uz)
        const t0 = Math.abs(den0) > 1e-4 ? num0 / den0 : 0
        const t1 = Math.abs(den1) > 1e-4 ? num1 / den1 : 0
        rings[k].push([p0x + d0x * t0, p0z + d0z * t0])
        rings[k].push([p1x + d1x * t1, p1z + d1z * t1])
      }
    }
  }
  return rings
}

/**
 * 构建位于局部 XY 平面（法线 +Z）的多边形 ShapeGeometry，中心在 (cx, cz)。
 * 当挂载到 rotation.x = -Math.PI/2、position = (cx, y, cz) 的 Mesh/Reflector 时，
 * 每个局部点 (wx - cx, -(wz - cz), 0) 精确映射到世界坐标 (wx, y, wz) 且法线朝 +Y。
 */
function makeLocalWaterShapeGeo(pts, cx, cz, uvScale = 2.0) {
  const shape = new THREE.Shape()
  shape.moveTo(pts[0][0] - cx, -(pts[0][1] - cz))
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0] - cx, -(pts[i][1] - cz))
  }
  shape.closePath()
  const geo = new THREE.ShapeGeometry(shape)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / uvScale, uv.getY(i) / uvScale)
  }
  uv.needsUpdate = true
  return geo
}

/** 世界水平多边形（已旋转至 XZ 平面、平移至 y），供合并进普通 Mesh */
function makeWorldFlatPolyGeo(pts, y, uvScale = 1.6) {
  const [cx, cz] = polyCentroid(pts)
  const geo = makeLocalWaterShapeGeo(pts, cx, cz, uvScale)
  geo.rotateX(-Math.PI / 2)
  geo.translate(cx, y, cz)
  return geo
}

/** 通用四边形收集器（按 hint 法线自动矫正绕序） */
class QuadCollector {
  constructor(su = 1, sv = 1) {
    this.su = su
    this.sv = sv
    this.pos = []
    this.uv = []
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
    let tuv =
      uvs ||
      pts.map((p) => {
        if (Math.abs(hint[1]) > 0.7) return [p[0] / this.su, p[2] / this.sv]
        const hl = Math.hypot(hint[0], hint[2]) || 1
        const tx = hint[2] / hl
        const tz = -hint[0] / hl
        return [(p[0] * tx + p[2] * tz) / this.su, p[1] / this.sv]
      })
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) {
      pts = [a, d, c, b]
      tuv = [tuv[0], tuv[3], tuv[2], tuv[1]]
    }
    for (const idx of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(pts[idx][0], pts[idx][1], pts[idx][2])
      this.uv.push(tuv[idx][0], tuv[idx][1])
    }
  }

  toGeometry() {
    if (!this.pos.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    return g
  }
}

/* ------------------------------------------------------------------ *
 * 程序化 CanvasTexture：微涟漪 normalMap / 鹅卵石底面 / 浅灰与深灰花岗岩
 * ------------------------------------------------------------------ */

function finishTex(canvas, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas)
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
  }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = aniso
  t.needsUpdate = true
  return t
}

/** 周期无缝微涟漪法线贴图（供 +8mm 黑曜石水体着色层缓慢滚动） */
function createWaterRippleNormalMap() {
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(S, S)
  const d = img.data
  const TAU = Math.PI * 2

  for (let y = 0; y < S; y++) {
    const v = (y / S) * TAU
    for (let x = 0; x < S; x++) {
      const u = (x / S) * TAU
      const dx =
        0.42 * Math.cos(u * 2 + v * 1) +
        0.30 * Math.cos(u * 4 - v * 3 + 1.1) +
        0.18 * Math.cos(u * 7 + v * 5 + 2.3) +
        0.12 * Math.cos(u * 11 - v * 6 + 0.7)
      const dy =
        0.40 * Math.cos(v * 3 - u * 1 + 0.5) +
        0.28 * Math.cos(v * 5 + u * 3 + 1.8) +
        0.18 * Math.cos(v * 8 - u * 4 + 2.7) +
        0.12 * Math.cos(v * 12 + u * 7 + 1.4)

      const nx = -dx * 0.24
      const ny = -dy * 0.24
      const nz = 1.0
      const inv = 1 / Math.hypot(nx, ny, nz)

      const idx = (y * S + x) * 4
      d[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      d[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      d[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
      d[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return finishTex(c, { repeat: true, srgb: false, aniso: 4 })
}

/** 深色鹅卵石贴图 + bumpMap（同时用于池底 y = waterSurface - 0.18 与 0.45m 暗槽） */
function createPebbleMaps() {
  const S = 256
  const colCanvas = document.createElement('canvas')
  colCanvas.width = colCanvas.height = S
  const cg = colCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = bumpCanvas.height = S
  const bg = bumpCanvas.getContext('2d')

  cg.fillStyle = '#13171a'
  cg.fillRect(0, 0, S, S)
  bg.fillStyle = '#181818'
  bg.fillRect(0, 0, S, S)

  const rnd = prng(8821)
  const rows = 14
  const cols = 14
  const cell = S / rows
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const cx = (k + 0.18 + rnd() * 0.64) * cell
      const cy = (r + 0.18 + rnd() * 0.64) * cell
      const rx = cell * (0.28 + rnd() * 0.22)
      const ry = cell * (0.24 + rnd() * 0.20)
      const ang = rnd() * Math.PI
      const tone = 30 + Math.floor(rnd() * 38)
      const tintR = tone + Math.floor((rnd() - 0.5) * 10)
      const tintG = tone + 2 + Math.floor((rnd() - 0.5) * 8)
      const tintB = tone + 5 + Math.floor((rnd() - 0.5) * 10)

      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const px = cx + ox
          const py = cy + oy
          if (px + rx < 0 || px - rx > S || py + ry < 0 || py - ry > S) continue

          cg.save()
          cg.translate(px, py)
          cg.rotate(ang)
          const grd = cg.createRadialGradient(-rx * 0.22, -ry * 0.22, 1, 0, 0, Math.max(rx, ry))
          grd.addColorStop(0, `rgb(${Math.min(255, tintR + 26)},${Math.min(255, tintG + 28)},${Math.min(255, tintB + 30)})`)
          grd.addColorStop(0.75, `rgb(${tintR},${tintG},${tintB})`)
          grd.addColorStop(1, `rgb(${Math.max(8, tintR - 18)},${Math.max(8, tintG - 18)},${Math.max(8, tintB - 16)})`)
          cg.fillStyle = grd
          cg.beginPath()
          cg.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
          cg.fill()
          cg.restore()

          bg.save()
          bg.translate(px, py)
          bg.rotate(ang)
          const bgrd = bg.createRadialGradient(-rx * 0.12, -ry * 0.12, 1, 0, 0, Math.max(rx, ry))
          bgrd.addColorStop(0, '#f0f0f0')
          bgrd.addColorStop(0.78, '#909090')
          bgrd.addColorStop(1, '#202020')
          bg.fillStyle = bgrd
          bg.beginPath()
          bg.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
          bg.fill()
          bg.restore()
        }
      }
    }
  }

  return {
    map: finishTex(colCanvas, { repeat: true, srgb: true, aniso: 8 }),
    bumpMap: finishTex(bumpCanvas, { repeat: true, srgb: false, aniso: 4 })
  }
}

/** 浅灰/深灰花岗岩石板贴图 + bumpMap（512px = 2.4m，含 4×4 模数拼缝与骨料颗粒） */
function createGraniteMaps({ base = '#c2bfb6', joint = 'rgba(98,94,88,0.48)', seed = 4103 } = {}) {
  const S = 512
  const colCanvas = document.createElement('canvas')
  colCanvas.width = colCanvas.height = S
  const cg = colCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = bumpCanvas.height = S
  const bg = bumpCanvas.getContext('2d')

  cg.fillStyle = base
  cg.fillRect(0, 0, S, S)
  bg.fillStyle = '#c8c8c8'
  bg.fillRect(0, 0, S, S)

  const rnd = prng(seed)
  const tile = S / 4

  for (let r = 0; r < 4; r++) {
    const xOff = (r % 2) * (tile * 0.5)
    for (let k = -1; k <= 4; k++) {
      const v = 0.93 + rnd() * 0.12
      const col = new THREE.Color(base).multiplyScalar(v)
      cg.fillStyle = `#${col.getHexString()}`
      const x = k * tile + xOff
      const y = r * tile
      cg.fillRect(x + 1, y + 1, tile - 2, tile - 2)

      const bv = Math.round(186 + (rnd() - 0.5) * 26)
      bg.fillStyle = `rgb(${bv},${bv},${bv})`
      bg.fillRect(x + 2, y + 2, tile - 4, tile - 4)
    }
  }

  for (let i = 0; i < 6500; i++) {
    const px = rnd() * S
    const py = rnd() * S
    const bright = rnd() > 0.48
    const alpha = 0.035 + rnd() * 0.055
    cg.fillStyle = bright ? `rgba(255,255,255,${alpha})` : `rgba(20,20,22,${alpha})`
    cg.fillRect(px, py, 1.8, 1.8)

    bg.fillStyle = bright ? 'rgba(245,245,245,0.16)' : 'rgba(55,55,55,0.18)'
    bg.fillRect(px, py, 1.8, 1.8)
  }

  cg.strokeStyle = joint
  cg.lineWidth = 2.2
  bg.strokeStyle = '#383838'
  bg.lineWidth = 3.0
  for (let r = 0; r <= 4; r++) {
    const y = r * tile
    cg.beginPath()
    cg.moveTo(0, y)
    cg.lineTo(S, y)
    cg.stroke()
    bg.beginPath()
    bg.moveTo(0, y)
    bg.lineTo(S, y)
    bg.stroke()

    if (r < 4) {
      const xOff = (r % 2) * (tile * 0.5)
      for (let k = 0; k <= 4; k++) {
        const x = (k * tile + xOff) % S
        cg.beginPath()
        cg.moveTo(x, y)
        cg.lineTo(x, y + tile)
        cg.stroke()
        bg.beginPath()
        bg.moveTo(x, y)
        bg.lineTo(x, y + tile)
        bg.stroke()
      }
    }
  }

  return {
    map: finishTex(colCanvas, { repeat: true, srgb: true, aniso: 8 }),
    bumpMap: finishTex(bumpCanvas, { repeat: true, srgb: false, aniso: 4 })
  }
}

/** 自定义 Reflector 着色器：保留 r169 官方混合逻辑，alpha 0.85 让池底深色鹅卵石在俯视时隐约透出 */
function makePoolReflectorShader() {
  const base = Reflector.ReflectorShader
  return {
    name: 'MirrorPoolReflectorShader',
    uniforms: THREE.UniformsUtils.clone(base.uniforms),
    vertexShader: base.vertexShader,
    fragmentShader: base.fragmentShader.replace(
      'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
      'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 0.85 );'
    )
  }
}

/* ------------------------------------------------------------------ *
 * 白色双峰几何景观雕塑 / 亲水小台（参考 R8b 水池北中段远处白色雕塑）
 * ------------------------------------------------------------------ */

function buildTwinPeakSculpture(whiteGeos, darkGeos, layout, { x, z, rotY, waterSurface }) {
  const deckW = 6.2
  const deckD = 4.0
  const deckTop = waterSurface + 0.22
  const deckThick = 0.16

  // 1. 水下深色退台基座（制造亲水小台漂浮感，合批进深灰石材零新增 draw call）
  darkGeos.push(
    layout.makeTransformedBox(deckW - 0.7, 0.34, deckD - 0.7, x, waterSurface - 0.10, z, rotY)
  )

  // 2. 白色亲水小台面板
  whiteGeos.push(
    layout.makeTransformedBox(deckW, deckThick, deckD, x, deckTop - deckThick * 0.5, z, rotY)
  )

  // 3. 白色双峰几何雕塑（一大一小两个立体折面山峰，呼应神仙岭轮廓）
  const addPeak = (lx, lz, rx, rz, h, yawOffset = 0) => {
    const g = new THREE.ConeGeometry(1, h, 4)
    g.scale(rx, 1, rz)
    g.rotateY(Math.PI * 0.25 + yawOffset)
    g.translate(0, h * 0.5, 0)
    g.rotateY(rotY)
    const wp = layout.localToWorld(x, z, rotY, lx, lz)
    g.translate(wp.x, deckTop, wp.z)
    whiteGeos.push(g)
  }
  addPeak(-0.85, 0.25, 1.55, 1.25, 2.25, 0.12)
  addPeak(1.05, 0.15, 1.15, 0.98, 1.48, -0.18)
  const bridge = layout.localToWorld(x, z, rotY, 0.1, 0.2)
  whiteGeos.push(layout.makeTransformedBox(1.5, 0.62, 0.82, bridge.x, deckTop + 0.31, bridge.z, rotY))

  // 4. 亲水小台后方极简白色框景凉亭架（参考 R8b 雕塑后侧细白构架）
  const frameH = 2.65
  const frameZ = -1.25
  const frameW = 3.2
  const frameD = 1.1
  const postT = 0.09
  for (const px of [-frameW * 0.5, frameW * 0.5]) {
    for (const pz of [frameZ - frameD * 0.5, frameZ + frameD * 0.5]) {
      const wp = layout.localToWorld(x, z, rotY, px, pz)
      whiteGeos.push(layout.makeTransformedBox(postT, frameH, postT, wp.x, deckTop + frameH * 0.5, wp.z, rotY))
    }
  }
  for (const pz of [frameZ - frameD * 0.5, frameZ + frameD * 0.5]) {
    const wp = layout.localToWorld(x, z, rotY, 0, pz)
    whiteGeos.push(layout.makeTransformedBox(frameW + postT, 0.11, postT, wp.x, deckTop + frameH, wp.z, rotY))
  }
  for (const px of [-frameW * 0.5, frameW * 0.5]) {
    const wp = layout.localToWorld(x, z, rotY, px, frameZ)
    whiteGeos.push(layout.makeTransformedBox(postT, 0.11, frameD + postT, wp.x, deckTop + frameH, wp.z, rotY))
  }
}

/* ------------------------------------------------------------------ *
 * 主入口：buildMirrorPool
 * ------------------------------------------------------------------ */

export function buildMirrorPool(scene, { layout, heightAt, waterPoly, waterSurface, demoSafe = false } = {}) {
  const H = (x, z) => (heightAt ? heightAt(x, z) : 0)
  const mpCfg = layout?.LANDMARKS?.MIRROR_POOL || {}
  const poly = cleanRing(waterPoly || mpCfg.expandedPoly || DEFAULT_WATER_POLY)
  const [wcx, wcz] = polyCentroid(poly)
  const surfaceY = typeof waterSurface === 'number' && Number.isFinite(waterSurface) ? waterSurface : H(wcx, wcz) - 0.14

  const group = new THREE.Group()
  group.name = 'outdoor_v2_mirror_pool'

  const stepPads = []
  const colliders = []

  /* ---------- 1. 材质与贴图 ---------- */
  const rippleNormalTex = createWaterRippleNormalMap()
  const pebbleMaps = createPebbleMaps()
  const lightGraniteMaps = createGraniteMaps({ base: '#c4c1b8', joint: 'rgba(104,99,92,0.44)', seed: 4103 })
  const darkGraniteMaps = createGraniteMaps({ base: '#55585c', joint: 'rgba(26,28,30,0.58)', seed: 5309 })

  const tintMat = new THREE.MeshStandardMaterial({
    color: 0x0a1c1d,
    roughness: 0.13,
    metalness: 0.24,
    transparent: true,
    opacity: 0.28,
    normalMap: rippleNormalTex,
    normalScale: new THREE.Vector2(0.14, 0.14),
    depthWrite: false,
    side: THREE.FrontSide
  })

  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pebbleMaps.map,
    bumpMap: pebbleMaps.bumpMap,
    bumpScale: 0.025,
    roughness: 0.86,
    metalness: 0.04
  })

  const copingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkGraniteMaps.map,
    bumpMap: darkGraniteMaps.bumpMap,
    bumpScale: 0.014,
    roughness: 0.84,
    metalness: 0.05
  })

  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lightGraniteMaps.map,
    bumpMap: lightGraniteMaps.bumpMap,
    bumpScale: 0.016,
    roughness: 0.90,
    metalness: 0.02,
    side: THREE.DoubleSide
  })

  const whiteSculptureMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f6,
    roughness: 0.36,
    metalness: 0.06
  })

  /* ---------- 2. 镜面水池反射层（Draw Call 1）+ 8mm 微涟漪着色层（Draw Call 2） ---------- */
  const waterShapeGeo = makeLocalWaterShapeGeo(poly, wcx, wcz, 3.2)
  let waterSurfaceMesh
  if (!demoSafe) {
    waterSurfaceMesh = new Reflector(waterShapeGeo, {
      color: 0x3b4d5a,
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.004,
      multisample: 2,
      shader: makePoolReflectorShader()
    })
    waterSurfaceMesh.material.transparent = true
    waterSurfaceMesh.name = 'mirror_pool_reflector'
  } else {
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: 0x162930,
      roughness: 0.08,
      metalness: 0.65,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.84,
      side: THREE.FrontSide
    })
    waterSurfaceMesh = new THREE.Mesh(waterShapeGeo, fallbackMat)
    waterSurfaceMesh.name = 'mirror_pool_surface_safe'
  }
  waterSurfaceMesh.rotation.x = -Math.PI / 2
  waterSurfaceMesh.position.set(wcx, surfaceY, wcz)
  waterSurfaceMesh.renderOrder = 1
  group.add(waterSurfaceMesh)

  const tintGeo = makeLocalWaterShapeGeo(poly, wcx, wcz, 4.2)
  const tintMesh = new THREE.Mesh(tintGeo, tintMat)
  tintMesh.name = 'mirror_pool_tint_ripples'
  tintMesh.rotation.x = -Math.PI / 2
  tintMesh.position.set(wcx, surfaceY + 0.008, wcz)
  tintMesh.renderOrder = 2
  tintMesh.receiveShadow = true
  group.add(tintMesh)

  /* ---------- 3. 池底鹅卵石 + 共拓扑等距外扩 0.45m 鹅卵石暗槽 & 0.58m 深灰花岗岩压顶石沿 ---------- */
  const pebbleGeos = []
  const copingGeos = []
  const whiteGeos = []

  // 池底深色鹅卵石底面（y = waterSurface - 0.18）
  pebbleGeos.push(makeWorldFlatPolyGeo(poly, surfaceY - 0.18, 1.15))

  const pebbleQ = new QuadCollector(0.85, 0.85)
  const copingQ = new QuadCollector(1.8, 1.8)

  const areaSign = signedAreaXZ(poly) < 0 ? 1 : -1
  const edgeInfos = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len = Math.hypot(dx, dz)
    if (len < 0.25) continue

    let nx = (-areaSign * dz) / len
    let nz = (areaSign * dx) / len
    const mx = (a[0] + b[0]) * 0.5
    const mz = (a[1] + b[1]) * 0.5
    if (pointInPoly(mx + nx * 0.18, mz + nz * 0.18, poly)) {
      nx = -nx
      nz = -nz
    }
    edgeInfos.push({ a, b, dx, dz, len, nx, nz, mx, mz })
  }

  const d0 = -0.02
  const d1 = LIP_W
  const d2 = LIP_W + TROUGH_W
  const d3 = LIP_W + TROUGH_W + COPING_W // 1.13m，东南岸正好落在 lx=19.39 咬合百万大道 lx=19.40
  const [ring0, ring1, ring2, ring3] = buildMatchedOffsetRings(poly, edgeInfos, [d0, d1, d2, d3], MITER_LIMIT)

  const yFloor = surfaceY - 0.24
  const yLip = surfaceY + 0.032
  const yTrough = surfaceY + 0.022
  const yCopingBase = surfaceY + 0.085

  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

  // 逐段细分构建同心挡水沿、鹅卵石暗槽、压顶石与贴坡挡土裙边（无自交、边角饱满、高坡处无缝收住绿草）
  const ringLen = ring3.length
  let uAccum = 0
  for (let i = 0; i < ringLen; i++) {
    const j = (i + 1) % ringLen
    const segLen = Math.hypot(ring3[j][0] - ring3[i][0], ring3[j][1] - ring3[i][1])
    if (segLen < 1e-3) continue

    const sdx = ring3[j][0] - ring3[i][0]
    const sdz = ring3[j][1] - ring3[i][1]
    let snx = (-areaSign * sdz) / segLen
    let snz = (areaSign * sdx) / segLen
    const smx = (ring2[i][0] + ring2[j][0]) * 0.5
    const smz = (ring2[i][1] + ring2[j][1]) * 0.5
    if (pointInPoly(smx + snx * 0.12, smz + snz * 0.12, ring2)) {
      snx = -snx
      snz = -snz
    }

    const subs = Math.max(1, Math.ceil(segLen / 3.0))
    const segRotY = layout.meshRotYForDir(sdx, sdz)

    for (let s = 0; s < subs; s++) {
      const t0 = s / subs
      const t1 = (s + 1) / subs
      const u0 = uAccum + segLen * t0
      const u1 = uAccum + segLen * t1

      const a0 = lerp2(ring0[i], ring0[j], t0)
      const b0 = lerp2(ring0[i], ring0[j], t1)
      const a1 = lerp2(ring1[i], ring1[j], t0)
      const b1 = lerp2(ring1[i], ring1[j], t1)
      const a2 = lerp2(ring2[i], ring2[j], t0)
      const b2 = lerp2(ring2[i], ring2[j], t1)
      const a3 = lerp2(ring3[i], ring3[j], t0)
      const b3 = lerp2(ring3[i], ring3[j], t1)

      const ha = H(a3[0], a3[1])
      const hb = H(b3[0], b3[1])
      // 低处保持平齐水面 +8.5cm；东北高坡处压顶石顺坡起挡土石沿（略低于百万大道 +0.060，高于广场 +0.055），彻底封死绿草带
      const yTopA = Math.max(yCopingBase, ha + 0.058)
      const yTopB = Math.max(yCopingBase, hb + 0.058)
      const ySkirtA = Math.min(surfaceY - 0.85, ha - 0.65)
      const ySkirtB = Math.min(surfaceY - 0.85, hb - 0.65)

      // (a) 水池内侧垂壁 + 10cm 细挡水石沿
      copingQ.quad([a0[0], yFloor, a0[1]], [b0[0], yFloor, b0[1]], [b0[0], yLip, b0[1]], [a0[0], yLip, a0[1]], [-snx, 0, -snz])
      copingQ.quad([a0[0], yLip, a0[1]], [b0[0], yLip, b0[1]], [b1[0], yLip, b1[1]], [a1[0], yLip, a1[1]], [0, 1, 0])
      copingQ.quad([a1[0], yTrough, a1[1]], [b1[0], yTrough, b1[1]], [b1[0], yLip, b1[1]], [a1[0], yLip, a1[1]], [snx, 0, snz])

      // (b) 0.45m 宽鹅卵石暗槽（参考 R8/R8b）
      pebbleQ.quad(
        [a1[0], yTrough, a1[1]],
        [b1[0], yTrough, b1[1]],
        [b2[0], yTrough, b2[1]],
        [a2[0], yTrough, a2[1]],
        [0, 1, 0],
        [
          [u0 / 0.85, 0],
          [u1 / 0.85, 0],
          [u1 / 0.85, TROUGH_W / 0.85],
          [u0 / 0.85, TROUGH_W / 0.85]
        ]
      )

      // (c) 外侧深灰花岗岩压顶石沿（内挡土面 + 顶面 + 外落地裙边）
      copingQ.quad([a2[0], yTrough, a2[1]], [b2[0], yTrough, b2[1]], [b2[0], yTopB, b2[1]], [a2[0], yTopA, a2[1]], [-snx, 0, -snz])
      copingQ.quad(
        [a2[0], yTopA, a2[1]],
        [b2[0], yTopB, b2[1]],
        [b3[0], yTopB, b3[1]],
        [a3[0], yTopA, a3[1]],
        [0, 1, 0],
        [
          [u0 / 1.8, 0],
          [u1 / 1.8, 0],
          [u1 / 1.8, COPING_W / 1.8],
          [u0 / 1.8, COPING_W / 1.8]
        ]
      )
      copingQ.quad([a3[0], ySkirtA, a3[1]], [b3[0], ySkirtB, b3[1]], [b3[0], yTopB, b3[1]], [a3[0], yTopA, a3[1]], [snx, 0, snz])

      // (d) 亲水压顶步道 stepPad
      const pmx = (a2[0] + b2[0] + a3[0] + b3[0]) * 0.25
      const pmz = (a2[1] + b2[1] + a3[1] + b3[1]) * 0.25
      const subLen = Math.hypot(b3[0] - a3[0], b3[1] - a3[1])
      if (subLen > 0.2) {
        stepPads.push(layout.makeStepPad(pmx, pmz, COPING_W * 0.56, subLen * 0.52, segRotY, (yTopA + yTopB) * 0.5))
      }
    }
    uAccum += segLen
  }

  // 浅水镜面池可涉水通行（无空气墙！下水由 gta-juice.js 触发 GTA 涉水通缉；脚踩池底 surfaceY - 0.14 模拟齐踝浅水）
  const polyColliders = []
  {
    let wMinX = Infinity
    let wMaxX = -Infinity
    let wMinZ = Infinity
    let wMaxZ = -Infinity
    for (const [x, z] of poly) {
      if (x < wMinX) wMinX = x
      if (x > wMaxX) wMaxX = x
      if (z < wMinZ) wMinZ = z
      if (z > wMaxZ) wMaxZ = z
    }
    const bedY = surfaceY - 0.14
    const step = 4.0
    for (let x = wMinX + 2; x <= wMaxX; x += step) {
      for (let z = wMinZ + 2; z <= wMaxZ; z += step) {
        if (pointInPoly(x, z, ring2)) {
          stepPads.push(layout.makeStepPad(x, z, step * 0.54, step * 0.54, 0, bedY))
        }
      }
    }
  }

  /* ---------- 4. 水池北中段白色双峰几何景观雕塑 / 亲水小台（Draw Call 5） ---------- */
  const scCfg = mpCfg.sculpture || {}
  const scX = typeof scCfg.x === 'number' ? scCfg.x : -289.38
  const scZ = typeof scCfg.z === 'number' ? scCfg.z : -183.34
  const scRotY = typeof scCfg.rotY === 'number' ? scCfg.rotY : layout.LANDMARKS.AVENUE.rotY
  buildTwinPeakSculpture(whiteGeos, copingGeos, layout, {
    x: scX,
    z: scZ,
    rotY: scRotY,
    waterSurface: surfaceY
  })

  /* ---------- 5. 图书馆 45° 台阶前与水池周边连片花岗岩硬质广场（Draw Call 6，零裸露绿草） ---------- */
  const ave = layout.LANDMARKS.AVENUE
  const lp = mpCfg.libPlaza || {}
  const lpOrigin = lp.origin || (typeof lp.cx === 'number' ? { x: lp.cx, z: lp.cz } : ave.center)
  const lpRotY = typeof lp.rotY === 'number' ? lp.rotY : ave.rotY
  const lpX0 = lp.x0 ?? lp.lx0 ?? lp.minX ?? 19.2
  const lpX1 = lp.x1 ?? lp.lx1 ?? lp.maxX ?? 76.0
  const lpZ0 = lp.z0 ?? lp.lz0 ?? lp.minZ ?? -52.5
  const lpZ1 = lp.z1 ?? lp.lz1 ?? lp.maxZ ?? 50.0
  const plazaLift = typeof lp.lift === 'number' ? lp.lift : PLAZA_LIFT
  const waterVisualMargin = lp.waterMargin ?? d3 - 0.22 // 视觉石板轻咬压顶石外沿 22cm，彻底消除斜岸锯齿草缝
  const libMargin = lp.libMargin ?? 0.0

  // 排除多边形：兼容外部配置 + 默认 1.018× 图书馆勒脚
  const excludePolys = []
  if (Array.isArray(lp.excludePolys) && lp.excludePolys.length) {
    for (const ep of lp.excludePolys) {
      if (Array.isArray(ep) && ep.length >= 3) excludePolys.push(cleanRing(ep))
    }
  } else {
    excludePolys.push(scalePoly(DEFAULT_LIB_RAW, 1.018))
  }
  if (Array.isArray(lp.libPoly) && lp.libPoly.length >= 3) excludePolys.push(cleanRing(lp.libPoly))
  if (Array.isArray(lp.libraryPoly) && lp.libraryPoly.length >= 3) excludePolys.push(cleanRing(lp.libraryPoly))
  const excludeRects = Array.isArray(lp.excludeRects) ? lp.excludeRects : []
  const excludeFn = typeof lp.excludeFn === 'function' ? lp.excludeFn : null

  // 图书馆 45° 台阶自身占用范围（避免广场石板与 18 级台阶 stepPads 重叠）
  const libGate = layout.LANDMARKS.LIBRARY_GATE
  const libTopHalf = libGate.topLandingDepth / 2
  const libZFoot =
    libTopHalf +
    (libGate.upperSteps - 1) * libGate.treadDepth +
    libGate.midLandingDepth +
    (libGate.lowerSteps - 1) * libGate.treadDepth
  const libCos = Math.cos(libGate.rotY)
  const libSin = Math.sin(libGate.rotY)
  const inLibSteps = (wx, wz) => {
    const dx = wx - libGate.x
    const dz = wz - libGate.z
    const lx = libCos * dx - libSin * dz
    const lz = libSin * dx + libCos * dz
    return Math.abs(lx) <= libGate.width * 0.5 + 0.35 && lz >= -2.2 && lz <= libZFoot - 0.08
  }

  // 国旗走廊 seg1 外缘约束（局部 +X 朝水池侧；石板半宽 SLAB_HALF = 3.575m，广场止步于走廊临池石沿，绝不越过 seg1 外缘）
  const fc = layout.LANDMARKS.FLAG_CORRIDOR
  const fcS1 = fc.seg1
  const fcSlabHalf = fc.width * 0.5 + 0.55 * 0.5 + 0.5
  const fcCos = Math.cos(fcS1.rotY)
  const fcSin = Math.sin(fcS1.rotY)
  const beyondFlagCorridor = (wx, wz) => {
    const dx = wx - fcS1.start.x
    const dz = wz - fcS1.start.z
    const fcX = fcCos * dx - fcSin * dz
    return fcX < fcSlabHalf - 0.45
  }

  // 百万大道自身铺装区（lx <= 19.4, lz ∈ [-47.2, 48.6]），严格避让防止 Z-fighting
  const aveHalf = ave.length * 0.5
  const inAvenuePaving = (lx, lz) => lx < 19.405 && lz >= -aveHalf - 0.05 && lz <= 48.65

  // 校验某点是否位于禁区内（forStepPad=true 时收紧水池与图书馆外缘，确保 stepPad 不压线）
  const isExcludedPoint = (wx, wz, lx, lz, forStepPad = false) => {
    if (inAvenuePaving(lx, lz)) return true
    if (beyondFlagCorridor(wx, wz)) return true
    if (inLibSteps(wx, wz)) return true

    const wLimit = forStepPad ? d3 - 0.02 : waterVisualMargin
    if (pointInPoly(wx, wz, ring2)) return true
    if (polyClearance(wx, wz, poly) < wLimit) return true

    const lLimit = forStepPad ? Math.max(libMargin, 0.12) : libMargin - 0.08
    for (const ep of excludePolys) {
      if (lLimit <= 0) {
        if (pointInPoly(wx, wz, ep)) return true
      } else if (polyClearance(wx, wz, ep) < lLimit) {
        return true
      }
    }

    for (const r of excludeRects) {
      const rx0 = r.x0 ?? r.minX ?? -Infinity
      const rx1 = r.x1 ?? r.maxX ?? Infinity
      const rz0 = r.z0 ?? r.minZ ?? -Infinity
      const rz1 = r.z1 ?? r.maxZ ?? Infinity
      const tx = r.world ? wx : lx
      const tz = r.world ? wz : lz
      if (tx >= rx0 && tx <= rx1 && tz >= rz0 && tz <= rz1) return true
    }
    if (excludeFn && excludeFn(wx, wz, lx, lz)) return true
    return false
  }

  const nx = Math.max(1, Math.round((lpX1 - lpX0) / CELL_SIZE))
  const nz = Math.max(1, Math.round((lpZ1 - lpZ0) / CELL_SIZE))
  const dxCell = (lpX1 - lpX0) / nx
  const dzCell = (lpZ1 - lpZ0) / nz

  const fullGrid = Array.from({ length: nz }, () => new Uint8Array(nx))
  const plazaPos = []
  const plazaUv = []
  const plazaIdx = []
  const plazaSkirtQ = new QuadCollector(2.4, 2.4)
  const accentQ = new QuadCollector(2.4, 2.4)
  let vCursor = 0

  const toW = (lx, lz) => layout.localToWorld(lpOrigin.x, lpOrigin.z, lpRotY, lx, lz)

  const pushPlazaQuad = (xa, xb, za, zb) => {
    const p00 = toW(xa, za)
    const p10 = toW(xb, za)
    const p11 = toW(xb, zb)
    const p01 = toW(xa, zb)
    plazaPos.push(
      p00.x, H(p00.x, p00.z) + plazaLift, p00.z,
      p10.x, H(p10.x, p10.z) + plazaLift, p10.z,
      p11.x, H(p11.x, p11.z) + plazaLift, p11.z,
      p01.x, H(p01.x, p01.z) + plazaLift, p01.z
    )
    plazaUv.push(
      (xa - lpX0) / 2.4, (za - lpZ0) / 2.4,
      (xb - lpX0) / 2.4, (za - lpZ0) / 2.4,
      (xb - lpX0) / 2.4, (zb - lpZ0) / 2.4,
      (xa - lpX0) / 2.4, (zb - lpZ0) / 2.4
    )
    plazaIdx.push(vCursor, vCursor + 3, vCursor + 1, vCursor + 1, vCursor + 3, vCursor + 2)
    vCursor += 4
    return { p00, p10, p11, p01 }
  }

  for (let j = 0; j < nz; j++) {
    const za = lpZ0 + j * dzCell
    const zb = lpZ0 + (j + 1) * dzCell
    const zm = (za + zb) * 0.5
    for (let i = 0; i < nx; i++) {
      const xa = lpX0 + i * dxCell
      const xb = lpX0 + (i + 1) * dxCell
      const xm = (xa + xb) * 0.5

      const p00 = toW(xa, za)
      const p10 = toW(xb, za)
      const p11 = toW(xb, zb)
      const p01 = toW(xa, zb)
      const pm = toW(xm, zm)

      const allFullValid =
        !isExcludedPoint(pm.x, pm.z, xm, zm, true) &&
        !isExcludedPoint(p00.x, p00.z, xa, za, true) &&
        !isExcludedPoint(p10.x, p10.z, xb, za, true) &&
        !isExcludedPoint(p11.x, p11.z, xb, zb, true) &&
        !isExcludedPoint(p01.x, p01.z, xa, zb, true)

      if (allFullValid) {
        fullGrid[j][i] = 1
        pushPlazaQuad(xa, xb, za, zb)

        // R5 风格深灰石材横向分隔带（仅在东北主广场段布置，合批进 copingMat，零新增 draw call）
        if (i % 6 === 2 && zm > 12) {
          const liftA = plazaLift + 0.008
          const q10x = p00.x + (p10.x - p00.x) * 0.35
          const q10z = p00.z + (p10.z - p00.z) * 0.35
          const q11x = p01.x + (p11.x - p01.x) * 0.35
          const q11z = p01.z + (p11.z - p01.z) * 0.35
          accentQ.quad(
            [p00.x, H(p00.x, p00.z) + liftA, p00.z],
            [q10x, H(q10x, q10z) + liftA, q10z],
            [q11x, H(q11x, q11z) + liftA, q11z],
            [p01.x, H(p01.x, p01.z) + liftA, p01.z],
            [0, 1, 0]
          )
        }
        continue
      }

      // 边界格按 0.5m×0.5m 细分，彻底填满斜岸、图书馆西北夹缝与国旗走廊西南边角的残余绿草
      let minSx = Infinity
      let maxSx = -Infinity
      let minSz = Infinity
      let maxSz = -Infinity
      let padHits = 0
      const sdx = dxCell / SUB_DIV
      const sdz = dzCell / SUB_DIV
      for (let sj = 0; sj < SUB_DIV; sj++) {
        const sza = za + sj * sdz
        const szb = sza + sdz
        const szm = (sza + szb) * 0.5
        for (let si = 0; si < SUB_DIV; si++) {
          const sxa = xa + si * sdx
          const sxb = sxa + sdx
          const sxm = (sxa + sxb) * 0.5
          const sp = toW(sxm, szm)
          if (isExcludedPoint(sp.x, sp.z, sxm, szm, false)) continue
          pushPlazaQuad(sxa, sxb, sza, szb)
          if (!isExcludedPoint(sp.x, sp.z, sxm, szm, true)) {
            if (sxa < minSx) minSx = sxa
            if (sxb > maxSx) maxSx = sxb
            if (sza < minSz) minSz = sza
            if (szb > maxSz) maxSz = szb
            padHits++
          }
        }
      }
      if (padHits >= 2) {
        const bmx = (minSx + maxSx) * 0.5
        const bmz = (minSz + maxSz) * 0.5
        const bMid = toW(bmx, bmz)
        if (!isExcludedPoint(bMid.x, bMid.z, bmx, bmz, true)) {
          stepPads.push(
            layout.makeStepPad(bMid.x, bMid.z, (maxSx - minSx) * 0.5, (maxSz - minSz) * 0.5, lpRotY, H(bMid.x, bMid.z) + plazaLift)
          )
        }
      }
    }
  }

  // 外露边缘补落地裙边 + 主网格逐块登记 4m×2m stepPads
  const addSkirtSeg = (wa, wb) => {
    const ya = H(wa.x, wa.z)
    const yb = H(wb.x, wb.z)
    const dx = wb.x - wa.x
    const dz = wb.z - wa.z
    const l = Math.hypot(dx, dz) || 1
    plazaSkirtQ.quad(
      [wa.x, ya + plazaLift, wa.z],
      [wb.x, yb + plazaLift, wb.z],
      [wb.x, yb - 0.48, wb.z],
      [wa.x, ya - 0.48, wa.z],
      [dz / l, 0, -dx / l]
    )
  }

  for (let j = 0; j < nz; j++) {
    const za = lpZ0 + j * dzCell
    const zb = lpZ0 + (j + 1) * dzCell
    const zm = (za + zb) * 0.5
    let i = 0
    while (i < nx) {
      if (!fullGrid[j][i]) {
        i++
        continue
      }
      const xa = lpX0 + i * dxCell
      const xb = lpX0 + (i + 1) * dxCell
      if (j === 0) addSkirtSeg(toW(xa, za), toW(xb, za))
      if (j === nz - 1) addSkirtSeg(toW(xb, zb), toW(xa, zb))
      if (i === nx - 1) addSkirtSeg(toW(xb, za), toW(xb, zb))

      // 优先合并相邻两格为 4m×2m stepPad；孤格保留 2m×2m
      if (i + 1 < nx && fullGrid[j][i + 1]) {
        const xb2 = lpX0 + (i + 2) * dxCell
        if (j === 0) addSkirtSeg(toW(xb, za), toW(xb2, za))
        if (j === nz - 1) addSkirtSeg(toW(xb2, zb), toW(xb, zb))
        if (i + 1 === nx - 1) addSkirtSeg(toW(xb2, za), toW(xb2, zb))

        const mid = toW((xa + xb2) * 0.5, zm)
        stepPads.push(layout.makeStepPad(mid.x, mid.z, dxCell, dzCell * 0.5, lpRotY, H(mid.x, mid.z) + plazaLift))
        i += 2
      } else {
        const mid = toW((xa + xb) * 0.5, zm)
        stepPads.push(layout.makeStepPad(mid.x, mid.z, dxCell * 0.5, dzCell * 0.5, lpRotY, H(mid.x, mid.z) + plazaLift))
        i += 1
      }
    }
  }

  /* ---------- 6. 按材质合批输出（总计 6 个 Mesh / draw calls <= 8） ---------- */
  const pebbleTroughGeo = pebbleQ.toGeometry()
  if (pebbleTroughGeo) pebbleGeos.push(pebbleTroughGeo)
  const pebbleMesh = layout.mergeMaterialGeos(pebbleGeos, pebbleMat, {
    name: 'mirror_pool_pebble_bed',
    castShadow: false,
    receiveShadow: true
  })
  if (pebbleMesh) group.add(pebbleMesh)
  for (const g of pebbleGeos) g.dispose()

  const copingEdgeGeo = copingQ.toGeometry()
  if (copingEdgeGeo) copingGeos.push(copingEdgeGeo)
  const accentGeo = accentQ.toGeometry()
  if (accentGeo) copingGeos.push(accentGeo)
  const copingMesh = layout.mergeMaterialGeos(copingGeos, copingMat, {
    name: 'mirror_pool_granite_coping',
    castShadow: true,
    receiveShadow: true
  })
  if (copingMesh) group.add(copingMesh)
  for (const g of copingGeos) g.dispose()

  const sculptureMesh = layout.mergeMaterialGeos(whiteGeos, whiteSculptureMat, {
    name: 'mirror_pool_sculpture',
    castShadow: true,
    receiveShadow: true
  })
  if (sculptureMesh) group.add(sculptureMesh)
  for (const g of whiteGeos) g.dispose()

  const plazaGeos = []
  if (plazaPos.length) {
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.Float32BufferAttribute(plazaPos, 3))
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(plazaUv, 2))
    pg.setIndex(plazaIdx)
    pg.computeVertexNormals()
    plazaGeos.push(pg)
  }
  const skirtGeo = plazaSkirtQ.toGeometry()
  if (skirtGeo) plazaGeos.push(skirtGeo)
  const plazaMesh = layout.mergeMaterialGeos(plazaGeos, plazaMat, {
    name: 'mirror_pool_lib_plaza',
    castShadow: false,
    receiveShadow: true
  })
  if (plazaMesh) group.add(plazaMesh)
  for (const g of plazaGeos) g.dispose()

  /* ---------- 6.5 水面动态漂浮：港中深紫金皮划艇 + 双头船桨（1 Draw Call，零碰撞风险，紧邻水岸打卡点） ---------- */
  const kayakGroup = new THREE.Group()
  kayakGroup.name = 'mirror_pool_kayak'
  const kayakBaseY = surfaceY + 0.06
  kayakGroup.position.set(-318.2, kayakBaseY, -135.4)
  kayakGroup.rotation.y = (layout?.LANDMARKS?.AVENUE?.rotY || 0) + 0.22
  {
    const kGeos = []
    const addK = (geo, hex) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      geo.dispose()
      if (!g.attributes.normal) g.computeVertexNormals()
      for (const k of Object.keys(g.attributes)) {
        if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
      }
      const c = new THREE.Color(hex)
      const n = g.attributes.position.count
      const cols = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        cols[i * 3] = c.r
        cols[i * 3 + 1] = c.g
        cols[i * 3 + 2] = c.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3))
      kGeos.push(g)
    }

    // 流线型船体（亮皇家紫金艇身 + 尖头船首与船尾）
    const midHull = new THREE.CylinderGeometry(0.37, 0.33, 1.85, 14)
    midHull.rotateX(Math.PI / 2)
    midHull.scale(1.06, 0.58, 1.0)
    midHull.translate(0, 0.10, 0)
    addK(midHull, 0x7d3db8)

    for (const sz of [-1, 1]) {
      const tip = new THREE.ConeGeometry(0.37, 1.22, 14)
      tip.rotateX(sz > 0 ? Math.PI / 2 : -Math.PI / 2)
      tip.scale(1.06, 0.58, 1.0)
      tip.translate(0, 0.11, sz * 1.53)
      addK(tip, sz > 0 ? 0xf6c94c : 0x9452d4)
    }

    // 船身两侧耀金拉花腰线 + 白色船缘饰条
    for (const sx of [-1, 1]) {
      const stripe = new THREE.BoxGeometry(0.036, 0.075, 2.38)
      stripe.translate(sx * 0.365, 0.15, 0)
      addK(stripe, 0xffd257)
      const trim = new THREE.BoxGeometry(0.028, 0.03, 2.05)
      trim.translate(sx * 0.34, 0.21, 0)
      addK(trim, 0xf7f4ec)
    }

    // 黑色座舱围沿 + 暖金靠背
    const rim = new THREE.TorusGeometry(0.31, 0.042, 8, 18)
    rim.rotateX(Math.PI / 2)
    rim.scale(0.86, 1.45, 1.0)
    rim.translate(0, 0.27, -0.05)
    addK(rim, 0x262b36)

    const cockpitWell = new THREE.CylinderGeometry(0.25, 0.23, 0.08, 12)
    cockpitWell.scale(0.86, 1.0, 1.42)
    cockpitWell.translate(0, 0.22, -0.05)
    addK(cockpitWell, 0x343a47)

    const backrest = new THREE.BoxGeometry(0.38, 0.24, 0.065)
    backrest.rotateX(-0.22)
    backrest.translate(0, 0.33, -0.37)
    addK(backrest, 0xf6c94c)

    // 斜搭在座舱上的双头皮划艇船桨（亮金桨叶）
    const shaft = new THREE.CylinderGeometry(0.02, 0.02, 2.45, 8)
    shaft.rotateZ(Math.PI / 2)
    shaft.rotateY(0.35)
    shaft.translate(0, 0.34, 0.14)
    addK(shaft, 0xded9cf)
    for (const s of [-1, 1]) {
      const blade = new THREE.BoxGeometry(0.48, 0.022, 0.165)
      blade.rotateX(s * 0.28)
      blade.rotateY(0.35)
      blade.translate(s * 1.15 * Math.cos(0.35), 0.34, 0.14 - s * 1.15 * Math.sin(0.35))
      addK(blade, 0xffd257)
    }

    // 使用 BufferGeometryUtils.mergeGeometries 完整保留顶点 color 属性（避免 mergeMaterialGeos 剥离 color 变黑）
    const mergedKayak = mergeGeometries(kGeos, false)
    for (const g of kGeos) g.dispose()
    if (mergedKayak) {
      const kayakMesh = new THREE.Mesh(
        mergedKayak,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12 })
      )
      kayakMesh.name = 'mirror_pool_kayak_mesh'
      kayakMesh.castShadow = true
      kayakMesh.receiveShadow = true
      kayakGroup.add(kayakMesh)
    }
  }
  group.add(kayakGroup)

  scene.add(group)

  /* ---------- 7. 帧更新：微涟漪法线贴图缓慢滚动 + 紫金皮划艇轻柔水波起伏 ---------- */
  let kayakTime = 0
  const update = (dt = 0) => {
    if (!Number.isFinite(dt) || dt <= 0) return
    const clamped = Math.min(dt, 0.1)
    rippleNormalTex.offset.x = (rippleNormalTex.offset.x + clamped * 0.014) % 1
    rippleNormalTex.offset.y = (rippleNormalTex.offset.y + clamped * 0.009) % 1
    kayakTime += clamped
    kayakGroup.position.y = kayakBaseY + Math.sin(kayakTime * 1.85) * 0.025
    kayakGroup.rotation.z = Math.sin(kayakTime * 1.35) * 0.036
    kayakGroup.rotation.x = Math.cos(kayakTime * 1.05) * 0.018
  }

  return {
    group,
    stepPads,
    colliders,
    polyColliders,
    interactables: [],
    anchors: [],
    update
  }
}
