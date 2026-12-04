/**
 * 任务 6-1：校园环境氛围音系统
 *
 * 100% 离线程序化合成，不加载任何音频文件，也不发起网络请求。
 * AudioContext 只在首次用户手势（pointerdown / keydown）后创建，页面加载阶段保持静默。
 *
 * 声景：
 *   outdoor：低通粉红噪声风底，双 LFO 缓慢呼吸；偶尔远处蝉鸣与轻鸟鸣脉冲。
 *   indoor ：低通白噪声加极弱低频嗡鸣，模拟走廊空调与大厅空气感；风与虫鸣完全让位。
 *
 * 避让：电台开启、BUSTED 慢镜（paused）、拍照定格（paused 或 photoActive）或手动静音时，
 *       主增益 0.35s 淡出到 0；恢复后 0.6s 淡入。
 */

const FADE_OUT = 0.35
const FADE_IN = 0.6
const SCENE_FADE = 1.1
const OUTDOOR_LEVEL = 0.19
const INDOOR_LEVEL = 0.11
const WIND_CUTOFF = 520
const WIND_LEVEL = 0.85

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

function rampGain(param, target, duration, now) {
  try {
    param.cancelScheduledValues(now)
    const current = Number.isFinite(param.value) ? param.value : 0
    param.setValueAtTime(current, now)
    param.linearRampToValueAtTime(target, now + duration)
  } catch {
    // 节点已断开时忽略自动化异常
  }
}

// 首尾做短交叉淡化，循环点不会出现咔哒声
function makeLoopNoise(ctx, seconds, pink) {
  const rate = ctx.sampleRate
  const length = Math.max(1, Math.floor(rate * seconds))
  const fade = Math.min(2048, Math.max(1, Math.floor(rate * 0.045)))
  const raw = ctx.createBuffer(1, length + fade, rate)
  const data = raw.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0

  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    if (!pink) {
      data[i] = white * 0.6
      continue
    }
    b0 = 0.99886 * b0 + white * 0.0555179
    b1 = 0.99332 * b1 + white * 0.0750759
    b2 = 0.969 * b2 + white * 0.153852
    b3 = 0.8665 * b3 + white * 0.3104856
    b4 = 0.55 * b4 + white * 0.5329522
    b5 = -0.7616 * b5 - white * 0.016898
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
    b6 = white * 0.115926
  }

  for (let i = 0; i < fade; i++) {
    const mix = i / fade
    data[i] = data[i] * mix + data[length + i] * (1 - mix)
  }

  const buffer = ctx.createBuffer(1, length, rate)
  buffer.getChannelData(0).set(data.subarray(0, length))
  return buffer
}

function makeChirpNoise(ctx) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.7))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

