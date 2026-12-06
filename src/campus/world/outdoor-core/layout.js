import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * 室外核心区 v2 单一事实源（Single Source of Truth）
 *
 * 坐标系约定：
 * - 世界坐标来自 data/campus-osm.json（米制，+X 东，+Z 南，+Y 上）。
 * - 港中大（深圳）下园核心区沿百万大道中央草坪 w732726606 呈 42.25° 东北-西南轴网：
 *     uNE = (+0.6724, -0.7402)  沿百万大道由西南指向东北（SW -> NE）
 *     uSE = (+0.7402, +0.6724)  垂直百万大道指向教学楼 B/C/D 一侧（NW -> SE）
 *     nNW = (-0.7402, -0.6724)  教学楼 B/C/D 临街立面外法线（正对百万大道 90°）
 *
 * Three.js 朝向约定（所有并行子模块必须调用本文件辅助函数，禁止手写正负号）：
 * - Mesh 绕 +Y 旋转 rotY 时：局部 +Z (0,0,1) -> 世界 (sin(rotY), 0, cos(rotY))
 *                           局部 +X (1,0,0) -> 世界 (cos(rotY), 0, -sin(rotY))
 * - Player 角色本地前方是 -Z，且锚点 yaw 单位为「度」：
 *   前进方向 = (-sin(yawRad), 0, -cos(yawRad))
 *
 * 所有并行子模块统一导出签名：
 *   buildXxx(scene, { layout, heightAt }) => {
 *     group: THREE.Group,
 *     stepPads: Array<{ x, z, hx, hz, cos, sin, top }>,
 *     colliders: Array<{ min: THREE.Vector3, max: THREE.Vector3 }>,
 *     interactables?: Array<{ zone, pos: THREE.Vector3, radius, anchorId, label }>,
 *     anchors?: Array<{ id, label, zone, pos: THREE.Vector3, yaw }>
 *   }
 */

const _lenNE = Math.hypot(63.5, -69.9)
export const U_NE = Object.freeze({ x: 63.5 / _lenNE, z: -69.9 / _lenNE }) // (+0.6724, -0.7402)
export const U_SW = Object.freeze({ x: -U_NE.x, z: -U_NE.z })              // (-0.6724, +0.7402)
export const U_SE = Object.freeze({ x: -U_NE.z, z: U_NE.x })               // (+0.7402, +0.6724)
export const N_NW = Object.freeze({ x: -U_SE.x, z: -U_SE.z })              // (-0.7402, -0.6724)

/** 让 Three.js 物体局部 +Z 指向世界水平方向 (dx, dz) 所需的 rotation.y（弧度） */
export function meshRotYForDir(dx, dz) {
  return Math.atan2(dx, dz)
}

/** 让 Player（局部前方 -Z）面朝世界水平方向 (dx, dz) 所需的锚点 yaw（角度） */
export function playerYawDegForDir(dx, dz) {
  return THREE.MathUtils.radToDeg(Math.atan2(-dx, -dz))
}

/**
 * 局部坐标 (lx, lz) 转世界坐标 (x, z)：
 * 局部 +Z 指向 (fwdX, fwdZ)，局部 +X 指向 (fwdZ, -fwdX)（与 Three.js rotation.y 严格一致）。
 */
export function localToWorld(originX, originZ, rotY, lx, lz) {
  const c = Math.cos(rotY)
  const s = Math.sin(rotY)
  return {
    x: originX + c * lx + s * lz,
    z: originZ - s * lx + c * lz
  }
}

/**
 * 生成与 Three.js BoxGeometry.rotateY(rotY) 及 player.js:395 完全一致的可站立 stepPad。
 * hx 为局部 X 半宽，hz 为局部 Z 半深，top 为世界 Y 顶面高度。
 */
export function makeStepPad(x, z, hx, hz, rotY, top) {
  return {
    x,
    z,
    hx,
    hz,
    cos: Math.cos(rotY),
    sin: Math.sin(rotY),
    top
  }
}

