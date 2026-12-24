// Tries to break the interface in a real browser.  npm run build && npm run preview &  node film/check.mjs [url]
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const NOON = new Date('2027-01-12T09:19:00Z').getTime()
let bad = 0
const test = (name, o, f) => async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'en-GB', ...o }), errors = []
  await c.addInitScript((noon) => { const Real = Date, ahead = noon - Real.now(); window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + ahead])) } static now() { return Real.now() + ahead } } }, NOON)
  const open = async (to) => { const p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await p.goto(url + to); await p.waitForTimeout(500); return p }
  try { await f(open, c); assert.deepEqual(errors, []); console.log('ok  ', name) } catch (e) { bad++; console.log('FAIL', name, '\n    ', e.message.slice(0, 600)) }
  await c.close()
}
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true }
const go = (p, h) => p.evaluate((h) => { location.hash = h }, h)
const jobs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('stairwell-house')).jobs)
const leak = async (p) => (await jobs(p)).find((j) => j.flat === '3B' && j.thing === 'water')
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const send = async (p) => { await button(p, /Bath is leaking/).click(); await button(p, /^Send Rosa/).click(); await p.getByText('Rosa is coming').first().waitFor() }
const toAsk = async (p) => { await send(p); await go(p, '/fix/rosa'); await button(p, 'I’m here').first().click(); await button(p, 'It’s fixed').click(); await go(p, '/flat/3B'); await p.getByText('Is it dry?').waitFor() }
const spill = (p) => p.evaluate(() => { const out = [], w = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > w) out.push(`page ${document.documentElement.scrollWidth} > ${w}`)
  for (const el of document.querySelectorAll('h1,h2,p,a,button,strong,small,label,b,legend,q,span,input')) { const r = el.getBoundingClientRect(); if (!r.width || el.closest('svg')) continue; if (r.right > w + 1 || r.left < -1) out.push('off the side: ' + el.textContent.slice(0, 30)); if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible' && el.tagName !== 'INPUT') out.push('cut off: ' + el.textContent.slice(0, 30)) } return [...new Set(out)] })

const long = (h) => { h.flats.find((f) => f.id === '3B').tenant = 'Maximiliana-Konstantina Papadopoulou-Featherstonehaugh'; h.fixers[0].name = 'Bartholomew-Christopher Wolfeschlegelstein'; h.jobs.forEach((j) => { j.note = 'Donaudampfschifffahrtsgesellschaft '.repeat(8); j.visits.forEach((v) => { v.price = 9999999 }) }) }
const widths = (list) => test(`nothing spills at ${list.join(', ')}, with long names and big prices`, {}, async (open) => {
  const p = await open('')
  await p.evaluate((f) => { const h = JSON.parse(localStorage.getItem('stairwell-house')); new Function('h', `(${f})(h)`)(h); localStorage.setItem('stairwell-house', JSON.stringify(h)) }, long.toString())
  for (const width of list) for (const h of ['/house', '/house/money', '/flat/3B', '/flat/2A', '/fix/rosa']) {
    await p.setViewportSize({ width, height: 800 }); await go(p, h); await p.reload(); await p.waitForTimeout(250)
    if (h === '/house') { await p.locator('.card .row').first().click(); await p.waitForTimeout(450) }
    if (h === '/flat/3B') { await button(p, 'Light').click(); await p.waitForTimeout(250) }
    assert.deepEqual(await spill(p), [], `${width} ${h}`)
  }
})
const all = [
  test('a leak, from sending Rosa to paying her', {}, async (open) => {
    const p = await open(''); await toAsk(p); await button(p, 'Yes, it’s dry').click(); await p.getByText('Good. That’s done.').waitFor()
    await go(p, '/house/money'); const bill = p.locator('.bill', { hasText: '3B' }); await bill.getByRole('button').click(); await bill.getByText('Paid today').waitFor(); assert.ok((await leak(p)).visits[0].paidAt)
  }),
  test('not dry: it opens again, with what the tenant wrote', phone, async (open) => {
    const p = await open(''); await toAsk(p); await button(p, 'No, still wet').click(); await p.getByLabel('What’s still wrong?').fill('Coming through again'); await button(p, 'Tell Nell').click(); await p.getByText('Nell knows it isn’t fixed').waitFor()
    await go(p, '/house'); await p.getByText('Ines says it’s not fixed').waitFor(); await p.getByText('Coming through again').waitFor(); await button(p, /^Send Rosa/).click(); assert.equal((await leak(p)).visits.length, 2)
  }),
  test('a fixer who never came is called off, and someone else is sent', phone, async (open) => { const p = await open(''); await send(p); await button(p, 'Call off this visit').click(); await button(p, 'Yes, call it off').click(); await button(p, /^Send Rosa/).waitFor(); assert.equal((await leak(p)).visits.length, 0) }),
  test('it can’t be paid before the tenant answers', {}, async (open) => { const p = await open('#/house/money'); const row = p.locator('.bill', { hasText: '2A' }); await row.getByText('Waiting for Joan').waitFor(); assert.equal(await row.getByRole('button').count(), 0) }),
  test('tapping something broken shows it, and tells the landlord', phone, async (open) => {
    const p = await open('#/flat/1B'); await button(p, 'Light').tap(); await p.getByText('Light won’t work?').waitFor(); await p.getByRole('textbox').fill('Since last night'); await button(p, 'Tell Nell').tap(); await p.getByText('Nell knows, since today').waitFor(); assert.ok(await button(p, 'Light').isDisabled())
    await go(p, '/house'); await button(p, /Light won’t work.*Nobody on it/).waitFor()
  }),
  test('the things drawn in the room can be tapped too', phone, async (open) => { const p = await open('#/flat/3A'); await p.locator('.hit').first().tap(); await p.getByText('Window won’t shut?').waitFor(); await button(p, 'Not that').tap(); await p.getByText('Tap what’s broken').waitFor() }),
  test('double clicks and mashed buttons send once', {}, async (open) => {
    const p = await open(''); await button(p, /Bath is leaking/).click(); await button(p, /^Send Rosa/).evaluate((b) => { for (let i = 0; i < 6; i++) b.click() }); await p.waitForTimeout(300); assert.equal((await leak(p)).visits.length, 1)
    await go(p, '/fix/rosa'); await button(p, 'I’m here').first().dblclick(); await p.waitForTimeout(400); const v = (await leak(p)).visits[0]; assert.ok(v.hereAt)
  }),
  test('Back goes to the screen before, and a repair stays open', {}, async (open) => { const p = await open(''); await p.getByRole('link', { name: /Ines/ }).click(); await p.getByText('Tap what’s broken').waitFor(); await p.goBack(); await p.getByText('14 Marlow Row').waitFor(); await p.goForward(); await p.getByText('Tap what’s broken').waitFor() }),
  test('two windows stay together', {}, async (open) => { const a = await open(''), b = await open('#/fix/rosa'); await send(a); await b.getByText('Bath is leaking').waitFor(); await button(b, 'I’m here').first().click(); await a.getByText('Rosa is up there now').waitFor() }),
  test('two windows: a second person is told the first got there', {}, async (open) => {
    const a = await open('#/fix/rosa'); await go(a, '/house'); await toAsk(a); const b = await open('#/flat/3B'); await button(b, 'Yes, it’s dry').waitFor(); await button(a, 'Yes, it’s dry').click(); await b.getByText('Is it dry?').waitFor({ state: 'detached' }) }),
  test('keyboard alone', {}, async (open) => {
    const p = await open(''); await p.keyboard.press('Tab'); let n = 0
    while (n++ < 12 && !(await p.evaluate(() => document.activeElement?.getAttribute('data-flat') === '3B'))) await p.keyboard.press('Tab')
    await p.keyboard.press('Enter'); await button(p, /^Send Rosa/).waitFor(); n = 0
    while (n++ < 30 && !(await p.evaluate(() => document.activeElement?.textContent?.startsWith('Send Rosa')))) await p.keyboard.press('Tab')
    await p.keyboard.press('Enter'); await p.getByText('Rosa is coming').first().waitFor()
  }),
  test('less motion: same steps, nothing loops', { reducedMotion: 'reduce' }, async (open) => { const p = await open(''); await p.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running')); await toAsk(p); await button(p, 'Yes, it’s dry').click(); await p.getByText('Good. That’s done.').waitFor() }),
  test('works with storage switched off', {}, async (open, c) => { await c.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('no') } }) }); const p = await open(''); await send(p) }),
  test('a wrong address says so', {}, async (open) => { const p = await open('#/flat/9Z'); await p.getByText('There’s no flat 9Z').waitFor(); await go(p, '/fix/zed'); await p.getByText('Nobody by that name').waitFor(); await go(p, '/%'); await p.locator('main').waitFor(); await p.goto(url + '#/flat/%E0%A4%A'); await p.reload(); await p.getByText('There’s no flat').waitFor() }),
  test('a bad price is caught', {}, async (open) => { const p = await open(''); await button(p, /Bath is leaking/).click(); await p.getByLabel(/Price agreed/).fill('8f'); await p.getByText('Write a price in pounds').waitFor(); assert.ok(await button(p, /^Send Rosa/).isDisabled()) }),
  test('nothing left to fix', {}, async (open) => { const p = await open(''); await p.evaluate(() => { const h = JSON.parse(localStorage.getItem('stairwell-house')); h.jobs = []; localStorage.setItem('stairwell-house', JSON.stringify(h)) }); await p.reload(); await p.getByText('Everyone’s warm and dry').waitFor(); await go(p, '/house/money'); await p.getByText('Nothing owed').waitFor(); await button(p, 'Start again').click(); await p.getByRole('link', { name: 'Repairs' }).click(); await button(p, /Bath is leaking/).waitFor() }),
  test('text has enough contrast, targets are big enough', phone, async (open) => {
    const p = await open('')
    for (const h of ['/house', '/house/money', '/flat/3B', '/flat/2A', '/fix/rosa']) {
      await go(p, h); await p.waitForTimeout(500); if (h === '/house') { await p.locator('.card .row').first().click(); await p.waitForTimeout(500) }
      const found = await p.evaluate(() => { const px = (s) => { const m = s.match(/[\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1] }, lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }, out = []
        for (const el of document.querySelectorAll('main *')) { if (el.closest('svg') || el.closest(':disabled') || el.querySelector(':disabled')) continue; const r = el.getBoundingClientRect()
          if (/^(BUTTON|A)$/.test(el.tagName) && r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`small ${r.width | 0}x${r.height | 0} ${el.textContent.slice(0, 20)}`)
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue; const s = getComputedStyle(el); let bg = [255, 250, 240]; const stack = []; for (let e = el; e; e = e.parentElement) stack.unshift(px(getComputedStyle(e).backgroundColor)); for (const [a, b, c, o] of stack) bg = bg.map((v, i) => v * (1 - o) + [a, b, c][i] * o)
          if (el.previousElementSibling?.disabled) continue; const f = px(s.color), fg = bg.map((v, i) => v * (1 - f[3]) + f[i] * f[3]), [x, y] = [lum(fg), lum(bg)].sort((a, b) => b - a), k = (x + 0.05) / (y + 0.05); const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700); if (k < (big ? 3 : 4.5)) out.push(`${k.toFixed(2)} ${el.textContent.slice(0, 24)}`) } return [...new Set(out)] })
      assert.deepEqual(found, [], h)
    }
  }),
  widths([320, 375, 600]), widths([768, 820, 1024]), widths([1280, 1440]),
]
const total = all.length
await Promise.all(Array.from({ length: 5 }, async () => { while (all.length) await all.shift()() }))
await browser.close(); console.log(bad ? `${bad} of ${total} failed` : `all ${total} passed`); process.exit(bad ? 1 : 0)
