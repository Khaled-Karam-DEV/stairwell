import type { Kind, Thing } from '../data/types'
export const ink = '#12312d', cream = '#fffaf0', tomato = '#d9503a', water = '#2561d9', sun = '#f3bd48'

/** Each tenant has their own wallpaper, and it stands for them everywhere. */
export const paper: Record<string, { a: string; b: string; on: string; pat: number }> = {
  '4A': { a: '#d95f47', b: '#c94f39', on: cream, pat: 0 }, '4B': { a: '#2f7f6d', b: '#276f60', on: cream, pat: 1 },
  '3A': { a: '#f3d9c6', b: '#e8bfa3', on: ink, pat: 2 }, '3B': { a: '#f0a3b6', b: '#e78ea5', on: ink, pat: 3 },
  '2A': { a: '#5f4f9f', b: '#524391', on: cream, pat: 4 }, '2B': { a: '#fdeec9', b: '#f1cd72', on: ink, pat: 5 },
  '1A': { a: '#a3c581', b: '#8fb56c', on: ink, pat: 6 }, '1B': { a: '#e88a3c', b: '#d97a2d', on: ink, pat: 7 },
}
export type Look = { skin: string; hair: string; top: string; legs: string; cut: 'bun' | 'short' | 'long' | 'bald' | 'cap' }
export const people: Record<string, Look> = {
  '4A': { skin: '#f0c3a0', hair: '#7a3f1d', top: '#fdeec9', legs: ink, cut: 'short' },
  '4B': { skin: '#8a5636', hair: '#201512', top: '#f0a3b6', legs: sun, cut: 'bun' },
  '3A': { skin: '#c98f67', hair: '#231a18', top: '#2f7f6d', legs: '#5f4f9f', cut: 'long' },
  '3B': { skin: '#f2c9ad', hair: '#a8401f', top: '#fffaf0', legs: '#2f7f6d', cut: 'bun' },
  '2A': { skin: '#f3d0b8', hair: '#e9e4da', top: '#a3c581', legs: '#d95f47', cut: 'bun' },
  '2B': { skin: '#a86f49', hair: '#1c1614', top: '#5f4f9f', legs: ink, cut: 'short' },
  '1A': { skin: '#7a4a30', hair: '#e9e4da', top: '#e88a3c', legs: ink, cut: 'bald' },
  '1B': { skin: '#efc59f', hair: '#1f1a1a', top: '#2561d9', legs: '#fdeec9', cut: 'long' },
  rosa: { skin: '#c98f67', hair: tomato, top: tomato, legs: '#24408c', cut: 'cap' },
  bram: { skin: '#f2c9ad', hair: '#2561d9', top: '#2561d9', legs: '#4a4038', cut: 'cap' },
  idris: { skin: '#6f432b', hair: '#5f4f9f', top: '#5f4f9f', legs: '#4a4038', cut: 'cap' },
}
export const things: Record<Kind, Thing[]> = { bath: ['water', 'heating', 'light', 'window'], kitchen: ['water', 'heating', 'light', 'window'], living: ['heating', 'light', 'window'], bed: ['heating', 'light', 'window'] }
export const thingName = (k: Kind, t: Thing) => ({ water: k === 'bath' ? 'Bath' : 'Sink', heating: 'Radiator', light: 'Light', window: 'Window' })[t]
export const wrong = (k: Kind, t: Thing) => ({ water: k === 'bath' ? 'Bath is leaking' : 'Sink is leaking', heating: 'Radiator is cold', light: 'Light won’t work', window: 'Window won’t shut' })[t]
/** What the tenant is asked once the fixer has gone. */
export const check = (t: Thing) => ({ water: 'Is it dry?', heating: 'Is it warm?', light: 'Is it on?', window: 'Does it shut?' })[t]
export const yes = (t: Thing) => ({ water: 'Yes, it’s dry', heating: 'Yes, it’s warm', light: 'Yes, it’s on', window: 'Yes, it shuts' })[t]
export const no = (t: Thing) => ({ water: 'No, still wet', heating: 'No, still cold', light: 'No, still dark', window: 'No, still open' })[t]
export const floorName = (f: string) => ['', 'First', 'Second', 'Third', 'Top'][+f[0]!] + ' floor, ' + (f[1] === 'A' ? 'left' : 'right')
