import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { busy as isBusy, last, owed, paid, stage } from '../data/rules'
import { clock } from '../data/demo'
import type { House, Job, Repo, Stage } from '../data/types'
import { useAct, useNow } from '../lib/hooks'
import { paper, wrong } from '../lib/look'
import { cap, day, first, hour, money, when } from '../lib/words'

export const Swatch = ({ flat, big }: { flat: string; big?: boolean }) => <span className={big ? 'swatch big' : 'swatch'} style={{ background: paper[flat]!.a, color: paper[flat]!.on }}>{flat}</span>
const order: Stage[] = ['open', 'here', 'said', 'booked']

const line = (h: House, j: Job) => {
  const v = last(j), f = v && first(h.fixers.find((f) => f.id === v.fixer)!.name), t = first(h.flats.find((f) => f.id === j.flat)!.tenant)
  switch (stage(j)) {
    case 'open': return v ? `${t} says it’s not fixed. Send someone again` : 'Nobody on it yet'
    case 'booked': return `${f} is coming ${when(v!.at)}`
    case 'here': return `${f} is up there now`
    case 'said': return `${f} says it’s fixed. Waiting for ${t}`
    case 'done': return `${t} said it’s fixed, ${day(j.closedAt!)}`
  }
}

export function Landlord({ house, repo, tab, pick, setPick }: { house: House; repo: Repo; tab: string; pick: string | null; setPick: (id: string | null) => void }) {
  const live = house.jobs.filter((j) => !j.closedAt).sort((a, b) => order.indexOf(stage(a)) - order.indexOf(stage(b)) || +(b.thing === 'water') - +(a.thing === 'water') || a.at - b.at)
  const due = owed(house)
  return (
    <>
      <header className="top"><h1>{house.name}</h1><p>{live.length ? `${live.length} ${live.length === 1 ? 'thing' : 'things'} to fix` : 'Nothing to fix. Everyone’s warm and dry.'}</p></header>
      <nav className="tabs" aria-label="House"><a href="#/house" aria-current={tab !== 'money' ? 'page' : undefined}>Repairs</a><a href="#/house/money" aria-current={tab === 'money' ? 'page' : undefined}>To pay{due.length ? <b>{due.length}</b> : null}</a></nav>
      {tab === 'money' ? <Money house={house} repo={repo} /> : (
        <ul className="jobs">
          <AnimatePresence initial={false}>
            {live.map((j) => <motion.li key={j.id} layout="position" exit={{ opacity: 0, x: 40 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}><Card j={j} house={house} repo={repo} open={pick === j.id} toggle={() => setPick(pick === j.id ? null : j.id)} /></motion.li>)}
          </AnimatePresence>
          {!live.length && <li className="none">When a tenant taps something that’s broken, it shows up here and in their room.</li>}
        </ul>
      )}
      {!repo.demo && <Links house={house} repo={repo} />}
    </>
  )
}

function Card({ j, house, repo, open, toggle }: { j: Job; house: House; repo: Repo; open: boolean; toggle: () => void }) {
  const flat = house.flats.find((f) => f.id === j.flat)!, st = stage(j)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [open])
  return (
    <div className={open ? 'card open' : 'card'} ref={ref}>
      <button className="row" aria-expanded={open} onClick={toggle}><Swatch flat={j.flat} /><span><strong>{wrong(flat.kind, j.thing)}</strong><small className={st}>{line(house, j)}</small></span></button>
      <AnimatePresence initial={false}>{open && (
        <motion.div className="more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
          <div className="in"><Story j={j} house={house} />{st === 'open' && <Send j={j} house={house} repo={repo} />}{st === 'booked' && <CallOff visit={last(j)!.id} repo={repo} />}
            {st === 'said' && <p className="hint">Only {first(flat.tenant)} can close this. {money(last(j)!.price)} is owed once they do.</p>}</div>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

/** A fixer who never comes can't hold up the repair. */
function CallOff({ visit, repo }: { visit: string; repo: Repo }) {
  const { act, busy, error } = useAct(), [sure, setSure] = useState(false)
  return <>{error && <p className="err" role="alert">{error}</p>}<button className="plain" disabled={busy} onClick={() => (sure ? act(() => repo.cancel(visit)) : setSure(true))}>{sure ? 'Yes, call it off' : 'Call off this visit'}</button></>
}

export function Story({ j, house }: { j: Job; house: House }) {
  const t = first(house.flats.find((f) => f.id === j.flat)!.tenant)
  return (
    <ol className="story">
      <li><b>{t}, {when(j.at)}</b>{j.note && <q>{j.note}</q>}</li>
      {j.visits.map((v) => { const f = first(house.fixers.find((f) => f.id === v.fixer)!.name); return (
        <li key={v.id}><b>{f}, {when(v.doneAt ?? v.at)}</b><span>{v.doneAt ? 'Says it’s fixed' : v.hereAt ? 'Working on it' : `On the way, ${money(v.price)}`}</span>
          {v.answer && <span className="ans"><b>{t}, {when(v.answeredAt!)}</b>{v.said ? <q>{v.said}</q> : <span>{v.answer === 'yes' ? 'Yes, it’s fixed' : 'No, it isn’t'}</span>}</span>}</li>
      ) })}
    </ol>
  )
}

const HOURS: [number, number][] = [[9, 0], [11, 30], [14, 15], [16, 30]]
function Send({ j, house, repo }: { j: Job; house: House; repo: Repo }) {
  const now = useNow(), { act, busy, error } = useAct()
  const can = house.fixers.filter((f) => f.does.includes(j.thing))
  const rest = house.fixers.filter((f) => !f.does.includes(j.thing))
  const [who, setWho] = useState(can[0]?.id ?? rest[0]?.id ?? '')
  const free = (d: number, [h, m]: [number, number]) => { const t = clock(now, d, h, m); return t > now && !isBusy(house, who, t) }
  const [d, setD] = useState(() => (HOURS.some((h) => free(0, h)) ? 0 : 1))
  const [t, setT] = useState<number | null>(null)
  const pick = t !== null && free(d, HOURS[t]!) ? t : HOURS.findIndex((h) => free(d, h))
  const f = house.fixers.find((f) => f.id === who)
  const [price, setPrice] = useState<string | null>(null)
  const pounds = price ?? String((f?.price ?? 0) / 100), pence = Math.round(+pounds * 100), ok = /^\d{1,5}(\.\d{1,2})?$/.test(pounds)
  const at = pick < 0 ? 0 : clock(now, d, ...HOURS[pick]!)
  return (
    <form className="send" onSubmit={(e) => { e.preventDefault(); if (ok && f && at) act(() => repo.send(j.id, who, at, pence)) }}>
      <fieldset><legend>Who</legend>{[...can, ...rest].map((f) => <label key={f.id}><input type="radio" name={`who${j.id}`} checked={who === f.id} onChange={() => { setWho(f.id); setPrice(null) }} /><span><b>{first(f.name)}</b> {f.trade.toLowerCase()}</span></label>)}</fieldset>
      <fieldset className="chips"><legend>Day</legend>{[0, 1, 2, 3].map((n) => <label key={n}><input type="radio" name={`d${j.id}`} checked={d === n} disabled={!HOURS.some((h) => free(n, h))} onChange={() => setD(n)} /><span>{n < 2 ? cap(day(now + n * 864e5, now)) : new Date(now + n * 864e5).toLocaleDateString('en-GB', { weekday: 'short' })}</span></label>)}</fieldset>
      <fieldset className="chips"><legend>Time</legend>{HOURS.map((h, i) => <label key={i}><input type="radio" name={`t${j.id}`} checked={pick === i} disabled={!free(d, h)} onChange={() => setT(i)} /><span>{hour(clock(now, d, ...h))}</span></label>)}</fieldset>
      <label className="price">Price agreed <span>£<input inputMode="decimal" value={pounds} onChange={(e) => setPrice(e.target.value)} aria-invalid={!ok} /></span></label>
      {!ok && <p className="err">Write a price in pounds, like 85 or 62.50</p>}
      {error && <p className="err" role="alert">{error}</p>}
      <button className="go" disabled={busy || !ok || !at}>{f && at ? `Send ${first(f.name)}, ${when(at)}` : 'No free time left'}</button>
    </form>
  )
}

function Money({ house, repo }: { house: House; repo: Repo }) {
  const { act, busy, error } = useAct()
  const due = owed(house), was = paid(house), wait = house.jobs.filter((j) => stage(j) === 'said')
  const Row = ({ j, v, end }: { j: Job; v: Job['visits'][number]; end: React.ReactNode }) => { const k = house.flats.find((f) => f.id === j.flat)!; return <motion.li layout="position" className="bill"><Swatch flat={j.flat} /><span><strong>{house.fixers.find((f) => f.id === v.fixer)!.name}</strong><small>{wrong(k.kind, j.thing)}</small></span><b className="sum">{money(v.price)}</b>{end}</motion.li> }
  return (
    <div className="money">
      {error && <p className="err" role="alert">{error}</p>}
      <h2>Fixed, so pay</h2>
      <ul>{due.map(({ j, v }) => <Row key={v.id} j={j} v={v} end={<button className="pay" disabled={busy} onClick={() => act(() => repo.pay(v.id))}>Mark paid</button>} />)}</ul>
      {!due.length && <p className="none">Nothing owed.</p>}
      {!!wait.length && <><h2>Not yet</h2><ul>{wait.map((j) => <Row key={j.id} j={j} v={last(j)!} end={<small className="wait">Waiting for {first(house.flats.find((f) => f.id === j.flat)!.tenant)} to say it’s fixed</small>} />)}</ul></>}
      {!!was.length && <><h2>Paid</h2><ul>{was.map(({ j, v }) => <Row key={v.id} j={j} v={v} end={<small className="wait">Paid {day(v.paidAt!)}</small>} />)}</ul></>}
    </div>
  )
}

function Links({ house, repo }: { house: House; repo: Repo }) {
  const { act, busy, error } = useAct(), [got, setGot] = useState<{ who: string; url: string } | null>(null)
  const make = (who: string, w: { flat?: string; fixer?: string }) => act(async () => { const code = await repo.link(w); setGot({ who, url: `${location.origin}${location.pathname}#/join/${code}` }) })
  return (
    <details className="links"><summary>Links for tenants and fixers</summary><p>Each link works once, on one phone. Making a new one switches the old one off.</p>
      {error && <p className="err" role="alert">{error}</p>}
      {got && <label className="made">Send this to {got.who}<input readOnly value={got.url} onFocus={(e) => e.target.select()} /></label>}
      <div>{house.flats.map((f) => <button key={f.id} disabled={busy} onClick={() => make(first(f.tenant), { flat: f.id })}>{f.id} {first(f.tenant)}</button>)}{house.fixers.map((f) => <button key={f.id} disabled={busy} onClick={() => make(first(f.name), { fixer: f.id })}>{first(f.name)}</button>)}<button disabled={busy} onClick={() => make('yourself, and keep it for a lost phone', {})}>A spare for you</button></div>
    </details>
  )
}
