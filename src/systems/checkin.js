const CHECKIN_STYLES = `
.aie-checkin {
  position: fixed;
  inset: 0;
  z-index: 18;
  pointer-events: none;
  color: #f6f2ea;
  font-family: "Inter", "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .45);
}
.aie-checkin * { box-sizing: border-box; }
.aie-checkin__badge {
  position: absolute;
  top: 66px;
  right: 24px;
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 38px;
  padding: 9px 14px;
  border: 1px solid rgba(190, 167, 255, .28);
  border-radius: 12px;
  background: rgba(10, 14, 20, .52);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  backdrop-filter: blur(10px) saturate(1.15);
  -webkit-backdrop-filter: blur(10px) saturate(1.15);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: .08em;
  transition: color .25s ease, border-color .25s ease, box-shadow .25s ease;
}
.aie-checkin__badge::before {
  content: "";
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #b9a3ff;
  box-shadow: 0 0 10px rgba(151, 116, 255, .85);
}
.aie-checkin__badge.is-complete {
  color: #ffe5a0;
  border-color: rgba(246, 198, 91, .92);
  box-shadow: 0 0 0 1px rgba(246, 198, 91, .14), 0 0 24px rgba(246, 198, 91, .18), 0 18px 48px rgba(0, 0, 0, .28);
}
.aie-checkin__badge.is-complete::before {
  background: #f6c65b;
  box-shadow: 0 0 12px rgba(246, 198, 91, .95);
}
.aie-checkin__prompt {
  position: absolute;
  left: 50%;
  bottom: 150px;
  max-width: calc(100vw - 36px);
  padding: 9px 15px;
  border: 1px solid rgba(190, 167, 255, .34);
  border-radius: 11px;
  background: rgba(10, 14, 20, .72);
  box-shadow: 0 12px 34px rgba(0, 0, 0, .35);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #f7f2ff;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: .035em;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
  transition: opacity .16s ease, transform .16s ease;
}
.aie-checkin__prompt.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
.aie-checkin__cards {
  position: absolute;
  left: 26px;
  bottom: 142px;
  width: min(272px, calc(100vw - 52px));
}
.aie-checkin__polaroid {
  position: relative;
  width: 100%;
  margin: 0;
  padding: 11px 11px 14px;
  border: 1px solid rgba(255, 255, 255, .86);
  background: linear-gradient(145deg, #fffef9, #eee8dc);
  box-shadow: 0 24px 60px rgba(0, 0, 0, .4), 0 3px 0 rgba(75, 50, 91, .12);
  color: #302738;
  text-shadow: none;
  opacity: 0;
  transform: translateY(18px) rotate(-3deg) scale(.96);
  transition: opacity .38s ease, transform .38s cubic-bezier(.2, .8, .2, 1);
}
.aie-checkin__polaroid::before {
  content: "";
  position: absolute;
  top: -7px;
  left: 50%;
  width: 52px;
  height: 16px;
  background: rgba(139, 106, 184, .46);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .12);
  transform: translateX(-50%) rotate(1.5deg);
}
.aie-checkin__polaroid.is-visible {
  opacity: 1;
  transform: translateY(0) rotate(-2deg) scale(1);
}
.aie-checkin__polaroid.is-leaving {
  opacity: 0;
  transform: translateY(12px) rotate(-1deg) scale(.98);
}
.aie-checkin__photo,
.aie-checkin__photo-fallback {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  border: 1px solid rgba(37, 29, 43, .12);
  background: #17131d;
  object-fit: cover;
}
.aie-checkin__photo-fallback {
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, .55);
  font: 10px/1.4 ui-monospace, monospace;
  letter-spacing: .14em;
}
.aie-checkin__caption {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-top: 11px;
}
.aie-checkin__title {
  color: #49345d;
  font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.25;
}
.aie-checkin__sequence {
  flex: 0 0 auto;
  color: #8664a9;
  font: 700 13px/1.2 ui-monospace, monospace;
}
.aie-checkin__meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding-top: 7px;
  border-top: 1px dashed rgba(73, 52, 93, .22);
  color: rgba(48, 39, 56, .65);
  font: 9px/1.3 ui-monospace, monospace;
  letter-spacing: .04em;
}
.aie-checkin__celebration {
  position: absolute;
  top: 22px;
  left: 50%;
  padding: 12px 21px;
  border: 1px solid rgba(246, 198, 91, .76);
  border-radius: 13px;
  background: linear-gradient(115deg, rgba(43, 29, 56, .9), rgba(70, 48, 38, .88));
  box-shadow: 0 0 32px rgba(246, 198, 91, .18), 0 16px 44px rgba(0, 0, 0, .32);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #ffe7aa;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: .06em;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-50%) translateY(-10px);
  transition: opacity .35s ease, transform .35s ease;
}
.aie-checkin__celebration.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
@media (max-width: 640px) {
  .aie-checkin__badge { top: 62px; right: 12px; }
  .aie-checkin__prompt { bottom: 142px; font-size: 12px; }
  .aie-checkin__cards { left: 14px; bottom: 138px; width: min(224px, calc(100vw - 28px)); }
  .aie-checkin__title { font-size: 14px; }
  .aie-checkin__celebration { max-width: calc(100vw - 28px); font-size: 12px; white-space: normal; text-align: center; }
}
@media (prefers-reduced-motion: reduce) {
  .aie-checkin__badge,
  .aie-checkin__prompt,
  .aie-checkin__polaroid,
  .aie-checkin__celebration { transition-duration: .01ms; }
}
`

