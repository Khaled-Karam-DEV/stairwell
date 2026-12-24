import { describe, expect, it } from 'vitest'
import { seed } from './demo'
import * as r from './rules'
import type { Slip } from './types'
const now = new Date('2027-01-12T09:19:00Z').getTime(), soon = now + 36e5
const no = (f: () => unknown, why: Slip) => { try { f() } catch (e) { return expect((e as { why: Slip }).why).toBe(why) } throw new Error(`should be ${why}`) }
const leak = (h = seed(now)) => h.jobs.find((j) => j.flat === '3B')!
const sent = () => { const h = seed(now); return r.send(h, leak(h).id, 'rosa', soon, 8500, now) }
const v = (h: ReturnType<typeof seed>) => r.last(leak(h))!.id

describe('a repair', () => {
  it('goes from reported to done, and only the tenant closes it', () => {
    let h = seed(now); expect(r.stage(leak(h))).toBe('open')
    h = sent(); expect(r.stage(leak(h))).toBe('booked')
    h = r.here(h, v(h), soon); expect(r.stage(leak(h))).toBe('here')
    h = r.finish(h, v(h), soon); expect(r.stage(leak(h))).toBe('said'); expect(leak(h).closedAt).toBeUndefined()
    h = r.answer(h, v(h), true, '', soon); expect(r.stage(leak(h))).toBe('done'); expect(leak(h).closedAt).toBe(soon)
  })
  it('opens again when the tenant says no, and someone can be sent again', () => {
    let h = sent(); h = r.finish(h, v(h), soon); h = r.answer(h, v(h), false, ' Still wet ', soon)
    expect(r.stage(leak(h))).toBe('open'); expect(r.last(leak(h))!.said).toBe('Still wet')
    h = r.send(h, leak(h).id, 'rosa', soon + 1, 0, now); expect(leak(h).visits).toHaveLength(2)
  })
  it('shows water while it runs, a trace once fixed, and nothing after yes', () => {
    let h = sent(); expect(r.state(h, '3B', 'water')).toBe('live')
    h = r.finish(h, v(h), soon); expect(r.state(h, '3B', 'water')).toBe('trace')
    h = r.answer(h, v(h), true, '', soon); expect(r.state(h, '3B', 'water')).toBeNull()
  })
})
describe('what is refused', () => {
  it('the same thing reported twice', () => no(() => r.report(seed(now), '3B', 'water', '', now), 'already'))
  it('two people on one job', () => { const h = sent(); no(() => r.send(h, leak(h).id, 'idris', soon, 1, now), 'taken') })
  it('one person in two places', () => { let h = sent(); h = r.report(h, '1A', 'water', '', now); no(() => r.send(h, h.jobs.at(-1)!.id, 'rosa', soon, 1, now), 'busy') })
  it('a time that has gone', () => { const h = seed(now); no(() => r.send(h, leak(h).id, 'rosa', now - 1, 1, now), 'past') })
  it('an answer before the fixer is done', () => { const h = sent(); no(() => r.answer(h, v(h), true, '', now), 'not-fixed') })
  it('changing the answer', () => { let h = sent(); h = r.finish(h, v(h), soon); h = r.answer(h, v(h), true, '', soon); no(() => r.answer(h, v(h), false, '', soon), 'taken') })
})
describe('one hour, one place', () => {
  const two = (at: number) => { let h = sent(); h = r.report(h, '1B', 'water', '', now); return r.send(h, h.jobs.at(-1)!.id, 'rosa', at, 1, now) }
  it('a minute apart is refused, an hour apart is fine', () => { no(() => two(soon + 6e4), 'busy'); no(() => two(soon + 36e5 - 1), 'busy'); expect(two(soon + 36e5).jobs.at(-1)!.visits).toHaveLength(1) })
  it('nobody is in two flats at once', () => { const h = two(soon + 36e5), a = r.here(h, v(h), soon), b = a.jobs.at(-1)!.visits[0]!.id; no(() => r.here(a, b, soon), 'away'); expect(r.last(r.here(r.finish(a, v(a), soon), b, soon).jobs.at(-1)!)!.hereAt).toBe(soon) })
})
describe('someone who never comes', () => {
  it('can be called off, and another person sent', () => { let h = sent(); h = r.cancel(h, v(h)); expect(r.stage(leak(h))).toBe('open'); h = r.send(h, leak(h).id, 'idris', soon, 1, now); expect(r.stage(leak(h))).toBe('booked') })
  it('but not once they are in the flat', () => { let h = sent(); h = r.here(h, v(h), soon); no(() => r.cancel(h, v(h)), 'taken') })
})
describe('money', () => {
  it('no fix, no fee', () => { let h = sent(); h = r.finish(h, v(h), soon); no(() => r.pay(h, v(h), soon), 'not-fixed'); h = r.answer(h, v(h), false, '', soon); no(() => r.pay(h, v(h), soon), 'not-fixed'); expect(r.owed(h).some((o) => o.v.id === v(h))).toBe(false) })
  it('is paid once, however often it is tapped', () => { let h = sent(); h = r.finish(h, v(h), soon); h = r.answer(h, v(h), true, '', soon); h = r.pay(h, v(h), soon); const again = r.pay(h, v(h), soon + 9); expect(r.last(leak(again))!.paidAt).toBe(soon) })
})
describe('taps sent twice', () => {
  it('change nothing the second time', () => { let h = sent(); h = r.here(h, v(h), 1); expect(r.here(h, v(h), 2)).toBe(h); h = r.finish(h, v(h), 3); expect(r.finish(h, v(h), 4)).toBe(h); h = r.answer(h, v(h), true, '', 5); expect(r.answer(h, v(h), true, '', 6)).toBe(h) })
})
it('water lands in the flat underneath, and the ground floor has none', () => { expect(r.below('3B')).toBe('2B'); expect(r.below('1A')).toBeNull() })
