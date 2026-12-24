import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { people } from '../lib/look'
import { Person } from './Person'

export const X0 = 40, WALL = 12, S = 140, H = 170, W = 300, Y0 = 60
export const roomAt = (flat: string) => ({ x: X0 + WALL + (flat[1] === 'A' ? 0 : W + S + WALL * 2), y: Y0 + (4 - +flat[0]!) * (H + WALL) })
export const stairX = X0 + WALL * 2 + W
const slab = (floor: number) => Y0 + (4 - floor) * (H + WALL) + 162
/** Odd flights go up to the right, even ones to the left. */
export const flight = (n: number) => ({ from: [stairX + (n % 2 ? 6 : S - 6), slab(n)] as const, to: [stairX + (n % 2 ? S - 6 : 6), slab(n + 1)] as const })
type P = readonly [number, number]
const steps = 9
const climb = (n: number): P[] => {
  const { from: [x, y], to: [u, v] } = flight(n)
  return Array.from({ length: steps * 2 + 1 }, (_, i) => [x + ((u - x) * Math.floor(i / 2)) / steps, y + ((v - y) * Math.ceil(i / 2)) / steps] as const)
}
const inRoom = (f: string): P => { const r = roomAt(f); return [r.x + (f[1] === 'A' ? 262 : 40), slab(+f[0]!)] }
const hall = (slot: number): P => [stairX + 62 + slot * 34, slab(1)]
/** Through doors, across landings and up every step, from the hall to a flat. */
const route = (f: string): P[] => {
  const out: P[] = []
  for (let n = 1; n < +f[0]!; n++) out.push(...climb(n))
  return [...out, inRoom(f)]
}
const pace = (p: P[]) => { let d = 0; const at = [0]; for (let i = 1; i < p.length; i++) at.push((d += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]))); return at }

export type Place = { out: true } | { slot: number } | { flat: string }
const name = (p: Place) => ('flat' in p ? p.flat : 'slot' in p ? `hall${p.slot}` : 'out')

/** A fixer, on the way up to a flat or back down from it. */
export function Walker({ who, place }: { who: string; place: Place }) {
  const still = useReducedMotion()
  const was = useRef<Place>(place)
  const [path, setPath] = useState<P[]>(() => ['flat' in place ? inRoom(place.flat) : hall('slot' in place ? place.slot : 0)])
  const t = useMotionValue(0), shown = useMotionValue('out' in place ? 0 : 1)
  const [box, setBox] = useState(true)
  const to = name(place)
  useEffect(() => {
    const from = was.current
    was.current = place
    if (name(from) === to) return
    const up = 'flat' in from ? [...route(from.flat)].reverse() : []
    const down = 'flat' in place ? route(place.flat) : []
    const start = 'flat' in from ? [] : [hall('slot' in from ? from.slot : 0)]
    const end = 'flat' in place ? [] : [hall('slot' in place ? place.slot : 0)]
    const next = [...start, ...up, ...down, ...end]
    setBox(!('flat' in from))
    setPath(next); t.set(0)
    const long = pace(next).at(-1)!
    if (still) { t.set(1); shown.set('out' in place ? 0 : 1); return }
    if ('out' in from) animate(shown, 1, { duration: 0.2 })
    const a = animate(t, 1, { duration: Math.max(0.3, long / 330), ease: [0.3, 0, 0.5, 1], onComplete: () => { if ('out' in place) animate(shown, 0, { duration: 0.25 }) } })
    return () => { a.stop(); if ('out' in from) shown.set(1) }
  }, [to]) // eslint-disable-line
  const at = pace(path), long = at.at(-1)!
  const spot = (v: number): P => {
    const d = v * long
    let i = at.findIndex((a) => a >= d)
    if (i <= 0) return path[i === 0 ? 0 : path.length - 1]!
    const k = (d - at[i - 1]!) / (at[i]! - at[i - 1]! || 1), a = path[i - 1]!, b = path[i]!
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }
  const x = useTransform(t, (v) => spot(v)[0]), y = useTransform(t, (v) => spot(v)[1] - Math.abs(Math.sin((v * long) / 11)) * (v > 0 && v < 1 ? 5 : 0))
  const lean = useTransform(t, (v) => (v > 0 && v < 1 ? Math.sin((v * long) / 11) * 4 : 0))
  return <motion.g style={{ x, y, opacity: shown, rotate: lean, originX: 0.5, originY: 1 }} data-walker={who}><g transform="scale(.96)"><Person look={people[who]!} holding={box ? 'box' : null} /></g></motion.g>
}
