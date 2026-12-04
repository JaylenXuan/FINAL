/**
 * GTA 校园电台系统
 * 默认关闭，上车不自动开启，只响应 main.js 转发的 M 键。
 */

export const RADIO_STATIONS = Object.freeze([
  Object.freeze({ id: 'off', freq: '101.0', name: 'RADIO OFF', artist: '', track: '校园环境声', file: null, accent: '#9aa4b2' }),
  Object.freeze({
    id: 'blonded',
    freq: '97.8',
    name: 'blonded CUHKSZ',
    artist: 'Frank Ocean',
    track: 'Pink + White',
    file: '/audio/radio/blonded-pink-white.mp3',
    accent: '#e8a8d8'
  }),
  Object.freeze({
    id: 'jazzhop',
    freq: '88.2',
    name: '8AM Jazz Hop',
    artist: 'Nujabes',
    track: 'Luv(sic.) Part 3',
    file: '/audio/radio/nujabes-luvsic3.mp3',
    accent: '#f4c26b'
  }),
  Object.freeze({
    id: 'vice',
    freq: '104.5',
    name: 'Longgang Vice',
    artist: 'M83',
    track: 'Midnight City',
    file: '/audio/radio/vice-midnight-city.mp3',
    accent: '#7c8cff'
  })
])

