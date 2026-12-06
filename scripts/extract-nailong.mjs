import fs from 'node:fs'
import path from 'node:path'

// 从三视图并排的 Tripo GLB 中按图论连通分量无损剥离单只闭合奶龙（不切任何三角面，零破洞），
// 保留原贴图、法线贴图与材质，并居中归零脚底（y = 0）导出为 public/models/characters/nailong-clean.glb。

const SRC = process.argv[2] || 'C:/Users/轩/Documents/xwechat_files/wxid_51l7g32868r222_2c1a/msg/file/2026-12/tripo_convert_d49d6352-080c-479d-b705-451fd89170b1.glb'
const OUT = path.resolve('public/models/characters/nailong-clean.glb')

const buf = fs.readFileSync(SRC)
const jsonLen = buf.readUInt32LE(12)
const gltf = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'))
const binChunkOffset = 20 + jsonLen
const binLen = buf.readUInt32LE(binChunkOffset)
const bin = buf.slice(binChunkOffset + 8, binChunkOffset + 8 + binLen)

const prim = gltf.meshes[0].primitives[0]
const posAcc = gltf.accessors[prim.attributes.POSITION]
const normAcc = prim.attributes.NORMAL != null ? gltf.accessors[prim.attributes.NORMAL] : null
const uvAcc = prim.attributes.TEXCOORD_0 != null ? gltf.accessors[prim.attributes.TEXCOORD_0] : null
const idxAcc = gltf.accessors[prim.indices]

function readAccessorSlice(acc) {
  const bv = gltf.bufferViews[acc.bufferView]
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0)
  return { start, stride: bv.byteStride || 0 }
}

const posInfo = readAccessorSlice(posAcc)
const normInfo = normAcc ? readAccessorSlice(normAcc) : null
const uvInfo = uvAcc ? readAccessorSlice(uvAcc) : null
const idxInfo = readAccessorSlice(idxAcc)

const nVerts = posAcc.count
const pStride = posInfo.stride || 12
const nStride = normInfo ? (normInfo.stride || 12) : 0
const uStride = uvInfo ? (uvInfo.stride || 8) : 0
const isU32 = idxAcc.componentType === 5125

// 并查集：先焊接重合空间顶点（防止 UV 接缝拆开同一角色），再合并所有三角面边
const parent = new Int32Array(nVerts).fill(-1)
function find(x) {
  while (parent[x] >= 0) {
    if (parent[parent[x]] >= 0) parent[x] = parent[parent[x]]
    x = parent[x]
  }
  return x
}
function unite(a, b) {
  a = find(a)
  b = find(b)
  if (a === b) return
  if (parent[a] > parent[b]) [a, b] = [b, a]
  parent[a] += parent[b]
  parent[b] = a
}

const posMap = new Map()
for (let i = 0; i < nVerts; i++) {
  const x = bin.readFloatLE(posInfo.start + i * pStride)
  const y = bin.readFloatLE(posInfo.start + i * pStride + 4)
  const z = bin.readFloatLE(posInfo.start + i * pStride + 8)
  const key = `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`
  if (posMap.has(key)) unite(i, posMap.get(key))
  else posMap.set(key, i)
}

const triCount = idxAcc.count / 3
const tris = new Uint32Array(idxAcc.count)
for (let t = 0; t < triCount; t++) {
  const a = isU32 ? bin.readUInt32LE(idxInfo.start + (t * 3) * 4) : bin.readUInt16LE(idxInfo.start + (t * 3) * 2)
  const b = isU32 ? bin.readUInt32LE(idxInfo.start + (t * 3 + 1) * 4) : bin.readUInt16LE(idxInfo.start + (t * 3 + 1) * 2)
  const c = isU32 ? bin.readUInt32LE(idxInfo.start + (t * 3 + 2) * 4) : bin.readUInt16LE(idxInfo.start + (t * 3 + 2) * 2)
  tris[t * 3] = a
  tris[t * 3 + 1] = b
  tris[t * 3 + 2] = c
  unite(a, b)
  unite(b, c)
}

