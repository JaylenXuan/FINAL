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
  grubB: { url: '/models/characters/naiwa-single.glb', type: 'glb', height: 0.96, color: null },
  dino: { url: '/models/characters/nailong.fbx', type: 'fbx', height: 1.04, color: 0xf0a23c },
  capyA: { url: '/models/characters/hippo.fbx', type: 'fbx', height: 0.98, color: 0xe8bd58 },
  bullA: { url: '/models/characters/plush.fbx', type: 'fbx', height: 1.04, color: 0xe6b64f, biggestOnly: true },
  rooA: { url: '/models/characters/rabbit-clean.glb', type: 'glb', height: 0.90, color: null }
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
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x3f7d49, roughness: 0.3 })
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x101312, roughness: 0.2 })
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1f, roughness: 0.8 })
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe97b2f, roughness: 0.75 })
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe9a5a2, roughness: 0.8 })
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7e2b3, roughness: 0.8 })

  // GLB 的材质/贴图保留；FBX 统一上色。
  // 不在模型外面叠加独立五官：静态模型没有骨骼/纹理对齐信息，叠上去会漂浮。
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
      if (old?.map) old.map.colorSpace = THREE.SRGBColorSpace
      if (old) old.roughness = 0.72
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
    // 原始模型 front = +X；转到游戏里 front = +Z
    raw.rotation.y = -Math.PI / 2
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
