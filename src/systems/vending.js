import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * GTA 风格校园能量饮料自动贩卖机系统
 *
 * 点位：
 * 1. Teaching B 西门前广场右侧角（开局出生即可看到紫金发光机箱）
 * 2. Teaching B 室内走廊东端墙（与西端饮水机呼应，远离 01-08 教室门）
 *
 * 玩法（对标 GTA IV / V Sprunk 自动贩卖机）：
 * - 靠近按 E 触发：机械落罐声 + 开罐气泡音 + 3D 易拉罐从取物口滑出弹起
 * - 立即回满冲刺体力、解除过热冷却，并赋予 12 秒无限冲刺精力加成
 */

const INTERACT_RADIUS = 2.45
const COOLDOWN_SEC = 1.6
const BUFF_DURATION = 12.0

function makeCanvas(w, h) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  return { cv, ctx: cv.getContext('2d') }
}

function makeFrontAtlasTexture() {
  const { cv, ctx } = makeCanvas(512, 768)

  // 机身底漆：港中深深紫金属质感
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 768)
  bodyGrad.addColorStop(0, '#3a1f56')
  bodyGrad.addColorStop(0.55, '#2b1542')
  bodyGrad.addColorStop(1, '#1d0e2e')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(0, 0, 512, 768)

  // 顶部灯箱招牌：SPRUNK / CUHKSZ ENERGY
  const headerGrad = ctx.createLinearGradient(28, 22, 484, 126)
  headerGrad.addColorStop(0, '#6a389d')
  headerGrad.addColorStop(0.55, '#4b2476')
  headerGrad.addColorStop(1, '#c5963a')
  ctx.fillStyle = headerGrad
  ctx.fillRect(26, 22, 460, 108)
  ctx.strokeStyle = '#f3d078'
  ctx.lineWidth = 4
  ctx.strokeRect(28, 24, 456, 104)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff3cf'
  ctx.font = '900 42px "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('CUHKSZ 补水啦', 256, 62)
  ctx.fillStyle = '#f6d170'
  ctx.font = '700 20px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('补水啦电解质水  /  12s 无限冲刺补给', 256, 102)

  // 透明橱窗背景与内灯
  ctx.fillStyle = '#121722'
  ctx.fillRect(36, 150, 326, 360)
  const shelfLight = ctx.createLinearGradient(36, 150, 362, 510)
  shelfLight.addColorStop(0, 'rgba(220, 236, 255, 0.22)')
  shelfLight.addColorStop(0.5, 'rgba(176, 142, 236, 0.14)')
  shelfLight.addColorStop(1, 'rgba(246, 200, 110, 0.12)')
  ctx.fillStyle = shelfLight
  ctx.fillRect(42, 156, 314, 348)

  // 4 层陈列罐装饮料
  const canPalettes = [
    ['#8d4ec9', '#e9c46a', 'PURPLE'],
    ['#2a9d8f', '#d8f3dc', '补水啦'],
    ['#d97724', '#ffe8c2', 'CITRUS'],
    ['#c93b4b', '#ffd6dc', 'ECOLA']
  ]
  for (let row = 0; row < 4; row++) {
    const sy = 166 + row * 85
    const [colBody, colRim] = canPalettes[row]
    // 货架托板
    ctx.fillStyle = '#333b4a'
    ctx.fillRect(46, sy + 64, 306, 8)
    for (let col = 0; col < 5; col++) {
      const cx = 62 + col * 60
      ctx.fillStyle = colBody
      ctx.fillRect(cx, sy + 8, 36, 54)
      ctx.fillStyle = 'rgba(255,255,255,0.28)'
      ctx.fillRect(cx + 5, sy + 10, 7, 50)
      ctx.fillStyle = colRim
      ctx.fillRect(cx + 2, sy + 5, 32, 5)
      ctx.fillStyle = '#f8f5ec'
      ctx.fillRect(cx + 4, sy + 28, 28, 12)
    }
  }
  ctx.strokeStyle = '#758296'
  ctx.lineWidth = 5
  ctx.strokeRect(36, 150, 326, 360)

  // 右侧扫码与投币面板
  ctx.fillStyle = '#141821'
  ctx.fillRect(380, 156, 102, 348)
  ctx.strokeStyle = '#4e596e'
  ctx.lineWidth = 3
  ctx.strokeRect(380, 156, 102, 348)

  // LED 数码屏
  ctx.fillStyle = '#091410'
  ctx.fillRect(392, 174, 78, 42)
  ctx.fillStyle = '#6cf29c'
  ctx.font = '800 18px ui-monospace, monospace'
  ctx.fillText('FREE', 431, 195)

  // 校园卡感应区
  ctx.fillStyle = '#2d3748'
  ctx.fillRect(394, 232, 74, 74)
  ctx.strokeStyle = '#e7c56a'
  ctx.lineWidth = 2
  ctx.strokeRect(398, 236, 66, 66)
  ctx.fillStyle = '#f6d884'
  ctx.font = '700 13px "PingFang SC", sans-serif'
  ctx.fillText('校园卡', 431, 260)
  ctx.fillText('PRESS E', 431, 282)

  // 按钮矩阵
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = r === 0 ? '#a855f7' : '#d6b05c'
      ctx.fillRect(398 + c * 36, 330 + r * 30, 28, 20)
    }
  }

  // 底部取物挡板（PUSH）
  ctx.fillStyle = '#0b0d12'
  ctx.fillRect(54, 558, 304, 122)
  ctx.strokeStyle = '#667185'
  ctx.lineWidth = 4
  ctx.strokeRect(54, 558, 304, 122)
  ctx.fillStyle = '#202632'
  ctx.fillRect(72, 578, 268, 78)
  ctx.fillStyle = '#e8d7aa'
  ctx.font = '800 26px ui-monospace, monospace'
  ctx.fillText('PUSH / 按 E 取饮', 206, 617)

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeTransformedBox(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d)
  geo.translate(x, y, z)
  return geo
}

