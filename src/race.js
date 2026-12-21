export const tracks = [
  {
    id: 'bromo',
    name: 'Bromo',
    place: 'Jawa Timur',
    length: 2400,
    grade: 0.165,
    level: 'Normal',
    width: 5.1,
    start: 2524,
  },
  {
    id: 'merapi',
    name: 'Merapi',
    place: 'Jawa Tengah',
    length: 3000,
    grade: 0.2,
    level: 'Sulit',
    width: 4.7,
    start: 2155,
  },
  {
    id: 'rinjani',
    name: 'Rinjani',
    place: 'Lombok, NTB',
    length: 3600,
    grade: 0.225,
    level: 'Ekstrem',
    width: 4.45,
    start: 2706,
  },
]
export const tricks = ['Tabletop', '360°', 'Superman', 'Backflip']
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const timeText = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((v) => ('0' + v).slice(-2)).join(':') +
  '.' +
  ('0' + Math.floor((t * 100) % 100)).slice(-2)
export function course(idx) {
  const track = tracks[idx]
  // Wide sweeping bends, forest slalom and a tight caldera traverse.
  const path = [
    (s) => 14 * Math.sin(s * 0.019) + 6 * Math.sin(s * 0.039 + 2) + 2.3 * Math.sin(s * 0.078 - 1),
    (s) => 10 * Math.sin(s * 0.033) + 6.3 * Math.sin(s * 0.055 + 2) + 2.7 * Math.sin(s * 0.079 - 1.9),
    (s) => 14 * Math.sin(s * 0.027) + 6 * Math.sin(s * 0.054 + 2.4) + 3.2 * Math.sin(s * 0.091 + 1.1),
  ][idx]
  // Straight run-outs follow the launch line so a rider can land on the trail
  // without being pulled around a bend in the air.
  const pathSamples = new Float32Array(track.length + 406)
  const x = (s) => {
    const p = clamp(s + 120, 0, pathSamples.length - 2),
      i = Math.floor(p)
    return pathSamples[i] + (pathSamples[i + 1] - pathSamples[i]) * (p - i)
  }
  const yaw = (s) => Math.atan((x(s - 1) - x(s + 1)) * 0.5)
  const y = (s) =>
    -track.grade * s +
    1.65 * Math.cos(s * (0.039 + 0.006 * idx)) +
    0.52 * Math.sin(s * (0.088 + 0.01 * idx)) +
    0.085 * Math.sin(s * 0.25)
  const pitch = (s) => Math.atan((y(s + 1) - y(s - 1)) * 0.5 * Math.cos(yaw(s)))
  const width = (s) => track.width + 0.32 * Math.cos(s * 0.05)
  const items = [],
    hazards = [],
    ramps = []
  const rnd = random(38 + idx * 1171)
  const lanes = [-2.7, 0, 2.7],
    lane = () => lanes[Math.floor(rnd() * 3)]
  for (let s = 108; s < track.length - 65; s += 140 + Math.round(rnd() * 80)) {
    ramps.push({ s, x: s === 108 ? 0 : lane(), w: 1.9 })
  }
  for (let s = 24, i = 0; s < track.length - 30; s += 38 + Math.round(rnd() * 15), i++) {
    const ramp = ramps.find((r) => s > r.s - 18 && s < r.s + 30)
    if (ramp) continue
    const type = ['energy', 'stone', 'energy', 'shield', 'stone', 'energy', 'nitro'][i % 7]
    items.push({ s, x: i < 2 ? 0 : lane(), type })
  }
  for (let s = 154; s < track.length - 60; s += Math.floor(56 - idx * 10 + rnd() * 52)) {
    if (ramps.some((r) => s > r.s - 24 && s < r.s + 45) || items.some((o) => Math.abs(s - o.s) < 9))
      continue
    hazards.push({ s, x: lane(), type: rnd() > 0.55 ? 'log' : 'rock' })
  }
  for (let i = 0; i < pathSamples.length; i++) {
    const s = i - 120
    const ramp = ramps.find((o) => s > o.s - 36 && s < o.s + 62)
    let value = path(s)
    if (ramp) {
      const target = path(ramp.s) + ((path(ramp.s + 27) - path(ramp.s)) * (s - ramp.s)) / 27
      const w = clamp((Math.abs(s - ramp.s - 13) - 18) / 31, 0, 1)
      value = target + (value - target) * w * w * (3 - 2 * w)
    }
    pathSamples[i] = value
  }
  return { ...track, idx, x, y, yaw, pitch, width, items, hazards, ramps }
}

