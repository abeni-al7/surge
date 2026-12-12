// Captures the states the finish review looks at:
//   node scripts/capture.mjs [url] [out-dir]

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'http://localhost:5190/').replace(/\/$/, '')
const out = process.argv[3] ?? '../.impeccable/review'
const errors = []
const browser = await chromium.launch()

async function page(width, height, path = '/') {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  await p.locator('.verdict').waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  return p
}

const shot = (p, name, opts = {}) => p.screenshot({ path: `${out}/${name}.png`, ...opts })

const d = await page(1440, 900, '/?e=checkout-api')
await shot(d, 'desktop')
await shot(d, 'desktop-full', { fullPage: true })
await d.locator('.stories').screenshot({ path: `${out}/desktop-board.png` })
await d.getByRole('tab', { name: /never gets ready/ }).click()
await d.waitForTimeout(300)
await d.locator('.stories').screenshot({ path: `${out}/desktop-board-bad.png` })
await d.getByRole('tab', { name: 'Suggested' }).click()
await d.waitForTimeout(300)
await d.locator('.stories').screenshot({ path: `${out}/desktop-board-fixed-bad.png` })
await d.getByRole('tab', { name: /A good release/ }).click()
await d.waitForTimeout(300)
await d.locator('.stories').screenshot({ path: `${out}/desktop-board-fixed.png` })
await d.locator('.fix').screenshot({ path: `${out}/desktop-fix.png` })
await d.evaluate(() => window.scrollTo(0, 0))
await d.getByRole('button', { name: 'Examples' }).click()
await shot(d, 'desktop-examples')
await d.keyboard.press('Escape')

for (const [id, name] of [
  ['two-replicas', 'desktop-two'],
  ['slow-jvm', 'desktop-slow'],
  ['recreate', 'desktop-recreate'],
  ['tidy', 'desktop-tidy'],
]) {
  const p = await page(1440, 900, `/?e=${id}`)
  await shot(p, name, { fullPage: true })
  await p.close()
}

const k = await page(1440, 900, '/?e=two-replicas')
await k.getByRole('button', { name: /Show on the/ }).first().click()
await k.waitForTimeout(800)
await shot(k, 'desktop-show')

const empty = await page(1440, 900, '/')
await empty.locator('.code-input').fill('')
await empty.waitForTimeout(300)
await shot(empty, 'desktop-empty', { fullPage: true })

const t = await page(1024, 768, '/?e=checkout-api')
await shot(t, 'tablet', { fullPage: true })
const m = await page(390, 844, '/?e=checkout-api')
await shot(m, 'mobile')
await shot(m, 'mobile-full', { fullPage: true })
const mobileOverflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

await browser.close()
console.log(JSON.stringify({ errors, mobileOverflow }))
