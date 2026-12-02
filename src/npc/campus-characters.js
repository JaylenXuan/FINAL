import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { heightAt } from '../campus/world/terrain.js'

/**
 * 校园里的 3D 卡通角色：
 * - 5 个来自同学提供的形象：袋鼠、小恐龙、黄色团子、河马、小牛
 * - 4 个网上常见卡通形象的风格化低模：猪猪侠、熊大、熊二、迪迦
 *
 * 全部用 Three.js 基础几何体拼成，不依赖外部模型文件；
 * 室外沿路线行走，教室内坐在课桌椅上，靠近按 E 可以聊天。
 */

const SPHERE = new THREE.SphereGeometry(1, 30, 20)
const CAPSULE = new THREE.CapsuleGeometry(1, 1, 8, 16)
const CONE = new THREE.ConeGeometry(1, 1, 18)
const BOX = new RoundedBoxGeometry(1, 1, 1, 3, 0.12)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 20)

const mats = new Map()
function mat(color, metalness = 0.02, roughness = 0.82) {
  const key = `${color}|${metalness}|${roughness}`
  if (!mats.has(key)) {
    mats.set(
      key,
      new THREE.MeshStandardMaterial({
        color,
        metalness,
        roughness,
        flatShading: false
      })
    )
  }
  return mats.get(key)
}

function add(parent, geo, color, opts = {}) {
  const m = new THREE.Mesh(geo, opts.material || mat(color, opts.metalness || 0.02, opts.roughness || 0.82))
  m.position.set(opts.x || 0, opts.y || 0, opts.z || 0)
  m.scale.set(opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1)
  m.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0)
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}

function sphere(parent, color, x, y, z, sx, sy, sz, opts = {}) {
  return add(parent, SPHERE, color, { x, y, z, sx, sy, sz, ...opts })
}

function cap(parent, color, x, y, z, sx, sy, sz, opts = {}) {
  return add(parent, CAPSULE, color, { x, y, z, sx, sy, sz, ...opts })
}

function cone(parent, color, x, y, z, sx, sy, sz, opts = {}) {
  return add(parent, CONE, color, { x, y, z, sx, sy, sz, ...opts })
}

function box(parent, color, x, y, z, sx, sy, sz, opts = {}) {
  return add(parent, BOX, color, { x, y, z, sx, sy, sz, ...opts })
}

/* 把同一个动画节点下的基础几何体合并成一个顶点色网格。
 * 每个角色原本有 15-25 个 draw call，9 个角色同时出现会明显拖低帧率；
 * 合并后每个站立角色仍是 5 个可动节点（身体/左右手/左右腿），坐姿角色 1 个。 */
const MERGED_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false,
  roughness: 0.72,
  metalness: 0.02,
  side: THREE.DoubleSide
})

function mergeNode(parent) {
  const meshes = parent.children.filter((c) => c.isMesh && !c.userData.noMerge)
  if (meshes.length < 2) return
  parent.updateMatrixWorld(true)
  const parentInv = new THREE.Matrix4().copy(parent.matrixWorld).invert()
  const geos = []
  for (const m of meshes) {
    let g = m.geometry.clone()
    if (g.index) g = g.toNonIndexed()
    g.clearGroups()
    m.updateMatrixWorld(true)
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(parentInv, m.matrixWorld))
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    const c = m.material.color
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geos.push(g)
  }
  const merged = mergeGeometries(geos, false)
  if (!merged) return
  const mesh = new THREE.Mesh(merged, MERGED_MATERIAL)
  mesh.castShadow = true
  mesh.receiveShadow = true
  for (const m of meshes) parent.remove(m)
  parent.add(mesh)
}

function mergeSeatedFigure(root, body) {
  root.updateMatrixWorld(true)
  const parentInv = new THREE.Matrix4().copy(body.matrixWorld).invert()
  const geos = []
  const meshes = []
  root.traverse((o) => {
    if (o.isMesh && !o.userData.noMerge) meshes.push(o)
  })
  for (const m of meshes) {
    let g = m.geometry.clone()
    if (g.index) g = g.toNonIndexed()
    g.clearGroups()
    m.updateMatrixWorld(true)
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(parentInv, m.matrixWorld))
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    const c = m.material.color
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geos.push(g)
  }
  const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0]
  if (!merged) return
  for (const m of meshes) m.parent?.remove(m)
  const mesh = new THREE.Mesh(merged, MERGED_MATERIAL)
  mesh.castShadow = true
  mesh.receiveShadow = true
  body.add(mesh)
}

/* ------------------------------------------------------------------ */
/* 脸和名牌：给基础体块加一点表情，远看也能认出是谁                    */
/* ------------------------------------------------------------------ */

