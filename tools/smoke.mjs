import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
mkdirSync('.cache', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader'],
})
const url = process.env.GAME_URL || new URL('../Downhill.html', import.meta.url).href
const errors = []
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (err) => {
    errors.push(err)
    console.error(err.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 400))
    }
  })
  await page.goto(url)
  const shot = async (name) => page.screenshot({ path: '.cache/' + name + '.jpg', quality: 90 })
  await page.evaluate(() => document.fonts.ready)
  await shot('mobile-home')
  await page.tap('#tracks')
  await page.tap('[data-track="2"]')
  assert.equal(await page.textContent('#mount'), 'Gunung Rinjani')
  await page.tap('#settings')
  assert.equal(await page.inputValue('#quality'), 'low')
  await page.tap('#apply')
  await page.tap('#garage')
  await page.tap('.swatches button:nth-child(4)')
  await page.tap('#paint')
  await page.tap('#play')
  await page.waitForSelector('#loading', { state: 'hidden' })
  assert.equal(await page.textContent('#courseName'), 'Gn. Rinjani')
  console.log('Started Rinjani')
  await shot('mobile-race')
  await page.tap('#pause')
  await page.tap('#learn')
  await page.tap('#close')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.tap('#continue')
  await shot('mobile-wide')
  await page.tap('[data-key="left"]')
  await page.tap('[data-key="jump"]')
  await page.tap('#pause')
  await page.tap('#exit')
  await page.reload()
  assert.equal(await page.textContent('#mount'), 'Gunung Rinjani')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('nusantara-v1')).paint), 3)
  assert.deepEqual(errors, [])
  console.log('OK – touch input, menu, track, garage, controls, pause and storage')
} finally {
  await browser.close()
}
