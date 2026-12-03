import * as THREE from 'three'

// 教学楼墙上的经典木牌：深红木板 + 青绿刻字「走路不看手机」。
// 照片里的比例约 0.6m 宽 × 2.25m 高，竖挂。
const WOOD_W = 256
const WOOD_H = 1024

function woodTexture() {
  const c = document.createElement('canvas')
  c.width = WOOD_W
  c.height = WOOD_H
  const x = c.getContext('2d')
  x.fillStyle = '#6b2d20'
  x.fillRect(0, 0, c.width, c.height)
  // 木纹：竖向深浅条纹 + 少量结疤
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
  // 边缘略深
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
    // 先画深色偏移，做出刻痕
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

export function createWallPlaque(scene, { x, y, z, rotY = 0, text = '走路不看手机', w = 0.62, h = 2.25 }) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = rotY
  g.name = 'wall_plaque'

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.07),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.72 })
  )
  board.castShadow = true
  board.receiveShadow = true
  g.add(board)

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.84, h * 0.92),
    new THREE.MeshBasicMaterial({ map: textTexture(text), transparent: true, depthWrite: false })
  )
  face.position.z = 0.037
  g.add(face)

  // 四角小螺钉
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5, roughness: 0.5 })
      )
      screw.rotation.x = Math.PI / 2
      screw.position.set(sx * (w / 2 - 0.05), sy * (h / 2 - 0.06), 0.045)
      g.add(screw)
    }
  }

  scene.add(g)
  return g
}