const faceTextures = new Map()
function faceTexture(d) {
  if (faceTextures.has(d.id)) return faceTextures.get(d.id)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')
  const hex = (n) => '#' + n.toString(16).padStart(6, '0')
  const ell = (x, y, rx, ry, fill) => {
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
  }

  if (d.id === 'ultraman') {
    // 迪迦：棱角眼 + 额头红晶，不画人类嘴
    for (const side of [-1, 1]) {
      g.save()
      g.translate(128 + side * 43, 104)
      g.rotate(side * 0.24)
      g.beginPath()
      g.moveTo(-27, -8)
      g.quadraticCurveTo(0, -22, 27, -4)
      g.lineTo(17, 17)
      g.quadraticCurveTo(0, 25, -17, 17)
      g.closePath()
      g.fillStyle = hex(d.eye)
      g.fill()
      g.strokeStyle = 'rgba(70,56,30,.55)'
      g.lineWidth = 3
      g.stroke()
      g.restore()
    }
    g.beginPath()
    g.moveTo(128, 36)
    g.lineTo(143, 58)
    g.lineTo(128, 72)
    g.lineTo(113, 58)
    g.closePath()
    g.fillStyle = '#d73732'
    g.fill()
  } else {
    const eyeX = [82, 174]
    const eyeY = 108
    for (const x of eyeX) {
      ell(x, eyeY, 27, 32, '#fffdf7')
      ell(x + 1, eyeY + 2, 17, 23, hex(d.iris))
      ell(x + 2, eyeY + 2, 8, 14, '#171417')
      ell(x - 5, eyeY - 9, 6, 8, 'rgba(255,255,255,.9)')
    }
    if (d.id === 'bull' || d.id === 'hippo') {
      g.strokeStyle = '#5b3a20'
      g.lineWidth = 8
      g.lineCap = 'round'
      for (const [x, s] of [[82, -1], [174, 1]]) {
        g.beginPath()
        g.moveTo(x - 23, 70)
        g.quadraticCurveTo(x, 60, x + 23 * s, 70)
        g.stroke()
      }
    }
    if (d.id === 'pighero') {
      // 红色眼罩
      g.fillStyle = 'rgba(190,42,54,.9)'
      g.beginPath()
      g.moveTo(35, 74)
      g.quadraticCurveTo(128, 46, 221, 74)
      g.lineTo(211, 130)
      g.quadraticCurveTo(128, 114, 45, 130)
      g.closePath()
      g.fill()
    }
    // 鼻子/嘴：二维表情只负责神态，立体口鼻仍保留
    if (d.id === 'pighero') {
      ell(128, 164, 38, 26, '#ffb6c8')
      ell(113, 163, 6, 10, '#8f3b4b')
      ell(143, 163, 6, 10, '#8f3b4b')
    } else if (d.id !== 'blob') {
      ell(128, 155, d.id === 'hippo' ? 30 : 23, d.id === 'hippo' ? 18 : 16, hex(d.nose))
    }
    g.strokeStyle = '#4a2d25'
    g.lineWidth = 5
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(103, 188)
    g.quadraticCurveTo(128, 204, 153, 188)
    g.stroke()
    if (d.id === 'kangaroo' || d.id === 'pighero') {
      g.fillStyle = 'rgba(255,150,150,.22)'
      ell(54, 155, 16, 10, g.fillStyle)
      ell(202, 155, 16, 10, g.fillStyle)
    }
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  faceTextures.set(d.id, tex)
  return tex
}

function addFace(body, d, headY, headZ = 0) {
  const material = new THREE.MeshBasicMaterial({
    map: faceTexture(d),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.48), material)
  mesh.position.set(0, headY + 0.01, headZ + 0.318)
  mesh.renderOrder = 3
  mesh.userData.noMerge = true
  body.add(mesh)
  return mesh
}

const labelTextures = new Map()
function labelTexture(text) {
  if (labelTextures.has(text)) return labelTextures.get(text)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const g = c.getContext('2d')
  g.clearRect(0, 0, c.width, c.height)
  g.fillStyle = 'rgba(18,22,28,.72)'
  g.beginPath()
  g.roundRect(18, 18, 476, 76, 28)
  g.fill()
  g.strokeStyle = 'rgba(255,208,130,.8)'
  g.lineWidth = 3
  g.stroke()
  g.font = 'bold 48px "Microsoft YaHei", "Noto Sans SC", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff4dc'
  g.fillText(text, 256, 58)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  labelTextures.set(text, tex)
  return tex
}

function addLabel(root, text, y) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: labelTexture(text),
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    })
  )
  sprite.position.set(0, y, 0)
  sprite.scale.set(1.15, 0.26, 1)
  sprite.renderOrder = 4
  sprite.userData.noMerge = true
  root.add(sprite)
  return sprite
}

/* ------------------------------------------------------------------ */
/* 角色定义                                                            */
/* ------------------------------------------------------------------ */

