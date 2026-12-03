import * as THREE from 'three'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import helvetikerBold from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { createWallPlaque } from '../plaque.js'
import { pavingTexture } from '../facade.js'

const SIGN_FONT = new FontLoader().parse(helvetikerBold)

/**
 * 门头独立金属字：逐字建 TextGeometry，最后合并成一个 Mesh（1 个 draw call）。
 * 保持字距、基线一致，字符以整体宽度居中。
 */
function buildMetalSign(layout, text, { size = 0.64, depth = 0.1, tracking = 0.1 } = {}) {
  const items = []
  let total = 0
  for (const ch of [...text]) {
    if (ch === ' ') {
      items.push(null)
      total += size * 0.34
      continue
    }
    const geo = new TextGeometry(ch, {
      font: SIGN_FONT,
      size,
      depth,
      curveSegments: 4,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1
    })
    geo.computeBoundingBox()
    const w = geo.boundingBox.max.x - geo.boundingBox.min.x
    items.push({ geo, w, min: geo.boundingBox.min.x })
    total += w + tracking
  }
  total -= tracking
  let cursor = -total / 2
  const geos = []
  for (const it of items) {
    if (!it) {
      cursor += size * 0.34
      continue
    }
    it.geo.translate(cursor - it.min, 0, 0)
    geos.push(it.geo)
    cursor += it.w + tracking
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0x38414b, metalness: 0.74, roughness: 0.3 })
  const mesh = layout.mergeMaterialGeos(geos, mat, { name: 'tb_portal_sign' })
  return { mesh, width: total }
}

/**
 * 教学楼 B 西北主入口（正对百万大道 90°）
 *
 * 与独立室内走廊（4900, 0, 5000）彻底解耦：
 * - 室外只贴墙建真实尺度的门头、玻璃大门、悬挑雨棚、门前石板前坪与门旁木牌
 * - 不再在南侧外挂 40m 假壳，也不再落进教学楼 C 内部
 *
 * 质感对标港中大（深圳）实景：
 * - 门头金属独立字 "Teaching B"（合并成单 Mesh）
 * - 红褐色竖向格栅幕墙裙边（门两侧壁柱变成密排竖鳍）
 * - 前坪拼花石板（浅石镶边 + 深石菱形章 + 四角方块）
 * - 引导矮灯（暖色灯头，不新增 PointLight）
 */
