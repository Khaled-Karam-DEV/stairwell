import { Refused, type Slip } from '../data/types'
export const money = (p: number) => '£' + (p / 100).toLocaleString('en-GB', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 })
export const first = (n: string) => n.split(' ')[0]!
export const hour = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const mid = (t: number) => new Date(t).setHours(0, 0, 0, 0)
export const day = (t: number, now = Date.now()) => {
  const d = Math.round((mid(t) - mid(now)) / 864e5)
  if (d === 0) return 'today'
  if (d === 1) return 'tomorrow'
  if (d === -1) return 'yesterday'
  return new Date(t).toLocaleDateString('en-GB', Math.abs(d) < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short' })
}
export const when = (t: number) => `${day(t)} ${hour(t)}`
export const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const slips: Record<Slip, string> = {
  already: 'This one is already on the list.', taken: 'Someone else just answered this. Here is where it stands now.',
  busy: 'They have another visit at that time. Pick a different one.', past: 'That time has gone. Pick a later one.',
  gone: 'This repair isn’t here any more.', 'not-yours': 'This link doesn’t open that. Ask your landlord for a new one.',
  away: 'You’re still at another flat. Finish that visit first.', landlord: 'This phone already runs the house, so the link wasn’t used. Open it on the other phone.',
  'not-fixed': 'The tenant hasn’t said it’s fixed yet, so it can’t be paid.', offline: 'No connection, so nothing was sent. Try again when you’re back online.', unknown: 'That didn’t work, and nothing was changed. Try again.',
}
export const slip = (e: unknown) => slips[e instanceof Refused ? e.why : 'unknown']
