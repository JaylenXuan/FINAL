import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

// GLTFExporter uses the browser FileReader only to turn the assembled Blob
// into an ArrayBuffer for binary GLB output.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf
      this.onloadend?.()
    })
  }
}

const ROOT = path.resolve('public/models')
function mat(color, roughness = 0.78, metalness = 0.04) {
  // Asset spec: cloth/skin stays matte, never metallic plastic.
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.min(0.85, Math.max(0.65, roughness)),
    metalness: Math.min(0.1, Math.max(0, metalness))
  })
}
function part(parent, geometry, material, x, y, z, name = '') {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function glasses(parent, y, z, frame, lens) {
  for (const sx of [-1, 1]) {
    part(parent, new THREE.BoxGeometry(0.075, 0.018, 0.02), frame, sx * 0.07, y, z, 'glasses-frame')
    part(parent, new THREE.BoxGeometry(0.052, 0.03, 0.012), frame, sx * 0.13, y, z, 'glasses-arm')
    part(parent, new THREE.BoxGeometry(0.06, 0.045, 0.008), lens, sx * 0.072, y, z + 0.011, 'glasses-lens')
  }
  part(parent, new THREE.BoxGeometry(0.04, 0.012, 0.012), frame, 0, y + 0.008, z, 'glasses-bridge')
}
function buildTeacher() {
  const root = new THREE.Group()
  root.name = 'teacher'
  // Q 版可爱教授画风：圆润比例 + 温暖肤色 + 圆金丝眼镜 + 港中深紫金领带，与教室同学和小龙风格统一
  const skin = mat(0xf2ccb0, 0.82, 0.01)
  const blush = mat(0xf09d90, 0.85, 0.0)
  const suit = mat(0x2d3b4e, 0.82, 0.04)
  const trouser = mat(0x212a38, 0.85, 0.03)
  const shirt = mat(0xf7f5ef, 0.78, 0.02)
  const tie = mat(0x6b3594, 0.74, 0.05) // CUHKSZ 紫
  const gold = mat(0xd8a83c, 0.45, 0.1) // 港中深金
  const hair = mat(0x3a2c24, 0.85, 0.02)
  const shoe = mat(0x221d1a, 0.68, 0.06)
  const eyeWhite = mat(0xffffff, 0.65, 0.0)
  const eyeDark = mat(0x1b1817, 0.65, 0.02)
  const mouthMat = mat(0x7c4338, 0.75, 0.0)
  const bookCover = mat(0x5d2e84, 0.72, 0.05)
  const bookPages = mat(0xf4efe3, 0.85, 0.0)

  // 圆润短腿与皮鞋（讲台后露出一截时也不突兀）
  for (const sx of [-1, 1]) {
    part(root, new THREE.CapsuleGeometry(0.088, 0.42, 8, 14), trouser, sx * 0.125, 0.36, 0, sx < 0 ? 'legL' : 'legR')
    const sh = part(root, new THREE.SphereGeometry(0.105, 14, 10), shoe, sx * 0.125, 0.07, 0.045, 'shoe')
    sh.scale.set(0.95, 0.65, 1.38)
  }

  // 圆润学术西装躯干（无硬方盒感）
  const torso = part(root, new THREE.CapsuleGeometry(0.245, 0.24, 10, 18), suit, 0, 0.94, 0, 'body')
  torso.scale.set(1.06, 1.0, 0.82)
  // 白色衬衫 V 领与紫金领带
  const shirtFront = part(root, new THREE.SphereGeometry(0.175, 16, 12), shirt, 0, 1.03, 0.115, 'shirt')
  shirtFront.scale.set(0.68, 1.18, 0.56)
  const tieBody = part(root, new THREE.ConeGeometry(0.042, 0.26, 8), tie, 0, 0.96, 0.215, 'tie')
  tieBody.rotation.z = Math.PI
  tieBody.scale.set(1, 1, 0.45)
  part(root, new THREE.SphereGeometry(0.036, 10, 8), tie, 0, 1.11, 0.21, 'tie-knot')
  part(root, new THREE.BoxGeometry(0.05, 0.014, 0.015), gold, 0, 1.01, 0.23, 'tie-clip')

  // 柔和翻领
  for (const sx of [-1, 1]) {
    const lapel = part(root, new THREE.CapsuleGeometry(0.045, 0.2, 6, 10), suit, sx * 0.105, 1.02, 0.17, 'lapel')
    lapel.rotation.z = sx * 0.24
    lapel.scale.set(1, 1, 0.5)
  }

  // 圆润手臂与小圆手：左手抱紫金教材，右手持教鞭
  const armL = part(root, new THREE.CapsuleGeometry(0.072, 0.26, 8, 12), suit, -0.305, 0.96, 0.04, 'armL')
  armL.rotation.z = 0.24
  armL.rotation.x = -0.22
  part(root, new THREE.SphereGeometry(0.068, 12, 10), skin, -0.34, 0.78, 0.14, 'handL')
  // 左手怀抱教材
  const book = part(root, new THREE.BoxGeometry(0.2, 0.26, 0.048), bookCover, -0.27, 0.87, 0.2, 'book')
  book.rotation.set(0.18, 0.28, -0.15)
  const pages = part(root, new THREE.BoxGeometry(0.185, 0.24, 0.036), bookPages, -0.265, 0.87, 0.195, 'book-pages')
  pages.rotation.copy(book.rotation)

  const armR = part(root, new THREE.CapsuleGeometry(0.072, 0.26, 8, 12), suit, 0.305, 0.98, 0.04, 'armR')
  armR.rotation.z = -0.32
  armR.rotation.x = -0.35
  part(root, new THREE.SphereGeometry(0.068, 12, 10), skin, 0.37, 0.83, 0.16, 'handR')
  const pointer = part(root, new THREE.CylinderGeometry(0.011, 0.013, 0.46, 10), mat(0x7d5736, 0.7, 0.05), 0.44, 0.98, 0.26, 'pointer')
  pointer.rotation.set(0.32, 0, -0.34)

  // 脖子 + 饱满可爱的 Q 版大圆头
  part(root, new THREE.CylinderGeometry(0.078, 0.095, 0.1, 14), skin, 0, 1.24, 0, 'neck')
  const head = part(root, new THREE.SphereGeometry(0.255, 24, 18), skin, 0, 1.46, 0, 'head')
  head.scale.set(1.03, 0.97, 0.98)

  // 小圆耳朵
  for (const sx of [-1, 1]) {
    const ear = part(root, new THREE.SphereGeometry(0.056, 12, 10), skin, sx * 0.255, 1.45, -0.01, 'ear')
    ear.scale.set(0.65, 1, 0.8)
  }

  // 蓬松柔和的头发帽 + 额前斜分刘海（严格放在额头上方 y=1.63，绝不再落到嘴边！）
  const hairCap = part(root, new THREE.SphereGeometry(0.272, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hair, 0, 1.485, -0.018, 'hair')
  hairCap.scale.set(1.04, 0.98, 1.02)
  const hairBack = part(root, new THREE.SphereGeometry(0.245, 20, 14), hair, 0, 1.44, -0.055, 'hair-back')
  hairBack.scale.set(1.02, 0.92, 0.9)
  const bangL = part(root, new THREE.SphereGeometry(0.11, 14, 10), hair, -0.09, 1.635, 0.175, 'bang-l')
  bangL.scale.set(1.35, 0.65, 0.72)
  bangL.rotation.z = 0.22
  const bangR = part(root, new THREE.SphereGeometry(0.095, 14, 10), hair, 0.11, 1.63, 0.175, 'bang-r')
  bangR.scale.set(1.2, 0.62, 0.68)
  bangR.rotation.z = -0.25

  // 柔和眉毛 + 有神的大圆眼 + 高光 + 腮红 + 温暖微笑
  for (const sx of [-1, 1]) {
    const brow = part(root, new THREE.CapsuleGeometry(0.011, 0.05, 6, 8), hair, sx * 0.092, 1.545, 0.232, 'brow')
    brow.rotation.z = Math.PI / 2 - sx * 0.08
    const sclera = part(root, new THREE.SphereGeometry(0.046, 14, 10), eyeWhite, sx * 0.09, 1.47, 0.222, 'eye-white')
    sclera.scale.set(1, 1.08, 0.55)
    const pupil = part(root, new THREE.SphereGeometry(0.031, 12, 10), eyeDark, sx * 0.09, 1.468, 0.242, 'eye-pupil')
    pupil.scale.set(1, 1.1, 0.55)
    part(root, new THREE.SphereGeometry(0.011, 8, 8), eyeWhite, sx * 0.09 - 0.012, 1.482, 0.258, 'eye-shine')
    const cheek = part(root, new THREE.SphereGeometry(0.042, 10, 8), blush, sx * 0.145, 1.41, 0.205, 'cheek')
    cheek.scale.set(1.15, 0.68, 0.35)
  }
  // 小巧鼻尖 + 弧形微笑（彻底告别矩形胡子感）
  const nose = part(root, new THREE.SphereGeometry(0.022, 10, 8), mat(0xe6b595, 0.82), 0, 1.432, 0.255, 'nose')
  nose.scale.set(1.1, 0.85, 0.9)
  const smile = part(root, new THREE.TorusGeometry(0.042, 0.0085, 8, 16, Math.PI * 0.85), mouthMat, 0, 1.395, 0.238, 'smile')
  smile.rotation.z = Math.PI + Math.PI * 0.075
  smile.rotation.x = 0.15

  // 精致圆框金丝眼镜
  for (const sx of [-1, 1]) {
    part(root, new THREE.TorusGeometry(0.064, 0.008, 10, 22), gold, sx * 0.09, 1.47, 0.252, 'glasses-rim')
    const temple = part(root, new THREE.CylinderGeometry(0.0055, 0.0055, 0.18, 8), gold, sx * 0.165, 1.475, 0.175, 'glasses-temple')
    temple.rotation.x = Math.PI / 2
    temple.rotation.z = sx * -0.18
  }
  const bridge = part(root, new THREE.CylinderGeometry(0.006, 0.006, 0.055, 8), gold, 0, 1.475, 0.254, 'glasses-bridge')
  bridge.rotation.z = Math.PI / 2

  return root
}
function buildPrincipal() {
  const root = new THREE.Group()
  root.name = 'principal'
  const skin = mat(0xd0a47c, 0.9)
  const suit = mat(0x1f252b, 0.84)
  const trousers = mat(0x171c21, 0.9)
  const shirt = mat(0xd9dde2, 0.8)
  const tie = mat(0x7a2e2e, 0.7)
  const hair = mat(0x1b1a18, 0.95)
  const shoe = mat(0x101214, 0.58)
  const frame = mat(0x15181b, 0.45, 0.35)
  const lens = mat(0x778b9b, 0.2, 0.05)
  const body = new THREE.Group(); body.name = 'body'; root.add(body)
  const legL = new THREE.Group(); legL.name = 'legL'; legL.position.set(-0.12, 0.86, 0); root.add(legL)
  const legR = new THREE.Group(); legR.name = 'legR'; legR.position.set(0.12, 0.86, 0); root.add(legR)
  for (const [g, sx] of [[legL, -1], [legR, 1]]) {
    part(g, new THREE.BoxGeometry(0.17, 0.82, 0.19), trousers, 0, -0.41, 0, 'trouser-leg')
    part(g, new THREE.BoxGeometry(0.2, 0.08, 0.31), shoe, 0, -0.82, 0.06, 'shoe')
  }
  part(body, new THREE.BoxGeometry(0.56, 0.66, 0.3), suit, 0, 1.2, 0, 'jacket')
  part(body, new THREE.BoxGeometry(0.22, 0.56, 0.022), shirt, 0, 1.24, 0.155, 'shirt')
  part(body, new THREE.BoxGeometry(0.075, 0.38, 0.026), tie, 0, 1.21, 0.17, 'tie')
  for (const sx of [-1, 1]) {
    part(body, new THREE.BoxGeometry(0.17, 0.52, 0.04), suit, sx * 0.15, 1.23, 0.16, 'lapel')
  }
  const armL = new THREE.Group(); armL.name = 'armL'; armL.position.set(-0.345, 1.38, 0); root.add(armL)
  const armR = new THREE.Group(); armR.name = 'armR'; armR.position.set(0.345, 1.38, 0); root.add(armR)
  for (const [g, rot] of [[armL, 0.1], [armR, -0.1]]) {
    const upper = part(g, new THREE.BoxGeometry(0.145, 0.62, 0.17), suit, 0, -0.3, 0, 'arm')
    upper.rotation.z = rot
    part(g, new THREE.SphereGeometry(0.075, 12, 8), skin, 0, -0.64, 0.01, 'hand')
  }
  part(body, new THREE.CylinderGeometry(0.08, 0.09, 0.13, 10), skin, 0, 1.58, 0, 'neck')
  part(body, new THREE.SphereGeometry(0.17, 18, 12), skin, 0, 1.735, 0, 'head')
  const hairMesh = part(body, new THREE.SphereGeometry(0.178, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 1.765, -0.015, 'hair')
  hairMesh.scale.set(0.98, 0.94, 0.98)
  // serious brows
  for (const sx of [-1, 1]) {
    const brow = part(body, new THREE.BoxGeometry(0.09, 0.02, 0.02), hair, sx * 0.07, 1.79, 0.155, 'brow')
    brow.rotation.z = sx * -0.18
  }
  part(body, new THREE.BoxGeometry(0.08, 0.04, 0.03), hair, 0, 1.705, 0.16, 'nose')
  part(body, new THREE.BoxGeometry(0.12, 0.018, 0.01), mat(0x6b3f35, 0.8), 0, 1.65, 0.158, 'mouth')
  glasses(body, 1.76, 0.158, frame, lens)
  // simple idle clip and a run clip on split parts (usable by code or AnimationMixer)
  const idle = new THREE.AnimationClip('Idle', 2, [
    new THREE.NumberKeyframeTrack('body.position[y]', [0, 1, 2], [0, 0.012, 0]),
    new THREE.QuaternionKeyframeTrack('armL.quaternion', [0, 1, 2], [0, 0, 0, 1, 0.01, 0, 0, 0.999, 0, 0, 0, 1]),
    new THREE.QuaternionKeyframeTrack('armR.quaternion', [0, 1, 2], [0, 0, 0, 1, -0.01, 0, 0, 0.999, 0, 0, 0, 1])
  ])
  const run = new THREE.AnimationClip('Run', 0.8, [
    new THREE.QuaternionKeyframeTrack('legL.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [0.35, 0, 0, 0.94, -0.35, 0, 0, 0.94, 0.35, 0, 0, 0.94, -0.35, 0, 0, 0.94, 0.35, 0, 0, 0.94]),
    new THREE.QuaternionKeyframeTrack('legR.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [-0.35, 0, 0, 0.94, 0.35, 0, 0, 0.94, -0.35, 0, 0, 0.94, 0.35, 0, 0, 0.94, -0.35, 0, 0, 0.94]),
    new THREE.QuaternionKeyframeTrack('armL.quaternion', [0, 0.4, 0.8], [0.45, 0, 0, 0.89, -0.45, 0, 0, 0.89, 0.45, 0, 0, 0.89]),
    new THREE.QuaternionKeyframeTrack('armR.quaternion', [0, 0.4, 0.8], [-0.45, 0, 0, 0.89, 0.45, 0, 0, 0.89, -0.45, 0, 0, 0.89])
  ])
  return { root, animations: [idle, run] }
}
async function exportGlb(root, animations, out) {
  const exporter = new GLTFExporter()
  const buffer = await exporter.parseAsync(root, { binary: true, animations: animations || [], onlyVisible: false })
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, Buffer.from(buffer))
  console.log(out, fs.statSync(out).size, 'bytes', animations ? animations.map((a) => a.name) : [])
}
const teacher = buildTeacher()
{
  const box = new THREE.Box3().setFromObject(teacher)
  const center = box.getCenter(new THREE.Vector3())
  teacher.position.x -= center.x
  // pointer stretches the bbox; body itself is already at x=0
  teacher.scale.setScalar(1.78 / box.getSize(new THREE.Vector3()).y)
}
await exportGlb(teacher, [], path.join(ROOT, 'characters/teacher.glb'))
const principal = buildPrincipal()
{
  const box = new THREE.Box3().setFromObject(principal.root)
  principal.root.scale.setScalar(1.8 / box.getSize(new THREE.Vector3()).y)
}
await exportGlb(principal.root, principal.animations, path.join(ROOT, 'chaser/principal.glb'))
