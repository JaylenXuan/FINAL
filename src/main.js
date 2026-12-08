import * as THREE from 'three'
import { createLoop } from './core/loop.js'
import { EventBus } from './core/eventbus.js'
import { GameState, S } from './core/state.js'
import { Director } from './core/director.js'
import { buildWorld } from './world/builder.js'
import { createLandmarks } from './world/landmarks.js'
import { dressTeachingBInterior } from './world/classroom-dress.js'
import { buildCampus } from './campus/world/campus.js'
import { buildCampusOSM } from './campus/world/campus-osm.js'
import { createSky } from './campus/world/sky.js'
import { pavingTexture } from './campus/world/facade.js'
import { buildLibraryGate } from './campus/world/library-gate.js'
import { buildAvenue } from './campus/world/avenue.js'
import { createWallPlaque } from './campus/world/plaque.js'
import { buildFlagCorridor } from './campus/world/flag-corridor.js'
import { buildOutdoorCore, layout as outdoorLayout } from './campus/world/outdoor-core/index.js'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import helvetikerBold from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { Input } from './campus/player/input.js'
import { Player } from './campus/player/player.js'
import { CameraRig } from './campus/player/camera.js'
import { heightAt } from './campus/world/terrain.js'
import { Chaser } from './npc/chaser.js'
import { Bits } from './bits/bits.js'
import { HUD } from './ui/hud.js'
import { PhoneUI } from './ui/phone.js'
import { Blackout } from './ui/blackout.js'
import { Audio } from './audio/audio.js'
import { createDust } from './campus/fx/dust.js'
import { createMinimap } from './ui/minimap.js'
import { Classmates } from './npc/classmates.js'
import { CampusCharacters } from './npc/campus-characters.js'
import { createCheckinSystem } from './systems/checkin.js'
import { createBicycleSystem } from './systems/bicycle.js'
import { createRadioSystem } from './systems/radio.js'
import { createGtaJuice } from './systems/gta-juice.js'
import { createAmbienceSystem } from './systems/ambience.js'
import { createPostcardSystem } from './systems/postcard.js'
import { createVendingSystem } from './systems/vending.js'
import { createCampusTodo } from './ui/todo.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const SKY = 0xd8ddd8 // 雾色，贴近天空地平线的暖灰

async function loadJSON(path) {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`加载失败 ${path}: ${res.status}`)
  return res.json()
}