const RADIO_STYLES = `
.aie-radio-toast {
  --station-accent: #9aa4b2;
  position: fixed;
  top: 18px;
  left: 50%;
  z-index: 72;
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: center;
  gap: 13px;
  width: min(440px, calc(100vw - 32px));
  min-height: 70px;
  padding: 11px 18px 11px 13px;
  border: 1px solid rgba(255, 255, 255, .18);
  border-top: 2px solid var(--station-accent);
  border-radius: 13px;
  background: linear-gradient(115deg, rgba(8, 11, 17, .93), rgba(19, 24, 34, .83));
  box-shadow: 0 18px 48px rgba(0, 0, 0, .38), 0 0 25px color-mix(in srgb, var(--station-accent) 14%, transparent);
  backdrop-filter: blur(15px) saturate(1.2);
  -webkit-backdrop-filter: blur(15px) saturate(1.2);
  color: #f7f5f0;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, -18px) scale(.98);
  transition: opacity .32s ease, transform .38s cubic-bezier(.2, .8, .2, 1);
}
.aie-radio-toast.is-visible { opacity: 1; transform: translate(-50%, 0) scale(1); }
.aie-radio-toast.is-leaving { opacity: 0; transform: translate(-50%, -10px) scale(.99); }
.aie-radio-toast__orb {
  position: relative;
  width: 43px;
  height: 43px;
  border: 1px solid color-mix(in srgb, var(--station-accent) 70%, white);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 28%, color-mix(in srgb, var(--station-accent) 80%, white), var(--station-accent) 34%, rgba(8, 11, 17, .9) 72%);
  box-shadow: inset 0 0 13px rgba(255, 255, 255, .2), 0 0 18px color-mix(in srgb, var(--station-accent) 38%, transparent);
}
.aie-radio-toast__orb::before,
.aie-radio-toast__orb::after {
  content: "";
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, .88);
}
.aie-radio-toast__orb::before { width: 5px; height: 5px; left: 9px; top: 9px; box-shadow: 16px 4px 0 color-mix(in srgb, var(--station-accent) 55%, white), 8px 19px 0 rgba(255,255,255,.58); }
.aie-radio-toast__orb::after { inset: 8px; border: 1px solid rgba(255, 255, 255, .26); background: transparent; }
.aie-radio-toast__freq { color: var(--station-accent); font: 800 12px/1.25 ui-monospace, monospace; letter-spacing: .08em; white-space: nowrap; }
.aie-radio-toast__copy { min-width: 0; padding-left: 12px; border-left: 1px solid rgba(255, 255, 255, .12); }
.aie-radio-toast__name { overflow: hidden; color: #fff; font-size: 15px; font-weight: 800; letter-spacing: .035em; text-overflow: ellipsis; white-space: nowrap; }
.aie-radio-toast__track { overflow: hidden; margin-top: 5px; color: rgba(239, 242, 248, .65); font-size: 11px; letter-spacing: .025em; text-overflow: ellipsis; white-space: nowrap; }
.aie-radio-toast__synthetic { display: none; margin-left: 7px; color: var(--station-accent); font-size: 9px; font-weight: 700; letter-spacing: .08em; }
.aie-radio-toast__synthetic.is-visible { display: inline; }
.aie-radio-wheel {
  position: fixed;
  inset: 0;
  z-index: 78;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at center, rgba(4, 7, 12, .12) 0 210px, rgba(4, 7, 12, .56) 560px);
  color: white;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity .16s ease, visibility .16s;
}
.aie-radio-wheel.is-open { opacity: 1; visibility: visible; pointer-events: auto; }
.aie-radio-wheel__panel {
  position: relative;
  width: 380px;
  height: 380px;
  padding: 10px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(12, 17, 25, .96) 0 26%, rgba(12, 17, 25, .34) 27% 58%, rgba(4, 7, 12, .68) 59% 100%);
  filter: drop-shadow(0 24px 42px rgba(0, 0, 0, .52));
  transform: scale(.88) rotate(-4deg);
  transition: transform .2s cubic-bezier(.2, .85, .25, 1.15);
}
.aie-radio-wheel.is-open .aie-radio-wheel__panel { transform: scale(1) rotate(0); }
.aie-radio-wheel__svg { display: block; width: 100%; height: 100%; overflow: visible; }
.aie-radio-wheel__sector {
  --station-accent: #9aa4b2;
  fill: rgba(20, 27, 38, .88);
  stroke: rgba(255, 255, 255, .14);
  stroke-width: 1;
  cursor: pointer;
  transition: fill .1s ease, stroke .1s ease, filter .1s ease;
}
.aie-radio-wheel__sector.is-active {
  fill: color-mix(in srgb, var(--station-accent) 48%, rgba(18, 24, 34, .96));
  stroke: var(--station-accent);
  stroke-width: 2.4;
  filter: drop-shadow(0 0 8px var(--station-accent));
}
.aie-radio-wheel__label {
  --station-accent: #9aa4b2;
  position: absolute;
  width: 112px;
  color: rgba(255, 255, 255, .64);
  text-align: center;
  pointer-events: none;
  transform: translate(-50%, -50%);
  transition: color .1s ease, transform .1s ease;
}
.aie-radio-wheel__label.is-active { color: white; transform: translate(-50%, -50%) scale(1.08); }
.aie-radio-wheel__label strong { display: block; overflow: hidden; font-size: 11px; font-weight: 800; letter-spacing: .02em; text-overflow: ellipsis; white-space: nowrap; }
.aie-radio-wheel__label span { display: block; margin-top: 5px; color: var(--station-accent); font: 700 10px/1 ui-monospace, monospace; letter-spacing: .06em; }
.aie-radio-wheel__center {
  position: absolute;
  left: 50%;
  top: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 126px;
  height: 126px;
  padding: 14px;
  border: 1px solid rgba(255, 255, 255, .17);
  border-radius: 50%;
  background: rgba(7, 11, 17, .94);
  box-shadow: inset 0 0 24px rgba(255, 255, 255, .035);
  text-align: center;
  pointer-events: none;
  transform: translate(-50%, -50%);
}
.aie-radio-wheel__center small { color: rgba(255,255,255,.42); font: 700 8px/1.2 ui-monospace, monospace; letter-spacing: .16em; }
.aie-radio-wheel__center strong { max-width: 100%; margin-top: 8px; overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.aie-radio-wheel__center span { margin-top: 7px; color: rgba(255,255,255,.56); font-size: 9px; }
.aie-radio-wheel__hint { position: fixed; left: 50%; top: calc(50% + 213px); color: rgba(255,255,255,.68); font-size: 11px; letter-spacing: .08em; text-shadow: 0 2px 8px #000; transform: translateX(-50%); white-space: nowrap; }
@media (max-width: 520px), (max-height: 520px) {
  .aie-radio-wheel__panel { width: 320px; height: 320px; }
  .aie-radio-wheel__label { width: 92px; }
  .aie-radio-wheel__label strong { font-size: 9px; }
  .aie-radio-wheel__center { width: 108px; height: 108px; }
  .aie-radio-wheel__hint { top: calc(50% + 178px); font-size: 9px; }
}
@media (prefers-reduced-motion: reduce) {
  .aie-radio-toast, .aie-radio-wheel, .aie-radio-wheel__panel { transition-duration: .01ms; }
}
`

function midi(note) {
  return 440 * 2 ** ((note - 69) / 12)
}

function pointOnCircle(cx, cy, radius, degrees) {
  const angle = (degrees * Math.PI) / 180
  return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius }
}

