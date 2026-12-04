import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 港中大（深圳）紫金共享单车系统（Task 5-3）
 *
 * 导出签名：
 *   createBicycleSystem({ scene, world, player, input, audio, ui, spots, heightAt, onViolation })
 *
 * 约定与坐标系：
 *   - 遵循 player.js：局部前方为 -Z，+X 为右侧，+Y 为上方；前进方向 (-sin(yaw), 0, -cos(yaw))。
 *   - 3 辆共享单车共用 5 个 InstancedMesh（车架 / 前叉车把篮 / 6 轮子 / 曲柄踏板 / 脚撑），
 *     总计仅 5 draw calls（<= 12），零 PointLight。
 */

const C = {
  purple: 0x5e2d7d,
  purpleAccent: 0x764099,
  gold: 0xd8a83c,
  black: 0x1a1c22,
  silver: 0xcfd5de,
  white: 0xfffef4,
  red: 0xe82828,
  steel: 0x3b424d
}

const WHEEL_R = 0.34
const HEAD_RAKE = 0.3487 // ~20° 前叉倾角
const BIKE_RADIUS = 0.44
const MOUNT_RANGE = 2.5
const DISMOUNT_SIDE = 0.95

const KICKSTAND_DOWN = 0.24
const KICKSTAND_UP = 1.46

const CRUISE_MAX = 8.5
const SPRINT_MAX = 11.5
const REVERSE_MAX = -2.6
const ACCEL_CRUISE = 9.0
const ACCEL_SPRINT = 14.0
const BRAKE_DECEL = 18.0
const REVERSE_ACCEL = 6.5
const COAST_DECEL = 2.0
const COAST_DRAG = 0.14
const MAX_STEER = 0.48
const MAX_ROLL = 0.22
const TURN_RATE = 2.35

const VIOLATION_SPEED = 1.5
const VIOLATION_HOLD = 1.2
const VIOLATION_COOLDOWN = 8.0

const PROMPT_MOUNT = '按 E 骑上校园单车'
const PROMPT_RIDING = '骑行中  Q 下车  B 车铃  M 电台'

const _upAxis = new THREE.Vector3(0, 1, 0)
const _tmpDir = new THREE.Vector3()
const _tmpMid = new THREE.Vector3()
const _tmpQuat = new THREE.Quaternion()
const _tmpColor = new THREE.Color()

/* ---------------- 程序化几何构建与合并 ---------------- */

function preparePart(rawGeo, hexColor) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone()
  rawGeo.dispose()
  if (!g.attributes.normal) g.computeVertexNormals()
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
  }
  const count = g.attributes.position.count
  const colors = new Float32Array(count * 3)
  _tmpColor.setHex(hexColor)
  for (let i = 0; i < count; i++) {
    const o = i * 3
    colors[o] = _tmpColor.r
    colors[o + 1] = _tmpColor.g
    colors[o + 2] = _tmpColor.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

function mergeColoredParts(parts) {
  const prepared = parts.map((p) => preparePart(p.geo, p.color))
  const merged = mergeGeometries(prepared, false)
  for (const g of prepared) g.dispose()
  return merged
}

function makeTube(p1, p2, rTop, rBot = rTop, radialSegs = 8) {
  const a = new THREE.Vector3(p1[0], p1[1], p1[2])
  const b = new THREE.Vector3(p2[0], p2[1], p2[2])
  _tmpDir.subVectors(b, a)
  const len = _tmpDir.length() || 0.001
  _tmpDir.divideScalar(len)
  _tmpMid.addVectors(a, b).multiplyScalar(0.5)
  _tmpQuat.setFromUnitVectors(_upAxis, _tmpDir)
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegs)
  geo.applyQuaternion(_tmpQuat)
  geo.translate(_tmpMid.x, _tmpMid.y, _tmpMid.z)
  return geo
}

function makeBox(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d)
  if (rx) geo.rotateX(rx)
  if (ry) geo.rotateY(ry)
  if (rz) geo.rotateZ(rz)
  geo.translate(x, y, z)
  return geo
}

function makeSphere(r, sx, sy, sz, x, y, z, segW = 12, segH = 8) {
  const geo = new THREE.SphereGeometry(r, segW, segH)
  geo.scale(sx, sy, sz)
  geo.translate(x, y, z)
  return geo
}