/**
 * 四景打卡：只消费明确落在未打卡地标范围内的 E 键。
 * 所有 UI 均为独立 DOM 层，不占用主门、教室或 NPC 的提示节点。
 */
export function createCheckinSystem({
  spots = [],
  player,
  ui,
  audio,
  captureFrame,
  hasBlockingPrompt
}) {
  const entries = Array.from(spots || [], (spot, index) => {
    const pos = spot.pos || spot.position || spot
    return {
      source: spot,
      index,
      id: spot.id || `checkin_${index + 1}`,
      title: spot.title || spot.label || '校园地标',
      x: Number(pos?.x),
      z: Number(pos?.z),
      radius: Number.isFinite(spot.radius) && spot.radius > 0 ? spot.radius : 4
    }
  }).filter((spot) => Number.isFinite(spot.x) && Number.isFinite(spot.z))

  const total = entries.length
  const checked = new Set()
  const host = ui?.promptEl?.parentElement || document.getElementById('hud') || document.body
  const style = document.createElement('style')
  style.dataset.aieCheckin = ''
  style.textContent = CHECKIN_STYLES
  document.head.appendChild(style)

  const root = document.createElement('div')
  root.className = 'aie-checkin'
  root.innerHTML = `
    <div class="aie-checkin__badge" role="status" aria-live="polite"><span data-checkin-badge></span></div>
    <div class="aie-checkin__prompt" data-checkin-prompt></div>
    <div class="aie-checkin__cards" data-checkin-cards></div>
    <div class="aie-checkin__celebration" role="status" aria-live="polite">港中深下园四景打卡完成！</div>
  `
  host.appendChild(root)

  const badge = root.querySelector('[data-checkin-badge]')
  const badgeBox = root.querySelector('.aie-checkin__badge')
  const prompt = root.querySelector('[data-checkin-prompt]')
  const cardHost = root.querySelector('[data-checkin-cards]')
  const celebration = root.querySelector('.aie-checkin__celebration')

  let disposed = false
  let promptKey = ''
  let snapshot = null
  let celebrationLeft = 0
  let ownedAudioContext = null

  function blocked() {
    if (typeof hasBlockingPrompt !== 'function') return false
    try {
      return !!hasBlockingPrompt()
    } catch {
      return true
    }
  }

  function nearbySpot() {
    if (disposed || !player || player.zone !== 'outdoor' || !player.pos) return null
    let nearest = null
    let nearestDistance = Infinity
    for (const spot of entries) {
      if (checked.has(spot.index)) continue
      const dx = player.pos.x - spot.x
      const dz = player.pos.z - spot.z
      const distance = dx * dx + dz * dz
      if (distance < spot.radius * spot.radius && distance < nearestDistance) {
        nearest = spot
        nearestDistance = distance
      }
    }
    return nearest
  }

  function renderBadge() {
    const done = checked.size
    badge.textContent = `地标打卡 ${done}/${total}${done === total && total > 0 ? ' ✓' : ''}`
    badgeBox.classList.toggle('is-complete', done === total && total > 0)
  }

  function hidePrompt() {
    if (!promptKey) return
    promptKey = ''
    prompt.classList.remove('is-visible')
  }

  function removeSnapshot() {
    if (!snapshot) return
    snapshot.el.remove()
    snapshot = null
  }

  function formatCoordinate(value) {
    const rounded = Math.abs(value) < 0.05 ? 0 : value
    return rounded.toFixed(1)
  }

  function showSnapshot(spot, photo) {
    removeSnapshot()
    const card = document.createElement('figure')
    card.className = 'aie-checkin__polaroid'
    card.innerHTML = `
      <div data-checkin-photo></div>
      <div class="aie-checkin__caption">
        <span class="aie-checkin__title" data-checkin-title></span>
        <span class="aie-checkin__sequence">${checked.size}/${total}</span>
      </div>
      <div class="aie-checkin__meta">
        <span>X ${formatCoordinate(spot.x)} / Z ${formatCoordinate(spot.z)}</span>
        <span>CUHKSZ</span>
      </div>
    `
    card.querySelector('[data-checkin-title]').textContent = spot.title

    const photoHost = card.querySelector('[data-checkin-photo]')
    if (photo) {
      const image = document.createElement('img')
      image.className = 'aie-checkin__photo'
      image.alt = `${spot.title} 实时游戏截图`
      image.draggable = false
      image.src = photo
      photoHost.appendChild(image)
    } else {
      const fallback = document.createElement('div')
      fallback.className = 'aie-checkin__photo-fallback'
      fallback.textContent = 'SCREENSHOT UNAVAILABLE'
      photoHost.appendChild(fallback)
    }

    cardHost.appendChild(card)
    void card.offsetWidth
    card.classList.add('is-visible')
    snapshot = { el: card, age: 0 }
  }

  function playShutter() {
    try {
      let ctx = audio?.ctx || ownedAudioContext || null
      let destination = audio?.master || null
      if (!ctx && typeof audio?.ensure === 'function') {
        ctx = audio.ensure()
        destination = audio.master
      }
      if (!ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext
        if (!AudioContextClass) return
        ownedAudioContext = new AudioContextClass()
        ctx = ownedAudioContext
      }
      destination = destination || ctx.destination
      if (ctx.state === 'suspended') {
        const resumed = ctx.resume()
        resumed?.catch?.(() => {})
      }

      const now = ctx.currentTime
      const frameCount = Math.max(1, Math.floor(ctx.sampleRate * 0.075))
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate)
      const samples = buffer.getChannelData(0)
      for (let i = 0; i < frameCount; i++) {
        samples[i] = (Math.random() * 2 - 1) * (1 - i / frameCount)
      }

      const noise = ctx.createBufferSource()
      const highpass = ctx.createBiquadFilter()
      const noiseGain = ctx.createGain()
      noise.buffer = buffer
      highpass.type = 'highpass'
      highpass.frequency.setValueAtTime(1050, now)
      noiseGain.gain.setValueAtTime(0.2, now)
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
      noise.connect(highpass).connect(noiseGain).connect(destination)
      noise.start(now)
      noise.stop(now + 0.08)
      noise.onended = () => {
        noise.disconnect()
        highpass.disconnect()
        noiseGain.disconnect()
      }

      const click = ctx.createOscillator()
      const clickGain = ctx.createGain()
      click.type = 'square'
      click.frequency.setValueAtTime(1800, now)
      click.frequency.exponentialRampToValueAtTime(620, now + 0.055)
      clickGain.gain.setValueAtTime(0.0001, now)
      clickGain.gain.exponentialRampToValueAtTime(0.1, now + 0.002)
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
      click.connect(clickGain).connect(destination)
      click.start(now)
      click.stop(now + 0.065)
      click.onended = () => {
        click.disconnect()
        clickGain.disconnect()
      }
    } catch {
      // 浏览器禁用音频时不打断打卡流程。
    }
  }

  function update(dt) {
    if (disposed) return
    const delta = Number.isFinite(dt) ? Math.max(0, dt) : 0
    const spot = nearbySpot()
    if (spot && !blocked()) {
      const key = spot.id
      if (key !== promptKey) {
        promptKey = key
        prompt.textContent = `按 E 打卡拍照 - ${spot.title}`
      }
      prompt.classList.add('is-visible')
    } else {
      hidePrompt()
    }

    if (snapshot) {
      snapshot.age += delta
      if (snapshot.age >= 3.8) snapshot.el.classList.add('is-leaving')
      if (snapshot.age >= 4.35) removeSnapshot()
    }
    if (celebrationLeft > 0) {
      celebrationLeft -= delta
      if (celebrationLeft <= 0) celebration.classList.remove('is-visible')
    }
  }

  function tryTrigger() {
    const spot = nearbySpot()
    if (!spot || blocked()) return false

    checked.add(spot.index)
    renderBadge()
    hidePrompt()

    let photo = ''
    try {
      const frame = captureFrame?.()
      if (typeof frame === 'string' && frame.startsWith('data:image/')) photo = frame
    } catch {
      // 截图失败仍保留打卡结果，卡片会显示本地占位画面。
    }
    playShutter()
    showSnapshot(spot, photo)

    if (checked.size === total && total > 0) {
      celebrationLeft = 4.2
      celebration.classList.add('is-visible')
    }
    return true
  }

  function getProgress() {
    return {
      done: checked.size,
      total,
      complete: total > 0 && checked.size === total
    }
  }

  function reset() {
    if (disposed) return
    checked.clear()
    celebrationLeft = 0
    celebration.classList.remove('is-visible')
    removeSnapshot()
    hidePrompt()
    renderBadge()
  }

  function dispose() {
    if (disposed) return
    removeSnapshot()
    disposed = true
    checked.clear()
    root.remove()
    style.remove()
    if (ownedAudioContext) {
      try {
        const closed = ownedAudioContext.close()
        closed?.catch?.(() => {})
      } catch {
        // 已关闭的音频上下文无需重复处理。
      }
      ownedAudioContext = null
    }
  }

  renderBadge()
  return { update, tryTrigger, getProgress, reset, dispose }
}
