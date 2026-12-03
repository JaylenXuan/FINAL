import * as THREE from 'three'

// 国旗走廊（东西向）：位于水池南侧、学生中心与教学楼之间。
// 简化柱廊：方柱 + 平屋顶 + 国旗 + Welcome 横幅。
const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0xe4e0d6, roughness: 0.88 }),
  floor: new THREE.MeshStandardMaterial({ color: 0xb8b3a8, roughness: 0.92 }),
  planter: new THREE.MeshStandardMaterial({ color: 0x6d4b33, roughness: 0.85 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f7a4a, roughness: 0.9 })
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function welcomeTexture() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#5b2a52'
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = '#f3eaf0'
  x.font = '600 54px "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('Welcome to The Chinese University of Hong Kong, Shenzhen', c.width / 2, c.height / 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function flagTexture(i) {
  const c = document.createElement('canvas')
  c.width = 240
  c.height = 150
  const x = c.getContext('2d')
  const palettes = [
    ['#d52b1e', '#ffffff', '#d52b1e'],
    ['#cc0001', '#ffffff', '#010066'],
    ['#ff9933', '#ffffff', '#138808'],
    ['#012169', '#ffffff', '#c8102e'],
    ['#b22234', '#ffffff', '#3c3b6e'],
    ['#000000', '#dd0000', '#ffce00']
  ]
  const p = palettes[i % palettes.length]
  const h = c.height / 3
  p.forEach((col, k) => {
    x.fillStyle = col
    x.fillRect(0, k * h, c.width, h + 1)
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function buildFlagCorridor(scene, { x0, x1, z, width = 5.6, height = 4.3, heightAt }) {
  const g = new THREE.Group()
  g.name = 'flag_corridor'
  const baseY = heightAt ? heightAt((x0 + x1) / 2, z) : 0
  const len = x1 - x0
  const xc = (x0 + x1) / 2

  g.add(box(len, 0.12, width + 1.2, MAT.floor, xc, baseY + 0.06, z))

  const step = 7
  for (let x = x0 + 3; x <= x1 - 3; x += step) {
    for (const sz of [-1, 1]) {
      g.add(box(0.55, height, 0.55, MAT.concrete, x, baseY + height / 2, z + sz * (width / 2 - 0.35)))
    }
    g.add(box(0.4, 0.35, width + 0.4, MAT.concrete, x, baseY + height - 0.2, z))
  }

  g.add(box(len + 0.6, 0.3, width + 1.6, MAT.roof, xc, baseY + height + 0.15, z))

  // 北侧檐口 Welcome 横幅，朝水池/图书馆
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(
      new THREE.PlaneGeometry(len / 3, 0.85),
      new THREE.MeshBasicMaterial({ map: welcomeTexture() })
    )
    seg.position.set(x0 + len / 6 + (i * len) / 3, baseY + height - 0.05, z - width / 2 - 0.82)
    seg.rotation.y = Math.PI
    g.add(seg)
  }

  // 屋顶下国旗，沿走廊挂
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.35),
      new THREE.MeshBasicMaterial({ map: flagTexture(i), side: THREE.DoubleSide })
    )
    f.position.set(x0 + 6 + i * 7.5, baseY + height - 0.7, z)
    g.add(f)
  }

  // 花箱
  for (let i = 0; i < 4; i++) {
    const px = x0 + 8 + i * 14
    g.add(box(0.9, 0.55, 0.9, MAT.planter, px, baseY + 0.28, z + width / 2 - 0.8))
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), MAT.leaf)
    bush.position.set(px, baseY + 0.95, z + width / 2 - 0.8)
    bush.castShadow = true
    g.add(bush)
  }

  scene.add(g)
  return { group: g, baseY }
}
