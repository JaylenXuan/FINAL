import * as THREE from 'three'

// 百万大道中段：图书馆与教学楼 C 之间的中央草坪 + 横向石板路。
// 不铺满树，按照片保留大块草坪，树只沿两侧点几棵。
const MAT = {
  paving: new THREE.MeshStandardMaterial({ color: 0xc9c5bb, roughness: 0.95 }),
  pavingDark: new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: 0.95 }),
  curb: new THREE.MeshStandardMaterial({ color: 0xb3afa5, roughness: 0.9 }),
  lawn: new THREE.MeshStandardMaterial({ color: 0x6f8f57, roughness: 0.95 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b4f36, roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f7a4a, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x8f9599, roughness: 0.5, metalness: 0.4 }),
  banner: new THREE.MeshStandardMaterial({ color: 0x5b2a52, roughness: 0.8 }),
  signBase: new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.8 })
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function bannerTexture(cn, en) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 640
  const x = c.getContext('2d')
  x.fillStyle = '#5b2a52'
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = '#f2e8f0'
  x.font = '700 54px "Microsoft YaHei", sans-serif'
  x.textAlign = 'center'
  const chars = [...cn]
  chars.forEach((ch, i) => x.fillText(ch, 128, 90 + i * 72))
  x.font = '600 24px sans-serif'
  x.fillText(en, 128, 600)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function signTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  x.fillStyle = '#f4f4f6'
  x.font = '800 220px "Arial Black", sans-serif'
  x.textAlign = 'center'
  x.fillText('2026', 512, 230)
  x.fillStyle = '#7b3f6e'
  x.font = '800 96px "Microsoft YaHei", sans-serif'
  x.fillText('I ♥ CUHKSZ', 512, 380)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function buildAvenue(scene, { x, z0, z1, width = 38, heightAt }) {
  const g = new THREE.Group()
  g.name = 'avenue'
  const h = (px, pz) => (heightAt ? heightAt(px, pz) : 0)
  const centerZ = (z0 + z1) / 2
  const h0 = h(x, centerZ)

  // 底层石板：分段贴合地形，避免一块大平板悬空
  const seg = 8
  const pads = []
  for (let z = z0; z < z1; z += seg) {
    const yy = h(x, z + seg / 2)
    g.add(box(width, 0.08, seg + 0.15, MAT.paving, x, yy + 0.04, z + seg / 2))
    pads.push({ x, z: z + seg / 2, hx: width / 2, hz: seg / 2, top: yy + 0.08 })
  }

  // 横向深色石带（照片里草坪之间被石板路切开）
  for (const zz of [z0 + 12, z0 + 40, z0 + 72]) {
    const yy = h(x, zz)
    g.add(box(width + 2, 0.07, 4.2, MAT.pavingDark, x, yy + 0.09, zz))
  }

  // 两块草坪：12m 宽、22m 深，四周石材收边（水池在东侧，草坪不再压水）
  const lawns = [z0 + 26, z0 + 58]
  for (const zz of lawns) {
    const yy = h(x, zz)
    g.add(box(12, 0.16, 22, MAT.lawn, x, yy + 0.14, zz))
    for (const [w, d, dx, dz] of [
      [12.4, 0.24, 0, -11.1],
      [12.4, 0.24, 0, 11.1],
      [0.24, 22.2, -6.2, 0],
      [0.24, 22.2, 6.2, 0]
    ]) {
      g.add(box(w, 0.12, d, MAT.curb, x + dx, yy + 0.12, zz + dz))
    }
  }

  // 树只沿两侧点 4 棵，冠幅压小
  for (let i = 0; i < 2; i++) {
    for (const sx of [-1, 1]) {
      const tx = x + sx * (width / 2 - 3.2)
      const tz = z0 + 16 + i * 24
      const ty = h(tx, tz)
      g.add(box(0.32, 4.2, 0.32, MAT.trunk, tx, ty + 2.1, tz))
      for (let k = 0; k < 3; k++) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 - k * 0.22, 0), MAT.leaf)
        leaf.position.set(tx + (k - 1) * 0.45, ty + 4.6 + k * 0.6, tz + (k - 1) * 0.25)
        leaf.castShadow = true
        g.add(leaf)
      }
    }
  }

  // 灯杆 + 紫色旗帜
  for (const [sx, zz] of [[-1, z0 + 16], [1, z0 + 34], [-1, z0 + 52], [1, z0 + 70]]) {
    const px = x + sx * (width / 2 - 4.5)
    const py = h(px, zz)
    g.add(box(0.12, 5.6, 0.12, MAT.metal, px, py + 2.8, zz))
    for (const side of [-1, 1]) {
      const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 2.2), new THREE.MeshBasicMaterial({ map: bannerTexture('学术对话', 'Academic Dialogue') }))
      bg.position.set(px + side * 0.42, py + 4.2, zz)
      bg.rotation.y = side * 0.12
      g.add(bg)
    }
  }

  // 2026 标牌：放在图书馆大门台阶前的铺装上，面朝东侧大道
  const signX = -296
  const signZ = -187
  const sy = h(signX, signZ)
  g.add(box(1.3, 0.5, 4.8, MAT.signBase, signX, sy + 0.25, signZ))
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true }))
  sign.position.set(signX + 0.66, sy + 1.55, signZ)
  sign.rotation.y = Math.PI / 2
  g.add(sign)

  scene.add(g)
  return { group: g, pads, center: { x, z: centerZ }, height: h0 }
}
