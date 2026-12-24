import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { below, last, stage, state } from '../data/rules'
import type { House, Job, Repo, Thing } from '../data/types'
import { useAct } from '../lib/hooks'
import { check, no, paper, thingName, things, wrong, yes } from '../lib/look'
import { day, first, when } from '../lib/words'
import { H, Room, W } from '../parts/Room'

export function Tenant({ house, repo, flat: id }: { house: House; repo: Repo; flat: string }) {
  const flat = house.flats.find((f) => f.id === id)
  const [pick, setPick] = useState<Thing | null>(null), [note, setNote] = useState('')
  const [no_, setNo] = useState(false), [thanks, setThanks] = useState<Job | null>(null)
  const { act, busy, error, clear } = useAct()
  useEffect(() => { setPick(null); setNote(''); setNo(false); setThanks(null); clear() }, [id]) // eslint-disable-line
  if (!flat) return <p className="none">There’s no flat {id} here. <a href="#/">Go back</a></p>
  const mine = house.jobs.filter((j) => j.flat === id && !j.closedAt)
  const asks = mine.filter((j) => stage(j) === 'said'), going = mine.filter((j) => stage(j) !== 'said')
  const over = house.flats.find((o) => below(o.id) === id)
  const taken = (t: Thing) => mine.some((j) => j.thing === t)
  const f = (t: Thing) => state(house, id, t) ?? (pick === t ? 'live' : null)
  const tap = (t: Thing) => { if (taken(t)) return; setThanks(null); clear(); setPick(pick === t ? null : t) }
  const who = (j: Job) => first(house.fixers.find((x) => x.id === last(j)?.fixer)?.name ?? '')
  const ask = asks[0]
  const answer = async (y: boolean) => { const j = ask!; if (await act(() => repo.answer(last(j)!.id, y, note))) { setNote(''); setNo(false); setPick(null); setThanks(y ? j : null) } }
  return (
    <div className="tenant">
      <svg className="myroom" viewBox={`0 -56 ${W} ${H + 56}`} role="img" aria-label={`Flat ${id}`} style={{ background: paper[id]!.a }}>
        <Room flat={id} kind={flat.kind} tall={56} uid="t" tag={false} onThing={ask ? undefined : tap} picked={pick} faults={{ water: f('water'), heating: f('heating'), light: f('light'), window: f('window') }} above={over ? state(house, over.id, 'water') : null} />
      </svg>
      <div className="say">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={ask ? `ask${ask.id}` : pick ?? (thanks ? 'thanks' : 'home')} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
            {ask ? (
              <>
                <h1>{check(ask.thing)}</h1><p>{who(ask)} says it’s fixed, {when(last(ask)!.doneAt!)}. It isn’t finished until you say so.</p>
                {no_ && <label className="note">What’s still wrong?<textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} autoFocus /></label>}
                {error && <p className="err" role="alert">{error}</p>}
                {no_ ? <div className="two"><button className="go" disabled={busy} onClick={() => answer(false)}>Tell {first(house.landlord)}</button><button className="plain" onClick={() => setNo(false)}>Back</button></div>
                  : <div className="two"><button className="go" disabled={busy} onClick={() => answer(true)}>{yes(ask.thing)}</button><button className="plain" disabled={busy} onClick={() => setNo(true)}>{no(ask.thing)}</button></div>}
              </>
            ) : pick ? (
              <form onSubmit={async (e) => { e.preventDefault(); if (await act(() => repo.report(id, pick, note))) { setPick(null); setNote('') } }}>
                <h1>{wrong(flat.kind, pick)}?</h1>
                <label className="note">Anything {first(house.landlord)} should know <i>(you can skip this)</i><textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} /></label>
                {error && <p className="err" role="alert">{error}</p>}
                <div className="two"><button className="go" disabled={busy}>Tell {first(house.landlord)}</button><button type="button" className="plain" onClick={() => setPick(null)}>Not that</button></div>
              </form>
            ) : (
              <>
                <h1>{thanks ? 'Good. That’s done.' : 'Tap what’s broken'}</h1>
                {thanks ? <p>{first(house.landlord)} can pay {who(thanks)} now.</p> : null}
                <div className="things" style={{ gridTemplateColumns: `repeat(${things[flat.kind].length === 3 ? 3 : 2}, 1fr)` }}>{things[flat.kind].map((t) => <button key={t} disabled={taken(t)} onClick={() => tap(t)}>{thingName(flat.kind, t)}</button>)}</div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {!!going.length && <ul className="going">{going.map((j) => { const v = last(j), s = stage(j); return <li key={j.id}><strong>{wrong(flat.kind, j.thing)}</strong><small>{s === 'open' ? (v ? `${first(house.landlord)} knows it isn’t fixed` : `${first(house.landlord)} knows, since ${day(j.at)}`) : s === 'here' ? `${who(j)} is working on it` : `${who(j)} is coming ${when(v!.at)}`}</small></li> })}</ul>}
      </div>
    </div>
  )
}