function buildBikeGeometries() {
  // 1. 菱形主车架 + 车座 + 挡泥板 + 尾灯
  const frameParts = [
    // 上管、下管、立管、头管（紫罗兰金属漆）
    { geo: makeTube([0, 0.74, -0.35], [0, 0.68, 0.2], 0.02, 0.02, 10), color: C.purple },
    { geo: makeTube([0, 0.58, -0.42], [0, 0.32, 0.06], 0.025, 0.025, 10), color: C.purple },
    { geo: makeTube([0, 0.32, 0.06], [0, 0.73, 0.22], 0.022, 0.022, 10), color: C.purple },
    { geo: makeTube([0, 0.78, -0.35], [0, 0.56, -0.43], 0.028, 0.028, 12), color: C.purple },
    // 嵌金头管装饰环 & 下管校徽金饰条
    { geo: makeTube([0, 0.775, -0.352], [0, 0.745, -0.363], 0.031, 0.031, 12), color: C.gold },
    { geo: makeTube([0, 0.59, -0.419], [0, 0.562, -0.429], 0.031, 0.031, 12), color: C.gold },
    { geo: makeTube([0, 0.51, -0.29], [0, 0.39, -0.07], 0.027, 0.027, 10), color: C.gold },
    // 左右后下叉 & 后上叉
    { geo: makeTube([-0.032, 0.32, 0.06], [-0.056, 0.34, 0.54], 0.014, 0.012, 8), color: C.purple },
    { geo: makeTube([0.032, 0.32, 0.06], [0.056, 0.34, 0.54], 0.014, 0.012, 8), color: C.purple },
    { geo: makeTube([-0.024, 0.68, 0.2], [-0.056, 0.34, 0.54], 0.012, 0.011, 8), color: C.purple },
    { geo: makeTube([0.024, 0.68, 0.2], [0.056, 0.34, 0.54], 0.012, 0.011, 8), color: C.purple },
    // 链条护壳（紫金双色）
    { geo: makeTube([0.044, 0.32, 0.06], [0.056, 0.34, 0.54], 0.022, 0.018, 8), color: C.purpleAccent },
    // 座管 & 黑色坐垫
    { geo: makeTube([0, 0.72, 0.216], [0, 0.81, 0.25], 0.015, 0.015, 8), color: C.silver },
    { geo: makeSphere(0.11, 0.9, 0.36, 1.35, 0, 0.825, 0.265, 14, 10), color: C.black },
    { geo: makeBox(0.06, 0.028, 0.12, 0, 0.822, 0.17), color: C.black },
    // 后挡泥板 & 尾部警示红灯
    { geo: makeTube([0, 0.69, 0.42], [0, 0.64, 0.64], 0.026, 0.024, 8), color: C.purpleAccent },
    { geo: makeBox(0.056, 0.042, 0.032, 0, 0.635, 0.655), color: C.red },
    // 后轮螺母/轴端帽
    { geo: makeBox(0.14, 0.028, 0.028, 0, 0.34, 0.54), color: C.silver }
  ]

  // 2. 前叉 + 车把 + 镶金前车篮 + 白色前车灯（全部挂在 steeringPivot 局部空间）
  // headTilt 在 (0, 0.67, -0.39)，rotation.x = HEAD_RAKE，前轮轴在 local (0, -0.355, -0.03)
  const steeringParts = [
    // 立管把立（沿 local +Y 伸出）
    { geo: makeTube([0, -0.08, 0], [0, 0.24, 0], 0.017, 0.019, 10), color: C.silver },
    { geo: makeTube([0, 0.23, 0], [0, 0.245, -0.055], 0.017, 0.017, 8), color: C.silver },
    // 车把横梁（带微微后掠）+ 黑色橡胶把套 + 车铃小金盖
    { geo: makeTube([-0.14, 0.245, -0.055], [0.14, 0.245, -0.055], 0.013, 0.013, 8), color: C.silver },
    { geo: makeTube([-0.14, 0.245, -0.055], [-0.265, 0.24, -0.01], 0.018, 0.018, 8), color: C.black },
    { geo: makeTube([0.14, 0.245, -0.055], [0.265, 0.24, -0.01], 0.018, 0.018, 8), color: C.black },
    { geo: makeSphere(0.024, 1, 0.7, 1, -0.13, 0.268, -0.048, 10, 6), color: C.gold },
    // 镶金前叉肩 & 左右前叉腿
    { geo: makeBox(0.145, 0.036, 0.045, 0, -0.09, -0.008), color: C.gold },
    { geo: makeTube([-0.06, -0.09, 0], [-0.06, -0.355, -0.03], 0.017, 0.013, 8), color: C.gold },
    { geo: makeTube([0.06, -0.09, 0], [0.06, -0.355, -0.03], 0.017, 0.013, 8), color: C.gold },
    // 前车篮支架
    { geo: makeTube([0, -0.075, -0.02], [0, -0.015, -0.17], 0.012, 0.012, 6), color: C.gold },
    // 镶金前车篮（底盘 + 上/中框 + 四角立柱 + 护栏）
    { geo: makeBox(0.27, 0.016, 0.21, 0, -0.012, -0.2), color: C.gold },
    { geo: makeBox(0.28, 0.016, 0.016, 0, 0.16, -0.095), color: C.gold },
    { geo: makeBox(0.28, 0.016, 0.016, 0, 0.16, -0.305), color: C.gold },
    { geo: makeBox(0.016, 0.016, 0.21, -0.135, 0.16, -0.2), color: C.gold },
    { geo: makeBox(0.016, 0.016, 0.21, 0.135, 0.16, -0.2), color: C.gold },
    { geo: makeBox(0.275, 0.012, 0.012, 0, 0.075, -0.095), color: C.gold },
    { geo: makeBox(0.275, 0.012, 0.012, 0, 0.075, -0.305), color: C.gold },
    { geo: makeBox(0.012, 0.012, 0.21, -0.135, 0.075, -0.2), color: C.gold },
    { geo: makeBox(0.012, 0.012, 0.21, 0.135, 0.075, -0.2), color: C.gold },
    { geo: makeTube([-0.135, -0.01, -0.095], [-0.135, 0.16, -0.095], 0.009, 0.009, 6), color: C.gold },
    { geo: makeTube([0.135, -0.01, -0.095], [0.135, 0.16, -0.095], 0.009, 0.009, 6), color: C.gold },
    { geo: makeTube([-0.135, -0.01, -0.305], [-0.135, 0.16, -0.305], 0.009, 0.009, 6), color: C.gold },
    { geo: makeTube([0.135, -0.01, -0.305], [0.135, 0.16, -0.305], 0.009, 0.009, 6), color: C.gold },
    { geo: makeTube([0, -0.01, -0.305], [0, 0.16, -0.305], 0.007, 0.007, 6), color: C.gold },
    { geo: makeTube([-0.07, -0.01, -0.305], [-0.07, 0.16, -0.305], 0.007, 0.007, 6), color: C.gold },
    { geo: makeTube([0.07, -0.01, -0.305], [0.07, 0.16, -0.305], 0.007, 0.007, 6), color: C.gold },
    // 车篮前方白色前车灯（黑灯壳 + 白灯面，零 PointLight）
    { geo: makeBox(0.068, 0.056, 0.044, 0, 0.03, -0.32), color: C.black },
    { geo: makeBox(0.056, 0.044, 0.014, 0, 0.03, -0.344), color: C.white }
  ]

  // 3. 车轮（黑色橡胶胎 + 银灰轮毂与辐条）
  const tireGeo = new THREE.TorusGeometry(0.308, 0.032, 10, 28)
  tireGeo.rotateY(Math.PI / 2)
  const rimGeo = new THREE.TorusGeometry(0.274, 0.014, 8, 24)
  rimGeo.rotateY(Math.PI / 2)
  const hubGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10)
  hubGeo.rotateZ(Math.PI / 2)

  const wheelParts = [
    { geo: tireGeo, color: C.black },
    { geo: rimGeo, color: C.silver },
    { geo: hubGeo, color: C.silver }
  ]
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI
    const spoke = new THREE.CylinderGeometry(0.0045, 0.0045, 0.54, 5)
    spoke.rotateX(a)
    spoke.translate(i % 2 === 0 ? 0.012 : -0.012, 0, 0)
    wheelParts.push({ geo: spoke, color: C.silver })
  }

  // 4. 踏板曲柄（银色链盘 + 曲柄臂 + 黑色踏板）
  const ringGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.012, 16)
  ringGeo.rotateZ(Math.PI / 2)
  ringGeo.translate(0.035, 0, 0)
  const crankParts = [
    { geo: ringGeo, color: C.silver },
    { geo: makeTube([-0.075, 0, 0], [-0.075, -0.145, 0], 0.011, 0.009, 6), color: C.silver },
    { geo: makeTube([0.075, 0, 0], [0.075, 0.145, 0], 0.011, 0.009, 6), color: C.silver },
    { geo: makeBox(0.08, 0.022, 0.064, -0.125, -0.145, 0), color: C.black },
    { geo: makeBox(0.08, 0.022, 0.064, 0.125, 0.145, 0), color: C.black }
  ]

  // 5. 脚撑（从枢轴向下伸出）
  const kickstandParts = [
    { geo: makeTube([0, 0, 0], [0, -0.33, 0], 0.011, 0.009, 6), color: C.steel },
    { geo: makeBox(0.045, 0.016, 0.045, 0, -0.335, 0), color: C.steel }
  ]

  return {
    frameGeo: mergeColoredParts(frameParts),
    steeringGeo: mergeColoredParts(steeringParts),
    wheelGeo: mergeColoredParts(wheelParts),
    crankGeo: mergeColoredParts(crankParts),
    kickstandGeo: mergeColoredParts(kickstandParts)
  }
}

