import * as THREE from 'three'

// 7 间主题教室的标志物：按 data/landmarks.json 的世界坐标摆放。
// 几何全部用基础体，单件 < 400 tris，不新增贴图。
const MAT = {
  dark: new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.72 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.75 }),
  woodLight: new THREE.MeshStandardMaterial({ color: 0xc9a97e, roughness: 0.8 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.55 }),
  black: new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.45 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fc4cf, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.55 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x4d6b5c, roughness: 0.95 }),
  screen: new THREE.MeshBasicMaterial({ color: 0xeef2f4 }),
  canvas: new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.9 }),
  green: new THREE.MeshStandardMaterial({ color: 0x5d8a5a, roughness: 0.8 })
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  return m
}

function clock([w, h, d]) {
  const g = new THREE.Group()
  const r = Math.min(w, h) / 2
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 24), MAT.dark)
  rim.rotation.x = Math.PI / 2
  g.add(rim)
  const face = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, d * 0.4, 24), MAT.white)
  face.rotation.x = Math.PI / 2
  face.position.z = d * 0.35
  g.add(face)
  g.add(box(r * 0.08, r * 0.62, d * 0.2, MAT.black, 0, r * 0.22, d * 0.6))
  g.add(box(r * 0.5, r * 0.08, d * 0.2, MAT.black, r * 0.18, 0, d * 0.6))
  return g
}

function sofa([w, h, d]) {
  const g = new THREE.Group()
  const baseH = h * 0.42
  g.add(box(w, baseH, d, MAT.fabric, 0, -h / 2 + baseH / 2, 0))
  const backH = h * 0.55
  g.add(box(w, backH, d * 0.18, MAT.fabric, 0, -h / 2 + baseH, -d / 2 + d * 0.09))
  const armH = h * 0.5
  for (const sx of [-1, 1]) {
    g.add(box(w * 0.1, armH, d, MAT.fabric, sx * (w / 2 - w * 0.05), -h / 2 + armH / 2, 0))
  }
  return g
}

function labBench([w, h, d]) {
  const g = new THREE.Group()
  const topH = 0.08
  g.add(box(w, topH, d, MAT.woodLight, 0, h / 2 - topH / 2, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(box(0.07, h - topH, 0.07, MAT.dark, sx * (w / 2 - 0.08), -h / 2 + (h - topH) / 2, sz * (d / 2 - 0.08)))
    }
  }
  for (let i = 0; i < 3; i++) {
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.16, 10), MAT.glass)
    beaker.position.set(-w / 3 + i * 0.2, h / 2 + 0.08, 0)
    g.add(beaker)
  }
  return g
}

function bookshelf([w, h, d]) {
  const g = new THREE.Group()
  const t = 0.05
  g.add(box(t, h, d, MAT.wood, -w / 2 + t / 2, 0, 0))
  g.add(box(t, h, d, MAT.wood, w / 2 - t / 2, 0, 0))
  const shelves = 4
  for (let i = 0; i < shelves; i++) {
    const y = -h / 2 + t + (i * (h - t * 2)) / (shelves - 1)
    g.add(box(w, t, d, MAT.wood, 0, y, 0))
    const cols = [0xb35c4a, 0x3f6f8a, 0xc9a13b, 0x5d7a4a]
    for (let k = 0; k < 5; k++) {
      const bw = w * 0.1
      const bh = h * 0.11
      const b = box(bw, bh, d * 0.6, new THREE.MeshStandardMaterial({ color: cols[(i + k) % 4], roughness: 0.85 }), -w / 2 + 0.12 + k * (w * 0.14), y + bh / 2 + t / 2, 0)
      g.add(b)
    }
  }
  return g
}

function piano([w, h, d]) {
  const g = new THREE.Group()
  const bodyH = h * 0.55
  g.add(box(w, bodyH, d, MAT.dark, 0, -h / 2 + bodyH / 2, 0))
  g.add(box(w * 0.96, 0.06, d * 0.9, MAT.black, 0, -h / 2 + bodyH, 0))
  g.add(box(w * 0.9, 0.05, d * 0.45, MAT.white, 0, -h / 2 + bodyH + 0.05, d * 0.18))
  for (let i = 0; i < 7; i++) {
    g.add(box(w * 0.02, 0.03, d * 0.22, MAT.black, -w * 0.38 + i * (w * 0.11), -h / 2 + bodyH + 0.08, d * 0.18))
  }
  for (const sx of [-1, 1]) {
    g.add(box(0.08, h * 0.35, 0.08, MAT.dark, sx * (w / 2 - 0.1), -h / 2 + h * 0.175, -d / 2 + 0.1))
  }
  return g
}

function easel([w, h, d]) {
  const g = new THREE.Group()
  const legT = 0.05
  for (const sx of [-1, 1]) {
    const leg = box(legT, h, legT, MAT.wood, sx * w * 0.35, 0, -d * 0.15)
    leg.rotation.z = sx * 0.12
    g.add(leg)
  }
  const back = box(legT, h, legT, MAT.wood, 0, 0, -d * 0.45)
  back.rotation.x = 0.2
  g.add(back)
  g.add(box(w * 0.95, h * 0.55, 0.03, MAT.canvas, 0, h * 0.1, 0))
  g.add(box(w * 0.9, 0.04, d * 0.4, MAT.woodLight, 0, -h * 0.22, -d * 0.1))
  return g
}

function projectorScreen([w, h, d]) {
  const g = new THREE.Group()
  g.add(box(w, h, d, MAT.dark, 0, 0, 0))
  const s = box(w * 0.94, h * 0.88, 0.02, MAT.screen, 0, 0, d / 2 + 0.01)
  g.add(s)
  return g
}

const BUILDERS = { exam_clock: clock, sofa, lab_bench: labBench, bookshelf, piano, easel, projector_screen: projectorScreen }

export function createLandmarks(scene, data) {
  const out = []
  for (const l of data?.landmarks || []) {
    const build = BUILDERS[l.prop]
    if (!build) {
      console.warn('[landmarks] 未知道具类型', l.prop)
      continue
    }
    const g = build(l.size || [1, 1, 1])
    g.position.set(l.pos[0], l.pos[1], l.pos[2])
    g.rotation.y = l.rotY || 0
    g.name = `landmark_${l.room}`
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    scene.add(g)
    out.push(g)
  }
  return out
}