const DEFS = [
  {
    id: 'kangaroo',
    name: '袋鼠',
    en: 'Roo',
    body: 0xf2c21b,
    belly: 0xffe5a2,
    head: 0xf6ca25,
    limbs: 0xf0bd18,
    foot: 0xd99b12,
    muzzle: 0xffe7b3,
    nose: 0x5a3724,
    eye: 0xffffff,
    iris: 0x30251e,
    dialogue: [
      { en: 'Roo: This campus is soft under the paws.', zh: '袋鼠：这片校园踩起来软软的。' },
      { en: 'Roo: Want to race to the plaza?', zh: '袋鼠：要比赛跑到广场吗？' }
    ]
  },
  {
    id: 'dino',
    name: '小恐龙',
    en: 'Dino',
    body: 0xf28a2e,
    belly: 0xffe3b0,
    head: 0xf49537,
    limbs: 0xe97d22,
    foot: 0xd46a1d,
    muzzle: 0xffe3b0,
    nose: 0x8f4e24,
    eye: 0xffffff,
    iris: 0x4b8b44,
    dialogue: [
      { en: 'Dino: I am definitely not lost.', zh: '小恐龙：我绝对没有迷路。' },
      { en: 'Dino: Is the lab this way?', zh: '小恐龙：实验室是往这边走吗？' }
    ]
  },
  {
    id: 'blob',
    name: '黄豆团',
    en: 'Blob',
    body: 0xf2cc2e,
    belly: 0xffefb0,
    head: 0xf6d43b,
    limbs: 0xe2b91e,
    foot: 0xd0a817,
    muzzle: 0xffedb2,
    nose: 0x5e4826,
    eye: 0xffffff,
    iris: 0x3f5e43,
    dialogue: [
      { en: 'Blob: I am thinking. Very hard.', zh: '黄豆团：我正在思考，非常用力。' },
      { en: 'Blob: Do not forget to stretch.', zh: '黄豆团：别忘了伸个懒腰。' }
    ]
  },
  {
    id: 'hippo',
    name: '河马',
    en: 'Hippo',
    body: 0xf39a35,
    belly: 0xffd7a0,
    head: 0xf6a33c,
    limbs: 0xe98626,
    foot: 0xc86b1e,
    muzzle: 0xffc58a,
    nose: 0xa45121,
    eye: 0xffffff,
    iris: 0x3a5d3a,
    dialogue: [
      { en: 'Hippo: The music room sounds nice today.', zh: '河马：今天音乐室听起来不错。' },
      { en: 'Hippo: Have you seen my orange pants?', zh: '河马：你看到我的橙色裤子了吗？' }
    ]
  },
  {
    id: 'bull',
    name: '小牛',
    en: 'Bull',
    body: 0xe6a51e,
    belly: 0xf7d37a,
    head: 0xe9aa24,
    limbs: 0xd39114,
    foot: 0x7a4d1e,
    muzzle: 0xf0c98a,
    nose: 0x70401f,
    eye: 0xffffff,
    iris: 0x2f251c,
    dialogue: [
      { en: 'Bull: Keep moving, the demo starts soon.', zh: '小牛：继续走，演示快开始了。' },
      { en: 'Bull: The grass here is excellent.', zh: '小牛：这里的草地很不错。' }
    ]
  },
  {
    id: 'pighero',
    name: '猪猪侠',
    en: 'Pig Hero',
    body: 0xf06a8a,
    belly: 0xffc2d1,
    head: 0xf47c98,
    limbs: 0xe55b7c,
    foot: 0x8e3d3b,
    muzzle: 0xffc1ce,
    nose: 0xc24b62,
    eye: 0xffffff,
    iris: 0x2b2b33,
    dialogue: [
      { en: 'Pig Hero: Reporting for campus patrol!', zh: '猪猪侠：猪猪侠，前来巡逻！' },
      { en: 'Pig Hero: Trouble? I am on it.', zh: '猪猪侠：有麻烦？交给我。' }
    ]
  },
  {
    id: 'bearA',
    name: '熊大',
    en: 'Bear A',
    body: 0x8a5a35,
    belly: 0xd9ab78,
    head: 0x95613a,
    limbs: 0x74492b,
    foot: 0x4d2e1b,
    muzzle: 0xd7b185,
    nose: 0x3a2419,
    eye: 0xffffff,
    iris: 0x2d241b,
    dialogue: [
      { en: 'Bear A: Protect the forest. Protect the campus.', zh: '熊大：保护森林，也保护校园。' },
      { en: 'Bear A: No running near the classrooms.', zh: '熊大：教室附近别乱跑。' }
    ]
  },
  {
    id: 'bearB',
    name: '熊二',
    en: 'Bear B',
    body: 0xb47b45,
    belly: 0xe7c08d,
    head: 0xbf834b,
    limbs: 0x9a6236,
    foot: 0x5b3b22,
    muzzle: 0xe2c39b,
    nose: 0x3d271c,
    eye: 0xffffff,
    iris: 0x2d241b,
    dialogue: [
      { en: 'Bear B: Honey... do we have honey?', zh: '熊二：蜂蜜……我们有蜂蜜吗？' },
      { en: 'Bear B: The trees look tasty today.', zh: '熊二：今天的树看起来很好吃。' }
    ]
  },
  {
    id: 'ultraman',
    name: '迪迦',
    en: 'Tiga',
    body: 0xd6dde7,
    belly: 0xf4f6f9,
    head: 0xe2e7ee,
    limbs: 0xc3cbd7,
    foot: 0xd3342e,
    muzzle: 0xd9e2ef,
    nose: 0x6e7990,
    eye: 0xfff2a6,
    iris: 0xffe070,
    dialogue: [
      { en: 'Tiga: The light still connects us.', zh: '迪迦：光的纽带，不会断。' },
      { en: 'Tiga: Stay calm. I will cover the exit.', zh: '迪迦：保持冷静，我来守住出口。' }
    ]
  }
]

