import * as T from 'three'
import { Parts } from './models'
import { random, clamp, rampHeight } from './race'
const themes = [
  {
    sky: 0x187cb7,
    haze: 0xffe0ae,
    mist: 0xffe6bd,
    dirt: 0xcd8752,
    grass: 0x9eaa44,
    tree: 0x245943,
    rock: 0x746155,
    light: 0xffdcac,
    azimuth: -0.43,
  },
  {
    sky: 0x086bb9,
    haze: 0xd2f4ff,
    mist: 0xd0edff,
    dirt: 0xac7a54,
    grass: 0x6aa34e,
    tree: 0x165346,
    rock: 0x5d6675,
    light: 0xfff3d6,
    azimuth: 0.5,
  },
  {
    sky: 0x5b70c5,
    haze: 0xffbd96,
    mist: 0xffcfb9,
    dirt: 0xc5744b,
    grass: 0xb7913e,
    tree: 0x3d5a4a,
    rock: 0x75646c,
    light: 0xffcf9d,
    azimuth: -0.58,
  },
]
const color = (c) => new T.Color(c)
export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
function sky(theme, photo) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      panorama: { value: photo },
      horizon: { value: color(theme.haze) },
      sun: { value: new T.Vector3(theme.azimuth, 0.17, -1).normalize() },
    },
    vertexShader: `varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray;uniform sampler2D panorama; uniform vec3 horizon,sun;
    void main(){
      vec3 d=normalize(ray);
      float h=asin(d.y)/3.14159, rad=length(d-sun);
      vec2 uv=vec2(0.59+atan(d.x,-d.z)/6.283185+sun.x*.15,.509+max(h,.0)*.89);
      vec3 c=texture2D(panorama,uv).rgb;
      c=mix(horizon,c,smoothstep(-.04,.063,h));
      c*=mix(vec3(1.),horizon,.23);
      c+=vec3(1.,.68,.35)*(.2*exp(-rad*3.)+.68*exp(-rad*10.));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  const m = new T.Mesh(new T.SphereGeometry(23600, 32, 20), mat)
  m.renderOrder = -100
  return m
}
function earth(a, idx) {
  const m = new T.MeshStandardMaterial({
    map: a.track,
    normalMap: a.normal,
    roughness: 0.96,
    vertexColors: true,
  })
  m.normalScale.setScalar(0.89)
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      turf: { value: a.grass },
      turfNormal: { value: a.grassNormal },
      crag: { value: a.stone },
      tint: { value: new T.Color([0xeac986, 0x9db987, 0xe5b36c][idx]) },
    })
    shader.vertexShader =
      'varying vec2 vTrail;attribute vec2 trail;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTrail=trail;')
    shader.fragmentShader =
      'varying vec2 vTrail;uniform sampler2D turf,turfNormal,crag; uniform vec3 tint;\n' +
      shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      vec2 tc=vMapUv;
      vec3 grass=texture2D(turf,tc*.65).rgb;
      vec3 stone=texture2D(crag,tc*.38).rgb;
      float variation=texture2D(map,tc*.21).r;
      float edge=smoothstep(-1.15,.55,vTrail.x+grass.r*3.5-variation*1.6);
      vec3 soil=texture2D(map,tc).rgb;
      float groove=1.-smoothstep(.025,.19,abs(sin(vTrail.y*2.23+.07*sin(tc.y*2.)+.09*variation)));
      soil=mix(soil,texture2D(map,tc*vec2(1.4,.35)).rgb,groove*.55);
      soil*=1.02+.75*variation-.28*groove;
      vec3 verge=mix(grass*tint*2.3,stone*.87,smoothstep(.18,.48,variation));
      diffuseColor.rgb*=mix(soil,verge,edge);
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(turfNormal,tc*.65).xyz,edge)*2.-1.;
      mapN.xy*=normalScale;
      normal=normalize(tbn*mapN);
    `,
      )
  }
  return m
}
function mountainMaterial(map, assets) {
  const m = new T.MeshBasicMaterial({ map, fog: false, side: T.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.stone = { value: assets.stone }
    s.uniforms.slope = { value: assets.grass }
    s.vertexShader =
      'varying vec3 relief;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrelief=position;')
    s.fragmentShader =
      'varying vec3 relief;uniform sampler2D stone,slope;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 uvM=relief.xz+vec2(relief.y*.27,relief.y*.32);
      vec3 base=texture2D(map,vMapUv).rgb;
      vec3 grain=texture2D(stone,uvM*.0024).rgb;
      float coverage=texture2D(slope,uvM*.00073).r;
      float ridge=texture2D(stone,uvM*vec2(.0061,.0015)).g;
      float near=1.-smoothstep(3000.,12000.,length(relief));
      float water=step(base.r*1.95,base.b)*step(base.g*1.28,base.b);
      vec3 outcrop=base*(.46+grain*1.28+coverage*2.0+ridge*1.3);
      diffuseColor.rgb*=mix(base,outcrop,near*(1.-water)*.84);
    `,
      )
  }
  return m
}
function boulder() {
  const g = new T.IcosahedronGeometry(1, 2)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const k = 1 + 0.13 * Math.sin(x * 7 + y * 4.46) * Math.cos(z * 6) + 0.095 * Math.cos(z * 2.3 + x * 6)
    pos.setXYZ(i, (x + y * 0.2) * k, y * k, z * k)
  }
  g.computeVertexNormals()
  return g
}
// The distant mesh keeps the sampled ridges. Compress the approach to the
// mountains and add vertical relief so their profile stays visible at race scale.
function volcano(track, data, theme, assets) {
  const g = new T.BufferGeometry(),
    p = [],
    uv = [],
    faces = [],
    shadeData = new Uint8Array(data.length * 4)
  const width = 361,
    height = 321
  const valley = [2130, 1480, 2002][track.idx]
  const haze = color(theme.mist),
    shade = color([0x183657, 0x213959, 0x35275e][track.idx])
  const sand = color([0xf4a368, 0x929598, 0xf39667][track.idx]),
    forest = color([0x839440, 0x66a650, 0xa27941][track.idx])
  const rnd = random(334)
  const scale = [1.94, 1.29, 1.44][track.idx]
  const floor = [-364, -720, -891][track.idx]
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const ix = j * width + i,
        t = (i - 180) / 180,
        u = j / 320
      const x = t * (5200 + 5400 * t * t),
        d = u * (8500 + 9500 * u * u)
      const elev = data[ix]
      const fade = clamp((d - [350, 450, 740][track.idx]) / 1300, 0, 1)
      p.push(x, floor + (elev - valley) * scale * fade - 460 * (1 - fade), -d)
      const lake = track.idx === 2 && Math.abs(elev - valley) < 3
      const dx = (data[ix - 1] || elev) - (data[ix + 1] || elev),
        dz = (data[ix + width] || elev) - (data[ix - width] || elev)
      const slope = Math.hypot(dx, dz)
      const sun = clamp(
        (13 + dx * (theme.azimuth < 0 ? -1 : 1) * 1.43 + dz * 0.17) / Math.hypot(40, dx, dz),
        0,
        1,
      )
      const dry =
        track.idx === 0
          ? elev < 2170 || (x < -260 && d < 4500)
            ? 1
            : 0.18
          : clamp((elev - (track.idx === 1 ? 2040 : 2380)) / 580, 0.08, 1)
      const col = forest
        .clone()
        .lerp(sand, dry)
        .multiplyScalar(0.66 + rnd() * 0.49)
      col.lerp(shade, clamp(0.97 - sun * 0.93, 0.04, 0.99))
      if (lake) col.set(0x168faf).lerp(color(0x87f7fb), 0.03 + rnd() * 0.055)
      const dist = Math.hypot(x, d)
      const mist = lake ? 0 : clamp(1 - (elev - valley) / 200, 0, 1) * 0.17
      col.lerp(haze, clamp(0.015 + dist / 26500 + mist, 0.045, 0.91)).convertLinearToSRGB()
      shadeData.set(
        [Math.min(255, col.r * 255), Math.min(255, col.g * 255), Math.min(255, col.b * 255), 255],
        ix * 4,
      )
      uv.push((i + 0.5) / width, (j + 0.5) / height)
      // The color texture preserves the full DEM shading even on a coarser grid.
      if (i % 2 === 0 && j % 2 === 0 && i && j)
        faces.push(ix - 2 * width - 2, ix - 2 * width, ix, ix - 2 * width - 2, ix, ix - 2)
    }
  const map = new T.DataTexture(shadeData, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  return new T.Mesh(g, mountainMaterial(map, assets))
}
function vapor(tr) {
  const group = new T.Group(),
    rnd = random(954)
  const map = haloMap()
  const plume = tr.idx === 0 ? [-570, 88, -3650] : [-80, 1130, -7200]
  if (tr.idx !== 2)
    for (let i = 0; i < 25; i += 2) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map,
          color: tr.idx ? 0xf5faff : 0xfff4df,
          opacity: 0.55 - i * 0.02,
          depthWrite: false,
          fog: false,
        }),
      )
      sprite.position.set(plume[0] + Math.sin(i * 0.4) * 26 - i * i * 1.27, plume[1] + i * 22, plume[2])
      sprite.scale.set(180 + i * 14, 183 + i * 7, 1)
      group.add(sprite)
    }
  for (let i = 0; i < 17; i++) {
    const mist = new T.Sprite(
      new T.SpriteMaterial({ map, color: 0xfff6e0, opacity: 0.18, depthWrite: false, fog: false }),
    )
    mist.position.set((rnd() - 0.5) * 9700, -260 + rnd() * 177, -1800 - rnd() * 3200)
    mist.scale.set(380 + rnd() * 1900, 77 + rnd() * 175, 1)
    group.add(mist)
  }
  return group
}
function bank(s, x, tr) {
  const l = Math.abs(x) - tr.width(s)
  if (l < 0) return 0
  const side = Math.sign(x)
  const rise = Math.sin(s * 0.023) * side * 0.68 - 0.19
  return (
    Math.min(l, 4) * 0.13 +
    Math.max(0, l - 1) * rise +
    Math.sin(s * 0.19 + x) * Math.min(l * 0.13, 0.75) -
    Math.max(0, l - 22) * 1.54
  )
}
function ground(tr, theme, start, mat, rnd) {
  const g = new T.BufferGeometry(),
    p = [],
    uv = [],
    cols = [],
    trail = [],
    indices = []
  const cross = [
    -76, -45, -27, -19, -14, -10, -7, -5, -3, -1.75, -0.84, -0.32, 0, 0.24, 0.45, 0.63, 0.8, 1, 1.2, 1.37,
    1.55, 1.76, 2, 2.32, 2.84, 3.75, 5, 7, 9, 12, 16, 21, 29, 47, 78,
  ]
  const n = cross.length
  for (let i = 0; i <= 48; i++) {
    const s = start + i * 1.5,
      w = tr.width(s)
    for (let j = 0; j < n; j++) {
      const k = cross[j],
        outside = k < 0 || k > 2
      const x = k < 0 ? -w + k : k > 2 ? w + k - 2 : (k - 1) * w
      const dist = Math.abs(x) - w
      p.push(tr.x(s) + x, tr.y(s) + bank(s, x, tr), -s)
      const v = Math.sin(s * 0.35 + k * 0.56) * 0.05
      let c = color(tr.idx === 0 ? 0xffe5ca : 0xfff7ef)
      if (outside) c.multiplyScalar(0.56 + rnd() * 0.75 + 0.32 * Math.sin(s * 0.12 + k))
      else c.multiplyScalar(0.94 + rnd() * 0.105 + v - (Math.abs(k - 1) > 0.85 ? 0.18 : 0))
      cols.push(c.r, c.g, c.b)
      uv.push(x / 4.3 + 0.5, s / 4.3)
      trail.push(dist, x)
      const a = i * n + j
      if (i && j) indices.push(a - n - 1, a - n, a, a - n - 1, a, a - 1)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('trail', new T.Float32BufferAttribute(trail, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const m = new T.Mesh(g, mat)
  m.receiveShadow = true
  return m
}
function grass() {
  const geo = new T.BufferGeometry(),
    p = [],
    cols = [],
    rnd = random(144)
  for (let i = 0; i < 16; i++) {
    const x = rnd() - 0.5,
      z = rnd() - 0.5,
      h = rnd() * 0.53 + 0.15
    p.push(x - 0.012, -0.075, z - 0.009, x + 0.012, -0.075, z + 0.009, x * 1.49, h, z * 1.44)
    cols.push(0.28, 0.28, 0.24, 0.54, 0.52, 0.37, 1, 0.98, 0.73)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  return geo
}
function batch(group, geometry, material, props, shadow, local) {
  if (!props.length) return
  const mesh = new T.InstancedMesh(geometry, material, props.length)
  const o = new T.Object3D()
  props.forEach(([x, y, z, sx, sy, sz, angle, c], i) => {
    o.position.set(x, y, z)
    o.scale.set(sx, sy, sz)
    o.rotation.set(0, angle, 0)
    o.updateMatrix()
    if (local) o.matrix.multiply(local)
    mesh.setMatrixAt(i, o.matrix)
    if (c) mesh.setColorAt(i, c)
  })
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  group.add(mesh)
}
function raceFlag(tr, s, k, map) {
  const pole = new Parts()
  pole.rod(0x27323a, [0, -0.52, 0], [0, 4.72, 0], 0.045)
  pole.rod(0x27323a, [0, 4.72, 0], [k * 0.92, 4.56, 0], 0.035)
  const mesh = pole.build()
  const cloth = new T.Mesh(
    new T.PlaneGeometry(0.88, 3.62, 4, 10),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  )
  const p = cloth.geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setXYZ(i, p.getX(i) + k * 0.45, y + 2.79 - 0.16 * k * p.getX(i), Math.sin(y * 2.42) * 0.084)
  }
  mesh.add(cloth)
  place(mesh, tr, s, k * (tr.width(s) + 0.69), 0.03)
  return mesh
}
function canopy(tr, s, k) {
  const tent = new Parts()
  const roofColor = tr.idx === 1 ? 0x078ca6 : 0xea4022
  for (let side of [-1, 1]) {
    for (let end of [-1, 1])
      tent.rod(0xe3e6db, [side * 1.85, -3, end * 1.85], [side * 1.85, 2.3, end * 1.85], 0.056)
    tent.box(roofColor, [side * 2.01, 2.2, 0], [0.08, 0.34, 4.1])
    tent.box(roofColor, [0, 2.2, side * 2.01], [4.1, 0.34, 0.08])
    tent.box(0xffe3b5, [side * 2.01, 2.04, 0], [0.1, 0.07, 4.1])
  }
  tent.add(new T.ConeGeometry(2.95, 1.28, 4), roofColor, [0, 2.96, 0], [1, 1, 1], [0, Math.PI / 4, 0])
  tent.box(0x44332d, [0, -0.09, 0], [4.14, 0.22, 4.14])
  tent.box(0x80452b, [0, 0.48, 0], [1.55, 0.9, 1.6])
  for (let i = -1; i <= 1; i++) {
    const c = [0xf63f1e, 0xffbb16, 0x48c9f7][i + 1]
    tent.rod(c, [i * 0.56, 1.15, 0], [i * 0.56, 1.64, 0], 0.13)
    tent.rod(0xefede0, [i * 0.56, 1.64, 0], [i * 0.56, 1.76, 0], 0.078)
  }
  const mesh = tent.build()
  place(mesh, tr, s, k * (tr.width(s) + 3.2), 0.4)
  return mesh
}
function banner(tr, s, word) {
  const group = new T.Group(),
    b = new Parts()
  for (const k of [-1, 1]) {
    b.box(0x152433, [k * 5.65, 2, 0], [0.37, 6.4, 0.43])
    b.box(0xf94a24, [k * 5.65, 3.61, 0.01], [0.41, 2.8, 0.46])
    for (let j = 0; j < 4; j++) b.box(0xffedc5, [k * 5.65, 1.8 - 0.35 * j, 0], [0.382, 0.16, 0.45])
  }
  group.add(b.build())
  const map = texture(1024, 128, (ctx) => {
    ctx.fillStyle = '#101f29'
    ctx.fillRect(0, 0, 1024, 128)
    ctx.fillStyle = '#ffb725'
    ctx.fillRect(0, 119, 1024, 9)
    ctx.fillStyle = 'white'
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 5; j++)
        if ((i + j) % 2 === 0) {
          ctx.fillRect(i * 25, j * 25, 25, 25)
          ctx.fillRect(999 - i * 25, j * 25, 25, 25)
        }
    ctx.font = 'italic 86px Anton'
    ctx.textAlign = 'center'
    ctx.fillText(word, 512, 97)
  })
  const bar = new T.Mesh(
    new T.PlaneGeometry(11.75, 1.47),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  )
  bar.position.y = 4.78
  group.add(bar)
  place(group, tr, s, 0)
  return group
}
function ramp(tr, r) {
  const b = new Parts()
  for (let i = 0; i < 17; i++) {
    const f = (i + 0.5) / 17
    b.box(
      i % 2 ? 0xc27a3f : 0x9e562e,
      [0, rampHeight(r.s - 6 + 6 * f, r) - 0.05, 6 * (1 - f)],
      [r.w * 2, 0.125, 0.349],
      [Math.atan(0.15 + 0.217 * f), 0, 0],
    )
    for (const k of [-1, 1]) {
      const h = rampHeight(r.s - 6 + f * 6, r)
      b.box(
        i % 3 ? 0xffb518 : 0x262329,
        [k * (r.w - 0.092), h + 0.014, 6 * (1 - f)],
        [0.16, 0.046, 0.37],
        [Math.atan(0.15 + 0.217 * f), 0, 0],
      )
    }
  }
  for (const k of [-1, 1]) {
    b.box(0x563621, [k * (r.w - 0.11), 0.65, 0.15], [0.19, 1.72, 0.16])
    for (let j = 0; j < 3; j++) {
      const x = k * 0.53,
        z = 1.64 + j * 1.38
      const strip = new T.Mesh(
        new T.BoxGeometry(1.45, 0.04, 0.36),
        new T.MeshBasicMaterial({ color: 0xffe94b }),
      )
      strip.rotation.order = 'XYZ'
      strip.rotation.set(Math.atan(0.15 + 0.217 * (1 - z / 6)), -k * 0.61, 0)
      strip.position.set(x, rampHeight(r.s - z, r) + 0.059, z)
      strip.updateMatrix()
      b.append(strip.geometry, 0xffdf33, strip.matrix)
    }
  }
  const m = b.build()
  place(m, tr, r.s, r.x)
  m.rotation.x = tr.pitch(r.s - 3)
  return m
}
export function place(obj, tr, s, x, h = 0) {
  obj.position.set(tr.x(s) + x, tr.y(s) + h, -s)
  obj.rotation.order = 'YXZ'
  obj.rotation.y = tr.yaw(s)
}
const iconPaths = {
  energy: ['#ffbd12', 'M72 12 L26 72 H55 L46 116 L103 50 H71 L83 12 Z'],
  stone: [
    '#a395ff',
    'M18 78 L32 46 L69 27 L93 36 L111 78 L88 98 H37 Z M32 53 L65 60 L75 35 L68 70 L94 81 L66 76 L45 92 L56 70 Z',
  ],
  shield: ['#37c8ff', 'M64 14 L105 33 Q109 93 64 115 Q19 93 23 33 Z M64 32 V96 Q85 82 88 44 Z'],
  nitro: [
    '#ff5534',
    'M24 26 L65 63 L24 103 L24 78 L41 63 L24 49 Z M64 26 L105 63 L64 103 L64 78 L81 63 L64 49 Z',
  ],
}
export function pickupMap(type) {
  return texture(128, 128, (ctx) => {
    let [tint, path] = iconPaths[type]
    ctx.beginPath()
    for (let i = 0; i < 6; i++)
      ctx.lineTo(64 + 59 * Math.sin((i * Math.PI) / 3), 64 + 59 * Math.cos((i * Math.PI) / 3))
    ctx.closePath()
    ctx.fillStyle = '#102436'
    ctx.fill()
    ctx.strokeStyle = tint
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.scale(0.8, 0.8)
    ctx.translate(16, 16)
    ctx.fillStyle = tint
    ctx.fill(new Path2D(path), 'evenodd')
  })
}
export function haloMap() {
  return texture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.45, '#ffffff95')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
}
export function createWorld(scene, race, data, assets) {
  const tr = race.track,
    th = themes[tr.idx],
    rnd = random(8832 + tr.idx)
  const dome = sky(th, assets.sky),
    mountains = volcano(tr, data, th, assets)
  scene.add(dome, mountains)
  mountains.add(vapor(tr))
  const fogColor = color(th.mist).lerp(color(th.sky), 0.47).multiplyScalar(0.7)
  scene.fog = new T.Fog(fogColor, 48, 250)
  const chunks = []
  const mat = earth(assets, tr.idx)
  const grassGeo = grass(),
    rock = boulder(),
    pebble = new T.IcosahedronGeometry(1, 0)
  const rockMat = new T.MeshStandardMaterial({
    map: assets.stone,
    normalMap: assets.stoneNormal,
    roughness: 0.92,
  })
  const blades = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const glow = haloMap(),
    icons = {}
  for (const [type, [hex]] of Object.entries(iconPaths)) {
    icons[type] = [
      new T.SpriteMaterial({ map: pickupMap(type), transparent: true, depthWrite: false }),
      new T.SpriteMaterial({
        map: glow,
        color: hex,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ]
  }
  const flagMap = texture(128, 512, (ctx) => {
    ctx.fillStyle = '#112631'
    ctx.fillRect(0, 0, 128, 512)
    ctx.fillStyle = '#ffbe20'
    ctx.fillRect(0, 0, 128, 83)
    ctx.fillStyle = '#ff4323'
    for (const y of [448, 474, 500]) {
      ctx.beginPath()
      ctx.moveTo(0, y - 28)
      ctx.lineTo(128, y - 54)
      ctx.lineTo(128, y - 39)
      ctx.lineTo(0, y - 13)
      ctx.fill()
    }
    ctx.translate(64, 249)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = '#fff7e4'
    ctx.textAlign = 'center'
    ctx.font = 'italic 79px Anton'
    ctx.fillText('DOWNHILL', 0, 30, 288)
    ctx.fillStyle = '#112631'
    ctx.fillText('»', 204, 27)
  })
  const badges = []
  for (let start = -72; start < tr.length + 115; start += 72) {
    const chunk = new T.Group()
    scene.add(chunk)
    chunks.push({ start, chunk })
    chunk.add(ground(tr, th, start, mat, rnd))
    const checkpoint = tr.length / 3
    for (const k of [-1, 1]) {
      for (const gate of [0, checkpoint, 2 * checkpoint, tr.length]) {
        for (const s of [gate + 9, gate + 22, gate - 12]) {
          if (s >= start && s < start + 72) chunk.add(raceFlag(tr, s, k, flagMap))
        }
        const tent = gate - 5
        if (gate > 0 && tent >= start && tent < start + 72 && Math.sin(tent * 0.023) * k < 0.2)
          chunk.add(canopy(tr, tent, k))
      }
    }
    const pines = [],
      trees = [],
      rocks = [],
      plumes = [],
      b = new Parts()
    const within = ({ s }) => s >= start && s < start + 72
    for (let i = 0; i < 575; i++) {
      const s = start + rnd() * 72,
        k = rnd() < 0.5 ? 1 : -1,
        w = tr.width(s)
      const d = i < 24 ? 3 + rnd() * 22 : i < 87 ? rnd() * 8 - 0.36 : rnd() ** 2 * 10 - 0.1
      const a = (w + d) * k,
        x = tr.x(s) + a,
        y = tr.y(s) + bank(s, a, tr)
      if (i < 24) {
        if (
          Math.abs(s - Math.round(s / checkpoint) * checkpoint + 5) < 11 ||
          Math.sin(s * 0.05) * k > 0.64 ||
          rnd() < [0.25, 0, 0.46][tr.idx]
        )
          continue
        const size = 0.31 + rnd() ** 2 * 0.53
        const list = rnd() < [0.89, 0.67, 0.8][tr.idx] ? pines : trees
        list.push([x, y - 1.05, -s, size, size * (1 + rnd() * 0.35), size, rnd() * 6.28])
      } else if (i < 87) {
        const size = 0.06 + rnd() ** 3 * Math.max(0.1, Math.min(d * 0.53, 2.7))
        rocks.push([
          x,
          y - size * 0.23,
          -s,
          size,
          size * (0.53 + rnd()),
          size * 1.23,
          rnd() * 6.28,
          color(0xede3d7).multiplyScalar(0.55 + rnd() * 0.65),
        ])
      } else {
        const size = 0.48 + rnd() * 1.15
        plumes.push([
          x,
          y - 0.09,
          -s,
          size,
          size,
          size,
          rnd() * 6.28,
          color(th.grass).lerp(color(tr.idx === 1 ? 0xb6d555 : 0xffd068), rnd() * 0.91),
        ])
      }
    }
    for (let i = 0; i < 64; i++) {
      let s = start + rnd() * 72,
        x = (rnd() - 0.5) * tr.width(s) * 2,
        w = rnd() ** 3 * 0.085 + 0.02
      rocks.push([
        tr.x(s) + x,
        tr.y(s),
        -s,
        w,
        w * 0.38,
        w * 1.21,
        rnd() * 6,
        color(0xb6a99b).multiplyScalar(0.75 + rnd()),
      ])
    }
    for (const k of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const s = start + i * 6,
          x = (tr.width(s) + 0.5) * k,
          xx = tr.x(s) + x
        const barrier = Math.sin(0.063 * s) * k > 0.06
        if (barrier || i % 3 === 0) {
          b.box(0x333644, [xx, tr.y(s) + 0.53, -s], [0.089, 1.43, 0.089])
          b.box(0xfff7cd, [xx, tr.y(s) + 1.08, -s], [0.1, 0.28, 0.098])
          b.box(0xeb4021, [xx, tr.y(s) + 1.21, -s], [0.105, 0.11, 0.104])
        }
        if (barrier) {
          for (let j = 0; j < 6; j++) {
            const ribbon = (z) => [tr.x(z) + (tr.width(z) + 0.5) * k, tr.y(z) + 0.91, -z]
            const from = ribbon(s + j),
              to = ribbon(s + j + 1)
            b.rod(j % 2 ? 0xfff4dc : 0xff3925, from, to, 0.052)
          }
        }
        if (i === 5 && Math.abs(s) > 6) {
          b.rod(0x393337, [xx, tr.y(s) - 0.16, -s], [xx, tr.y(s) + 3.75, -s], 0.035)
          b.box(0xee3218, [xx + k * 0.58, tr.y(s) + 3.51, -s], [1.18, 0.39, 0.03], [0.03, 0.15, 0.044 * k])
          b.box(0xfff8f0, [xx + k * 0.58, tr.y(s) + 3.135, -s], [1.18, 0.39, 0.03], [0.03, 0.15, 0.044 * k])
        }
      }
    }
    // Point chevrons into pronounced turns.
    for (let s = start + 12; s < start + 72; s += 24) {
      const turn = tr.yaw(s + 6) - tr.yaw(s - 6)
      if (Math.abs(turn) < 0.19 || s < 50) continue
      const k = Math.sign(turn),
        x = tr.x(s) + k * (tr.width(s) + 0.66),
        y = tr.y(s) + 1.58
      b.box(0x4c443c, [x, y - 0.91, -s], [0.088, 2.4, 0.094])
      b.box(0xffb121, [x, y, -s], [1.32, 0.73, 0.1])
      for (let j of [-1, 1])
        for (let end of [-1, 1]) {
          b.box(
            0x13212c,
            [x + 0.265 * j, y + 0.123 * end, -s + 0.068],
            [0.38, 0.119, 0.045],
            [0, 0, k * end * 0.785],
          )
        }
    }
    for (const o of tr.hazards.filter(within)) {
      const x = tr.x(o.s) + o.x,
        y = tr.y(o.s)
      if (o.type === 'rock') rocks.push([x, y + 0.22, -o.s, 1.06, 0.91, 0.82, 0.26, color(0x998277)])
      else {
        b.rod(0x6a3a25, [x - 1.5, y + 0.33, -o.s], [x + 1.5, y + 0.33, -o.s], 0.37)
        for (let k of [-1, 1]) {
          b.rod(0xd29957, [x + k * 1.48, y + 0.33, -o.s], [x + k * 1.51, y + 0.33, -o.s], 0.32)
          b.rod(0xff9223, [x + k * 0.92, y + 0.33, -o.s], [x + k * 1.08, y + 0.33, -o.s], 0.38)
        }
      }
    }
    chunk.add(b.build())
    const vegetation = [pines, trees, [], []]
    for (let j = 0; j < plumes.length; j += 3) {
      const [x, y, z, size, sy, sz, rotation] = plumes[j]
      const k = j % 2 === 0 ? 3 : 2
      const r = size * (k === 2 ? 1.44 : 0.71)
      vegetation[k].push([x, y - 0.032, z, r, r, r, rotation])
    }
    for (const [i, group] of assets.forest.entries())
      for (const part of group) {
        batch(chunk, part.geometry, part.material, vegetation[i], i < 2, part.matrix)
        if (i >= 2) chunk.children.at(-1).userData.small = true
      }
    batch(
      chunk,
      rock,
      rockMat,
      rocks.filter((r) => r[3] > 0.27),
      true,
    )
    batch(
      chunk,
      pebble,
      rockMat,
      rocks.filter((r) => r[3] <= 0.27),
      false,
    )
    batch(chunk, grassGeo, blades, plumes.slice(0, 90), false)
    for (const r of tr.ramps.filter(within)) chunk.add(ramp(tr, r))
    for (const o of race.items.filter(within)) {
      const group = new T.Group()
      const [icon, shine] = icons[o.type].map((mat) => new T.Sprite(mat))
      shine.scale.setScalar(3.35)
      icon.scale.setScalar(1.48)
      icon.renderOrder = 3
      group.add(icon, shine)
      chunk.add(group)
      place(group, tr, o.s, o.x, 1.25)
      badges.push({ o, group })
    }
    for (let s = tr.length; s > 0; s -= Math.floor(tr.length / 3))
      if (within({ s })) chunk.add(banner(tr, s, s === tr.length ? 'FINIS' : tr.length - s + ' M'))
  }
  const sun = new T.DirectionalLight(th.light, 2.45)
  sun.position.set(-23, 34, 12)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.028
  sun.shadow.bias = -0.00026
  Object.assign(sun.shadow.camera, { left: -23, right: 23, bottom: -23, top: 23, near: 1, far: 98 })
  sun.shadow.camera.updateProjectionMatrix()
  const light = new T.HemisphereLight(0xd0ecff, 0xffdcdc, 1.5)
  scene.add(light, sun, sun.target)
  return (p, cam, time, low) => {
    dome.position.copy(cam.position)
    mountains.position.set(0, tr.y(p.s) * 0.63, -p.s * 0.82)
    sun.target.position.set(tr.x(p.s + 11), tr.y(p.s), -p.s - 11)
    sun.position.copy(sun.target.position).add(new T.Vector3(-23, 34, 12))
    for (const { start, chunk } of chunks) {
      chunk.visible = start < p.s + (low ? 111 : 202) && start + 72 > p.s - 14
      if (!chunk.visible) continue
      for (const mesh of chunk.children)
        if (mesh.isInstancedMesh && (mesh.geometry === grassGeo || mesh.userData.small))
          mesh.visible = start - p.s < (low ? 40 : 96)
    }
    scene.fog.far = low ? 111 : 201
    for (const { o, group } of badges) {
      group.visible = !o.taken && o.s > p.s - 2
      if (group.visible) group.position.y = tr.y(o.s) + 1.17 + 0.17 * Math.sin(time * 3 + o.s)
    }
  }
}
