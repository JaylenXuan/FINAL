import * as THREE from 'three'
import { heightAt, terrainActive } from '../campus/world/terrain.js'

// 校长 / 保安共用同一套：只有外观不同
// 速度定值 4.6（高于玩家步行 3.8、低于玩家冲刺 8.6，走着看手机必被抓，按 Shift 冲刺进门可逃脱）
export const CHASER_SPEED = 4.6
export const CHASE_TIMEOUT = 12

const CHASER_RADIUS = 0.36
const MIN_PEER_SEP = 1.9
const CAPTURE_DIST_FOOT = 1.25
const CAPTURE_DIST_BIKE = 1.58

const TYPES = {
  principal: { color: 0x3a3f46, tint: 0xffffff, scale: 1.0, speed: CHASER_SPEED, height: 1.78 },
  guard: { color: 0x243b5e, tint: 0xc2daff, scale: 0.96, speed: CHASER_SPEED, height: 1.75 }
}

// 用户提供的三视图拆出来的四向立绘：正面 / 左侧 / 背面 / 右侧。
// 每张图按“上半身 / 下半身”切开：上半身保持原图，下半身按左右腿
// （侧视图按整条下身）绕胯部摆动，这样纸片人也能有走路迈腿的动作。
const SPRITE_VIEWS = ['front', 'left', 'back', 'right']
const SPRITE_URLS = {
  front: '/models/chaser/principal_front.png',
  left: '/models/chaser/principal_left.png',
  back: '/models/chaser/principal_back.png',
  right: '/models/chaser/principal_right.png'
}
const SPRITE_W = 0.82
const SPRITE_H = 2.0
const SPRITE_CANVAS_H = 1024
// 三张立绘的大腿分叉线大约都在 690px；用它作为胯部转轴。
const HIP_CANVAS_Y = 690
const HIP_V = 1 - HIP_CANVAS_Y / SPRITE_CANVAS_H
const HIP_WORLD = SPRITE_H * HIP_V
const LEG_H = HIP_WORLD + 0.035
const LEG_PIVOT_X = 0.09
const LEG_LIFT = 0.06
const WALK_RATE = 9.0

function shortestAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

// 用一张全立绘贴图裁出局部四边面：UV 负责裁图，顶点负责位置。
// 这样四向 PNG 不需要再切成十几张小图，加载量和仓库体积都保持很小。
function makeCropGeometry(width, height, u0, v0, u1, v1) {
  const geo = new THREE.PlaneGeometry(width, height)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uv.setXY(i, x > 0 ? u1 : u0, y > 0 ? v1 : v0)
  }
  uv.needsUpdate = true
  return geo
}