const DEF_BY_ID = new Map(DEFS.map((d) => [d.id, d]))

// 行走角色略微不同的身高，避免一排人像复制粘贴
const WALK_SCALE = {
  kangaroo: 0.98,
  dino: 0.82,
  blob: 0.86,
  hippo: 0.94,
  bull: 1.04,
  pighero: 1,
  bearA: 1.06,
  bearB: 1.01,
  ultraman: 1.12
}

/* ------------------------------------------------------------------ */
/* 低模角色构造                                                        */
/* ------------------------------------------------------------------ */

function addEyes(body, d, headY, headZ = 0) {
  for (const side of [-1, 1]) {
    const x = side * 0.11
    sphere(body, 0xffffff, x, headY + 0.035, headZ + 0.265, 0.075, 0.085, 0.05)
    sphere(body, d.iris, x, headY + 0.035, headZ + 0.305, 0.037, 0.047, 0.025)
    sphere(body, 0x161616, x, headY + 0.04, headZ + 0.326, 0.016, 0.021, 0.012)
  }
}

function addMuzzle(body, d, headY, headZ = 0) {
  sphere(body, d.muzzle, 0, headY - 0.1, headZ + 0.245, 0.18, 0.12, 0.12)
  sphere(body, d.nose, 0, headY - 0.075, headZ + 0.35, 0.075, 0.055, 0.045)
}

function addEars(body, d, headY) {
  for (const side of [-1, 1]) {
    sphere(body, d.head, side * 0.235, headY + 0.19, -0.015, 0.09, 0.11, 0.06)
    sphere(body, d.belly, side * 0.235, headY + 0.19, 0.01, 0.045, 0.06, 0.03)
  }
}

function addArms(root, d, seated) {
  const armL = new THREE.Group()
  const armR = new THREE.Group()
  const shoulderY = seated ? 0.82 : 1.08
  armL.position.set(-0.37, shoulderY, 0)
  armR.position.set(0.37, shoulderY, 0)
  for (const [g, side] of [[armL, -1], [armR, 1]]) {
    cap(g, d.limbs, 0, -0.18, 0, 0.095, 0.17, 0.095, { rz: side * 0.06 })
    sphere(g, d.head, 0, -0.37, 0.03, 0.11, 0.1, 0.1)
    root.add(g)
  }
  if (seated) {
    armL.rotation.x = -0.55
    armR.rotation.x = -0.55
    armL.rotation.z = -0.12
    armR.rotation.z = 0.12
  }
  return { armL, armR }
}

function addStandingLegs(root, d) {
  const legL = new THREE.Group()
  const legR = new THREE.Group()
  legL.position.set(-0.17, 0.61, 0)
  legR.position.set(0.17, 0.61, 0)
  for (const g of [legL, legR]) {
    cap(g, d.limbs, 0, -0.22, 0, 0.11, 0.2, 0.11)
    sphere(g, d.foot, 0, -0.56, 0.09, 0.15, 0.09, 0.2)
    root.add(g)
  }
  return { legL, legR }
}

function addSeatedLegs(root, d) {
  // 角色根节点旋转 PI 后，本地 +Z 才是黑板/课桌方向；膝盖和脚要伸向课桌
  for (const side of [-1, 1]) {
    const x = side * 0.17
    cap(root, d.limbs, x, 0.46, 0.19, 0.115, 0.17, 0.115, { rx: Math.PI / 2 })
    cap(root, d.limbs, x, 0.24, 0.38, 0.095, 0.16, 0.095)
    sphere(root, d.foot, x, 0.06, 0.46, 0.14, 0.07, 0.2)
  }
}

function addSeatedChair(root) {
  // 给坐姿角色补一把同款深色椅子，避免身体挡住课堂原有的椅子后看起来像站着
  const chair = new THREE.Group()
  box(chair, 0x24272c, 0, 0.43, 0, 0.52, 0.06, 0.46)
  box(chair, 0x24272c, 0, 0.57, -0.29, 0.48, 0.3, 0.06)
  for (const side of [-1, 1]) {
    box(chair, 0x24272c, side * 0.21, 0.2, 0, 0.055, 0.42, 0.4)
  }
  mergeNode(chair)
  root.add(chair)
}

