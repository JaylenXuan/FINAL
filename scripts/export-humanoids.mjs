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
  const skin = mat(0xd6b08c, 0.9)
  const suit = mat(0x2c3b35, 0.9)
  const trouser = mat(0x202a27, 0.95)
  const shirt = mat(0xeee9df, 0.86)
  const tie = mat(0x7b3f37, 0.82)
  const hair = mat(0x3c332c, 1)
  const shoe = mat(0x17191a, 0.72)
  const frame = mat(0x31302c, 0.6, 0.3)
  const lens = mat(0x9db4c4, 0.2, 0.05)
  for (const sx of [-1, 1]) {
    part(root, new THREE.BoxGeometry(0.16, 0.78, 0.18), trouser, sx * 0.12, 0.47, 0, sx < 0 ? 'legL' : 'legR')
    part(root, new THREE.BoxGeometry(0.19, 0.08, 0.3), shoe, sx * 0.12, 0.04, 0.06, 'shoe')
  }
  part(root, new THREE.BoxGeometry(0.52, 0.62, 0.28), suit, 0, 1.06, 0, 'body')
  part(root, new THREE.BoxGeometry(0.2, 0.52, 0.02), shirt, 0, 1.12, 0.145, 'shirt')
  part(root, new THREE.BoxGeometry(0.07, 0.34, 0.025), tie, 0, 1.1, 0.16, 'tie')
  for (const sx of [-1, 1]) {
    part(root, new THREE.BoxGeometry(0.16, 0.5, 0.035), suit, sx * 0.14, 1.1, 0.15, 'lapel')
    part(root, new THREE.BoxGeometry(0.13, 0.56, 0.16), suit, sx * 0.325, 1.02, 0, sx < 0 ? 'armL' : 'armR')
    part(root, new THREE.SphereGeometry(0.075, 12, 8), skin, sx * 0.325, 0.71, 0.01, 'hand')
  }
  part(root, new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), skin, 0, 1.42, 0, 'neck')
  part(root, new THREE.SphereGeometry(0.165, 18, 12), skin, 0, 1.58, 0, 'head')
  const hairMesh = part(root, new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 1.61, -0.015, 'hair')
  hairMesh.scale.set(0.96, 0.92, 0.96)
  part(root, new THREE.BoxGeometry(0.07, 0.045, 0.03), hair, 0, 1.56, 0.155, 'fringe')
  glasses(root, 1.59, 0.148, frame, lens)
  // pointer in right hand, angled toward the board
  const pointer = part(root, new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), mat(0x22272c, 0.55, 0.2), 0.43, 0.96, 0.12, 'pointer')
  pointer.rotation.z = -0.28
  pointer.rotation.x = 0.1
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
