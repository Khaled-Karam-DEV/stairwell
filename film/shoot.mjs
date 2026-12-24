// Films the app one frame at a time on a clock that only moves when told to,
// so the footage is a true 60 frames a second however long a frame takes.
//   npm run build && npm run preview &   node film/shoot.mjs http://localhost:4173/ [leak,near,desk,house,phone]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:4173/'
const only = process.argv[3]?.split(',')
const out = process.env.FOOTAGE ?? 'footage'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--font-render-hinting=none'],
})
const FRAME = 1000 / 60
const START = new Date('2027-01-12T09:19:00Z')

async function set(name, { width, height, dpr, touch }, play) {
  if (only && !only.includes(name)) return
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: !!touch })
  await context.clock.install({ time: START })
  // The page's own animations start from the real clock, which runs ahead while a frame is being saved, and would
  // be over before they were seen. Each one is held from the start, and __step moves it.
  await context.addInitScript(() => {
    const animate = Element.prototype.animate, start = Object.getOwnPropertyDescriptor(Animation.prototype, 'startTime')
    Element.prototype.animate = function (...a) { const it = animate.apply(this, a); it.pause(); return it }
    Object.defineProperty(Animation.prototype, 'startTime', { get: start.get, set() {} })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => console.log(name, 'error', e.message))
  let ready = false
  const load = async (hash) => {
    ready = false
    await page.goto('about:blank')
    await page.goto(url + hash)
    await page.evaluate((touch) => {
      const c = document.createElement('div')
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;will-change:transform;direction:ltr'
      c.innerHTML = touch
        ? '<div style="width:48px;height:48px;margin:-24px;border-radius:50%;background:#12312d38;border:1.5px solid #12312d80"></div>'
        : '<svg width="30" height="36" viewBox="0 0 30 36"><path d="M5 5v26l7-6 5 11 5-2.4-5-10.6h9z" fill="#12312d" opacity=".18"/><path d="M3 2v26l7-6 5 11 5-2.4-5-10.6h9z" fill="#12312d" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>'
      document.body.append(c)
      const seen = new Map()
      const over = new WeakSet() // one that fills forwards is still listed once it has ended
      // CSS transitions run on the compositor's own clock. Hold each by hand.
      window.__step = (ms, x, y, on) => {
        for (const a of document.getAnimations()) {
          if (over.has(a)) continue
          if (!seen.has(a)) { a.pause(); seen.set(a, 0) }
          const t = seen.get(a) + ms
          seen.set(a, t)
          const end = a.effect.getComputedTiming().endTime
          if (t >= end) { a.finish(); seen.delete(a); over.add(a) } else a.currentTime = t
        }
        c.style.transform = `translate(${x}px,${y}px)`
        c.style.opacity = on ? 1 : 0
      }
    }, touch)
    ready = true
  }

  let ff = null
  let mouse = [width * 0.6, height * 0.62]
  let on = !touch
  let speed = 1, clip // slow motion, and a close-up
  const frame = async () => {
    await page.clock.runFor(FRAME * speed)
    if (ready) await page.evaluate(([ms, x, y, on]) => window.__step(ms, x, y, on), [FRAME * speed, ...mouse, on])
    if (!ff) return
    const jpg = await page.screenshot({ type: 'jpeg', quality: 96, clip })
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  const hold = async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await frame() }
  const roll = async (shot, f) => {
    ff = spawn(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '15', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', `${out}/${name}_${shot}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise((r) => ff.once('close', r))
    let n = 0
    const from = Date.now(), marks = []
    const mark = async (what) => { marks.push(`${what} at ${((await page.evaluate(() => performance.now()) - zero) / 1000).toFixed(2)}`) }
    const zero = await page.evaluate(() => performance.now())
    await f(mark)
    n = (await page.evaluate(() => performance.now()) - zero) / 1000
    ff.stdin.end()
    ff = null
    await done
    console.log(`${name}_${shot}: ${n.toFixed(2)} s, ${marks.join(', ')} (${((Date.now() - from) / 1000) | 0} s to film)`)
  }
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
  const glide = async (x, y, s) => {
    const [a, b] = mouse
    const n = Math.round(s * 60)
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n)
      mouse = [a + (x - a) * k, b + (y - b) * k + Math.sin(k * Math.PI) * -18]
      await page.mouse.move(...mouse)
      await frame()
    }
  }
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height * 0.55] }
  const press = async (s = 0.08) => { await page.mouse.down(); await hold(s); await page.mouse.up() }
  /** Goes to something and clicks it, or touches it. */
  const click = async (l, s = 0.5) => {
    const p = await mid(l)
    if (touch) { mouse = p; on = true; await page.mouse.move(...p); await hold(0.08); await press(); on = false } else { await glide(...p, s); await press() }
    await page.evaluate(() => new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0) }))
  }
  const type = async (l, text, each = 3) => {
    await l.focus()
    for (const c of text) { await page.keyboard.type(c); for (let i = 0; i < each; i++) await frame() }
  }
  const button = (n) => page.getByRole('button', { name: n, exact: typeof n === 'string' }).first()
  // Puts the house in a state, the way another window would.
  const set_ = (f, arg) => page.evaluate(([f, arg]) => { const k = 'stairwell-house', h = JSON.parse(localStorage.getItem(k)); new Function('h', 'arg', `(${f})(h, arg)`)(h, arg); localStorage.setItem(k, JSON.stringify(h)); dispatchEvent(new StorageEvent('storage', { key: k })) }, [f.toString(), arg])
  const visit = (h, a) => { const j = h.jobs.find((j) => j.id === 'j1'), at = Date.now(); j.visits = [{ id: 'vv', fixer: 'rosa', at: at + 36e5, price: 8500, ...(a > 0 ? { hereAt: at } : {}), ...(a > 1 ? { doneAt: at } : {}) }] }
  const close = (h, id) => { const j = h.jobs.find((j) => j.id === id); j.closedAt = Date.now(); const v = j.visits.at(-1); if (v) Object.assign(v, { hereAt: v.at, doneAt: v.at, answer: 'yes', answeredAt: Date.now() }) }
  const zoom = async (sel, pad = 0) => { const b = await page.locator(sel).boundingBox(); clip = { x: Math.round(b.x - pad), y: Math.round(b.y - pad), width: Math.round((b.width + pad * 2) / 2) * 2, height: Math.round((b.height + pad * 2) / 2) * 2 }; return clip }
  const rooms = async (list) => { const bs = await Promise.all(list.map((f) => page.locator(`[data-flat="${f}"]`).boundingBox())); const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y)), r = Math.max(...bs.map((b) => b.x + b.width)), d = Math.max(...bs.map((b) => b.y + b.height)); clip = { x: Math.round(x), y: Math.round(y), width: Math.floor((r - x) / 2) * 2, height: Math.floor((d - y) / 2) * 2 } }
  try {
    await page.clock.pauseAt(new Date(START.getTime() + 5000))
    await play({ page, load, hold, roll, glide, click, type, button, set: set_, visit, close, zoom, rooms, clip: (c) => { clip = c }, slow: (n) => { speed = n }, hide: () => { on = false }, show: () => { on = !touch } })
  } catch (e) { console.log(name, 'stopped:', e.message.slice(0, 400)); await page.screenshot({ path: `${out}/${name}_error.png` }) }
  await context.close()
}

