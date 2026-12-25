/** The dice of a run, and everything they decide before turn 1. The same seed always gives the same worlds. */
import { N, type Kind, type Ship } from './numbers.ts'

/** One offer with a price, on every world from the second stop on. Each comes once in a run at most. */
export const OFFERS = ['freighter', 'sleepers', 'bet', 'mine', 'valley', 'village', 'settlers'] as const
export type Offer = typeof OFFERS[number]

export const TRAITS = ['air', 'water', 'soil', 'temperature', 'gravity'] as const

/** flaws: one for each trait. look: the order in which the telescope sees the traits. */
export interface World { name: string; flaws: boolean[]; look: number[] }
export interface Setup {
  ship: Ship
  orders: Kind[] // the first two are open at launch, the third follows
  stops: number[]
  worlds: World[][] // for each stop the world on the left and on the right
  offers: Offer[] // the pile they are dealt from, the top one first
  rival: { stops: { turn: number; worlds: boolean[][] }[]; patience: number[]; crewShift: number; hexShift: number }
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

function flights(d: Dice, from: number): number[] {
  const out = []
  for (let t = from; t <= N.last; t += between(d, N.jumpMin, N.jumpMax)) out.push(t)
  return out
}

/** A first campaign has the known ship and no heavy world. Later runs get one of the starts that were found fair. */
function dealStart(seed: number, start: 'first' | 'full'): { ship: Ship; orders: Kind[] } {
  if (start === 'first') return { ship: 'known', orders: ['colony', ...shuffled(dice(seed, 'orders'), ['build', 'grow'] as const)] }
  const { ship, orders } = shuffled(dice(seed, 'start'), N.starts)[0]
  return { ship, orders: [...orders] }
}

export function makeSetup(seed: number, start: 'first' | 'full'): Setup {
  const way = dice(seed, 'way'), ground = dice(seed, 'worlds'), look = dice(seed, 'look'), rival = dice(seed, 'rival')
  const names = shuffled(dice(seed, 'names'), NAMES)
  const flaws = (d: Dice) => TRAITS.map(() => d() < N.flawChance)
  const stops = flights(way, 1)
  return {
    ...dealStart(seed, start),
    stops,
    worlds: stops.map((_, i) => [0, 1].map((side) => ({
      name: names[(2 * i + side) % names.length], flaws: flaws(ground), look: shuffled(look, [0, 1, 2, 3, 4]),
    }))),
    offers: shuffled(dice(seed, 'offers'), OFFERS),
    rival: {
      stops: flights(rival, 1 + between(rival, 0, N.shiftMax)).map((turn) => ({ turn, worlds: [flaws(rival), flaws(rival)] })),
      patience: [0, 1, 2].map(() => Math.max(1, N.patience + between(rival, -N.whim, N.whim))),
      crewShift: between(rival, 0, N.rivalCrewEvery - 1),
      hexShift: between(rival, 0, N.rivalHexEvery - 1),
    },
  }
}
