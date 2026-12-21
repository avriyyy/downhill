import { readFileSync, writeFileSync } from 'node:fs'
// Mapzen Skadi, 1 arc-second HGT. Source and attribution in README.
const tiles = {}
function elevation(lat, lon) {
  const south = Math.floor(lat),
    west = Math.floor(lon)
  const key = 'S0' + -south + 'E' + west
  if (!tiles[key]) tiles[key] = readFileSync('.cache/' + key + '.hgt')
  const u = (lon - west) * 3600,
    v = (south + 1 - lat) * 3600
  const i = Math.min(3599, Math.floor(u)),
    j = Math.min(3599, Math.floor(v))
  const h = (x, y) => tiles[key].readInt16BE(2 * (y * 3601 + x))
  const lerp = (a, b, t) => a + (b - a) * t
  return lerp(lerp(h(i, j), h(i + 1, j), u - i), lerp(h(i, j + 1), h(i + 1, j + 1), u - i), v - j)
}
export const sites = [
  ['bromo', -7.91, 112.95, 184],
  ['merapi', -7.476, 110.445, 176],
  ['rinjani', -8.395, 116.443, 251],
]
export function fromLocal([, lat, lon, angle], x, d) {
  let a = (angle * Math.PI) / 180
  return elevation(
    lat + (d * Math.cos(a) - x * Math.sin(a)) / 111200,
    lon + (d * Math.sin(a) + x * Math.cos(a)) / (111200 * Math.cos((lat * Math.PI) / 180)),
  )
}
if (process.argv.includes('--check'))
  for (let site of sites) {
    for (let d = 0; d < 6500; d += 250)
      console.log(
        site[0],
        d,
        ...[-1500, -1000, -500, 0, 500, 1000, 1500].map((x) => Math.round(fromLocal(site, x, d))),
      )
  }
if (process.argv.includes('--bake'))
  for (let site of sites) {
    const tile = new Uint16Array(361 * 321)
    for (let j = 0; j < 321; j++)
      for (let i = 0; i < 361; i++) {
        const x = (i - 180) / 180
        const z = j / 320
        tile[j * 361 + i] = Math.round(
          fromLocal(site, x * (5200 + 5400 * x * x), z * (8500 + 9500 * z * z)),
        )
      }
    writeFileSync('public/' + site[0] + '.bin', tile)
    console.log(
      site[0],
      tile.reduce((max, h) => Math.max(max, h), 0),
    )
  }
