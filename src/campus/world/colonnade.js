import * as THREE from 'three'

// 图书馆与教学楼之间的柱廊：南北向，沿水池东侧。
// 屋顶挂国旗，柱身挂竖幅，西侧檐口挂 Welcome 横幅。
const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.9 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: 0xb8b3a8, roughness: 0.92 }),
  roof: new THREE.MeshStandardMaterial({ color: 0xe4e0d6, roughness: 0.88 }),
  louver: new THREE.MeshStandardMaterial({ color: 0xcfc9bc, roughness: 0.9 }),
  planter: new THREE.MeshStandardMaterial({ color: 0x6d4b33, roughness: 0.85 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f7a4a, roughness: 0.9 }),
  bannerPurple: new THREE.MeshStandardMaterial({ color: 0x5b2a52, roughness: 0.8 }),
  bannerYellow: new THREE.MeshStandardMaterial({ color: 0xd2c64a, roughness: 0.85 }),
  bannerGreen: new THREE.MeshStandardMaterial({ color: 0x3f7a5a, roughness: 0.85 })
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function flagTexture(kind) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 160
  const x = c.getContext('2d')
  const bands = (colors) => {
    const h = c.height / colors.length
    colors.forEach((col, i) => {
      x.fillStyle = col
      x.fillRect(0, i * h, c.width, h + 1)
    })
  }
  if (kind === 'canada') {
    x.fillStyle = '#d52b1e'; x.fillRect(0, 0, c.width, c.height)
    x.fillStyle = '#fff'; x.fillRect(64, 0, 128, c.height)
    x.fillStyle = '#d52b1e'
    x.beginPath(); x.moveTo(128, 40); x.lineTo(150, 78); x.lineTo(128, 74); x.lineTo(106, 78); x.closePath(); x.fill()
  } else if (kind === 'malaysia') {
    bands(['#cc0001', '#fff', '#cc0001', '#fff', '#cc0001', '#fff', '#cc0001'])
    x.fillStyle = '#010066'; x.fillRect(0, 0, 128, 80)
    x.fillStyle = '#ffcc00'; x.beginPath(); x.arc(70, 40, 22, 0, Math.PI * 2); x.fill()
  } else if (kind === 'india') {
    bands(['#ff9933', '#fff', '#138808'])
    x.strokeStyle = '#000080'; x.lineWidth = 4; x.beginPath(); x.arc(128, 80, 22, 0, Math.PI * 2); x.stroke()
  } else if (kind === 'uk') {
    x.fillStyle = '#012169'; x.fillRect(0, 0, c.width, c.height)
    x.strokeStyle = '#fff'; x.lineWidth = 22
    x.beginPath(); x.moveTo(0, 0); x.lineTo(c.width, c.height); x.moveTo(c.width, 0); x.lineTo(0, c.height); x.stroke()
    x.strokeStyle = '#c8102e'; x.lineWidth = 10
    x.beginPath(); x.moveTo(0, 0); x.lineTo(c.width, c.height); x.moveTo(c.width, 0); x.lineTo(0, c.height); x.stroke()
    x.fillStyle = '#fff'; x.fillRect(0, 66, c.width, 28); x.fillRect(114, 0, 28, c.height)
    x.fillStyle = '#c8102e'; x.fillRect(0, 72, c.width, 16); x.fillRect(120, 0, 16, c.height)
  } else if (kind === 'usa') {
    bands(['#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234'])
    x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 112, 72)
  } else if (kind === 'australia') {
    x.fillStyle = '#012169'; x.fillRect(0, 0, c.width, c.height)
    x.fillStyle = '#fff'
    for (const [px, py] of [[40, 40], [70, 110], [150, 30], [200, 90], [180, 120]]) {
      x.beginPath(); x.arc(px, py, 7, 0, Math.PI * 2); x.fill()
    }
  } else if (kind === 'japan') {
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
    x.fillStyle = '#bc002d'; x.beginPath(); x.arc(128, 80, 34, 0, Math.PI * 2); x.fill()
  } else if (kind === 'germany') {
    bands(['#000', '#dd0000', '#ffce00'])
  } else if (kind === 'france') {
    x.fillStyle = '#0055a4'; x.fillRect(0, 0, 85, c.height)
    x.fillStyle = '#fff'; x.fillRect(85, 0, 86, c.height)
    x.fillStyle = '#ef4135'; x.fillRect(171, 0, 85, c.height)
  } else {
    x.fillStyle = '#3f7a5a'; x.fillRect(0, 0, c.width, c.height)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function welcomeTexture() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#5b2a52'
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = '#f3eaf0'
  x.font = '600 58px "Helvetica Neue", Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('Welcome to The Chinese University of Hong Kong, Shenzhen', c.width / 2, c.height / 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function columnBannerTexture(text, color) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 640
  const x = c.getContext('2d')
  x.fillStyle = color
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = 'rgba(255,255,255,.92)'
  x.font = '700 46px "STKaiti", "KaiTi", "Microsoft YaHei", serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  const chars = [...text]
  chars.forEach((ch, i) => x.fillText(ch, 64, 70 + i * 66))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function buildColonnade(scene, { x, z0, z1, width = 5.6, height = 4.3, heightAt }) {
  const g = new THREE.Group()
  g.name = 'colonnade'
  const baseY = heightAt ? heightAt(x, (z0 + z1) / 2) : 0
  const zc = (z0 + z1) / 2
  const len = z1 - z0

  // 地面：浅色石材
  g.add(box(width + 1.2, 0.12, len, MAT.concreteDark, x, baseY + 0.06, zc))

  // 两排方柱 + 横梁
  const step = 7
  for (let z = z0 + 3; z <= z1 - 3; z += step) {
    for (const sx of [-1, 1]) {
      g.add(box(0.55, height, 0.55, MAT.concrete, x + sx * (width / 2 - 0.35), baseY + height / 2, z))
    }
    g.add(box(width + 0.4, 0.35, 0.4, MAT.concrete, x, baseY + height - 0.2, z))
  }

  // 屋顶 + 西侧百叶
  g.add(box(width + 1.6, 0.3, len + 0.6, MAT.roof, x, baseY + height + 0.15, zc))
  for (let z = z0; z < z1; z += 0.55) {
    g.add(box(1.5, 0.12, 0.18, MAT.louver, x - width / 2 - 0.1, baseY + height + 0.4, z))
  }

  // 西侧檐口 Welcome 横幅
  const wt = welcomeTexture()
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(
      new THREE.PlaneGeometry(len / 3, 0.85),
      new THREE.MeshBasicMaterial({ map: wt })
    )
    seg.rotation.y = -Math.PI / 2
    seg.position.set(x - width / 2 - 0.82, baseY + height - 0.05, z0 + len / 6 + (i * len) / 3)
    g.add(seg)
  }

  // 屋顶下国旗，沿走廊等距挂
  const flags = ['canada', 'malaysia', 'india', 'uk', 'usa', 'australia', 'japan', 'germany', 'france']
  flags.forEach((kind, i) => {
    const fz = z0 + 5 + i * 7.2
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.45),
      new THREE.MeshBasicMaterial({ map: flagTexture(kind), side: THREE.DoubleSide })
    )
    f.position.set(x, baseY + height - 0.75, fz)
    g.add(f)
  })

  // 柱身竖幅 + 花箱
  const banners = [
    ['博文约礼', '#c9c04a'],
    ['百年大学', '#3f7a5a'],
    ['学术对话', '#5b2a52'],
    ['神仙湖畔', '#c9c04a'],
    ['全人教育', '#3f7a5a']
  ]
  banners.forEach(([text, color], i) => {
    const bz = z0 + 8 + i * 13
    const b = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 3.0),
      new THREE.MeshBasicMaterial({ map: columnBannerTexture(text, color), side: THREE.DoubleSide })
    )
    b.position.set(x - width / 2 - 0.02, baseY + 2.1, bz)
    b.rotation.y = -Math.PI / 2
    g.add(b)
  })
  for (const [sx, dz] of [[-1, 4], [1, 10], [-1, 26], [1, 38], [-1, 52]]) {
    const px = x + sx * (width / 2 - 0.7)
    const pz = z0 + dz
    g.add(box(0.9, 0.55, 0.9, MAT.planter, px, baseY + 0.28, pz))
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), MAT.leaf)
    bush.position.set(px, baseY + 0.95, pz)
    bush.castShadow = true
    g.add(bush)
  }

  scene.add(g)
  return { group: g, baseY }
}
