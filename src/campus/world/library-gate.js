import * as THREE from 'three'

// 图书馆近景大门：按实景照片（玻璃幕墙、石阶、红色竖匾、闸机、书架墙、灰板+橙色窗洞）程序化搭建。
// 建在图书馆东立面 x=-306.2、z=-172.8..-201.6 这段平墙上，朝 +X。
const MAT = {
  stone: new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.92 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x8f8c85, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.35, metalness: 0.55 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.55, metalness: 0.35 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fc4cf, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.28 }),
  gray: new THREE.MeshStandardMaterial({ color: 0x8e9295, roughness: 0.72 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xc06a3a, roughness: 0.8 }),
  brick: new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.95 }),
  red: new THREE.MeshStandardMaterial({ color: 0x6b1f1f, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 0.8 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f6b4a, roughness: 0.9 })
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function plaqueTexture(text) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 768
  const x = c.getContext('2d')
  x.fillStyle = '#6b1f1f'
  x.fillRect(0, 0, c.width, c.height)
  x.strokeStyle = 'rgba(210,180,120,.55)'
  x.lineWidth = 6
  x.strokeRect(6, 6, c.width - 12, c.height - 12)
  x.fillStyle = '#a8d8b8'
  x.font = '700 62px "STKaiti", "KaiTi", "Microsoft YaHei", serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  const chars = [...text]
  const step = (c.height - 80) / chars.length
  chars.forEach((ch, i) => x.fillText(ch, c.width / 2, 50 + step * (i + 0.5)))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function libraryNameTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '700 150px "STKaiti", "KaiTi", "Microsoft YaHei", serif'
  x.fillStyle = 'rgba(10,20,26,.35)'
  x.fillText('大学图书馆', 512 + 5, 128 + 5)
  x.fillStyle = '#3c4a55'
  x.fillText('大学图书馆', 512, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function buildLibraryGate(scene, { x, z, rotationY = Math.PI / 2, heightAt }) {
  const g = new THREE.Group()
  const baseY = heightAt ? heightAt(x, z) : 0
  g.position.set(x, baseY, z)
  g.rotation.y = rotationY
  g.name = 'library_gate'

  const W = 22
  const rise = 0.2
  const steps = 34
  const depth = 0.35
  const stepPads = []

  // 石阶：下段 → 中间外挑平台 → 上段（按照片）
  const half = 17
  const landDepth = 3.0
  for (let i = 0; i < half; i++) {
    const top = rise * (i + 1)
    const zc = 0.4 + landDepth + (half - 1 - i) * depth
    const stepMat = i % 2 ? MAT.stone : MAT.stoneDark
    g.add(box(W + 1.2, 0.12, depth * 1.1, stepMat, 0, top - 0.06, zc))
    g.add(box(W + 1.2, rise + 0.02, 0.1, stepMat, 0, top - rise / 2, zc + depth * 0.5))
    stepPads.push({ localZ: zc, half: depth * 0.55, top: baseY + top })
  }
  // 中间平台：向外挑出，宽于上下两段
  const midY = rise * half
  g.add(box(W + 3.0, midY, landDepth, MAT.stone, 0, midY / 2, 0.4 + landDepth / 2))
  stepPads.push({ localZ: 0.4 + landDepth / 2, half: landDepth / 2, top: baseY + midY })
  for (let i = 0; i < half; i++) {
    const top = rise * (half + i + 1)
    const zc = 0.4 + (half - 1 - i) * depth
    const stepMat = i % 2 ? MAT.stone : MAT.stoneDark
    g.add(box(W + 1.2, 0.12, depth * 1.1, stepMat, 0, top - 0.06, zc))
    g.add(box(W + 1.2, rise + 0.02, 0.1, stepMat, 0, top - rise / 2, zc + depth * 0.5))
    stepPads.push({ localZ: zc, half: depth * 0.55, top: baseY + top })
  }
  // 平台
  g.add(box(W + 1.2, rise * steps, 2.2, MAT.stone, 0, (rise * steps) / 2, -0.7))
  stepPads.push({ localZ: -0.7, half: 1.1, top: baseY + rise * steps })

  const plinthY = rise * steps
  // 玻璃幕墙 + 竖梃
  g.add(box(18, 6.2, 0.12, MAT.glass, 0, plinthY + 3.1, 0.06))
  for (let i = -4; i <= 4; i++) {
    g.add(box(0.12, 6.2, 0.18, MAT.frame, i * 2, plinthY + 3.1, 0.1))
  }
  g.add(box(18, 0.16, 0.2, MAT.frame, 0, plinthY, 0.1))
  g.add(box(18, 0.16, 0.2, MAT.frame, 0, plinthY + 6.2, 0.1))

  // 中间玻璃门
  g.add(box(4, 2.8, 0.08, MAT.glass, 0, plinthY + 1.4, 0.16))
  g.add(box(0.1, 2.8, 0.12, MAT.metal, 0, plinthY + 1.4, 0.2))
  for (const sx of [-1, 1]) g.add(box(0.12, 3.0, 0.2, MAT.frame, sx * 2.1, plinthY + 1.5, 0.16))

  // 红色竖匾
  const plaqueL = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.8), new THREE.MeshBasicMaterial({ map: plaqueTexture('青春正好学文学武学圣贤') }))
  plaqueL.position.set(-8.2, plinthY + 2.1, 0.24)
  g.add(plaqueL)
  const plaqueR = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.8), new THREE.MeshBasicMaterial({ map: plaqueTexture('書館雖小可家可國可天下') }))
  plaqueR.position.set(8.2, plinthY + 2.1, 0.24)
  g.add(plaqueR)

  // 雨棚
  g.add(box(W + 2.5, 0.45, 3.0, MAT.gray, 0, plinthY + 6.7, 1.4))
  for (const sx of [-1, 1]) {
    g.add(box(0.3, 0.3, 2.4, MAT.frame, sx * 10.6, plinthY + 6.35, 1.2))
  }

  // 上层灰板 + 橙色窗洞（近似曲面立面的节奏）
  g.add(box(W + 1, 4.4, 0.4, MAT.gray, 0, plinthY + 9.0, -1.0))
  for (let row = 0; row < 3; row++) {
    for (let i = -4; i <= 4; i++) {
      if ((row + i) % 3 === 0) continue
      g.add(box(0.95, 0.95, 0.12, MAT.orange, i * 2.1, plinthY + 7.6 + row * 1.35, -0.75))
    }
  }
  // 门头大字：大学图书馆
  const nameSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 1.75),
    new THREE.MeshBasicMaterial({ map: libraryNameTexture(), transparent: true })
  )
  nameSign.position.set(0, plinthY + 7.7, -0.55)
  g.add(nameSign)

  // 两侧砖墙
  for (const sx of [-1, 1]) {
    g.add(box(1.8, 11.5, 2.6, MAT.brick, sx * 11.8, 5.75, -1.0))
  }

  // 室内：彩色书脊墙 + 闸机
  const colors = [0xb35c4a, 0xc9a13b, 0x5d7a4a, 0x3f6f8a, 0x8a5d7a, 0xd0b89a]
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.MeshStandardMaterial({ color: colors[(row * 3 + i) % colors.length], roughness: 0.85 })
      g.add(box(0.55, 0.32, 0.12, m, -5.2 + i * 0.8, plinthY + 0.95 + row * 0.38, -0.8))
    }
  }
  for (const sx of [-1, 0, 1]) {
    const px = sx * 2.4
    g.add(box(0.28, 1.15, 0.5, MAT.metal, px, plinthY + 0.58, -1.7))
    g.add(box(0.16, 0.5, 0.4, MAT.frame, px, plinthY + 1.4, -1.7))
  }

  // 门口两侧的松树盆栽（照片里在台阶上方）
  for (const sx of [-1, 1]) {
    const px = sx * 7.4
    const pz = -1.4
    g.add(box(0.9, 0.55, 0.9, MAT.red, px, plinthY + 0.28, pz))
    g.add(box(0.16, 1.6, 0.16, MAT.wood, px, plinthY + 1.3, pz))
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15 - k * 0.28, 1.2, 8), MAT.leaf)
      cone.position.set(px, plinthY + 2.0 + k * 0.55, pz)
      cone.castShadow = true
      g.add(cone)
    }
  }

  // 广场方形花箱
  for (const [px, pz] of [[-8.5, 9.5], [-5.5, 9.5], [5.5, 9.5], [8.5, 9.5]]) {
    g.add(box(1.1, 0.55, 1.1, MAT.wood, px, 0.28, pz))
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), MAT.leaf)
    bush.position.set(px, 0.95, pz)
    bush.castShadow = true
    g.add(bush)
  }

  scene.add(g)
  return { group: g, stepPads, baseY }
}
