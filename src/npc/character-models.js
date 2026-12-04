import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/**
 * 用户提供的 5 个角色资产。
 * FBX 没有贴图，所以在载入后统一上色，并补眼睛/嘴/角等小部件。
 * 黄粘液人/兔子是 GLB，保留自带贴图；黄粘液人的尾巴在模型里位置不对，
 * 这里额外在屁股后面补一个小尾巴。
 */
const ASSETS = {
  grubB: { url: '/models/characters/naiwa-single.glb', type: 'glb', height: 1.02, color: null },
  dino: { url: '/models/characters/nailong.fbx', type: 'fbx', height: 1.10, color: 0xf5ad3f },
  capyA: { url: '/models/characters/hippo.fbx', type: 'fbx', height: 1.04, color: 0xf1c64f },
  bullA: { url: '/models/characters/plush.fbx', type: 'fbx', height: 1.10, color: 0xf2c64c, biggestOnly: true },
  rooA: { url: '/models/characters/rabbit-clean.glb', type: 'glb', height: 0.96, color: null }
}

const cache = new Map()

function normalizeMaterial(mesh, color) {
  const old = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
  let mat
  if (color != null) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.02,
      vertexColors: Boolean(old?.vertexColors)
    })
  } else {
    mat = old?.clone ? old.clone() : new THREE.MeshStandardMaterial({ color: 0xffffff })
    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace
    mat.roughness = 0.72
    mat.metalness = 0.02
  }
  mesh.material = mat
}

/** FBX 里牛来是「一大两小」三只牛并排。只保留 x 居中的大牛。 */
function keepBiggestComponent(mesh) {
  const src = mesh.geometry
  const index = src.index
  const pos = src.attributes.position
  const triCount = index ? index.count / 3 : pos.count / 3
  const fx = (t, k) => (index ? index.getX(t * 3 + k) : t * 3 + k)
  const faces = []
  for (let t = 0; t < triCount; t++) {
    const a = fx(t, 0)
    const b = fx(t, 1)
    const c = fx(t, 2)
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3
    if (Math.abs(cx) < 0.30) faces.push(a, b, c)
  }
  const used = [...new Set(faces)]
  const remap = new Map(used.map((v, i) => [v, i]))
  const geo = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(src.attributes)) {
    const itemSize = attr.itemSize
    const arr = new Float32Array(used.length * itemSize)
    used.forEach((v, i) => {
      for (let k = 0; k < itemSize; k++) arr[i * itemSize + k] = attr.array[v * itemSize + k]
    })
    geo.setAttribute(name, new THREE.BufferAttribute(arr, itemSize))
  }
  geo.setIndex(faces.map((v) => remap.get(v)))
  mesh.geometry = geo
}

/** 去掉部分 Tripo FBX 自带的低矮底面/阴影板，只保留人物本体。 */
function stripLowBase(mesh) {
  const src = mesh.geometry
  const index = src.index
  const pos = src.attributes.position
  const triCount = index ? index.count / 3 : pos.count / 3
  const vi = (t, k) => (index ? index.getX(t * 3 + k) : t * 3 + k)
  const faces = []
  for (let t = 0; t < triCount; t++) {
    const a = vi(t, 0)
    const b = vi(t, 1)
    const c = vi(t, 2)
    const ys = [pos.getY(a), pos.getY(b), pos.getY(c)]
    const area =
      Math.abs(
        (pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a)) -
          (pos.getZ(b) - pos.getZ(a)) * (pos.getX(c) - pos.getX(a))
      ) / 2
    // 地面板：几乎全在 y=0，且单个三角面很大
    if (ys.every((y) => y < 0.035) && area > 0.012) continue
    faces.push(a, b, c)
  }
  if (faces.length === triCount * 3) return
  const used = [...new Set(faces)]
  const remap = new Map(used.map((v, i) => [v, i]))
  const geo = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(src.attributes)) {
    const itemSize = attr.itemSize
    const arr = new Float32Array(used.length * itemSize)
    used.forEach((v, i) => {
      for (let k = 0; k < itemSize; k++) arr[i * itemSize + k] = attr.array[v * itemSize + k]
    })
    geo.setAttribute(name, new THREE.BufferAttribute(arr, itemSize))
  }
  geo.setIndex(faces.map((v) => remap.get(v)))
  mesh.geometry = geo
}