function sectorPath(index) {
  const centerAngle = -90 + index * 90
  const a = pointOnCircle(180, 180, 157, centerAngle - 43)
  const b = pointOnCircle(180, 180, 157, centerAngle + 43)
  const c = pointOnCircle(180, 180, 70, centerAngle + 43)
  const d = pointOnCircle(180, 180, 70, centerAngle - 43)
  return `M ${a.x} ${a.y} A 157 157 0 0 1 ${b.x} ${b.y} L ${c.x} ${c.y} A 70 70 0 0 0 ${d.x} ${d.y} Z`
}

export function createRadioSystem({ audio, ui } = {}) {
  let currentIndex = 0
  let highlightedIndex = 0
  let wheelOpen = false
  let keyHeld = false
  let longPressHandled = false
  let pressedAt = 0
  let toastAge = Infinity
  let disposed = false
  let playToken = 0
  let media = null
  let synth = null
  let ownedContext = null
  let ownedMaster = null
  const retiringMedia = new Set()
  const retiringSynths = new Set()

  const style = document.createElement('style')
  style.dataset.aieRadio = ''
  style.textContent = RADIO_STYLES
  document.head.appendChild(style)

  const toast = document.createElement('div')
  toast.className = 'aie-radio-toast'
  toast.setAttribute('role', 'status')
  toast.setAttribute('aria-live', 'polite')
  toast.innerHTML = `
    <div class="aie-radio-toast__orb"></div>
    <div class="aie-radio-toast__freq" data-radio-freq></div>
    <div class="aie-radio-toast__copy">
      <div class="aie-radio-toast__name" data-radio-name></div>
      <div class="aie-radio-toast__track"><span data-radio-track></span><span class="aie-radio-toast__synthetic" data-radio-synthetic>合成频道</span></div>
    </div>
  `
  document.body.appendChild(toast)

  const wheel = document.createElement('div')
  wheel.className = 'aie-radio-wheel'
  wheel.setAttribute('aria-hidden', 'true')
  wheel.innerHTML = `
    <div class="aie-radio-wheel__panel">
      <svg class="aie-radio-wheel__svg" viewBox="0 0 360 360" aria-label="电台轮盘"></svg>
      <div class="aie-radio-wheel__center"><small>CUHKSZ RADIO</small><strong data-wheel-current></strong><span>松开 M 选台</span></div>
    </div>
    <div class="aie-radio-wheel__hint">滑向频道，松开 M 选台，也可直接点击</div>
  `
  document.body.appendChild(wheel)

  const svg = wheel.querySelector('svg')
  const panel = wheel.querySelector('.aie-radio-wheel__panel')
  const centerName = wheel.querySelector('[data-wheel-current]')
  const sectors = []
  const labels = []

  RADIO_STATIONS.forEach((station, index) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', sectorPath(index))
    path.setAttribute('class', 'aie-radio-wheel__sector')
    path.style.setProperty('--station-accent', station.accent)
    path.setAttribute('aria-label', `FM ${station.freq} ${station.name}`)
    svg.appendChild(path)
    sectors.push(path)

    const angle = ((-90 + index * 90) * Math.PI) / 180
    const label = document.createElement('div')
    label.className = 'aie-radio-wheel__label'
    label.style.left = `${180 + Math.cos(angle) * 113}px`
    label.style.top = `${180 + Math.sin(angle) * 113}px`
    label.style.setProperty('--station-accent', station.accent)
    const name = document.createElement('strong')
    name.textContent = station.name
    const freq = document.createElement('span')
    freq.textContent = `FM ${station.freq}`
    label.append(name, freq)
    panel.appendChild(label)
    labels.push(label)

    const highlight = () => setHighlighted(index)
    path.addEventListener('pointerenter', highlight)
    path.addEventListener('pointermove', highlight)
    path.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (!wheelOpen) return
      selectStation(station.id)
      longPressHandled = true
      closeWheel()
    })
  })

  function setHighlighted(index) {
    highlightedIndex = index
    const station = RADIO_STATIONS[index]
    sectors.forEach((sector, i) => sector.classList.toggle('is-active', i === index))
    labels.forEach((label, i) => label.classList.toggle('is-active', i === index))
    centerName.textContent = station.name
  }

  function openWheel() {
    if (wheelOpen || disposed) return
    wheelOpen = true
    longPressHandled = true
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock()
      } catch {
        /* ignore */
      }
    }
    setHighlighted(currentIndex)
    wheel.classList.add('is-open')
    wheel.setAttribute('aria-hidden', 'false')
  }

  function closeWheel() {
    if (!wheelOpen) return
    wheelOpen = false
    wheel.classList.remove('is-open')
    wheel.setAttribute('aria-hidden', 'true')
  }

  function showToast(station) {
    toast.style.setProperty('--station-accent', station.accent)
    toast.querySelector('[data-radio-freq]').textContent = `FM ${station.freq}`
    toast.querySelector('[data-radio-name]').textContent = station.name
    toast.querySelector('[data-radio-track]').textContent = station.artist ? `${station.artist} - ${station.track}` : station.track
    setSyntheticLabel(false)
    toastAge = 0
    toast.classList.remove('is-visible', 'is-leaving')
    void toast.offsetWidth
    toast.classList.add('is-visible')
  }

  function setSyntheticLabel(visible) {
    const station = RADIO_STATIONS[currentIndex]
    const badge = toast.querySelector('[data-radio-synthetic]')
    badge.classList.toggle('is-visible', !!visible && station.id !== 'off')
  }

  function getAudioContext() {
    try {
      const ctx = audio?.ensure?.()
      if (ctx) return { ctx, destination: audio.master || ctx.destination }
    } catch {
      // 独立上下文兜底，不让音频设备问题影响玩法。
    }
    try {
      if (!ownedContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return null
        ownedContext = new AudioContextClass()
        ownedMaster = ownedContext.createGain()
        ownedMaster.gain.value = 0.6
        ownedMaster.connect(ownedContext.destination)
      }
      return { ctx: ownedContext, destination: ownedMaster }
    } catch {
      return null
    }
  }

  function resumeContext(ctx) {
    try {
      if (ctx.state === 'suspended') ctx.resume()?.catch?.(() => {})
    } catch {
      // 浏览器稍后会在下一次用户操作时恢复。
    }
  }

  function retireMedia(record, immediate = false) {
    if (!record || (record.retiring && !immediate)) return
    record.retiring = true
    if (media === record) media = null
    if (immediate) {
      try { record.el.pause() } catch { /* 已停止 */ }
      record.el.onerror = null
      retiringMedia.delete(record)
      return
    }
    retiringMedia.add(record)
  }

  function startMedia(station, token) {
    let element
    try {
      element = new window.Audio()
      element.loop = true
      element.preload = 'auto'
      element.volume = 0
      element.src = station.file
    } catch {
      startSynth(station, token)
      return
    }
    const record = { el: element, retiring: false }
    media = record
    let failed = false
    const fallback = () => {
      if (failed || token !== playToken || RADIO_STATIONS[currentIndex].id !== station.id) return
      failed = true
      retireMedia(record)
      startSynth(station, token)
    }
    element.onerror = fallback
    try {
      const playing = element.play()
      playing?.catch?.(fallback)
    } catch {
      fallback()
    }
  }

  function trackSource(record, source, nodes) {
    record.sources.add(source)
    source.onended = () => {
      record.sources.delete(source)
      for (const node of nodes) {
        try { node.disconnect() } catch { /* 已断开 */ }
      }
    }
  }

  function voice(record, frequency, time, duration, options = {}) {
    const { ctx } = record
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    const attack = Math.min(options.attack ?? 0.018, duration * 0.35)
    const level = options.gain ?? 0.06
    osc.type = options.type || 'sine'
    osc.frequency.setValueAtTime(Math.max(20, frequency), time)
    if (options.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.slideTo), time + duration)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(options.filter || 2400, time)
    filter.Q.value = options.resonance || 0.4
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(level, time + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(filter).connect(gain).connect(record.output)
    trackSource(record, osc, [osc, filter, gain])
    osc.start(time)
    osc.stop(time + duration + 0.03)
  }

  function noiseHit(record, time, duration, options = {}) {
    const { ctx } = record
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    source.buffer = record.noise
    filter.type = options.type || 'highpass'
    filter.frequency.value = options.filter || 4200
    filter.Q.value = options.resonance || 0.5
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(options.gain || 0.025, time + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    source.connect(filter).connect(gain).connect(record.output)
    trackSource(record, source, [source, filter, gain])
    source.start(time)
    source.stop(time + duration + 0.02)
  }

  function rhodes(record, note, time, duration, gain = 0.035) {
    voice(record, midi(note), time, duration, { type: 'sine', gain, attack: 0.045, filter: 1900 })
    voice(record, midi(note + 12), time, duration * 0.7, { type: 'triangle', gain: gain * 0.26, attack: 0.025, filter: 1500 })
  }

  const CHORDS = {
    blonded: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 55, 60], [43, 50, 55, 59]],
    jazzhop: [[50, 57, 60, 65], [43, 50, 53, 59], [48, 55, 59, 62], [45, 52, 55, 61]],
    vice: [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]]
  }

  function scheduleStep(record, absoluteStep, time) {
    const step = absoluteStep % 16
    const bar = Math.floor(absoluteStep / 16) % 4
    const chord = CHORDS[record.id][bar]
    const unit = record.stepDuration

    if (record.id === 'blonded') {
      if (step === 0) chord.forEach((note, i) => rhodes(record, note, time + i * 0.022, unit * 14.5, 0.042))
      if (step === 6 || step === 12) {
        const note = chord[(step / 6 + bar) % chord.length | 0] + 24
        rhodes(record, note, time, unit * 3.4, 0.025)
      }
      if (step === 0) noiseHit(record, time, unit * 5, { gain: 0.008, type: 'lowpass', filter: 900 })
      return
    }

    if (record.id === 'jazzhop') {
      if (step === 0) chord.forEach((note, i) => rhodes(record, note + 12, time + i * 0.016, unit * 11.5, 0.032))
      if ([0, 7, 10].includes(step)) voice(record, 105, time, 0.19, { type: 'sine', gain: 0.12, slideTo: 43, filter: 500 })
      if (step === 4 || step === 12) {
        noiseHit(record, time, 0.19, { gain: 0.045, type: 'bandpass', filter: 1700, resonance: 0.8 })
        voice(record, 170, time, 0.09, { type: 'triangle', gain: 0.022, slideTo: 110, filter: 1000 })
      }
      if (step % 2 === 0) noiseHit(record, time, step % 4 === 2 ? 0.085 : 0.04, { gain: 0.014, filter: 5600 })
      if (step === 3 || step === 14) rhodes(record, chord[(bar + step) % chord.length] + 24, time, unit * 2.8, 0.018)
      return
    }

    if (record.id === 'vice') {
      if (step % 2 === 0) {
        voice(record, midi(chord[0] - 12), time, unit * 1.75, { type: 'sawtooth', gain: 0.07, attack: 0.012, filter: 430, resonance: 2.2 })
      }
      const arpNote = chord[[0, 1, 2, 3, 2, 1, 3, 2][step % 8]] + 24
      voice(record, midi(arpNote), time, unit * 0.85, { type: 'square', gain: 0.026, attack: 0.008, filter: 2300, resonance: 1.1 })
      if (step % 4 === 0) voice(record, 118, time, 0.2, { type: 'sine', gain: 0.14, slideTo: 42, filter: 600 })
      if (step === 4 || step === 12) noiseHit(record, time, 0.16, { gain: 0.035, type: 'bandpass', filter: 1900 })
      if (step % 2 === 1) noiseHit(record, time, 0.035, { gain: 0.012, filter: 6500 })
    }
  }

  function scheduleSynth(record) {
    if (!record?.active || record.ctx.state === 'closed') return
    const horizon = record.ctx.currentTime + 0.22
    let safety = 0
    while (record.nextTime < horizon && safety++ < 32) {
      scheduleStep(record, record.step, record.nextTime)
      record.step += 1
      record.nextTime += record.stepDuration
    }
  }

  function startSynth(station, token) {
    if (token !== playToken || station.id === 'off' || synth?.id === station.id) return
    const audioBundle = getAudioContext()
    if (!audioBundle) return
    const { ctx, destination } = audioBundle
    resumeContext(ctx)
    try {
      const output = ctx.createGain()
      const now = ctx.currentTime
      output.gain.setValueAtTime(0.0001, now)
      output.gain.exponentialRampToValueAtTime(0.9, now + 0.42)
      output.connect(destination)
      const noise = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate)), ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const bpm = station.id === 'blonded' ? 72 : station.id === 'jazzhop' ? 78 : 108
      synth = {
        id: station.id,
        ctx,
        output,
        noise,
        sources: new Set(),
        step: 0,
        stepDuration: 60 / bpm / 4,
        nextTime: now + 0.055,
        active: true,
        endTime: Infinity
      }
      setSyntheticLabel(true)
      scheduleSynth(synth)
    } catch {
      synth = null
    }
  }

  function retireSynth(record, immediate = false) {
    if (!record || (!record.active && !immediate)) return
    record.active = false
    if (synth === record) synth = null
    const now = record.ctx.currentTime
    const end = immediate ? now : now + 0.4
    record.endTime = end
    try {
      record.output.gain.cancelScheduledValues(now)
      record.output.gain.setValueAtTime(Math.max(0.0001, record.output.gain.value), now)
      record.output.gain.exponentialRampToValueAtTime(0.0001, end)
      for (const source of record.sources) source.stop(end + 0.025)
    } catch {
      // 部分节点可能已自然结束。
    }
    retiringSynths.delete(record)
    if (immediate) {
      try { record.output.disconnect() } catch { /* 已断开 */ }
    } else {
      retiringSynths.add(record)
    }
  }

  function selectStation(id) {
    const nextIndex = RADIO_STATIONS.findIndex((station) => station.id === id)
    if (nextIndex < 0 || disposed) return RADIO_STATIONS[currentIndex]
    if (nextIndex === currentIndex) {
      showToast(RADIO_STATIONS[currentIndex])
      return RADIO_STATIONS[currentIndex]
    }

    currentIndex = nextIndex
    playToken += 1
    retireMedia(media)
    retireSynth(synth)
    const station = RADIO_STATIONS[currentIndex]
    showToast(station)
    if (station.id !== 'off') startMedia(station, playToken)
    return station
  }

  function cycleNext() {
    return selectStation(RADIO_STATIONS[(currentIndex + 1) % RADIO_STATIONS.length].id)
  }

  function handleKeyDown(code) {
    if (code !== 'KeyM' || disposed || keyHeld) return
    keyHeld = true
    longPressHandled = false
    pressedAt = performance.now()
  }

  function handleKeyUp(code) {
    if (code !== 'KeyM' || disposed || !keyHeld) return
    const duration = performance.now() - pressedAt
    keyHeld = false
    if (wheelOpen) {
      const station = RADIO_STATIONS[highlightedIndex]
      closeWheel()
      selectStation(station.id)
    } else if (!longPressHandled && duration < 220) {
      cycleNext()
    }
    longPressHandled = false
  }

  function update(dt) {
    if (disposed) return
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0
    if (keyHeld && !wheelOpen && !longPressHandled && performance.now() - pressedAt >= 220) openWheel()

    if (toastAge < 3.7) {
      toastAge += delta
      if (toastAge >= 3.2) toast.classList.add('is-leaving')
      if (toastAge >= 3.65) toast.classList.remove('is-visible')
    }

    if (media && !media.retiring) {
      try { media.el.volume = Math.min(0.82, media.el.volume + delta * 1.45) } catch { /* 等待错误兜底 */ }
    }
    for (const record of retiringMedia) {
      try {
        record.el.volume = Math.max(0, record.el.volume - delta * 1.35)
        if (record.el.volume <= 0.005) {
          record.el.pause()
          record.el.onerror = null
          retiringMedia.delete(record)
        }
      } catch {
        retiringMedia.delete(record)
      }
    }

    scheduleSynth(synth)
    for (const record of retiringSynths) {
      if (record.ctx.currentTime < record.endTime + 0.08) continue
      try { record.output.disconnect() } catch { /* 已断开 */ }
      retiringSynths.delete(record)
    }
  }

  const handleWindowBlur = () => {
    keyHeld = false
    longPressHandled = false
    closeWheel()
  }
  window.addEventListener('blur', handleWindowBlur)

  function dispose() {
    if (disposed) return
    disposed = true
    window.removeEventListener('blur', handleWindowBlur)
    playToken += 1
    closeWheel()
    retireMedia(media, true)
    for (const record of retiringMedia) retireMedia(record, true)
    retireSynth(synth, true)
    for (const record of retiringSynths) retireSynth(record, true)
    toast.remove()
    wheel.remove()
    style.remove()
    if (ownedContext) {
      try { ownedContext.close()?.catch?.(() => {}) } catch { /* 已关闭 */ }
    }
    ownedContext = null
    ownedMaster = null
    void ui
  }

  setHighlighted(0)
  return {
    cycleNext,
    selectStation,
    getCurrent: () => RADIO_STATIONS[currentIndex],
    isWheelOpen: () => wheelOpen,
    handleKeyDown,
    handleKeyUp,
    update,
    dispose
  }
}