/** 采样矩形占地范围内的地形最高/最低/中心高度 */
export function sampleFootprintY(heightAt, cx, cz, hx, hz, rotY = 0) {
  if (!heightAt) return { center: 0, min: 0, max: 0 }
  const center = heightAt(cx, cz)
  let min = center
  let max = center
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 0, 1]) {
      const p = localToWorld(cx, cz, rotY, sx * hx, sz * hz)
      const h = heightAt(p.x, p.z)
      if (h < min) min = h
      if (h > max) max = h
    }
  }
  return { center, min, max }
}

/**
 * 把同材质的一组 BufferGeometry 安全规范化并合并为一个 Mesh（用于将单模块 draw call 压到 ≤12）。
 * 每个 geo 应先做完本地 scale/rotate/translate 变换再传入。
 */
export function mergeMaterialGeos(geos, material, { name = '', castShadow = true, receiveShadow = true } = {}) {
  const clean = []
  for (const raw of geos) {
    if (!raw) continue
    const g = raw.index ? raw.toNonIndexed() : raw.clone()
    if (!g.attributes.normal) g.computeVertexNormals()
    if (!g.attributes.uv) {
      const n = g.attributes.position.count
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    }
    // 删除多余属性以防 mergeGeometries 因属性集不一致报错
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key)
    }
    clean.push(g)
  }
  if (!clean.length) return null
  const merged = mergeGeometries(clean, false)
  for (const g of clean) g.dispose()
  if (!merged) return null
  const mesh = new THREE.Mesh(merged, material)
  mesh.name = name
  mesh.castShadow = castShadow
  mesh.receiveShadow = receiveShadow
  return mesh
}

/** 创建已预变换（平移+绕Y旋转）的 BoxGeometry，方便直接丢进 mergeMaterialGeos */
export function makeTransformedBox(w, h, d, x, y, z, rotY = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  if (rotY) g.rotateY(rotY)
  g.translate(x, y, z)
  return g
}

// 图书馆 45° 大门朝向：东北凹口 w544063811 edges 7..12，面向东偏南约 114°（相对 42° 百万大道斜约 45°）
const LIB_DIR_LEN = Math.hypot(10.0, -4.5)
const LIB_FWD = Object.freeze({ x: 10.0 / LIB_DIR_LEN, z: -4.5 / LIB_DIR_LEN }) // (+0.912, -0.410) -> ~114°

// 国旗走廊主段方向：沿 OSM h1551981941 从 NW(-342,-145) 指向 SE(-296,-98.5)
const FC1_DX = -296 - -342 // +46
const FC1_DZ = -98.5 - -145 // +46.5
const FC1_LEN = Math.hypot(FC1_DX, FC1_DZ)

// 国旗走廊折段方向：东南端沿百万大道东侧步道微折向东北（TC/TD 前步道，100% OPEN）
const FC2_START = Object.freeze({ x: -296.0, z: -98.5 })
const FC2_END = Object.freeze({ x: -286.5, z: -109.0 })
const FC2_DX = FC2_END.x - FC2_START.x
const FC2_DZ = FC2_END.z - FC2_START.z
const FC2_LEN = Math.hypot(FC2_DX, FC2_DZ)

/**
 * 核心区全部地标坐标与尺寸常量（均已通过 OSM 1.018× 勒脚多边形 + 水体 OPEN 校验）
 */
