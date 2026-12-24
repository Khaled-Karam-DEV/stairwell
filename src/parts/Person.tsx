import { AnimatePresence, motion } from 'motion/react'
import { cream, ink, sun, tomato, type Look } from '../lib/look'

export type Holding = 'umbrella' | 'scarf' | 'candle' | 'box' | null
/** Stands on 0,0. About 78 tall. */
export function Person({ look: l, holding = null, cold = false }: { look: Look; holding?: Holding; cold?: boolean }) {
  const arm = holding === 'umbrella' ? 'M9 -50 L17 -40 L10 -46' : holding === 'candle' ? 'M9 -49 L15 -38 L23 -43' : 'M10 -50 L14 -29'
  return (
    <g className={cold ? 'shiver' : undefined}>
      {l.cut === 'long' && <path d="M-13 -66a13 13 0 0 1 26 0l2 24h-30z" fill={l.hair} />}
      <path d="M-5.5 0v-26M5.5 0v-26" stroke={l.legs} strokeWidth="9" />
      <path d="M-10 0h9M1 0h9" stroke={ink} strokeWidth="4" strokeLinecap="round" transform="translate(1 -2)" />
      <path d="M-12 -46q0 -10 9 -10h6q9 0 9 10v23h-24z" fill={l.top} />
      <circle cy="-66" r="10.5" fill={l.skin} />
      {l.cut === 'bun' && <><circle cx="-3" cy="-80" r="6" fill={l.hair} /><path d="M-11.5 -65a11.5 11.5 0 0 1 23 -2q-12 2 -16 -4 -2 5 -7 6z" fill={l.hair} /></>}
      {l.cut === 'short' && <path d="M-11.5 -64a11.5 12 0 0 1 23 -3q-9 0 -12 -4 -3 6 -11 7z" fill={l.hair} />}
      {l.cut === 'long' && <path d="M-11.5 -65a11.5 11.5 0 0 1 23 0q-12 1 -14 -6 -2 5 -9 6z" fill={l.hair} />}
      {l.cut === 'bald' && <path d="M-10.5 -65q0 12 10.5 12t10.5 -12q-4 5 -10.5 5t-10.5 -5z" fill={l.hair} />}
      {l.cut === 'cap' && <path d="M-11 -68a11 10.5 0 0 1 22 0h7v3.500h-29z" fill={l.hair} />}
      <circle cx="5" cy="-65.5" r="1.3" fill={ink} />
      <AnimatePresence>
        {holding === 'scarf' && <motion.g key="s" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }}><path d="M-9 -55h18" stroke={tomato} strokeWidth="7" strokeLinecap="round" /><path d="M-5 -54v17" stroke={tomato} strokeWidth="6" /><path d="M-8 -42h6" stroke={cream} strokeWidth="2" /></motion.g>}
        {holding === 'umbrella' && (
          <motion.g key="u" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 26, transition: { delay: 1.75, duration: 0.3 } }}>
            <path d="M10 -40V-104" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
            <motion.path d="M-29 -88a39 27 0 0 1 78 0q-6.5 -6 -13 0 -6.5 -6 -13 0 -6.5 -6 -13 0 -6.5 -6 -13 0 -6.5 -6 -13 0 -6.5 -6 -13 0z" fill={tomato}
              style={{ originX: '50%', originY: 0 }} initial={{ scaleX: 0.1 }} animate={{ scaleX: 1, transition: { type: 'spring', stiffness: 320, damping: 15, delay: 0.18 } }} exit={{ scaleX: 0.1, transition: { delay: 1.3, duration: 0.45, ease: [0.5, 0, 0.2, 1] } }} />
          </motion.g>
        )}
        {holding === 'candle' && <motion.g key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><path d="M23 -43v-11" stroke={cream} strokeWidth="5" /><path className="flame" d="M23 -65q5 6 0 10 -5 -4 0 -10z" fill={sun} /></motion.g>}
        {holding === 'box' && <motion.g key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Box x={16} y={-14} /></motion.g>}
      </AnimatePresence>
      <path d={arm} fill="none" stroke={l.top} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'brightness(.9)' }} />
    </g>
  )
}
/** A fixer's toolbox. It stays in the room until the tenant says yes. */
export const Box = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path d="M-6 -12v-5h12v5" fill="none" stroke={ink} strokeWidth="2.6" /><rect x="-13" y="-13" width="26" height="13" rx="2" fill={sun} stroke={ink} strokeWidth="2.4" /><path d="M-13 -7h26" stroke={ink} strokeWidth="2" /></g>