/* ---------------- 碰撞与地面高度工具 ---------------- */

function pointInPoly(x, z, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const zi = poly[i][1]
    const xj = poly[j][0]
    const zj = poly[j][1]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

function boxOverlaps(p, b, radius) {
  const cx = Math.max(b.min.x, Math.min(p.x, b.max.x))
  const cz = Math.max(b.min.z, Math.min(p.z, b.max.z))
  const dx = p.x - cx
  const dz = p.z - cz
  return dx * dx + dz * dz < (radius - 0.004) * (radius - 0.004)
}

function resolveBoxes(p, boxes, radius) {
  if (!boxes || !boxes.length) return
  for (let pass = 0; pass < 3; pass++) {
    let hit = false
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x))
      const cz = Math.max(b.min.z, Math.min(p.z, b.max.z))
      const dx = p.x - cx
      const dz = p.z - cz
      const d2 = dx * dx + dz * dz
      if (d2 >= radius * radius) continue
      hit = true
      if (d2 < 1e-8) {
        const left = p.x - b.min.x
        const right = b.max.x - p.x
        const back = p.z - b.min.z
        const front = b.max.z - p.z
        const m = Math.min(left, right, back, front)
        if (m === left) p.x = b.min.x - radius
        else if (m === right) p.x = b.max.x + radius
        else if (m === back) p.z = b.min.z - radius
        else p.z = b.max.z + radius
        continue
      }
      const d = Math.sqrt(d2)
      p.x += (dx / d) * (radius - d)
      p.z += (dz / d) * (radius - d)
    }
    if (!hit) break
  }
}

function resolvePolys(p, list, radius) {
  if (!list || !list.length) return
  for (let pass = 0; pass < 4; pass++) {
    let hit = false
    for (let k = 0; k < list.length; k++) {
      const item = list[k]
      const b = item.bbox
      if (p.x < b.minX - radius || p.x > b.maxX + radius || p.z < b.minZ - radius || p.z > b.maxZ + radius) continue

      const poly = item.poly
      let bx = 0
      let bz = 0
      let bd = Infinity
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]
        const c = poly[(i + 1) % poly.length]
        const ex = c[0] - a[0]
        const ez = c[1] - a[1]
        const len2 = ex * ex + ez * ez || 1
        let tt = ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / len2
        tt = Math.max(0, Math.min(1, tt))
        const px = a[0] + ex * tt
        const pz = a[1] + ez * tt
        const d = (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz)
        if (d < bd) {
          bd = d
          bx = px
          bz = pz
        }
      }

      const inside = pointInPoly(p.x, p.z, poly)
      const dist = Math.sqrt(bd)
      if (inside) {
        let dx = p.x - bx
        let dz = p.z - bz
        let len = Math.hypot(dx, dz)
        if (len < 1e-4) {
          dx = 0
          dz = 1
          len = 1
        }
        p.x = bx - (dx / len) * radius
        p.z = bz - (dz / len) * radius
        hit = true
      } else if (dist < radius) {
        let dx = p.x - bx
        let dz = p.z - bz
        let len = Math.hypot(dx, dz)
        if (len < 1e-4) {
          dx = 0
          dz = 1
          len = 1
        }
        p.x = bx + (dx / len) * radius
        p.z = bz + (dz / len) * radius
        hit = true
      }
    }
    if (!hit) break
  }
}

function containPoly(p, poly, radius) {
  if (pointInPoly(p.x, p.z, poly)) return
  let bx = 0
  let bz = 0
  let bd = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const c = poly[(i + 1) % poly.length]
    const ex = c[0] - a[0]
    const ez = c[1] - a[1]
    const len2 = ex * ex + ez * ez || 1
    let tt = ((p.x - a[0]) * ex + (p.z - a[1]) * ez) / len2
    tt = Math.max(0, Math.min(1, tt))
    const px = a[0] + ex * tt
    const pz = a[1] + ez * tt
    const d = (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz)
    if (d < bd) {
      bd = d
      bx = px
      bz = pz
    }
  }
  const dx = bx - p.x
  const dz = bz - p.z
  const len = Math.hypot(dx, dz) || 1
  p.x = bx + (dx / len) * radius
  p.z = bz + (dz / len) * radius
}

