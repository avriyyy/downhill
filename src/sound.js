export class AudioFX {
  constructor() {
    this.on = true
  }
  start() {
    if (!this.on || !window.AudioContext) return
    if (!this.ctx) {
      const ac = (this.ctx = new AudioContext())
      const samples = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
      const channel = samples.getChannelData(0)
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      const wave = ac.createBufferSource()
      wave.buffer = samples
      wave.loop = true
      this.noise = ac.createGain()
      this.noise.gain.value = 0
      this.filter = ac.createBiquadFilter()
      this.filter.type = 'lowpass'
      wave.connect(this.filter).connect(this.noise).connect(ac.destination)
      wave.start()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume()
  }
  speed(speed, air = false) {
    if (!this.ctx) return
    this.filter.frequency.setTargetAtTime(air ? 470 : 240 + speed * 38, this.ctx.currentTime, 0.1)
    this.noise.gain.setTargetAtTime(this.on ? speed * 0.005 : 0, this.ctx.currentTime, 0.075)
  }
  play(type) {
    if (!this.ctx || !this.on) return
    const ac = this.ctx
    const note = (freq, to, duration = 0.13, delay = 0, shape = 'sine') => {
      const osc = ac.createOscillator(),
        gain = ac.createGain(),
        t = ac.currentTime + delay
      osc.type = shape
      osc.frequency.setValueAtTime(freq, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + duration)
      gain.gain.setValueAtTime(0.09, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
      osc.connect(gain).connect(ac.destination)
      osc.start(t)
      osc.stop(t + duration + 0.02)
    }
    if (type === 'finish')
      return [440, 554, 659, 880].forEach((n, i) => note(n, n, 0.46, i * 0.14, 'triangle'))
    if (type === 'pickup' || type === 'success' || type === 'shield') {
      note(670, 800)
      note(990, 1240, 0.26, 0.08)
      return
    }
    if (type === 'hit' || type === 'land' || type === 'kick')
      return note(type === 'hit' ? 156 : 94, 24, 0.19, 0, type === 'hit' ? 'sawtooth' : 'triangle')
    if (type === 'jump' || type === 'trick') return note(185, 510, 0.24, 0, 'triangle')
    if (type === 'go') return note(940, 940, 0.6)
    if (type === 'tick') return note(483, 483, 0.24)
    note(440, 263, 0.079)
  }
}
