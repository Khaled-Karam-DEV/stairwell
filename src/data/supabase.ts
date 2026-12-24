import { createClient } from '@supabase/supabase-js'
import { Refused, type House, type Job, type Me, type Repo, type Slip, type Thing, type Visit } from './types'

const codes: Record<Slip, true> = { already: true, taken: true, busy: true, past: true, gone: true, 'not-yours': true, 'not-fixed': true, away: true, landlord: true, offline: true, unknown: true }
const problem = (e: { message: string; code?: string }, status = 0) =>
  new Refused(Object.hasOwn(codes, e.message) ? (e.message as Slip) : e.code === '42501' || status === 401 || status === 403 ? 'not-yours' : status === 0 || status >= 500 ? 'offline' : 'unknown')
const t = (s: string | null) => (s ? Date.parse(s) : undefined)

export function supabaseRepo(url: string, key: string): Repo {
  const db = createClient(url, key, { auth: { storageKey: 'stairwell' } })
  let tell = () => {}
  const call = async (fn: string, args: object) => {
    const { data, error, status } = await db.rpc(fn, args)
    tell() // see it now, whether it worked or someone got there first
    if (error) throw problem(error, status)
    return data
  }
  const all = async (table: string, order: string) => {
    const out: any[] = []
    for (let from = 0; ; from += 1000) { // Supabase hands over at most 1000 rows at a time
      const { data, error, status } = await db.from(table).select('*').order(order).order(table === 'jobs' || table === 'visits' ? 'id' : order).range(from, from + 999)
      if (error) throw problem(error, status)
      out.push(...data)
      if (data.length < 1000) return out
    }
  }
  const none: House = { name: '', landlord: '', flats: [], fixers: [], jobs: [] }
  return {
    demo: false,
    async load() {
      const { data: { session } } = await db.auth.getSession()
      if (!session) return { me: null, house: none }
      const [who, houses, flats, fixers, jobs, visits] = await Promise.all([all('members', 'user_id'), all('houses', 'id'), all('flats', 'code'), all('fixers', 'code'), all('jobs', 'made_at'), all('visits', 'made_at')])
      const m = who[0], h = houses[0]
      if (!m || !h) return { me: null, house: none }
      const me: Me = m.role === 'landlord' ? { role: 'landlord' } : m.role === 'tenant' ? { role: 'tenant', flat: m.flat } : { role: 'fixer', fixer: m.fixer }
      const by = Map.groupBy(visits, (v) => v.job_id as string)
      return { me, house: {
        name: h.name, landlord: h.landlord_name,
        flats: flats.map((f) => ({ id: f.code, tenant: f.tenant_name, kind: f.kind })),
        fixers: fixers.map((f) => ({ id: f.code, name: f.name, trade: f.trade, does: f.does, price: f.price })),
        jobs: jobs.map((j): Job => ({ id: j.id, flat: j.flat, thing: j.thing, note: j.note, at: t(j.made_at)!, closedAt: t(j.closed_at),
          visits: (by.get(j.id) ?? []).map((v): Visit => ({ id: v.id, fixer: v.fixer, at: t(v.at)!, price: v.price, hereAt: t(v.here_at), doneAt: t(v.done_at), answer: v.answer ?? undefined, answeredAt: t(v.answered_at), said: v.said ?? undefined, paidAt: t(v.paid_at) })) })),
      } }
    },
    watch(changed) {
      tell = changed
      // Someone else's change arrives at once. The slow check covers a connection that dropped quietly.
      const c = db.channel('house').on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, changed).on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, changed).subscribe()
      const slow = setInterval(changed, 30000)
      return () => { db.removeChannel(c); clearInterval(slow) }
    },
    report: (_f: string, thing: Thing, note: string) => call('report', { thing, note }),
    send: (job, fixer, at, price) => call('send', { job, fixer, at: new Date(at).toISOString(), price }),
    cancel: (visit) => call('cancel_visit', { visit }),
    here: (visit) => call('arrive', { visit }), finish: (visit) => call('finish', { visit }),
    answer: (visit, fixed, said) => call('answer', { visit, fixed, said }), pay: (visit) => call('pay', { visit }),
    async join(code) {
      const { data: { session } } = await db.auth.getSession()
      if (!session) { const { error } = await db.auth.signInAnonymously(); if (error) throw problem(error, error.status) }
      await call('join_house', { code })
    },
    link: (w) => call('make_link', { for_flat: w.flat ?? null, for_fixer: w.fixer ?? null }),
    reset: async () => {},
  }
}