function buildFigure(id, { seated = false } = {}) {
  const d = DEF_BY_ID.get(id) || DEFS[0]
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  // 坐姿把重心降到椅面附近，头和肩也压低，避免看起来像“站在椅子上”
  const headY = seated ? 1.02 : 1.4
  const torsoY = seated ? 0.66 : 0.93
  const s = d.id === 'hippo' ? 1.08 : 1

  // 躯干 + 肚皮
  sphere(body, d.body, 0, torsoY, 0, 0.37 * s, 0.44 * s, 0.29 * s)
  sphere(body, d.belly, 0, torsoY - 0.02, 0.15, 0.22 * s, 0.26 * s, 0.15 * s)
  // 脖子 / 头
  cap(body, d.head, 0, headY - 0.25, 0, 0.15, 0.08, 0.14)
  sphere(body, d.head, 0, headY, 0, 0.31, 0.29, 0.3)

  addFace(body, d, headY)

  const { armL, armR } = addArms(root, d, seated)
  const legs = seated ? { legL: null, legR: null } : addStandingLegs(root, d)
  if (seated) addSeatedLegs(root, d)

  // 角色专属装饰
  if (d.id === 'kangaroo') {
    for (const side of [-1, 1]) {
      cap(body, d.head, side * 0.16, headY + 0.48, -0.02, 0.075, 0.3, 0.06, { rz: side * 0.16 })
      sphere(body, d.belly, side * 0.16, headY + 0.5, 0.02, 0.04, 0.18, 0.03)
    }
    addMuzzle(body, d, headY)
    // 大脚和粗尾巴，袋鼠的辨识度
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.16, 0.05, 0.13, 0.19, 0.09, 0.29)
    cap(body, d.body, 0, 0.65, -0.38, 0.18, 0.34, 0.15, { rx: 1.05 })
    // 粉色内耳、黑鼻头和招牌门牙
    for (const side of [-1, 1]) sphere(body, 0xf0a6b4, side * 0.16, headY + 0.5, 0.035, 0.035, 0.145, 0.025)
    sphere(body, 0x2b2018, 0, headY - 0.05, 0.315, 0.075, 0.045, 0.03)
    for (const side of [-1, 1]) box(body, 0xfbf4e4, side * 0.055, headY - 0.17, 0.325, 0.07, 0.085, 0.028)
  } else if (d.id === 'dino') {
    for (let i = 0; i < 4; i++) {
      cone(body, d.belly, 0, headY + 0.3 - i * 0.16, -0.1 - i * 0.12, 0.075, 0.2, 0.075, { rx: -0.2 })
    }
    cone(body, d.body, 0, 0.58, -0.5, 0.15, 0.48, 0.15, { rx: -0.9 })
    addMuzzle(body, d, headY)
  } else if (d.id === 'blob') {
    // 圆润的黄豆团：没有明显耳朵，手臂短，脚小
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.14, 0.05, 0.12, 0.12, 0.075, 0.16)
    sphere(body, d.body, 0, torsoY + 0.12, -0.02, 0.4, 0.48, 0.33)
    addMuzzle(body, d, headY - 0.02)
  } else if (d.id === 'hippo') {
    // 大嘴巴、小耳朵和头顶小揪揪
    sphere(body, d.muzzle, 0, headY - 0.11, 0.3, 0.27, 0.17, 0.18)
    sphere(body, d.nose, 0, headY - 0.085, 0.45, 0.09, 0.06, 0.04)
    for (const side of [-1, 1]) sphere(body, d.head, side * 0.22, headY + 0.2, -0.02, 0.075, 0.09, 0.045)
    cone(body, d.belly, 0, headY + 0.35, -0.02, 0.06, 0.13, 0.06)
    // 橙色短裤（包住胯部前沿，避免藏进肚皮）
    box(body, 0xe77e22, 0, torsoY - 0.34, 0.06, 0.52, 0.2, 0.48)
  } else if (d.id === 'bull') {
    for (const side of [-1, 1]) {
      cone(body, 0xf0d8a2, side * 0.3, headY + 0.32, 0.02, 0.095, 0.36, 0.095, { rz: side * 0.58, rx: 0.15 })
      sphere(body, d.head, side * 0.25, headY + 0.12, 0, 0.09, 0.11, 0.05)
    }
    addMuzzle(body, d, headY)
    sphere(body, d.body, 0, headY + 0.3, -0.02, 0.2, 0.11, 0.18)
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.16, 0.045, 0.12, 0.18, 0.07, 0.2)
  } else if (d.id === 'pighero') {
    // 猪鼻子、尖耳朵、红色英雄眼罩和小披风
    sphere(body, d.muzzle, 0, headY - 0.1, 0.28, 0.19, 0.12, 0.13)
    for (const side of [-1, 1]) {
      cone(body, d.head, side * 0.22, headY + 0.25, -0.04, 0.09, 0.18, 0.07, { rz: side * 0.35 })
      sphere(body, 0x712f38, side * 0.12, headY + 0.04, 0.285, 0.065, 0.048, 0.03)
    }
    box(body, 0xd93434, 0, headY + 0.03, 0.27, 0.42, 0.045, 0.045)
    // 披风：用一块薄板，双面可见
    const cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xd12b32, roughness: 0.8, side: THREE.DoubleSide })
    )
    cape.position.set(0, torsoY - 0.2, -0.31)
    cape.rotation.y = Math.PI
    cape.rotation.x = -0.12
    cape.castShadow = true
    body.add(cape)
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.16, 0.045, 0.1, 0.16, 0.09, 0.18)
  } else if (d.id === 'bearA' || d.id === 'bearB') {
    addEars(body, d, headY)
    addMuzzle(body, d, headY)
    // 熊大戴一条红围巾，熊二戴黄色围巾（放到胸前，避免被身体球吞掉）
    box(body, d.id === 'bearA' ? 0xd54836 : 0xe4b73a, 0, torsoY + 0.3, 0.24, 0.5, 0.1, 0.16)
    box(body, d.id === 'bearA' ? 0xd54836 : 0xe4b73a, 0.12, torsoY + 0.18, 0.28, 0.12, 0.24, 0.08)
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.14, 0.045, 0.12, 0.16, 0.075, 0.2)
  } else if (d.id === 'ultraman') {
    // 迪迦：银色身体，红色胸甲 V 字、肩甲，蓝色腿环，红色靴子，额头鳍
    const armor = mat(0xd43b32, 0.35, 0.3)
    box(body, 0xd43b32, -0.32, torsoY + 0.3, 0.01, 0.19, 0.075, 0.24, { rz: -0.18, material: armor })
    box(body, 0xd43b32, 0.32, torsoY + 0.3, 0.01, 0.19, 0.075, 0.24, { rz: 0.18, material: armor })
    for (const side of [-1, 1]) {
      box(body, 0xd43b32, side * 0.1, torsoY + 0.05, 0.285, 0.09, 0.31, 0.055, {
        rz: side * 0.42,
        material: armor
      })
      box(body, 0x2f6fb3, side * 0.18, torsoY - 0.3, 0.185, 0.11, 0.23, 0.05)
      sphere(body, 0xd43b32, side * 0.16, 0.05, 0.12, 0.17, 0.085, 0.22)
    }
    // 胸口的彩色计时器
    sphere(body, 0xffe36a, 0, torsoY + 0.08, 0.315, 0.045, 0.06, 0.025)
    // 额头冠鳍，向后上方延伸
    cone(body, 0xd43b32, 0, headY + 0.3, -0.1, 0.04, 0.34, 0.2, {
      rx: -0.42,
      material: armor
    })
    cap(body, 0x8e9bb0, 0, headY - 0.22, 0, 0.15, 0.06, 0.12)
  }

  // 站立/坐姿统一的轻微头身修饰
  sphere(body, d.head, 0, headY + 0.25, -0.2, 0.06, 0.05, 0.05)

  // 合批：站立角色保留 5 个动画节点，坐姿角色整体只保留 1 个网格
  if (seated) {
    mergeSeatedFigure(root, body)
    addSeatedChair(root)
  } else {
    mergeNode(body)
    mergeNode(armL)
    mergeNode(armR)
    mergeNode(legs.legL)
    mergeNode(legs.legR)
  }

  const label = addLabel(root, d.name, seated ? 1.72 : 2.22)

  return {
    root,
    body,
    head: body,
    armL,
    armR,
    legL: legs.legL || null,
    legR: legs.legR || null,
    label,
    seated,
    def: d,
    phase: 0
  }
}