export function createAmbienceSystem({ audio } = {}) {
  let disposed = false
  let unlocked = false
  let failed = false
  let ctx = null
  let ownedCtx = null
  let destination = null

  let muted = false
  let scene = null
  let boost = 0
  let masterKey = null
  let nextCicada = 0
  let nextBird = 0

  const state = {
    zone: 'outdoor',
    radioActive: false,
    paused: false,
    photo: false,
    speed: 0
  }

  const nodes = new Set()
  const sources = new Set()

  let master = null
  let outdoorBus = null
  let indoorBus = null
  let critterBus = null
  let windLowpass = null
  let windLevel = null
  let chirpBuffer = null

  function keep(node, isSource = false) {
    nodes.add(node)
    if (isSource) sources.add(node)
    return node
  }

  function getContext() {
    if (ctx) return ctx
    try {
      const shared = audio?.ctx || (typeof audio?.ensure === 'function' ? audio.ensure() : null)
      if (shared && shared.state !== 'closed') {
        ctx = shared
        destination = audio?.master || shared.destination
        return ctx
      }
    } catch {
      // 共享音频不可用时退回独立上下文
    }
    try {
      if (typeof window === 'undefined') return null
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return null
      ownedCtx = new AudioContextClass()
      ctx = ownedCtx
      destination = ctx.destination
      return ctx
    } catch {
      return null
    }
  }

  function resumeContext() {
    try {
      if (ctx && ctx.state === 'suspended') ctx.resume()?.catch?.(() => {})
    } catch {
      // 浏览器拒绝时等待下一次手势
    }
  }

  function stopAll() {
    for (const source of sources) {
      try {
        source.onended = null
        source.stop()
      } catch {
        // 已自然结束或尚未启动
      }
    }
    sources.clear()
    for (const node of nodes) {
      try { node.disconnect() } catch { /* 已断开 */ }
    }
    nodes.clear()
    master = null
    outdoorBus = null
    indoorBus = null
    critterBus = null
    windLowpass = null
    windLevel = null
    chirpBuffer = null
  }

  function buildGraph() {
    master = keep(ctx.createGain())
    master.gain.value = 0
    master.connect(destination)

    outdoorBus = keep(ctx.createGain())
    outdoorBus.gain.value = 0
    outdoorBus.connect(master)

    indoorBus = keep(ctx.createGain())
    indoorBus.gain.value = 0
    indoorBus.connect(master)

    critterBus = keep(ctx.createGain())
    critterBus.gain.value = 0.85
    critterBus.connect(outdoorBus)

    // 室外风：低通粉红噪声，两个慢速 LFO 叠加出呼吸感
    const windNoise = keep(ctx.createBufferSource(), true)
    windNoise.buffer = makeLoopNoise(ctx, 5, true)
    windNoise.loop = true

    windLowpass = keep(ctx.createBiquadFilter())
    windLowpass.type = 'lowpass'
    windLowpass.frequency.value = WIND_CUTOFF
    windLowpass.Q.value = 0.4

    const breath = keep(ctx.createGain())
    breath.gain.value = 0.62

    windLevel = keep(ctx.createGain())
    windLevel.gain.value = WIND_LEVEL

    windNoise.connect(windLowpass).connect(breath).connect(windLevel).connect(outdoorBus)

    const lfoSlow = keep(ctx.createOscillator(), true)
    lfoSlow.type = 'sine'
    lfoSlow.frequency.value = 0.055
    const lfoSlowDepth = keep(ctx.createGain())
    lfoSlowDepth.gain.value = 0.22
    lfoSlow.connect(lfoSlowDepth).connect(breath.gain)

    const lfoFast = keep(ctx.createOscillator(), true)
    lfoFast.type = 'sine'
    lfoFast.frequency.value = 0.13
    const lfoFastDepth = keep(ctx.createGain())
    lfoFastDepth.gain.value = 0.07
    lfoFast.connect(lfoFastDepth).connect(breath.gain)

    // 室内空气：低通白噪声加一层几乎听不见的低频嗡鸣
    const roomNoise = keep(ctx.createBufferSource(), true)
    roomNoise.buffer = makeLoopNoise(ctx, 5, false)
    roomNoise.loop = true

    const roomLowpass = keep(ctx.createBiquadFilter())
    roomLowpass.type = 'lowpass'
    roomLowpass.frequency.value = 190
    roomLowpass.Q.value = 0.3

    const indoorLevel = keep(ctx.createGain())
    indoorLevel.gain.value = 0.38
    roomNoise.connect(roomLowpass).connect(indoorLevel).connect(indoorBus)

    const hum = keep(ctx.createOscillator(), true)
    hum.type = 'sine'
    hum.frequency.value = 53
    const humGain = keep(ctx.createGain())
    humGain.gain.value = 0.05
    hum.connect(humGain).connect(indoorLevel)

    chirpBuffer = makeChirpNoise(ctx)

    for (const source of sources) source.start()
  }

  function releasePulse(source, chain) {
    source.onended = () => {
      try { source.disconnect() } catch { /* 已断开 */ }
      for (const node of chain) {
        try { node.disconnect() } catch { /* 已断开 */ }
        nodes.delete(node)
        sources.delete(node)
      }
      sources.delete(source)
      nodes.delete(source)
    }
  }

  function spawnCicada(time) {
    if (!ctx || !critterBus || !chirpBuffer) return
    // 真实龙岗远处夏日蝉鸣：1.1-2.0s 轻柔高带通噪声 + 16-22Hz 轻微振幅颤音，缓入缓出绝不刺耳
    const duration = randomBetween(1.15, 2.05)
    const center = randomBetween(4300, 5400)
    const source = keep(ctx.createBufferSource(), true)
    source.buffer = chirpBuffer
    source.loop = true

    const highpass = keep(ctx.createBiquadFilter())
    highpass.type = 'highpass'
    highpass.frequency.value = 3000

    const bandpass = keep(ctx.createBiquadFilter())
    bandpass.type = 'bandpass'
    bandpass.frequency.value = center
    bandpass.Q.value = 4.6

    const shimmerGain = keep(ctx.createGain())
    shimmerGain.gain.value = 0.72
    const tremolo = keep(ctx.createOscillator(), true)
    tremolo.type = 'sine'
    tremolo.frequency.value = randomBetween(16, 22)
    const tremoloDepth = keep(ctx.createGain())
    tremoloDepth.gain.value = 0.24
    tremolo.connect(tremoloDepth).connect(shimmerGain.gain)

    const env = keep(ctx.createGain())
    const peak = randomBetween(0.018, 0.03)
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(peak, time + 0.28)
    env.gain.setValueAtTime(peak * 0.92, time + duration - 0.45)
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    source.connect(highpass).connect(bandpass).connect(shimmerGain).connect(env).connect(critterBus)
    releasePulse(source, [highpass, bandpass, shimmerGain, tremolo, tremoloDepth, env])
    tremolo.start(time)
    tremolo.stop(time + duration + 0.04)
    source.start(time, randomBetween(0, 0.3))
    source.stop(time + duration + 0.03)
  }

  function spawnBird(time) {
    if (!ctx || !critterBus) return
    const chirps = 2 + Math.floor(Math.random() * 2)
    const base = randomBetween(2100, 3000)
    for (let i = 0; i < chirps; i++) {
      const start = time + i * randomBetween(0.13, 0.22)
      const duration = randomBetween(0.06, 0.11)
      const osc = keep(ctx.createOscillator(), true)
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(base, start)
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, start + duration * 0.45)
      osc.frequency.exponentialRampToValueAtTime(base * 0.82, start + duration)
      const bandpass = keep(ctx.createBiquadFilter())
      bandpass.type = 'bandpass'
      bandpass.frequency.value = 2800
      bandpass.Q.value = 1.2
      const lowpass = keep(ctx.createBiquadFilter())
      lowpass.type = 'lowpass'
      lowpass.frequency.value = 5200
      const gain = keep(ctx.createGain())
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.linearRampToValueAtTime(randomBetween(0.022, 0.035), start + duration * 0.3)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(bandpass).connect(lowpass).connect(gain).connect(critterBus)
      releasePulse(osc, [bandpass, lowpass, gain])
      osc.start(start)
      osc.stop(start + duration + 0.01)
    }
  }

  function isDucked() {
    return muted || state.radioActive || state.paused || state.photo
  }

  function applyMaster() {
    if (!unlocked || !ctx || !master) return
    const key = `${isDucked() ? 'duck' : 'open'}|${scene === 'indoor' ? 'indoor' : 'outdoor'}`
    if (key === masterKey) return
    masterKey = key
    const ducking = isDucked()
    const target = ducking ? 0 : (scene === 'indoor' ? INDOOR_LEVEL : OUTDOOR_LEVEL)
    rampGain(master.gain, target, ducking ? FADE_OUT : FADE_IN, ctx.currentTime)
  }

  function syncScene() {
    const nextScene = state.zone === 'outdoor' ? 'outdoor' : 'indoor'
    if (nextScene === scene) return
    scene = nextScene
    if (!unlocked || !ctx || !outdoorBus || !indoorBus) return
    const now = ctx.currentTime
    rampGain(outdoorBus.gain, scene === 'outdoor' ? 1 : 0, SCENE_FADE, now)
    rampGain(indoorBus.gain, scene === 'indoor' ? 1 : 0, SCENE_FADE, now)
  }

  function syncBoost() {
    const target = clamp(((Number(state.speed) || 0) - 5) / 14, 0, 1)
    if (Math.abs(target - boost) < 0.04) return
    boost = target
    if (!unlocked || !ctx || !windLowpass || !windLevel) return
    const now = ctx.currentTime
    windLowpass.frequency.setTargetAtTime(WIND_CUTOFF + boost * 420, now, 0.8)
    windLevel.gain.setTargetAtTime(WIND_LEVEL + boost * 0.28, now, 0.8)
  }

  function scheduleCritters(now) {
    if (!unlocked || !ctx || !critterBus || ctx.state !== 'running') return
    // 室内或避让期间不排新脉冲，时间顺延，切回室外或切回标签页时不会集中爆发
    if (scene !== 'outdoor' || isDucked()) {
      nextCicada = Math.max(nextCicada, now + 1.5)
      nextBird = Math.max(nextBird, now + 1.8)
      return
    }
    const horizon = now + 0.25
    if (nextCicada <= horizon) {
      spawnCicada(Math.max(nextCicada, now))
      nextCicada = now + randomBetween(6.0, 13.5)
    }
    if (nextBird <= horizon) {
      spawnBird(Math.max(nextBird, now))
      nextBird = now + randomBetween(8.5, 17.5)
    }
  }

  function unlock() {
    if (disposed || failed) return
    if (unlocked) {
      resumeContext()
      return
    }
    const context = getContext()
    if (!context) {
      failed = true
      return
    }
    unlocked = true
    resumeContext()
    try {
      buildGraph()
      const now = ctx.currentTime
      nextCicada = now + randomBetween(2.2, 5.2)
      nextBird = now + randomBetween(4.5, 9.5)
      syncScene()
      applyMaster()
      syncBoost()
      scheduleCritters(now)
    } catch {
      failed = true
      stopAll()
    }
  }

  function onGesture() {
    unlock()
    if (ctx && ctx.state === 'running') removeGestureListeners()
  }

  function addGestureListeners() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
    window.addEventListener('pointerdown', onGesture, { passive: true })
    window.addEventListener('keydown', onGesture, { passive: true })
  }

  function removeGestureListeners() {
    if (typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return
    window.removeEventListener('pointerdown', onGesture)
    window.removeEventListener('keydown', onGesture)
  }

  addGestureListeners()

  function update(dt, options = {}) {
    if (disposed) return
    const {
      zone = 'outdoor',
      radioActive = false,
      paused = false,
      speed = 0,
      photoActive = false,
      photoMode = false,
      frozen = false
    } = options || {}

    state.zone = zone || 'outdoor'
    state.radioActive = !!radioActive
    state.paused = !!paused
    state.photo = !!(photoActive || photoMode || frozen)
    state.speed = Number.isFinite(speed) ? speed : 0

    if (!unlocked || failed || !ctx) return
    syncScene()
    applyMaster()
    syncBoost()
    scheduleCritters(ctx.currentTime)
    void dt
  }

  function setMuted(value) {
    muted = !!value
    if (!unlocked || failed || !ctx) return
    applyMaster()
    scheduleCritters(ctx.currentTime)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    removeGestureListeners()
    stopAll()
    if (ownedCtx) {
      try { ownedCtx.close()?.catch?.(() => {}) } catch { /* 已关闭 */ }
    }
    ctx = null
    ownedCtx = null
    destination = null
    failed = true
  }

  return { update, setMuted, dispose }
}
