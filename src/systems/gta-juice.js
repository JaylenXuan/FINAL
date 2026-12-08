import * as THREE from 'three'
import { Chaser } from '../npc/chaser.js'

const GTA_JUICE_STYLES = `
.aie-gta-layer { position: fixed; inset: 0; z-index: 74; pointer-events: none; color: #f7f3ea; font-family: "Arial Narrow", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif; }
.aie-gta-layer * { box-sizing: border-box; }
.aie-gta-district {
  position: absolute;
  right: 30px;
  bottom: 42px;
  max-width: min(560px, calc(100vw - 44px));
  padding: 12px 16px 13px 28px;
  text-align: right;
  text-shadow: 0 3px 0 rgba(0,0,0,.82), 0 7px 24px rgba(0,0,0,.72);
  opacity: 0;
  transform: translateX(34px) skewX(-5deg);
  transition: opacity .34s ease, transform .42s cubic-bezier(.18,.8,.22,1);
}
.aie-gta-district::before { content: ""; position: absolute; right: 0; bottom: 0; width: 0; height: 3px; background: linear-gradient(90deg, transparent, #f6e6bd); box-shadow: 0 0 12px rgba(255,230,180,.24); transition: width .45s ease .1s; }
.aie-gta-district.is-visible { opacity: 1; transform: translateX(0) skewX(-5deg); }
.aie-gta-district.is-visible::before { width: 100%; }
.aie-gta-district.is-leaving { opacity: 0; transform: translateX(20px) skewX(-5deg); }
.aie-gta-district__name { color: #f4efe4; font-size: clamp(29px, 4.1vw, 54px); font-weight: 950; font-style: italic; line-height: .94; letter-spacing: -.035em; text-transform: uppercase; }
.aie-gta-district__zh { margin-top: 10px; color: rgba(247,240,222,.82); font-size: 13px; font-weight: 650; font-style: normal; letter-spacing: .2em; }
.aie-gta-wanted-toast {
  position: fixed;
  left: 16px;
  top: 204px;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 176px;
  padding: 9px 12px;
  border: 1px solid rgba(255,255,255,.19);
  border-radius: 10px;
  background: rgba(8,12,18,.88);
  box-shadow: 0 12px 30px rgba(0,0,0,.4);
  backdrop-filter: blur(9px);
  opacity: 0;
  transform: translateX(-14px);
  transition: opacity .2s ease, transform .24s ease, top .25s ease;
}
.aie-gta-wanted-toast.is-visible { opacity: 1; transform: translateX(0); }
.aie-gta-wanted-toast.is-leaving { opacity: 0; }
.aie-gta-wanted-toast__lights { display: flex; gap: 3px; }
.aie-gta-wanted-toast__lights i { width: 7px; height: 24px; border-radius: 2px; background: #ff354d; box-shadow: 0 0 10px #ff354d; animation: aieGtaToastRed .52s steps(1) infinite; }
.aie-gta-wanted-toast__lights i + i { background: #378dff; box-shadow: 0 0 10px #378dff; animation-name: aieGtaToastBlue; }
.aie-gta-wanted-toast strong { display: block; color: #ffe8b0; font-size: 11px; letter-spacing: .12em; }
.aie-gta-wanted-toast span { display: block; margin-top: 4px; color: rgba(255,255,255,.68); font-size: 10px; }
#minimap.aie-gta-minimap-hot { overflow: visible !important; }
#minimap.aie-gta-minimap-hot::before,
#minimap.aie-gta-minimap-hot::after { content: ""; position: absolute; pointer-events: none; border-radius: 19px; }
#minimap.aie-gta-minimap-hot::before { inset: -7px; z-index: 4; border: 3px solid #ff354d; animation: aieGtaPoliceRed .56s steps(1) infinite; }
#minimap.aie-gta-minimap-hot::after { inset: -11px; z-index: 3; border: 2px solid #378dff; animation: aieGtaPoliceBlue .56s steps(1) infinite; }
.aie-gta-busted {
  position: fixed;
  inset: 0;
  z-index: 96;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #eeeae1;
  background: radial-gradient(ellipse at 50% 47%, rgba(0,0,0,.02) 18%, rgba(0,0,0,.3) 52%, rgba(0,0,0,.88) 112%);
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity .2s ease, visibility .2s;
}
.aie-gta-busted.is-active { opacity: 1; visibility: visible; }
.aie-gta-busted.is-leaving { opacity: 0; }
.aie-gta-busted__title {
  font-family: Impact, "Arial Black", "Helvetica Neue", sans-serif;
  font-size: clamp(64px, 12vw, 142px);
  font-weight: 950;
  line-height: .9;
  letter-spacing: .035em;
  color: #e8e5dd;
  -webkit-text-stroke: 2px rgba(10,10,10,.88);
  text-shadow: 0 5px 0 #333, 0 12px 34px rgba(0,0,0,.8);
  transform: scale(1.35);
  opacity: 0;
  transition: transform .22s cubic-bezier(.16,.86,.3,1), opacity .12s ease;
}
.aie-gta-busted.is-active .aie-gta-busted__title { transform: scale(1); opacity: 1; }
.aie-gta-busted__sub { margin-top: 24px; padding: 8px 17px; border-top: 1px solid rgba(255,255,255,.22); border-bottom: 1px solid rgba(255,255,255,.12); color: rgba(244,240,230,.82); font-size: 13px; font-weight: 650; letter-spacing: .16em; text-shadow: 0 2px 6px #000; }
.aie-gta-busted__sub span { margin-left: 12px; color: rgba(255,255,255,.48); font-size: 10px; letter-spacing: .24em; }
@keyframes aieGtaPoliceRed { 0%, 48% { border-color: #ff354d; box-shadow: 0 0 15px rgba(255,40,65,.9), inset 0 0 12px rgba(255,40,65,.35); } 49%, 100% { border-color: rgba(70,130,255,.26); box-shadow: 0 0 5px rgba(50,110,255,.15); } }
@keyframes aieGtaPoliceBlue { 0%, 48% { border-color: rgba(255,60,75,.18); box-shadow: none; } 49%, 100% { border-color: #378dff; box-shadow: 0 0 20px rgba(45,125,255,.88), inset 0 0 13px rgba(45,125,255,.3); } }
@keyframes aieGtaToastRed { 0%, 48% { opacity: 1; } 49%, 100% { opacity: .2; } }
@keyframes aieGtaToastBlue { 0%, 48% { opacity: .2; } 49%, 100% { opacity: 1; } }
@media (max-width: 640px) {
  .aie-gta-district { right: 18px; bottom: 32px; }
  .aie-gta-district__zh { font-size: 11px; letter-spacing: .12em; }
  .aie-gta-busted__sub { font-size: 11px; letter-spacing: .08em; }
}
@media (prefers-reduced-motion: reduce) {
  .aie-gta-district, .aie-gta-busted, .aie-gta-busted__title { transition-duration: .01ms; }
}
`

