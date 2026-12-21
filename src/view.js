import { loadLandscape, loadBike } from './assets'
import * as T from 'three'
import { rider, colors, bike } from './models'
import { createWorld, place, haloMap } from './world'
import { rampHeight } from './race'
function free(scene) {
  const resources = new Set()
  scene.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry) resources.add(o.geometry)
    if (o.material) {
      resources.add(o.material)
      if (o.material.map) resources.add(o.material.map)
      if (o.material.normalMap) resources.add(o.material.normalMap)
    }
  })
  resources.forEach((r) => r.dispose())
}
export class View {
  constructor(canvas) {
    this.canvas = canvas
    this.engine = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.engine.shadowMap.type = T.PCFShadowMap
    this.camera = new T.PerspectiveCamera(60, 1, 0.095, 27000)
  }
  reset() {
    if (this.scene) free(this.scene)
    this.world = null
    this.models = null
    this.focus = null
    this.scene = new T.Scene()
    if (!this.studio) {
      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 128
      const ctx = canvas.getContext('2d'),
        grad = ctx.createLinearGradient(0, 0, 0, 128)
      ;[
        [0, '#a4cef1'],
        [0.33, '#ffffff'],
        [0.51, '#b9ae95'],
        [0.54, '#49433c'],
        [1, '#242421'],
      ].forEach(([x, c]) => grad.addColorStop(x, c))
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 256, 128)
      ctx.fillStyle = '#fff'
      ctx.fillRect(25, 10, 46, 55)
      ctx.fillRect(132, 27, 26, 43)
      this.studio = new T.CanvasTexture(canvas)
      this.studio.mapping = T.EquirectangularReflectionMapping
      this.studio.colorSpace = T.SRGBColorSpace
    }
    this.scene.environment = this.studio
    this.scene.environmentIntensity = 0.52
    this.bubble = null
    this.stone = null
    this.dust = null
    this.race = null
  }
  size(w, h, quality) {
    this.quality = quality
    this.engine.shadowMap.enabled = quality !== 'low'
    this.engine.setPixelRatio(
      Math.min(
        window.devicePixelRatio,
        quality === 'low' ? Math.min(1, Math.sqrt(700000 / (w * h))) : quality === 'high' ? 2 : 1.35,
      ),
    )
    this.engine.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  async loadGarage() {
    this.template = await loadBike(this.engine)
  }
  garage(paint) {
    this.reset()
    this.focus = { root: bike(colors[paint], this.template).frame }
    this.scene.add(this.focus.root)
    const lamp = new T.DirectionalLight(0xffe0c0, 2.8),
      rim = new T.DirectionalLight(0x62caff, 3.4)
    lamp.position.set(-2, 3, 3)
    rim.position.set(2, 1, -3)
    this.scene.add(new T.HemisphereLight(0xe5f7ff, 0xf5c49d, 1.6), lamp, rim)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(2, 3.3),
      new T.MeshBasicMaterial({ color: 0x010915, map: haloMap(), transparent: true }),
    )
    shadow.rotation.x = -Math.PI / 2
    this.focus.root.add(shadow)
    this.scene.environmentIntensity = 0.93
    this.camera.fov = 35
    this.camera.updateProjectionMatrix()
    this.camera.position.set(0, 0.98, Math.max(2.62, 3.75 / this.camera.aspect))
    this.camera.lookAt(0, 0.571, 0)
  }
  preview(angle) {
    this.focus.root.rotation.y = angle
    this.engine.render(this.scene, this.camera)
  }
  async prepare(race, paint) {
    const response = await fetch(window.embeddedTerrain?.[race.track.id] || './' + race.track.id + '.bin')
    if (!response.ok) throw new Error('Medan gagal dimuat')
    const data = new Uint16Array(await response.arrayBuffer())
    if (data.length !== 361 * 321) throw new Error('Medan tidak lengkap')
    this.reset()
    const assets = await loadLandscape(this.engine, race.track.idx)
    this.world = createWorld(this.scene, race, data, assets)
    this.race = race
    const map = haloMap()
    this.models = race.riders.map((r, i) => {
      const avatar = rider(
        colors[(i + paint) % colors.length],
        !i,
        assets.jersey,
        i ? assets.rival : assets.racer,
      )
      const shadow = new T.Mesh(
        new T.PlaneGeometry(1.48, 2.86),
        new T.MeshBasicMaterial({
          map,
          color: 0x25180f,
          transparent: true,
          opacity: 0.71,
          depthWrite: false,
        }),
      )
      this.scene.add(avatar.root, shadow)
      return { ...avatar, shadow }
    })
    this.bubble = new T.Mesh(
      new T.SphereGeometry(1.24, 20, 12),
      new T.MeshBasicMaterial({
        color: 0x55deff,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: T.BackSide,
      }),
    )
    this.scene.add(this.bubble)
    this.stone = new T.Mesh(
      new T.DodecahedronGeometry(0.18),
      new T.MeshLambertMaterial({ color: 0x68594f }),
    )
    this.scene.add(this.stone)
    this.dust = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ color: 0xffdfa7, transparent: true, opacity: 0.56, depthWrite: false }),
      60,
    )
    this.dust.frustumCulled = false
    this.scene.add(this.dust)
    this.puffs = Array.from({ length: 60 }, () => ({ age: 0 }))
    this.camera.fov = 59
    this.smoothX = 0
    this.smoothH = 0
    this.render(0.01)
  }
  render(dt) {
    const { track: tr, player: p, time } = this.race
    const s = p.s
    this.race.riders.forEach((r, i) => {
      const { root, pose, shadow } = this.models[i]
      shadow.visible = root.visible = !i || (!r.finish && r.s - s > -2.85 && r.s - s < 100)
      if (!root.visible) return
      const ramp = tr.ramps.find((o) => r.s > o.s - 6 && r.s <= o.s && Math.abs(r.x - o.x) < o.w)
      const lift = ramp ? rampHeight(r.s, ramp) : 0
      const y = Math.max(lift, r.h)
      place(root, tr, r.s, r.x, y)
      root.rotation.y -= Math.atan2(r.dx, Math.max(r.v, 9)) * 0.68
      root.rotation.x = r.pitch
      root.rotation.z = r.lean + (r.stun ? 0.8 * r.stun * r.side : 0)
      place(shadow, tr, r.s, r.x, 0.037 + lift)
      shadow.rotation.x = tr.pitch(r.s) - Math.PI / 2 + (lift ? 0.25 : 0)
      shadow.material.opacity = 0.71 / (r.h + 1)
      pose(r)
    })
    this.bubble.visible = !!this.race.shield
    this.bubble.position.copy(this.models[0].root.position)
    this.bubble.position.y += 1
    const shot = this.race.shots[0]
    this.stone.visible = !!shot
    if (shot) {
      const f = shot.t / shot.duration,
        a = shot.from,
        b = shot.target
      place(
        this.stone,
        tr,
        a.s + (b.s - a.s) * f,
        a.x + (b.x - a.x) * f,
        1.34 + a.h + (b.h - a.h) * f + 2 * Math.sin(f * Math.PI),
      )
    }
    let dustIndex = 0
    const o = new T.Object3D()
    for (const particle of this.puffs) {
      if (particle.age <= 0) {
        if (!p.h && p.v > 4 && Math.random() < dt * (1.25 + p.slip * 3 + (p.braking ? 2 : 0))) {
          particle.age = 0.52
          particle.x = tr.x(s) + p.x
          particle.y = tr.y(s) + 0.13
          particle.z = -s + 0.62
          particle.dx = (Math.random() - 0.5) * 3
          particle.dy = Math.random() * 1.25
        } else continue
      }
      particle.age -= dt
      particle.x += particle.dx * dt
      particle.y += particle.dy * dt
      o.position.set(particle.x, particle.y, particle.z)
      o.scale.setScalar(Math.max(0.001, particle.age * 0.12))
      o.updateMatrix()
      this.dust.setMatrixAt(dustIndex++, o.matrix)
    }
    this.dust.count = dustIndex
    this.dust.instanceMatrix.needsUpdate = true
    const cam = this.camera,
      portrait = cam.aspect < 0.96
    const dist = portrait ? 5.06 : 4.02,
      trail = s - dist
    this.smoothX += (p.x - this.smoothX) * (1 - Math.exp(-dt * 13))
    this.smoothH += (this.models[0].root.position.y - tr.y(s) - this.smoothH) * (1 - Math.exp(-dt * 8))
    cam.position.set(tr.x(trail) + this.smoothX * 0.87, tr.y(trail) + 2.16 + this.smoothH * 0.75, -trail)
    cam.lookAt(tr.x(s + 6) + this.smoothX * 0.71, tr.y(s + 6) + 1.56 + this.smoothH * 0.54, -s - 6)
    cam.rotateZ(p.lean * 0.071)
    cam.fov += ((portrait ? 69 : 56) + p.v * 0.16 + (p.boost ? 4 : 0) - cam.fov) * (1 - Math.exp(-dt * 5))
    cam.updateProjectionMatrix()
    this.world(p, cam, time, this.quality === 'low')
    this.engine.render(this.scene, cam)
  }
}