const desk = { width: 1440, height: 900, dpr: 2 }, close_ = { width: 1440, height: 900, dpr: 4 }, phone = { width: 390, height: 844, dpr: 3, touch: true }
await Promise.all([
  // Close up: the leak, Rosa on the stairs, the drips stopping, and the moment it's dry.
  set('leak', { ...close_, dpr: 6 }, async (s) => { await s.load('#/house'); s.hide(); await s.hold(3); await s.rooms(['3B', '2B']); await s.roll('it', async () => { await s.hold(3.8) }) }),
  set('near', close_, async (s) => {
    await s.load('#/house'); s.hide(); await s.hold(3)
    await s.set(s.visit, 0); await s.hold(1.5); s.clip({ x: 416, y: 262, width: 484, height: 576 })
    await s.roll('climb', async () => { await s.hold(0.4); await s.set(s.visit, 1); await s.hold(4.2) })
    await s.rooms(['3B', '2B'])
    await s.roll('stop', async () => { await s.hold(0.5); await s.set(s.visit, 2); await s.hold(2.5) })
    await s.hold(3)
    await s.roll('dry', async () => { await s.hold(0.7); await s.set(s.close, 'j1'); s.slow(0.62); await s.hold(4.5) })
  }),
  set('desk', desk, async (s) => {
    await s.load('#/house'); await s.hold(1.2)
    await s.roll('send', async (mark) => { await s.hold(0.4); await s.click(s.page.locator('[data-flat="3B"]'), 0.6); await mark('open'); await s.hold(0.7); await s.click(s.button(/^Send Rosa/), 0.6); await mark('sent'); await s.hold(1.4) })
    await s.set(s.close, 'j1'); await s.hold(1.5); await s.page.evaluate(() => { location.hash = '/house/money' }); await s.hold(1)
    await s.roll('pay', async (mark) => { await s.hold(0.4); await s.click(s.page.locator('.bill', { hasText: '3B' }).getByRole('button'), 0.6); await mark('paid'); await s.hold(1.6) })
  }),
  set('house', { width: 1440, height: 900, dpr: 3 }, async (s) => {
    await s.load('#/house'); s.hide(); await s.set(s.close, 'j1'); await s.hold(3); await s.zoom('.stage')
    await s.roll('mend', async () => { await s.hold(0.6); for (const j of ['j2', 'j4', 'j3']) { await s.set(s.close, j); await s.hold(0.6) } await s.hold(3) })
  }),
  set('phone', phone, async (s) => {
    await s.load('#/flat/1B'); await s.hold(1)
    await s.roll('tap', async (mark) => { await s.hold(0.5); await s.click(s.page.locator('.hit').nth(2)); await mark('tap'); await s.hold(1.3); await s.click(s.button('Tell Nell')); await mark('told'); await s.hold(1.4) })
    await s.set(s.visit, 1); await s.page.evaluate(() => { location.hash = '/fix/rosa' }); await s.hold(1.5)
    await s.roll('fixed', async (mark) => { await s.hold(0.5); await s.click(s.button('It’s fixed')); await mark('tap'); await s.hold(1.6) })
    await s.page.evaluate(() => { location.hash = '/flat/3B' }); await s.hold(2)
    await s.roll('ask', async (mark) => { await s.hold(1.6); await s.click(s.button('Yes, it’s dry')); await mark('tap'); await s.hold(3) })
  }),
])
await browser.close()
