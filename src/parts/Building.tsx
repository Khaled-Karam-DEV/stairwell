import type { House } from '../data/types'
import { below, last, stage, state } from '../data/rules'
import { cream, ink, tomato } from '../lib/look'
import { day } from '../lib/words'
import { Room } from './Room'
import { H, S, W, WALL, Walker, X0, Y0, flight, roomAt, stairX, type Place } from './Walker'

export const VB = { w: 868, h: 846 }
/** The front is off the house, so you can see what is wrong and who is on the stairs. */
export function Building({ house, picked, onFlat }: { house: House; picked?: string | null; onFlat: (f: string) => void }) {
  const live = house.jobs.filter((j) => !j.closedAt)
  const places = new Map<string, Place>()
  let slot = 0
  for (const f of house.fixers) {
    const mine = live.filter((j) => last(j)?.fixer === f.id)
    const inside = mine.find((j) => stage(j) === 'here')
    const today = mine.find((j) => stage(j) === 'booked' && day(last(j)!.at) === 'today')
    places.set(f.id, inside ? { flat: inside.flat } : today ? { slot: slot++ } : { out: true })
  }
  const full = W * 2 + S + WALL * 4, top = Y0 - WALL, tall = 4 * (H + WALL) + WALL
  return (
    <svg className="building" viewBox={`0 0 ${VB.w} ${VB.h}`} role="group" aria-label={`${house.name}, with the front off`}>
      <path d={`M0 ${top + tall}h${VB.w}`} stroke={ink} strokeWidth="6" />
      <rect x={X0} y={top} width={full} height={tall} fill={ink} />
      <rect x={X0 - 18} y={top - 14} width={full + 36} height="20" rx="4" fill={ink} /><path d={`M${X0 + 90} ${top - 10}v-32h44v32M${X0 + full - 150} ${top - 10}v-24h36v24`} fill={ink} />
      <rect x={stairX} y={Y0} width={S} height={4 * (H + WALL) - WALL} fill={cream} />
      {[1, 2, 3, 4].map((n) => { const y = Y0 + (4 - n) * (H + WALL) + 162; return <g key={n}><path d={`M${stairX} ${y + 5}h${S}`} stroke={ink} strokeWidth="10" /><path d={`M${stairX - WALL} ${y - 84}h${WALL}v84h-${WALL}zM${stairX + S} ${y - 84}h${WALL}v84h-${WALL}z`} fill={tomato} /></g> })}
      {[1, 2, 3].map((n) => { const { from: [x, y], to: [u, v] } = flight(n); let d = `M${x} ${y}`; for (let i = 0; i < 9; i++) d += `v${(v - y) / 9}h${(u - x) / 9}`; return <path key={n} d={d} fill="none" stroke={tomato} strokeWidth="9" /> })}
      <path d={`M${stairX + 48} ${Y0 + 3 * (H + WALL) + 162}v-86h44v86z`} fill="#f3bd48" /><circle cx={stairX + 84} cy={Y0 + 3 * (H + WALL) + 122} r="3.5" fill={ink} />
      {house.flats.map((f) => {
        const { x, y } = roomAt(f.id)
        const over = house.flats.find((o) => below(o.id) === f.id)
        const s = (t: 'water' | 'heating' | 'light' | 'window') => state(house, f.id, t)
        const n = live.filter((j) => j.flat === f.id).length
        return (
          <g key={f.id} transform={`translate(${x} ${y})`} className={picked === f.id ? 'flat on' : 'flat'} role="button" tabIndex={0} data-flat={f.id}
            aria-label={`Flat ${f.id}, ${f.tenant}, ${n ? `${n} to fix` : 'nothing to fix'}`} aria-pressed={picked === f.id}
            onClick={() => onFlat(f.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFlat(f.id) } }}>
            <Room flat={f.id} kind={f.kind} faults={{ water: s('water'), heating: s('heating'), light: s('light'), window: s('window') }} above={over ? state(house, over.id, 'water') : null} />
            <rect className="ring" x="3" y="3" width={W - 6} height={H - 6} rx="2" fill="none" />
          </g>
        )
      })}
      <g pointerEvents="none">{house.fixers.map((f) => <Walker key={f.id} who={f.id} place={places.get(f.id)!} />)}</g>
    </svg>
  )
}
