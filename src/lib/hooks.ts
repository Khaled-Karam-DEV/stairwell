import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { repo } from '../data/repo'
import type { House, Me, Repo } from '../data/types'
import { slip } from './words'

export type Home = { repo: Repo; house: House; me: Me | null }
export function useHome() {
  const [home, setHome] = useState<Home | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    try { const r = await repo; const got = await r.load(); setHome({ repo: r, ...got }); setError(null) } catch (e) { setError(slip(e)) }
  }, [])
  useEffect(() => {
    let off = () => {}, gone = false
    load(); repo.then((r) => { if (!gone) off = r.watch(load) })
    addEventListener('online', load)
    return () => { gone = true; off(); removeEventListener('online', load) }
  }, [load])
  return { home, error, load }
}
/** Runs one thing at a time, so a double tap sends once. */
export function useAct() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const on = useRef(false)
  const act = async (f: () => Promise<unknown>) => {
    if (on.current) return false
    on.current = true; setBusy(true); setError(null)
    try { await f(); return true } catch (e) { setError(slip(e)); return false } finally { on.current = false; setBusy(false) }
  }
  return { busy, error, act, clear: () => setError(null) }
}
const listen = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export const useRoute = () => useSyncExternalStore(listen, () => location.hash.replace(/^#\/?/, '')).split('/').map((s) => { try { return decodeURIComponent(s) } catch { return s } })
export const go = (to: string) => { location.hash = '/' + to }
export const useWide = () => useSyncExternalStore((f) => { const m = matchMedia('(min-width: 1000px)'); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia('(min-width: 1000px)').matches)
/** Ticks once a minute, for times that pass while you look. */
export function useNow() { const [n, set] = useState(Date.now); useEffect(() => { const t = setInterval(() => set(Date.now()), 30000); return () => clearInterval(t) }, []); return n }
