import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 教学楼墙上的经典木牌：深红木板 + 青绿行草刻字「走路不看手机」。
 *
 * 贴图优先级：
 *   1. /textures/plaque-walk-phone.jpg —— 由 scripts/make-plaque-texture.py 从
 *      docs/reference/R9-plaque-walk-phone.jpg 透视拉直、裁切成的实拍牌面（真实木纹 + 刻字）；
 *   2. 加载失败时自动回退到程序化 CanvasTexture（同一套深红木纹 + 手写体刻字）。
 *
 * 造型：四边深红倒角边框 + 顶底隐形固定件（贴墙金属挂件，不挡牌面）。
 * 每个牌子 4 个 draw call：板体 / 牌面 / 边框 / 固定件。
 */

const DEFAULT_TEXT = '走路不看手机'
const WOOD_W = 256
const WOOD_H = 1024

/* ---------------- 实拍牌面（全局共享一次加载） ---------------- */
const PHOTO_URL = '/textures/plaque-walk-phone.jpg'
let photoTex = null
let photoState = 'idle' // idle | loading | ready | failed
const photoWatchers = []

function fetchPhotoTexture() {
  if (photoState === 'ready') return photoTex
  if (photoState !== 'idle') return null
  if (typeof THREE.TextureLoader !== 'function') {
    photoState = 'failed'
    return null
  }
  photoState = 'loading'
  const loader = new THREE.TextureLoader()
  loader.load(
    PHOTO_URL,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
      photoTex = tex
      photoState = 'ready'
      for (const fn of photoWatchers.splice(0)) fn(tex)
    },
    undefined,
    () => {
      photoState = 'failed'
      photoWatchers.length = 0
    }
  )
  return null
}

