import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 学生中心（OSM w556004687）前广场轻量化校园生活区
 *
 * 内容：
 *   1. 学生中心正门雨棚上方双语建筑铭牌「学生中心  STUDENT CENTRE」；
 *   2. 步道右侧：浅石露天咖啡休闲区（3 组紫金条纹遮阳伞 + 圆桌圆凳 + 咖啡杯 + 长椅 + 花箱绿植）；
 *   3. 步道左侧：「港中深百团招新」双柱彩绘校园活动公告栏 + 社团招新蓝紫小帐篷与签单长桌 + 花箱绿植。
 *
 * 性能红线：全部同材质合批，总计 4 个 Mesh（4 draw calls），零 PointLight，100% 离线 CanvasTexture。
 */

const ENTRANCE_X = -395.4
const ENTRANCE_Z = -99.47
const OUT_X = 0.8936
const OUT_Z = 0.4490
const ANGLE = Math.atan2(OUT_X, OUT_Z) // ~1.1052 rad (63.3°)
// 右侧切向（面对门外时的右手边）
const RIGHT_X = Math.cos(ANGLE)
const RIGHT_Z = -Math.sin(ANGLE)

function tintGeo(rawGeo, hex) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone()
  rawGeo.dispose()
  if (!g.attributes.normal) g.computeVertexNormals()
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
  }
  const c = new THREE.Color(hex)
  const count = g.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