// 统计所有连通分量，选出顶点数最多的完整单体奶龙（Component 0，3757 顶点）
const compCounts = new Map()
for (let i = 0; i < nVerts; i++) {
  const r = find(i)
  compCounts.set(r, (compCounts.get(r) || 0) + 1)
}
const sortedComps = [...compCounts.entries()].sort((a, b) => b[1] - a[1])
const targetRoot = sortedComps[0][0]
console.log('Detected components:', sortedComps.map(([, cnt]) => cnt), '-> picking largest:', sortedComps[0][1])

// 筛选属于目标连通块的全部三角面并重排顶点索引
const remap = new Int32Array(nVerts).fill(-1)
const usedVerts = []
const keptIdx = []
for (let t = 0; t < triCount; t++) {
  const a = tris[t * 3]
  if (find(a) !== targetRoot) continue
  for (let k = 0; k < 3; k++) {
    const oldV = tris[t * 3 + k]
    let newV = remap[oldV]
    if (newV === -1) {
      newV = usedVerts.length
      remap[oldV] = newV
      usedVerts.push(oldV)
    }
    keptIdx.push(newV)
  }
}

const outVertCount = usedVerts.length
const outPos = new Float32Array(outVertCount * 3)
const outNorm = normAcc ? new Float32Array(outVertCount * 3) : null
const outUv = uvAcc ? new Float32Array(outVertCount * 2) : null

let minX = Infinity, maxX = -Infinity
let minY = Infinity, maxY = -Infinity
let minZ = Infinity, maxZ = -Infinity

for (let i = 0; i < outVertCount; i++) {
  const oldV = usedVerts[i]
  const x = bin.readFloatLE(posInfo.start + oldV * pStride)
  const y = bin.readFloatLE(posInfo.start + oldV * pStride + 4)
  const z = bin.readFloatLE(posInfo.start + oldV * pStride + 8)
  if (x < minX) minX = x; if (x > maxX) maxX = x
  if (y < minY) minY = y; if (y > maxY) maxY = y
  if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
  outPos[i * 3] = x
  outPos[i * 3 + 1] = y
  outPos[i * 3 + 2] = z
  if (outNorm) {
    outNorm[i * 3] = bin.readFloatLE(normInfo.start + oldV * nStride)
    outNorm[i * 3 + 1] = bin.readFloatLE(normInfo.start + oldV * nStride + 4)
    outNorm[i * 3 + 2] = bin.readFloatLE(normInfo.start + oldV * nStride + 8)
  }
  if (outUv) {
    outUv[i * 2] = bin.readFloatLE(uvInfo.start + oldV * uStride)
    outUv[i * 2 + 1] = bin.readFloatLE(uvInfo.start + oldV * uStride + 4)
  }
}

// 归零居中（X/Z 居中于 0，脚底对齐 y = 0）
const cx = (minX + maxX) / 2
const cz = (minZ + maxZ) / 2
const posMin = [Infinity, Infinity, Infinity]
const posMax = [-Infinity, -Infinity, -Infinity]
for (let i = 0; i < outVertCount; i++) {
  const x = outPos[i * 3] - cx
  const y = outPos[i * 3 + 1] - minY
  const z = outPos[i * 3 + 2] - cz
  outPos[i * 3] = x
  outPos[i * 3 + 1] = y
  outPos[i * 3 + 2] = z
  if (x < posMin[0]) posMin[0] = x; if (x > posMax[0]) posMax[0] = x
  if (y < posMin[1]) posMin[1] = y; if (y > posMax[1]) posMax[1] = y
  if (z < posMin[2]) posMin[2] = z; if (z > posMax[2]) posMax[2] = z
}

const outIdx = outVertCount <= 65535 ? new Uint16Array(keptIdx) : new Uint32Array(keptIdx)

// 组装新的紧凑 binary buffer（顶点属性 + 索引 + 原图像缓冲）
const chunks = []
let offset = 0
function pushBuffer(typedOrBuf, target) {
  const raw = Buffer.isBuffer(typedOrBuf)
    ? typedOrBuf
    : Buffer.from(typedOrBuf.buffer, typedOrBuf.byteOffset, typedOrBuf.byteLength)
  const pad = (4 - (raw.length % 4)) % 4
  const bv = { buffer: 0, byteOffset: offset, byteLength: raw.length }
  if (target) bv.target = target
  chunks.push(raw)
  if (pad) chunks.push(Buffer.alloc(pad))
  offset += raw.length + pad
  return bv
}