const VIOLATION_COPY = {
  lawn: { en: 'Keep off the central lawn', zh: '爱护草坪！禁止踩踏或骑入中央草坪' },
  pool_wade: { en: 'No wading in the mirror pool!', zh: '镜面水池严禁下水！通缉星级上升' },
  bicycle: { en: 'Cycling violation recorded', zh: '骑行违规已被记录' },
  bike_phone: { en: 'No phone while cycling', zh: '单手骑车看手机！通缉星级上升' },
  bike_lawn: { en: 'No cycling on the central lawn', zh: '爱护草坪！禁止踩踏或骑入中央草坪' }
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value))
}

function angleDistance(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
}

function pointInPolygon(x, z, polygon) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
  }
  return inside
}

export function createGtaJuice({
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
  layout,
  heightAt,
  bicycle,
  checkin
} = {}) {
  const landmarks = layout?.LANDMARKS || {}
  const districts = landmarks.DISTRICTS || []
  const checkinSpots = landmarks.CHECKINS || []
  const lawn = landmarks.LAWN_FORBIDDEN
  const mirrorPoolPoly = landmarks.MIRROR_POOL?.expandedPoly || null
  const avenue = landmarks.AVENUE
  let elapsed = 0
  let currentDistrict = null
  let districtAge = Infinity
  const districtLastShown = new Map()
  let lawnTime = 0
  let lawnArmed = true
  let poolTime = 0
  let poolArmed = true
  let indoorTime = 0
  let wantedAge = Infinity
  let busted = null
  let canvasRestoreTimer = 0
  let savedCanvasTransition = ''
  let guardChaser = null
  let guardDeployed = false
  let patrolBikeAnnounced = false
  let patrolBellTimer = 0
  let checkedSpots = new Set()
  let lastCheckinDone = 0
  let manualWaypoint = null
  let waypointSuppressed = false
  let activeWaypointId = null

  const style = document.createElement('style')
  style.dataset.aieGtaJuice = ''
  style.textContent = GTA_JUICE_STYLES
  document.head.appendChild(style)

  const root = document.createElement('div')
  root.className = 'aie-gta-layer'
  root.innerHTML = `
    <div class="aie-gta-district" role="status" aria-live="polite">
      <div class="aie-gta-district__name" data-district-name></div>
      <div class="aie-gta-district__zh" data-district-zh></div>
    </div>
  `
  document.body.appendChild(root)
  const districtEl = root.querySelector('.aie-gta-district')

  const wantedEl = document.createElement('div')
  wantedEl.className = 'aie-gta-wanted-toast'
  wantedEl.innerHTML = `
    <div class="aie-gta-wanted-toast__lights"><i></i><i></i></div>
    <div><strong data-wanted-title></strong><span data-wanted-copy></span></div>
  `
  document.body.appendChild(wantedEl)

  const bustedEl = document.createElement('div')
  bustedEl.className = 'aie-gta-busted'
  bustedEl.innerHTML = `
    <div class="aie-gta-busted__title">BUSTED</div>
    <div class="aie-gta-busted__sub">已被教务处登记<span>DETAINED</span></div>
  `
  document.body.appendChild(bustedEl)

  /* Two meshes, each forced through in a single transparent draw call. */
  const waypoint = new THREE.Group()
  waypoint.name = 'gta_golden_waypoint'
  waypoint.visible = false
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 1 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uStrength;
      void main() {
        float verticalFade = sin(vUv.y * 3.14159265);
        float shimmer = 0.82 + 0.18 * sin(vUv.y * 34.0 - uTime * 3.2);
        float alpha = 0.25 * verticalFade * shimmer * uStrength;
        gl_FragColor = vec4(1.0, 0.66, 0.12, alpha);
      }
    `
  })
  beamMaterial.forceSinglePass = true
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 18, 24, 1, true), beamMaterial)
  beam.position.y = 9
  beam.frustumCulled = false
  beam.renderOrder = 3
  waypoint.add(beam)

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xffc52e,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  })
  ringMaterial.forceSinglePass = true
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.08, 48), ringMaterial)
  groundRing.rotation.x = -Math.PI / 2
  groundRing.position.y = 0.065
  groundRing.renderOrder = 4
  waypoint.add(groundRing)
  scene.add(waypoint)

  function groundY(x, z) {
    try { return (heightAt?.(x, z) || 0) + 0.025 } catch { return 0.025 }
  }

  function showDistrict(district) {
    districtEl.querySelector('[data-district-name]').textContent = district.name
    districtEl.querySelector('[data-district-zh]').textContent = district.zh
    districtAge = 0
    districtEl.classList.remove('is-visible', 'is-leaving')
    void districtEl.offsetWidth
    districtEl.classList.add('is-visible')
  }

  function districtAtPlayer() {
    if (player?.zone !== 'outdoor' || !player.pos) return null
    for (const district of districts) {
      const dx = player.pos.x - district.x
      const dz = player.pos.z - district.z
      if (dx * dx + dz * dz <= district.radius * district.radius) return district
    }
    return null
  }

  function updateDistrict(dt) {
    const district = districtAtPlayer()
    const id = district?.id || null
    if (id !== currentDistrict) {
      currentDistrict = id
      if (district && elapsed - (districtLastShown.get(id) ?? -Infinity) >= 8) {
        districtLastShown.set(id, elapsed)
        showDistrict(district)
      }
    }
    if (districtAge < 4) {
      districtAge += dt
      if (districtAge >= 3.2) districtEl.classList.add('is-leaving')
      if (districtAge >= 3.75) districtEl.classList.remove('is-visible')
    }
  }

  function showWanted(stars) {
    wantedEl.querySelector('[data-wanted-title]').textContent = `WANTED LEVEL ${stars}`
    wantedEl.querySelector('[data-wanted-copy]').textContent = stars >= 3 ? '通缉升级，保安正在包抄' : `通缉升级 ${stars} 星`
    wantedAge = 0
    wantedEl.classList.remove('is-visible', 'is-leaving')
    void wantedEl.offsetWidth
    wantedEl.classList.add('is-visible')
  }

  function updateWantedUi(dt) {
    const stars = Math.max(0, Math.min(3, bits?.stars || 0))
    minimap?.el?.classList.toggle('aie-gta-minimap-hot', stars >= 2)
    if (minimap?.el) {
      const rect = minimap.el.getBoundingClientRect()
      wantedEl.style.left = `${rect.left}px`
      wantedEl.style.top = `${rect.bottom + 12}px`
    }
    if (wantedAge < 3.3) {
      wantedAge += dt
      if (wantedAge >= 2.65) wantedEl.classList.add('is-leaving')
      if (wantedAge >= 3.1) wantedEl.classList.remove('is-visible')
    }
  }

  function collidersAtSpawn() {
    const zone = world?.zones?.outdoor
    const boxes = [
      ...(zone?.extraColliders || []),
      ...(zone?.treeColliders || [])
    ]
    if (!zone?.polyColliders?.length) {
      boxes.push(...(zone?.colliders || []), ...(world?.buildings || []))
    }
    return boxes
  }

  function spawnPointFree(pos, radius = 0.42, avoidPos = null, minAvoidDist = 0) {
    const zone = world?.zones?.outdoor
    const bounds = zone?.bounds
    if (bounds && (pos.x < bounds.min.x + radius || pos.x > bounds.max.x - radius || pos.z < bounds.min.z + radius || pos.z > bounds.max.z - radius)) return false
    if (player?.pos && Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) < 5) return false
    if (avoidPos && minAvoidDist > 0 && Math.hypot(pos.x - avoidPos.x, pos.z - avoidPos.z) < minAvoidDist) return false
    for (const box of collidersAtSpawn()) {
      if (pos.x > box.min.x - radius && pos.x < box.max.x + radius && pos.z > box.min.z - radius && pos.z < box.max.z + radius) return false
    }
    for (const item of zone?.polyColliders || []) {
      const box = item.bbox
      if (!box || (pos.x > box.minX - radius && pos.x < box.maxX + radius && pos.z > box.minZ - radius && pos.z < box.maxZ + radius)) {
        if (item.poly && pointInPolygon(pos.x, pos.z, item.poly)) return false
      }
    }
    return true
  }

  function pushOutOfColliders(pos, radius = 0.42) {
    const boxes = collidersAtSpawn()
    for (let pass = 0; pass < 3; pass++) {
      for (const box of boxes) {
        const cx = Math.max(box.min.x, Math.min(pos.x, box.max.x))
        const cz = Math.max(box.min.z, Math.min(pos.z, box.max.z))
        let dx = pos.x - cx
        let dz = pos.z - cz
        const d2 = dx * dx + dz * dz
        if (d2 >= radius * radius) continue
        if (d2 < 0.000001) {
          const choices = [
            { d: Math.abs(pos.x - box.min.x), axis: 'x', value: box.min.x - radius },
            { d: Math.abs(box.max.x - pos.x), axis: 'x', value: box.max.x + radius },
            { d: Math.abs(pos.z - box.min.z), axis: 'z', value: box.min.z - radius },
            { d: Math.abs(box.max.z - pos.z), axis: 'z', value: box.max.z + radius }
          ].sort((a, b) => a.d - b.d)
          pos[choices[0].axis] = choices[0].value
        } else {
          const distance = Math.sqrt(d2)
          dx /= distance
          dz /= distance
          pos.x += dx * (radius - distance)
          pos.z += dz * (radius - distance)
        }
      }
    }
    return pos
  }

  function safeSpawnAround(distance, preferredAngle, visibilityPenalty = 16, avoidPos = null, minAvoidDist = 0) {
    let best = null
    let bestScore = Infinity
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * Math.PI * 2
      const candidate = new THREE.Vector3(
        player.pos.x + Math.sin(angle) * distance,
        0,
        player.pos.z + Math.cos(angle) * distance
      )
      if (!spawnPointFree(candidate, 0.42, avoidPos, minAvoidDist)) continue
      let score = angleDistance(angle, preferredAngle)
      if (camera) {
        const projected = new THREE.Vector3(candidate.x, groundY(candidate.x, candidate.z) + 1, candidate.z).project(camera)
        const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1.06 && Math.abs(projected.y) < 1.06
        if (visible) score += visibilityPenalty
      }
      if (score < bestScore) {
        bestScore = score
        best = candidate
      }
    }
    if (best) return best
    const fallback = new THREE.Vector3(
      player.pos.x + Math.sin(preferredAngle) * distance,
      0,
      player.pos.z + Math.cos(preferredAngle) * distance
    )
    return pushOutOfColliders(fallback)
  }

  function wantedSpeed(stars) {
    return stars >= 3 ? 5.6 : stars === 2 ? 5.1 : 4.6
  }

  function startPrimaryChase() {
    if (!chaser || player?.zone !== 'outdoor') return
    const from = safeSpawnAround(16, player.yaw || 0, 24)
    chaser.spawn('principal', 'outdoor', from)
    chaser.speed = wantedSpeed(bits?.stars || 1)
    bits?.setPhase?.('phone_walk', 'chase')
    bits?.timers?.set?.('phone_walk', 0)
    if (bits) bits.fleeTimer = 0
    try { audio?.alarm?.() } catch { /* 音频反馈不阻断追捕 */ }
  }

  function spawnGuard() {
    if (guardDeployed || guardChaser?.active || player?.zone !== 'outdoor' || !chaser?.active) return
    // 从校长的另一侧/侧前方包抄刷出，至少与校长相隔 9m，避免双人叠在一起出生
    const chaserAngle = Math.atan2(chaser.pos.x - player.pos.x, chaser.pos.z - player.pos.z)
    const flankAngle = chaserAngle + Math.PI * 0.68
    const from = safeSpawnAround(15, flankAngle, 4, chaser.pos, 9)
    pushOutOfColliders(from)
    if (!guardChaser) guardChaser = new Chaser(scene, world, camera)
    guardChaser.onCapture = () => bits?.onCaught?.('phone_walk')
    guardChaser.onTimeout = () => {
      guardDeployed = false
    }
    guardChaser.spawn('guard', 'outdoor', from)
    guardChaser.setPatrolBike(true)
    guardChaser.speed = Boolean(bicycle?.isRiding?.()) ? 8.8 : 6.0
    guardDeployed = true
    try { audio?.patrolBell?.() } catch { /* ignore */ }
    ui?.subtitle?.({ en: 'Campus security dispatched on patrol bike!', zh: '保卫处已骑巡逻单车增援包抄！' }, 2.4)
  }

  function notifyViolation(reason = 'violation', addStars = 1) {
    const amount = Number.isFinite(addStars) ? Math.max(0, Math.floor(addStars)) : 1
    if (bits?.addStar && amount > 0) bits.addStar(amount)
    else if (bits && amount > 0) bits.stars = Math.min(3, (bits.stars || 0) + amount)
    const stars = Math.max(0, Math.min(3, bits?.stars || 0))
    const copy = VIOLATION_COPY[reason] || (String(reason).includes('lawn') ? VIOLATION_COPY.lawn : { en: 'Campus violation recorded', zh: '校园违规已被记录' })
    ui?.subtitle?.(copy, 2.3)
    showWanted(stars)
    if (!chaser?.active && player?.zone === 'outdoor' && stars > 0) startPrimaryChase()
    // 只有援兵尚未在场时才允许重新部署，绝不把正在追人的保安强行瞬移重置
    if (stars >= 3 && !guardChaser?.active) guardDeployed = false
    return stars
  }

  function updateWanted(dt, opts = null) {
    const canChase = opts?.canChase ?? true
    const simDt = opts?.simDt ?? dt
    const stars = Math.max(0, Math.min(3, bits?.stars || 0))
    const playerOnBike = Boolean(bicycle?.isRiding?.())
    if (chaser && !busted) {
      const mountPrimary = Boolean(chaser.active && playerOnBike)
      if (mountPrimary && !chaser.onPatrolBike) {
        chaser.setPatrolBike(true)
        if (!patrolBikeAnnounced) {
          patrolBikeAnnounced = true
          try { audio?.patrolBell?.() } catch { /* ignore */ }
          ui?.subtitle?.({ en: 'Security mounted a patrol bicycle!', zh: '保卫处已骑巡逻单车追捕！' }, 2.3)
        }
      } else if (!mountPrimary && chaser.onPatrolBike) {
        chaser.setPatrolBike(false)
      }
      chaser.speed = mountPrimary ? Math.max(wantedSpeed(stars), 8.2) : wantedSpeed(stars)
    }
    if (!chaser?.active) patrolBikeAnnounced = false

    if (stars < 3 || !chaser?.active) {
      if (guardChaser?.active && !busted) guardChaser.despawn()
      if (!busted) guardDeployed = false
    } else if (canChase && chaser?.active && player?.zone === 'outdoor') {
      spawnGuard()
    }

    if (player?.zone !== 'outdoor' && (chaser?.active || guardChaser?.active)) indoorTime += dt
    else indoorTime = 0

    if (indoorTime >= 2) {
      chaser?.abandon?.()
      guardChaser?.despawn?.()
      guardDeployed = false
      patrolBikeAnnounced = false
      indoorTime = 0
      if (bits) bits.fleeTimer = 0
      bits?.setPhase?.('phone_walk', 'idle')
      bits?.timers?.set?.('phone_walk', 0)
    }

    if (canChase && guardChaser?.active && stars >= 3 && !busted) {
      guardChaser.setPatrolBike(true)
      guardChaser.speed = playerOnBike ? 8.8 : 6.0
      guardChaser.update(simDt, player.pos, player.zone, {
        peers: chaser?.active ? [chaser] : [],
        targetVel: player.vel,
        onBike: playerOnBike
      })
    }

    // 骑巡逻单车的保安靠近 22m 内时每隔 2.6 秒响起急促车铃
    const anyBikeGuard =
      (chaser?.active && chaser.onPatrolBike && Math.hypot(chaser.pos.x - player.pos.x, chaser.pos.z - player.pos.z) < 22) ||
      (guardChaser?.active && guardChaser.onPatrolBike && Math.hypot(guardChaser.pos.x - player.pos.x, guardChaser.pos.z - player.pos.z) < 22)
    if (canChase && anyBikeGuard && !busted) {
      patrolBellTimer += dt
      if (patrolBellTimer >= 2.6) {
        patrolBellTimer = 0
        try { audio?.patrolBell?.() } catch { /* ignore */ }
      }
    } else {
      patrolBellTimer = 1.8
    }
  }

  function updateLawn(dt) {
    if (!lawn || !avenue || player?.zone !== 'outdoor' || !player.pos) {
      lawnTime = 0
      lawnArmed = true
      return
    }
    const dx = player.pos.x - avenue.center.x
    const dz = player.pos.z - avenue.center.z
    const cosine = Math.cos(avenue.rotY)
    const sine = Math.sin(avenue.rotY)
    const lx = cosine * dx - sine * dz
    const lz = sine * dx + cosine * dz
    const inside = lx >= lawn.lx0 && lx <= lawn.lx1 && lz >= lawn.lz0 && lz <= lawn.lz1
    if (!inside) {
      lawnTime = 0
      lawnArmed = true
      return
    }
    if (!lawnArmed) return
    lawnTime += dt
    if (lawnTime >= 2.2) {
      lawnArmed = false
      lawnTime = 0
      notifyViolation('lawn', 1)
    }
  }

  function updatePoolWade(dt) {
    if (!mirrorPoolPoly || player?.zone !== 'outdoor' || !player.pos) {
      poolTime = 0
      poolArmed = true
      return
    }
    const inside = pointInPolygon(player.pos.x, player.pos.z, mirrorPoolPoly)
    if (!inside) {
      poolTime = 0
      poolArmed = true
      return
    }
    if (!poolArmed) return
    poolTime += dt
    if (poolTime >= 0.8) {
      poolArmed = false
      poolTime = 0
      try { audio?.land?.(0.55) } catch { /* ignore */ }
      notifyViolation('pool_wade', 1)
    }
  }

  function playBustedImpact() {
    try {
      if (typeof audio?.bustedGta === 'function') {
        audio.bustedGta()
      } else {
        audio?.thud?.()
        audio?.tone?.(72, 0.52, 'sine', 0.62, 34)
        audio?.tone?.(146, 0.18, 'sawtooth', 0.11, 54)
      }
    } catch {
      // 无音频设备时仍保留完整视觉演出。
    }
  }

  let canvasGrayscaleHeld = false

  function applyBustedGrayscale() {
    const canvas = document.querySelector('#app canvas') || document.querySelector('canvas')
    if (canvas) {
      if (!canvasGrayscaleHeld) savedCanvasTransition = canvas.style.transition
      canvas.style.transition = savedCanvasTransition ? `${savedCanvasTransition}, filter .18s ease` : 'filter .18s ease'
      canvas.style.filter = 'grayscale(1) contrast(1.42) brightness(.66)'
    }
    canvasRestoreTimer = 0
    canvasGrayscaleHeld = true
  }

  function restoreCanvasFilter(fadeSec = 0.9) {
    if (!canvasGrayscaleHeld) return
    canvasGrayscaleHeld = false
    const canvas = document.querySelector('#app canvas') || document.querySelector('canvas')
    if (canvas) {
      const dur = Math.max(0.18, Number(fadeSec) || 0.9)
      canvas.style.transition = savedCanvasTransition
        ? `${savedCanvasTransition}, filter ${dur}s ease-out`
        : `filter ${dur}s ease-out`
      canvas.style.filter = ''
      canvasRestoreTimer = dur + 0.08
    } else {
      canvasRestoreTimer = 0
    }
  }

  function finishBusted(callCallback = true) {
    if (!busted) return
    const callback = busted.onDone
    busted = null
    bustedEl.classList.remove('is-active', 'is-leaving')
    // 正常进入选点重生流程时保持黑白滤镜，直到重生完成后再由主流程平滑恢复彩色；强制取消时立刻清除。
    if (!callCallback) restoreCanvasFilter(0.2)
    if (callCallback && typeof callback === 'function') callback()
  }

  function triggerBusted(onDone) {
    if (busted) return
    applyBustedGrayscale()
    districtEl.classList.remove('is-visible')
    districtAge = Infinity
    busted = { age: 0, onDone }
    bustedEl.classList.remove('is-active', 'is-leaving')
    void bustedEl.offsetWidth
    bustedEl.classList.add('is-active')
    playBustedImpact()
  }

  function updateBusted(dt) {
    if (canvasRestoreTimer > 0) {
      canvasRestoreTimer -= dt
      if (canvasRestoreTimer <= 0) {
        const canvas = document.querySelector('#app canvas') || document.querySelector('canvas')
        if (canvas) canvas.style.transition = savedCanvasTransition
      }
    }
    if (!busted) return false
    busted.age += dt
    if (busted.age >= 2.45) bustedEl.classList.add('is-leaving')
    if (busted.age >= 2.8) finishBusted(true)
    return true
  }

  function syncCheckinProgress() {
    let progress = checkin?.getProgress?.() || null
    if (!progress && typeof checkin?.getCount === 'function') {
      const done = checkin.getCount()
      const total = checkinSpots.length
      progress = { done, total, complete: total > 0 && done >= total }
    }
    if (!progress) return null
    if (progress.done < lastCheckinDone) {
      checkedSpots.clear()
      activeWaypointId = null
    }
    if (progress.done > lastCheckinDone) {
      let nearest = null
      let nearestDistance = Infinity
      for (const spot of checkinSpots) {
        if (checkedSpots.has(spot.id)) continue
        const distance = Math.hypot(player.pos.x - spot.x, player.pos.z - spot.z)
        const triggerRadius = (spot.radius || 4) + 3
        if (distance <= triggerRadius && distance < nearestDistance) {
          nearest = spot
          nearestDistance = distance
        }
      }
      if (nearest) checkedSpots.add(nearest.id)
      activeWaypointId = null
    }
    lastCheckinDone = progress.done
    return progress
  }

  function nearestAutoWaypoint(progress) {
    if (progress?.complete) return null
    let nearest = null
    let nearestDistance = Infinity
    for (const spot of checkinSpots) {
      if (checkedSpots.has(spot.id)) continue
      const distance = Math.hypot(player.pos.x - spot.x, player.pos.z - spot.z)
      if (distance < nearestDistance) {
        nearest = spot
        nearestDistance = distance
      }
    }
    return nearest
  }

  function updateWaypoint(dt, progress) {
    const target = manualWaypoint || (!waypointSuppressed && player?.zone === 'outdoor' ? nearestAutoWaypoint(progress) : null)
    if (!target || player?.zone !== 'outdoor') {
      waypoint.visible = false
      return
    }
    const id = manualWaypoint ? 'manual' : target.id
    if (id !== activeWaypointId) {
      activeWaypointId = id
      waypoint.position.set(target.x, groundY(target.x, target.z), target.z)
      waypoint.userData.label = manualWaypoint?.label || target.title || target.subtitle || ''
    }
    const distance = Math.hypot(player.pos.x - target.x, player.pos.z - target.z)
    const strength = distance <= 5 ? 0 : clamp01((distance - 5) / 4)
    waypoint.visible = strength > 0.01
    if (!waypoint.visible) return
    beamMaterial.uniforms.uTime.value = elapsed
    beamMaterial.uniforms.uStrength.value = strength
    ringMaterial.opacity = 0.68 * strength
    groundRing.rotation.z += dt * 0.62
    const pulse = 1 + Math.sin(elapsed * 2.8) * 0.085
    groundRing.scale.setScalar(pulse)
  }

  function setWaypoint(pos, label = '') {
    if (!pos) return clearWaypoint()
    const x = Array.isArray(pos) ? Number(pos[0]) : Number(pos.x)
    const z = Array.isArray(pos) ? Number(pos[2]) : Number(pos.z)
    if (!Number.isFinite(x) || !Number.isFinite(z)) return
    manualWaypoint = { x, z, label }
    waypointSuppressed = false
    activeWaypointId = null
  }

  function clearWaypoint() {
    manualWaypoint = null
    waypointSuppressed = true
    activeWaypointId = null
    waypoint.visible = false
  }

  function clearWanted() {
    finishBusted(false)
    canvasGrayscaleHeld = false
    const canvas = document.querySelector('#app canvas') || document.querySelector('canvas')
    if (canvas) {
      canvas.style.filter = ''
      canvas.style.transition = savedCanvasTransition
    }
    canvasRestoreTimer = 0
    wantedAge = Infinity
    wantedEl.classList.remove('is-visible', 'is-leaving')
    minimap?.el?.classList.remove('aie-gta-minimap-hot')
    lawnTime = 0
    lawnArmed = true
    poolTime = 0
    poolArmed = true
    indoorTime = 0
    guardChaser?.despawn?.()
    guardDeployed = false
    chaser?.despawn?.()
    if (chaser) chaser.speed = 3.6
    if (bits) bits.stars = 0
  }

  function reset() {
    clearWanted()
    districtAge = Infinity
    districtEl.classList.remove('is-visible', 'is-leaving')
    districtLastShown.clear()
    currentDistrict = null
    checkedSpots = new Set()
    lastCheckinDone = 0
    manualWaypoint = null
    waypointSuppressed = false
    activeWaypointId = null
    waypoint.visible = false
    void rig
    void bicycle
  }

  function holdGuardAt(x, z, lookX, lookZ) {
    if (guardChaser?.active) guardChaser.holdAt(x, z, lookX, lookZ)
  }

  function despawnGuard() {
    guardChaser?.despawn?.()
    guardDeployed = false
  }

  function clearViolationTimers() {
    lawnTime = 0
    lawnArmed = true
    poolTime = 0
    poolArmed = true
    indoorTime = 0
  }

  function update(dt, opts = null) {
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0
    elapsed += delta
    const bustedWasActive = updateBusted(delta)
    updateWantedUi(delta)
    if (bustedWasActive) return
    updateDistrict(delta)
    if (opts?.canChase !== false) {
      updateLawn(delta)
      updatePoolWade(delta)
    }
    updateWanted(delta, opts)
    const progress = syncCheckinProgress()
    updateWaypoint(delta, progress)
  }

  return {
    update,
    triggerBusted,
    applyBustedGrayscale,
    restoreCanvasFilter,
    isBustedActive: () => !!busted,
    notifyViolation,
    setWaypoint,
    clearWaypoint,
    getGuardChaser: () => guardChaser,
    getActivePeers: () => (guardChaser?.active ? [guardChaser] : []),
    holdGuardAt,
    despawnGuard,
    clearViolationTimers,
    clearWanted,
    reset
  }
}
