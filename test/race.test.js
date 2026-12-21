import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, course, tracks } from '../src/race.js'
import { readFileSync } from 'node:fs'

function run(race, seconds, keys = {}) {
  for (let i = 0; i < Math.round(seconds * 120); i++) race.step(1 / 120, keys)
}
function start() {
  const r = new Race(course(0))
  run(r, 3.01)
  return r
}
for (const [i, t] of tracks.entries()) {
  test('Finish a full race at ' + t.name, () => {
    const race = new Race(course(i))
    const heights = new Uint16Array(readFileSync('public/' + t.id + '.bin').buffer)
    assert.equal(heights.length, 361 * 321)
    assert.ok(heights.some((h) => h > 2300))
    for (let j = 0; j < 320 * 60 && !race.result; j++) {
      const p = race.player
      const steer = p.x + p.dx * 0.15
      race.step(1 / 60, { boost: j % 300 < 94, left: steer > 0.2, right: steer < -0.2 })
      if (p.h > 1.5 && !p.trick && p.air < 0.12) race.action('trick')
      if (!p.h && race.stones > 0 && j % 120 === 0) race.action('stone')
      assert.ok(Number.isFinite(p.v) && p.v >= 0)
    }
    assert.ok(race.result?.time > 60)
    assert.ok(race.result.position > 0 && race.result.position <= 6)
    assert.equal(race.player.s, t.length)
    assert.ok(race.result.styles > 0)
    const final = race.time
    run(race, 2)
    assert.equal(race.time, final)
  })
}
test('Countdown, energy, stones and the first ramp', () => {
  const r = new Race(course(0))
  run(r, 2.9, { boost: true })
  assert.equal(r.player.s, 0)
  r.action('jump')
  assert.equal(r.player.h, 0)
  advanceTo(r, 25)
  assert.equal(r.energy, 100)
  advanceTo(r, 78)
  assert.equal(r.stones, 2)
  advanceTo(r, 111)
  assert.ok(r.player.h > 1)
  r.action('trick', -1)
  assert.equal(r.player.trick.index, 1)
  run(r, 1.6)
  assert.equal(r.styles, 1)
})
test('Kicks, shield and projectile attacks use range and cooldown', () => {
  const r = start()
  r.action('kick')
  r.action('kick')
  assert.equal(r.hits, 1)
  r.collect({ type: 'shield' })
  assert.equal(r.hit(r.player, 1), false)
  assert.equal(r.shield, 0)
  run(r, 2)
  r.collect({ type: 'stone' })
  r.action('stone')
  assert.equal(r.stones, 1)
  run(r, 0.7)
  assert.equal(r.hits, 2)
  r.stones = 0
  r.action('stone')
  assert.equal(r.shots.length, 0)
})
test('A late trick causes a bad landing, sprint uses energy, brake slows down', () => {
  const r = start()
  run(r, 1, { boost: true })
  assert.ok(r.energy < 66)
  const v = r.player.v
  run(r, 0.2, { brake: true })
  assert.ok(r.player.v < v)
  r.action('jump')
  run(r, 0.57)
  r.action('trick', 1)
  run(r, 0.2)
  assert.equal(r.styles, 0)
  assert.ok(r.player.stun > 0)
})
test('A rider pushed to the edge can return to the road', () => {
  const r = start()
  run(r, 7, { right: true })
  const edge = r.player.x
  assert.ok(edge > 3 && r.player.v > 0)
  run(r, 1.4, { left: true })
  assert.ok(r.player.x < edge - 2)
})

function advanceTo(r, distance) {
  for (let n = 0; n < 2400 && r.player.s < distance; n++) r.step(1 / 120, {})
  assert.ok(r.player.s >= distance)
}
test('Flight conserves horizontal velocity and follows gravity independent of steering', () => {
  const r = start()
  advanceTo(r, 32)
  r.action('jump')
  const p = r.player,
    v = p.vy,
    x = p.airX,
    vx = p.airVX
  run(r, 0.2, { right: true, boost: true })
  assert.ok(Math.abs(p.vy - (v - 9.81 * 0.2)) < 0.001)
  assert.ok(Math.abs(p.airX - (x + vx * 0.2)) < 0.001)
  run(r, 0.65)
  assert.equal(p.h, 0)
  assert.ok(p.travel > 0.03 && p.travel <= 0.148)
})
test('Coasting speed depends on gradient and surface resistance', () => {
  const speed = (theta, x) => {
    const r = start()
    r.riders.length = 1
    r.track.pitch = () => theta
    r.track.yaw = () => 0
    r.player.v = 12
    r.player.x = x
    run(r, 1)
    return r.player.v
  }
  assert.ok(speed(-0.25, 0) > speed(-0.08, 0))
  assert.ok(speed(-0.15, 0) > speed(-0.15, 4.6))
})