function makeShadowTexture() {
  if (typeof document === 'undefined') return null
  const size = 96
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(0,0,0,0.34)')
  g.addColorStop(0.55, 'rgba(0,0,0,0.14)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 圆 vs AABB 推出。和 player.js 同一套手感：校长也不能穿教学楼。
function resolveCircle(p, radius, boxes) {
  if (!boxes || !boxes.length) return
  for (const b of boxes) {
    const cx = Math.max(b.min.x, Math.min(p.x, b.max.x))
    const cz = Math.max(b.min.z, Math.min(p.z, b.max.z))
    let dx = p.x - cx
    let dz = p.z - cz
    const d2 = dx * dx + dz * dz
    if (d2 >= radius * radius) continue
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
}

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

// 精确多边形推出：和 player.js / bicycle.js 同一套几何，避免斜向教学楼粗外接盒在百万大道形成空气墙。
function resolveCirclePolys(p, radius, list) {
  if (!list || !list.length) return
  for (let pass = 0; pass < 4; pass++) {
    let hit = false
    for (const item of list) {
      const b = item.bbox
      if (b && (p.x < b.minX - radius || p.x > b.maxX + radius || p.z < b.minZ - radius || p.z > b.maxZ + radius)) continue
      const poly = item.poly
      if (!poly || poly.length < 3) continue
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

function insideXZ(p, box, pad = 0) {
  return p.x > box.min.x - pad && p.x < box.max.x + pad && p.z > box.min.z - pad && p.z < box.max.z + pad
}

function isZoneClear(p, radius, zone, buildings) {
  if (!zone) return true
  if (zone.bounds) {
    if (
      p.x < zone.bounds.min.x + radius ||
      p.x > zone.bounds.max.x - radius ||
      p.z < zone.bounds.min.z + radius ||
      p.z > zone.bounds.max.z - radius
    ) {
      return false
    }
  }
  if (zone.polyColliders?.length) {
    for (const item of zone.polyColliders) {
      const b = item.bbox
      if (b && (p.x < b.minX - radius || p.x > b.maxX + radius || p.z < b.minZ - radius || p.z > b.maxZ + radius)) continue
      if (item.poly && pointInPoly(p.x, p.z, item.poly)) return false
    }
  } else if (zone.colliders?.length) {
    if (zone.colliders.some((bb) => insideXZ(p, bb, radius))) return false
  } else if (buildings?.length) {
    if (buildings.some((bb) => insideXZ(p, bb, radius))) return false
  }
  if (zone.extraColliders?.some((bb) => insideXZ(p, bb, radius))) return false
  if (zone.treeColliders?.some((bb) => insideXZ(p, bb, radius))) return false
  return true
}

function sampleStepPadHeight(world, x, z, baseY) {
  const pads = world?.stepPads
  if (!pads || !pads.length) return baseY
  let best = baseY
  for (const pad of pads) {
    const dx = x - pad.x
    const dz = z - pad.z
    const lx = dx * pad.cos + dz * pad.sin
    const lz = -dx * pad.sin + dz * pad.cos
    if (Math.abs(lx) <= pad.hx && Math.abs(lz) <= pad.hz) {
      if (pad.top > best) best = pad.top
    }
  }
  return best
}

export class Chaser {
  constructor(scene, world, camera = null) {
    this.world = world
    this.camera = camera
    this.active = false
    this.type = null
    this.speed = CHASER_SPEED
    this.pos = new THREE.Vector3()
    this.onCapture = null
    this.onTimeout = null
    this.captured = false
    this.chaseTime = 0
    this.totalChaseTime = 0
    this.avoidTimer = 0
    this.avoidSide = 1
    this.flankSide = 1
    this.held = false
    this.facing = 0
    this.view = 'front'
    this.walkPhase = 0
    this.textures = {}
    this._loaded = 0
    this._loadErrors = 0
    this._sideView = false
    this.onPatrolBike = false
    this.wheelPhase = 0

    // 一个 root 管位置，body 内的纸片分层负责朝向镜头和迈腿。
    this.root = new THREE.Group()
    this.root.visible = false
    scene.add(this.root)

    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      depthWrite: true,
      toneMapped: false
    })

    this._buildBody()
    this._buildPatrolBike()

    const shadowTex = makeShadowTexture()
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false
    })
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.52), shadowMat)
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.position.y = 0.018
    this.shadow.renderOrder = 1
    this.root.add(this.shadow)

    // 援兵保安脚底蓝红警戒圈：视觉上与校长一眼区分，避免误以为同角色重叠出重影。
    this.roleRingMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false
    })
    this.roleRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 28), this.roleRingMat)
    this.roleRing.rotation.x = -Math.PI / 2
    this.roleRing.position.y = 0.032
    this.roleRing.renderOrder = 2
    this.roleRing.visible = false
    this.root.add(this.roleRing)

    // 图片加载失败时才退回旧胶囊，避免学校长真的"消失"。
    this.fallback = new THREE.Group()
    this.fallback.visible = true
    const fbMat = new THREE.MeshStandardMaterial({ color: TYPES.principal.color, roughness: 0.85 })
    const fbBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.14, 6, 12), fbMat)
    fbBody.position.y = 0.89
    fbBody.castShadow = true
    const fbHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xd7b48f, roughness: 0.9 })
    )
    fbHead.position.y = 1.63
    this.fallback.add(fbBody, fbHead)
    this.root.add(this.fallback)

    this._loadSprites()
  }

  _buildBody() {
    this.body = new THREE.Group()
    this.body.visible = false
    this.root.add(this.body)

    // 上半身：从胯部向上的整块立绘。
    const upperH = SPRITE_H - HIP_WORLD
    this.upper = new THREE.Mesh(
      makeCropGeometry(SPRITE_W, upperH, 0, HIP_V, 1, 1),
      this.material
    )
    this.upper.position.y = HIP_WORLD + upperH / 2
    this.upper.position.z = 0.002
    this.upper.renderOrder = 2
    this.body.add(this.upper)

    // 正面 / 背面：左腿、右腿分别绕自己的胯部摆动。
    this.legL = new THREE.Group()
    this.legL.position.set(-LEG_PIVOT_X, HIP_WORLD + 0.035, 0)
    this.legLMesh = new THREE.Mesh(
      makeCropGeometry(SPRITE_W / 2, LEG_H, 0, 0, 0.5, HIP_V),
      this.material
    )
    this.legLMesh.position.set(-0.115, -LEG_H / 2, 0)
    this.legLMesh.renderOrder = 1
    this.legL.add(this.legLMesh)
    this.body.add(this.legL)

    this.legR = new THREE.Group()
    this.legR.position.set(LEG_PIVOT_X, HIP_WORLD + 0.035, 0)
    this.legRMesh = new THREE.Mesh(
      makeCropGeometry(SPRITE_W / 2, LEG_H, 0.5, 0, 1, HIP_V),
      this.material
    )
    this.legRMesh.position.set(0.115, -LEG_H / 2, 0)
    this.legRMesh.renderOrder = 1
    this.legR.add(this.legRMesh)
    this.body.add(this.legR)

    // 侧面：两张腿在画面里几乎重叠，不能硬切；整条下身一起绕胯摆动。
    this.lowerWhole = new THREE.Group()
    this.lowerWhole.position.set(0, HIP_WORLD + 0.035, 0)
    this.lowerWholeMesh = new THREE.Mesh(
      makeCropGeometry(SPRITE_W, LEG_H, 0, 0, 1, HIP_V),
      this.material
    )
    this.lowerWholeMesh.position.set(0, -LEG_H / 2, 0)
    this.lowerWholeMesh.renderOrder = 1
    this.lowerWhole.add(this.lowerWholeMesh)
    this.body.add(this.lowerWhole)

    this._setLegVisibility(false)
  }

  /** 保卫处巡逻单车（局部 +Z 为车头）：警用深蓝白涂装 + 旋转双轮 + 车把红蓝交替爆闪灯，零 PointLight */
  _buildPatrolBike() {
    const g = new THREE.Group()
    g.name = 'chaser_patrol_bike'
    g.visible = false

    const navyMat = new THREE.MeshStandardMaterial({ color: 0x1a3154, roughness: 0.45, metalness: 0.35 })
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.45, metalness: 0.15 })
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.85, metalness: 0.05 })
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xc5ccd6, roughness: 0.38, metalness: 0.65 })
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.75 })

    const makeWheel = (zPos) => {
      const wg = new THREE.Group()
      wg.position.set(0, 0.34, zPos)
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 8, 20), tireMat)
      tire.rotation.y = Math.PI / 2
      tire.castShadow = true
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.018, 6, 18), steelMat)
      rim.rotation.y = Math.PI / 2
      const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.54, 0.022), steelMat)
      const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.54), steelMat)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 10), steelMat)
      hub.rotation.z = Math.PI / 2
      wg.add(tire, rim, spoke1, spoke2, hub)
      return wg
    }

    this.bikeWheelF = makeWheel(0.54)
    this.bikeWheelR = makeWheel(-0.52)
    g.add(this.bikeWheelF, this.bikeWheelR)

    const addTube = (p1, p2, r, mat) => {
      const a = new THREE.Vector3(...p1)
      const b = new THREE.Vector3(...p2)
      const dir = b.clone().sub(a)
      const len = dir.length() || 0.001
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat)
      mesh.position.copy(a).add(b).multiplyScalar(0.5)
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
      mesh.castShadow = true
      g.add(mesh)
    }

    // 主三角车架 + 前叉 + 车把
    addTube([0, 0.34, -0.52], [0, 0.38, -0.02], 0.022, navyMat) // 后下叉
    addTube([0, 0.34, -0.52], [0, 0.78, -0.14], 0.022, stripeMat) // 后上叉（白色反光条）
    addTube([0, 0.38, -0.02], [0, 0.86, -0.16], 0.026, navyMat) // 立管
    addTube([0, 0.38, -0.02], [0, 0.78, 0.42], 0.028, navyMat) // 下管
    addTube([0, 0.78, -0.14], [0, 0.84, 0.41], 0.024, stripeMat) // 上管（警用白条）
    addTube([0, 0.34, 0.54], [0, 1.04, 0.37], 0.024, steelMat) // 前叉立柱
    addTube([-0.28, 1.04, 0.36], [0.28, 1.04, 0.36], 0.02, seatMat) // 车把横杆

    // 车座与车前巡逻标识牌
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.28), seatMat)
    saddle.position.set(0, 0.89, -0.17)
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.04), navyMat)
    shield.position.set(0, 0.90, 0.46)
    const shieldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.045), stripeMat)
    shieldStripe.position.set(0, 0.90, 0.465)
    g.add(saddle, shield, shieldStripe)

    // 车把顶部红蓝交替巡逻警灯（MeshBasicMaterial 不耗光照）
    this.bikeBeaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff2644, toneMapped: false })
    this.bikeBeaconBlueMat = new THREE.MeshBasicMaterial({ color: 0x2a84ff, toneMapped: false })
    const beaconBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.08), seatMat)
    beaconBase.position.set(0, 1.09, 0.40)
    const beaconRed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 0.075), this.bikeBeaconRedMat)
    beaconRed.position.set(-0.06, 1.14, 0.40)
    const beaconBlue = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 0.075), this.bikeBeaconBlueMat)
    beaconBlue.position.set(0.06, 1.14, 0.40)
    g.add(beaconBase, beaconRed, beaconBlue)

    this.bikeGroup = g
    this.root.add(g)
  }

  setPatrolBike(enabled) {
    const on = Boolean(enabled)
    this.onPatrolBike = on
    if (this.bikeGroup) this.bikeGroup.visible = on
    if (this.body) this.body.position.y = on ? 0.24 : 0
  }

  _setLegVisibility(side) {
    this._sideView = side
    this.legL.visible = !side
    this.legR.visible = !side
    this.lowerWhole.visible = side
  }

  _loadSprites() {
    const loader = new THREE.TextureLoader()
    for (const view of SPRITE_VIEWS) {
      loader.load(
        SPRITE_URLS[view],
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace
          tex.anisotropy = 4
          this.textures[view] = tex
          this._loaded += 1
          this.fallback.visible = false
          this.body.visible = true
          if (this.view === view || !this.material.map) this._applyView(view)
        },
        undefined,
        () => {
          this._loadErrors += 1
          if (this._loaded === 0 && this._loadErrors >= SPRITE_VIEWS.length) {
            this.body.visible = false
            this.fallback.visible = true
          }
        }
      )
    }
  }

  _applyView(view) {
    const tex = this.textures[view] || this.textures.front
    if (!tex) return
    this.view = view
    if (this.material.map !== tex) {
      this.material.map = tex
      this.material.needsUpdate = true
    }
    this.body.visible = true
    this.fallback.visible = false
    this._setLegVisibility(view === 'left' || view === 'right')
  }

  _chooseView(cameraAngle) {
    // cameraAngle = 从校长指向镜头的方向。
    // rel=0 时镜头在校长正前方，用正面；rel=±π 时在背后，用背面。
    const rel = shortestAngle(cameraAngle - this.facing)
    let view = 'front'
    if (Math.abs(rel) > 2.35) view = 'back'
    else if (rel > 0.62) view = 'left'
    else if (rel < -0.62) view = 'right'
    this._applyView(view)
  }

  spawn(type = 'principal', zoneId = 'outdoor', from = null) {
    const cfg = TYPES[type] || TYPES.principal
    this.type = type
    this.speed = cfg.speed
    this.active = true
    this.captured = false
    this.held = false
    this.chaseTime = 0
    this.totalChaseTime = 0
    this.avoidTimer = 0
    this.avoidSide = type === 'guard' ? -1 : 1
    this.flankSide = Math.random() < 0.5 ? -1 : 1
    this.walkPhase = 0
    this.zone = zoneId
    this.pos.copy(from || this.farEnd(zoneId))
    this.material.color.setHex(cfg.tint ?? 0xffffff)
    this.body.scale.setScalar(cfg.scale ?? 1.0)
    if (this.roleRing) this.roleRing.visible = type === 'guard'
    this.root.visible = true
    this.body.visible = this._loaded > 0
    this.fallback.visible = this._loaded === 0
    this.sync()
  }

  /**
   * 在玩家前方 10m 的圆周上采 16 个点：
   * - 排除 zone 外（越界）
   * - 排除多边形楼体 / 额外碰撞盒 / 树干
   * - 取「最朝向玩家前方」的那个点
   * 不再用 farEnd 的远角（18.87m 远、还可能在楼后）。
   */
  spawnAhead(target, dist = 10) {
    const base = target?.pos || target
    if (!base) return new THREE.Vector3()
    const yaw = target?.yaw || 0
    // 与 player.js 保持一致：角色面朝方向为 (-sin(yaw), -cos(yaw))，确保保安刷在正前方视野内而非背后
    const fx = -Math.sin(yaw)
    const fz = -Math.cos(yaw)
    const zone = this.world.zones[this.zone] || this.world.zones.outdoor
    const buildings = this.world.buildings || []
    let best = null
    let bestScore = -Infinity
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const p = new THREE.Vector3(base.x + Math.sin(a) * dist, 0, base.z + Math.cos(a) * dist)
      if (!isZoneClear(p, CHASER_RADIUS + 0.08, zone, buildings)) continue
      const score = (p.x - base.x) * fx + (p.z - base.z) * fz
      if (score > bestScore) {
        bestScore = score
        best = p
      }
    }
    return best || new THREE.Vector3(base.x, 0, base.z)
  }

  // "far_end"：保留给调试/旧路径，正式刷点走 spawnAhead
  farEnd(zoneId, avoid = null) {
    const zone = this.world.zones[zoneId] || this.world.zones.outdoor
    if (!zone.bounds) {
      return new THREE.Vector3(zone.origin.x, 0, zone.origin.z + 2)
    }
    const b = zone.bounds
    const corners = [
      new THREE.Vector3(b.min.x, 0, b.min.z),
      new THREE.Vector3(b.max.x, 0, b.min.z),
      new THREE.Vector3(b.min.x, 0, b.max.z),
      new THREE.Vector3(b.max.x, 0, b.max.z)
    ]
    if (!avoid) return corners[0]
    let best = corners[0]
    let bestD = -1
    for (const c of corners) {
      const d = (c.x - avoid.x) ** 2 + (c.z - avoid.z) ** 2
      if (d > bestD) {
        bestD = d
        best = c
      }
    }
    return best
  }

  /** 进门演出的 0.5 秒：停在门口 2m 处，转身看向玩家，不再继续追 */
  holdAt(x, z, lookX, lookZ) {
    if (!this.active) return
    this.held = true
    this.pos.set(x, 0, z)
    this.facing = Math.atan2(lookX - x, lookZ - z)
    this.sync()
  }

  release() {
    this.held = false
  }

  update(dt, target, targetZone, opts = null) {
    if (!this.active || this.captured) return
    // 玩家进了房间：校长留在原地等 2 秒再放弃（放弃逻辑在 bits 里计时）
    if (targetZone && targetZone !== this.zone) return
    if (this.held) return

    const dx0 = target.x - this.pos.x
    const dz0 = target.z - this.pos.z
    const dist0 = Math.hypot(dx0, dz0)

    // 追逐超时：拉开距离（>13m）时正常倒计时 12s；正在贴身紧咬（<=10m）时不会突然在玩家背后凭空蒸发
    this.totalChaseTime += dt
    const timeoutRate = dist0 > 13 ? 1.0 : dist0 > 8 ? 0.45 : 0.15
    this.chaseTime += dt * timeoutRate
    if (this.chaseTime >= CHASE_TIMEOUT || this.totalChaseTime >= 28) {
      this.abandon()
      this.onTimeout && this.onTimeout()
      return
    }

    // 目标点：校长直追，援兵保安在 4.2m 外先向玩家侧前方包抄截击，进入 4.2m 后直接扑抓
    let aimX = target.x
    let aimZ = target.z
    if (this.type === 'guard' && dist0 > 4.2) {
      const vx = opts?.targetVel?.x || 0
      const vz = opts?.targetVel?.z || 0
      const vLen = Math.hypot(vx, vz)
      let fwdX = dx0 / (dist0 || 1)
      let fwdZ = dz0 / (dist0 || 1)
      if (vLen > 0.6) {
        fwdX = vx / vLen
        fwdZ = vz / vLen
      }
      const perpX = -fwdZ * this.flankSide
      const perpZ = fwdX * this.flankSide
      const flankScale = Math.min(1, (dist0 - 4.2) / 5.5)
      aimX = target.x + fwdX * (1.8 * flankScale) + perpX * (3.2 * flankScale)
      aimZ = target.z + fwdZ * (1.8 * flankScale) + perpZ * (3.2 * flankScale)
    }

    let dirX = aimX - this.pos.x
    let dirZ = aimZ - this.pos.z
    let dirLen = Math.hypot(dirX, dirZ)
    if (dirLen > 0.001) {
      dirX /= dirLen
      dirZ /= dirLen
    } else {
      dirX = 0
      dirZ = 0
    }

    // 绕障转向：上一帧被建筑墙角或花坛卡住时，沿切线侧滑绕开而不是原地抖动
    if (this.avoidTimer > 0) {
      this.avoidTimer = Math.max(0, this.avoidTimer - dt)
      const angle = this.avoidSide * 1.15
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      const rx = dirX * c - dirZ * s
      const rz = dirX * s + dirZ * c
      dirX = rx
      dirZ = rz
    }

    // 双追兵排斥力：确保校长和保安永远保持侧翼间距，不重叠闪烁
    const peers = opts?.peers
    if (peers && peers.length) {
      let sepX = 0
      let sepZ = 0
      for (const peer of peers) {
        if (!peer || peer === this || !peer.active || peer.zone !== this.zone) continue
        const px = this.pos.x - peer.pos.x
        const pz = this.pos.z - peer.pos.z
        const pd = Math.hypot(px, pz)
        if (pd < MIN_PEER_SEP) {
          const push = (MIN_PEER_SEP - pd) / MIN_PEER_SEP
          if (pd < 0.01) {
            const sign = this.type === 'guard' ? 1 : -1
            sepX += sign
          } else {
            sepX += (px / pd) * push * 1.45
            sepZ += (pz / pd) * push * 1.45
          }
        }
      }
      if (sepX !== 0 || sepZ !== 0) {
        dirX += sepX
        dirZ += sepZ
        const nLen = Math.hypot(dirX, dirZ)
        if (nLen > 0.001) {
          dirX /= nLen
          dirZ /= nLen
        }
      }
    }

    const prevX = this.pos.x
    const prevZ = this.pos.z
    const step = this.speed * dt
    if (dirLen > 0.001) {
      this.pos.x += dirX * step
      this.pos.z += dirZ * step
      this.facing = Math.atan2(dirX, dirZ)
    }

    // 硬分离兜底：即使在狭窄走廊/拐角也禁止双追兵叠在同一坐标
    if (peers && peers.length) {
      for (const peer of peers) {
        if (!peer || peer === this || !peer.active || peer.zone !== this.zone) continue
        let px = this.pos.x - peer.pos.x
        let pz = this.pos.z - peer.pos.z
        const pd = Math.hypot(px, pz)
        const hardMin = 1.15
        if (pd < hardMin) {
          if (pd < 0.001) {
            px = this.type === 'guard' ? 1 : -1
            pz = 0
          } else {
            px /= pd
            pz /= pd
          }
          const shift = (hardMin - pd) * 0.55
          this.pos.x += px * shift
          this.pos.z += pz * shift
        }
      }
    }

    // 防穿墙：优先走与 player.js 一致的精确多边形 polyColliders，再兜底粗外接盒；补齐翼楼与树干。
    const zone = this.world.zones[this.zone]
    if (zone?.polyColliders?.length) resolveCirclePolys(this.pos, CHASER_RADIUS, zone.polyColliders)
    else if (zone?.colliders) resolveCircle(this.pos, CHASER_RADIUS, zone.colliders)
    if (zone?.extraColliders) resolveCircle(this.pos, CHASER_RADIUS, zone.extraColliders)
    if (zone?.treeColliders) resolveCircle(this.pos, CHASER_RADIUS, zone.treeColliders)
    if (zone?.bounds) {
      this.pos.x = Math.min(zone.bounds.max.x, Math.max(zone.bounds.min.x, this.pos.x))
      this.pos.z = Math.min(zone.bounds.max.z, Math.max(zone.bounds.min.z, this.pos.z))
    }

    // 检出被障碍挡停：如果本帧位移远小于预期且还没抓到人，立即启动侧滑绕障
    const moved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ)
    if (step > 0.008 && moved < step * 0.35 && dist0 > CAPTURE_DIST_BIKE && this.avoidTimer <= 0) {
      this.avoidSide = this.avoidSide * -1
      this.avoidTimer = 0.75
    }

    // 跑到玩家身边时步频略微加快，脚步和追逐速度匹配；骑巡逻单车时同步滚动车轮。
    this.walkPhase += dt * WALK_RATE * (this.speed / CHASER_SPEED)
    if (this.onPatrolBike) this.wheelPhase += dt * (this.speed / 0.34)
    this.sync()

    // 移动和碰撞推出后的精确抓捕判定：骑车时放宽到车身长度，兼顾地形高度差
    const postDist = Math.hypot(target.x - this.pos.x, target.z - this.pos.z)
    const captureRadius = opts?.captureRadius ?? (opts?.onBike ? CAPTURE_DIST_BIKE : CAPTURE_DIST_FOOT)
    const yDiff = Number.isFinite(target.y) ? Math.abs(target.y - this.root.position.y) : 0
    if (postDist < captureRadius && yDiff < 2.2 && !this.captured) {
      this.captured = true
      this.onCapture && this.onCapture({ type: this.type })
    }
  }

  sync() {
    // 校园地形有高差 + 入口铺装/水池浅底：追兵踩在真实地表上
    const baseY = heightAt(this.pos.x, this.pos.z) + (terrainActive() ? 0.02 : 0)
    const gy = sampleStepPadHeight(this.world, this.pos.x, this.pos.z, baseY)
    this.root.position.set(this.pos.x, gy, this.pos.z)

    if (this.roleRing?.visible && this.roleRingMat) {
      const flash = Math.sin(this.totalChaseTime * 11) > 0
      this.roleRingMat.color.setHex(flash ? 0x3b82f6 : 0xef4444)
    }

    // 分层立绘始终面向镜头；根据镜头在角色哪一侧切换四向图。
    const cam = this.camera
    const cameraAngle = cam
      ? Math.atan2(cam.position.x - this.pos.x, cam.position.z - this.pos.z)
      : this.facing
    this.root.rotation.y = cameraAngle
    this._chooseView(cameraAngle)

    // 保卫处巡逻单车：世界空间始终对准真实前进方向 this.facing，并滚动双轮、闪烁红蓝警灯
    if (this.bikeGroup && this.onPatrolBike) {
      this.bikeGroup.rotation.y = this.facing - cameraAngle
      if (this.bikeWheelF) this.bikeWheelF.rotation.x = this.wheelPhase
      if (this.bikeWheelR) this.bikeWheelR.rotation.x = this.wheelPhase
      const flash = Math.sin(this.totalChaseTime * 15) > 0
      if (this.bikeBeaconRedMat) this.bikeBeaconRedMat.color.setHex(flash ? 0xff2a48 : 0x4a1018)
      if (this.bikeBeaconBlueMat) this.bikeBeaconBlueMat.color.setHex(flash ? 0x102854 : 0x3b96ff)
    }

    const s = this.held ? 0 : Math.sin(this.walkPhase)
    const liftL = Math.max(0, s) * LEG_LIFT
    const liftR = Math.max(0, -s) * LEG_LIFT

    if (this._sideView) {
      // 侧面：整条下半身前后摆，脚尖跟着抬落。
      this.lowerWhole.rotation.z = s * 0.095
      this.lowerWhole.position.y = HIP_WORLD + 0.035 + Math.max(0, Math.abs(s)) * 0.012
      this.legL.rotation.set(0, 0, 0)
      this.legR.rotation.set(0, 0, 0)
    } else {
      // 正面 / 背面：两条腿绕胯前后迈，脚步有抬落差。
      this.legL.rotation.x = s * 0.24
      this.legR.rotation.x = -s * 0.24
      this.legL.rotation.z = s * 0.035
      this.legR.rotation.z = -s * 0.035
      this.legL.position.y = HIP_WORLD + 0.035 + liftL
      this.legR.position.y = HIP_WORLD + 0.035 + liftR
      this.lowerWhole.rotation.z = 0
    }

    // 上半身轻微起伏，和脚步错开半拍，纸片人也有重量感。
    const upperBase = HIP_WORLD + (SPRITE_H - HIP_WORLD) / 2
    this.upper.position.y = upperBase + Math.abs(s) * 0.018
    this.body.rotation.z = s * 0.006
    this.shadow.scale.x = 1 + Math.abs(s) * 0.035
    this.shadow.scale.y = 1 - Math.abs(s) * 0.02
  }

  despawn() {
    this.active = false
    this.held = false
    this.chaseTime = 0
    this.totalChaseTime = 0
    this.avoidTimer = 0
    this.walkPhase = 0
    this.wheelPhase = 0
    this.setPatrolBike(false)
    this.root.visible = false
  }

  // 放弃追逐：走人，但不触发死亡
  abandon() {
    this.despawn()
    this.captured = false
  }
}
