import * as T from 'three'
const vec = (arr) => new T.Vector3(...arr)
const up = new T.Vector3(0, 1, 0)
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 })
const carbon = 0x17212d,
  tire = 0x11131c,
  metal = 0xb8c9d6,
  white = 0xfbf3de,
  gold = 0xffad21
export const colors = ['#ff3420', '#02c4f5', '#ffcd13', '#9943fa', '#17d79c', '#f65c9e']
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 14, 9)
const tube = new T.CylinderGeometry(1, 1, 1, 8)
const smallBall = new T.SphereGeometry(1, 8, 5),
  smallTube = new T.CylinderGeometry(1, 1, 1, 6)
const scratch = new T.Object3D()
// Combine static parts of each moving assembly into one vertex-colored mesh.
export class Parts {
  constructor(simple = false) {
    this.simple = simple
  }
  pos = []
  normal = []
  col = []
  index = []
  add(geo, color, pos, scale = [1, 1, 1], rot = [0, 0, 0]) {
    scratch.position.fromArray(pos)
    scratch.scale.fromArray(scale)
    if (rot.isQuaternion) scratch.quaternion.copy(rot)
    else scratch.rotation.set(...rot)
    scratch.updateMatrix()
    return this.append(geo, color, scratch.matrix)
  }
  append(geo, color, matrix) {
    const { position, normal } = geo.attributes,
      c = new T.Color(color),
      v = new T.Vector3()
    const n = new T.Matrix3().getNormalMatrix(matrix),
      base = this.pos.length / 3
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      this.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(n)
      this.normal.push(v.x, v.y, v.z)
      this.col.push(c.r, c.g, c.b)
    }
    if (geo.index) for (const j of geo.index.array) this.index.push(base + j)
    else for (let i = 0; i < position.count; i++) this.index.push(base + i)
    return this
  }
  box(c, p, s, r) {
    this.add(cube, c, p, s, r)
  }
  oval(c, p, s, r) {
    this.add(this.simple ? smallBall : ball, c, p, s, r)
  }
  rod(c, p, q, r, tip = r) {
    const a = vec(p),
      b = vec(q),
      d = b.clone().sub(a)
    const geo =
      tip === r
        ? this.simple
          ? smallTube
          : tube
        : new T.CylinderGeometry(tip / r, 1, 1, this.simple ? 6 : 10)
    this.add(
      geo,
      c,
      a.lerp(b, 0.5).toArray(),
      [r, d.length(), r],
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    )
  }
  build(mat = paint) {
    const g = new T.BufferGeometry()
    for (const [key, arr] of [
      ['position', this.pos],
      ['color', this.col],
      ['normal', this.normal],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, 3))
    g.setIndex(this.index)
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
// The source GLB faces +Z. Race coordinates look down the negative Z axis.
export function bike(c, template) {
  const frame = new T.Group()
  const cycle = template.clone()
  cycle.rotation.y = Math.PI
  cycle.position.z = 0.08
  frame.add(cycle)
  frame.name = 'MTB'
  const byName = (name) => cycle.getObjectByName(name)
  const front = byName('wheel_F'),
    rear = byName('wheel_R'),
    bars = byName('handlebar')
  const crank = byName('cranks'),
    left = byName('pedal_L'),
    right = byName('pedal_R')
  const f0 = front.position.clone(),
    r0 = rear.position.clone(),
    fq = front.quaternion.clone()
  const tinted = new Map()
  cycle.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = m.receiveShadow = true
    if (!m.material.name.includes('body')) return
    if (!tinted.has(m.material)) {
      const paint = m.material.clone()
      paint.onBeforeCompile = (shader) => {
        shader.uniforms.lacquer = { value: new T.Color(c) }
        shader.fragmentShader =
          'uniform vec3 lacquer;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
       #include <map_fragment>
       vec3 texel=diffuseColor.rgb;
       float mask=smoothstep(.04,.28,texel.r-max(texel.g,texel.b))*step(texel.g*.38,texel.r);
       diffuseColor.rgb=mix(texel,texel.r*lacquer,mask);
       `,
          )
      }
      tinted.set(m.material, paint)
    }
    m.material = tinted.get(m.material)
  })
  const localX = new T.Vector3(1, 0, 0)
  function update(phase, spin, fork = 0, back = 0, turn = 0) {
    crank.rotation.x = phase - Math.PI * 0.5
    left.rotation.x = right.rotation.x = -crank.rotation.x
    front.quaternion.copy(fq)
    front.rotateOnAxis(localX, spin)
    rear.rotation.x = spin
    bars.rotation.order = 'XYZ'
    bars.rotation.y = turn
    front.position.copy(f0)
    front.position.y += fork
    rear.position.copy(r0)
    rear.position.y += back
  }
  update(1.27, 0)
  return { frame, update }
}
// A loft is a stack of elliptical cross sections. Hand-shaped profiles define
// the chest, padded trousers, calves, gloves and the full-face helmet.
function loft(rows, steps, material, folds = 0, uvPanel = false) {
  const positions = [],
    uv = [],
    indices = [],
    shades = []
  const length = rows.length
  for (let i = 0; i < length; i++) {
    const [y, rx, rz, z = 0, c = 0xffffff] = rows[i]
    for (let j = 0; j <= steps; j++) {
      const a = (j / steps - 0.5) * 2 * Math.PI,
        s = Math.sin(a),
        t = Math.cos(a)
      const fold =
        folds *
        (0.37 * Math.sin(i * 2.68 + 3 * s) +
          0.45 * Math.cos(i * 1.68 - 4 * s) +
          0.5 * Math.sin(7 * a + i * 0.4))
      const span = 1 + fold
      positions.push(s * rx * span, y, z + t * rz * span)
      const v = (y - rows[0][0]) / (rows[length - 1][0] - rows[0][0])
      uv.push(uvPanel ? Math.max(0.002, Math.min(0.998, 0.5 + a * 0.35)) : j / steps, v)
      const shade = new T.Color(c).multiplyScalar(1 + fold * 3.6)
      shades.push(shade.r, shade.g, shade.b)
      const n = i * (steps + 1) + j
      if (i && j) indices.push(n - steps - 2, n - steps - 1, n, n - steps - 2, n, n - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const obj = new T.Mesh(geo, material)
  obj.castShadow = obj.receiveShadow = true
  return obj
}
const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 })
const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.26 })
function jerseyBody(c, full, jersey) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, map: jersey, roughness: 0.87 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.kit = { value: new T.Color(c) }
    s.uniforms.pro = { value: full ? 1 : 0 }
    s.fragmentShader =
      'uniform vec3 kit; uniform float pro;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 panel=vMapUv;
    if(pro<.5 && panel.y>.39 && panel.y<.72)panel.y=.24+.39*(panel.y-.39);
    vec3 shirt=texture2D(map,panel).rgb;
    float red=max(0.,shirt.r-max(shirt.g,shirt.b));
    shirt+=red*(kit-vec3(1.,0.,0.));
    diffuseColor.rgb*=shirt;
    `,
      )
  }
  const body = loft(
    [
      [-0.065, 0.154, 0.125, 0.017],
      [-0.05, 0.169, 0.132, 0.014],
      [-0.04, 0.165, 0.128, 0.018],
      [-0.02, 0.177, 0.134, 0.018],
      [0, 0.165, 0.123, 0.013],
      [0.02, 0.162, 0.125, 0.011],
      [0.032, 0.171, 0.13, 0.011],
      [0.05, 0.155, 0.113, 0.01],
      [0.066, 0.161, 0.121, 0.012],
      [0.08, 0.151, 0.116, 0.009],
      [0.108, 0.158, 0.121, 0.004],
      [0.123, 0.149, 0.114, 0.002],
      [0.15, 0.156, 0.115, 0],
      [0.196, 0.16, 0.12, -0.005],
      [0.22, 0.168, 0.119, -0.007],
      [0.268, 0.176, 0.13, -0.007],
      [0.294, 0.183, 0.13, -0.009],
      [0.33, 0.191, 0.14, -0.012],
      [0.39, 0.21, 0.142, -0.01],
      [0.433, 0.227, 0.128, -0.002],
      [0.457, 0.229, 0.119, 0],
      [0.48, 0.206, 0.11, 0],
      [0.5, 0.163, 0.101, 0.003],
      [0.535, 0.088, 0.083, 0],
      [0.54, 0.074, 0.069, 0],
    ],
    full ? 42 : 20,
    mat,
    0.033,
    true,
  )
  const neck = new Parts(!full)
  neck.rod(0x1e2227, [0, 0.509, 0], [0, 0.667, -0.031], 0.075)
  neck.rod(0x131823, [0, 0.486, 0], [0, 0.54, 0], 0.105, 0.089)
  body.add(neck.build())
  return body
}
function shell(c, full) {
  const black = 0x12161b
  const mesh = loft(
    [
      [-0.129, 0.081, 0.095, 0.016, black],
      [-0.11, 0.111, 0.127, 0.008, black],
      [-0.084, 0.123, 0.139, 0.002, c],
      [-0.077, 0.129, 0.147, 0.004, black],
      [-0.04, 0.135, 0.153, 0.001, black],
      [-0.02, 0.141, 0.156, 0.002, c],
      [-0.009, 0.14, 0.158, 0.001, white],
      [0.002, 0.141, 0.16, 0, black],
      [0.034, 0.141, 0.16, 0.002, black],
      [0.039, 0.143, 0.164, 0.002, c],
      [0.074, 0.135, 0.158, 0.006, c],
      [0.091, 0.13, 0.145, 0.004, black],
      [0.116, 0.111, 0.127, 0.008, black],
      [0.136, 0.078, 0.095, 0.006, black],
      [0.15, 0.04, 0.052, 0.002, c],
      [0.154, 0.002, 0.002, 0, c],
    ],
    full ? 36 : 20,
    enamel,
  )
  const b = new Parts(!full)
  b.oval(black, [0, 0, -0.099], [0.126, 0.084, 0.088])
  b.oval(0x974418, [0, 0.009, -0.119], [0.117, 0.055, 0.076])
  b.oval(0xfa9425, [0, 0.028, -0.13], [0.11, 0.035, 0.067])
  for (let k of [-1, 1]) {
    b.rod(black, [k * 0.123, -0.003, -0.052], [k * 0.043, -0.103, -0.186], 0.025, 0.043)
    b.rod(c, [k * 0.126, -0.04, -0.056], [k * 0.048, -0.108, -0.174], 0.019, 0.032)
    b.oval(0x090b10, [k * 0.133, 0.042, -0.042], [0.014, 0.019, 0.02])
    b.oval(0x88867b, [k * 0.144, 0.042, -0.042], [0.006, 0.01, 0.01])
    b.box(black, [k * 0.073, 0.085, -0.15], [0.114, 0.012, 0.19], [0.13, k * 0.15, k * 0.115])
    b.box(c, [k * 0.074, 0.092, -0.175], [0.034, 0.007, 0.145], [0.13, k * 0.15, k * 0.115])
    b.oval(0x050608, [k * 0.065, 0.119, 0.079], [0.024, 0.012, 0.064], [0.47, -k * 0.22, 0])
    b.oval(0x050608, [k * 0.055, 0.065, 0.138], [0.031, 0.013, 0.021], [0.34, -k * 0.25, 0])
    for (let i = 0; i < 3; i++)
      b.box(
        0x252832,
        [k * (0.035 + i * 0.015), -0.051, 0.139 - i * 0.005],
        [0.009, 0.027, 0.008],
        [-0.23, 0, -0.23 * k],
      )
  }
  b.box(black, [0, 0.101, -0.165], [0.086, 0.013, 0.191], [0.13, 0, 0])
  b.box(black, [0, -0.104, -0.199], [0.108, 0.068, 0.026], [-0.28, 0, 0])
  for (let i = 0; i < 4; i++)
    b.box(0x53595a, [0, -0.122 + i * 0.012, -0.217 + i * 0.003], [0.075, 0.004, 0.006])
  b.box(white, [0, 0.019, 0.165], [0.076, 0.013, 0.002])
  b.box(0xe12120, [0, 0.032, 0.165], [0.076, 0.012, 0.002])
  mesh.add(b.build(enamel))
  return mesh
}
function garment(profile, full) {
  // Distances run down the limb. Extra rings catch highlights at folds and seams.
  const rows = []
  for (let i = 0; i < profile.length; i++) {
    const [u, r, c, front = 1] = profile[i]
    if (i && full && u - profile[i - 1][0] > 0.1) {
      const [prev, r0, c0] = profile[i - 1]
      for (const j of [0.24, 0.4, 0.68])
        rows.push([
          prev + (u - prev) * j,
          (r0 + (r - r0) * j) * (j === 0.4 ? 0.96 : 1.02),
          r0 + (r - r0) * j,
          0,
          c0,
        ])
    }
    rows.push([u, r, r * front, 0, c])
  }
  return loft(rows, full ? 18 : 10, fabric, 0.041)
}
function link(mesh, a, b) {
  mesh.position.copy(a)
  const v = b.clone().sub(a)
  mesh.scale.y = v.length()
  mesh.quaternion.setFromUnitVectors(up, v.normalize())
}
// Two segment IK, given a preferred direction for the knee or elbow.
function joint(a, b, pole, upper, lower) {
  const d = b.clone().sub(a),
    len = Math.max(0.001, d.length())
  d.divideScalar(len)
  pole.addScaledVector(d, -pole.dot(d)).normalize()
  const t = (upper * upper - lower * lower + len * len) / (2 * len)
  const off = Math.sqrt(Math.max(0, upper * upper - t * t))
  return a.clone().addScaledVector(d, t).addScaledVector(pole, off)
}
function limbs(c, full, k) {
  const black = 0x191d21,
    gray = 0x333639
  const upper = garment(
    [
      [-0.255, 0.019, c],
      [-0.16, 0.071, c],
      [0.03, 0.087, c],
      [0.28, 0.082, c],
      [0.34, 0.077, white],
      [0.43, 0.074, white],
      [0.45, 0.074, black],
      [0.77, 0.063, black],
      [0.94, 0.064, gray],
      [1.12, 0.047, black],
    ],
    full,
  )
  const fore = garment(
    [
      [-0.11, 0.05, black],
      [0.12, 0.064, black],
      [0.36, 0.067, gray],
      [0.56, 0.059, black],
      [0.63, 0.055, c],
      [0.79, 0.046, c],
      [0.83, 0.047, black],
      [1, 0.039, black],
    ],
    full,
  )
  const thigh = garment(
    [
      [-0.18, 0.052, black],
      [-0.07, 0.1, black],
      [0.16, 0.104, gray],
      [0.37, 0.097, gray],
      [0.56, 0.093, black],
      [0.68, 0.089, black],
      [0.74, 0.092, gray],
      [0.93, 0.082, black],
      [1.1, 0.067, black],
    ],
    full,
  )
  const shin = garment(
    [
      [-0.13, 0.06, black],
      [0, 0.082, black, 1.19],
      [0.19, 0.079, black, 1.12],
      [0.23, 0.075, gray],
      [0.35, 0.071, black],
      [0.47, 0.066, gray],
      [0.66, 0.051, gray],
      [0.79, 0.044, black],
      [0.84, 0.045, c],
      [0.876, 0.045, c],
      [1.05, 0.042, black],
    ],
    full,
  )
  const shoes = new Parts(!full)
  shoes.oval(black, [0, 0, -0.045], [0.057, 0.067, 0.142])
  shoes.oval(0x28292a, [0, -0.033, -0.048], [0.06, 0.041, 0.149])
  shoes.oval(0x6a6052, [0, -0.061, -0.047], [0.061, 0.021, 0.148])
  for (let i = 0; i < 5; i++)
    shoes.box(0x525559, [0, 0.052 - i * 0.004, -0.017 - i * 0.021], [0.079, 0.008, 0.007], [0, 0.18 * i, 0])
  shoes.box(c, [0, -0.012, 0.09], [0.054, 0.016, 0.008])
  const glove = new Parts(!full)
  glove.oval(black, [0, 0, 0], [0.061, 0.046, 0.058])
  for (let i = 0; i < 4; i++)
    glove.oval(
      i % 2 ? c : black,
      [k * (i - 1.5) * 0.023, 0.008, -0.026],
      [0.013, 0.032, 0.05],
      [-0.3, 0, 0],
    )
  glove.oval(black, [-k * 0.035, -0.026, 0.018], [0.029, 0.016, 0.05])
  return [upper, fore, thigh, shin, shoes.build(), glove.build()]
}
export function rider(color, full, jersey, template) {
  const root = new T.Group(),
    pivot = new T.Group(),
    body = new T.Group(),
    athlete = new T.Group()
  const cycle = bike(color, template)
  const chest = jerseyBody(color, full, jersey),
    head = shell(color, full)
  const hips = loft(
    [
      [-0.105, 0.084, 0.073, 0, carbon],
      [-0.08, 0.147, 0.114, 0.025, tire],
      [-0.015, 0.174, 0.14, 0.021, 0x26272a],
      [0.046, 0.167, 0.121, 0.006, tire],
      [0.076, 0.151, 0.107, 0, tire],
    ],
    full ? 22 : 12,
    fabric,
    0.025,
  )
  athlete.name = 'Pembalap'
  root.add(pivot)
  pivot.add(body)
  pivot.position.y = 0.98
  body.position.y = -0.98
  body.add(cycle.frame, athlete)
  athlete.add(chest, head, hips)
  const sides = [-1, 1].map((k) => {
    const list = limbs(color, full, k)
    athlete.add(...list)
    return list
  })
  function pose(r) {
    const t = r.trick,
      a = t ? Math.PI * Math.min(1, t.t / t.duration) : 0
    const f = (i) => (t?.index === i ? Math.sin(a) : 0)
    pivot.rotation.set(
      t?.index === 3 ? 2 * a : 0,
      t?.index === 1 ? 2 * a : f(0) * 0.67,
      -f(0) * 0.94,
      'YXZ',
    )
    const crank = r.crank ?? 1.46,
      load = r.travel || 0
    cycle.frame.rotation.z = -f(0) * 0.29
    cycle.frame.position.y = -load
    cycle.update(crank, r.spin, load, load, r.steer || 0)
    const kick = Math.max(0, Math.sin((r.attack / 0.52) * Math.PI)) ** 0.73
    const tuck = (r.boost ? 0.093 : 0) + load * 0.85 + (r.braking ? 0.12 : 0)
    const hip = new T.Vector3(
      0.035 * r.lean,
      1.003 - load + 0.014 * Math.cos(crank * 2) - tuck * 0.17 + f(2) * 0.25,
      0.19 + (r.braking ? 0.108 : 0) + f(2) * 0.47,
    )
    hips.position.copy(hip)
    hips.rotation.x = -0.43
    chest.position.copy(hip)
    chest.rotation.x = -0.855 - tuck - 0.13 * r.stun - f(2) * 0.66
    chest.rotation.z = kick * 0.17 * r.side - 0.21 * r.lean
    const torsoPoint = (x, y, z = 0) => new T.Vector3(x, y, z).applyQuaternion(chest.quaternion).add(hip)
    head.position.copy(torsoPoint(0, 0.691, -0.064))
    head.rotation.x = -0.1 - r.stun * 0.56 + tuck * 0.19 + f(2) * 0.15
    head.rotation.y = 0.48 * r.lean
    sides.forEach(([upper, lower, thigh, shin, shoe, glove], i) => {
      const k = i * 2 - 1,
        push = k === r.side ? kick : 0
      const hand = new T.Vector3(k * 0.351, 1.019 - load, -0.416 - k * 0.35 * (r.steer || 0))
      if (k === 1) hand.lerp(torsoPoint(0.5, 0.74, -0.24), Math.sin((Math.PI * r.throwTime) / 0.56))
      const shoulder = torsoPoint(k * 0.205, 0.428, -0.012)
      const elbow = joint(shoulder, hand, new T.Vector3(0.79 * k, 0.04, 0.78), 0.307, 0.298)
      link(upper, shoulder, elbow)
      link(lower, elbow, hand)
      glove.position.copy(hand)
      const foot = new T.Vector3(
        k * 0.159,
        0.427 + 0.17 * Math.cos(crank) * k - load,
        0.13 - 0.17 * Math.sin(crank) * k,
      )
      foot.lerp(new T.Vector3(k * 0.966, 1.04, 0.043), push)
      foot.lerp(new T.Vector3(k * 0.273, 1.435, 1.477), f(2))
      const socket = hip.clone()
      socket.x += k * 0.094
      const knee = joint(
        socket,
        foot,
        new T.Vector3(k * 0.19, -0.12 - f(2) * 2, -1 + f(2) * 1.3),
        0.439,
        0.438,
      )
      link(thigh, socket, knee)
      link(shin, knee, foot)
      shoe.position.copy(foot)
      shoe.rotation.z = -k * push * 1.04
      shoe.rotation.x = -0.04 + 0.16 * k * Math.sin(crank) + f(2) * 0.68
    })
  }
  return { root, pose }
}