function mergeList(geos, material, name) {
  const clean = geos.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone()
    if (!c.attributes.normal) c.computeVertexNormals()
    if (!c.attributes.uv) {
      c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2))
    }
    return c
  })
  const merged = mergeGeometries(clean, false)
  for (const g of clean) g.dispose()
  for (const g of geos) g.dispose()
  if (!merged) return null
  const mesh = new THREE.Mesh(merged, material)
  mesh.name = name
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function sampleSurfaceY(world, heightAt, x, z) {
  let y = heightAt ? heightAt(x, z) : 0
  const pads = world?.stepPads
  if (!pads || !pads.length) return y
  for (const p of pads) {
    const dx = x - p.x
    const dz = z - p.z
    const lx = p.cos * dx - p.sin * dz
    const lz = p.sin * dx + p.cos * dz
    if (Math.abs(lx) <= p.hx && Math.abs(lz) <= p.hz && p.top > y) {
      y = p.top
    }
  }
  return y
}

function playVendingSound(audio) {
  try {
    const ctx = audio?.ctx || (typeof audio?.ensure === 'function' ? audio.ensure() : null)
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {})
    const now = ctx.currentTime

    // 1. 刷卡双音提示嘀嘀
    const beep = (t, freq) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(0.11, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
      osc.connect(g).connect(audio?.master || ctx.destination)
      osc.start(t)
      osc.stop(t + 0.09)
    }
    beep(now, 1046)
    beep(now + 0.075, 1318)

    // 2. 饮料罐掉落滑槽沉闷机械撞击
    const thud = ctx.createOscillator()
    const thudG = ctx.createGain()
    thud.type = 'triangle'
    thud.frequency.setValueAtTime(145, now + 0.18)
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.34)
    thudG.gain.setValueAtTime(0.0001, now + 0.18)
    thudG.gain.linearRampToValueAtTime(0.24, now + 0.195)
    thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.36)
    thud.connect(thudG).connect(audio?.master || ctx.destination)
    thud.start(now + 0.18)
    thud.stop(now + 0.38)

    // 3. 易拉罐拉环清脆开启「嗤——」气泡声
    const len = Math.floor(ctx.sampleRate * 0.28)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const fizz = ctx.createBufferSource()
    fizz.buffer = buf
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 3400
    const fizzG = ctx.createGain()
    fizzG.gain.setValueAtTime(0.0001, now + 0.38)
    fizzG.gain.linearRampToValueAtTime(0.14, now + 0.41)
    fizzG.gain.exponentialRampToValueAtTime(0.0001, now + 0.65)
    fizz.connect(hp).connect(fizzG).connect(audio?.master || ctx.destination)
    fizz.start(now + 0.38)
    fizz.stop(now + 0.67)
  } catch {
    // 静音或无音频设备时不影响游戏功能
  }
}

