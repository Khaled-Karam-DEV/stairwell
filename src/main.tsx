import '@fontsource-variable/familjen-grotesk'
import './styles.css'
import { MotionConfig } from 'motion/react'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { stage } from './data/rules'
import type { Me } from './data/types'
import { go, useAct, useHome, useRoute, useWide, type Home } from './lib/hooks'
import { first } from './lib/words'
import { Fixer } from './pages/Fixer'
import { Landlord } from './pages/Landlord'
import { Tenant } from './pages/Tenant'
import { Building } from './parts/Building'

function App() {
  const { home, error, load } = useHome()
  if (!home) return <main className="blank">{error ? <><h1>The house didn’t load</h1><p>{error}</p><button className="go" onClick={load}>Try again</button></> : <p role="status">Opening the house…</p>}</main>
  return <House {...home} error={error} />
}

function House({ house, repo, me, error }: Home & { error: string | null }) {
  const [role = '', arg = ''] = useRoute()
  const wide = useWide()
  const [pick, setPick] = useState<string | null>(null)
  if (role === 'join') return <Join code={arg} join={repo.join} />
  if (!repo.demo && !me) return <main className="blank"><h1>Stairwell</h1><p>Open the link your landlord sent you. It works once, on this phone.</p></main>
  // In the demo you can be anyone. For real, your link decides.
  const as: Me = me ?? (role === 'flat' ? { role: 'tenant', flat: arg || '3B' } : role === 'fix' ? { role: 'fixer', fixer: arg || 'rosa' } : { role: 'landlord' })
  const stageOn = as.role === 'landlord' || (repo.demo && wide)
  const here = pick ? house.jobs.find((j) => j.id === pick && !j.closedAt) : null
  const onFlat = (f: string) => {
    if (as.role === 'tenant') return go(`flat/${f}`)
    if (as.role === 'fixer') return
    const j = house.jobs.filter((j) => j.flat === f && !j.closedAt)
    if (j.length) { if (arg === 'money') go('house'); setPick(j.some((x) => x.id === pick) && j.length === 1 ? null : j[(j.findIndex((x) => x.id === pick) + 1) % j.length]!.id) } else setPick(null)
  }
  return (
    <div className={`app ${as.role}${stageOn ? ' staged' : ''}`}>
      {stageOn && <div className="stage"><Building house={house} picked={as.role === 'tenant' ? as.flat : here?.flat ?? null} onFlat={onFlat} /></div>}
      <main className="panel">
        {repo.demo && <Roles as={as} house={house} />}
        {error && <p className="err" role="alert">{error}</p>}
        {as.role === 'landlord' ? <Landlord house={house} repo={repo} tab={arg} pick={here?.id ?? null} setPick={setPick} /> : as.role === 'tenant' ? <Tenant house={house} repo={repo} flat={as.flat} /> : <Fixer house={house} repo={repo} who={as.fixer} />}
        {repo.demo && <footer><p>This is a demo. It stays in your browser.</p><button onClick={() => { repo.reset(); setPick(null) }}>Start again</button></footer>}
      </main>
    </div>
  )
}

/** The demo lets you be all three people. */
function Roles({ as, house }: { as: Me; house: Home['house'] }) {
  const [flat, setFlat] = useState('3B'), [fixer, setFixer] = useState('rosa')
  useEffect(() => { if (as.role === 'tenant') setFlat(as.flat); if (as.role === 'fixer') setFixer(as.fixer) }, [as.role, as.role === 'tenant' ? as.flat : '', as.role === 'fixer' ? as.fixer : '']) // eslint-disable-line
  const t = house.flats.find((f) => f.id === flat), f = house.fixers.find((f) => f.id === fixer)
  const asks = house.jobs.some((j) => j.flat === flat && stage(j) === 'said')
  return (
    <nav className="roles" aria-label="Whose screen to see">
      <a href="#/house" aria-current={as.role === 'landlord' ? 'true' : undefined}><b>{first(house.landlord)}</b> landlord</a>
      <a href={`#/flat/${flat}`} aria-current={as.role === 'tenant' ? 'true' : undefined}><b>{t ? first(t.tenant) : flat}</b> flat {flat}{asks && <i aria-label="has a question to answer" />}</a>
      <a href={`#/fix/${fixer}`} aria-current={as.role === 'fixer' ? 'true' : undefined}><b>{f ? first(f.name) : fixer}</b> fixer</a>
    </nav>
  )
}

function Join({ code, join }: { code: string; join: (c: string) => Promise<void> }) {
  const { act, busy, error } = useAct()
  return <main className="blank"><h1>Welcome to the house</h1><p>This phone will remember you.</p>{error && <p className="err" role="alert">{error}</p>}<button className="go" disabled={busy} onClick={async () => { if (await act(() => join(code))) { go(''); location.reload() } }}>Come in</button></main>
}

createRoot(document.getElementById('root')!).render(<StrictMode><MotionConfig reducedMotion="user"><App /></MotionConfig></StrictMode>)
