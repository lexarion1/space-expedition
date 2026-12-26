/** The dice of a run, and everything they decide before turn 1. The same seed always gives the same worlds. */
import { N, type Need, type Ship } from './numbers.ts'

/** One offer on every world from the second one on. Each comes once in a run at most. */
export const OFFERS = ['wreck', 'sleepers', 'mine', 'valley', 'village', 'settlers', 'freighter', 'garden'] as const
export type Offer = typeof OFFERS[number]

export const TRAITS = ['air', 'water', 'soil', 'temperature', 'gravity'] as const
export const NEEDS: Need[] = ['food', 'medicine', 'room']
export const SHIPS: Ship[] = ['known', 'long', 'full']

/** flaws: one for each trait. look: the order in which the telescope sees the traits. */
export interface World { name: string; flaws: boolean[]; look: number[] }
export interface Setup {
  ship: Ship
  need: Need
  stops: number[] // the turns of Earth, of every world, and of the edge
  worlds: World[][] // for each world of the way the one on the left and the one on the right. The first entry is empty: it stands for Earth
  offers: Offer[] // the pile they are dealt from, the top one first
}

export type Dice = () => number

/** A small generator that gives the same numbers on every computer. The name keeps the streams apart. */
export function dice(seed: number | string, name: string): Dice {
  let h = 2166136261
  for (const c of `${seed}/${name}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const between = (d: Dice, low: number, high: number) => low + Math.floor(d() * (high - low + 1))
export function shuffled<T>(d: Dice, list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(d() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const NAMES = ('Aldra Ambry Birkin Bracken Calloway Cobble Dunmere Drift Ember Eskar Fallow Fenwick Garnet Gorse Heron Hollin '
  + 'Inkwell Jessamy Juniper Kestrel Larch Lowen Madder Merrin Nettle Nimbus Orrin Osier Pike Quill Rushen Sedge Tarn Ulver '
  + 'Verity Wick Yarrow Zephrin').split(' ')

export function makeSetup(seed: number, start: 'first' | 'full'): Setup {
  const way = dice(seed, 'way'), ground = dice(seed, 'worlds'), look = dice(seed, 'look'), begin = dice(seed, 'start')
  const names = shuffled(dice(seed, 'names'), NAMES), stops = [1]
  while (stops.length < N.worlds + 2) stops.push(stops.at(-1)! + between(way, N.jumpMin, N.jumpMax))
  const world = (name: string): World => ({ name, flaws: TRAITS.map(() => ground() < N.flawChance), look: shuffled(look, [0, 1, 2, 3, 4]) })
  return {
    ship: start === 'first' ? 'known' : shuffled(begin, SHIPS)[0],
    need: start === 'first' ? 'food' : shuffled(begin, NEEDS)[0],
    stops,
    worlds: [[], ...Array.from({ length: N.worlds }, (_, i) => [world(names[2 * i]), world(names[2 * i + 1])])],
    offers: shuffled(dice(seed, 'offers'), OFFERS),
  }
}