/* ------------------------------------------------------------------ */
/* 控制器                                                              */
/* ------------------------------------------------------------------ */

function makePath(points) {
  let total = 0
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1]
    )
  }
  return { points, total: Math.max(total, 0.01) }
}

// 教室内坐在椅子上的角色：位置对应各教室已有课桌的椅子（桌椅由 props.js 的 desk 生成）
const SEATED = {
  // 坐标对应 props.js 的 desk 椅子（desk 局部 z+0.56），坐在后排更不挡镜头
  classroom: [
    { id: 'kangaroo', x: -1.1, z: -0.54 },
    { id: 'dino', x: 1.1, z: -0.54 }
  ],
  classroom_2: [{ id: 'blob', x: -2.6, z: -0.64 }],
  classroom_3: [{ id: 'hippo', x: -2.5, z: -0.64 }],
  classroom_4: [{ id: 'bull', x: 2.5, z: -0.64 }],
  classroom_5: [{ id: 'pighero', x: -3.2, z: 2.66 }],
  // 音乐室只有靠后两排课桌；原先的 z=-0.94 是空位，熊大会和 01 班三人组互相穿插。
  classroom_6: [{ id: 'bearA', x: -3.2, z: 2.66 }],
  classroom_7: [{ id: 'bearB', x: 3, z: -0.84 }],
  classroom_8: [{ id: 'ultraman', x: 0, z: -0.84 }]
}

