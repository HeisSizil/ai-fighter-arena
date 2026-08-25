type MusicMode = 'none' | 'battle' | 'ominous'

class AudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private musicGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private musicMode: MusicMode = 'none'
  private musicTimer: number | null = null
  private muted = false
  private beatIndex = 0

  private ensure() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext
      this.ctx = new Ctor()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this.muted ? 0 : 0.85
      this.masterGain.connect(this.ctx.destination)
      this.musicGain = this.ctx.createGain()
      this.musicGain.gain.value = 0.35
      this.musicGain.connect(this.masterGain)
      this.sfxGain = this.ctx.createGain()
      this.sfxGain.gain.value = 0.9
      this.sfxGain.connect(this.masterGain)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume()
    return this.ctx
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.masterGain) this.masterGain.gain.value = m ? 0 : 0.85
  }

  isMuted() {
    return this.muted
  }

  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; gain?: number; sweepTo?: number; node?: GainNode; detune?: number } = {},
  ) {
    const ctx = this.ensure()
    const osc = ctx.createOscillator()
    osc.type = opts.type ?? 'sine'
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    if (opts.detune) osc.detune.value = opts.detune
    if (opts.sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.sweepTo), ctx.currentTime + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.linearRampToValueAtTime(opts.gain ?? 0.4, ctx.currentTime + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    osc.connect(g)
    g.connect(opts.node ?? this.sfxGain!)
    osc.start()
    osc.stop(ctx.currentTime + dur + 0.02)
  }

  private noiseBurst(dur: number, opts: { gain?: number; node?: GainNode; filterFreq?: number } = {}) {
    const ctx = this.ensure()
    const bufferSize = Math.floor(ctx.sampleRate * dur)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = opts.filterFreq ?? 2200
    const g = ctx.createGain()
    g.gain.setValueAtTime(opts.gain ?? 0.5, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    src.connect(filter)
    filter.connect(g)
    g.connect(opts.node ?? this.sfxGain!)
    src.start()
  }

  playHitLight() {
    this.ensure()
    this.noiseBurst(0.08, { gain: 0.5, filterFreq: 1800 })
    this.tone(180, 0.09, { type: 'square', gain: 0.25, sweepTo: 90 })
  }

  playHitHeavy() {
    this.ensure()
    this.noiseBurst(0.18, { gain: 0.7, filterFreq: 900 })
    this.tone(90, 0.22, { type: 'sawtooth', gain: 0.4, sweepTo: 40 })
  }

  playSpecial(accentFreq = 440) {
    this.ensure()
    this.tone(accentFreq, 0.35, { type: 'sawtooth', gain: 0.3, sweepTo: accentFreq * 2 })
    this.tone(accentFreq * 1.5, 0.3, { type: 'square', gain: 0.2, sweepTo: accentFreq * 0.5 })
    this.noiseBurst(0.25, { gain: 0.35, filterFreq: 3000 })
  }

  playBlock() {
    this.ensure()
    this.tone(320, 0.08, { type: 'square', gain: 0.2 })
    this.noiseBurst(0.06, { gain: 0.3, filterFreq: 2500 })
  }

  playWhiff() {
    this.ensure()
    this.noiseBurst(0.1, { gain: 0.15, filterFreq: 4000 })
  }

  playKO() {
    this.ensure()
    this.tone(220, 0.6, { type: 'sawtooth', gain: 0.4, sweepTo: 40 })
    this.tone(110, 0.8, { type: 'square', gain: 0.3, sweepTo: 30 })
  }

  playBell() {
    this.ensure()
    const ctx = this.ctx!
    for (const [freq, delay] of [
      [880, 0],
      [660, 0.05],
    ] as const) {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, ctx.currentTime + delay)
      g.gain.linearRampToValueAtTime(0.35, ctx.currentTime + delay + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 1.2)
      osc.connect(g)
      g.connect(this.sfxGain!)
      osc.start(ctx.currentTime + delay)
      osc.stop(ctx.currentTime + delay + 1.3)
    }
  }

  playFatality() {
    this.ensure()
    this.noiseBurst(0.5, { gain: 0.6, filterFreq: 600 })
    this.tone(60, 1.1, { type: 'sawtooth', gain: 0.45, sweepTo: 25 })
    this.tone(500, 0.4, { type: 'square', gain: 0.15, sweepTo: 1200 })
  }

  playCoin() {
    this.ensure()
    this.tone(660, 0.09, { type: 'square', gain: 0.25, sweepTo: 990 })
    this.tone(990, 0.14, { type: 'square', gain: 0.2, sweepTo: 1320 })
  }

  startMusic(mode: MusicMode) {
    const ctx = this.ensure()
    if (this.musicMode === mode) return
    this.musicMode = mode
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer)
      this.musicTimer = null
    }
    if (mode === 'none') return

    const battleNotes = [110, 110, 146.83, 110, 130.81, 110, 98, 110]
    const ominousNotes = [55, 55, 58.27, 55, 51.91, 55]
    const bpm = mode === 'battle' ? 128 : 62
    const stepMs = (60 / bpm) * 1000

    this.beatIndex = 0
    const step = () => {
      const notes = mode === 'battle' ? battleNotes : ominousNotes
      const freq = notes[this.beatIndex % notes.length]
      this.beatIndex++
      const g = this.musicGain!
      this.tone(freq, mode === 'battle' ? 0.16 : 0.5, {
        type: mode === 'battle' ? 'sawtooth' : 'sine',
        gain: mode === 'battle' ? 0.18 : 0.22,
        node: g,
      })
      if (mode === 'battle') {
        this.noiseBurst(0.05, { gain: this.beatIndex % 4 === 0 ? 0.3 : 0.12, filterFreq: 3500, node: g })
      } else if (this.beatIndex % 2 === 0) {
        this.tone(freq / 2, 0.9, { type: 'sine', gain: 0.12, node: g })
      }
    }
    step()
    this.musicTimer = window.setInterval(step, stepMs)
  }

  stopMusic() {
    this.startMusic('none')
  }
}

export const audioEngine = new AudioEngine()
