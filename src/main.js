import './style.css'
import { icon, setIcons } from './icons'
import { course, Race, tracks, timeText, random } from './race'
import { AudioFX } from './sound'

const $ = (id) => document.getElementById(id)
const set = (id, value) => {
  if ($(id).textContent !== String(value)) $(id).textContent = value
}
const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const config = {
  name: 'Rider 01',
  score: 0,
  paint: 0,
  quality: touch ? 'low' : 'auto',
  audio: true,
  track: 0,
  count: 0,
  wins: 0,
  bests: {},
}
try {
  Object.assign(config, JSON.parse(localStorage.getItem('nusantara-v1') || '{}'))
} catch {}
const sound = new AudioFX()
sound.on = config.audio
let race,
  view,
  state = 'home',
  popup = '',
  graphics
const canvas = document.createElement('canvas')
const controls = {},
  pointers = new Map()
let last = 0,
  noticeEnd = 0,
  angle = -2.08,
  dragX = null,
  slow = 0
const km = (t) => (t.length / 1000).toFixed(1).replace('.', ',') + ' km'
const track = () => tracks[config.track]
const safeSave = () => {
  try {
    localStorage.setItem('nusantara-v1', JSON.stringify(config))
  } catch {}
  updateHome()
}
function updateHome() {
  set('name', config.name)
  set('lvl', 'Lv. ' + (1 + Math.floor(config.score / 2500)))
  $('xp').style.width = (config.score % 2500) / 25 + '%'
  $('sound').innerHTML = icon(sound.on ? 'sound' : 'mute')
  $('sound').setAttribute('aria-pressed', sound.on)
  set('mount', 'Gunung ' + track().name)
  set('place', track().place + '  •  ' + km(track()))
}
setIcons()
updateHome()
if (touch) $('hud').classList.add('touch')
if (!document.fullscreenEnabled) $('full').hidden = true
// Printed texture is cut from the title rather than placed over the scene.
function ink() {
  const c = document.createElement('canvas')
  c.width = 1200
  c.height = 270
  const ctx = c.getContext('2d'),
    rnd = random(4)
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * 1200,
      y = rnd() * 270
    ctx.globalAlpha = rnd() ** 0.6
    ctx.beginPath()
    ctx.ellipse(x, y, 0.45 + rnd() ** 4 * 2.1, 0.33 + rnd() * 1.39, -0.16, 0, 7)
    ctx.fill()
    if (i % 22 === 0) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + rnd() * 52, y - rnd() * 6)
      ctx.lineTo(x, y + 1.9)
      ctx.fill()
    }
  }
  $('brand').style.mask = 'url(' + c.toDataURL() + ') 0 0 / 100% 100%'
}
ink()
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button') && sound.on) {
      sound.start()
      sound.play('click')
    }
  },
  true,
)
$('sound').onclick = () => {
  sound.on = config.audio = !sound.on
  sound.start()
  sound.speed(0)
  safeSave()
  if (sound.on) sound.play('pickup')
}
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    dialog(
      'info',
      'Layar penuh',
      '<p>Browser ini belum mendukung layar penuh. Gunakan mode lanskap untuk bidang pandang yang lebih luas.</p>',
    )
  }
}
function dialog(id, title, html, locked = false) {
  popup = id
  $('overlay').hidden = false
  $('close').hidden = locked
  $('home').inert = true
  $('game').inert = true
  set('dialogTitle', title)
  $('content').innerHTML = html
  $('panel').scrollTop = 0
  $(locked ? 'again' : 'close')?.focus({ preventScroll: true })
}
function hide() {
  if (popup === 'garage' && view) {
    dragX = null
    view.reset()
  }
  $('overlay').hidden = true
  $('content').replaceChildren()
  $('home').inert = false
  $('game').inert = false
  popup = ''
}
function close() {
  if (popup === 'result') return
  if (state === 'paused') {
    if (popup === 'pause') resume()
    else pauseMenu()
  } else hide()
}
$('close').onclick = close
$('overlay').onclick = (e) => {
  if (e.target === $('overlay')) close()
}
function profiles() {
  dialog(
    'profile',
    'Profil pembalap',
    `<label for="editName">Nama pembalap</label><input id="editName" maxlength="14" autocomplete="off">
    <div class="row">Total poin <b>${config.score}</b></div><div class="row">Balapan selesai <b>${config.count}</b></div>
    <div class="row">Kemenangan <b>${config.wins}</b></div><button class="cta" id="saveName">Simpan</button>`,
  )
  $('editName').value = config.name
  $('saveName').onclick = () => {
    config.name = $('editName').value.trim() || 'Rider 01'
    safeSave()
    hide()
  }
  $('editName').onkeydown = (e) => {
    if (e.key === 'Enter') $('saveName').click()
  }
}
$('profile').onclick = profiles
$('tracks').onclick = $('location').onclick = () => {
  dialog(
    'tracks',
    'Pilih lintasan',
    tracks
      .map(
        (
          tr,
          i,
        ) => `<button class="course ${config.track === i ? 'active' : ''}" data-track="${i}" style="--bp:50% ${i * 50}%">
  <span><strong>Gunung ${tr.name}</strong><small>${tr.place} · ${km(tr)} · ${tr.level}</small></span>${config.track === i ? icon('check') : ''}</button>`,
      )
      .join(''),
  )
  document.querySelectorAll('[data-track]').forEach(
    (b) =>
      (b.onclick = () => {
        config.track = Number(b.dataset.track)
        safeSave()
        hide()
      }),
  )
}
$('records').onclick = () => {
  dialog(
    'records',
    'Rekor pribadi',
    tracks
      .map((tr) => {
        const best = config.bests[tr.id]
        return (
          '<div class="row"><span>Gunung ' +
          tr.name +
          '</span><b>' +
          (best ? timeText(best) : 'Belum finis') +
          '</b></div>'
        )
      })
      .join('') +
      '<p>Waktu tercepat tersimpan di browser ini.</p><button class="alt" id="stats">Profil pembalap</button>',
  )
  $('stats').onclick = profiles
}
function settings() {
  dialog(
    'settings',
    'Pengaturan',
    `<label class="row">Grafis<select id="quality"><option value="auto">Otomatis</option><option value="high">Tinggi</option><option value="low">Ringan</option></select></label>
    <label class="row">Efek suara<input type="checkbox" id="audio"></label>
    <p>Mode ringan mengurangi resolusi dan menonaktifkan bayangan dinamis.</p>
    <button class="cta" id="apply">Terapkan</button><p><small>Relief 3D dari <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a> · USGS SRTM. Jalur balap fiktif.</small></p>`,
  )
  $('quality').value = config.quality
  $('audio').checked = sound.on
  $('apply').onclick = () => {
    config.quality = $('quality').value
    sound.on = config.audio = $('audio').checked
    sound.start()
    sound.speed(0)
    safeSave()
    if (state === 'paused') {
      size()
      view.render(0)
    }
    close()
  }
}
$('settings').onclick = settings
function guide() {
  const keys = touch
    ? [
        ['Belok', '‹ / ›'],
        ['Sprint dan rem', 'Tahan tombol'],
        ['Lompat, tendang, batu, trik', 'Ketuk tombol'],
      ]
    : [
        ['Belok kiri / kanan', 'A / D atau ← / →'],
        ['Sprint / rem', 'W / S atau ↑ / ↓'],
        ['Lompat', 'Spasi'],
        ['Tendang / lempar batu', 'J / K'],
        ['Trik saat di udara', 'L'],
        ['Jeda', 'Esc / P'],
      ]
  dialog(
    'guide',
    'Panduan',
    `<p>Sepeda melaju otomatis. Kalahkan lima pembalap dan hindari kayu serta batu besar.</p>
    ${keys.map(([label, key]) => '<div class="row">' + label + '<b>' + key + '</b></div>').join('')}
    <h3>Aksi di udara</h3>
    <p>Lewati ramp untuk melompat tinggi. Tekan trik berulang kali untuk kombo. Tahan kiri atau kanan saat memulai trik untuk 360° atau backflip. Selesaikan sebelum mendarat.</p>
    <h3>Item & serangan</h3>
    <p>Petir mengisi energi sprint. Batu ungu memberi dua lemparan ke lawan di depan. Perisai menahan satu benturan. Panah merah memberi turbo. Tendang saat lawan ada di samping.</p>`,
  )
}
$('guide').onclick = guide
async function getView() {
  graphics ??= await import('./view')
  view ??= new graphics.View(canvas)
  return view
}
function graphicError(error) {
  console.error(error)
  home()
  dialog(
    'error',
    'Gagal memulai',
    '<p>Periksa apakah WebGL 2 dan akselerasi grafis aktif, lalu muat ulang game. Pastikan file lintasan tersedia.</p>',
  )
}
$('garage').onclick = async () => {
  dialog(
    'garage',
    'Garasi',
    '<div id="showroom"></div><div class="swatches"></div><button class="cta" id="paint">Pakai warna</button>',
  )
  let paint = config.paint
  const el = $('showroom')
  el.textContent = 'Memuat sepeda…'
  $('paint').disabled = true
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    dragX = e.clientX
  }
  el.onpointermove = (e) => {
    if (dragX !== null) {
      angle += (e.clientX - dragX) * 0.015
      dragX = e.clientX
    }
  }
  el.onlostpointercapture = () => (dragX = null)
  try {
    await getView()
    if (!el.isConnected) return
    const { colors } = await import('./models')
    if (!el.isConnected) return
    await view.loadGarage()
    if (!el.isConnected) return
    el.replaceChildren(canvas)
    $('paint').disabled = false
    size()
    const choose = (i) => {
      paint = i
      view.garage(paint)
      view.preview(angle)
      document
        .querySelectorAll('.swatches button')
        .forEach((node, j) => node.classList.toggle('selected', i === j))
    }
    colors.forEach((c, i) => {
      const b = document.createElement('button')
      b.setAttribute('aria-label', ['Merah', 'Biru', 'Kuning', 'Ungu', 'Hijau', 'Merah muda'][i])
      b.style.setProperty('--paint', c)
      b.onclick = () => choose(i)
      document.querySelector('.swatches').append(b)
    })
    choose(paint)
    $('paint').onclick = () => {
      config.paint = paint
      safeSave()
      hide()
    }
  } catch (e) {
    graphicError(e)
  }
}
function size() {
  if (!view || !canvas.parentElement) return
  const { clientWidth: w, clientHeight: h } = canvas.parentElement
  if (w && h) view.size(w, h, config.quality)
}
window.addEventListener('resize', () => {
  size()
  if (state === 'paused' || state === 'finish') view.render(0)
})
function notify(text, type) {
  sound.play(type)
  if (text) {
    set('toast', text)
    $('toast').dataset.kind = type
    noticeEnd = race.time + (type === 'warning' ? 0.7 : 1.16)
  }
}
function clear() {
  for (const key in controls) controls[key] = false
  for (const b of pointers.values()) b.classList.remove('down')
  pointers.clear()
}
async function start() {
  if (state === 'loading') return
  state = 'loading'
  hide()
  clear()
  $('loading').hidden = false
  set('toast', '')
  slow = 0
  noticeEnd = 0
  sound.start()
  sound.speed(0)
  try {
    await getView()
    $('game').hidden = false
    $('viewport').append(canvas)
    size()
    race = new Race(course(config.track), notify)
    await view.prepare(race, config.paint)
    set('courseName', 'Gn. ' + track().name)
    $('home').hidden = true
    $('loading').hidden = true
    state = 'racing'
    last = performance.now()
    updateHud()
    if (document.hidden) pause()
  } catch (e) {
    graphicError(e)
  }
}
$('play').onclick = start
function home() {
  clear()
  state = 'home'
  sound.speed(0)
  hide()
  $('home').hidden = false
  $('game').hidden = true
  $('loading').hidden = true
  view?.reset()
  canvas.remove()
  race = null
}
function resume() {
  hide()
  state = 'racing'
  last = performance.now()
}
function pauseMenu() {
  dialog(
    'pause',
    'Jeda',
    '<button class="cta" id="continue">Lanjut balap</button><button class="alt" id="restart">Ulangi</button><button class="alt" id="learn">Panduan</button><button class="alt" id="options">Pengaturan</button><button class="alt" id="exit">Menu utama</button>',
  )
  $('continue').onclick = resume
  $('restart').onclick = start
  $('exit').onclick = home
  $('learn').onclick = guide
  $('options').onclick = settings
}
function pause() {
  if (state !== 'racing') return
  clear()
  state = 'paused'
  sound.speed(0)
  pauseMenu()
}
$('pause').onclick = pause
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function finish() {
  state = 'finish'
  sound.speed(0)
  sound.play('finish')
  const r = race.result,
    key = track().id
  config.count++
  config.score += r.points
  if (r.position === 1) config.wins++
  const best = !config.bests[key] || config.bests[key] > r.time
  if (best) config.bests[key] = r.time
  safeSave()
  clear()
  dialog(
    'result',
    'Finis · Posisi ' + r.position + '/6',
    `<h3>Gunung ${track().name}</h3>
    <div class="row">${best ? 'Rekor waktu baru' : 'Waktu'}<b>${timeText(r.time)}</b></div>
    <div class="row">Kecepatan puncak<b>${r.top} km/j</b></div><div class="row">Trik sukses<b>${r.styles}</b></div>
    <div class="row">Serangan kena<b>${r.hits}</b></div><div class="row">Poin diperoleh<b>+${r.points}</b></div>
    <button class="cta" id="again">Balap lagi</button><button class="alt" id="back">Menu utama</button>`,
    true,
  )
  $('again').onclick = start
  $('back').onclick = home
}
const mapping = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'boost',
  KeyS: 'brake',
  ArrowUp: 'boost',
  ArrowDown: 'brake',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyJ: 'kick',
  KeyK: 'stone',
  KeyL: 'trick',
  Space: 'jump',
}
function press(key) {
  controls[key] = true
  race.action(key, (controls.right ? 1 : 0) - (controls.left ? 1 : 0))
}
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Escape' || (e.code === 'KeyP' && state !== 'home')) {
    if (popup) close()
    else pause()
    return
  }
  if (state === 'racing' && mapping[e.code]) {
    e.preventDefault()
    press(mapping[e.code])
  }
  if (state === 'home' && !popup && e.code === 'Enter' && document.activeElement === document.body) start()
})
window.addEventListener('keyup', (e) => {
  if (mapping[e.code]) controls[mapping[e.code]] = false
})
document.querySelectorAll('[data-key]').forEach((b) => {
  b.onpointerdown = (e) => {
    if (state !== 'racing') return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, b)
    b.classList.add('down')
    press(b.dataset.key)
  }
  b.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId)
    if (![...pointers.values()].includes(b)) {
      controls[b.dataset.key] = false
      b.classList.remove('down')
    }
  }
  b.oncontextmenu = (e) => e.preventDefault()
})
function updateHud() {
  const p = race.player
  set('rank', race.position)
  set('ammo', race.stones)
  set('speed', Math.round(p.v * 3.6))
  set('points', race.points + ' PTS')
  set('distance', Math.ceil(track().length - p.s) + ' m')
  set('clock', timeText(race.time))
  set(
    'power',
    race.nitro
      ? 'Turbo'
      : race.shield
        ? 'Perisai ' + Math.ceil(race.shield) + 's'
        : p.boost
          ? 'Sprint'
          : '',
  )
  $('battery').style.width = race.energy + '%'
  $('trackProgress').style.width = (p.s / track().length) * 100 + '%'
  $('hud').classList.toggle('sprinting', p.boost && p.v > 22)
  $('hud').classList.toggle('impact', p.stun > 0.18)
  $('hud').classList.toggle('airborne', p.h > 0)
  set('center', race.countdown > 0 ? Math.ceil(race.countdown) : race.time < 0.58 ? 'GO!' : '')
  if (race.time > noticeEnd) set('toast', '')
}
function frame(now) {
  requestAnimationFrame(frame)
  const raw = (now - last) / 1000,
    dt = Math.min(Math.max(0, raw), 0.12)
  last = now
  if (popup === 'garage' && view?.focus) {
    if (dragX === null && !matchMedia('(prefers-reduced-motion: reduce)').matches) angle += dt * 0.23
    view.preview(angle)
  }
  if (state !== 'racing') return
  if (view.quality === 'auto') {
    slow = raw > 0.037 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 35) view.size(innerWidth, innerHeight, 'low')
  }
  for (let remaining = dt; remaining > 0; remaining -= 1 / 120)
    race.step(Math.min(remaining, 1 / 120), controls)
  view.render(dt)
  updateHud()
  sound.speed(race.player.v, race.player.h > 0)
  if (race.result) finish()
}
requestAnimationFrame(frame)