export class CampusCharacters {
  constructor({ scene, world, player, bits, state, ui, audio, rooms, classEntrance }) {
    this.scene = scene
    this.world = world
    this.player = player
    this.bits = bits
    this.state = state
    this.ui = ui
    this.audio = audio
    this.rooms = rooms || []
    this.roomById = new Map(this.rooms.map((r) => [r.id, r]))
    this.walkers = []
    this.seated = []
    this.talk = null
    this.talkTimer = 0
    this.nearest = null
    this.canTalk = false
    this.elapsed = 0

    this.campus = world.anchors.get('a_campus')
    const ce = classEntrance?.pos
    // 沿校园道路的折线，不是围着门口绕圈；角色走到端点会掉头。
    this.routes = [
      makePath([
        [-198, -117],
        [-176, -116],
        [-154, -116],
        [-132, -116],
        [-108, -118]
      ]),
      makePath([
        [-112, -128],
        [-102, -139],
        [-93, -151],
        [-86, -163],
        [-80, -174]
      ]),
      makePath([
        [-250, -101],
        [-222, -103],
        [-194, -106],
        [-168, -109],
        [-146, -112],
        [-124, -116]
      ]),
      makePath([
        [-470, -98],
        [-438, -100],
        [-405, -104],
        [-372, -108],
        [-340, -112]
      ]),
      ce
        ? makePath([
            [ce.x - 72, ce.z + 5],
            [ce.x - 49, ce.z + 4],
            [ce.x - 26, ce.z + 2],
            [ce.x - 3, ce.z + 0],
            [ce.x + 22, ce.z - 1]
          ])
        : makePath([
            [-230, -110],
            [-200, -108],
            [-170, -106],
            [-140, -108]
          ])
    ]

    this._buildWalkers()
    this._buildSeated()
  }

  _buildWalkers() {
    // 同一个人物放多份，沿几条真实道路来回走，而不是围着出生点绕小圈。
    // 教学楼 B 正面 / 东侧 / 北侧都有，校园中心也有一组，开局和去教室路上都能遇到。
    const plan = [
      ['kangaroo', 3, [0, 2, 3]],
      ['dino', 3, [0, 4, 3]],
      ['blob', 3, [0, 2, 3]],
      ['hippo', 3, [2, 0, 3]],
      ['bull', 3, [0, 4, 3]],
      ['pighero', 2, [0, 4]],
      ['bearA', 2, [0, 4]],
      ['bearB', 2, [0, 4]],
      ['ultraman', 2, [0, 4]]
    ]
    const onlineOrder = ['pighero', 'bearA', 'bearB', 'ultraman']
    let serial = 0
    for (const [id, count, routeIds] of plan) {
      const def = DEF_BY_ID.get(id)
      for (let copy = 0; copy < count; copy++) {
        const model = buildFigure(id, { seated: false })
        model.root.scale.setScalar((WALK_SCALE[id] ?? 1) * 0.94)
        const route = this.routes[routeIds[copy % routeIds.length]] || this.routes[0]
        // 网上角色第一只放到 B 楼正门前、玩家出生点附近，保证开局就能看见并找到
        const showNearStart = onlineOrder.includes(id) && copy === 0
        const walker = {
          ...model,
          id,
          def,
          path: route,
          progress: showNearStart
            ? 0.565 + onlineOrder.indexOf(id) * 0.045
            : (serial * 0.173 + copy * 0.11 + 0.04) % 1,
          dir: (serial + copy) % 2 ? -1 : 1,
          lane: ((serial % 3) - 1) * 0.72,
          speed: 0.58 + ((serial * 7) % 5) * 0.055,
          walkPhase: serial * 0.9,
          root: model.root
        }
        this.scene.add(walker.root)
        this._placeWalker(walker)
        this.walkers.push(walker)
        serial++
      }
    }
  }

  _buildSeated() {
    for (const room of this.rooms) {
      const seats = SEATED[room.id] || []
      const [ox, oy, oz] = room.origin
      for (const seat of seats) {
        const model = buildFigure(seat.id, { seated: true })
        model.root.position.set(ox + seat.x, oy, oz + seat.z)
        model.root.rotation.y = Math.PI // 面向黑板/-Z，椅背在 +Z
        model.root.visible = false
        this.scene.add(model.root)
        this.seated.push({
          ...model,
          id: seat.id,
          def: DEF_BY_ID.get(seat.id),
          roomId: room.id,
          root: model.root,
          seated: true
        })
      }
    }
  }

  _placeWalker(w) {
    const points = w.path.points
    const n = points.length
    const t = Math.max(0, Math.min(1, w.progress))
    const f = t * (n - 1)
    const i = Math.min(n - 2, Math.floor(f))
    const frac = f - i
    const a = points[i]
    const b = points[i + 1]
    let dx = b[0] - a[0]
    let dz = b[1] - a[1]
    const len = Math.hypot(dx, dz) || 1
    dx /= len
    dz /= len
    // 平行站位：让同一条路上的多个人错开，不叠成一坨
    const lane = w.lane || 0
    const x = a[0] + (b[0] - a[0]) * frac - dz * lane
    const z = a[1] + (b[1] - a[1]) * frac + dx * lane
    const y = heightAt(x, z)
    w.root.position.set(x, y + 0.025, z)
    const heading = Math.atan2(dx, dz) + (w.dir < 0 ? Math.PI : 0)
    w.root.rotation.y = heading
  }