export function createVendingSystem({ scene, world, player, audio, ui, heightAt, spots = [] }) {
  const root = new THREE.Group()
  root.name = 'campus_vending_machines'
  scene.add(root)

  const frontTex = makeFrontAtlasTexture()
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x321c4c, roughness: 0.52, metalness: 0.22 })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd8b154, roughness: 0.36, metalness: 0.48 })
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    emissive: 0x2f1b47,
    emissiveMap: frontTex,
    emissiveIntensity: 0.58,
    roughness: 0.42,
    metalness: 0.08
  })

  const bodyGeos = []
  const trimGeos = []
  const machines = []

  // 动态掉落的 3D 易拉罐道具（共用单个小圆柱，每次购买从取物口滑出飞向玩家）
  const dropCan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.17, 14),
    new THREE.MeshStandardMaterial({
      color: 0x9b5de5,
      emissive: 0x5c2c96,
      emissiveIntensity: 0.45,
      metalness: 0.45,
      roughness: 0.28
    })
  )
  dropCan.visible = false
  dropCan.castShadow = true
  root.add(dropCan)

  for (const spot of spots) {
    const zoneId = spot.zone || 'outdoor'
    const zone = world?.zones?.[zoneId]
    const y = Number.isFinite(spot.y)
      ? spot.y
      : zoneId === 'outdoor'
        ? sampleSurfaceY(world, heightAt, spot.x, spot.z)
        : (zone?.floorY ?? 0)
    const rotY = Number.isFinite(spot.rotY) ? spot.rotY : 0

    // 机箱尺寸：宽 1.06m × 高 1.98m × 深 0.74m（背面 z=-0.37，正面 z=+0.37）
    const addLocal = (arr, w, h, d, lx, ly, lz) => {
      const g = makeTransformedBox(w, h, d, lx, ly, lz)
      g.rotateY(rotY)
      g.translate(spot.x, y, spot.z)
      arr.push(g)
    }

    addLocal(bodyGeos, 1.06, 1.96, 0.72, 0, 1.0, 0)
    // 四角底座防潮脚 + 紫金顶边饰条
    addLocal(trimGeos, 1.1, 0.06, 0.76, 0, 0.03, 0)
    addLocal(trimGeos, 1.1, 0.05, 0.76, 0, 1.98, 0)
    addLocal(trimGeos, 0.04, 1.92, 0.04, -0.52, 1.0, 0.35)
    addLocal(trimGeos, 0.04, 1.92, 0.04, 0.52, 1.0, 0.35)

    // 正面高清灯箱面板（+Z）
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.84), frontMat)
    panel.position.set(
      spot.x + Math.sin(rotY) * 0.366,
      y + 1.01,
      spot.z + Math.cos(rotY) * 0.366
    )
    panel.rotation.y = rotY
    root.add(panel)

    // 室外给机箱补一个精准碰撞盒，避免人物穿进贩卖机柜体
    if (zone && zoneId === 'outdoor') {
      zone.extraColliders = zone.extraColliders || []
      const hw = Math.abs(Math.cos(rotY)) * 0.53 + Math.abs(Math.sin(rotY)) * 0.37
      const hd = Math.abs(Math.sin(rotY)) * 0.53 + Math.abs(Math.cos(rotY)) * 0.37
      zone.extraColliders.push({
        min: new THREE.Vector3(spot.x - hw, y, spot.z - hd),
        max: new THREE.Vector3(spot.x + hw, y + 2.0, spot.z + hd)
      })
    }

    machines.push({
      id: spot.id || 'vending',
      label: spot.label || '补水啦贩卖机',
      zone: zoneId,
      x: spot.x,
      y,
      z: spot.z,
      rotY
    })
  }

  const bodyMesh = mergeList(bodyGeos, bodyMat, 'vending_cabinets')
  const trimMesh = mergeList(trimGeos, trimMat, 'vending_trims')
  if (bodyMesh) root.add(bodyMesh)
  if (trimMesh) root.add(trimMesh)

  let cooldown = 0
  let buffLeft = 0
  let canAnim = null

  function findNearby() {
    if (!player?.pos) return null
    let best = null
    let bestD2 = INTERACT_RADIUS * INTERACT_RADIUS
    for (const m of machines) {
      if (m.zone !== player.zone) continue
      const dx = player.pos.x - m.x
      const dz = player.pos.z - m.z
      const d2 = dx * dx + dz * dz
      if (d2 < bestD2) {
        bestD2 = d2
        best = m
      }
    }
    return best
  }

  function promptText() {
    const m = findNearby()
    if (!m) return ''
    if (cooldown > 0.25) return `${m.label} / 取饮中...`
    return `按 E 购买补水啦 (${m.label})`
  }

  function tryUse() {
    const m = findNearby()
    if (!m) return false
    if (cooldown > 0) {
      ui?.subtitle?.({ en: 'Dispensing drink...', zh: '饮料正在出货口滑出…' }, 0.9)
      return true
    }

    cooldown = COOLDOWN_SEC
    buffLeft = BUFF_DURATION
    if (player) {
      player.stamina = 1
      player.overheated = false
      player.regenWait = 0
    }

    playVendingSound(audio)
    ui?.subtitle?.(
      { en: 'Bushuila! Stamina full + 12s sprint boost.', zh: '畅饮补水啦！体力回满 / 12 秒无限冲刺' },
      2.2
    )

    // 易拉罐从取物口弹起落向主角手边
    const chuteX = m.x + Math.sin(m.rotY) * 0.48
    const chuteY = m.y + 0.44
    const chuteZ = m.z + Math.cos(m.rotY) * 0.48
    canAnim = {
      t: 0,
      dur: 0.72,
      startX: chuteX,
      startY: chuteY,
      startZ: chuteZ
    }
    dropCan.visible = true
    dropCan.position.set(chuteX, chuteY, chuteZ)
    return true
  }

  function update(dt) {
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt)

    if (buffLeft > 0) {
      buffLeft = Math.max(0, buffLeft - dt)
      if (player) {
        player.stamina = 1
        player.overheated = false
        player.regenWait = 0
      }
    }

    if (canAnim) {
      canAnim.t += dt
      const p = Math.min(1, canAnim.t / canAnim.dur)
      const px = player?.pos?.x ?? canAnim.startX
      const py = (player?.pos?.y ?? canAnim.startY) + 0.95
      const pz = player?.pos?.z ?? canAnim.startZ
      // 抛物线滑出并被主角接住喝掉
      const arc = Math.sin(p * Math.PI) * 0.46
      dropCan.position.set(
        THREE.MathUtils.lerp(canAnim.startX, px, p),
        THREE.MathUtils.lerp(canAnim.startY, py, p) + arc,
        THREE.MathUtils.lerp(canAnim.startZ, pz, p)
      )
      dropCan.rotation.x += dt * 11
      dropCan.rotation.z += dt * 8
      if (p >= 1) {
        canAnim = null
        dropCan.visible = false
      }
    }
  }

  function reset() {
    cooldown = 0
    buffLeft = 0
    canAnim = null
    dropCan.visible = false
  }

  function dispose() {
    frontTex.dispose()
    bodyMat.dispose()
    trimMat.dispose()
    frontMat.dispose()
    dropCan.geometry.dispose()
    dropCan.material.dispose()
    root.removeFromParent()
  }

  return {
    machines,
    promptText,
    tryUse,
    update,
    reset,
    getBuffLeft: () => buffLeft,
    dispose
  }
}