/* ---------------- 程序化回退贴图 ---------------- */
function woodTexture() {
  const c = document.createElement('canvas')
  c.width = WOOD_W
  c.height = WOOD_H
  const x = c.getContext('2d')
  x.fillStyle = '#6b2d20'
  x.fillRect(0, 0, c.width, c.height)
  let seed = 7
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  for (let i = 0; i < 90; i++) {
    const px = rnd() * c.width
    const w = 1 + rnd() * 3
    const a = 0.05 + rnd() * 0.12
    x.fillStyle = rnd() > 0.5 ? `rgba(40,12,8,${a})` : `rgba(160,84,52,${a * 0.8})`
    x.fillRect(px, 0, w, c.height)
  }
  for (let i = 0; i < 7; i++) {
    const px = rnd() * c.width
    const py = rnd() * c.height
    x.strokeStyle = 'rgba(38,10,6,.35)'
    x.lineWidth = 3
    x.beginPath()
    x.ellipse(px, py, 10 + rnd() * 16, 26 + rnd() * 40, 0, 0, Math.PI * 2)
    x.stroke()
  }
  const g = x.createLinearGradient(0, 0, c.width, 0)
  g.addColorStop(0, 'rgba(20,6,4,.45)')
  g.addColorStop(0.12, 'rgba(20,6,4,0)')
  g.addColorStop(0.88, 'rgba(20,6,4,0)')
  g.addColorStop(1, 'rgba(20,6,4,.45)')
  x.fillStyle = g
  x.fillRect(0, 0, c.width, c.height)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function textTexture(text) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 1024
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '700 128px "STXingkai", "STHupo", "LiSu", "STKaiti", "KaiTi", "Microsoft YaHei", serif'
  const chars = [...text]
  const top = 100
  const step = (c.height - top * 2) / Math.max(1, chars.length - 1)
  chars.forEach((ch, i) => {
    const py = top + step * i
    x.save()
    x.translate(128, py)
    x.rotate((i % 2 === 0 ? -1 : 1) * 0.045)
    x.fillStyle = 'rgba(12,54,46,.9)'
    x.fillText(ch, 5, 5)
    x.fillStyle = '#2f9a86'
    x.fillText(ch, 0, 0)
    x.fillStyle = 'rgba(160,230,210,.28)'
    x.fillText(ch, -2, -2)
    x.restore()
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/* ---------------- 共享材质（同材质合批，多块木牌也不额外增加 draw call） ---------------- */
const shared = { wood: null, text: null, frameMat: null, fittingMat: null }

function sharedWood() {
  if (!shared.wood) shared.wood = woodTexture()
  return shared.wood
}

function sharedText() {
  if (!shared.text) shared.text = textTexture(DEFAULT_TEXT)
  return shared.text
}

function frameMaterial() {
  if (!shared.frameMat) {
    shared.frameMat = new THREE.MeshStandardMaterial({ color: 0x4a1710, roughness: 0.62, metalness: 0.08 })
  }
  return shared.frameMat
}

function fittingMaterial() {
  if (!shared.fittingMat) {
    shared.fittingMat = new THREE.MeshStandardMaterial({ color: 0x2a2724, metalness: 0.55, roughness: 0.45 })
  }
  return shared.fittingMat
}

/** 合并几何（只保 position/normal/uv），避免为边框/螺钉单独增加 draw call */
function mergeSimple(geos) {
  const clean = []
  for (const raw of geos) {
    if (!raw) continue
    const g = raw.index ? raw.toNonIndexed() : raw
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
    }
    clean.push(g)
  }
  const merged = mergeGeometries(clean, false)
  return merged
}

/**
 * 在墙面上挂一块「走路不看手机」木牌。
 * 签名与旧版完全兼容：createWallPlaque(scene, { x, y, z, rotY, text, w, h })
 */
export function createWallPlaque(scene, { x, y, z, rotY = 0, text = DEFAULT_TEXT, w = 0.62, h = 2.25 }) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = rotY
  g.name = 'wall_plaque'

  const depth = 0.07

  // 板体（侧面与背面）：程序化深红木纹
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, depth),
    new THREE.MeshStandardMaterial({ map: sharedWood(), roughness: 0.72 })
  )
  board.castShadow = true
  board.receiveShadow = true
  g.add(board)

  // 牌面：优先实拍贴图；自定义文字或加载失败时用 Canvas 刻字
  const usePhoto = text === DEFAULT_TEXT
  const faceMat = new THREE.MeshStandardMaterial({
    map: usePhoto ? sharedText() : textTexture(text),
    transparent: true,
    depthWrite: false,
    roughness: 0.66
  })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, h * 0.96), faceMat)
  face.position.z = depth / 2 + 0.002
  g.add(face)

  if (usePhoto) {
    const applyPhoto = (tex) => {
      faceMat.map = tex
      faceMat.transparent = false
      faceMat.depthWrite = true
      faceMat.needsUpdate = true
    }
    const ready = fetchPhotoTexture()
    if (ready) applyPhoto(ready)
    else if (photoState === 'loading' || photoState === 'idle') photoWatchers.push(applyPhoto)
  }

  // 四边深红倒角边框：外压条 + 内暗线，做出斜切质感
  const frameGeos = []
  const fw = 0.052
  const fz = depth / 2 + 0.012
  const bar = (bw, bh, bx, by, bd = 0.028) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd)
    geo.translate(bx, by, fz)
    frameGeos.push(geo)
  }
  bar(w + 0.006, fw, 0, h / 2 - fw / 2)
  bar(w + 0.006, fw, 0, -h / 2 + fw / 2)
  bar(fw, h - fw * 2, -w / 2 + fw / 2, 0)
  bar(fw, h - fw * 2, w / 2 - fw / 2, 0)
  const inner = 0.016
  bar(w - fw * 2, inner, 0, h / 2 - fw - inner / 2, 0.014)
  bar(w - fw * 2, inner, 0, -h / 2 + fw + inner / 2, 0.014)
  bar(inner, h - fw * 2, -w / 2 + fw + inner / 2, 0, 0.014)
  bar(inner, h - fw * 2, w / 2 - fw - inner / 2, 0, 0.014)
  const frame = new THREE.Mesh(mergeSimple(frameGeos), frameMaterial())
  frame.castShadow = true
  g.add(frame)

  // 顶底隐形固定件：贴墙金属挂件（在板背面，不挡牌面）+ 四角螺钉
  const fitGeos = []
  for (const sy of [-1, 1]) {
    const bracket = new THREE.BoxGeometry(w * 0.34, 0.055, 0.05)
    bracket.translate(0, sy * (h / 2 - 0.09), -depth / 2 - 0.024)
    fitGeos.push(bracket)
    const plateBolt = new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6)
    plateBolt.rotateX(Math.PI / 2)
    plateBolt.translate(0, sy * (h / 2 - 0.09), -depth / 2 - 0.052)
    fitGeos.push(plateBolt)
  }
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const screw = new THREE.CylinderGeometry(0.016, 0.016, 0.018, 8)
      screw.rotateX(Math.PI / 2)
      screw.translate(sx * (w / 2 - 0.052), sy * (h / 2 - 0.06), depth / 2 + 0.028)
      fitGeos.push(screw)
    }
  }
  const fittings = new THREE.Mesh(mergeSimple(fitGeos), fittingMaterial())
  fittings.castShadow = false
  g.add(fittings)

  scene.add(g)
  return g
}