  _animateWalker(w, dt, moving) {
    w.walkPhase += dt * (moving ? 8.2 : 2.2)
    const s = Math.sin(w.walkPhase)
    if (w.legL) w.legL.rotation.x = moving ? s * 0.7 : 0
    if (w.legR) w.legR.rotation.x = moving ? -s * 0.7 : 0
    if (w.armL) w.armL.rotation.x = moving ? -s * 0.5 : 0
    if (w.armR) w.armR.rotation.x = moving ? s * 0.5 : 0
    w.body.position.y = moving ? Math.abs(s) * 0.035 : Math.sin(w.walkPhase) * 0.012
  }

  _animateSeated(s, dt) {
    s.phase += dt * 1.4
    s.body.position.y = Math.sin(s.phase + s.root.position.x) * 0.008
  }

  _refreshCanTalk() {
    this.canTalk =
      this.state.is('Play') &&
      !this.bits.questionOpen &&
      this.bits.getPhase('phone_walk') !== 'chase'
    return this.canTalk
  }

  _labelVisible(c) {
    const dx = c.root.position.x - this.player.pos.x
    const dz = c.root.position.z - this.player.pos.z
    const d2 = dx * dx + dz * dz
    return d2 > 6.25 && d2 < 900
  }

  _syncVisibility() {
    const outdoor = this.player.zone === 'outdoor'
    for (const w of this.walkers) {
      w.root.visible = outdoor
      if (w.label) w.label.visible = outdoor && this._labelVisible(w)
    }
    for (const s of this.seated) {
      s.root.visible = s.roomId === this.player.zone
      if (s.label) s.label.visible = s.root.visible && this._labelVisible(s)
    }
  }

  _findNearest() {
    if (!this.canTalk) return null
    let best = null
    let bestD = 2.6 * 2.6
    const visible = this.player.zone === 'outdoor' ? this.walkers : this.seated.filter((s) => s.roomId === this.player.zone)
    for (const c of visible) {
      const dx = c.root.position.x - this.player.pos.x
      const dz = c.root.position.z - this.player.pos.z
      const d = dx * dx + dz * dz
      if (d < bestD) {
        bestD = d
        best = c
      }
    }
    return best
  }

  _lineFor(c) {
    const lines = c.def?.dialogue || []
    if (!lines.length) return null
    c.lineIndex = (c.lineIndex || 0) % lines.length
    const line = lines[c.lineIndex]
    c.lineIndex = (c.lineIndex + 1) % lines.length
    return line
  }

  _startTalk(c) {
    this.talk = c
    this.talkTimer = 4.5
    this.audio.select()
    const line = this._lineFor(c)
    if (line) {
      this.ui.subtitle(
        {
          en: `${c.def.en}: ${line.en.replace(`${c.def.en}: `, '')}`,
          zh: `${c.def.name}：${line.zh.replace(`${c.def.name}：`, '')}`
        },
        3
      )
    }
    if (c.seated) {
      const a = Math.atan2(this.player.pos.x - c.root.position.x, this.player.pos.z - c.root.position.z)
      c.body.rotation.y = a - c.root.rotation.y
    } else {
      c.root.rotation.y = Math.atan2(this.player.pos.x - c.root.position.x, this.player.pos.z - c.root.position.z)
    }
  }

  endTalk() {
    if (this.talk?.seated) this.talk.body.rotation.y = 0
    this.talk = null
    this.talkTimer = 0
  }

  tryTalk() {
    this._refreshCanTalk()
    if (!this.canTalk) return false
    if (this.talk) {
      this.endTalk()
      return true
    }
    if (!this.nearest) return false
    this._startTalk(this.nearest)
    return true
  }

  promptText() {
    if (!this._refreshCanTalk()) return ''
    if (this.talk) return 'End'
    return this.nearest ? 'Talk' : ''
  }

  update(dt, camera) {
    this.elapsed += dt
    this._syncVisibility()
    this._refreshCanTalk()

    if (this.player.zone === 'outdoor') {
      for (const w of this.walkers) {
        const moving = !(this.talk === w)
        if (moving) {
          w.progress += (w.dir * w.speed * dt) / w.path.total
          if (w.progress >= 1) {
            w.progress = 1
            w.dir = -1
          } else if (w.progress <= 0) {
            w.progress = 0
            w.dir = 1
          }
          this._placeWalker(w)
        }
        this._animateWalker(w, dt, moving)
      }
    }

    for (const s of this.seated) {
      if (s.root.visible) this._animateSeated(s, dt)
    }

    this.nearest = this._findNearest()
    if (this.talk) {
      this.talkTimer -= dt
      const dx = this.talk.root.position.x - this.player.pos.x
      const dz = this.talk.root.position.z - this.player.pos.z
      if (!this.canTalk || this.talkTimer <= 0 || dx * dx + dz * dz > 3.5 * 3.5) this.endTalk()
    }
  }
}
