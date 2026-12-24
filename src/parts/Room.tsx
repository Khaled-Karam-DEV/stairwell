import { AnimatePresence, motion } from 'motion/react'
import { memo } from 'react'
import type { Kind, Thing } from '../data/types'
import { cream, ink, paper, people, sun, water } from '../lib/look'
import { Box, Person, type Holding } from './Person'

export const W = 300, H = 170, F = 162
export type Fault = 'live' | 'trace' | null
export type Faults = Partial<Record<Thing, Fault>>
const soft = { type: 'spring', stiffness: 90, damping: 18 } as const

export const Pattern = ({ flat, id }: { flat: string; id: string }) => {
  const { a, b, pat } = paper[flat]!
  return (
    <pattern id={id} width="30" height="30" patternUnits="userSpaceOnUse">
      <rect width="30" height="30" fill={a} />
      {[<path d="M0 15h30M15 0v30" stroke={b} strokeWidth="6" />, <path d="M8 0v30M23 0v30" stroke={b} strokeWidth="5" />, <circle cx="15" cy="15" r="6" fill={b} />, <path d="M0 0h15v15h-15zM15 15h15v15h-15z" fill={b} />,
        <path d="M0 22l15-15 15 15" fill="none" stroke={b} strokeWidth="5" />, <path d="M15 4l11 11-11 11-11-11z" fill={b} />, <path d="M0 10q7.5-8 15 0t15 0M0 25q7.5-8 15 0t15 0" fill="none" stroke={b} strokeWidth="4" />, <path d="M15 5v20M5 15h20" stroke={b} strokeWidth="5" strokeLinecap="round" />][pat]}
    </pattern>
  )
}

const Bits = ({ kind }: { kind: Kind }) => {
  const r = (x: number, up: number, w: number, h: number, fill: string, rx = 3) => <rect x={x} y={F - up - h} width={w} height={h} rx={rx} fill={fill} />
  if (kind === 'bath') return <>{r(140, 0, 8, 10, ink)}{r(228, 0, 8, 10, ink)}{r(128, 8, 120, 38, cream, 14)}{r(122, 42, 132, 8, '#f1cd72', 4)}<path d={`M140 ${F - 50}v-24q0-9 9-9h10v8`} fill="none" stroke={ink} strokeWidth="5" />{r(268, 0, 11, 44, '#f1cd72')}{r(255, 42, 38, 13, cream, 6)}<circle cx="274" cy={F - 90} r="17" fill={cream} /></>
  if (kind === 'kitchen') return <>{r(114, 0, 44, 96, cream, 5)}{r(150, 50, 4, 20, ink)}{r(162, 0, 128, 44, '#e88a3c')}{r(159, 44, 134, 7, ink)}<path d={`M188 ${F - 51}v-20q0-7 7-7h5v7`} fill="none" stroke={ink} strokeWidth="4" />{r(238, 51, 32, 18, ink, 4)}{r(231, 62, 46, 4, ink)}{r(224, 5, 3, 32, ink)}{r(168, 92, 52, 6, ink)}{r(174, 98, 10, 15, '#d95f47', 2)}{r(188, 98, 10, 11, '#2f7f6d', 2)}{r(202, 98, 10, 18, '#5f4f9f', 2)}</>
  if (kind === 'living') return <>{r(140, 8, 96, 28, '#fdeec9', 8)}{r(144, 32, 88, 30, sun, 8)}{r(132, 6, 18, 44, '#fdeec9', 8)}{r(226, 6, 18, 44, '#fdeec9', 8)}{r(164, 84, 46, 32, cream, 2)}<path d={`M170 ${F - 90}l12-16 9 9 5-5 9 12z`} fill="#d95f47" />{r(260, 0, 24, 22, '#d95f47', 3)}<path d={`M272 ${F - 20}q-4-30-18-34 16 0 18 18 0-28 10-38-2 18-6 30 6-10 14-10-14 8-16 34z`} fill="#a3c581" /></>
  return <>{r(122, 0, 8, 62, ink)}{r(128, 8, 112, 18, sun, 4)}{r(128, 24, 112, 16, cream, 8)}{r(170, 22, 70, 20, '#2f7f6d', 6)}{r(134, 38, 32, 12, '#fdeec9', 6)}{r(248, 0, 38, 42, '#fdeec9')}{r(256, 42, 14, 22, '#d95f47', 2)}{r(272, 42, 9, 13, cream, 2)}</>
}

