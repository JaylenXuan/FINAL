import * as THREE from 'three'

// 图书馆东南侧的镜面水池：长轴西北—东南，按卫星图斜向摆放。
// 组件在本地坐标建好，再由 group 统一平移/旋转。
const MAT = {
  stone: new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.9 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.92 }),
  water: new THREE.MeshStandardMaterial({
    color: 0x16282e,
    roughness: 0.05,
    metalness: 0.8,
    transparent: true,
    opacity: 0.92
  }),
  basin: new THREE.MeshStandardMaterial({ color: 0x1d2b31, roughness: 0.9 }),
  jet: new THREE.MeshBasicMaterial({ color: 0xdff3f5, transparent: true, opacity: 0.55 })
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function buildReflectingPool(scene, { x, z, length = 48, width = 8, rotY = 0, heightAt }) {
  const g = new THREE.Group()
  g.name = 'reflecting_pool'
  const baseY = (heightAt ? heightAt(x, z) : 0) + 0.02
  g.position.set(x, baseY, z)
  g.rotation.y = rotY

  // 池底 + 水面（本地坐标，长轴沿 z）
  g.add(box(width, 0.5, length, MAT.basin, 0, -0.25, 0))
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, length - 0.5), MAT.water)
  water.rotation.x = -Math.PI / 2
  water.position.set(0, 0.28, 0)
  water.receiveShadow = true
  g.add(water)

  // 石材压顶
  for (const [w, d, dx, dz] of [
    [width + 1.0, 0.5, 0, -length / 2],
    [width + 1.0, 0.5, 0, length / 2],
    [0.5, length + 1.0, -width / 2, 0],
    [0.5, length + 1.0, width / 2, 0]
  ]) {
    g.add(box(w, 0.3, d, MAT.stone, dx, 0.15, dz))
  }

  // 池底石带
  for (let i = 0; i < 4; i++) {
    g.add(box(width - 1.0, 0.06, 0.45, MAT.stoneDark, 0, 0.02, -length / 2 + 8 + i * 10))
  }

  // 中央喷泉
  for (const dz of [-12, 0, 12]) {
    g.add(box(0.45, 0.32, 0.45, MAT.stoneDark, 0, 0.3, dz))
    for (let k = 0; k < 3; k++) {
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.2 - k * 0.04, 1.0, 8), MAT.jet)
      jet.position.set((k - 1) * 0.22, 0.9, dz)
      g.add(jet)
    }
  }

  scene.add(g)
  return g
}
