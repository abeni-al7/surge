// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'https://surge-rollouts.vercel.app/').replace(/\/$/, '')
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const scrollTo = (page, selector) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: 'smooth' })
  }, selector)

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: out, size: { width: 1440, height: 900 } } })
const page = await context.newPage()
await page.goto(url + '/?e=checkout-api')
await page.evaluate(() => document.fonts.ready)
await page.locator('.verdict').waitFor()
await pause(3400)

// A good release: capacity drops to nothing and requests fail as pods start and stop.
await scrollTo(page, '.stories')
await pause(3800)

// A release that never gets ready: without a readiness probe it goes live, broken.
await page.getByRole('tab', { name: /never gets ready/ }).click()
await pause(3400)

// The suggested fields, replayed on both releases.
await page.getByRole('tab', { name: 'Suggested' }).click()
await pause(3000)
await page.getByRole('tab', { name: /A good release/ }).click()
await pause(3200)
await scrollTo(page, '.fix')
await pause(3600)

// Another Deployment: a slow start that liveness keeps restarting.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(800)
await page.getByRole('button', { name: 'Examples' }).click()
await pause(1300)
await page.getByRole('button', { name: /slow-starting service/ }).click()
await page.locator('.verdict').waitFor()
await pause(2600)
await scrollTo(page, '.stories')
await pause(3000)

// Telling Surge the real warmup: the facts change the answer as you type.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(700)
await page.locator('#fact-warmup').fill('20')
await pause(3600)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