function tintAndDetail(root, id, color, height) {
  const lift = 0.36
  // 某些 FBX 自带一块很薄的“地面/阴影板”，只保留角色本体。
  const flat = []
  root.traverse((o) => {
    if (!o.isMesh) return
    const b = new THREE.Box3().setFromObject(o)
    const s = b.getSize(new THREE.Vector3())
    if (s.y < 0.015 && Math.max(s.x, s.z) > 0.5) flat.push(o)
  })
  for (const o of flat) {
    if (o.parent) o.parent.remove(o)
  }
  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    o.frustumCulled = false
    normalizeMaterial(o, color)
  })

  const add = (geom, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geom, mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.castShadow = true
    root.add(m)
    return m
  }

  // FBX 没有贴图，也没有独立眼白/眼瞳；保留原模型眼窝，
  // 只在眼窝位置贴一张很小的眼睛贴片，不再往脸上叠漂浮的球体。
  const box0 = new THREE.Box3().setFromObject(root)
  const size0 = box0.getSize(new THREE.Vector3())
  const center0 = box0.getCenter(new THREE.Vector3())
  const base = new THREE.Color(color ?? 0xffffff)
  const white = new THREE.Color(0xfff7e4)
  const irisColors = { dino: 0x4b8b45, capyA: 0x397a8f, bullA: 0x6b4b2a }
  const iris = new THREE.Color(irisColors[id] ?? 0x4b8b45)
  const pupil = new THREE.Color(0x2b2118)
  const bellyColor = new THREE.Color(0xffe6ad)
  const muzzleColor = new THREE.Color(
    id === 'bullA' ? 0xf2b7a4 : id === 'capyA' ? 0xe8a75b : 0xf5b04a
  )
  const hornColor = new THREE.Color(0x6c4a2f)
  const hoofColor = new THREE.Color(0x4f3422)
  const eyeProfiles = {
    dino: { y: 0.70, x: 0.105, rx: 0.065, ry: 0.050 },
    capyA: { y: 0.68, x: 0.135, rx: 0.062, ry: 0.046 },
    bullA: { y: 0.73, x: 0.085, rx: 0.060, ry: 0.044 }
  }
  const eyeProfile = eyeProfiles[id]
  const paint = new THREE.Color()
  root.updateMatrixWorld(true)
  root.traverse((mesh) => {
    if (!mesh.isMesh) return
    const pos = mesh.geometry.attributes.position
    if (!pos) return
    const colors = new Float32Array(pos.count * 3)
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      mesh.localToWorld(v)
      const x = (v.x - center0.x) / size0.x
      const y = (v.y - box0.min.y) / size0.y
      const z = (v.z - center0.z) / size0.z
      paint.copy(base)

      // 眼睛/嘴/肚皮全部用顶点色直接画在原模型表面，不再叠加会浮起来的贴片。
      if (z > 0.10) {
        if (y > 0.22 && y < 0.60 && Math.abs(x) < 0.32) paint.copy(bellyColor)
        if (
          y > (id === 'capyA' ? 0.53 : 0.55) &&
          y < (id === 'capyA' ? 0.62 : 0.63) &&
          Math.abs(x) < 0.16
        ) paint.copy(muzzleColor)
        if (eyeProfile) {
          for (const side of [-1, 1]) {
            const ex = (x - side * eyeProfile.x) / eyeProfile.rx
            const ey = (y - eyeProfile.y) / eyeProfile.ry
            const d = ex * ex + ey * ey
            if (d < 1) {
              paint.copy(white)
              if (d < 0.32) paint.copy(iris)
              if (d < 0.105) paint.copy(pupil)
            }
          }
        }
      }

      if (id === 'bullA' && y > 0.80 && Math.abs(x) > 0.16) paint.copy(hornColor)
      if (id === 'bullA' && y < 0.10) paint.copy(hoofColor)
      colors[i * 3] = paint.r
      colors[i * 3 + 1] = paint.g
      colors[i * 3 + 2] = paint.b
    }
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    mesh.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0
    })
  })

  if (id === 'grubB') {
    // 奶蛙：模型自带颜色；补一条屁股后面的尾巴（原模型尾巴位置在身前）
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xf2d47a, roughness: 0.85 })
    const tail = add(new THREE.ConeGeometry(0.045, 0.22, 10), tailMat, 0, lift + height * 0.25, -0.18)
    tail.rotation.x = -Math.PI / 2
  }

  const box = new THREE.Box3().setFromObject(root)
  return box.getSize(new THREE.Vector3())
}

async function loadRaw(def) {
  if (def.type === 'fbx') {
    const loader = new FBXLoader()
    const obj = await new Promise((resolve, reject) => loader.load(def.url, resolve, undefined, reject))
    let mesh = null
    obj.traverse((o) => {
      if (o.isMesh && !mesh) mesh = o
    })
    if (!mesh) throw new Error('FBX 没有 mesh: ' + def.url)
    stripLowBase(mesh)
    if (def.biggestOnly) keepBiggestComponent(mesh)
    return obj
  }
  const loader = new GLTFLoader()
  const gltf = await new Promise((resolve, reject) => loader.load(def.url, resolve, undefined, reject))
  const obj = gltf.scene
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false
      const old = Array.isArray(o.material) ? o.material[0] : o.material
      const mat = old?.clone ? old.clone() : new THREE.MeshStandardMaterial({ color: 0xffffff })
      if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace
      // glTF PBR 导出的模型可能带着 metallic=1；在校园灯光下会渲染成纯黑。
      mat.metalness = 0.02
      mat.roughness = 0.72
      o.material = mat
    }
  })
  return obj
}

export async function loadClassroomModel(id) {
  if (cache.has(id)) return cache.get(id)
  const def = ASSETS[id]
  if (!def) return null
  const p = (async () => {
    const raw = await loadRaw(def)
    // FBX 源文件 front = +X；GLB 已经按资产规范导出为 front = +Z。
    raw.rotation.y = def.type === 'fbx' ? -Math.PI / 2 : 0
    raw.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(raw)
    const size = box.getSize(new THREE.Vector3())
    const scale = size.y > 0.001 ? def.height / size.y : 1
    const root = new THREE.Group()
    raw.scale.multiplyScalar(scale)
    raw.updateMatrixWorld(true)
    const b2 = new THREE.Box3().setFromObject(raw)
    const c2 = b2.getCenter(new THREE.Vector3())
    raw.position.x -= c2.x
    raw.position.z -= c2.z
    raw.position.y -= b2.min.y
    // 模型是站姿；抬高到接近椅面，让课桌挡住腿，读起来像坐在桌后。
    raw.position.y += 0.36
    root.add(raw)
    const finalSize = tintAndDetail(root, id, def.color, def.height)
    root.userData.characterId = id
    root.userData.size = finalSize
    return root
  })()
  cache.set(id, p)
  try {
    return await p
  } catch (err) {
    cache.delete(id)
    console.warn('[classmates] 角色模型加载失败：', id, err)
    return null
  }
}