// 门牌贴图（走廊 8 间教室门牌仍用它）
function makeSignTexture(text, sub) {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 144
  const ctx = cv.getContext('2d')
  ctx.fillStyle = '#0e1319'
  ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.strokeStyle = 'rgba(255,206,120,.7)'
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, cv.width - 6, cv.height - 6)
  ctx.fillStyle = '#f4f1ea'
  ctx.font = '700 58px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cv.width / 2, 58)
  if (sub) {
    ctx.font = '400 24px "Helvetica Neue", Arial, sans-serif'
    ctx.fillStyle = 'rgba(255,206,120,.9)'
    ctx.fillText(sub, cv.width / 2, 110)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 教学楼门头：独立金属字，和照片里的 "Teaching B" 一致
const SIGN_FONT = new FontLoader().parse(helvetikerBold)
function metalSign(text, { size = 1.05, depth = 0.16, tracking = 0.14 } = {}) {
  const group = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({ color: 0x46525e, metalness: 0.55, roughness: 0.45 })
  const chars = [...text]
  const geos = []
  let total = 0
  for (const ch of chars) {
    if (ch === ' ') {
      geos.push(null)
      total += size * 0.35
      continue
    }
    const geo = new TextGeometry(ch, {
      font: SIGN_FONT,
      size,
      depth,
      curveSegments: 4,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: 1
    })
    geo.computeBoundingBox()
    const w = geo.boundingBox.max.x - geo.boundingBox.min.x
    geos.push({ geo, w })
    total += w + tracking
  }
  total -= tracking
  let cursor = -total / 2
  for (const item of geos) {
    if (!item) {
      cursor += size * 0.35
      continue
    }
    const mesh = new THREE.Mesh(item.geo, mat)
    mesh.position.x = cursor + item.w / 2
    mesh.castShadow = true
    group.add(mesh)
    cursor += item.w + tracking
  }
  return group
}

async function main() {
  const params = new URLSearchParams(location.search)
  const shadowMode = params.get('shadowMode')
  // 合并版只有「全校园 + 定制教室」一个世界；保留 useCampus 变量给光照/阴影分支
  const useCampus = true

  // 冷启动分段计时：控制台读 window.__BOOT__
  const bootT0 = performance.now()
  window.__BOOT__ = []
  const bootMark = (name, dur = null) =>
    window.__BOOT__.push({
      name,
      t: +(performance.now() - bootT0).toFixed(0),
      ...(dur != null ? { dur: +dur.toFixed(0) } : {})
    })

  // 首屏门：DOM 先出，点/任意键后再露场景；即使 WebGL 起不来，第一眼也有东西
  const gateEl = document.getElementById('intro')
  const hasGate = !!(gateEl && gateEl.classList.contains('gate'))
  const gateOpenHooks = []
  let gateOpen = false
  const onGateOpen = (fn) => {
    if (!hasGate || gateOpen) fn()
    else gateOpenHooks.push(fn)
  }
  if (hasGate) {
    const closeGate = () => {
      if (gateOpen) return
      gateOpen = true
      gateEl.classList.remove('show')
      gateEl.classList.add('hide')
      gateEl.style.pointerEvents = 'none'
      bootMark('gateOpen')
      for (const fn of gateOpenHooks.splice(0)) fn()
    }
    gateEl.addEventListener('click', closeGate, { once: true })
    window.addEventListener('keydown', closeGate, { once: true })
  }

  const [worldData, bitsData, lines] = await Promise.all([
    loadJSON('/data/world.json'),
    loadJSON('/data/bits.json'),
    loadJSON('/data/lines.json')
  ])
  // 室外全校园 + 室内一间「真教室」：教室坐标摆在远处，和校园互不干扰
  let campusData = await loadJSON('/data/campus-osm.json').catch(() => null)
  const landmarkData = await loadJSON('/data/landmarks.json').catch(() => null)
  const campusFallback = campusData ? null : await loadJSON('/data/campus.json')
  const useCampusOsm = !!campusData
  bootMark('json')

  // 题干/选项唯一内容源是 data/lines.json（纯中文显示）
  {
    const q = document.querySelector('#classq .q')
    if (q && (lines.CLASS_Q?.zh || lines.CLASS_Q?.en)) q.textContent = lines.CLASS_Q.zh || lines.CLASS_Q.en
    document.querySelectorAll('#classq .opt span').forEach((el, i) => {
      const copy = lines[`CLASS_OPT_${i + 1}`]
      if (copy?.zh || copy?.en) el.textContent = copy.zh || copy.en
    })
  }

  /* ---------- 渲染基础 ---------- */
  // ?demoSafe=1：低负载模式，像素比压到 1、阴影降 1024，画质略降但帧率更稳
  const demoSafe = params.get('demoSafe') === '1'
  const renderer = new THREE.WebGLRenderer({ antialias: !demoSafe, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, demoSafe ? 1 : 1.25))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // 静态场景不需要每帧重画阴影：玩家移动超过 4m 再刷新
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  // r169 会在阴影 pass 之后、主场景之前自动 reset，导致 stats 漏掉阴影绘制；
  // 关掉自动 reset，在每帧 render 前手动 reset，统计才是完整一帧
  renderer.info.autoReset = false
  // 开发构建暴露渲染器，方便控制台测 draw calls / 帧时间
  if (import.meta.env.DEV) window.__TA_RENDERER__ = renderer
  const appEl = document.getElementById('app')
  appEl.appendChild(renderer.domElement)

  // 轻微暗角 + 顶部暖调，压住画面四角，观感更像相机拍的
  const vignette = document.createElement('div')
  vignette.style.cssText =
    'position:fixed;inset:0;pointer-events:none;' +
    'background:radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 46%, rgba(10,12,18,0.26) 100%),' +
    'linear-gradient(to bottom, rgba(255,206,150,0.07), rgba(0,0,0,0) 26%);'
  appEl.appendChild(vignette)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SKY)
  // 室外柔和午后大气雾（进教室/走廊自动关闭），拉开建筑纵深与远山空气透视
  const outdoorFog = useCampus ? new THREE.FogExp2(0xd8e4f0, 0.00105) : null
  scene.fog = outdoorFog

  // 天空穹顶 + 云 + 由穹顶烘出的环境贴图：玻璃、水面、金属都能反射天光
  const sky = createSky(scene, renderer)
  if (sky.envMap) {
    scene.environment = sky.envMap
    scene.environmentIntensity = 0.72
  }

  const camera = new THREE.PerspectiveCamera(useCampus ? 58 : 50, window.innerWidth / window.innerHeight, 0.25, 4200)

  // 午后偏暖的阳光 + 蓝天暖地天光反差：方向与天空里的太阳一致，影子才会跟光晕对得上
  const hemi = new THREE.HemisphereLight(0xc2dcf5, 0x7c7666, 0.44)
  scene.add(hemi)
  // 室内靠方向光进不来（天花板挡住），补一盏弱环境光，正式布光归 A
  scene.add(new THREE.AmbientLight(0xffffff, 0.06))
  const sun = new THREE.DirectionalLight(0xffe1b8, 2.55)
  const SUN_DIST = useCampus ? 260 : 40
  const SUN_OFFSET = sky.sunDir.clone().multiplyScalar(SUN_DIST)
  sun.position.copy(SUN_OFFSET)
  sun.castShadow = true
  sun.shadow.mapSize.set(demoSafe ? 1024 : 1536, demoSafe ? 1024 : 1536)
  // 校园模式：阴影窗跟着玩家走（±75m，约 0.07m/texel），
  // 范围收窄后近景门窗/树影更锐；远处不投影也不会整片发黑
  const s = useCampus ? 75 : 26
  sun.shadow.camera.left = -s
  sun.shadow.camera.right = s
  sun.shadow.camera.top = s
  sun.shadow.camera.bottom = -s
  sun.shadow.camera.near = 1
  // 太阳在 260m 外，far 必须盖住这段距离，否则阴影整个消失
  sun.shadow.camera.far = useCampus ? 600 : 120
  sun.shadow.bias = useCampus ? -0.0004 : -0.0007
  sun.shadow.normalBias = 0.03
  // 改过 left/right/top/bottom 必须重算投影矩阵，否则阴影视锥还是默认的 ±5m
  sun.shadow.camera.updateProjectionMatrix()
  sun.target.position.set(0, 0, 0)
  scene.add(sun)
  scene.add(sun.target)

  /* ---------- 世界 / 状态 / 系统 ---------- */
  const bus = new EventBus()
  let world
  let campusSource = ''
  let classroomZone = 'classroom'
  let classroomData = null
  let classEntrance = null
  let outdoorCoreUpdate = null

  const legacyOutdoor = params.get('legacyOutdoor') === '1'

  if (useCampusOsm) {
    const tCampus = performance.now()
    world = buildCampusOSM(
      campusData,
      scene,
      legacyOutdoor
        ? {
            // 旧版兼容开关：?legacyOutdoor=1 可一键回滚
            excludeTreeRects: [{ x0: -345, x1: -220, z0: -245, z1: -100 }],
            hideAnchorSigns: ['a_library']
          }
        : {
            // outdoor-core v2：清除核心区（百万大道/图书馆台阶/国旗走廊水池广场/TB前坪）OSM 随机树，关掉凹楼越界室内梁与乱拉连桥，并移交扩容镜面水池给 mirror-pool.js
            excludeTreePolys: outdoorLayout.LANDMARKS.OSM_CLEANUP.excludeTreePolys,
            hideAnchorSigns: outdoorLayout.LANDMARKS.OSM_CLEANUP.hideAnchorSigns,
            skipAutoEntranceIds: outdoorLayout.LANDMARKS.OSM_CLEANUP.skipAutoEntranceIds,
            skipWaterIds: [outdoorLayout.LANDMARKS.MIRROR_POOL.osmId],
            overrideWaterPolys: {
              [outdoorLayout.LANDMARKS.MIRROR_POOL.osmId]: outdoorLayout.LANDMARKS.MIRROR_POOL.expandedPoly
            },
            disableOsmInteriors: true,
            disableAutoBridges: true
          }
    )
    bootMark('campus', performance.now() - tCampus)
    campusSource = 'osm'
  } else {
    const tCampus = performance.now()
    world = buildCampus(campusFallback, scene)
    bootMark('campus', performance.now() - tCampus)
    campusSource = 'blocks'
  }

  // 7 间主题教室的标志物：数据驱动，位置来自 data/landmarks.json
  const landmarkObjects = landmarkData ? createLandmarks(scene, landmarkData) : []

  if (!legacyOutdoor) {
    const outdoorCore = buildOutdoorCore(scene, world, { heightAt, demoSafe })
    if (outdoorCore.entranceAnchor) classEntrance = outdoorCore.entranceAnchor
    if (typeof outdoorCore.update === 'function') outdoorCoreUpdate = outdoorCore.update
    // 更新图书馆传送锚点到东北 45° 真入口前广场（不再落在旧东南凹院）
    const lib = outdoorLayout.LANDMARKS.LIBRARY_GATE
    const libPrev = world.anchors.get('a_library')
    if (libPrev) {
      libPrev.pos.set(lib.stepsFoot.x + lib.dir.x * 2.6, 0, lib.stepsFoot.z + lib.dir.z * 2.6)
      libPrev.yaw = outdoorLayout.playerYawDegForDir(-lib.dir.x, -lib.dir.z)
    }
  } else {
    // 图书馆东立面近景大门（旧版回滚路径）
    const libGate = buildLibraryGate(scene, {
      x: -305.5,
      z: -187,
      rotationY: Math.PI / 2,
      heightAt
    })
    world.stepPads = world.stepPads || []
    for (const s of libGate.stepPads) {
      world.stepPads.push({
        x: -305.5 + s.localZ,
        z: -187,
        hx: s.half,
        hz: 11.6,
        cos: 1,
        sin: 0,
        top: s.top
      })
    }
    world.zones.outdoor.extraColliders = world.zones.outdoor.extraColliders || []
    world.zones.outdoor.extraColliders.push({
      min: new THREE.Vector3(-306.0, 0, -198.2),
      max: new THREE.Vector3(-304.9, 12, -175.8)
    })

    // 百万大道（旧版回滚路径）
    const avenue = buildAvenue(scene, { x: -268, z0: -240, z1: -150, width: 20, heightAt })
    world.stepPads = world.stepPads || []
    for (const p of avenue.pads) {
      world.stepPads.push({ ...p, cos: 1, sin: 0 })
    }

    // 国旗走廊（旧版回滚路径）
    if (params.get('noCorridor') !== '1') {
      const corridor = buildFlagCorridor(scene, { x0: -340, x1: -250, z: -115, width: 5.6, height: 4.3, heightAt })
      world.stepPads = world.stepPads || []
      world.stepPads.push({
        x: -295,
        z: -115,
        hx: 45,
        hz: 3.4,
        cos: 1,
        sin: 0,
        top: corridor.baseY + 0.12
      })
    }

    // 教学楼 C / D 外墙的木牌（旧版回滚路径）
    createWallPlaque(scene, {
      x: -255.55,
      y: heightAt(-255.55, -124) + 1.9,
      z: -124,
      rotY: -Math.PI / 2
    })
    createWallPlaque(scene, {
      x: -272.1,
      y: heightAt(-272.1, -124.6) + 1.9,
      z: -124.6,
      rotY: -2.34
    })
  }

  // ?shadowMode=a：关掉 OSM 建筑投影，只保留角色/近景动态影（A/B 测试用）
  if (shadowMode === 'a') {
    scene.traverse((o) => {
      if (!o.isMesh || typeof o.name !== 'string' || !o.name.startsWith('osm_')) return
      if (o.name === 'osm_pavement' || o.name === 'osm_green' || o.name === 'osm_ground') return
      o.castShadow = false
    })
  }

  // 教学楼 B 走廊基准坐标：
  // - outdoor-core v2 默认把走廊与室外建筑外观解耦，置于独立室内区 (4900, 0, 5000)，与 8 间教室同属室内空间，零外部穿模
  // - ?legacyOutdoor=1 时沿用旧南侧贴楼坐标
  const teachPlaza = world.anchors.get('a_teach')
  const classsite = params.get('classsite')
  const siteOffset = (classsite || '').split(',').map(Number)
  const hasSiteOffset = !!classsite && siteOffset.length === 2 && siteOffset.every(Number.isFinite)
  const teachB = (campusData?.buildings || []).find((b) => b.name === '教学楼B' || b.nameEn === 'Teaching B')
  const bSouthZ = teachB ? Math.max(...teachB.polygon.map((p) => p[1])) : null
  const corrIso = outdoorLayout.LANDMARKS.TEACHING_B.corridorOrigin
  const siteX = legacyOutdoor
    ? (teachPlaza?.pos.x ?? 0) + (hasSiteOffset ? siteOffset[0] : 0)
    : corrIso.x
  const siteZ = legacyOutdoor
    ? hasSiteOffset
      ? (teachPlaza?.pos.z ?? 0) + siteOffset[1]
      : bSouthZ != null
        ? bSouthZ + 10.4 / 2 + 0.2
        : (teachPlaza?.pos.z ?? 0) + 20
    : corrIso.z
  let siteY = corrIso.y
  if (legacyOutdoor) {
    let terrainMax = -Infinity
    for (const dx of [-6, -3, 0, 3, 6]) {
      for (const dz of [-6, -3, 0, 3, 6]) {
        terrainMax = Math.max(terrainMax, heightAt(siteX + dx, siteZ + dz))
      }
    }
    siteY = terrainMax + 0.15
  }
  const baseRoom = (worldData.rooms || []).find((r) => r.id === 'classroom')
  const FARB = 5000
  const roomThemeByZone = new Map()
  world.indoorFollow = new Set()
  world.firstPersonZones = new Set()

  // 教学楼B：外面只看得到主入口，进入后是一条横贯整栋楼的长走廊，
  // 8 间教室的门都开在走廊北墙上。
  const BLD_W = 40
  const BLD_D = 10.4
  const BLD_FH = 4.8
  const CORR_W = 36
  const CORR_D = 4.2
  const CORR_H = 3.2
  const CORR_Z = legacyOutdoor ? siteZ + BLD_D / 2 - 2.4 : corrIso.z
  const CORR_N = CORR_Z - CORR_D / 2
  const CORR_S = CORR_Z + CORR_D / 2
  const CLASS_DOOR_X = (i) => -CORR_W / 2 + 3.2 + i * ((CORR_W - 6.4) / 7)

  const desk = (x, z) => ({ type: 'desk', pos: [x, 0, z] })
  const roomThemes = [
    {
      id: 'classroom',
      code: '01',
      open: true,
      nameEn: 'Homeroom 01',
      nameZh: '01 班教室',
      doorPlate: 'ROOM 01 · HOMEROOM',
      accent: 0x3f6a52,
      light: 0xffe7c8,
      anchorX: -1.5,
      props: baseRoom?.props || [],
      decor: 'homeroom'
    },
    {
      id: 'classroom_2',
      code: '02',
      open: false,
      nameEn: 'Exam Hall',
      nameZh: '02 考场（考试中）',
      lockedMsg: '02 考场：期末闭卷考试进行中，请勿推门打扰！',
      doorPlate: 'ROOM 02 · EXAM HALL',
      accent: 0x58709e,
      light: 0xdfeafc,
      anchorX: -2.15,
      props: [],
      decor: 'exam'
    },
    {
      id: 'classroom_3',
      code: '03',
      open: true,
      nameEn: 'Student Club',
      nameZh: '03 社团活动室',
      doorPlate: 'ROOM 03 · STUDENT CLUB',
      accent: 0x9a6044,
      light: 0xffdfb8,
      anchorX: -1.3,
      props: [desk(-2.6, -1.2), desk(2.6, -1.2), desk(-2.6, 1.6), desk(2.6, 1.6), desk(0, 2.8)],
      decor: 'club'
    },
    {
      id: 'classroom_4',
      code: '04',
      open: false,
      nameEn: 'Science Lab',
      nameZh: '04 实验室（运行中）',
      lockedMsg: '04 实验室：AI 算力集群跑模型中，非实验人员请勿入内。',
      doorPlate: 'ROOM 04 · SCIENCE LAB',
      accent: 0x3f8494,
      light: 0xc8f2ff,
      anchorX: -1.25,
      props: [],
      decor: 'lab'
    },
    {
      id: 'classroom_5',
      code: '05',
      open: false,
      nameEn: 'Quiet Study',
      nameZh: '05 自习室（自习中）',
      lockedMsg: '05 自习室：全员静音卷期末中，嘘——请勿打扰！',
      doorPlate: 'ROOM 05 · QUIET STUDY',
      accent: 0x7a6a4c,
      light: 0xfff0d2,
      anchorX: -2,
      props: [],
      decor: 'study'
    },
    {
      id: 'classroom_6',
      code: '06',
      open: false,
      nameEn: 'Music Room',
      nameZh: '06 音乐室（排练中）',
      lockedMsg: '06 音乐室：乐队社正在排练草坪路演曲目，暂不开放。',
      doorPlate: 'ROOM 06 · MUSIC ROOM',
      accent: 0x8a4a86,
      light: 0xffd2f2,
      anchorX: -1.5,
      props: [],
      decor: 'music'
    },
    {
      id: 'classroom_7',
      code: '07',
      open: false,
      nameEn: 'Art Studio',
      nameZh: '07 美术室（布展中）',
      lockedMsg: '07 美术室：设计展作品布展中，敬请期待。',
      doorPlate: 'ROOM 07 · ART STUDIO',
      accent: 0xa07f45,
      light: 0xfff2c8,
      anchorX: -1.6,
      props: [],
      decor: 'art'
    },
    {
      id: 'classroom_8',
      code: '08',
      open: false,
      nameEn: 'Meeting Room',
      nameZh: '08 会议室（会议中）',
      lockedMsg: '08 会议室：学术委员会闭门会议中，请勿推门。',
      doorPlate: 'ROOM 08 · MEETING ROOM',
      accent: 0x4a6a8a,
      light: 0xd5e6ff,
      anchorX: -1.5,
      props: [],
      decor: 'meeting'
    }
  ]

  // 按区管理室内点光源：在室外时自动关闭全部室内/走廊 PointLight，显著降低核显片元着色开销
  const indoorZoneLights = new Map()
  const trackZoneLight = (zoneId, light) => {
    if (!indoorZoneLights.has(zoneId)) indoorZoneLights.set(zoneId, [])
    indoorZoneLights.get(zoneId).push(light)
  }

  if (baseRoom) {
    // 只实体构建已开放的精品教室（01 班 + 03 社团室），砍掉其余 6 间粗糙空室及其点光源
    const roomDefs = roomThemes
      .map((theme, i) => ({ theme, i }))
      .filter(({ theme }) => theme.open)
      .map(({ theme, i }) => {
        const ox = FARB + i * 18
        const oz = FARB
        const anchorId = i === 0 ? 'a_classroom' : `a_classroom_${i + 1}`
        const ax = ox + (theme.anchorX ?? -1.5)
        const az = oz
        roomThemeByZone.set(theme.id, theme)
        return {
          theme,
          corridorIdx: i,
          anchorId,
          origin: [ox, 0, oz],
          room: {
            ...baseRoom,
            id: theme.id,
            label: theme.nameZh,
            origin: [ox, 0, oz],
            exit: `a_out_corridor_${i + 1}`,
            props: theme.props,
            anchors: [{ id: anchorId, pos: [ax, 0, az], yaw: 0 }]
          }
        }
      })
    classroomData = { rooms: roomDefs.map((r) => r.room) }
    const classWorld = buildWorld(classroomData, scene, { outdoor: false })
    if (!legacyOutdoor) {
      dressTeachingBInterior(scene, {
        roomDefs,
        corridorOrigin: { x: siteX, y: siteY, z: CORR_Z },
        corridorDim: { w: CORR_W, d: CORR_D, h: CORR_H },
        layout: outdoorLayout
      })
    }
    for (const def of roomDefs) {
      const zone = classWorld.zones[def.theme.id]
      if (!zone) continue
      world.zones[def.theme.id] = zone
      world.zones[def.theme.id].floorY = 0
      // 给右后贴墙木书柜补齐碰撞体，防止角色穿进书柜模型
      const [rox, roy, roz] = def.origin
      if (Array.isArray(zone.colliders)) {
        zone.colliders.push({
          min: new THREE.Vector3(rox + 4.48, roy, roz + 1.12),
          max: new THREE.Vector3(rox + 5.0, roy + 1.28, roz + 2.78)
        })
      }
      // 教室统一第三人称：能看到龙、能看见自己的位置，镜头夹在房间内
      world.indoorFollow.add(def.theme.id)
      for (const [id, a] of classWorld.anchors) {
        if (a.zone === def.theme.id) {
          a.label = def.theme.nameEn
          world.anchors.set(id, a)
        }
      }
    }
    // 教室出口回到走廊对应门口，而不是直接回室外；文案显示「返回走廊」而非原始 id
    for (const it of classWorld.interactables) {
      if (it.anchorId && it.anchorId.startsWith('a_out_corridor_')) it.label = '返回走廊'
      world.interactables.push(it)
    }
    for (let i = 0; i < roomThemes.length; i++) {
      const exitId = `a_out_corridor_${i + 1}`
      world.anchors.set(exitId, {
        id: exitId,
        label: '教学楼B 走廊',
        zone: 'corridor',
        pos: new THREE.Vector3(siteX + CLASS_DOOR_X(i), siteY, CORR_N + 1.15),
        yaw: -90
      })
    }

    // 每个房间的光、墙面主题色和简单陈设
    const addBox = (x, y, z, w, h, d, color) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      )
      m.position.set(x, y + h / 2, z)
      m.castShadow = true
      m.receiveShadow = true
      scene.add(m)
      return m
    }
    const addPanel = (x, y, z, w, h, color, ry = 0) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide })
      )
      m.position.set(x, y, z)
      m.rotation.y = ry
      scene.add(m)
    }

    for (const def of roomDefs) {
      const [ox, oy, oz] = def.origin
      const theme = def.theme
      const lamp = new THREE.PointLight(theme.light, 24, 24, 2)
      lamp.position.set(ox, oy + 3.5, oz)
      lamp.visible = false
      scene.add(lamp)
      trackZoneLight(theme.id, lamp)
      // 后墙两侧的海报色块，避免整面墙变成黑板背景
      for (const sx of [-1, 1]) {
        addPanel(ox + sx * 3.5, oy + 2.1, oz - 3.93, 1.5, 1.05, theme.accent)
      }
      // 地面色块（03 社团室改为暖紫休闲地毯，移除旧版两个无碰撞穿模棕色方块）
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(theme.decor === 'club' ? 4.8 : 4.2, theme.decor === 'club' ? 3.4 : 3.0),
        new THREE.MeshStandardMaterial({
          color: theme.decor === 'club' ? 0x6b3f86 : theme.accent,
          roughness: 0.95,
          transparent: true,
          opacity: theme.decor === 'club' ? 0.34 : 0.28
        })
      )
      rug.rotation.x = -Math.PI / 2
      rug.position.set(theme.decor === 'club' ? ox : ox + 1.4, oy + 0.022, theme.decor === 'club' ? oz + 2.1 : oz + 1.2)
      scene.add(rug)
    }

    // 03 社团活动室专属两处趣味交互：期末运势抽签筒 + 复古黑胶点歌台
    const clubDef = roomDefs.find((d) => d.theme.id === 'classroom_3')
    if (clubDef) {
      const [cox, coy, coz] = clubDef.origin
      const fortunes = [
        '【上上签 · 满绩降临】AIE1101 Final Demo 零卡顿满分，教授当场点赞！',
        '【上吉签 · 欧皇附体】今夜 DDL 前两小时写完，编译一次通过无报错！',
        '【中吉签 · 奶茶续命】学生活动中心外卖柜秒抢到冰博克，早八精神百倍！',
        '【上签 · 幸运闪避】百万大道玩手机走完十步，保卫处巡逻车刚好转弯！',
        '【大吉签 · 队友好运】下学期小组作业全员大腿，周报永远不用你熬夜！',
        '【上上签 · 水池锦鲤】镜面水池紫金皮划艇加持，期末每一门轻松 95+！'
      ]
      let fortuneIdx = 0
      world.interactables.push({
        zone: 'classroom_3',
        pos: new THREE.Vector3(cox - 0.18, coy, coz + 2.25),
        radius: 1.6,
        label: '抽一支期末运势签',
        onInteract: ({ ui: u, audio: a, todo: t }) => {
          const line = fortunes[fortuneIdx % fortunes.length]
          fortuneIdx++
          a?.confirm?.()
          u?.subtitle?.({ en: line, zh: line, zhOnly: true }, 3.4)
          t?.complete?.('club')
        }
      })

      const jukeboxOrder = ['blonded', 'jazzhop', 'vice', 'off']
      const jukeboxLabels = {
        blonded: '社团点歌台：正在播放 Frank Ocean - Pink + White（97.8 FM）',
        jazzhop: '社团点歌台：正在播放 Nujabes - Luv(sic.) Part 3（88.2 FM）',
        vice: '社团点歌台：正在播放 M83 - Midnight City（104.5 FM）',
        off: '社团点歌台：已静音（可随时按 E 切歌或按 M 呼出电台轮盘）'
      }
      world.interactables.push({
        zone: 'classroom_3',
        pos: new THREE.Vector3(cox + 2.4, coy, coz + 1.65),
        radius: 1.75,
        label: '社团点歌台：切歌 / 静音',
        onInteract: ({ ui: u, audio: a, radio: r }) => {
          const curId = r?.getCurrent?.()?.id || 'off'
          const curIdx = jukeboxOrder.indexOf(curId)
          const nextId = jukeboxOrder[(curIdx + 1) % jukeboxOrder.length]
          r?.selectStation?.(nextId)
          a?.select?.()
          const msg = jukeboxLabels[nextId] || jukeboxLabels.off
          u?.subtitle?.({ en: msg, zh: msg, zhOnly: true }, 2.6)
        }
      })
    }

    // 主教室里有老师：站立低模，只负责出声和站在讲台后；不做移动/交互
    const homeroom = roomDefs[0]
    const [hx, hy, hz] = homeroom.origin
    const teacher = new THREE.Group()
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.9 })
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x2c3b35, roughness: 0.9 })
    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x202a27, roughness: 0.95 })
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.85 })
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x7b3f37, roughness: 0.8 })
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x3c332c, roughness: 1 })
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.7 })
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x31302c, roughness: 0.6, metalness: 0.3 })

    const part = (geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      teacher.add(mesh)
      return mesh
    }
    // 双腿和皮鞋
    for (const sx of [-1, 1]) {
      part(new THREE.BoxGeometry(0.16, 0.78, 0.18), trouserMat, sx * 0.12, 0.47, 0)
      part(new THREE.BoxGeometry(0.19, 0.08, 0.3), shoeMat, sx * 0.12, 0.04, 0.06)
    }
    // 躯干、白衬衫、领带、西装翻领
    part(new THREE.BoxGeometry(0.52, 0.62, 0.28), suitMat, 0, 1.06, 0)
    part(new THREE.BoxGeometry(0.2, 0.52, 0.02), shirtMat, 0, 1.12, 0.145)
    part(new THREE.BoxGeometry(0.07, 0.34, 0.025), tieMat, 0, 1.1, 0.16)
    for (const sx of [-1, 1]) {
      part(new THREE.BoxGeometry(0.16, 0.5, 0.035), suitMat, sx * 0.14, 1.1, 0.15)
      // 手臂自然下垂，袖口露出一点皮肤
      part(new THREE.BoxGeometry(0.13, 0.56, 0.16), suitMat, sx * 0.35, 1.02, 0)
      part(new THREE.SphereGeometry(0.075, 10, 8), skinMat, sx * 0.35, 0.71, 0.01)
    }
    // 脖子、头、头发、眼镜
    part(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), skinMat, 0, 1.42, 0)
    const head = part(new THREE.SphereGeometry(0.165, 16, 12), skinMat, 0, 1.58, 0)
    head.scale.set(0.92, 1.05, 0.92)
    const hair = part(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.61, -0.015)
    hair.scale.set(0.96, 0.92, 0.96)
    part(new THREE.BoxGeometry(0.07, 0.045, 0.03), hairMat, 0, 1.56, 0.155)
    for (const sx of [-1, 1]) {
      part(new THREE.BoxGeometry(0.075, 0.018, 0.02), frameMat, sx * 0.072, 1.59, 0.148)
      part(new THREE.BoxGeometry(0.05, 0.028, 0.012), frameMat, sx * 0.13, 1.59, 0.14)
    }
    teacher.position.set(hx, hy, hz - 2.8)
    scene.add(teacher)
    world.teacher = teacher

    // 给 Partner 预留的 teacher.glb 无报错热替换口（修改 public/models/partner-models.json 即可秒换）
    fetch('/models/partner-models.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((manifest) => {
        if (!manifest?.teacher) return
        new GLTFLoader().load(manifest.teacher, (gltf) => {
          const model = gltf.scene
          const box = new THREE.Box3().setFromObject(model)
          const size = box.getSize(new THREE.Vector3())
          const scale = size.y > 0.01 ? 1.78 / size.y : 1
          model.scale.setScalar(scale)
          const box2 = new THREE.Box3().setFromObject(model)
          model.position.set(0, -box2.min.y, 0)
          model.traverse((o) => {
            if (!o.isMesh) return
            o.castShadow = true
            o.receiveShadow = true
            const mat = o.material
            if (mat?.map) mat.map.colorSpace = THREE.SRGBColorSpace
          })
          teacher.clear()
          teacher.add(model)
        })
      })
      .catch(() => {})
  }

  /* ---------- 教学楼B：一个主入口 + 一条长走廊 + 8 间教室门 ---------- */
  if (baseRoom && roomThemes.length) {
    const stone = new THREE.MeshStandardMaterial({ color: 0xe7e1d4, roughness: 0.92 })
    const trim = new THREE.MeshStandardMaterial({ color: 0x3e4650, roughness: 0.65 })
    const glass = new THREE.MeshStandardMaterial({
      color: 0x54697a,
      roughness: 0.18,
      metalness: 0.4,
      transparent: true,
      opacity: 0.72
    })
    const paving = new THREE.MeshStandardMaterial({ color: 0xb8b0a2, roughness: 0.96 })
    const tile = new THREE.MeshStandardMaterial({ color: 0xd7d1c4, roughness: 0.9 })
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0ece3, roughness: 0.92 })

    const zFront = siteZ + BLD_D / 2
    const zBack = siteZ - BLD_D / 2

    if (legacyOutdoor) {
    // 统一的窗框：近看不能只剩一块发灰的玻璃面。
    const addWindowFrame = (cx, cy, cz, rotY, w, h) => {
      const t = 0.075
      const f = new THREE.Group()
      const bar = (bw, bh, bx, by) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.075), trim)
        m.position.set(bx, by, 0)
        m.castShadow = true
        f.add(m)
      }
      bar(w + t * 2, t, 0, h / 2)
      bar(w + t * 2, t, 0, -h / 2)
      bar(t, h, -w / 2 - t / 2, 0)
      bar(t, h, w / 2 + t / 2, 0)
      bar(0.045, h, 0, 0)
      f.position.set(cx, cy, cz)
      f.rotation.y = rotY
      scene.add(f)
    }

    // 侧墙：从正面看是入口翼，从背面看必须是一栋完整的楼，
    // 不能只立一张正立面让 OSM 教学楼 B 从后面漏出来。
    for (const sx of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, BLD_FH, BLD_D), stone)
      sideWall.position.set(siteX + sx * (BLD_W / 2 - 0.15), siteY + BLD_FH / 2, siteZ)
      sideWall.castShadow = true
      sideWall.receiveShadow = true
      scene.add(sideWall)
      for (let k = 0; k < 3; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.35), glass)
        win.position.set(siteX + sx * (BLD_W / 2 + 0.012), siteY + 2.7, siteZ - 2.7 + k * 2.7)
        win.rotation.y = sx * Math.PI / 2
        scene.add(win)
        addWindowFrame(
          siteX + sx * (BLD_W / 2 + 0.055),
          siteY + 2.7,
          siteZ - 2.7 + k * 2.7,
          sx * Math.PI / 2,
          1.9,
          1.35
        )
      }
    }

    // 背墙：中间留出 6.4m 宽的连廊洞口，接到真实教学楼 B
    const linkW = 6.4
    const backSideW = (BLD_W - linkW) / 2
    for (const sx of [-1, 1]) {
      const backSide = new THREE.Mesh(new THREE.BoxGeometry(backSideW, BLD_FH, 0.3), stone)
      backSide.position.set(siteX + sx * (linkW / 2 + backSideW / 2), siteY + BLD_FH / 2, zBack)
      backSide.castShadow = true
      backSide.receiveShadow = true
      scene.add(backSide)
    }
    const backHeader = new THREE.Mesh(new THREE.BoxGeometry(linkW, BLD_FH - 3.1, 0.3), stone)
    backHeader.position.set(siteX, siteY + 3.1 + (BLD_FH - 3.1) / 2, zBack)
    backHeader.castShadow = true
    scene.add(backHeader)
    const backDoor = new THREE.Mesh(new THREE.PlaneGeometry(linkW - 0.5, 2.95), glass)
    backDoor.position.set(siteX, siteY + 1.5, zBack - 0.16)
    scene.add(backDoor)

    // 屋顶 / 女儿墙
    const roof = new THREE.Mesh(new THREE.BoxGeometry(BLD_W + 0.4, 0.4, BLD_D + 0.4), trim)
    roof.position.set(siteX, siteY + BLD_FH + 0.2, siteZ)
    roof.castShadow = true
    roof.receiveShadow = true
    scene.add(roof)
    for (const side of [-1, 1]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(BLD_W + 0.4, 0.5, 0.26), stone)
      parapet.position.set(siteX, siteY + BLD_FH + 0.65, siteZ + side * (BLD_D / 2 + 0.2))
      scene.add(parapet)
    }

    // 正面外墙：中间一个主入口，两侧是窗
    const entryW = 4.0
    const sideW = (BLD_W - entryW) / 2
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(sideW, BLD_FH, 0.32), stone)
      side.position.set(siteX + sx * (entryW / 2 + sideW / 2), siteY + BLD_FH / 2, zFront - 0.1)
      side.castShadow = true
      side.receiveShadow = true
      scene.add(side)
      // 外墙窗带
      for (let k = 0; k < 3; k++) {
        const wx = siteX + sx * (entryW / 2 + sideW * (0.2 + k * 0.3))
        const win = new THREE.Mesh(new THREE.PlaneGeometry(sideW * 0.22, 1.5), glass)
        win.position.set(wx, siteY + 2.7, zFront + 0.08)
        scene.add(win)
        addWindowFrame(wx, siteY + 2.7, zFront + 0.115, 0, sideW * 0.22, 1.5)
      }
      // 楼层线：一层窗下和檐口各一道，避免整面墙是一块白板
      for (const gy of [1.18, 4.18]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(sideW + 0.08, 0.12, 0.14), trim)
        band.position.set(siteX + sx * (entryW / 2 + sideW / 2), siteY + gy, zFront + 0.02)
        band.castShadow = true
        scene.add(band)
      }
    }
    // 侧立面的楼层线也补上，侧看不会只有一块平墙
    for (const sx of [-1, 1]) {
      for (const gy of [1.18, 4.18]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, BLD_D + 0.08), trim)
        band.position.set(siteX + sx * (BLD_W / 2 + 0.02), siteY + gy, siteZ)
        band.castShadow = true
        scene.add(band)
      }
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(entryW, BLD_FH - 3.0, 0.32), stone)
    header.position.set(siteX, siteY + 3.0 + (BLD_FH - 3.0) / 2, zFront - 0.1)
    header.castShadow = true
    scene.add(header)

    // 主入口门框 + 玻璃门
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.34), trim)
      post.position.set(siteX + sx * 1.82, siteY + 1.5, zFront + 0.12)
      scene.add(post)
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.2, 0.34), trim)
    lintel.position.set(siteX, siteY + 3.0, zFront + 0.12)
    scene.add(lintel)
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.76, 0.06), glass)
    doorLeaf.position.set(siteX, siteY + 1.4, zFront + 0.16)
    scene.add(doorLeaf)

    // 门头：金属英文 "Teaching B"（独立字，贴合照片）
    const bigSign = metalSign('Teaching B', { size: 0.78, depth: 0.14 })
    bigSign.position.set(siteX, siteY + 3.55, zFront + 0.28)
    scene.add(bigSign)

    // 门旁经典木牌
    createWallPlaque(scene, { x: siteX + 2.95, y: siteY + 1.9, z: zFront + 0.06 })

    // 西侧新增入口：面向百万大道，门头/木牌挂在西山墙
    const westSign = metalSign('Teaching B', { size: 0.78, depth: 0.14 })
    westSign.position.set(-210.2, siteY + 3.55, -158)
    westSign.rotation.y = -Math.PI / 2
    scene.add(westSign)
    // 西侧门洞：玻璃门 + 简单门框
    const westDoor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 3.6), glass)
    westDoor.position.set(-210.15, siteY + 1.4, -158)
    scene.add(westDoor)
    for (const dz of [-1.9, 1.9]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.0, 0.18), trim)
      jamb.position.set(-210.12, siteY + 1.5, -158 + dz)
      scene.add(jamb)
    }
    const westLintel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 4.0), trim)
    westLintel.position.set(-210.12, siteY + 3.0, -158)
    scene.add(westLintel)
    createWallPlaque(scene, {
      x: -210.15,
      y: siteY + 1.9,
      z: -155.4,
      rotY: -Math.PI / 2
    })
    world.interactables.push({
      zone: 'outdoor',
      pos: new THREE.Vector3(-214, 0, -158),
      radius: 3.0,
      anchorId: 'a_corridor',
      label: '进入教学楼B'
    })

    // 雨棚 + 门前铺装
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 1.8), trim)
    canopy.position.set(siteX, siteY + 4.55, zFront + 1.0)
    canopy.castShadow = true
    scene.add(canopy)
    // 雨棚前沿压条 + 两根斜撑 + 棚下灯带，近看有结构而不是一块黑板
    const canopyFascia = new THREE.Mesh(new THREE.BoxGeometry(8.35, 0.28, 0.14), stone)
    canopyFascia.position.set(siteX, siteY + 4.55, zFront + 1.9)
    canopyFascia.castShadow = true
    scene.add(canopyFascia)
    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.05), trim)
      brace.position.set(siteX + sx * 3.55, siteY + 4.25, zFront + 0.95)
      brace.rotation.x = -0.42
      brace.castShadow = true
      scene.add(brace)
      const downlight = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.035, 0.22),
        new THREE.MeshBasicMaterial({ color: 0xffe6b8 })
      )
      downlight.position.set(siteX + sx * 2.15, siteY + 4.45, zFront + 0.65)
      scene.add(downlight)
    }
    const path = new THREE.Mesh(new THREE.PlaneGeometry(12.0, 7.0), paving)
    path.rotation.x = -Math.PI / 2
    const pathY = heightAt(siteX, zFront + 3.5) + 0.055
    path.position.set(siteX, pathY, zFront + 3.5)
    path.receiveShadow = true
    scene.add(path)
    // 门前铺装也参与踩地高度：不再出现人从水泥板上面穿过去、落回草地
    world.stepPads = world.stepPads || []
    world.stepPads.push({ x: siteX, z: zFront + 3.5, hx: 6.0, hz: 3.5, cos: 1, sin: 0, top: pathY })

    /* ---------- 入口前场：铺装 + 路缘 + 花箱 ---------- */
    const apronTex = pavingTexture()
    apronTex.repeat.set(3.5, 2)
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.18, 7),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.9 })
    )
    // 保留有厚度的台面，但顶面必须落在出生点步行铺装高度，不能架空在草地上。
    apron.position.set(siteX, pathY - 0.087, zFront + 3.6)
    apron.receiveShadow = true
    apron.castShadow = true
    scene.add(apron)

    // 石质路缘框：把台面和草地的交界收成一条可读的边
    const curbY = pathY + 0.06
    for (const [w, d, x, z] of [
      [14.4, 0.22, 0, zFront + 7.05],
      [14.4, 0.22, 0, zFront + 0.15],
      [0.22, 7.2, -7.1, zFront + 3.6],
      [0.22, 7.2, 7.1, zFront + 3.6]
    ]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), stone)
      curb.position.set(siteX + x, curbY, z)
      curb.castShadow = true
      curb.receiveShadow = true
      scene.add(curb)
    }

    for (const sx of [-1, 1]) {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), stone)
      planter.position.set(siteX + sx * 5.2, pathY + 0.25, zFront + 2.2)
      planter.castShadow = true
      planter.receiveShadow = true
      scene.add(planter)
      const bush = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: 0x4f7a4a, roughness: 0.9 })
      )
      bush.position.set(siteX + sx * 5.2, pathY + 0.72, zFront + 2.2)
      bush.castShadow = true
      scene.add(bush)
    }

    // 出生点 -> 主入口的步行铺装：直接铺在现有前场路线上，不新建道路
    const walkY = pathY + 0.012
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6.4), tile)
    walkway.rotation.x = -Math.PI / 2
    walkway.position.set(siteX, walkY, zFront + 4.0)
    walkway.receiveShadow = true
    scene.add(walkway)
    world.stepPads.push({ x: siteX, z: zFront + 4.0, hx: 2.1, hz: 3.2, cos: 1, sin: 0, top: walkY })
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 6.4), stone)
      curb.position.set(siteX + sx * 2.17, walkY + 0.04, zFront + 4.0)
      curb.receiveShadow = true
      scene.add(curb)
    }

    // 两盏庭院路灯，灯头朝步道中心
    for (const [sx, lz] of [[-1, zFront + 4.8], [1, zFront + 2.8]]) {
      const lampX = siteX + sx * 2.65
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.55, 8), trim)
      pole.position.set(lampX, walkY + 1.275, lz)
      pole.castShadow = true
      scene.add(pole)
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.055, 0.055), trim)
      arm.position.set(lampX - sx * 0.48, walkY + 2.5, lz)
      scene.add(arm)
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.22), new THREE.MeshBasicMaterial({ color: 0xffe2ac }))
      head.position.set(lampX - sx * 0.92, walkY + 2.43, lz)
      scene.add(head)
      const glow = new THREE.PointLight(0xffd9a0, 5, 8, 2)
      glow.position.set(lampX - sx * 0.92, walkY + 2.32, lz)
      scene.add(glow)
    }

    // 一张长椅，放在步道东侧，面向步道
    const bench = new THREE.Group()
    const wood = new THREE.MeshStandardMaterial({ color: 0x775334, roughness: 0.82 })
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.9), wood)
    seat.position.y = 0.48
    seat.castShadow = true
    bench.add(seat)
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 1.9), wood)
    back.position.set(0.3, 0.79, 0)
    back.castShadow = true
    bench.add(back)
    for (const bx of [-0.2, 0.2]) {
      for (const bz of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), trim)
        leg.position.set(bx, 0.23, bz)
        leg.castShadow = true
        bench.add(leg)
      }
    }
    bench.position.set(siteX + 3.35, walkY, zFront + 3.4)
    scene.add(bench)

    /* ---------- 连接真实教学楼 B 的连廊 ---------- */
    // 实测：OSM 教学楼 B 北缘在 z=-148.4，入口翼背墙在 z=-130.1，
    // 两者平行、间距约 18.3m，没有穿插；这里用一段玻璃连廊把背墙和 B 栋接起来。
    const linkStart = zBack - 1.25
    const linkEnd = -148.85
    const linkLen = linkStart - linkEnd
    const linkCz = (linkStart + linkEnd) / 2
    const linkFloorY = Math.max(heightAt(siteX, linkStart), heightAt(siteX, linkEnd)) + 0.04
    const linkRoofY = linkFloorY + 3.05

    // 翼楼出口到连廊地面之间的三步台阶
    // 入口翼贴住 B 栋后 linkLen≈0，连廊整体跳过，避免负长度几何
    if (linkLen > 1.0) {
    const stepRise = (linkFloorY - siteY) / 3
    for (let i = 0; i < 3; i++) {
      const top = siteY + stepRise * (i + 1)
      const step = new THREE.Mesh(new THREE.BoxGeometry(linkW, top - (siteY - 0.16), 0.4), tile)
      step.position.set(siteX, (top + siteY - 0.16) / 2, zBack - 0.34 - i * 0.4)
      step.receiveShadow = true
      scene.add(step)
    }

    const linkFloor = new THREE.Mesh(new THREE.BoxGeometry(linkW, 0.14, linkLen), tile)
    linkFloor.position.set(siteX, linkFloorY - 0.07, linkCz)
    linkFloor.receiveShadow = true
    scene.add(linkFloor)

    // 玻璃侧墙 + 立柱 + 屋顶，屋顶与 B 栋雨棚同高，形成连续的室内外过渡
    for (const sx of [-1, 1]) {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.75, linkLen), glass)
      sideGlass.position.set(siteX + sx * (linkW / 2 - 0.03), linkFloorY + 1.38, linkCz)
      scene.add(sideGlass)
      for (const zz of [linkStart - 2.2, linkCz, linkEnd + 2.2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, linkRoofY - linkFloorY, 0.14), trim)
        post.position.set(siteX + sx * (linkW / 2 - 0.08), (linkRoofY + linkFloorY) / 2, zz)
        post.castShadow = true
        scene.add(post)
      }
    }
    const linkRoof = new THREE.Mesh(new THREE.BoxGeometry(linkW + 0.5, 0.14, linkLen + 0.3), glass)
    linkRoof.position.set(siteX, linkRoofY, linkCz)
    linkRoof.castShadow = true
    scene.add(linkRoof)
    for (const sx of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, linkLen + 0.3), trim)
      edge.position.set(siteX + sx * (linkW / 2 + 0.18), linkRoofY - 0.02, linkCz)
      scene.add(edge)
    }
    // 连廊尽头的门洞框，明确“从这里进入 B 栋”
    const portalZ = linkEnd + 0.1
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.22), trim)
      jamb.position.set(siteX + sx * 1.72, linkFloorY + 1.4, portalZ)
      scene.add(jamb)
    }
    const portalTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.18, 0.22), trim)
    portalTop.position.set(siteX, linkFloorY + 2.8, portalZ)
    scene.add(portalTop)
    const portalGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.65), glass)
    portalGlass.position.set(siteX, linkFloorY + 1.4, portalZ + 0.02)
    scene.add(portalGlass)
    }
    } // end if (legacyOutdoor) 南侧旧翼楼外壳

    /* ---------- 走廊内部 ---------- */
    // 地板 / 天花
    const floor = new THREE.Mesh(new THREE.BoxGeometry(CORR_W, 0.2, CORR_D), tile)
    floor.position.set(siteX, siteY - 0.1, CORR_Z)
    floor.receiveShadow = true
    scene.add(floor)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(CORR_W, 0.2, CORR_D), wallMat)
    ceiling.position.set(siteX, siteY + CORR_H + 0.1, CORR_Z)
    scene.add(ceiling)

    // 北墙：教室门开在这面墙上
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(CORR_W, CORR_H, 0.18), wallMat)
    northWall.position.set(siteX, siteY + CORR_H / 2, CORR_N - 0.09)
    northWall.receiveShadow = true
    scene.add(northWall)

    // 南墙：中间留主入口，并补一扇玻璃出口门 + 门框（独立走廊里出口视觉清晰）
    const southSeg = (CORR_W - 4.2) / 2
    for (const sx of [-1, 1]) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(southSeg, CORR_H, 0.18), wallMat)
      seg.position.set(siteX + sx * (2.1 + southSeg / 2), siteY + CORR_H / 2, CORR_S + 0.09)
      seg.receiveShadow = true
      scene.add(seg)
    }
    const southHead = new THREE.Mesh(new THREE.BoxGeometry(4.2, CORR_H - 2.9, 0.18), wallMat)
    southHead.position.set(siteX, siteY + 2.9 + (CORR_H - 2.9) / 2, CORR_S + 0.09)
    scene.add(southHead)
    if (!legacyOutdoor) {
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 0.22), trim)
        post.position.set(siteX + sx * 2.02, siteY + 1.45, CORR_S + 0.06)
        scene.add(post)
      }
      const exitLintel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.22), trim)
      exitLintel.position.set(siteX, siteY + 2.86, CORR_S + 0.06)
      scene.add(exitLintel)
      const exitGlass = new THREE.Mesh(new THREE.BoxGeometry(3.88, 2.74, 0.05), glass)
      exitGlass.position.set(siteX, siteY + 1.38, CORR_S + 0.08)
      scene.add(exitGlass)
      const exitSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 0.3),
        new THREE.MeshBasicMaterial({ map: makeSignTexture('EXIT', 'TO CAMPUS'), transparent: true })
      )
      exitSign.position.set(siteX, siteY + 2.98, CORR_S - 0.04)
      exitSign.rotation.y = Math.PI
      scene.add(exitSign)
    }

    // 两端墙
    for (const sx of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.2, CORR_H, CORR_D), wallMat)
      end.position.set(siteX + sx * (CORR_W / 2 + 0.1), siteY + CORR_H / 2, CORR_Z)
      scene.add(end)
    }

    // 走廊灯（仅在走廊内点亮，在室外时自动关闭以减轻核显开销）
    for (let i = -2; i <= 2; i++) {
      const lamp = new THREE.PointLight(0xffe7c8, 18, 17, 2)
      lamp.position.set(siteX + i * 7.2, siteY + 2.85, CORR_Z)
      lamp.visible = false
      scene.add(lamp)
      trackZoneLight('corridor', lamp)
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.35), new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffe3b0 }))
      fixture.position.set(siteX + i * 7.2, siteY + 3.16, CORR_Z)
      scene.add(fixture)
    }

    // 走廊北墙上的 8 间教室门
    for (let i = 0; i < roomThemes.length; i++) {
      const theme = roomThemes[i]
      const dx = CLASS_DOOR_X(i)
      const zFace = CORR_N + 0.03
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.18), trim)
        post.position.set(siteX + dx + sx * 1.02, siteY + 1.35, zFace + 0.02)
        scene.add(post)
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.16, 0.18), trim)
      lintel.position.set(siteX + dx, siteY + 2.72, zFace + 0.02)
      scene.add(lintel)
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.84, 2.5, 0.04), glass)
      leaf.position.set(siteX + dx, siteY + 1.25, zFace + 0.06)
      scene.add(leaf)
      // 门牌文案统一由 roomThemes.doorPlate 提供；缺失时退化为 ROOM 0N，保证任何一扇门都不空白
      const plate = theme.doorPlate || `ROOM ${theme.code}`
      const [plateMain, plateSub = ''] = plate.split(' · ')
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.35, 0.36),
        new THREE.MeshBasicMaterial({
          map: makeSignTexture(plateMain, plateSub),
          transparent: true
        })
      )
      sign.position.set(siteX + dx, siteY + 2.95, zFace + 0.1)
      scene.add(sign)
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.035, 0.035),
        new THREE.MeshBasicMaterial({ color: 0xffc46b })
      )
      bar.position.set(siteX + dx, siteY + 2.74, zFace + 0.1)
      scene.add(bar)

      if (theme.open) {
        world.interactables.push({
          zone: 'corridor',
          pos: new THREE.Vector3(siteX + dx, siteY, CORR_N + 1.05),
          radius: 2.4,
          anchorId: i === 0 ? 'a_classroom' : `a_classroom_${i + 1}`,
          label: theme.nameZh
        })
      } else {
        world.interactables.push({
          zone: 'corridor',
          pos: new THREE.Vector3(siteX + dx, siteY, CORR_N + 1.05),
          radius: 2.4,
          label: theme.nameZh,
          onInteract: ({ ui: u, audio: a }) => {
            a?.select?.()
            u?.subtitle?.({ en: theme.lockedMsg, zh: theme.lockedMsg, zhOnly: true }, 2.6)
          }
        })
      }
    }

    // 走廊出口交互点（室外西门入口已由 teaching-b-portal.js 注册）
    if (legacyOutdoor) {
      world.interactables.push({
        zone: 'outdoor',
        pos: new THREE.Vector3(siteX, 0, zFront + 1.1),
        radius: 3.2,
        anchorId: 'a_corridor',
        label: '进入教学楼B'
      })
    }
    world.interactables.push({
      zone: 'corridor',
      pos: new THREE.Vector3(siteX, siteY, CORR_S - 1.0),
      radius: 2.6,
      anchorId: 'a_out_corridor',
      label: '走出教学楼B'
    })

    // 走廊 zone：玩家被关在走廊里，不能从门洞穿墙
    world.zones.corridor = {
      id: 'corridor',
      label: 'Corridor',
      floorY: siteY,
      origin: new THREE.Vector3(siteX, siteY, CORR_Z),
      size: { w: CORR_W, d: CORR_D, h: CORR_H },
      colliders: [],
      containPoly: [
        [siteX - CORR_W / 2 + 0.45, CORR_N + 0.45],
        [siteX + CORR_W / 2 - 0.45, CORR_N + 0.45],
        [siteX + CORR_W / 2 - 0.45, CORR_S - 0.45],
        [siteX - CORR_W / 2 + 0.45, CORR_S - 0.45]
      ]
    }
    // 走廊也第三人称；龙不能被隐藏，否则进门像浮空摄像机
    world.indoorFollow.add('corridor')

    // 走廊入口锚点（从室外进来，落在西端正对 01 班方向）
    world.anchors.set('a_corridor', {
      id: 'a_corridor',
      label: '教学楼B 走廊',
      zone: 'corridor',
      pos: new THREE.Vector3(siteX - CORR_W / 2 + 5.0, siteY, CORR_Z),
      yaw: -90
    })

    if (legacyOutdoor) {
      // 旧版出生点与南侧翼楼墙体碰撞
      classEntrance = {
        id: 'a_teach_entrance',
        label: '教学楼B 门口',
        zone: 'outdoor',
        pos: new THREE.Vector3(-218, 0, -158),
        yaw: 90
      }
      world.anchors.set(classEntrance.id, classEntrance)
      world.anchors.set('a_out_corridor', {
        id: 'a_out_corridor',
        label: '教学楼B 门口',
        zone: 'outdoor',
        pos: classEntrance.pos.clone(),
        yaw: 0
      })

      world.zones.outdoor.extraColliders = world.zones.outdoor.extraColliders || []
      const pushWall = (cx, cz, w, d, h = BLD_FH) => {
        world.zones.outdoor.extraColliders.push({
          min: new THREE.Vector3(cx - w / 2, 0, cz - d / 2),
          max: new THREE.Vector3(cx + w / 2, h, cz + d / 2)
        })
      }
      const entryGapW = 4.0
      const frontSideW = (BLD_W - entryGapW) / 2
      for (const sx of [-1, 1]) {
        pushWall(siteX + sx * (entryGapW / 2 + frontSideW / 2), zFront, frontSideW, 0.32)
      }
      pushWall(siteX, zBack, BLD_W, 0.32)
      for (const sx of [-1, 1]) {
        pushWall(siteX + sx * (BLD_W / 2), (zFront + zBack) / 2, 0.32, BLD_D)
        pushWall(siteX + sx * (CORR_W / 2), CORR_Z, 0.32, CORR_D, CORR_H)
      }
      pushWall(siteX, CORR_Z - CORR_D / 2, CORR_W, 0.32, CORR_H)
      for (const [sx, lz] of [[-1, zFront + 4.8], [1, zFront + 2.8]]) {
        const lx = siteX + sx * 2.65
        world.zones.outdoor.extraColliders.push({
          min: new THREE.Vector3(lx - 0.16, 0, lz - 0.16),
          max: new THREE.Vector3(lx + 0.16, 2.7, lz + 0.16)
        })
      }
      world.zones.outdoor.extraColliders.push({
        min: new THREE.Vector3(siteX + 3.35 - 0.38, 0, zFront + 3.4 - 1.0),
        max: new THREE.Vector3(siteX + 3.35 + 0.38, 0.95, zFront + 3.4 + 1.0)
      })
    }
  }

  // 供 16 点刷点排除建筑
  world.buildings = (campusData?.buildings || []).map((b) => {
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const [x, z] of b.polygon || []) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minZ = Math.min(minZ, z)
      maxZ = Math.max(maxZ, z)
    }
    return {
      min: new THREE.Vector3(minX, 0, minZ),
      max: new THREE.Vector3(maxX, 0, maxZ)
    }
  })
  if (legacyOutdoor && classEntrance) {
    world.buildings.push({
      min: new THREE.Vector3(siteX - 20, 0, siteZ - 5.2),
      max: new THREE.Vector3(siteX + 20, 0, siteZ + 5.2)
    })
  }

  // 镜面水池与紫金皮划艇岸边安全传送锚点（干石阶上，朝向西北正对皮划艇与国旗走廊倒影）
  if (!legacyOutdoor && useCampus) {
    world.anchors.set('a_mirror_pool', {
      id: 'a_mirror_pool',
      label: '镜面水池与紫金皮划艇',
      zone: 'outdoor',
      pos: new THREE.Vector3(-313.8, 0, -130.8),
      yaw: 44
    })
  }

  // 死亡选点/调试传送的四个锚点；教室用定制教室，其余用校园里最好找的点
  const pick = (id) => world.anchors.get(id)
  // 1-5 号键与重生选点：1 教学楼B门口 / 2 镜面水池与紫金皮划艇 / 3 大学图书馆 / 4 01班教室 / 5 学生中心社团区
  const deathAnchors = [
    classEntrance?.id || 'a_teach',
    world.anchors.has('a_mirror_pool') ? 'a_mirror_pool' : 'a_campus',
    'a_library',
    'a_classroom',
    'a_student_centre'
  ]
    .map((id) => pick(id))
    .filter(Boolean)
  if (deathAnchors.length) world.anchorList = deathAnchors
  // 地图显示坐标：教室在 x=5000，落到教学楼B楼体内部（略偏东北，与 1 号门口圆点错开 24m 不重叠）
  const anchorDisplay = new Map()
  const entrancePoint = classEntrance?.pos || teachPlaza?.pos
  if (entrancePoint) {
    anchorDisplay.set('a_classroom', { x: entrancePoint.x + 20, z: entrancePoint.z - 16 })
    if (classEntrance?.id) anchorDisplay.set(classEntrance.id, { x: entrancePoint.x, z: entrancePoint.z })
  }

  if (params.get('probe') === '1') {
    document.title = world.anchorList
      .map((a) => `${a.id}:${a.pos.x.toFixed(0)},${a.pos.z.toFixed(0)}`)
      .join(' | ')
  }

  const state = new GameState(bus)
  const input = new Input()
  const ui = new HUD()
  const blackout = new Blackout()
  const audio = new Audio()
  const todo = !legacyOutdoor && useCampus ? createCampusTodo({ ui, audio }) : null
  const dust = createDust(scene)
  const player = new Player(scene, world)
  const rig = new CameraRig(camera, world)
  const chaser = new Chaser(scene, world, camera)
  // 校园是 1km 尺度，跟随机位要抬高拉远，否则永远只看得到脚下一块地。
  // 加了腿之后角色更高，机位略降一点，跑跳动作才看得清。
  rig.setOffset(0, 2.8, 5.6, 1.3)
  const director = new Director({ bus, ui: blackout, audio, camera: rig, lines })
  const bits = new Bits({
    data: bitsData,
    world,
    player,
    chaser,
    ui,
    audio,
    lines,
    state,
    bus,
    input,
    classroomZone
  })

  // 像素风手机：Tab 开关，开着手机走路仍然会触发校长追逐
  const phoneUI = new PhoneUI({
    onToggle: (open) => {
      player.setPhone(open)
      ui.setPhone(open)
      document.body.classList.toggle('phone-open', !!open)
    },
    getStatus: () => ({ zone: player.zone, stars: bits.stars })
  })

  // 小地图：室外用校园建筑轮廓，室内用定制教室的 room 矩形
  const campusBounds = world.zones.outdoor.bounds
  const mapBuildings = (campusData?.buildings || []).map((b) => {
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const [x, z] of b.polygon || []) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minZ = Math.min(minZ, z)
      maxZ = Math.max(maxZ, z)
    }
    return {
      pos: [(minX + maxX) / 2, 0, (minZ + maxZ) / 2],
      size: [maxX - minX, 2, maxZ - minZ]
    }
  })
  if (legacyOutdoor && classEntrance) {
    mapBuildings.push({ pos: [siteX, 0, siteZ], size: [40, 2, 10.4] })
  }
  const mapData = {
    outdoor: {
      bounds: [
        [campusBounds.min.x, campusBounds.min.z],
        [campusBounds.max.x, campusBounds.max.z]
      ],
      buildings: mapBuildings,
      roads: (campusData?.roads || []).map((r) => r.path),
      props: (world.anchorList || []).map((a) => {
        const pt = anchorDisplay.get(a.id) || a.pos
        return { type: 'door', pos: [pt.x, 0, pt.z] }
      }),
      anchors: [
        {
          id: 'a_plaza',
          pos: [world.anchors.get('a_campus')?.pos.x || 0, 0, world.anchors.get('a_campus')?.pos.z || 0]
        }
      ]
    },
    rooms: [
      ...(classroomData?.rooms || []),
      {
        id: 'corridor',
        label: 'Corridor',
        shell: `room_${CORR_W}x${CORR_D}x${CORR_H}`,
        origin: [siteX, siteY, CORR_Z],
        props: [],
        anchors: []
      }
    ]
  }
  const minimap = createMinimap({
    data: mapData,
    world,
    display: anchorDisplay,
    onJump: (anchor) => {
      if (!state.is(S.PLAY)) return
      // 点教室锚点先去教学楼门口，不要直接传进教室
      const toEntrance = anchor.zone === classroomZone || anchor.id.startsWith('a_classroom')
      goTo(toEntrance && classEntrance ? classEntrance.id : anchor.id)
    }
  })

  const classmates = new Classmates({
    scene,
    data: classroomData || { rooms: [] },
    world,
    player,
    bits,
    state,
    ui,
    audio,
    lines
  })
  // 开场门打开后再预加载 VRM：避免和首屏门/首帧抢主线程，也别等第一次进教室
  onGateOpen(() => setTimeout(() => classmates.preload(), 1200))

  // 校园 3D 卡通角色：室外在路上走，教室内坐在课桌椅前，靠近按 E 聊天
  // 街上的卡通角色默认关闭（等同学重做形象）；?streetChars=1 才启用
  const characters =
    params.get('streetChars') === '1'
      ? new CampusCharacters({
          scene,
          world,
          player,
          bits,
          state,
          ui,
          audio,
          rooms: classroomData?.rooms || [],
          classEntrance
        })
      : { update() {}, tryTalk() { return false }, promptText() { return '' } }

  // 课堂题选项：鼠标点 = 数字键
  document.querySelectorAll('#classq .opt').forEach((el) => {
    el.addEventListener('click', () => {
      if (!bits.questionOpen) return
      audio.select()
      bits.answer(Number(el.dataset.opt))
    })
  })

  let lastAnchorId = classEntrance?.id || (useCampus ? world.anchorList[0].id : 'a_classroom')
  let escape = null
  let bicycle = null
  let radio = null
  let gtaJuice = null
  let classroomSeated = false
  let prevSprinting = false
  let prevOverheated = false
  let trailAcc = 0
  let walkAcc = 0

  function homeroomOrigin() {
    return world.zones[classroomZone]?.origin || new THREE.Vector3(FARB, 0, FARB)
  }

  function seatPlayerInHomeroom() {
    const o = homeroomOrigin()
    classroomSeated = true
    player.zone = classroomZone
    player.pos.set(o.x, o.y + 0.24, o.z + 1.54)
    player.prev.copy(player.pos)
    player.vel.set(0, 0, 0)
    player.speed = 0
    player.moving = false
    player.yaw = 0
    player.sync(1)
    rig.setZone(classroomZone)
    rig.snapTo(player.pos, 0)
  }

  function standUpFromHomeroom() {
    const o = homeroomOrigin()
    classroomSeated = false
    player.pos.set(o.x - 1.38, o.y, o.z + 1.25)
    player.prev.copy(player.pos)
    player.vel.set(0, 0, 0)
    player.yaw = 0
    player.nudgeToFree()
    player.sync(1)
    rig.snapTo(player.pos, 0)
    ui.subtitle({ en: 'Class dismissed!', zh: '答对了，下课！现在可以起身和前排同学聊聊了', zhOnly: true }, 2.8)
  }

  bits.onClassDismissed = () => {
    if (classroomSeated) standUpFromHomeroom()
    todo?.complete?.('classroom')
  }

  function applyZoneFx(zoneId) {
    // 房间摆在 x=100 之外，室外雾会把室内一起吃掉，所以按区域开关
    // 校园模式要看见 1km 外的楼群，雾必须拉远，否则远景全白
    if (zoneId === 'outdoor') {
      scene.fog = useCampus ? new THREE.Fog(SKY, 950, 3800) : new THREE.Fog(SKY, 26, 78)
    } else {
      // 室内也要一点空气感：大图书馆 40m 深，没有雾时远处白墙会像一张纸
      scene.fog = new THREE.Fog(0xb9b1a3, 22, 95)
    }
    // 仅点亮当前所在室内区域的光源；在室外时关闭全部室内点光源，减轻核显着色器负担
    for (const [zid, lights] of indoorZoneLights) {
      const on = zid === zoneId
      for (const l of lights) l.visible = on
    }
  }

  // 走路进出走廊时自动切 zone，否则走廊里的 E 交互不生效
  function enterZoneByWalk(zoneId, label) {
    player.zone = zoneId
    rig.setZone(zoneId)
    applyZoneFx(zoneId)
    ui.setZone(label)
  }

  function goTo(anchorId, withFade = true) {
    let a = world.anchors.get(anchorId)
    if (!a) return
    classroomSeated = false
    bicycle?.dismount?.(true)
    phoneUI.close()
    // 传送时清理正在场上的追兵与违规/玩手机计时（保留现有星级），彻底杜绝带星传送落地撞进保安怀里或满 3 星秒死
    if (chaser?.active) chaser.abandon()
    gtaJuice?.despawnGuard?.()
    gtaJuice?.clearViolationTimers?.()
    if (bits.getPhase('phone_walk') === 'chase') {
      bits.setPhase('phone_walk', 'idle')
      bits.fleeTimer = 0
    }
    bits.timers.set('phone_walk', 0)
    player.teleport(anchorId)
    // 传送点如果正好落在墙里/树里，先在附近找最近的可站点；
    // 还找不到就回退到出生门口，绝不把玩家塞进墙缝。
    if (!player.nudgeToFree()) {
      const fallbackId = classEntrance?.id || (useCampus ? 'a_campus' : 'a_plaza')
      const fallback = world.anchors.get(fallbackId)
      if (fallback) {
        a = fallback
        player.teleport(fallbackId)
        player.nudgeToFree()
      }
    }
    rig.setZone(player.zone)
    rig.snapTo(player.pos, player.yaw)
    applyZoneFx(player.zone)
    ui.setZone(a.label)
    // 进走廊/教室就把标题卡收掉，别挡上课/参观
    if (player.zone === 'corridor' || roomThemeByZone.has(player.zone)) ui.hideIntro()
    // 进入 01 主教室且尚未下课：坐在后排课桌椅上眨眼睡醒 → 老师点名 → 答对下课后起身与同学互动
    if (player.zone === classroomZone && state.is(S.PLAY) && bits.getPhase('class_sleep') !== 'done') {
      seatPlayerInHomeroom()
      state.set(S.WAKEUP)
      director.play('wake_up', { full: true })
      return
    }
    // 其他 7 间教室或已下课再次回到 01 教室：自由参观场景，进门前提示教室主题
    const theme = roomThemeByZone.get(player.zone)
    if (theme) {
      ui.subtitle({ en: `${theme.nameEn}`, zh: `${theme.nameZh}：可以自由看看`, zhOnly: true }, 2.0)
    }
    if (withFade) director.play('respawn')
  }

  function findInteractable() {
    let best = null
    let bestDistSq = Infinity
    for (const x of world.interactables) {
      if (x.zone !== player.zone) continue
      const dx = x.pos.x - player.pos.x
      const dz = x.pos.z - player.pos.z
      const d2 = dx * dx + dz * dz
      if (d2 < x.radius * x.radius && d2 < bestDistSq) {
        bestDistSq = d2
        best = x
      }
    }
    return best
  }

  /** 被追时进门：暂停输入 0.5s → 校长停在门口 2m、转身 → 播 PHONE_ESCAPED → 淡出传送 */
  function startDoorEscape(it) {
    const door = it.pos
    let dx = player.pos.x - door.x
    let dz = player.pos.z - door.z
    const len = Math.hypot(dx, dz) || 1
    dx /= len
    dz /= len
    chaser.holdAt(door.x + dx * 2, door.z + dz * 2, player.pos.x, player.pos.z)
    gtaJuice?.holdGuardAt?.(
      door.x + dx * 2.6 - dz * 1.5,
      door.z + dz * 2.6 + dx * 1.5,
      player.pos.x,
      player.pos.z
    )
    ui.subtitle(lines.PHONE_ESCAPED, 1.6)
    audio.alarm()
    escape = { t: 0.5, anchorId: it.anchorId }
    input.enabled = false
  }

  function tryInteract() {
    const it = findInteractable()
    if (!it) return false
    if (typeof it.onInteract === 'function') {
      it.onInteract({ ui, audio, player, todo, radio })
      return true
    }
    if (bicycle?.isRiding?.()) bicycle.dismount(true)
    if (state.is(S.PLAY) && bits.getPhase('phone_walk') === 'chase' && player.zone === 'outdoor') {
      startDoorEscape(it)
      return true
    }
    audio.select()
    goTo(it.anchorId)
    return true
  }

  /* ---------- 玩家动作 → 音效 / 灰尘 / 震屏 ---------- */
  function handlePlayerEvents() {
    for (const ev of player.consumeEvents()) {
      if (ev.type === 'jump') {
        audio.jump()
        dust.spawn(player.pos.x, player.pos.y + 0.06, player.pos.z, {
          count: 6,
          spread: 0.22,
          speed: 0.9,
          up: 0.5,
          size: 0.28,
          life: 0.4,
          color: 0xcfc4b2
        })
      } else if (ev.type === 'land') {
        audio.land(ev.impact)
        dust.burst(player.pos, { count: 9 + Math.round(ev.impact * 10), strength: ev.impact })
        if (ev.impact > 0.35) rig.shake(0.05 + ev.impact * 0.16, 0.16)
      } else if (ev.type === 'tree_hit') {
        // 撞树：短促撞击声 + 镜头晃一下 + 约 1 秒不能移动
        audio.land(0.62)
        rig.shake(0.16, 0.75)
        dust.burst(player.pos, { count: 7, strength: 0.45 })
        ui.subtitle({ en: 'Bonk! You hit a tree — dizzy...', zh: '咚！撞到树了，晕一下…' }, 1.2)
      } else if (ev.type === 'unstuck') {
        // 两栋楼夹角里被夹住时的自动脱困提示；local 是挪到旁边，teleport 是退回安全点
        ui.subtitle({ en: 'Unstuck — moved you out of the wall gap.', zh: '卡在墙缝里，已自动脱困。' }, 1.6)
        dust.burst(player.pos, { count: 8, strength: 0.6 })
      }
    }

    // 冲刺状态切换音
    if (player.sprinting && !prevSprinting) audio.sprint()
    prevSprinting = player.sprinting
    if (player.overheated && !prevOverheated) audio.overheat()
    prevOverheated = player.overheated
  }

  // 冲刺时脚下拖出灰尘；走路偶尔带起一点土，站定/腾空都不冒
  function spawnSprintTrail(dt) {
    if (!player.grounded || !player.moving || player.speed < 0.8) {
      trailAcc = 0
      walkAcc = 0
      return
    }
    const speed = player.speed || 1
    const dir = { x: player.vel.x / speed, z: player.vel.z / speed }
    if (!player.sprinting) {
      walkAcc += dt
      if (walkAcc > 0.24) {
        walkAcc = 0
        dust.spawn(player.pos.x, player.pos.y + 0.04, player.pos.z, {
          count: 1,
          spread: 0.1,
          speed: 0.35,
          up: 0.22,
          size: 0.2,
          grow: 0.9,
          life: 0.34,
          color: 0xd6cbb8
        })
      }
      trailAcc = 0
      return
    }
    trailAcc += dt
    while (trailAcc > 0.045) {
      trailAcc -= 0.045
      dust.spawn(player.pos.x, player.pos.y + 0.05, player.pos.z, {
        count: 1,
        spread: 0.16,
        speed: 1.4,
        up: 0.45,
        size: 0.3,
        grow: 1.2,
        life: 0.42,
        color: 0xd6cbb8,
        dir
      })
    }
  }

  /* ---------- 死亡 → 选点 → 醒来 ---------- */
  function openRespawnMap() {
    state.set(S.ANCHOR)
    minimap.setMode('select')
    // 死亡选点只亮小地图：锚点脉冲 + 键鼠选择
    minimap.beginSelect(world.anchorList, lastAnchorId, (anchor) => {
      audio.confirm()
      lastAnchorId = anchor.id
      chaser.despawn()
      gtaJuice?.despawnGuard?.()
      classroomSeated = false
      player.teleport(anchor.id)
      applyZoneFx(anchor.zone)
      ui.setZone(anchor.label)
      if (anchor.zone === classroomZone) {
        seatPlayerInHomeroom()
        state.set(S.WAKEUP)
        director.play('wake_up', { full: true })
      } else {
        state.set(S.WAKEUP)
        rig.setZone(anchor.zone)
        rig.snapTo(player.pos, player.yaw)
        director.play('wake_up_map')
      }
    })
  }

  bus.on('death', (payload) => {
    if (!state.is(S.PLAY)) return
    classroomSeated = false
    // 被抓/触发 BUSTED 瞬间立刻静默电台，让两段式 GTA5 重低音在寂静中更有冲击力
    if (radio?.getCurrent?.()?.id !== 'off') radio?.selectStation?.('off')
    bits.stars = 0
    bits.questionOpen = false
    ui.showQuestion(false)
    phoneUI.close()
    state.set(S.CAUGHT)
    if (payload?.reason !== 'class' && gtaJuice?.triggerBusted) {
      // 室外追捕：1.85s BUSTED 慢镜期间保留双方单车定格画面，结束后直接进入重生地图（去掉多余的第二遍 CAUGHT 黑屏）
      gtaJuice.triggerBusted(() => {
        bicycle?.dismount?.(true)
        openRespawnMap()
      })
    } else {
      bicycle?.dismount?.(true)
      gtaJuice?.applyBustedGrayscale?.()
      minimap.setMode('select')
      director.play('caught', {
        title: lines.WRONG_TITLE?.zh || '答错',
        sub: ''
      })
    }
  })

  bus.on('director:done', ({ name }) => {
    if (name === 'caught') {
      openRespawnMap()
      return
    }
    if (name.startsWith('wake_up')) {
      state.set(S.PLAY)
      gtaJuice?.restoreCanvasFilter?.(0.9)
      // 坐椅苏醒进入 01 班点名流程时不清空 class_sleep 计时器，但仍复位 phone_walk 避免重生后室外再也不触发追捕
      if (!classroomSeated) {
        bits.reset()
      } else {
        bits.setPhase('phone_walk', 'idle')
        bits.timers.set('phone_walk', 0)
        bits.fleeTimer = 0
      }
      ui.setPhone(player.phoneUp)
      minimap.endSelect()
      minimap.setMode('normal')
    }
  })

  /* ---------- 开场：站在教学楼B外面，走进门才开始上课 ---------- */
  const defaultStart = classEntrance?.id || 'a_teach'
  const startAnchor = params.get('anchor') || defaultStart
  const autoBit = params.get('bit')
  {
    const a = world.anchors.get(startAnchor) || world.anchorList[0]
    player.teleport(a.id)
    // ?at=x,z 调试用：直接把人放到任意坐标（不用非得有锚点）
    const at = params.get('at')
    if (at) {
      const [ax, az] = at.split(',').map(Number)
      if (Number.isFinite(ax) && Number.isFinite(az)) {
        player.pos.set(ax, player.pos.y, az)
        player.prev.copy(player.pos)
        player.pos.y = heightAt(ax, az) + 0.02
        player.sync(1)
      }
    }
    rig.setZone(a.zone)
    rig.snapTo(player.pos, player.yaw)
    applyZoneFx(a.zone)
    ui.setZone(a.label)
    state.set(S.PLAY)
    blackout.clearBlack(0.4)
  }

  if (autoBit) setTimeout(() => bits.force(autoBit), 1600)

  // 布局预览 / 演示兜底：?screen=anchors 直接看死亡选点地图，?spawn=1 在面前放一个校长
  if (params.get('screen') === 'anchors') {
    blackout.blackout(lines.CAUGHT_TITLE?.en || 'CAUGHT', 'SELECT ANCHOR')
    state.set(S.CAUGHT)
    state.set(S.ANCHOR)
    minimap.beginSelect(world.anchorList, world.anchorList[0]?.id, () => {})
  }
  if (params.get('screen') === 'question') {
    ui.showQuestion(true)
  }
  if (params.get('spawn') === '1') {
    chaser.spawn('principal', 'outdoor', new THREE.Vector3(0, 0, -2))
  }

  // 布局检查：?bird=1 冻结跟随，用高位机位看整个校区
  if (params.get('bird') === '1') {
    rig.frozen = true
    const bx = +(params.get('bx') || 520)
    const by = +(params.get('by') || 680)
    const bz = +(params.get('bz') || 900)
    camera.position.set(bx, by, bz)
    rig.lookAt.set(+(params.get('lx') || 0), +(params.get('ly') || 0), +(params.get('lz') || 0))
    camera.lookAt(rig.lookAt)
  }

  // 形象检查：?selfie=1 围着角色转，ang 指定角度（度），dist 指定距离
  const selfie = params.get('selfie') === '1'
  const selfieAng = +((params.get('ang') || 0) * Math.PI / 180)
  const selfieDist = +(params.get('dist') || 3.0)
  if (selfie) rig.frozen = true

  // 默认进校园时给一张标题卡，让人先知道「这是什么、怎么操作」
  if (startAnchor === defaultStart) {
    if (!hasGate && !selfie && !params.get('screen') && params.get('bird') !== '1') {
      ui.showIntro(3.6)
      // 任意按键/点击可以提前收掉标题卡
      const skipIntro = () => ui.hideIntro()
      window.addEventListener('keydown', skipIntro, { once: true })
      window.addEventListener('pointerdown', skipIntro, { once: true })
    }
  }

  /* ---------- 每帧逻辑 ---------- */
  const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']
  const shadowAnchor = new THREE.Vector3(1e9, 0, 1e9)
  const lastShadowPos = new THREE.Vector3(1e9, 0, 1e9)
  let shadowRefreshTimer = 0
  // R 复位回「当前世界的出生点」：旧切片是广场，校园是校园中心
  const resetAnchorId = classEntrance?.id || (useCampus ? world.anchorList[0].id : 'a_plaza')

  // 辅助：拍照模式一键隐藏/恢复常规 HUD，截出纯净游戏画面
  const hudRootEl = document.getElementById('hud')
  const minimapWrapEl = document.querySelector('.minimap-wrap, #minimap-wrap, #minimap')
  const setHudHidden = (hidden) => {
    const v = hidden ? 'none' : ''
    if (hudRootEl) hudRootEl.style.display = v
    if (minimapWrapEl) minimapWrapEl.style.display = v
    if (hidden && document.pointerLockElement) {
      try {
        document.exitPointerLock()
      } catch {
        /* ignore */
      }
    }
  }

  // GTA 电台（默认关闭 Radio OFF，上车不自动开启，由玩家按 M 手动点按/长按轮盘切台）
  radio = !legacyOutdoor && useCampus ? createRadioSystem({ audio, ui }) : null

  // 校园环境氛围音（室外微风与远处龙岗夏日蝉鸣 / 室内安静空气感，电台开启或慢镜拍照自动退让）
  const ambience = !legacyOutdoor && useCampus ? createAmbienceSystem({ audio }) : null

  // CUHKSZ 2026 毕业明信片合集（四景拍满自动弹出，也可在 2×2 纪念墙内随时合成导出高清 PNG）
  const postcard = !legacyOutdoor && useCampus ? createPostcardSystem({ audio, setHudHidden }) : null

  // GTA 校园能量饮料自动贩卖机（Teaching B 右侧格栅前坪，避开灯柱对称木牌 + 室内走廊东端：按 E 买饮料瞬间回满体力 + 12 秒无限冲刺）
  const tbDoorRotY = outdoorLayout.meshRotYForDir(outdoorLayout.N_NW.x, outdoorLayout.N_NW.z)
  const tbVendPos = outdoorLayout.localToWorld(-220.0, -183.0, tbDoorRotY, 4.05, 0.82)
  const vending =
    !legacyOutdoor && useCampus
      ? createVendingSystem({
          scene,
          world,
          player,
          audio,
          ui,
          heightAt,
          spots: [
            {
              id: 'vending_tb_plaza',
              label: 'Teaching B 广场紫金贩卖机',
              zone: 'outdoor',
              x: tbVendPos.x,
              z: tbVendPos.z,
              rotY: tbDoorRotY
            },
            {
              id: 'vending_tb_corridor',
              label: '教学楼 B 走廊贩卖机',
              zone: 'corridor',
              x: 4917.42,
              y: 0,
              z: 5000,
              rotY: -Math.PI / 2
            }
          ]
        })
      : null

  // 校园紫金共享单车（3 辆停放点：靠近按 E 上车，骑行中按 Q 下车，按 B 车铃）
  bicycle =
    !legacyOutdoor && useCampus
      ? createBicycleSystem({
          scene,
          world,
          player,
          input,
          audio,
          ui,
          spots: outdoorLayout.LANDMARKS.BIKE_SPOTS,
          heightAt,
          onViolation: (reason, addStars = 1) => gtaJuice?.notifyViolation?.(reason, addStars),
          onDismount: () => {
            if (radio?.getCurrent?.()?.id !== 'off') radio?.selectStation?.('off')
          }
        })
      : null

  // 4 处室外核心地标「按 E 定格拍照」+ 任意位置按 P 自由拍 + G 键 2×2 打卡纪念墙
  const checkin =
    !legacyOutdoor && useCampus
      ? createCheckinSystem({
          spots: outdoorLayout.LANDMARKS.CHECKINS,
          player,
          ui,
          audio,
          camera,
          rig,
          scene,
          renderer,
          heightAt,
          setHudHidden,
          captureFrame: () => {
            renderer.render(scene, camera)
            return renderer.domElement.toDataURL('image/jpeg', 0.88)
          },
          onAllComplete: (photos) => {
            postcard?.open?.(photos, {
              title: 'CUHKSZ 2026 毕业明信片合集',
              subtitle: '四景齐备 / 香港中文大学（深圳）校园紫金典藏'
            })
          },
          onOpenPostcard: (photos) => {
            postcard?.open?.(photos)
          },
          hasBlockingPrompt: () =>
            !state.is(S.PLAY) ||
            bits.questionOpen ||
            !!escape ||
            !!bicycle?.isRiding?.() ||
            !!(characters.promptText() || classmates.promptText() || findInteractable() || bicycle?.promptText?.())
        })
      : null

  // GTA 演出与多级通缉增强（BUSTED 慢镜定格 / 街区水牌 / 1-3★ 升级与保安包抄 / 黄金任务光柱；无 MISSION PASSED 横幅）
  gtaJuice =
    !legacyOutdoor && useCampus
      ? createGtaJuice({
          scene,
          world,
          player,
          chaser,
          bits,
          ui,
          audio,
          minimap,
          camera,
          rig,
          layout: outdoorLayout,
          heightAt,
          bicycle,
          checkin
        })
      : null

  // 给手机 UI 绑定实时子系统钩子（供升级版 GTA 校园手机直接联动电台 / 拍照 / 光柱导航 / 单车 / 传送）
  phoneUI.bindSystems?.({
    radio,
    checkin,
    gtaJuice,
    bicycle,
    bits,
    player,
    world,
    layout: outdoorLayout,
    goTo,
    resetAnchorId,
    audio
  })

  // M 键长按/点按直接交给电台轮盘（避免污染普通游戏输入）
  window.addEventListener('keydown', (e) => {
    if (
      e.code === 'KeyM' &&
      !e.repeat &&
      state.is(S.PLAY) &&
      !bits.questionOpen &&
      !checkin?.isPhotoModeActive?.() &&
      !postcard?.isOpen?.()
    ) {
      radio?.handleKeyDown?.('KeyM')
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyM') radio?.handleKeyUp?.('KeyM')
  })

  function readKeys() {
    // 原神风拍照定格态 / 纪念墙 / 毕业明信片打开时冻结所有常规游戏热键
    if (checkin?.isPhotoModeActive?.() || checkin?.isGalleryOpen?.() || postcard?.isOpen?.()) return

    if (state.is(S.PLAY)) {
      // 答题面板开着的时候，1-3 属于选项，不是传送
      if (bits.questionOpen) return

      if (input.once('Tab')) {
        phoneUI.toggle()
        audio.select()
      }
      if (input.once('KeyE')) {
        if (!classroomSeated && !characters.tryTalk() && !classmates.tryTalk() && !tryInteract()) {
          if (vending?.tryUse?.()) {
            todo?.complete?.('morning')
          } else if (bicycle?.tryMount?.()) {
            todo?.complete?.('morning')
          } else {
            checkin?.tryTrigger()
          }
        }
      }
      if (input.once('KeyQ') && bicycle?.isRiding?.()) bicycle.dismount()
      if (input.once('KeyB') && bicycle?.isRiding?.()) bicycle.ringBell()
      if (input.once('KeyP') && !escape && player.zone === 'outdoor') checkin?.openFreePhoto?.()
      if (input.once('KeyG') && !escape) checkin?.toggleGallery?.()
      if (input.once('KeyH') && !escape) {
        const clean = document.body.classList.toggle('hud-clean')
        audio.select()
        ui.subtitle(
          {
            en: clean ? 'Clean demo HUD ON' : 'Clean demo HUD OFF',
            zh: clean ? '纯净演示画面已开启（再按 H 恢复界面）' : '已恢复操作界面提示',
            zhOnly: true
          },
          1.4
        )
      }
      if (input.once('KeyF')) bits.force(player.zone === classroomZone ? 'class_sleep' : 'phone_walk')
      if (input.once('KeyR')) {
        classroomSeated = false
        bicycle?.dismount?.(true)
        bicycle?.reset?.()
        bits.reset({ keepStars: false })
        gtaJuice?.reset?.()
        vending?.reset?.()
        checkin?.reset()
        todo?.reset?.()
        goTo(resetAnchorId)
      }
      const i = DIGITS.findIndex((c) => input.once(c))
      if (i >= 0 && world.anchorList[i]) {
        audio.select()
        goTo(world.anchorList[i].id)
      }
    }

    if (state.is(S.ANCHOR)) {
      const i = DIGITS.findIndex((c) => input.once(c))
      if (i >= 0 && i < world.anchorList.length) {
        minimap.pick(i)
        audio.select()
      }
      if (input.once('ArrowUp')) minimap.move(-1)
      if (input.once('ArrowDown')) minimap.move(1)
      if (input.once('Enter')) minimap.confirm()
    }
  }

  const loop = createLoop({
    step(dt) {
      const photoFrozen = Boolean(
        checkin?.isPhotoModeActive?.() || checkin?.isGalleryOpen?.() || postcard?.isOpen?.()
      )
      const bustedSlow = gtaJuice?.isBustedActive?.() ? 0.18 : 1.0
      const simDt = photoFrozen ? 0 : dt * bustedSlow

      if (!photoFrozen) {
        state.update(simDt)
        readKeys()
      }

      // 进门 0.5 秒演出：冻结输入、校长停在门口，然后传送进定制教室
      if (!photoFrozen && escape) {
        escape.t -= simDt
        if (escape.t <= 0) {
          const anchorId = escape.anchorId
          escape = null
          input.enabled = true
          goTo(anchorId)
          bits.finishEscape()
          gtaJuice?.despawnGuard?.()
        }
      } else if (!photoFrozen && state.is(S.PLAY)) {
        // 答题面板开着或尚未下课仍坐在座椅上时冻结行走，答对下课后再起身自由互动
        if (classroomSeated) {
          const o = homeroomOrigin()
          player.pos.set(o.x, o.y + 0.24 + Math.sin(performance.now() * 0.0025) * 0.01, o.z + 1.54)
          player.prev.copy(player.pos)
          player.vel.set(0, 0, 0)
          player.moving = false
        } else if (!bits.questionOpen) {
          if (bicycle?.isRiding?.()) {
            bicycle.update(simDt, rig.camYaw)
          } else {
            player.update(simDt, input, rig.camYaw)
            bicycle?.update?.(simDt, rig.camYaw)
          }
        }
        // 旧版南翼支持走路进出走廊自动切 zone；v2 独立走廊通过 E 进出，无需室外矩形判定
        if (legacyOutdoor && (player.zone === 'outdoor' || player.zone === 'corridor')) {
          const inCorridor =
            player.pos.x > siteX - CORR_W / 2 &&
            player.pos.x < siteX + CORR_W / 2 &&
            player.pos.z > CORR_N &&
            player.pos.z < CORR_S
          if (player.zone === 'outdoor' && inCorridor) enterZoneByWalk('corridor', '教学楼B 走廊')
          else if (player.zone === 'corridor' && !inCorridor) enterZoneByWalk('outdoor', '教学楼B 门口')
        }
        player.group.visible = !world.firstPersonZones.has(player.zone) && !checkin?.isPlayerHidden?.()
        handlePlayerEvents()
        spawnSprintTrail(simDt)
        bits.update(simDt)
        chaser.update(simDt, player.pos, player.zone, {
          peers: gtaJuice?.getActivePeers?.() || [],
          targetVel: player.vel,
          onBike: Boolean(bicycle?.isRiding?.())
        })
        if (chaser.active) todo?.complete?.('chase')
        if (bicycle?.isRiding?.()) todo?.complete?.('morning')
      } else if (!photoFrozen && state.is(S.WAKEUP)) {
        // 醒来过程中允许小幅挪动，但不出手指令
        bits.update(simDt)
      }

      if (!photoFrozen) {
        classmates.update(simDt, camera)
        characters.update(simDt, camera)
        gtaJuice?.update?.(dt, {
          simDt,
          canChase: state.is(S.PLAY) && !escape && !bits.questionOpen
        })
      }
      radio?.update?.(dt)
      vending?.update?.(simDt)
      ambience?.update?.(dt, {
        zone: player.zone,
        radioActive: Boolean(radio?.getCurrent?.() && radio.getCurrent().id !== 'off'),
        paused: photoFrozen || Boolean(gtaJuice?.isBustedActive?.()),
        speed: bicycle?.isRiding?.() ? (bicycle.getSpeed?.() || 0) : (player.speed || 0)
      })
      ui.setSprint(player)
      // 靠近 3D 角色 / 同学优先提示聊天，其次是门，再次是贩卖机与校园单车
      if (!photoFrozen && state.is(S.PLAY) && !bits.questionOpen && !classroomSeated && !escape) {
        const talk = characters.promptText() || classmates.promptText()
        const near = findInteractable()
        const vendPrompt = vending?.promptText?.() || ''
        const bikePrompt = bicycle?.promptText?.() || ''
        ui.setPrompt(talk || (near ? near.label : '') || vendPrompt || bikePrompt)
      } else {
        ui.setPrompt('')
      }
      checkin?.update(dt)
      if (!photoFrozen) {
        director.update(dt)
        ui.update(dt)
      }
      input.endFrame()
    },
    render(alpha, realDt) {
      const photoActive = Boolean(checkin?.isPhotoModeActive?.())
      if (!photoActive) player.sync(alpha)
      else player.group.visible = !world.firstPersonZones.has(player.zone) && !checkin?.isPlayerHidden?.()
      const md = input.consumeMouse()
      if (photoActive) {
        checkin.updatePhotoCamera?.(realDt, md)
      } else {
        if (md.dx || md.dy) rig.addOrbit(md.dx, md.dy)
        // 冲刺或骑单车加速时动态拉宽 FOV，增强 GTA 速度感
        const bikeFov = bicycle?.getFovBoost?.() || 0
        rig.fovBoost = Math.max(player.sprinting ? 7.5 : 0, bikeFov)
        rig.update(realDt, player.pos, player.yaw)
      }
      dust.update(photoActive ? 0 : realDt)
      minimap.update(player, camera)
      // 阴影窗跟随：玩家每走 3m 平移一次窗口，保持近景 texel 密度
      let forceShadow = false
      if (player.pos.distanceToSquared(shadowAnchor) > 9) {
        shadowAnchor.copy(player.pos)
        forceShadow = true
        if (useCampus) {
          sun.target.position.set(player.pos.x, 0, player.pos.z)
          sun.position.copy(sun.target.position).add(SUN_OFFSET)
          sun.target.updateMatrixWorld()
        }
      }
      // 节流刷新阴影（~8Hz）：角色脚下已有实时软阴影，不再每移动 0.01m 就重画整张全校园阴影贴图
      shadowRefreshTimer += realDt
      const moved = player.pos.distanceToSquared(lastShadowPos) > 0.04
      if (forceShadow || ((moved || chaser.active) && shadowRefreshTimer >= 0.125)) {
        lastShadowPos.copy(player.pos)
        shadowRefreshTimer = 0
        renderer.shadowMap.needsUpdate = true
      }
      if (selfie) {
        const a = player.yaw + Math.PI + selfieAng
        camera.position.set(
          player.pos.x + Math.sin(a) * selfieDist,
          player.pos.y + 1.55,
          player.pos.z + Math.cos(a) * selfieDist
        )
        camera.lookAt(player.pos.x, player.pos.y + 0.95, player.pos.z)
      }
      if (outdoorCoreUpdate && player.zone === 'outdoor') outdoorCoreUpdate(realDt)
      scene.fog = player.zone === 'outdoor' ? outdoorFog : null
      renderer.info.reset()
      renderer.render(scene, camera)

      if (params.get('dbg') === '1') {
        document.title =
          `cam ${camera.position.x.toFixed(1)},${camera.position.y.toFixed(1)},${camera.position.z.toFixed(1)}` +
          ` | ply ${player.pos.x.toFixed(1)},${player.pos.y.toFixed(1)},${player.pos.z.toFixed(1)}` +
          ` | zone ${player.zone}` + ` | fog ${scene.fog ? 'on' : 'off'}` +
          ` | rooms ${Object.keys(world.roomCameras).join(',')}` +
          ` | calls ${renderer.info.render.calls}`
      }

      if (statsEl) {
        fpsAcc += realDt
        fpsFrames++
        if (fpsAcc >= 0.5) {
          const info = renderer.info.render
          frameMs.push(realDt * 1000)
          if (frameMs.length > 240) frameMs.shift()
          const sorted = frameMs.slice().sort((a, b) => a - b)
          const pct = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))] || 0
          statsEl.textContent =
            `gpu        ${gpuName}\n` +
            `dpr        ${renderer.getPixelRatio().toFixed(2)}  shadow ${sun.shadow.mapSize.x}\n` +
            `draw call  ${info.calls}\n` +
            `triangles  ${(info.triangles / 1000).toFixed(1)}k\n` +
            `fps        ${(fpsFrames / fpsAcc).toFixed(0)}\n` +
            `frame      p95 ${pct(0.95).toFixed(1)}  p99 ${pct(0.99).toFixed(1)} ms\n` +
            `pos y      ${player.pos.y.toFixed(2)}\n` +
            `ground y   ${heightAt(player.pos.x, player.pos.z).toFixed(2)}\n` +
            `x / z      ${player.pos.x.toFixed(0)} / ${player.pos.z.toFixed(0)}`
          fpsAcc = 0
          fpsFrames = 0
        }
      }
    }
  })

  /* ---------- 性能读数（?stats=1）：draw call / 三角面 / fps ---------- */
  let statsEl = null
  let gpuName = 'unknown'
  let fpsAcc = 0
  let fpsFrames = 0
  const frameMs = []
  if (params.get('stats') === '1') {
    statsEl = document.createElement('div')
    statsEl.id = 'stats'
    statsEl.style.cssText =
      'position:fixed;right:10px;bottom:10px;padding:8px 12px;font:12px/1.5 ui-monospace,monospace;' +
      'color:#e9eef5;background:rgba(12,16,22,.72);border-radius:6px;white-space:pre;z-index:99;pointer-events:none'
    document.body.appendChild(statsEl)
    const gl = renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (ext) gpuName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  }

  // ?perf=1：记录 >50ms 的长任务，定位“第一次点名 2.84s”到底发生在哪一刻
  if (params.get('perf') === '1') {
    const perfEl = document.createElement('div')
    perfEl.style.cssText =
      'position:fixed;left:10px;bottom:10px;padding:8px 12px;font:12px/1.5 ui-monospace,monospace;' +
      'color:#ffd166;background:rgba(12,16,22,.78);border-radius:6px;white-space:pre;z-index:99;pointer-events:none'
    perfEl.textContent = 'long tasks: waiting...'
    document.body.appendChild(perfEl)
    window.__PERF__ = []
    const longs = []
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          longs.push({ start: e.startTime, dur: e.duration })
          if (longs.length > 6) longs.shift()
          window.__PERF__.push({ type: 'longtask', start: e.startTime, dur: e.duration })
          perfEl.textContent =
            'long tasks (start / ms):\n' +
            longs.map((l) => `${l.start.toFixed(0).padStart(6)}  ${l.dur.toFixed(0)}`).join('\n')
        }
      }).observe({ entryTypes: ['longtask'] })
    } catch {
      perfEl.textContent = 'longtask observer unsupported'
    }
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  /* ---------- 演示用调试钩子（控制台可直接调） ---------- */
  window.__campus = {
    player,
    landmarks: landmarkObjects,
    bits,
    chaser,
    world,
    state,
    director,
    rig,
    dust,
    ui,
    audio,
    heightAt,
    scene,
    camera,
    renderer,
    THREE,
    minimap,
    classmates,
    characters,
    checkin,
    bicycle,
    radio,
    ambience,
    postcard,
    vending,
    gtaJuice,
    todo,
    bus
  }

  renderer.info.reset()
  const tRender = performance.now()
  renderer.render(scene, camera)
  bootMark('firstRender', performance.now() - tRender)
  const bootEl = document.getElementById('boot')
  bootEl.classList.add('hide')
  setTimeout(() => bootEl.remove(), 600)
  loop.start()
}

main().catch((err) => {
  console.error(err)
  const msg = `LOAD FAILED — ${err && err.message ? err.message : err}`
  const boot = document.getElementById('boot')
  if (boot) boot.textContent = msg
  const gate = document.getElementById('intro')
  if (gate) {
    const sub = gate.querySelector('.sub')
    if (sub) sub.textContent = msg
    gate.classList.add('show')
    gate.style.pointerEvents = 'auto'
  }
})
