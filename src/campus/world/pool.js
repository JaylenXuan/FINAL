import * as THREE from 'three'

// 图书馆东立面前的长条镜面水池：南北向，贴着图书馆，宽约 9m。
const MAT = {
  stone: new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.9 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.92 }),
  water: new THREE.MeshStandardMaterial({
    color: 0x1b3038,
    roughness: 0.06,
    metalness: 0.75,
    transparent: true,
    opacity: 0.9
  }),
  basin: new THREE.MeshStandardMaterial({ color: 0x233238, roughness: 0.9 }),
  jet: new THREE.MeshBasicMaterial({ color: 0xdff3f5, transparent: true, opacity: 0.55 })
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function buildReflectingPool(scene, { x, z, length = 88, width = 9, heightAt }) {
  const g = new THREE.Group()
  g.name = 'reflecting_pool'
  const y = (heightAt ? heightAt(x, z) : 0) + 0.02

  // 池底 + 水面
  g.add(box(width, 0.5, length, MAT.basin, x, y - 0.25, z))
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, length - 0.5), MAT.water)
  water.rotation.x = -Math.PI / 2
  water.position.set(x, y + 0.28, z)
  water.receiveShadow = true
  g.add(water)

  // 石材压顶：四条边
  for (const [w, d, dx, dz] of [
    [width + 1.2, 0.55, 0, -length / 2],
    [width + 1.2, 0.55, 0, length / 2],
    [0.55, length + 1.2, -width / 2, 0],
    [0.55, length + 1.2, width / 2, 0]
  ]) {
    g.add(box(w, 0.32, d, MAT.stone, x + dx, y + 0.16, z + dz))
  }

  // 池底浅色石带，增加水下层次
  for (let i = 0; i < 6; i++) {
    g.add(box(width - 1.0, 0.06, 0.5, MAT.stoneDark, x, y + 0.02, z - length / 2 + 10 + i * 13))
  }

  // 中央三组小喷泉
  for (const dz of [-22, 0, 22]) {
    g.add(box(0.5, 0.35, 0.5, MAT.stoneDark, x, y + 0.3, z + dz))
    for (let k = 0; k < 3; k++) {
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.22 - k * 0.05, 1.1, 8), MAT.jet)
      jet.position.set(x + (k - 1) * 0.25, y + 0.95, z + dz)
      g.add(jet)
    }
  }

  scene.add(g)
  return g
}