/** Falls from the ceiling, over and over, until someone turns the water off. */
const Drops = ({ on, rows }: { on: boolean; rows: [number, number, number, number][] }) => (
  <AnimatePresence>{on && <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
    {rows.map(([x, y, fall, late], i) => <g key={i} transform={`translate(${x} ${y})`}><path className="drop" style={{ '--fall': `${fall}px`, animationDelay: `${late}s` } as React.CSSProperties} d="M0 -9c5 7 6.5 9 6.5 12a6.5 6.5 0 0 1 -13 0c0 -3 1.5 -5 6.5 -12z" fill={water} /></g>)}
  </motion.g>}</AnimatePresence>
)

export type RoomProps = { flat: string; kind: Kind; faults: Faults; above?: Fault; tag?: boolean; tall?: number; uid?: string; onThing?: (t: Thing) => void; picked?: Thing | null }
export const Room = memo(function Room({ flat, kind, faults, above = null, tag = true, tall = 0, uid = '', onThing, picked }: RoomProps) {
  const { water: leak, heating: cold, light: dark, window: open } = faults
  const holding: Holding = above ? 'umbrella' : dark ? 'candle' : cold ? 'scarf' : null
  const been = Object.values(faults).includes('trace')
  const id = `p${uid}${flat}`
  const hit = (t: Thing, x: number, y: number, w: number, h: number) => onThing && <rect className={picked === t ? 'hit on' : 'hit'} x={x} y={y} width={w} height={h} rx="8" onClick={() => onThing(t)} />
  return (
    <g>
      <defs><Pattern flat={flat} id={id} /><clipPath id={`c${id}`}><rect x="0" y={-tall} width={W} height={H + tall} /></clipPath>
        <mask id={`m${id}`}><rect x="0" y={-tall} width={W} height={H + tall} fill="#fff" /><circle className="flame" cx="121" cy="104" r="62" fill="#999" /><circle className="flame" cx="121" cy="104" r="38" fill="#444" /></mask></defs>
      <g clipPath={`url(#c${id})`}>
        <rect x="0" y={-tall} width={W} height={H + tall} fill={`url(#${id})`} />
        <rect x="0" y={F} width={W} height={H - F} fill={cream} />
        {/* window */}
        <g transform="translate(22 32)">
          <rect x="-4" y="-4" width="64" height="70" rx="3" fill={cream} /><rect width="56" height="62" fill="#cfe6df" /><path d="M0 44q14-14 28-6t28-8v32h-56z" fill="#a3c581" />
          <motion.g initial={false} animate={{ y: open === 'live' ? -27 : 0 }} transition={soft}><rect y="30" width="56" height="32" fill="#e6f1ea" stroke={cream} strokeWidth="5" /></motion.g>
          <path d="M0 0h56v31h-56z" fill="none" stroke={cream} strokeWidth="5" />
          <motion.path className={open === 'live' ? 'blow' : undefined} initial={false} animate={{ d: open === 'live' ? 'M-9 -7h22q12 26 46 38 -10 12 -30 10 -30 -6 -38 6z' : 'M-9 -7h22q-2 30 -6 40 0 14 2 38 -9 3 -18 0z' }} transition={soft} fill={paper[flat]!.on === cream ? cream : '#5f4f9f'} />
          <path d="M-12 -7h82" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        </g>
        {/* radiator */}
        <motion.g initial={false} animate={{ color: cold === 'live' ? '#7fa9e8' : cream }}><path d={`M22 ${F - 8}v-28M31 ${F - 8}v-28M40 ${F - 8}v-28M49 ${F - 8}v-28M58 ${F - 8}v-28M67 ${F - 8}v-28`} stroke="currentColor" strokeWidth="7" strokeLinecap="round" /><path d={`M19 ${F - 15}h52M19 ${F - 29}h52`} stroke="currentColor" strokeWidth="3" /></motion.g>
        <AnimatePresence>{cold === 'live' && <motion.path key="ice" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} style={{ originY: 0 }} d={`M18 ${F - 22}h54l-4 13-4-8-5 17-5-16-5 10-5-12-6 18-5-15-5 9-5-11z`} fill="#e3eefc" />}</AnimatePresence>
        <Bits kind={kind} />
        {/* the lamp */}
        <path d={`M150 ${-tall}v${20 + tall}`} stroke={ink} strokeWidth="3" /><path d="M150 14l20 18h-40z" fill={ink} /><motion.circle cx="150" cy="35" r="6" initial={false} animate={{ fill: dark === 'live' ? '#7d8a86' : '#fff3c4' }} />
        {/* water from the flat above */}
        <motion.path d="M70 -1h170q-10 9-34 8-12 9-28 1-16 8-32-1-16 9-34 0-26 4-42-8z" fill={water} style={{ originY: 0 }} initial={false} animate={{ scaleY: above ? 1 : 0, y: -tall }} transition={above ? { type: 'spring', stiffness: 60, damping: 16 } : { duration: 0.8, delay: 0.55, ease: [0.6, 0, 0.3, 1] }} />
      </g>
      <g transform={`translate(98 ${F})`}><Person look={people[flat]!} holding={holding} cold={cold === 'live'} /></g>
      <motion.g initial={false} animate={{ opacity: above ? 1 : 0, y: above ? 0 : 6 }} transition={{ duration: 0.35, delay: above ? 0.2 : 1.9 }}>
        <path d={`M196 ${F - 30}h36l-5 30h-26z`} fill={cream} stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <motion.path d={`M199.5 ${F - 18}h29l-3 16h-23z`} fill={water} style={{ originY: 1 }} initial={false} animate={{ scaleY: above ? 1 : 0 }} transition={{ duration: above ? 6 : 0.5, delay: above ? 0 : 1.4 }} />
      </motion.g>
      <Drops on={above === 'live'} rows={[[108, 12 - tall, F - 128 + tall, 0], [214, 12 - tall, F - 42 + tall, 0.35], [160, 10 - tall, F - 16 + tall, 0.8]]} />
      {/* water on this floor */}
      {kind === 'bath' || kind === 'kitchen' ? <><motion.path d={`M96 ${H}q4-13 34-11 26-7 60-2 40-6 70 3 20 1 24 10z`} fill={water} style={{ originY: 1 }} initial={false} animate={{ scaleX: leak ? 1 : 0, scaleY: leak ? 1 : 0.3 }} transition={leak ? soft : { duration: 1.3, ease: [0.6, 0, 0.3, 1] }} />
        <Drops on={leak === 'live'} rows={kind === 'bath' ? [[134, F - 36, 28, 0.1], [246, F - 36, 28, 0.55]] : [[204, F - 38, 30, 0.1], [180, F - 38, 30, 0.6]]} /></> : null}
      <AnimatePresence>{been && <motion.g key="box" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }}><Box x={266} y={F} /></motion.g>}</AnimatePresence>
      <motion.rect x="0" y={-tall} width={W} height={H + tall} fill="#0b1f2a" mask={`url(#m${id})`} initial={false} animate={{ opacity: dark === 'live' ? 0.78 : 0 }} transition={{ duration: 0.18 }} pointerEvents="none" />
      {tag && <g><path d="M252 0h48v32h-44q-4 0-4-4z" fill={ink} /><text x="276" y="22.5" textAnchor="middle" fontSize="19" fontWeight="700" fill={cream}>{flat}</text></g>}
      {hit('window', 12, 22, 76, 82)}{hit('heating', 12, F - 46, 66, 46)}{hit('light', 124, -4, 52, 48)}{(kind === 'bath' || kind === 'kitchen') && hit('water', kind === 'bath' ? 122 : 160, F - 88, kind === 'bath' ? 132 : 60, 88)}
    </g>
  )
})