function makeEntranceSignTexture() {
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = 224
  const ctx = cv.getContext('2d')

  // 港中深典雅深紫底 + 金色上下装饰线
  const grad = ctx.createLinearGradient(0, 0, cv.width, cv.height)
  grad.addColorStop(0, '#3e1e58')
  grad.addColorStop(0.5, '#552b76')
  grad.addColorStop(1, '#361a4d')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, cv.width, cv.height)

  ctx.fillStyle = '#e0b34c'
  ctx.fillRect(0, 0, cv.width, 10)
  ctx.fillRect(0, cv.height - 10, cv.width, 10)
  ctx.strokeStyle = 'rgba(240, 205, 118, 0.5)'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 18, cv.width - 36, cv.height - 36)

  ctx.fillStyle = '#faf6ed'
  ctx.font = '700 84px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('学 生 中 心', cv.width / 2, 86)

  ctx.fillStyle = '#f2cc6c'
  ctx.font = '700 36px "Helvetica Neue", Arial, sans-serif'
  ctx.fillText('STUDENT CENTRE  |  CUHK-SHENZHEN', cv.width / 2, 162)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeClubBoardTexture() {
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = 512
  const ctx = cv.getContext('2d')

  // 暖木软木公告底板
  ctx.fillStyle = '#d7c3a1'
  ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.strokeStyle = '#6b4c30'
  ctx.lineWidth = 18
  ctx.strokeRect(9, 9, cv.width - 18, cv.height - 18)

  // 顶部横幅标题
  ctx.fillStyle = '#5a2d82'
  ctx.fillRect(24, 24, cv.width - 48, 74)
  ctx.fillStyle = '#fff8ea'
  ctx.font = '700 38px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('港中深百团招新 & 校园生活公告栏', cv.width / 2, 62)

  // 4 张彩色社团海报卡片
  const cards = [
    { x: 42, y: 120, w: 215, h: 350, bg: '#fff5e4', head: '#d9534f', title: 'AIE1101', sub: '3D 校园期末展', lines: ['Teaching B 01 班', '全校开放参观', '欢迎打卡领明信片!'] },
    { x: 282, y: 120, w: 215, h: 350, bg: '#eef6ff', head: '#2b6cb0', title: '摄影 / 动漫社', sub: '百团招新火热进行', lines: ['镜面水池光影外拍', '周末校园采风', '零基础萌新欢迎'] },
    { x: 522, y: 120, w: 215, h: 350, bg: '#f4eefc', head: '#6b3594', title: '街舞 / 乐队社', sub: '周五晚草坪路演', lines: ['学生中心前广场', '19:30 不见不散', '免费领取荧光棒'] },
    { x: 762, y: 120, w: 215, h: 350, bg: '#edf7ed', head: '#2f855a', title: '期末冲刺角', sub: '咖啡 & 组队自习', lines: ['SPURK 能量补给', '早八骑车不迟到', '祝大家 Final 全 A!'] }
  ]
  for (const c of cards) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'
    ctx.fillRect(c.x + 6, c.y + 6, c.w, c.h)
    ctx.fillStyle = c.bg
    ctx.fillRect(c.x, c.y, c.w, c.h)
    ctx.fillStyle = c.head
    ctx.fillRect(c.x, c.y, c.w, 86)
    // 顶部图钉
    ctx.fillStyle = '#e53e3e'
    ctx.beginPath()
    ctx.arc(c.x + c.w / 2, c.y + 14, 7, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 26px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(c.title, c.x + c.w / 2, c.y + 52)

    ctx.fillStyle = '#22262e'
    ctx.font = '700 20px "Microsoft YaHei", sans-serif'
    ctx.fillText(c.sub, c.x + c.w / 2, c.y + 126)

    ctx.fillStyle = '#474f5c'
    ctx.font = '400 18px "Microsoft YaHei", sans-serif'
    c.lines.forEach((ln, idx) => {
      ctx.fillText(ln, c.x + c.w / 2, c.y + 186 + idx * 46)
    })
  }

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function buildStudentCentre(scene, { heightAt } = {}) {
  const H = typeof heightAt === 'function' ? heightAt : () => 0
  const group = new THREE.Group()
  group.name = 'outdoor_student_centre_hub'

  const coloredGeos = []
  const colliders = []

  const toWorld = (fwd, right) => [
    ENTRANCE_X + OUT_X * fwd + RIGHT_X * right,
    ENTRANCE_Z + OUT_Z * fwd + RIGHT_Z * right
  ]

  const pushBox = (w, h, d, wx, wy, wz, hex, rotY = ANGLE) => {
    const g = new THREE.BoxGeometry(w, h, d)
    if (rotY) g.rotateY(rotY)
    g.translate(wx, wy, wz)
    coloredGeos.push(tintGeo(g, hex))
  }

  const pushCyl = (rt, rb, h, segs, wx, wy, wz, hex) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, segs)
    g.translate(wx, wy, wz)
    coloredGeos.push(tintGeo(g, hex))
  }

  const addCollider = (wx, wy, wz, hx, hy, hz) => {
    colliders.push({
      min: new THREE.Vector3(wx - hx, wy, wz - hz),
      max: new THREE.Vector3(wx + hx, wy + hy, wz + hz)
    })
  }

  const ghEntrance = H(ENTRANCE_X, ENTRANCE_Z)

  // 1) 正门雨棚上方建筑标识牌（贴在雨棚前缘 y = gh + 5.05m，正面朝门外）
  {
    const [sx, sz] = toWorld(4.22, 0)
    const sy = ghEntrance + 5.08
    pushBox(5.4, 1.18, 0.14, sx, sy, sz, 0x3a2050, ANGLE)
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.12),
      new THREE.MeshStandardMaterial({
        map: makeEntranceSignTexture(),
        roughness: 0.42,
        metalness: 0.12
      })
    )
    signPlane.position.set(sx + OUT_X * 0.085, sy, sz + OUT_Z * 0.085)
    signPlane.rotation.y = ANGLE
    signPlane.name = 'student_centre_sign'
    group.add(signPlane)
  }

  // 2) 步道右侧：露天咖啡休闲区（fwd: 5.5..11.5, right: +5.8..+13.5，严格避开正门步道与建筑外墙）
  {
    // 浅灰花岗岩休闲小平台
    const [px, pz] = toWorld(8.2, 9.6)
    const py = H(px, pz)
    pushBox(8.4, 0.12, 6.8, px, py + 0.04, pz, 0xd4cfc4, ANGLE)

    // 3 组条纹遮阳伞 + 木质圆桌 + 3 张圆凳 + 咖啡杯
    const umbrellaSpots = [
      { fwd: 6.8, right: 7.4, col1: 0x673490, col2: 0xf6f0e4 },
      { fwd: 9.8, right: 9.2, col1: 0xd8a238, col2: 0xf7f3ea },
      { fwd: 7.2, right: 11.8, col1: 0x356994, col2: 0xf4f1ea }
    ]
    for (const u of umbrellaSpots) {
      const [ux, uz] = toWorld(u.fwd, u.right)
      const uy = Math.max(py + 0.10, H(ux, uz) + 0.05)
      // 底座 + 金属伞杆
      pushCyl(0.28, 0.32, 0.08, 10, ux, uy + 0.04, uz, 0x4a505a)
      pushCyl(0.032, 0.032, 2.38, 8, ux, uy + 1.22, uz, 0xd0d5dc)
      // 圆桌
      pushCyl(0.58, 0.58, 0.055, 16, ux, uy + 0.74, uz, 0xc79f6b)
      // 咖啡杯两只
      pushCyl(0.045, 0.036, 0.095, 8, ux + 0.22, uy + 0.82, uz - 0.12, 0xfaf7f0)
      pushCyl(0.045, 0.036, 0.095, 8, ux - 0.18, uy + 0.82, uz + 0.18, 0x5f3282)
      // 伞顶（双层圆锥拼出醒目条纹层次）
      const cap1 = new THREE.ConeGeometry(1.48, 0.44, 8)
      cap1.translate(ux, uy + 2.38, uz)
      coloredGeos.push(tintGeo(cap1, u.col1))
      const cap2 = new THREE.ConeGeometry(1.12, 0.34, 8)
      cap2.rotateY(Math.PI / 8)
      cap2.translate(ux, uy + 2.47, uz)
      coloredGeos.push(tintGeo(cap2, u.col2))
      // 3 张小圆凳
      for (let k = 0; k < 3; k++) {
        const a = ANGLE + (k * Math.PI * 2) / 3 + 0.3
        const sx = ux + Math.cos(a) * 0.86
        const sz = uz + Math.sin(a) * 0.86
        pushCyl(0.03, 0.03, 0.44, 6, sx, uy + 0.22, sz, 0x454b54)
        pushCyl(0.20, 0.20, 0.05, 10, sx, uy + 0.45, sz, 0xb88c58)
      }
      addCollider(ux, uy, uz, 0.65, 1.2, 0.65)
    }

    // 靠步道边的两张暖木长椅 + 两个花箱绿植
    for (const fwd of [6.4, 9.8]) {
      const [bx, bz] = toWorld(fwd, 5.65)
      const by = H(bx, bz)
      pushBox(0.54, 0.06, 1.68, bx, by + 0.44, bz, 0xb9854c, ANGLE)
      pushBox(0.06, 0.42, 1.68, bx + RIGHT_X * 0.24, by + 0.66, bz + RIGHT_Z * 0.24, 0xa87640, ANGLE)
      for (const s of [-0.62, 0.62]) {
        pushBox(0.46, 0.42, 0.08, bx + OUT_X * s, by + 0.21, bz + OUT_Z * s, 0x3b414a, ANGLE)
      }
      addCollider(bx, by, bz, 0.55, 0.85, 0.55)
    }
  }

  // 3) 步道左侧：百团招新公告栏 + 社团招新蓝紫帐篷与签单长桌
  {
    // 公告栏（斜朝向步道与广场来向，一眼可见）
    const [nx, nz] = toWorld(7.6, -6.8)
    const ny = H(nx, nz)
    const boardRot = ANGLE + 0.38
    const bRightX = Math.cos(boardRot)
    const bRightZ = -Math.sin(boardRot)
    const bOutX = Math.sin(boardRot)
    const bOutZ = Math.cos(boardRot)

    // 双钢柱 + 顶檐 + 背板
    for (const s of [-1.72, 1.72]) {
      pushCyl(0.065, 0.075, 2.55, 8, nx + bRightX * s, ny + 1.28, nz + bRightZ * s, 0x4b2968)
    }
    pushBox(3.82, 0.14, 0.56, nx, ny + 2.56, nz, 0x3c2154, boardRot)
    pushBox(3.48, 1.78, 0.10, nx, ny + 1.54, nz, 0x5c3e26, boardRot)

    const boardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.36, 1.68),
      new THREE.MeshStandardMaterial({
        map: makeClubBoardTexture(),
        roughness: 0.62,
        metalness: 0.04
      })
    )
    boardMesh.position.set(nx + bOutX * 0.06, ny + 1.54, nz + bOutZ * 0.06)
    boardMesh.rotation.y = boardRot
    boardMesh.name = 'student_centre_club_board'
    group.add(boardMesh)
    addCollider(nx, ny, nz, 1.4, 2.4, 1.4)

    // 社团招新帐篷（3.2m x 3.2m 蓝紫尖顶棚 + 招新长桌 + 传单堆）
    const [tx, tz] = toWorld(8.8, -11.4)
    const ty = H(tx, tz)
    for (const [df, dr] of [[-1.4, -1.4], [-1.4, 1.4], [1.4, -1.4], [1.4, 1.4]]) {
      const [px, pz] = toWorld(8.8 + df, -11.4 + dr)
      pushCyl(0.042, 0.042, 2.32, 8, px, ty + 1.16, pz, 0xd4dae2)
    }
    pushBox(3.05, 0.24, 3.05, tx, ty + 2.34, tz, 0x5c2e82, ANGLE)
    const tentTop = new THREE.ConeGeometry(2.22, 0.78, 4)
    tentTop.rotateY(ANGLE + Math.PI / 4)
    tentTop.translate(tx, ty + 2.84, tz)
    coloredGeos.push(tintGeo(tentTop, 0x6f399c))
    // 帐篷下招新长桌（铺白色桌布 + 彩色宣传册）
    pushBox(2.0, 0.74, 0.72, tx, ty + 0.37, tz, 0xf2efe9, ANGLE)
    pushBox(2.04, 0.05, 0.76, tx, ty + 0.75, tz, 0xd8a83c, ANGLE)
    pushBox(0.32, 0.08, 0.24, tx + RIGHT_X * 0.55, ty + 0.81, tz + RIGHT_Z * 0.55, 0x3b82f6, ANGLE + 0.15)
    pushBox(0.28, 0.06, 0.22, tx - RIGHT_X * 0.45, ty + 0.80, tz - RIGHT_Z * 0.45, 0xe05252, ANGLE - 0.12)
    addCollider(tx, ty, tz, 1.2, 1.4, 1.2)
  }

  // 4) 入口步道两侧 4 座低矮花岗岩花箱 + 绿篱球（夹道迎宾）
  for (const [fwd, right] of [[4.8, 4.4], [4.8, -4.4], [11.2, 4.6], [11.2, -4.6]]) {
    const [fx, fz] = toWorld(fwd, right)
    const fy = H(fx, fz)
    pushBox(1.35, 0.52, 0.68, fx, fy + 0.26, fz, 0x8e8a82, ANGLE)
    pushBox(1.22, 0.08, 0.56, fx, fy + 0.52, fz, 0x4b3b2c, ANGLE)
    for (const s of [-0.36, 0.36]) {
      const bush = new THREE.IcosahedronGeometry(0.34, 0)
      bush.scale(1.1, 0.85, 1.0)
      bush.translate(fx + RIGHT_X * s, fy + 0.72, fz + RIGHT_Z * s)
      coloredGeos.push(tintGeo(bush, s < 0 ? 0x4f7d41 : 0x5e8f4e))
    }
    addCollider(fx, fy, fz, 0.65, 0.9, 0.55)
  }

  // 合并所有纯色/顶点色几何为单个 Draw Call
  if (coloredGeos.length) {
    const merged = mergeGeometries(coloredGeos, false)
    for (const g of coloredGeos) g.dispose()
    const mesh = new THREE.Mesh(
      merged,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.06
      })
    )
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.name = 'student_centre_props_batched'
    group.add(mesh)
  }

  if (scene) scene.add(group)

  // 学生中心左侧社团区安全落点（fwd = 11.4m, right = -8.8m，完全避开主路与碰撞盒，落地正对百团招新公告栏与社团帐篷）
  const [ax, az] = toWorld(11.4, -8.8)
  const [lookX, lookZ] = toWorld(8.2, -9.0)
  const clubYawDeg = THREE.MathUtils.radToDeg(Math.atan2(-(lookX - ax), -(lookZ - az)))
  const anchors = [
    {
      id: 'a_student_centre',
      label: '学生中心社团区',
      zone: 'outdoor',
      pos: new THREE.Vector3(ax, H(ax, az), az),
      yaw: clubYawDeg
    }
  ]

  // 百团招新公告栏 E 键轻量互动
  const [bx, bz] = toWorld(7.6, -6.8)
  let noticeIdx = 0
  const notices = [
    '百团招新公告栏：AIE1101 期末 3D 校园展正在 Teaching B 01 / 03 开放参观！',
    '百团招新公告栏：街舞社 & 乐队社周五 19:30 学生中心前广场草坪路演，欢迎围观！',
    '百团招新公告栏：期末冲刺咖啡角营业中，早八骑紫金单车记得别低头看手机！'
  ]
  const interactables = [
    {
      zone: 'outdoor',
      pos: new THREE.Vector3(bx + Math.sin(ANGLE + 0.38) * 1.1, H(bx, bz), bz + Math.cos(ANGLE + 0.38) * 1.1),
      radius: 3.4,
      label: '查看百团招新公告栏',
      onInteract: ({ ui, audio, todo }) => {
        audio?.select?.()
        const text = notices[noticeIdx % notices.length]
        noticeIdx++
        ui?.subtitle?.({ en: text, zh: text, zhOnly: true }, 3.4)
        todo?.complete?.('club')
      }
    }
  ]

  return { group, stepPads: [], colliders, interactables, anchors }
}