export const LANDMARKS = Object.freeze({
  // 真实百万大道中央草坪 OSM w732726606 轴网
  AVENUE: Object.freeze({
    center: Object.freeze({ x: -270.2, z: -152.4 }),
    neEdgeMid: Object.freeze({ x: -238.5, z: -187.4 }),
    swEdgeMid: Object.freeze({ x: -302.0, z: -117.5 }),
    length: 94.4,
    lawnWidth: 20.5,
    totalWidth: 38.8,
    // 局部 +Z 指向 NE（沿着大道），局部 +X 指向 NW（左侧图书馆），局部 -X 指向 SE（右侧教学楼）
    rotY: meshRotYForDir(U_NE.x, U_NE.z),
    // 2026 I♥CUHKSZ：坐落主干道中间，正对图书馆与 TD 中间方向（即沿大道朝西南 SW）
    sign2026: Object.freeze({
      x: -238.5,
      z: -187.4,
      rotY: meshRotYForDir(U_SW.x, U_SW.z),
      width: 5.4,
      baseHeight: 0.72,
      baseDepth: 1.15
    })
  }),

  // 大学图书馆 45° 斜向入口（东北凹口，水池在其左侧南面）
  LIBRARY_GATE: Object.freeze({
    x: -312.5,
    z: -211.0,
    stepsFoot: Object.freeze({ x: -302.5, z: -215.5 }),
    dir: LIB_FWD,
    rotY: meshRotYForDir(LIB_FWD.x, LIB_FWD.z),
    width: 20.0,
    totalRise: 2.85,      // 对标 R1/R2/R3 实景（18 级，非旧版错误的 6.8m）
    lowerSteps: 12,
    upperSteps: 6,
    stepRise: 2.85 / 18,  // ~0.158m
    treadDepth: 0.38,
    midLandingDepth: 1.8,
    topLandingDepth: 2.6
  }),

  // 国旗走廊 L 形双段（主段紧贴水池西南缘，北檐 Welcome 倒映水池）
  FLAG_CORRIDOR: Object.freeze({
    width: 5.6,
    height: 4.4,
    bayStep: 6.8,
    seg1: Object.freeze({
      start: Object.freeze({ x: -342.0, z: -145.0 }),
      end: Object.freeze({ x: -296.0, z: -98.5 }),
      length: FC1_LEN,
      rotY: meshRotYForDir(FC1_DX, FC1_DZ) // 局部 +Z 沿走廊走向 NW->SE
    }),
    seg2: Object.freeze({
      start: FC2_START,
      end: FC2_END,
      length: FC2_LEN,
      rotY: meshRotYForDir(FC2_DX, FC2_DZ)
    })
  }),

  // 教学楼 B 主入口（90° 正对百万大道）与独立室内走廊
  TEACHING_B: Object.freeze({
    // 临街 NW 外墙点（-237.5,-162.4 -> -212.3,-190.1 的北东段外侧，100% OPEN）
    portal: Object.freeze({
      x: -220.0,
      z: -183.0,
      rotY: meshRotYForDir(N_NW.x, N_NW.z) // 局部 +Z 朝西北正对百万大道 90°
    }),
    // 门前 E 交互点（门外 3.0m）
    interact: Object.freeze({
      x: -222.2,
      z: -185.0,
      radius: 3.6
    }),
    // 开场出生点 & 走廊出口落点（门外 8.0m 开阔广场，面对 TB 门头，转身见 2026 与大道）
    spawn: Object.freeze({
      x: -226.0,
      z: -188.5,
      yawDeg: playerYawDegForDir(U_SE.x, U_SE.z) // 面向 SE（正看 TB 门头）
    }),
    // 走出教学楼 B 时默认面朝百万大道（NW）
    exitYawDeg: playerYawDegForDir(N_NW.x, N_NW.z),
    // 独立室内走廊原点（彻底与室外地形和 40m 旧外壳解耦，零穿模）
    corridorOrigin: Object.freeze({ x: 4900, y: 0, z: 5000 })
  }),

  // 「走路不看手机」木牌挂点（全部位于 1.018× 勒脚外侧 OPEN 区域，面向百万大道 90°）
  PLAQUES: Object.freeze([
    // TB 主入口右侧外墙
    Object.freeze({ id: 'tb', x: -217.5, z: -185.6, rotY: meshRotYForDir(N_NW.x, N_NW.z) }),
    // TC 临街外墙中段
    Object.freeze({ id: 'tc', x: -273.5, z: -125.7, rotY: meshRotYForDir(N_NW.x, N_NW.z) }),
    // TD 临街外墙中段
    Object.freeze({ id: 'td', x: -318.5, z: -76.3, rotY: meshRotYForDir(N_NW.x, N_NW.z) })
  ]),

  // 95m+ 扩容镜面水池与图书馆前连片花岗岩广场（东南岸压顶石紧贴百万大道 lx=19.4，零草坪缝隙）
  MIRROR_POOL: Object.freeze({
    osmId: 'w732726579',
    // 扩容后水池轮廓（面积 ~2450m^2；东南岸 lx=20.52 -> 含 1.13m 暗槽与压顶石后外沿 lx=19.39 齐平百万大道）
    expandedPoly: Object.freeze([
      Object.freeze([-319.75, -128.37]),
      Object.freeze([-253.65, -201.13]),
      Object.freeze([-301.67, -200.44]),
      Object.freeze([-303.93, -170.89]),
      Object.freeze([-316.42, -168.45]),
      Object.freeze([-326.48, -165.7]),
      Object.freeze([-341.03, -150.28])
    ]),
    // 水中白色双峰雕塑小台（百万大道局部 lx=35, lz=10，位于宽阔北中段水面中央）
    sculpture: Object.freeze(localToWorld(-270.2, -152.4, meshRotYForDir(U_NE.x, U_NE.z), 35.0, 10.0)),
    // 图书馆 45° 台阶前硬质花岗岩广场（覆盖水池东北/西北/西南残余边角至图书馆与国旗走廊，构图排除水池与图书馆多边形）
    libPlaza: Object.freeze({
      lx0: 19.2,
      lx1: 76.0,
      lz0: -52.5,
      lz1: 50.0,
      lift: 0.055
    })
  }),

  // 3 处校园紫金共享单车停放点（均位于花岗岩开阔铺装，避开水池、建筑与行道树）
  BIKE_SPOTS: Object.freeze([
    Object.freeze({
      id: 'bike_tb',
      label: '教学楼B 门前单车',
      x: -233.56,
      z: -175.18,
      yaw: meshRotYForDir(U_NE.x, U_NE.z)
    }),
    Object.freeze({
      id: 'bike_pool',
      label: '百万大道镜面水池旁单车',
      x: -274.73,
      z: -170.02,
      yaw: meshRotYForDir(U_NE.x, U_NE.z)
    }),
    Object.freeze({
      id: 'bike_lib',
      label: '大学图书馆广场单车',
      x: -281.25,
      z: -205.67,
      yaw: meshRotYForDir(U_NE.x, U_NE.z) + Math.PI * 0.65
    })
  ]),

  // GTA 街区水牌触发区域（按优先级从具体地标到百万大道主干道匹配）
  DISTRICTS: Object.freeze([
    Object.freeze({
      id: 'teaching_b',
      name: 'TEACHING BUILDING B',
      zh: '教学楼 B 广场',
      x: -223.0,
      z: -185.0,
      radius: 18
    }),
    Object.freeze({
      id: 'library',
      name: 'UNIVERSITY LIBRARY',
      zh: '大学图书馆',
      x: -306.0,
      z: -212.0,
      radius: 26
    }),
    Object.freeze({
      id: 'flag_pool',
      name: 'FLAG CORRIDOR & POOL',
      zh: '国旗走廊与镜面水池',
      x: -312.0,
      z: -132.0,
      radius: 28
    }),
    Object.freeze({
      id: 'student_centre',
      name: 'STUDENT CENTRE',
      zh: '学生中心广场',
      x: -384.2,
      z: -93.8,
      radius: 26
    }),
    Object.freeze({
      id: 'million_ave',
      name: 'MILLION AVENUE',
      zh: '百万大道',
      x: -270.2,
      z: -152.4,
      radius: 56
    })
  ]),

  // 学生中心前广场导航落点（与 student-centre.js 中 a_student_centre 对齐）
  STUDENT_CENTRE: Object.freeze({
    x: -384.2,
    z: -93.8
  }),

  // 中央「爱护草坪」禁踩/禁骑区（百万大道局部坐标，供 GTA 多级通缉判定）
  LAWN_FORBIDDEN: Object.freeze({
    lx0: -9.1,
    lx1: 9.1,
    lz0: -46.0,
    lz1: 33.8
  }),

  // 图 2 百万大道东北尽头三层补景（行政楼与教学楼 A/B 之间空旷地平线收口）
  HORIZON_NE: Object.freeze({
    // 近景：大道东北广场外延过渡平台 + 灌木绿篱
    plazaExt: Object.freeze({ lx0: -16.0, lx1: 21.5, lz0: 48.2, lz1: 66.0, lift: 0.055 }),
    // 中景：东北端道路两侧与背景树冠墙（岭南乔木 + 棕榈）
    treeBand: Object.freeze({ lx0: -24.0, lx1: 28.0, lz0: 66.0, lz1: 126.0 }),
    // 远景：神仙岭连绵青山剪影 + 龙岗城市天际线远景环
    mountainArc: Object.freeze({
      centerX: -270.2,
      centerZ: -152.4,
      minR: 540,
      maxR: 860,
      ridgeHeightMin: 48,
      ridgeHeightMax: 128
    })
  }),

  // 4 处室外核心地标「按 E 打卡拍照」触发点（与 TB 门交互点保持安全距离，绝不抢进门 E 键）
  CHECKINS: Object.freeze([
    Object.freeze({
      id: 'tb_plaque',
      title: '走路不看手机',
      subtitle: 'Teaching B 西门经典木牌',
      ...localToWorld(-220.0, -183.0, meshRotYForDir(N_NW.x, N_NW.z), -4.8, 4.6),
      radius: 3.4
    }),
    Object.freeze({
      id: 'sign_2026',
      title: '2026 I♥CUHKSZ',
      subtitle: '百万大道回纹花岗岩主广场',
      x: -242.0,
      z: -183.8,
      radius: 5.0
    }),
    Object.freeze({
      id: 'library_top',
      title: '大学图书馆 45° 入口',
      subtitle: '十八级台阶与弧形橙窗悬挑',
      x: -311.5,
      z: -211.5,
      radius: 4.8
    }),
    Object.freeze({
      id: 'flag_welcome',
      title: '镜面水池与紫金皮划艇',
      subtitle: '国旗走廊 Welcome 倒影与水上皮划艇',
      x: -313.8,
      z: -130.8,
      radius: 7.2
    })
  ]),

  // 核心区 OSM 清理配置（供 campus-osm.js 读取，避免乱长通用雨棚/室内梁/野树）
  OSM_CLEANUP: Object.freeze({
    // 百万大道核心草坪/广场内不再随机散落 OSM 树（由 million-avenue.js 精确排布）
    excludeTreePoly: Object.freeze([
      [-318, -125],
      [-245, -206],
      [-220, -184],
      [-293, -103]
    ]),
    // 全核心区排树多边形集合：百万大道 + 图书馆 45° 台阶入口 + 国旗走廊/水池广场 + TB 门前坪
    excludeTreePolys: Object.freeze([
      Object.freeze([
        [-318, -125],
        [-245, -206],
        [-220, -184],
        [-293, -103]
      ]),
      Object.freeze([
        [-336, -234],
        [-290, -234],
        [-290, -190],
        [-336, -190]
      ]),
      Object.freeze([
        [-352, -162],
        [-295, -162],
        [-280, -108],
        [-296, -90],
        [-352, -138]
      ]),
      Object.freeze([
        [-232, -198],
        [-210, -198],
        [-210, -174],
        [-232, -174]
      ])
    ]),
    // 不在 4 栋核心建筑上自动生成粗糙通用台阶/雨棚
    skipAutoEntranceIds: Object.freeze([
      'w544063808', // 教学楼B
      'w544063809', // 教学楼C
      'w544063810', // 教学楼D
      'w544063811'  // 大学图书馆
    ]),
    // 隐藏与定制门头重复的 OSM 锚点黑牌
    hideAnchorSigns: Object.freeze(['a_library', 'a_teach'])
  })
})

export const layout = Object.freeze({
  U_NE,
  U_SW,
  U_SE,
  N_NW,
  LANDMARKS,
  meshRotYForDir,
  playerYawDegForDir,
  localToWorld,
  makeStepPad,
  sampleFootprintY,
  mergeMaterialGeos,
  makeTransformedBox
})
