// Measures the stairs and the moment it dries out, on a production build.  node film/fps.mjs [url]
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ headless: false, executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--window-size=1300,950'] })
for (const [name, viewport, slow] of [['desktop', { width: 1280, height: 860 }, 1], ['phone', { width: 390, height: 844 }, 1], ['phone, processor 4x slower', { width: 390, height: 844 }, 4]]) {
  const c = await browser.newContext({ viewport }), p = await c.newPage()
  if (slow > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow })
  await p.addInitScript(() => { const R = Date, a = 1799745540000 - R.now(); window.Date = class extends R { constructor(...x) { super(...(x.length ? x : [R.now() + a])) } static now() { return R.now() + a } } })
  await p.goto(url + '#/house'); await p.waitForTimeout(1500)
  await p.evaluate(() => { window.gaps = []; let last; const f = (t) => { if (last) gaps.push(t - last); last = t; requestAnimationFrame(f) }; requestAnimationFrame(f) })
  const say = async (what) => { const g = (await p.evaluate(() => gaps.splice(0))).sort((a, b) => a - b); console.log(`${name}, ${what}: ${(1000 * g.length / g.reduce((a, b) => a + b)).toFixed(0)} fps, 95% of frames under ${g[(g.length * 0.95) | 0].toFixed(1)} ms, longest ${g.at(-1).toFixed(1)} ms`) }
  const hit = async (n) => { await p.evaluate(() => { gaps.length = 0 }); await p.getByRole('button', { name: n }).first().click() }
  await hit(/Bath is leaking/); await p.waitForTimeout(900); await say('opening a repair')
  await p.getByRole('button', { name: /^Send Rosa/ }).click(); await p.evaluate(() => { location.hash = '/fix/rosa' }); await p.waitForTimeout(600)
  await hit('I’m here'); await p.waitForTimeout(3000); await say('Rosa on the stairs')
  await hit('It’s fixed'); await p.waitForTimeout(1500); await p.evaluate(() => { location.hash = '/flat/3B' }); await p.waitForTimeout(800); await hit('Yes, it’s dry'); await p.waitForTimeout(1800); await say('drying out')
  await c.close()
}
await browser.close()
