import * as rules from './rules'
import type { House, Job, Repo } from './types'

const KEY = 'stairwell-house'
const day = 864e5
export const clock = (now: number, days: number, h: number, m = 0) => { const d = new Date(now + days * day); d.setHours(h, m, 0, 0); return d.getTime() }

/** An invented house. Every date is counted from today, so it is never out of date. */
export const seed = (now: number): House => {
  const at = (d: number, h: number, m = 0) => clock(now, d, h, m)
  const later = Math.ceil((now + 36e5) / 18e5) * 18e5
  const job = (id: string, flat: string, thing: Job['thing'], when: number, note: string, visits: Job['visits'] = [], closedAt?: number): Job => ({ id, flat, thing, at: when, note, visits, closedAt })
  return {
    name: '14 Marlow Row', landlord: 'Nell Archer',
    flats: [
      { id: '4A', tenant: 'Tomasz Wilk', kind: 'bed' }, { id: '4B', tenant: 'Ada Brandt', kind: 'living' },
      { id: '3A', tenant: 'Leila Osman', kind: 'kitchen' }, { id: '3B', tenant: 'Ines Carrow', kind: 'bath' },
      { id: '2A', tenant: 'Joan Pettifer', kind: 'living' }, { id: '2B', tenant: 'Dev Rahal', kind: 'kitchen' },
      { id: '1A', tenant: 'Marcus Lund', kind: 'bath' }, { id: '1B', tenant: 'Wen Aldous', kind: 'bed' },
    ],
    fixers: [
      { id: 'rosa', name: 'Rosa Quill', trade: 'Pipes and heating', does: ['water', 'heating'], price: 8500 },
      { id: 'bram', name: 'Bram Otto', trade: 'Electrics', does: ['light'], price: 6000 },
      { id: 'idris', name: 'Idris Vale', trade: 'Windows and doors', does: ['window'], price: 7000 },
    ],
    jobs: [
      job('j1', '3B', 'water', at(-1, 21, 40), 'It comes up round the feet of the bath. Dev says it’s reached his kitchen.'),
      job('j2', '4B', 'light', at(-1, 18, 5), 'Went pop and that was that. New bulb, same thing.', [{ id: 'v2', fixer: 'bram', at: later, price: 6000 }]),
      job('j3', '2A', 'window', at(-9, 8, 20), 'It stops two inches short of shut.', [
        { id: 'v3', fixer: 'idris', at: at(-6, 10), price: 7000, hereAt: at(-6, 10, 5), doneAt: at(-6, 10, 50), answer: 'no', answeredAt: at(-6, 19), said: 'Still a gap I could post a letter through.' },
        { id: 'v4', fixer: 'idris', at: at(-1, 15), price: 7000, hereAt: at(-1, 15, 10), doneAt: at(-1, 16, 25) },
      ]),
      job('j4', '1A', 'heating', at(-2, 7, 15), 'Stone cold since Sunday.', [{ id: 'v5', fixer: 'rosa', at: at(1, 9), price: 8500 }]),
      job('j5', '1B', 'heating', at(-12, 9), 'Only the top half gets warm.', [{ id: 'v6', fixer: 'rosa', at: at(-8, 11, 30), price: 5500, hereAt: at(-8, 11, 40), doneAt: at(-8, 12, 10), answer: 'yes', answeredAt: at(-8, 20), said: 'Warm all the way down.' }], at(-8, 20)),
      job('j6', '4A', 'window', at(-30, 9), 'The catch came off in my hand.', [{ id: 'v7', fixer: 'idris', at: at(-26, 9), price: 4500, hereAt: at(-26, 9), doneAt: at(-26, 9, 30), answer: 'yes', answeredAt: at(-26, 18), paidAt: at(-25, 9) }], at(-26, 18)),
    ],
  }
}

let memory: House | null = null // when the browser won't store anything
const read = (): House => {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* private window */ }
  if (memory) return memory
  return write(seed(Date.now()))
}
const write = (h: House) => { memory = h; try { localStorage.setItem(KEY, JSON.stringify(h)) } catch { /* memory has it */ } return h }
const heard = new Set<() => void>()
const save = async (f: (h: House) => House) => { write(f(read())); heard.forEach((g) => g()) }

export const demo: Repo = {
  demo: true,
  load: async () => ({ me: null, house: read() }),
  watch(changed) {
    const other = (e: StorageEvent) => { if (e.key === KEY || e.key === null) changed() }
    heard.add(changed); addEventListener('storage', other)
    return () => { heard.delete(changed); removeEventListener('storage', other) }
  },
  report: (f, t, n) => save((h) => rules.report(h, f, t, n, Date.now())),
  send: (j, f, at, p) => save((h) => rules.send(h, j, f, at, p, Date.now())),
  cancel: (v) => save((h) => rules.cancel(h, v)),
  here: (v) => save((h) => rules.here(h, v, Date.now())),
  finish: (v) => save((h) => rules.finish(h, v, Date.now())),
  answer: (v, y, s) => save((h) => rules.answer(h, v, y, s, Date.now())),
  pay: (v) => save((h) => rules.pay(h, v, Date.now())),
  join: async () => {}, link: async () => '',
  reset: () => save(() => seed(Date.now())),
}
