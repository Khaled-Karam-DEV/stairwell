import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { last, stage } from '../data/rules'
import type { House, Job, Repo } from '../data/types'
import { useAct } from '../lib/hooks'
import { floorName, people, wrong } from '../lib/look'
import { cap, day, first, hour, money } from '../lib/words'
import { Person } from '../parts/Person'
import { Swatch } from './Landlord'

export function Fixer({ house, repo, who }: { house: House; repo: Repo; who: string }) {
  const me = house.fixers.find((f) => f.id === who), { act, busy, error } = useAct()
  if (!me) return <p className="none">Nobody by that name works here. <a href="#/">Go back</a></p>
  const mine = house.jobs.filter((j) => last(j)?.fixer === who)
  const next = mine.filter((j) => ['booked', 'here'].includes(stage(j))).sort((a, b) => +(stage(b) === 'here') - +(stage(a) === 'here') || last(a)!.at - last(b)!.at)
  const wait = mine.filter((j) => stage(j) === 'said'), won = mine.filter((j) => last(j)!.answer === 'yes').sort((a, b) => b.closedAt! - a.closedAt!)
  const about = (j: Job) => house.flats.find((f) => f.id === j.flat)!
  return (
    <LayoutGroup><div className="fixer">
      <header className="top who"><svg viewBox="-24 -84 60 88" aria-hidden><Person look={people[who] ?? people.rosa!} holding="box" /></svg><div><h1>{first(me.name)}</h1><p>{next.length ? `${next.length} ${next.length === 1 ? 'visit' : 'visits'} to make` : 'No visits booked'}</p></div></header>
      {error && <p className="err" role="alert">{error}</p>}
      <ul className="jobs"><AnimatePresence initial={false} mode="popLayout">{next.map((j) => { const v = last(j)!, f = about(j), now = stage(j) === 'here', away = !now && next.some((x) => stage(x) === 'here'); return (
        <motion.li key={v.id} layout="position" exit={{ opacity: 0, x: 40 }} className="visit">
          <div className="row"><Swatch flat={j.flat} big /><span><strong>{wrong(f.kind, j.thing)}</strong><small>{now ? 'You’re here now' : `${cap(day(v.at))} ${hour(v.at)}`}</small><small>{floorName(j.flat)}. {f.tenant}</small></span></div>
          {j.note && <q>{j.note}</q>}
          <button className="go" disabled={busy || away} onClick={() => act(() => (now ? repo.finish(v.id) : repo.here(v.id)))}>{now ? 'It’s fixed' : 'I’m here'}</button>
          <small>{money(v.price)} once {first(f.tenant)} says it’s fixed</small>
        </motion.li>) })}</AnimatePresence></ul>
      {!!wait.length && <motion.section layout="position"><h2>Waiting for the tenant</h2><ul className="lines">{wait.map((j) => <li key={j.id}><Swatch flat={j.flat} /><span>{first(about(j).tenant)} hasn’t checked yet</span><b className="sum">{money(last(j)!.price)}</b></li>)}</ul></motion.section>}
      {!!won.length && <motion.section layout="position"><h2>Fixed</h2><ul className="lines">{won.map((j) => <li key={j.id}><Swatch flat={j.flat} /><span>{last(j)!.paidAt ? 'Paid' : 'To be paid'}</span><b className="sum">{money(last(j)!.price)}</b></li>)}</ul></motion.section>}
    </div></LayoutGroup>
  )
}