const G = 9.81
const wheelbase = 1.255
export function rampHeight(s, ramp) {
  const fraction = clamp((s - ramp.s + 6) / 6, 0, 1)
  return 1.55 * fraction * (0.58 + 0.42 * fraction)
}
function takeoff(r, tr, kick, base = 0) {
  const pitch = tr.pitch(r.s)
  const speed = r.v
  r.h = base + 0.001
  r.vy = speed * Math.sin(pitch) + kick
  r.airPitch = pitch + Math.atan2(kick, Math.max(speed, 7)) * 0.81
  // Hold world heading during flight; there is no tyre force in mid-air.
  r.airX = tr.x(r.s) + r.x
  r.airVX = r.dx - speed * Math.sin(tr.yaw(r.s))
  r.airZ = Math.max(0.01, speed * Math.cos(tr.yaw(r.s)) * Math.cos(pitch))
  r.v *= Math.cos(pitch)
}
// Ground forces, in metres and seconds. Steering acts through a limited
// lateral tyre force. Braking consumes some of that same traction budget.
function ride(r, tr, dt, input, brake, power, nitro, bend) {
  if (r.h > 0) {
    r.lean *= Math.exp(-dt * 2.1)
    r.steer += (input * 0.16 - r.steer) * (1 - Math.exp(-5 * dt))
    return
  }
  const speed = r.v,
    theta = tr.pitch(r.s),
    mass = 86
  const edge = clamp((Math.abs(r.x) - tr.width(r.s) + 1.45) / 1.45, 0, 1)
  const soil = [0.9, 0.82, 0.77][tr.idx]
  const normal = G * Math.cos(theta)
  const grip = normal * soil * (1 - 0.4 * edge)
  const braking = brake ? grip * 0.85 : 0
  const rolling = (0.022 + 0.088 * edge + 0.005 * tr.idx) * normal
  const drag = (0.5 * 1.08 * (r.boost ? 0.37 : 0.51) * speed * speed) / mass
  const drive = Math.min(3.1, power / Math.max(1.4, speed) / mass)
  const weight = -G * Math.sin(theta)
  const traction = Math.sqrt(Math.max(0, grip * grip - braking * braking))
  const response = 1 - Math.exp(-dt * 8.7)
  const maxAngle = 0.48 / (1 + speed * 0.062)
  r.steer += (-input * maxAngle - r.steer) * response
  const target = -Math.sin(r.steer) * speed * 1.6
  const centrifugal = bend * speed * speed
  const request = (target - r.dx) * 3.75 - centrifugal * 0.93
  const lateral = clamp(request, -traction, traction)
  r.dx += (lateral + centrifugal) * dt
  r.slip = clamp((Math.abs(request) - traction) / 12, 0, 1)
  const scrub = Math.abs(r.dx) * 0.064 + 1.65 * r.slip + edge * 1.05
  const accel = weight + drive - drag - rolling - scrub - braking + (nitro ? 4.1 : 0) - (r.stun ? 3.8 : 0)
  r.v = clamp(speed + accel * dt, 0, 34)
  if (brake && speed < 0.15) r.v = 0
  r.braking = brake
  r.lean += (Math.atan2(-lateral, normal) - r.lean) * (1 - Math.exp(-dt * 6.2))
  const cadence = power > 0 ? clamp(speed * 0.96, 0, 10.2) : 0
  if (cadence > 0) r.crank += dt * cadence
  else r.crank += dt * Math.sin(1.57 - r.crank) * 5
}
function suspension(r, tr, dt) {
  const slope = tr.pitch(r.s)
  const curve = (tr.pitch(r.s + wheelbase * 0.5) - tr.pitch(r.s - wheelbase * 0.5)) / wheelbase
  const roughness = 0.006 * Math.sin(r.s * 1.28) + 0.005 * Math.cos(r.s * 2.79 + r.x)
  const target = r.h
    ? 0
    : clamp(0.036 + curve * r.v * r.v * 0.003 + roughness + (r.braking ? 0.024 : 0), 0.012, 0.119)
  r.damper += dt * (420 * (target - r.travel) - 26 * r.damper)
  r.travel = clamp(r.travel + dt * r.damper, 0, 0.148)
  const ramp = tr.ramps.find((o) => r.s > o.s - 6 && r.s <= o.s && Math.abs(r.x - o.x) < o.w)
  const pitch = r.h
    ? r.airPitch
    : slope +
      (ramp ? Math.atan(((0.58 + (0.84 * (r.s - ramp.s + 6)) / 6) * 1.55) / 6) : 0) -
      (r.braking ? 0.049 : 0)
  r.pitchSpeed += dt * (225 * (pitch - r.pitch) - 22 * r.pitchSpeed)
  r.pitch += r.pitchSpeed * dt
}