function isZoneFree(zone, p, radius) {
  if (!zone) return true
  if (zone.bounds) {
    if (p.x < zone.bounds.min.x || p.x > zone.bounds.max.x || p.z < zone.bounds.min.z || p.z > zone.bounds.max.z) {
      return false
    }
  }
  if (zone.containPoly && !pointInPoly(p.x, p.z, zone.containPoly)) return false
  if (zone.polyColliders) {
    for (const item of zone.polyColliders) {
      const b = item.bbox
      if (p.x < b.minX - radius || p.x > b.maxX + radius || p.z < b.minZ - radius || p.z > b.maxZ + radius) continue
      if (pointInPoly(p.x, p.z, item.poly)) return false
    }
  } else if (zone.colliders) {
    for (const b of zone.colliders) if (boxOverlaps(p, b, radius)) return false
  }
  if (zone.extraColliders) {
    for (const b of zone.extraColliders) if (boxOverlaps(p, b, radius)) return false
  }
  if (zone.treeColliders) {
    for (const b of zone.treeColliders) if (boxOverlaps(p, b, radius)) return false
  }
  return true
}

function findEscape(zone, from, radius) {
  const test = { x: 0, z: 0 }
  for (const r of [0.4, 0.7, 1.05, 1.5, 2.1, 2.8]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      test.x = from.x + Math.cos(a) * r
      test.z = from.z + Math.sin(a) * r
      if (isZoneFree(zone, test, radius)) return { x: test.x, z: test.z }
    }
  }
  return null
}

/* ---------------- 主系统 ---------------- */