const bufferViews = []
const accessors = []

const posBvIdx = bufferViews.length
bufferViews.push(pushBuffer(outPos, 34962))
const posAccIdx = accessors.length
accessors.push({
  bufferView: posBvIdx,
  componentType: 5126,
  count: outVertCount,
  type: 'VEC3',
  min: posMin,
  max: posMax
})

const outAttrs = { POSITION: posAccIdx }

if (outNorm) {
  const normBvIdx = bufferViews.length
  bufferViews.push(pushBuffer(outNorm, 34962))
  const normAccIdx = accessors.length
  accessors.push({
    bufferView: normBvIdx,
    componentType: 5126,
    count: outVertCount,
    type: 'VEC3'
  })
  outAttrs.NORMAL = normAccIdx
}

if (outUv) {
  const uvBvIdx = bufferViews.length
  bufferViews.push(pushBuffer(outUv, 34962))
  const uvAccIdx = accessors.length
  accessors.push({
    bufferView: uvBvIdx,
    componentType: 5126,
    count: outVertCount,
    type: 'VEC2'
  })
  outAttrs.TEXCOORD_0 = uvAccIdx
}

const idxBvIdx = bufferViews.length
bufferViews.push(pushBuffer(outIdx, 34963))
const idxAccIdx = accessors.length
accessors.push({
  bufferView: idxBvIdx,
  componentType: outIdx instanceof Uint16Array ? 5123 : 5125,
  count: keptIdx.length,
  type: 'SCALAR',
  min: [0],
  max: [outVertCount - 1]
})

const outImages = []
for (const img of gltf.images || []) {
  const oldBv = gltf.bufferViews[img.bufferView]
  const imgBuf = bin.slice(oldBv.byteOffset || 0, (oldBv.byteOffset || 0) + oldBv.byteLength)
  const newBvIdx = bufferViews.length
  bufferViews.push(pushBuffer(imgBuf))
  outImages.push({ bufferView: newBvIdx, mimeType: img.mimeType })
}

const outBin = Buffer.concat(chunks)
const outJson = {
  asset: { version: '2.0', generator: 'aie1101-nailong-component-extractor' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'nailong_clean', mesh: 0 }],
  meshes: [{ name: 'nailong_clean', primitives: [{ attributes: outAttrs, indices: idxAccIdx, material: 0 }] }],
  materials: gltf.materials || [],
  textures: gltf.textures || [],
  samplers: gltf.samplers || [],
  images: outImages,
  accessors,
  bufferViews,
  buffers: [{ byteLength: outBin.length }]
}

let jsonBuf = Buffer.from(JSON.stringify(outJson), 'utf8')
const jsonPad = (4 - (jsonBuf.length % 4)) % 4
if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)])

const totalLen = 12 + 8 + jsonBuf.length + 8 + outBin.length
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0) // 'glTF'
header.writeUInt32LE(2, 4)
header.writeUInt32LE(totalLen, 8)

const jsonHead = Buffer.alloc(8)
jsonHead.writeUInt32LE(jsonBuf.length, 0)
jsonHead.writeUInt32LE(0x4e4f534a, 4) // 'JSON'

const binHead = Buffer.alloc(8)
binHead.writeUInt32LE(outBin.length, 0)
binHead.writeUInt32LE(0x004e4942, 4) // 'BIN\0'

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, Buffer.concat([header, jsonHead, jsonBuf, binHead, outBin]))
console.log(
  `[OK] Exported ${OUT} | bytes: ${totalLen} | verts: ${outVertCount} | tris: ${keptIdx.length / 3} | bbox: X[${posMin[0].toFixed(3)}..${posMax[0].toFixed(3)}] Y[${posMin[1].toFixed(3)}..${posMax[1].toFixed(3)}] Z[${posMin[2].toFixed(3)}..${posMax[2].toFixed(3)}]`
)
