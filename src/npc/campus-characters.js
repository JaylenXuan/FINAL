import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { heightAt } from '../campus/world/terrain.js'

/**
 * 校园里的 3D 卡通角色：
 * - 5 个来自同学提供的形象：袋鼠、小恐龙、黄色团子、河马、小牛
 * - 4 个网上常见卡通形象的风格化低模：猪猪侠、熊大、熊二、迪迦
 *
 * 全部用 Three.js 基础几何体拼成，不依赖外部模型文件；
 * 室外沿路线行走，教室内坐在课桌椅上，靠近按 E 可以聊天。
 */

const SPHERE = new THREE.SphereGeometry(1, 14, 10)
const CAPSULE = new THREE.CapsuleGeometry(1, 1, 4, 8)
const CONE = new THREE.ConeGeometry(1, 1, 8)
const BOX = new THREE.BoxGeometry(1, 1, 1)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10)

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
        flatShading: true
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
  flatShading: true,
  roughness: 0.82,
  metalness: 0.02,
  side: THREE.DoubleSide
})

function mergeNode(parent) {
  const meshes = parent.children.filter((c) => c.isMesh)
  if (meshes.length < 2) return
  parent.updateMatrixWorld(true)
  const parentInv = new THREE.Matrix4().copy(parent.matrixWorld).invert()
  const geos = []
  for (const m of meshes) {
    const g = m.geometry.clone()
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
    if (o.isMesh) meshes.push(o)
  })
  for (const m of meshes) {
    const g = m.geometry.clone()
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
    body: 0xd8dde6,
    belly: 0xeef1f6,
    head: 0xc9d7e5,
    limbs: 0xc4cbd7,
    foot: 0x8f9aac,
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

  const eyesHeadZ = 0
  if (d.id !== 'ultraman') addEyes(body, d, headY, eyesHeadZ)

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
    // 橙色短裤
    box(body, 0xe77e22, 0, torsoY - 0.35, 0.02, 0.48, 0.18, 0.38)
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
    // 熊大戴一条红围巾，熊二戴黄色围巾
    box(body, d.id === 'bearA' ? 0xd54836 : 0xe4b73a, 0, torsoY + 0.34, 0.02, 0.44, 0.09, 0.35)
    for (const side of [-1, 1]) sphere(body, d.foot, side * 0.14, 0.045, 0.12, 0.16, 0.075, 0.2)
  } else if (d.id === 'ultraman') {
    // 银色身体 + 红色胸甲 / 手臂、蓝色腿、头部鳍
    box(body, 0xd43b32, 0, torsoY + 0.02, 0.22, 0.42, 0.34, 0.1, { material: mat(0xd43b32, 0.3, 0.35) })
    box(body, 0x2f6fb3, 0, torsoY - 0.3, 0.16, 0.4, 0.2, 0.16)
    for (const side of [-1, 1]) {
      box(body, 0xd43b32, side * 0.2, torsoY, 0.22, 0.12, 0.28, 0.08)
      sphere(body, 0xffec8c, side * 0.115, headY + 0.06, 0.26, 0.07, 0.085, 0.05)
      sphere(body, 0x3b2a17, side * 0.115, headY + 0.06, 0.305, 0.025, 0.03, 0.02)
    }
    cone(body, 0xd43b32, 0, headY + 0.36, -0.02, 0.075, 0.22, 0.055, { rx: 0.05 })
    cap(body, 0x8e9bb0, 0, headY - 0.2, 0, 0.16, 0.06, 0.13)
    for (const side of [-1, 1]) sphere(body, 0xd43b32, side * 0.15, 0.045, 0.12, 0.16, 0.075, 0.2)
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

  return {
    root,
    body,
    head: body,
    armL,
    armR,
    legL: legs.legL || null,
    legR: legs.legR || null,
    seated,
    def: d,
    phase: 0
  }
}

/* ------------------------------------------------------------------ */
/* 控制器                                                              */
/* ------------------------------------------------------------------ */

function makeLoop(cx, cz, rx, rz, n = 14) {
  const pts = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    pts.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz])
  }
  return pts
}

function loopLength(pts) {
  let total = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    total += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return total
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
  classroom_6: [{ id: 'bearA', x: -3.2, z: -0.94 }],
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
    this.routeA = makeLoop(
      this.campus?.pos.x ?? -414,
      this.campus?.pos.z ?? -109,
      11,
      8,
      16
    )
    const ce = classEntrance?.pos
    this.routeB = ce
      ? makeLoop(ce.x, ce.z - 3.8, 6.6, 2.2, 12)
      : makeLoop(-141.7, -117, 7, 2.5, 12)

    this._buildWalkers()
    this._buildSeated()
  }

  _buildWalkers() {
    // 同学给的 5 个形象优先放在教学楼 B 门口，开局就能看到；网上灵感角色放在校园中心
    const routes = [this.routeB, this.routeB, this.routeB, this.routeB, this.routeB, this.routeA, this.routeA, this.routeA, this.routeA]
    DEFS.forEach((def, i) => {
      const model = buildFigure(def.id, { seated: false })
      model.root.scale.setScalar(WALK_SCALE[def.id] ?? 1)
      const route = routes[i] || this.routeB
      const walker = {
        ...model,
        id: def.id,
        def,
        route,
        loopLen: loopLength(route),
        progress: i / DEFS.length,
        speed: 0.7 + (i % 4) * 0.09,
        walkPhase: i * 0.9,
        root: model.root
      }
      this.scene.add(walker.root)
      this._placeWalker(walker)
      this.walkers.push(walker)
    })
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
    const n = w.route.length
    const t = ((w.progress % 1) + 1) % 1
    const f = t * n
    const i = Math.floor(f)
    const frac = f - i
    const a = w.route[i % n]
    const b = w.route[(i + 1) % n]
    const x = a[0] + (b[0] - a[0]) * frac
    const z = a[1] + (b[1] - a[1]) * frac
    const y = heightAt(x, z)
    w.root.position.set(x, y + 0.015, z)
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    w.root.rotation.y = Math.atan2(dx, dz)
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

  _syncVisibility() {
    const outdoor = this.player.zone === 'outdoor'
    for (const w of this.walkers) w.root.visible = outdoor
    for (const s of this.seated) s.root.visible = s.roomId === this.player.zone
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
          w.progress = (w.progress + (w.speed * dt) / w.loopLen) % 1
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
