export type Thing = 'water' | 'heating' | 'light' | 'window'
export type Kind = 'bath' | 'kitchen' | 'living' | 'bed'
export type Flat = { id: string; tenant: string; kind: Kind }
export type Fixer = { id: string; name: string; trade: string; does: Thing[]; price: number }
export type Visit = {
  id: string; fixer: string; at: number; price: number // pence
  hereAt?: number; doneAt?: number; answer?: 'yes' | 'no'; answeredAt?: number; said?: string; paidAt?: number
}
export type Job = { id: string; flat: string; thing: Thing; note: string; at: number; closedAt?: number; visits: Visit[] }
export type House = { name: string; landlord: string; flats: Flat[]; fixers: Fixer[]; jobs: Job[] }
/** Where a repair has got to. Only a tenant's yes makes it `done`. */
export type Stage = 'open' | 'booked' | 'here' | 'said' | 'done'
export type Me = { role: 'landlord' } | { role: 'tenant'; flat: string } | { role: 'fixer'; fixer: string }
export type Slip = 'already' | 'taken' | 'busy' | 'past' | 'gone' | 'not-yours' | 'not-fixed' | 'away' | 'landlord' | 'offline' | 'unknown'
export class Refused extends Error { constructor(public why: Slip) { super(why) } }

/** Both the demo and Supabase answer to this. */
export interface Repo {
  demo: boolean
  load(): Promise<{ me: Me | null; house: House }>
  watch(changed: () => void): () => void
  report(flat: string, thing: Thing, note: string): Promise<void>
  send(job: string, fixer: string, at: number, price: number): Promise<void>
  /** Calls off a visit nobody has come to yet. */
  cancel(visit: string): Promise<void>
  here(visit: string): Promise<void>
  finish(visit: string): Promise<void>
  answer(visit: string, yes: boolean, said: string): Promise<void>
  pay(visit: string): Promise<void>
  join(code: string): Promise<void>
  /** For a flat, a fixer, or with neither, a spare for the landlord. */
  link(who: { flat?: string; fixer?: string }): Promise<string>
  reset(): Promise<void>
}