const names = ['Kamu', 'Dimas', 'Aruna', 'Reza', 'Sari', 'Bayu']
const lanes = [0, -2.2, 2.3, -1.8, 1.9, 0.15]
export class Race {
  constructor(track, notify = () => {}) {
    this.track = track
    this.notify = notify
    this.riders = names.map((name, id) => ({
      name,
      id,
      x: lanes[id],
      s: [0, 1.5, 2, 6, 6.5, 10][id],
      dx: 0,
      v: 0,
      h: 0,
      vy: 0,
      stun: 0,
      immunity: 0,
      attack: 0,
      side: 1,
      throwTime: 0,
      air: 0,
      chain: 0,
      trick: null,
      spin: 0,
      finish: 0,
      windup: 0,
      aiCooldown: 6 + id,
      boost: false,
      compression: 0,
      lean: 0,
      steer: 0,
      travel: 0.035,
      damper: 0,
      pitch: track.pitch(0),
      pitchSpeed: 0,
      crank: 1.57,
      slip: 0,
      braking: false,
    }))
    this.player = this.riders[0]
    this.items = track.items.map((item) => ({ ...item, taken: false }))
    this.stones = 0
    this.energy = 66
    this.shield = 0
    this.nitro = 0
    this.points = 0
    this.hits = 0
    this.styles = 0
    this.top = 0
    this.time = 0
    this.countdown = 3
    this.result = null
    this.shots = []
    this.nextTrick = 0
    this.lastTick = 4
  }
  get position() {
    const p = this.player
    return 1 + this.riders.slice(1).filter((r) => r.finish || r.s > p.s).length
  }
  hit(r, side, impact = 1) {
    if (r.immunity > 0 || r.finish) return false
    if (!r.id && this.shield > 0) {
      this.shield = 0
      r.immunity = 1.6
      this.notify('Perisai menahan benturan', 'shield')
      return false
    }
    r.v *= 0.48
    r.stun = 0.66 * impact
    r.immunity = 1.6
    r.dx = side * 5
    r.side = side
    r.trick = null
    r.chain = 0
    r.windup = 0
    if (r.id === 0) this.notify('Terhantam!', 'hit')
    else {
      this.hits++
      this.points += 150
      this.notify(r.name + ' kena!  +150', 'success')
    }
    return true
  }
  action(key, dir = 0) {
    let p = this.player
    if (this.countdown > 0 || this.result || p.stun > 0) return
    if (key === 'jump' && p.h === 0) {
      const ramp = this.track.ramps.find((o) => p.s > o.s - 6 && p.s <= o.s && Math.abs(p.x - o.x) < o.w)
      takeoff(p, this.track, 3.42 + (ramp ? 0.23 * p.v : 0), ramp ? rampHeight(p.s, ramp) : 0)
      this.notify('', 'jump')
    }
    if (key === 'kick' && !p.attack) {
      const opponents = this.riders
        .slice(1)
        .filter(
          (r) =>
            !r.finish &&
            Math.abs(r.s - p.s) < 2.8 &&
            Math.abs(r.x - p.x) < 2.7 &&
            Math.abs(p.h - r.h) < 1.7,
        )
      const target = opponents.sort(
        (a, b) => Math.hypot(a.x - p.x, a.s - p.s) - Math.hypot(b.x - p.x, b.s - p.s),
      )[0]
      p.side = target ? Math.sign(target.x - p.x) || 1 : dir || -p.side
      p.attack = 0.52
      this.notify('', 'kick')
      if (target) this.hit(target, p.side)
    }
    if (key === 'stone' && !p.throwTime) {
      if (!this.stones) return this.notify('Ambil batu dulu', 'warning')
      const target = this.riders
        .slice(1)
        .filter((r) => r.s > p.s - 1 && r.s < p.s + 62 && !r.finish)
        .sort((a, b) => a.s - b.s)[0]
      if (!target) return this.notify('Tidak ada target di depan', 'warning')
      p.throwTime = 0.56
      this.stones--
      this.shots.push({
        from: { s: p.s, x: p.x, h: p.h },
        target,
        duration: 0.19 + (target.s - p.s) * 0.008,
        t: 0,
      })
      this.notify('', 'kick')
    }
    if (key === 'trick' && p.h > 0 && !p.trick) {
      const index = dir < 0 ? 1 : dir > 0 ? 3 : this.nextTrick++ % 4
      p.trick = { index, t: 0, duration: [0.46, 0.62, 0.55, 0.68][index] }
      this.notify(tricks[index] + (p.chain ? ' ×' + (p.chain + 1) : ''), 'trick')
    }
  }
  collect(o) {
    o.taken = true
    let text
    if (o.type === 'energy') {
      this.energy = clamp(this.energy + 36, 0, 100)
      text = '+36 energi'
    }
    if (o.type === 'stone') {
      this.stones += 2
      text = '+2 batu'
    }
    if (o.type === 'shield') {
      this.shield = 14
      text = 'Perisai aktif'
    }
    if (o.type === 'nitro') {
      this.nitro = 4
      text = 'Turbo!'
    }
    this.points += 25
    this.notify(text, 'pickup')
  }
  step(dt, keys) {
    if (this.result) return
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt)
      let n = Math.ceil(this.countdown)
      if (n !== this.lastTick) {
        this.notify('', n ? 'tick' : 'go')
        this.lastTick = n
      }
      if (!n) for (const r of this.riders) r.v = 3.4
      return
    }
    this.time += dt
    const p = this.player,
      track = this.track
    this.shield = Math.max(0, this.shield - dt)
    this.nitro = Math.max(0, this.nitro - dt)
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i]
      shot.t += dt
      if (shot.t >= shot.duration) {
        this.hit(shot.target, 1)
        this.shots.splice(i, 1)
      }
    }
    for (const r of this.riders) {
      if (r.finish) continue
      const id = r.id,
        start = r.s
      for (const key of ['stun', 'immunity', 'attack', 'throwTime', 'aiCooldown', 'compression'])
        r[key] = Math.max(0, r[key] - dt)
      const bend = (track.yaw(start + 3) - track.yaw(start - 3)) / 6
      const edge = track.width(start)
      if (!id) {
        const steer = Number(!!keys.right) - Number(!!keys.left)
        const braking = keys.brake && r.h === 0
        const pedaling = keys.boost && !r.h && !braking && !r.stun && this.energy > 0
        r.boost = pedaling || this.nitro > 0
        this.energy = clamp(this.energy + dt * (pedaling ? -12 : keys.boost ? 0 : 4.8), 0, 100)
        const watts = braking || r.stun ? 0 : pedaling ? 1060 : r.v < 8 ? 435 : r.v < 16 ? 205 : 0
        ride(r, track, dt, r.stun ? 0 : steer, braking, watts, this.nitro > 0, bend)
      } else {
        const gap = clamp((p.s - r.s) * 0.042, -2.4, 2.2)
        const pace = 19.8 + track.idx * 1.14 - id * 0.47 + gap + Math.sin(this.time * 0.7 + id) * 1.4

        let target = lanes[id] * 0.92 + Math.sin(r.s * 0.035 + id) * 1.05
        const obstacle = track.hazards.find(
          (o) => o.s >= r.s - 2 && o.s < r.s + 18 && Math.abs(o.x - target) < 1.6,
        )
        if (obstacle) target = obstacle.x > 0 ? -1 : 2
        const steerAI = clamp((target - r.x) * 0.42 - r.dx * 0.12, -1, 1)
        const watts = clamp((pace - r.v) * 90 + 126 - id * 18, 0, 616 - id * 46)
        ride(r, track, dt, r.stun ? 0 : steerAI, r.v > pace + 2, r.stun ? 0 : watts, false, bend)
        const close = Math.abs(r.s - p.s) < 2.7 && Math.abs(r.x - p.x) < 2.55 && Math.abs(r.h - p.h) < 1
        if (r.windup > 0) {
          r.windup = Math.max(0, r.windup - dt)
          if (!r.windup && !r.stun) {
            r.attack = 0.52
            if (close && !p.immunity) this.hit(p, r.side, 0.7)
          }
        } else if (!r.aiCooldown && !r.stun && close && !p.immunity) {
          r.windup = 0.62
          r.side = Math.sign(p.x - r.x) || 1
          r.aiCooldown = 9 + id
          this.notify('Serangan dari ' + (r.side > 0 ? 'kiri!' : 'kanan!'), 'warning')
        }
      }
      suspension(r, track, dt)
      if (!r.h) r.x += dt * r.dx
      if (!r.h && Math.abs(r.x) > edge) {
        r.v = Math.max(0, r.v - Math.abs(r.dx) * 0.28)
        r.x = Math.sign(r.x) * (edge - 0.06)
        r.dx *= -0.35
      }
      const forward = r.h
        ? r.airZ
        : r.v * Math.cos(track.pitch(start)) * Math.cos(track.yaw(start)) * Math.cos(r.steer)
      r.s += forward * dt
      r.spin += (dt * r.v) / 0.38
      const ramp = track.ramps.find((b) => start < b.s && r.s >= b.s && Math.abs(r.x - b.x) < b.w)
      if (!r.h && ramp) {
        takeoff(r, track, r.v * 0.318, 1.55)
        if (!id) this.notify('', 'jump')
        if (id && id % 2 && r.v > 14) r.trick = { index: id % 4, t: 0, duration: 1 }
      } else if (r.h > 0) {
        r.air += dt
        r.h += r.vy * dt - 0.5 * G * dt * dt + track.y(start) - track.y(r.s)
        r.vy -= G * dt
        r.airX += r.airVX * dt
        r.x = r.airX - track.x(r.s)
        r.dx = r.airVX + r.v * Math.sin(track.yaw(r.s))
        const airTarget = Math.atan2(r.vy, Math.max(r.v, 7))
        r.airPitch += (airTarget - r.airPitch) * (1 - Math.exp(-5 * dt))
        if (r.trick) {
          r.trick.t += dt
          if (r.trick.t >= r.trick.duration) {
            r.chain++
            r.trick = null
          }
        }
        if (r.h <= 0) {
          const impact = Math.max(0, r.v * Math.sin(track.pitch(r.s)) - r.vy)
          r.damper = impact * 0.6
          r.v = Math.max(
            0,
            r.v * Math.cos(track.pitch(r.s)) + r.vy * Math.sin(track.pitch(r.s)) - impact * 0.07,
          )
          if (Math.abs(r.x) > edge + 0.6 && !id) this.hit(r, -Math.sign(r.x), 0.86)
          r.x = clamp(r.x, -edge, edge)
          r.h = 0
          r.air = 0
          r.compression = 0.26
          if (r.trick && r.trick.t < r.trick.duration * 0.84) {
            if (!id) {
              r.v *= 0.5
              r.stun = 0.55
              this.notify('Trik belum selesai!', 'hit')
            }
          } else if (!id && r.chain) {
            let score = 250 * r.chain * r.chain
            this.points += score
            this.styles += r.chain
            this.energy = Math.min(100, this.energy + 16 * r.chain)
            this.notify((r.chain > 1 ? 'Kombo ×' + r.chain : 'Trik mulus') + '  +' + score, 'success')
          } else if (!id) this.notify('', 'land')
          r.chain = 0
          r.trick = null
        }
      }
      if (!id) {
        this.top = Math.max(this.top, r.v)
        for (const o of this.items)
          if (!o.taken && Math.abs(o.s - p.s) < 1.4 && Math.abs(o.x - p.x) < 1.45 && p.h < 2.3)
            this.collect(o)
        for (const o of track.hazards)
          if (
            start < o.s &&
            p.s >= o.s &&
            Math.abs(p.x - o.x) < (o.type === 'rock' ? 1.1 : 1.64) &&
            p.h < 0.75
          )
            this.hit(p, Math.sign(p.x - o.x) || 1)
      }
      if (r.s >= track.length) {
        r.s = track.length
        r.finish = this.time
      }
    }
    // Resolve side contact in track coordinates, keeping riders on the road.
    for (let i = 0; i < this.riders.length; i++) {
      const a = this.riders[i]
      if (a.finish) continue
      for (let j = i + 1; j < this.riders.length; j++) {
        const b = this.riders[j]
        if (b.finish || Math.abs(a.h - b.h) > 0.92) continue
        const overlap = 1 - (Math.abs(a.s - b.s) / 1.82) ** 2
        if (overlap <= 0) continue
        const offset = a.x - b.x
        const push = 0.88 * Math.sqrt(overlap) - Math.abs(offset)
        if (push <= 0) continue
        const dir = Math.sign(offset) || 1
        const edge = track.width(a.s)
        a.x = clamp(a.x + push * dir * 0.5, -edge, edge)
        b.x = clamp(b.x - push * dir * 0.5, -edge, edge)
      }
    }
    if (p.finish)
      this.result = {
        position: this.position,
        time: p.finish,
        points: this.points + 200 * (7 - this.position),
        hits: this.hits,
        styles: this.styles,
        top: Math.round(this.top * 3.6),
      }
  }
}