export function createBicycleSystem({
  scene,
  world,
  player,
  input,
  audio,
  ui,
  spots = [],
  heightAt,
  onViolation,
  onDismount
} = {}) {
  const outdoorZone = world?.zones?.outdoor || null
  const spotList = Array.isArray(spots) ? spots : []

  function sampleGroundY(x, z) {
    if (player && typeof player.groundHeightAt === 'function') {
      return player.groundHeightAt(x, z, outdoorZone)
    }
    let y = typeof heightAt === 'function' ? heightAt(x, z) : 0
    const pads = world?.stepPads
    if (pads && pads.length) {
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i]
        const dx = x - p.x
        const dz = z - p.z
        const lx = p.cos * dx - p.sin * dz
        const lz = p.sin * dx + p.cos * dz
        if (Math.abs(lx) <= p.hx && Math.abs(lz) <= p.hz && p.top > y) y = p.top
      }
    }
    return y
  }

  function resolveOutdoor(pos, radius = BIKE_RADIUS) {
    if (!outdoorZone) return
    if (outdoorZone.containPoly) containPoly(pos, outdoorZone.containPoly, radius)
    else if (outdoorZone.polyColliders) resolvePolys(pos, outdoorZone.polyColliders, radius)
    else if (outdoorZone.colliders) resolveBoxes(pos, outdoorZone.colliders, radius)

    if (outdoorZone.extraColliders) resolveBoxes(pos, outdoorZone.extraColliders, radius)
    if (outdoorZone.treeColliders) resolveBoxes(pos, outdoorZone.treeColliders, radius)

    if (outdoorZone.bounds) {
      pos.x = Math.min(outdoorZone.bounds.max.x, Math.max(outdoorZone.bounds.min.x, pos.x))
      pos.z = Math.min(outdoorZone.bounds.max.z, Math.max(outdoorZone.bounds.min.z, pos.z))
    }
  }

  // 构建 3 辆共用的实例化网格（总计 5 draw calls，零 PointLight）
  const bikesRoot = new THREE.Group()
  bikesRoot.name = 'campus-bicycles'
  const bikes = []
  let frameInst = null
  let steeringInst = null
  let wheelInst = null
  let crankInst = null
  let kickstandInst = null

  if (scene && spotList.length > 0) {
    const geos = buildBikeGeometries()
    const count = spotList.length

    const frameMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.45
    })
    const steeringMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.52
    })
    const wheelMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.36
    })
    const crankMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      metalness: 0.55
    })
    const kickstandMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.58
    })

    frameInst = new THREE.InstancedMesh(geos.frameGeo, frameMat, count)
    steeringInst = new THREE.InstancedMesh(geos.steeringGeo, steeringMat, count)
    wheelInst = new THREE.InstancedMesh(geos.wheelGeo, wheelMat, count * 2)
    crankInst = new THREE.InstancedMesh(geos.crankGeo, crankMat, count)
    kickstandInst = new THREE.InstancedMesh(geos.kickstandGeo, kickstandMat, count)

    for (const inst of [frameInst, steeringInst, wheelInst, crankInst, kickstandInst]) {
      inst.castShadow = true
      inst.receiveShadow = true
      inst.frustumCulled = false
      bikesRoot.add(inst)
    }
    scene.add(bikesRoot)
  }

  for (let i = 0; i < spotList.length; i++) {
    const spot = spotList[i]
    const group = new THREE.Group()
    group.name = spot.id || `bike_${i}`
    group.rotation.order = 'YXZ'

    const frameNode = new THREE.Object3D()
    group.add(frameNode)

    const headTilt = new THREE.Object3D()
    headTilt.position.set(0, 0.67, -0.39)
    headTilt.rotation.x = HEAD_RAKE
    group.add(headTilt)

    const steeringPivot = new THREE.Group()
    headTilt.add(steeringPivot)

    const wheelFront = new THREE.Group()
    wheelFront.position.set(0, -0.355, -0.03)
    steeringPivot.add(wheelFront)

    const wheelRear = new THREE.Group()
    wheelRear.position.set(0, WHEEL_R, 0.54)
    group.add(wheelRear)

    const crank = new THREE.Group()
    crank.position.set(0, 0.32, 0.06)
    group.add(crank)

    const kickstand = new THREE.Group()
    kickstand.position.set(-0.06, 0.32, 0.16)
    group.add(kickstand)

    bikesRoot.add(group)

    const groundY = sampleGroundY(spot.x, spot.z)
    const bike = {
      index: i,
      id: spot.id || `bike_${i}`,
      label: spot.label || '校园紫金单车',
      spot,
      pos: new THREE.Vector3(spot.x, groundY, spot.z),
      yaw: spot.yaw || 0,
      pitch: 0,
      roll: 0,
      steerAngle: 0,
      wheelAngle: 0,
      crankAngle: 0,
      kickstandAngle: KICKSTAND_DOWN,
      mounted: false,
      group,
      frameNode,
      steeringPivot,
      wheelFront,
      wheelRear,
      crank,
      kickstand
    }
    bikes.push(bike)
  }

  /* ---------------- 运行状态 ---------------- */
  let riding = false
  let activeBike = null
  let speed = 0
  let steerAngle = 0
  let leanRoll = 0
  let fovBoost = 0
  let idleTime = 0
  let phoneViolationTimer = 0
  let violationCooldown = 0
  let localAudioCtx = null
  let localAudioMaster = null
  const safeRidePos = new THREE.Vector3()

  function syncBikeNode(bike, breatheScale = 1, breatheY = 0) {
    bike.group.position.set(bike.pos.x, bike.pos.y + breatheY, bike.pos.z)
    bike.group.rotation.set(bike.pitch, bike.yaw, bike.roll, 'YXZ')
    bike.group.scale.setScalar(breatheScale)

    bike.steeringPivot.rotation.y = bike.steerAngle
    bike.wheelFront.rotation.x = bike.wheelAngle
    bike.wheelRear.rotation.x = bike.wheelAngle
    bike.crank.rotation.x = bike.crankAngle
    bike.kickstand.rotation.x = bike.kickstandAngle
    bike.kickstand.rotation.z = bike.mounted ? -0.04 : -0.22
  }

  function syncInstances() {
    if (!frameInst) return
    for (let i = 0; i < bikes.length; i++) {
      const b = bikes[i]
      b.group.updateMatrixWorld(true)
      frameInst.setMatrixAt(i, b.frameNode.matrixWorld)
      steeringInst.setMatrixAt(i, b.steeringPivot.matrixWorld)
      wheelInst.setMatrixAt(i * 2, b.wheelFront.matrixWorld)
      wheelInst.setMatrixAt(i * 2 + 1, b.wheelRear.matrixWorld)
      crankInst.setMatrixAt(i, b.crank.matrixWorld)
      kickstandInst.setMatrixAt(i, b.kickstand.matrixWorld)
    }
    frameInst.instanceMatrix.needsUpdate = true
    steeringInst.instanceMatrix.needsUpdate = true
    wheelInst.instanceMatrix.needsUpdate = true
    crankInst.instanceMatrix.needsUpdate = true
    kickstandInst.instanceMatrix.needsUpdate = true
  }

  // 初始同步一次停放位姿
  for (const b of bikes) syncBikeNode(b)
  syncInstances()

  /* ---------------- 小龙骑姿同步与还原 ---------------- */

  function applyDragonRidePose(dt, bike, wantSprint) {
    const dragon = player?.dragon
    if (!dragon || !player?.group) return

    // 先驱动一次静息动画保留翅膀扇动与尾巴摆动，再覆盖车座骑行姿态
    dragon.update?.(dt, {
      moving: false,
      sprinting: false,
      grounded: true,
      vy: 0,
      speed: 0,
      airHeight: 0,
      groundPitch: 0,
      groundRoll: 0,
      footLift: [0, 0]
    })

    player.group.rotation.order = 'YXZ'
    player.group.rotation.x = bike.pitch * 0.65
    player.group.rotation.z = bike.roll

    const bob = dragon.group?.children?.[0]
    const body = dragon.body
    const legs = dragon.legs
    const blob = dragon.blob

    const absSpeed = Math.abs(speed)
    const speedRatio = Math.min(1, absSpeed / CRUISE_MAX)
    const sprintRatio = wantSprint && absSpeed > 4.0 ? Math.min(1, (absSpeed - 4.0) / (SPRINT_MAX - 4.0)) : 0

    if (bob) {
      const pedalBob = Math.sin(bike.crankAngle * 2) * 0.014 * speedRatio
      const idleBreathe = Math.sin(idleTime * 2.1) * 0.005 * (1 - speedRatio)
      bob.position.set(0, 0.285 + pedalBob + idleBreathe, 0.175)
      bob.rotation.set(0, 0, 0)
    }

    if (body) {
      body.position.y = dragon.bodyLift
      body.rotation.x = -0.18 - 0.12 * sprintRatio
      body.rotation.y = -bike.steerAngle * 0.18
      body.rotation.z = 0
    }

    if (Array.isArray(legs)) {
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i]
        const phase = bike.crankAngle + (leg.side < 0 ? Math.PI : 0)
        const up = Math.cos(phase)
        const fwd = -Math.sin(phase)
        leg.hip.rotation.x = 0.72 + up * 0.28 + fwd * 0.16
        leg.hip.rotation.z = leg.side * 0.16
        leg.knee.rotation.x = -0.95 - up * 0.36 + fwd * 0.18
        leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x) * 0.85
        leg.ankle.position.y = -0.13
      }
    }

    if (blob) {
      blob.rotation.set(-Math.PI / 2, 0, 0)
      blob.position.y = 0.02
      blob.scale.setScalar(1.04)
      if (blob.material) blob.material.opacity = 0.82
    }

    if (player.phone) {
      player.phone.position.x = -0.44
      player.phone.position.z = -0.16
    }
  }

  function restoreDragonStandingPose() {
    if (!player?.group) return
    player.group.rotation.order = 'XYZ'
    player.group.rotation.set(0, player.yaw, 0)
    player.group.position.copy(player.pos)

    const dragon = player.dragon
    if (!dragon) return
    const bob = dragon.group?.children?.[0]
    if (bob) {
      bob.position.set(0, 0, 0)
      bob.rotation.set(0, 0, 0)
    }
    if (dragon.body) {
      dragon.body.position.set(0, dragon.bodyLift, 0)
      dragon.body.rotation.set(0, 0, 0)
    }
    if (Array.isArray(dragon.legs)) {
      for (const leg of dragon.legs) {
        leg.hip.rotation.set(0, 0, 0)
        leg.knee.rotation.set(0, 0, 0)
        leg.ankle.rotation.set(0, 0, 0)
        leg.ankle.position.y = -0.13
      }
    }
    if (dragon.blob) {
      dragon.blob.rotation.set(-Math.PI / 2, 0, 0)
      dragon.blob.position.y = 0.02
      dragon.blob.scale.setScalar(1)
    }
    if (player.phone) {
      player.phone.position.set(-0.46, player.phoneBaseY, -0.3)
    }
    dragon.update?.(0.016, {
      moving: false,
      sprinting: false,
      grounded: true,
      vy: 0,
      speed: 0,
      airHeight: 0,
      groundPitch: 0,
      groundRoll: 0,
      footLift: [0, 0]
    })
  }

  /* ---------------- 交互与核心方法 ---------------- */

  function findNearestBike(maxRange = Infinity) {
    if (!player?.pos || bikes.length === 0) return null
    let best = null
    let bestDist = maxRange
    for (let i = 0; i < bikes.length; i++) {
      const b = bikes[i]
      const d = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z)
      if (d <= bestDist) {
        bestDist = d
        best = b
      }
    }
    return best
  }

  function tryMount() {
    if (riding || !player || player.zone !== 'outdoor') return false
    const bike = findNearestBike(MOUNT_RANGE)
    if (!bike) return false

    riding = true
    activeBike = bike
    bike.mounted = true
    speed = 0
    steerAngle = 0
    leanRoll = 0
    fovBoost = 0
    phoneViolationTimer = 0

    const gy = sampleGroundY(bike.pos.x, bike.pos.z)
    bike.pos.y = gy
    bike.roll = 0
    bike.pitch = 0
    bike.kickstandAngle = KICKSTAND_UP

    player.pos.set(bike.pos.x, gy, bike.pos.z)
    player.prev.copy(player.pos)
    player.yaw = bike.yaw
    player.vel.set(0, 0, 0)
    player.speed = 0
    player.moving = false
    player.sprinting = false
    player.grounded = true
    player.vy = 0
    player.airHeight = 0
    player.groundPitch = 0
    player.groundRoll = 0
    safeRidePos.copy(player.pos)

    applyDragonRidePose(0.016, bike, false)
    syncBikeNode(bike)
    syncInstances()

    audio?.select?.()
    return true
  }

  function dismount(silent = false) {
    if (!riding || !activeBike) return

    const bike = activeBike
    const yaw = player?.yaw ?? bike.yaw
    const rx = Math.cos(yaw)
    const rz = -Math.sin(yaw)

    // 单车稳稳停在玩家右侧 0.95m 的贴地位置，并避开墙体/树干
    const parkPos = {
      x: player.pos.x + rx * DISMOUNT_SIDE,
      z: player.pos.z + rz * DISMOUNT_SIDE
    }
    resolveOutdoor(parkPos, BIKE_RADIUS)
    if (!isZoneFree(outdoorZone, parkPos, BIKE_RADIUS)) {
      const esc = findEscape(outdoorZone, player.pos, BIKE_RADIUS)
      if (esc) {
        parkPos.x = esc.x
        parkPos.z = esc.z
      } else {
        parkPos.x = player.pos.x
        parkPos.z = player.pos.z
      }
    }

    bike.pos.set(parkPos.x, sampleGroundY(parkPos.x, parkPos.z), parkPos.z)
    bike.yaw = yaw
    bike.roll = 0
    bike.pitch = 0
    bike.steerAngle = 0
    bike.kickstandAngle = KICKSTAND_DOWN
    bike.mounted = false

    riding = false
    activeBike = null
    speed = 0
    steerAngle = 0
    leanRoll = 0
    fovBoost = 0
    phoneViolationTimer = 0

    if (player) {
      player.vel.set(0, 0, 0)
      player.speed = 0
      player.moving = false
      player.sprinting = false
      player.grounded = true
      player.vy = 0
      player.prev.copy(player.pos)
    }

    restoreDragonStandingPose()
    syncBikeNode(bike)
    syncInstances()

    onDismount?.(silent)
    if (!silent) audio?.select?.()
  }

  function ensureBellContext() {
    if (audio && typeof audio.ensure === 'function') {
      const ctx = audio.ensure()
      if (ctx) return { ctx, dest: audio.master || ctx.destination }
    }
    if (localAudioCtx) return { ctx: localAudioCtx, dest: localAudioMaster || localAudioCtx.destination }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    if (!AC) return null
    localAudioCtx = new AC()
    localAudioMaster = localAudioCtx.createGain()
    localAudioMaster.gain.value = 0.35
    localAudioMaster.connect(localAudioCtx.destination)
    return { ctx: localAudioCtx, dest: localAudioMaster }
  }

  function ringBell() {
    try {
      const res = ensureBellContext()
      if (!res || !res.ctx) return
      const { ctx, dest } = res
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})

      const now = ctx.currentTime
      // 金属双响车铃：1980Hz 基频 + 3960Hz 泛音快速衰减敲击两下
      const strikes = [
        { offset: 0, dur: 0.24, amp: 0.26 },
        { offset: 0.115, dur: 0.42, amp: 0.28 }
      ]
      for (const s of strikes) {
        const t0 = now + s.offset

        const osc1 = ctx.createOscillator()
        const g1 = ctx.createGain()
        osc1.type = 'sine'
        osc1.frequency.setValueAtTime(1980, t0)
        g1.gain.setValueAtTime(0.0001, t0)
        g1.gain.exponentialRampToValueAtTime(s.amp, t0 + 0.004)
        g1.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur)
        osc1.connect(g1).connect(dest)
        osc1.start(t0)
        osc1.stop(t0 + s.dur + 0.02)

        const osc2 = ctx.createOscillator()
        const g2 = ctx.createGain()
        osc2.type = 'sine'
        osc2.frequency.setValueAtTime(3960, t0)
        g2.gain.setValueAtTime(0.0001, t0)
        g2.gain.exponentialRampToValueAtTime(s.amp * 0.45, t0 + 0.003)
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur * 0.68)
        osc2.connect(g2).connect(dest)
        osc2.start(t0)
        osc2.stop(t0 + s.dur * 0.72 + 0.02)
      }
    } catch {
      /* 无 AudioContext 环境静默容错 */
    }
  }

  function update(dt) {
    if (!dt || dt <= 0) return
    idleTime = (idleTime + dt) % 1000
    violationCooldown = Math.max(0, violationCooldown - dt)

    if (!riding || !activeBike || !player) {
      // 未骑行：更新停放单车轻呼吸与脚撑收放平滑
      const nearBike = player?.zone === 'outdoor' ? findNearestBike(MOUNT_RANGE) : null
      for (let i = 0; i < bikes.length; i++) {
        const b = bikes[i]
        b.pos.y = sampleGroundY(b.pos.x, b.pos.z)
        b.roll += (0 - b.roll) * Math.min(1, 10 * dt)
        b.pitch += (0 - b.pitch) * Math.min(1, 10 * dt)
        b.kickstandAngle += (KICKSTAND_DOWN - b.kickstandAngle) * Math.min(1, 10 * dt)
        const isNear = b === nearBike
        const pulse = isNear ? 1 + Math.sin(idleTime * 3.2) * 0.01 : 1
        const lift = isNear ? (Math.sin(idleTime * 3.2) + 1) * 0.006 : 0
        syncBikeNode(b, pulse, lift)
      }
      fovBoost += (0 - fovBoost) * Math.min(1, 7 * dt)
      if (fovBoost < 0.01) fovBoost = 0
      syncInstances()
      return
    }

    // 骑行时若意外切出室外区域，安全自动下车
    if (player.zone !== 'outdoor') {
      dismount(true)
      return
    }

    const bike = activeBike
    const fwdDown = !!(input?.isDown?.('KeyW') || input?.isDown?.('ArrowUp'))
    const backDown = !!(input?.isDown?.('KeyS') || input?.isDown?.('ArrowDown'))
    const leftDown = !!(input?.isDown?.('KeyA') || input?.isDown?.('ArrowLeft'))
    const rightDown = !!(input?.isDown?.('KeyD') || input?.isDown?.('ArrowRight'))
    const shiftDown = !!(input?.isDown?.('Shift') || input?.isDown?.('ShiftLeft') || input?.isDown?.('ShiftRight'))

    // 采样前后地形高差，算坡度（上坡减速、下坡微快）
    const curFwdX = -Math.sin(player.yaw)
    const curFwdZ = -Math.cos(player.yaw)
    const hAhead = sampleGroundY(player.pos.x + curFwdX * 0.6, player.pos.z + curFwdZ * 0.6)
    const hBehind = sampleGroundY(player.pos.x - curFwdX * 0.6, player.pos.z - curFwdZ * 0.6)
    const slope = THREE.MathUtils.clamp((hAhead - hBehind) / 1.2, -0.35, 0.35)

    // 纵向速度物理（平滑加减速 + 惯性滑行 + 刹车倒车）
    const wantSprint = fwdDown && shiftDown
    const baseTop = wantSprint ? SPRINT_MAX : CRUISE_MAX
    const slopeMaxAdjust = slope > 0 ? -Math.min(2.2, slope * 6.0) : Math.min(1.4, -slope * 5.0)
    const topForward = Math.max(4.5, baseTop + slopeMaxAdjust)

    if (fwdDown && !backDown) {
      if (speed < 0) {
        speed = Math.min(0, speed + BRAKE_DECEL * dt)
      } else {
        const accel = wantSprint ? ACCEL_SPRINT : ACCEL_CRUISE
        speed += (topForward - speed) * Math.min(1, (accel / topForward) * 1.45 * dt)
      }
    } else if (backDown && !fwdDown) {
      if (speed > 0.25) {
        speed = Math.max(0, speed - BRAKE_DECEL * dt)
      } else {
        speed = Math.max(REVERSE_MAX, speed - REVERSE_ACCEL * dt)
      }
    } else {
      // 松开油门：带滑行惯性缓慢减速
      const drag = COAST_DECEL + Math.abs(speed) * COAST_DRAG
      if (speed > 0) speed = Math.max(0, speed - drag * dt)
      else if (speed < 0) speed = Math.min(0, speed + drag * dt)
    }

    // 坡度重力影响（溜坡/上坡微阻力）
    if (Math.abs(speed) > 0.1 || !fwdDown) {
      speed -= slope * 4.2 * dt
      speed = THREE.MathUtils.clamp(speed, REVERSE_MAX, SPRINT_MAX + 1.5)
      if (!fwdDown && !backDown && Math.abs(speed) < 0.06 && Math.abs(slope) < 0.05) speed = 0
    }

    // 转向与离心压弯倾侧（roll ±0.22 rad）
    const steerInput = (leftDown ? 1 : 0) + (rightDown ? -1 : 0)
    const highSpeedScale = 1 - 0.42 * Math.min(1, Math.abs(speed) / SPRINT_MAX)
    const targetSteer = steerInput * MAX_STEER * highSpeedScale
    steerAngle += (targetSteer - steerAngle) * Math.min(1, 11 * dt)

    const absSpeed = Math.abs(speed)
    const turnAuthority = absSpeed > 0.15 ? Math.min(1, absSpeed / 3.2) : (fwdDown || backDown ? 0.3 : 0)
    const dirSign = speed >= -0.05 ? 1 : -1
    const steerNorm = steerAngle / MAX_STEER
    player.yaw += steerNorm * TURN_RATE * turnAuthority * dirSign * dt

    const targetRoll = steerNorm * MAX_ROLL * Math.min(1, absSpeed / 6.0) * dirSign
    leanRoll += (targetRoll - leanRoll) * Math.min(1, 9.5 * dt)

    // 位移与室外多边形/树干碰撞推出
    const fwdX = -Math.sin(player.yaw)
    const fwdZ = -Math.cos(player.yaw)
    const px0 = player.pos.x
    const pz0 = player.pos.z

    const nextPos = {
      x: px0 + fwdX * speed * dt,
      z: pz0 + fwdZ * speed * dt
    }
    resolveOutdoor(nextPos, BIKE_RADIUS)

    if (!isZoneFree(outdoorZone, nextPos, BIKE_RADIUS)) {
      const esc = findEscape(outdoorZone, nextPos, BIKE_RADIUS)
      if (esc) {
        nextPos.x = esc.x
        nextPos.z = esc.z
      } else if (safeRidePos.lengthSq() > 0 && isZoneFree(outdoorZone, safeRidePos, BIKE_RADIUS)) {
        nextPos.x = safeRidePos.x
        nextPos.z = safeRidePos.z
        speed *= 0.2
      }
    } else {
      safeRidePos.set(nextPos.x, player.pos.y, nextPos.z)
      player.safe?.copy?.(safeRidePos)
    }

    const dx = nextPos.x - px0
    const dz = nextPos.z - pz0
    const actualDist = Math.hypot(dx, dz)
    const wantDist = Math.abs(speed) * dt
    if (wantDist > 0.01 && actualDist < wantDist * 0.42) {
      // 撞墙或顶树时顺着切线滑行并柔和减速
      const proj = (dx * fwdX + dz * fwdZ) / dt
      speed = speed * 0.45 + proj * 0.55
    }

    const groundY = sampleGroundY(nextPos.x, nextPos.z)
    player.pos.set(nextPos.x, groundY, nextPos.z)
    // 与 bike.group 保持零插值漂移，确保小龙稳坐车座
    player.prev.copy(player.pos)
    player.vel.set(dx / dt, 0, dz / dt)
    player.speed = Math.abs(speed)
    player.moving = player.speed > 0.2
    player.sprinting = !!(wantSprint && speed > 4.0)
    player.grounded = true
    player.vy = 0
    player.airHeight = 0
    if (typeof player.stamina === 'number') {
      player.stamina = Math.min(1, player.stamina + 0.35 * dt)
      if (player.overheated && player.stamina >= 0.32) player.overheated = false
    }

    // 更新单车部件姿态与动画
    const signedDist = dx * fwdX + dz * fwdZ
    const hA = sampleGroundY(nextPos.x + fwdX * 0.55, nextPos.z + fwdZ * 0.55)
    const hB = sampleGroundY(nextPos.x - fwdX * 0.55, nextPos.z - fwdZ * 0.55)
    const targetPitch = THREE.MathUtils.clamp(Math.atan2(hA - hB, 1.1), -0.32, 0.32)

    bike.pos.copy(player.pos)
    bike.yaw = player.yaw
    bike.pitch += (targetPitch - bike.pitch) * Math.min(1, 12 * dt)
    bike.roll = leanRoll
    bike.steerAngle = steerAngle
    bike.wheelAngle -= signedDist / WHEEL_R
    if (signedDist > 0.0005) {
      bike.crankAngle -= signedDist * 1.65
    } else if (signedDist < -0.0005) {
      bike.crankAngle -= signedDist * 0.75
    }
    bike.kickstandAngle += (KICKSTAND_UP - bike.kickstandAngle) * Math.min(1, 14 * dt)

    // FOV 疾驰增量（速度 > 4m/s 时平滑映射到 0..11）
    const targetFov =
      absSpeed > 4.0 ? THREE.MathUtils.clamp((absSpeed - 4.0) / (SPRINT_MAX - 4.0), 0, 1) * 11 : 0
    fovBoost += (targetFov - fovBoost) * Math.min(1, 6 * dt)

    // GTA 违规联动：单手骑车看手机（>1.5m/s 且 phoneUp 满 1.2s）
    if (absSpeed > VIOLATION_SPEED && player.phoneUp) {
      if (violationCooldown <= 0) {
        phoneViolationTimer += dt
        if (phoneViolationTimer >= VIOLATION_HOLD) {
          phoneViolationTimer = 0
          violationCooldown = VIOLATION_COOLDOWN
          onViolation?.('bike_phone', 1)
        }
      }
    } else {
      phoneViolationTimer = 0
    }

    applyDragonRidePose(dt, bike, wantSprint)
    syncBikeNode(bike)
    syncInstances()
  }

  function promptText() {
    if (riding) return PROMPT_RIDING
    if (!player || player.zone !== 'outdoor') return ''
    return findNearestBike(MOUNT_RANGE) ? PROMPT_MOUNT : ''
  }

  function reset() {
    if (riding) dismount(true)
    speed = 0
    steerAngle = 0
    leanRoll = 0
    fovBoost = 0
    phoneViolationTimer = 0
    violationCooldown = 0
    for (let i = 0; i < bikes.length; i++) {
      const b = bikes[i]
      const s = b.spot
      b.pos.set(s.x, sampleGroundY(s.x, s.z), s.z)
      b.yaw = s.yaw || 0
      b.pitch = 0
      b.roll = 0
      b.steerAngle = 0
      b.wheelAngle = 0
      b.crankAngle = 0
      b.kickstandAngle = KICKSTAND_DOWN
      b.mounted = false
      syncBikeNode(b)
    }
    syncInstances()
  }

  return {
    update,
    isRiding: () => riding,
    tryMount,
    dismount,
    ringBell,
    promptText,
    getFovBoost: () => fovBoost,
    getSpeed: () => (riding ? Math.abs(speed) : 0),
    reset,
    getBikes: () => bikes.slice()
  }
}
