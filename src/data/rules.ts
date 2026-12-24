import { Refused, type House, type Job, type Stage, type Thing, type Visit } from './types'

export const last = (j: Job): Visit | undefined => j.visits.at(-1)
export const stage = (j: Job): Stage => {
  if (j.closedAt) return 'done'
  const v = last(j)
  if (!v || v.answer === 'no') return 'open'
  return v.doneAt ? 'said' : v.hereAt ? 'here' : 'booked'
}
/** `live` while it is broken, `trace` once a fixer has been and nobody has checked. */
export const state = (h: House, flat: string, thing: Thing): 'live' | 'trace' | null => {
  const j = h.jobs.find((j) => j.flat === flat && j.thing === thing && !j.closedAt)
  return j ? (stage(j) === 'said' ? 'trace' : 'live') : null
}
export const below = (flat: string) => (+flat[0]! > 1 ? `${+flat[0]! - 1}${flat[1]}` : null)
/** No fix, no fee: a visit is owed for once the tenant has said yes. */
export const owed = (h: House) => h.jobs.flatMap((j) => j.visits.filter((v) => v.answer === 'yes' && !v.paidAt).map((v) => ({ j, v })))
export const paid = (h: House) => h.jobs.flatMap((j) => j.visits.filter((v) => v.paidAt).map((v) => ({ j, v }))).sort((a, b) => b.v.paidAt! - a.v.paidAt!)

const id = () => crypto.randomUUID()
const swap = (h: House, j: Job): House => ({ ...h, jobs: h.jobs.map((x) => (x.id === j.id ? j : x)) })
const find = (h: House, visit: string): [Job, Visit] => {
  const j = h.jobs.find((j) => j.visits.some((v) => v.id === visit))
  if (!j) throw new Refused('gone')
  return [j, j.visits.find((v) => v.id === visit)!]
}
const edit = (h: House, j: Job, v: Visit, by: Partial<Visit>, job: Partial<Job> = {}) => swap(h, { ...j, ...job, visits: j.visits.map((x) => (x.id === v.id ? { ...v, ...by } : x)) })

export const report = (h: House, flat: string, thing: Thing, note: string, now: number): House => {
  if (h.jobs.some((j) => j.flat === flat && j.thing === thing && !j.closedAt)) throw new Refused('already')
  return { ...h, jobs: [...h.jobs, { id: id(), flat, thing, note: note.trim().slice(0, 300), at: now, visits: [] }] }
}
export const send = (h: House, job: string, fixer: string, at: number, price: number, now: number): House => {
  const j = h.jobs.find((j) => j.id === job)
  if (!j) throw new Refused('gone')
  if (stage(j) !== 'open') throw new Refused('taken')
  if (at < now) throw new Refused('past')
  if (busy(h, fixer, at)) throw new Refused('busy')
  return swap(h, { ...j, visits: [...j.visits, { id: id(), fixer, at, price }] })
}
/** A visit takes an hour. */
export const busy = (h: House, fixer: string, at: number) => h.jobs.some((j) => j.visits.some((v) => v.fixer === fixer && Math.abs(v.at - at) < 36e5 && !v.doneAt))
export const cancel = (h: House, visit: string): House => {
  const [j, v] = find(h, visit)
  if (v.hereAt) throw new Refused('taken')
  return swap(h, { ...j, visits: j.visits.filter((x) => x.id !== visit) })
}
export const here = (h: House, visit: string, now: number): House => { const [j, v] = find(h, visit); if (v.hereAt) return h; if (h.jobs.some((x) => x.visits.some((y) => y.fixer === v.fixer && y.hereAt && !y.doneAt))) throw new Refused('away'); return edit(h, j, v, { hereAt: now }) }
export const finish = (h: House, visit: string, now: number): House => { const [j, v] = find(h, visit); return v.doneAt ? h : edit(h, j, v, { hereAt: v.hereAt ?? now, doneAt: now }) }
export const answer = (h: House, visit: string, yes: boolean, said: string, now: number): House => {
  const [j, v] = find(h, visit)
  if (!v.doneAt) throw new Refused('not-fixed')
  if (v.answer) { if ((v.answer === 'yes') === yes) return h; throw new Refused('taken') }
  return edit(h, j, v, { answer: yes ? 'yes' : 'no', answeredAt: now, said: said.trim().slice(0, 300) || undefined }, yes ? { closedAt: now } : {})
}
export const pay = (h: House, visit: string, now: number): House => {
  const [j, v] = find(h, visit)
  if (v.answer !== 'yes') throw new Refused('not-fixed')
  return v.paidAt ? h : edit(h, j, v, { paidAt: now })
}
