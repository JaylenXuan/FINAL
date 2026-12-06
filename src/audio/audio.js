// WebAudio 合成音：原型阶段没有任何音频素材，先保证「有反馈」
export class Audio {
  constructor() {
    this.ctx = null
    this.master = null
  }

  ensure() {
    if (this.ctx) return this.ctx
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0.35
    this.master.connect(this.ctx.destination)
    return this.ctx
  }

  tone(freq, dur, type = 'sine', gain = 0.3, slideTo = null) {
    const ctx = this.ensure()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume()
    const t0 = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g).connect(this.master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  }

  select() {
    this.tone(880, 0.07, 'square', 0.12)
  }

  confirm() {
    this.tone(660, 0.09, 'triangle', 0.2)
    setTimeout(() => this.tone(990, 0.14, 'triangle', 0.18), 70)
  }

  star() {
    this.tone(520, 0.16, 'sawtooth', 0.16, 240)
  }

  alarm() {
    this.tone(740, 0.12, 'square', 0.16)
    setTimeout(() => this.tone(620, 0.16, 'square', 0.14), 130)
  }

  thud() {
    this.tone(140, 0.28, 'sine', 0.5, 60)
  }

  // 起跳：短促上滑，像脚下一蹬
  jump() {
    this.tone(280, 0.16, 'sine', 0.16, 620)
    this.tone(900, 0.08, 'triangle', 0.05, 1200)
  }

  // 落地：低音 thump，冲击越大越闷
  land(impact = 1) {
    this.tone(110 + 30 * (1 - impact), 0.2, 'sine', 0.32 + impact * 0.22, 52)
    this.tone(240, 0.07, 'triangle', 0.08, 120)
  }

  // 冲刺起步：一声短 whoosh
  sprint() {
    this.tone(160, 0.28, 'sawtooth', 0.07, 520)
  }

  // 冲刺过热：能量耗尽的泄气声
  overheat() {
    this.tone(420, 0.34, 'triangle', 0.12, 120)
  }

  // 耳鸣：高频细音 + 缓慢衰减，醒来演出专用
  tinnitus(dur = 1.4) {
    const ctx = this.ensure()
    if (!ctx) return
    const t0 = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(4200, t0)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.15)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g).connect(this.master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.05)
  }

  // GTA V 风格 BUSTED / WASTED 三层电影冲击音效（纯 WebAudio 合成，离线零延迟）
  // 0.00s 定格超低频下潜 + 气浪重击 + 时间减速高频泛音；0.42s 标题砸落二段重低音混响锤击
  bustedGta() {
    const ctx = this.ensure()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume()
    const t0 = ctx.currentTime

    // 复用一段短白噪缓冲区做低通电影冲击尾音
    const noiseLen = Math.floor(ctx.sampleRate * 1.1)
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate)
    const ch = noiseBuf.getChannelData(0)
    for (let i = 0; i < noiseLen; i++) ch[i] = Math.random() * 2 - 1

    const fireNoiseThump = (start, dur, startFreq, endFreq, peak) => {
      const src = ctx.createBufferSource()
      src.buffer = noiseBuf
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.Q.value = 1.4
      lp.frequency.setValueAtTime(startFreq, start)
      lp.frequency.exponentialRampToValueAtTime(endFreq, start + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(peak, start + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
      src.connect(lp).connect(g).connect(this.master)
      src.start(start)
      src.stop(start + dur + 0.03)
    }

    // 1) 0.00s 第一击：慢镜开启瞬间 Sub-bass 深潜 + 低频冲击波
    const sub1 = ctx.createOscillator()
    const sub1Gain = ctx.createGain()
    sub1.type = 'sine'
    sub1.frequency.setValueAtTime(98, t0)
    sub1.frequency.exponentialRampToValueAtTime(28, t0 + 0.78)
    sub1Gain.gain.setValueAtTime(0.0001, t0)
    sub1Gain.gain.exponentialRampToValueAtTime(0.95, t0 + 0.018)
    sub1Gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.92)
    sub1.connect(sub1Gain).connect(this.master)
    sub1.start(t0)
    sub1.stop(t0 + 0.96)
    fireNoiseThump(t0, 0.56, 300, 52, 0.55)

    // 微弱时间减速高频泛音（致敬慢镜定格耳鸣）
    const ring = ctx.createOscillator()
    const ringGain = ctx.createGain()
    ring.type = 'sine'
    ring.frequency.setValueAtTime(3200, t0)
    ring.frequency.exponentialRampToValueAtTime(2550, t0 + 1.35)
    ringGain.gain.setValueAtTime(0.0001, t0)
    ringGain.gain.exponentialRampToValueAtTime(0.032, t0 + 0.08)
    ringGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4)
    ring.connect(ringGain).connect(this.master)
    ring.start(t0)
    ring.stop(t0 + 1.44)

    // 2) 0.42s 第二击：BUSTED 大字砸落的标志性双音失真低音铜管锤击
    const t2 = t0 + 0.42
    const lp2 = ctx.createBiquadFilter()
    lp2.type = 'lowpass'
    lp2.Q.value = 2.4
    lp2.frequency.setValueAtTime(420, t2)
    lp2.frequency.exponentialRampToValueAtTime(74, t2 + 1.3)
    const slamGain = ctx.createGain()
    slamGain.gain.setValueAtTime(0.0001, t2)
    slamGain.gain.exponentialRampToValueAtTime(0.88, t2 + 0.022)
    slamGain.gain.exponentialRampToValueAtTime(0.0001, t2 + 1.38)
    lp2.connect(slamGain).connect(this.master)

    for (const [type, f0, f1] of [
      ['triangle', 64, 30],
      ['sawtooth', 63.1, 29.5],
      ['sine', 128, 59]
    ]) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(f0, t2)
      osc.frequency.exponentialRampToValueAtTime(f1, t2 + 1.25)
      osc.connect(lp2)
      osc.start(t2)
      osc.stop(t2 + 1.42)
    }
    fireNoiseThump(t2, 0.92, 460, 65, 0.44)
  }

  // 保卫处巡逻单车急促双响车铃 + 短警哨提示
  patrolBell() {
    const ctx = this.ensure()
    if (!ctx) return
    if (ctx.state === 'suspended') ctx.resume()
    const t0 = ctx.currentTime
    for (const offset of [0, 0.125]) {
      const s = t0 + offset
      for (const [freq, amp] of [[1860, 0.14], [2790, 0.07]]) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, s)
        g.gain.setValueAtTime(0.0001, s)
        g.gain.exponentialRampToValueAtTime(amp, s + 0.006)
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16)
        osc.connect(g).connect(this.master)
        osc.start(s)
        osc.stop(s + 0.18)
      }
    }
  }
}