export function buildTeachingBPortal(scene, { layout, heightAt }) {
  const { portal, interact, spawn, exitYawDeg } = layout.LANDMARKS.TEACHING_B
  const { x, z, rotY } = portal
  const baseY = heightAt ? heightAt(x, z) : 0
  const apronD = 6.2
  const apronW = 11.4
  const apronCenterZ = 3.2
  const apronWorld = layout.localToWorld(x, z, rotY, 0, apronCenterZ)
  const fp = layout.sampleFootprintY(heightAt, apronWorld.x, apronWorld.z, apronW / 2 + 0.45, apronD / 2 + 0.45, rotY)
  // 门头与前坪以占地最高点为基准抬平，并向下做实心石基裙边：高侧零草皮穿出，低侧零悬空
  const groupY = Math.max(baseY, fp.max + 0.02)
  const dropRel = Math.min(0, fp.min - groupY) - 0.55

  const group = new THREE.Group()
  group.name = 'outdoor_v2_teaching_b_portal'
  group.position.set(x, groupY, z)
  group.rotation.y = rotY

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2dcd0, roughness: 0.88 })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x323942, roughness: 0.55, metalness: 0.35 })
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x5c7789,
    roughness: 0.14,
    metalness: 0.38,
    transparent: true,
    opacity: 0.68
  })
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x8a4a33, roughness: 0.7, metalness: 0.06 })
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.86 })
  const apronTex = pavingTexture()
  apronTex.repeat.set(3.5, 2.5)
  const pavingMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c9, map: apronTex, roughness: 0.92 })

  const stoneGeos = []
  const trimGeos = []
  const glassGeos = []
  const grilleGeos = []
  const inlayGeos = []

  // 贴墙装饰门套背板（吃掉与 OSM 斜墙之间的细微接缝，向下延伸至 dropRel 贴地）
  stoneGeos.push(layout.makeTransformedBox(9.6, 5.2 - dropRel, 0.45, 0, (5.2 + dropRel) / 2, -0.15))
  // 深色石材踢脚（整幅，向下延伸至 dropRel）
  stoneGeos.push(layout.makeTransformedBox(9.72, 0.42 - dropRel, 0.5, 0, (0.42 + dropRel) / 2, 0.08))
  // 门洞两侧竖向石材边框
  for (const sx of [-1, 1]) {
    stoneGeos.push(layout.makeTransformedBox(0.16, 3.2, 0.36, sx * 3.7, 1.62, 0.12))
  }
  // 门头横向石檐（字挂在它下沿）
  stoneGeos.push(layout.makeTransformedBox(9.72, 0.24, 0.52, 0, 4.18, 0.12))

  // 红褐色竖向格栅幕墙裙边：门两侧各 8 根密排竖鳍 + 背衬 + 上下收边
  for (const sx of [-1, 1]) {
    const cx = sx * 4.25
    grilleGeos.push(layout.makeTransformedBox(1.22, 3.52, 0.16, cx, 2.44, 0.02))
    for (let i = 0; i < 8; i++) {
      const fx = cx - 0.49 + i * 0.14
      grilleGeos.push(layout.makeTransformedBox(0.055, 3.52, 0.26, fx, 2.44, 0.13))
    }
    grilleGeos.push(layout.makeTransformedBox(1.3, 0.09, 0.3, cx, 4.02, 0.13))
    grilleGeos.push(layout.makeTransformedBox(1.3, 0.09, 0.3, cx, 0.66, 0.13))
  }

  // 主入口双开玻璃门 + 两侧落地亮窗
  glassGeos.push(layout.makeTransformedBox(3.6, 2.85, 0.08, 0, 1.48, 0.14))
  for (const sx of [-1, 1]) {
    glassGeos.push(layout.makeTransformedBox(1.4, 2.85, 0.06, sx * 2.75, 1.48, 0.12))
  }

  // 门框竖梃、过梁与门把手
  for (const lx of [-3.5, -1.9, 0, 1.9, 3.5]) {
    trimGeos.push(layout.makeTransformedBox(0.14, 3.05, 0.22, lx, 1.525, 0.16))
  }
  trimGeos.push(layout.makeTransformedBox(7.2, 0.2, 0.24, 0, 3.02, 0.16))
  for (const sx of [-1, 1]) {
    trimGeos.push(layout.makeTransformedBox(0.05, 0.75, 0.1, sx * 0.22, 1.25, 0.24))
  }
  // 门头字背后的细金属挂条（让独立字看起来是装上去的）
  trimGeos.push(layout.makeTransformedBox(4.9, 0.045, 0.05, 0, 3.3, 0.44))

  // 悬挑雨棚 + 浅石檐口 + 斜撑
  trimGeos.push(layout.makeTransformedBox(8.6, 0.16, 2.3, 0, 4.45, 1.15))
  stoneGeos.push(layout.makeTransformedBox(8.8, 0.26, 0.16, 0, 4.46, 2.28))
  for (const sx of [-1, 1]) {
    const brace = new THREE.BoxGeometry(0.08, 0.08, 1.9)
    brace.rotateX(-0.28)
    brace.translate(sx * 3.6, 4.1, 1.05)
    trimGeos.push(brace)
  }

  // 门前石板前坪（顶面固定在局部 y=0.08，实心石基落至 dropRel，斜坡上既不露草也不悬空）
  const apronTopRel = 0.08
  const apronThick = apronTopRel - dropRel
  const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(apronW, apronThick, apronD), pavingMat)
  apronMesh.position.set(0, (apronTopRel + dropRel) / 2, apronCenterZ)
  apronMesh.receiveShadow = true
  apronMesh.castShadow = false
  group.add(apronMesh)

  // 前坪拼花：浅石镶边 + 深石菱形章 + 四角方块（都只抬 6mm，不改变可踩高度）
  const inlayY = apronTopRel + 0.006
  const border = 0.46
  const bx = apronW / 2 - border / 2
  const bz = apronCenterZ
  stoneGeos.push(layout.makeTransformedBox(apronW, 0.012, border, 0, inlayY, apronCenterZ - apronD / 2 + border / 2))
  stoneGeos.push(layout.makeTransformedBox(apronW, 0.012, border, 0, inlayY, apronCenterZ + apronD / 2 - border / 2))
  stoneGeos.push(layout.makeTransformedBox(border, 0.012, apronD - border * 2, -bx, inlayY, bz))
  stoneGeos.push(layout.makeTransformedBox(border, 0.012, apronD - border * 2, bx, inlayY, bz))
  // 菱形章：外深内浅，两层
  for (const [half, yLift, target] of [
    [1.62, 0.004, inlayGeos],
    [0.92, 0.01, stoneGeos]
  ]) {
    const g = new THREE.BoxGeometry(half * 2, 0.012, half * 2)
    g.rotateY(Math.PI / 4)
    g.translate(0, inlayY + yLift, apronCenterZ)
    target.push(g)
  }
  // 四角小方块
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      inlayGeos.push(
        layout.makeTransformedBox(0.62, 0.012, 0.62, sx * (apronW / 2 - 1.15), inlayY + 0.004, apronCenterZ + sz * (apronD / 2 - 1.15))
      )
    }
  }
  // 门洞前的深色门槛石
  inlayGeos.push(layout.makeTransformedBox(4.4, 0.016, 0.62, 0, apronTopRel + 0.008, 0.55))

  // 前坪两侧低石缘（向下包住裙边）
  for (const sx of [-1, 1]) {
    stoneGeos.push(layout.makeTransformedBox(0.18, 0.14 - dropRel, apronD, sx * (apronW / 2 + 0.09), (0.14 + dropRel) / 2, apronCenterZ))
  }

  // 引导矮灯：沿前坪两侧各 3 盏（落座于 apronTopRel，合并进 trimGeos / lightGeos，省 2 个 draw call）
  const lightGeos = [
    layout.makeTransformedBox(0.6, 0.03, 0.24, -2.0, 4.35, 0.9),
    layout.makeTransformedBox(0.6, 0.03, 0.24, 2.0, 4.35, 0.9),
    // 门内侧的暖色大堂光带（透过玻璃看得到，位于背板前、玻璃后）
    layout.makeTransformedBox(6.4, 2.4, 0.02, 0, 1.35, 0.1)
  ]
  for (const sx of [-1, 1]) {
    for (const lz of [1.1, 3.2, 5.3]) {
      const px = sx * 5.05
      trimGeos.push(layout.makeTransformedBox(0.26, 0.07, 0.26, px, apronTopRel + 0.035, lz))
      trimGeos.push(layout.makeTransformedBox(0.13, 0.82, 0.13, px, apronTopRel + 0.47, lz))
      trimGeos.push(layout.makeTransformedBox(0.19, 0.06, 0.19, px, apronTopRel + 0.9, lz))
      lightGeos.push(layout.makeTransformedBox(0.15, 0.055, 0.15, px, apronTopRel + 0.855, lz))
    }
  }

  const stoneMesh = layout.mergeMaterialGeos(stoneGeos, stoneMat, { name: 'tb_portal_stone' })
  const trimMesh = layout.mergeMaterialGeos(trimGeos, trimMat, { name: 'tb_portal_trim' })
  const glassMesh = layout.mergeMaterialGeos(glassGeos, glassMat, { name: 'tb_portal_glass', castShadow: false })
  const grilleMesh = layout.mergeMaterialGeos(grilleGeos, grilleMat, { name: 'tb_portal_grille' })
  const inlayMesh = layout.mergeMaterialGeos(inlayGeos, stoneDarkMat, { name: 'tb_portal_inlay', castShadow: false })
  if (stoneMesh) group.add(stoneMesh)
  if (trimMesh) group.add(trimMesh)
  if (glassMesh) group.add(glassMesh)
  if (grilleMesh) group.add(grilleMesh)
  if (inlayMesh) group.add(inlayMesh)

  // 门头独立金属英文大字："Teaching B"
  const metalSign = buildMetalSign(layout, 'Teaching B', { size: 0.64, depth: 0.1, tracking: 0.1 })
  if (metalSign.mesh) {
    metalSign.mesh.position.set(0, 3.32, 0.42)
    group.add(metalSign.mesh)
  }

  // 雨棚下柔和灯板 + 门内暖光 + 引导矮灯暖光（同一材质合并，不新增 PointLight）
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd9a6 })
  const lightMesh = layout.mergeMaterialGeos(lightGeos, glowMat, {
    name: 'tb_portal_lights',
    castShadow: false,
    receiveShadow: false
  })
  if (lightMesh) group.add(lightMesh)

  scene.add(group)

  // 门旁经典木牌 + TC / TD 临街木牌（全部位于 1.018× 勒脚外 OPEN 位置）
  for (const pq of layout.LANDMARKS.PLAQUES) {
    const py = heightAt ? heightAt(pq.x, pq.z) : baseY
    let px = pq.x
    let pz = pq.z
    if (pq.id === 'tb') {
      // 门头背板与左侧格栅在 z=-0.375..0.26，沿门头局部坐标居中挂在左侧格栅正中（-4.25, 0.32）
      const mount = layout.localToWorld(x, z, rotY, -4.25, 0.32)
      px = mount.x
      pz = mount.z
    }
    createWallPlaque(scene, {
      x: px,
      y: (pq.id === 'tb' ? groupY : py) + 1.9,
      z: pz,
      rotY: pq.rotY
    })
  }

  // 注册前坪 stepPad（世界坐标与旋转与 group 严格一致）
  const stepPads = [
    layout.makeStepPad(apronWorld.x, apronWorld.z, apronW / 2, apronD / 2, rotY, groupY + apronTopRel)
  ]

  // 交互点与锚点
  const interactables = [
    {
      zone: 'outdoor',
      pos: new THREE.Vector3(interact.x, baseY, interact.z),
      radius: interact.radius,
      anchorId: 'a_corridor',
      label: '进入教学楼B'
    }
  ]

  const anchors = [
    {
      id: 'a_teach_entrance',
      label: '教学楼B 门口',
      zone: 'outdoor',
      pos: new THREE.Vector3(spawn.x, 0, spawn.z),
      yaw: spawn.yawDeg
    },
    {
      id: 'a_out_corridor',
      label: '教学楼B 门口',
      zone: 'outdoor',
      pos: new THREE.Vector3(spawn.x, 0, spawn.z),
      yaw: exitYawDeg
    }
  ]

  return { group, stepPads, colliders: [], interactables, anchors }
}
