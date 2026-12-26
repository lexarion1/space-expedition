/** The dice of a run, and everything they decide before turn 1. The same seed always gives the same worlds. */
import { N, type Need, type Ship, type Sun } from './numbers.ts'

/** One offer on every world from the second one on. Each comes once in a run at most. */
export const OFFERS = ['wreck', 'sleepers', 'mine', 'station', 'engine', 'freighter', 'valley', 'village', 'settlers', 'garden'] as const
export type Offer = typeof OFFERS[number]

export const TRAITS = ['air', 'water', 'soil', 'temperature', 'gravity'] as const
export const NEEDS: Need[] = ['food', 'medicine', 'room']
export const SHIPS: Ship[] = ['known', 'long', 'full', 'fast', 'learned']
export const SUNS: Sun[] = ['yellow', 'red', 'blue', 'two', 'dead', 'young']
const COLD = TRAITS.indexOf('temperature')

/** rock: an asteroid. flaws: one for each trait, true is bad. look: the order in which a telescope reads the traits. */
export interface World { name: string; rock: boolean; flaws: boolean[]; look: number[] }
/** worlds: the one you land on first, and the two between which you choose there, left and right. turns: the flight to this sun. inner: the flights to the second and the third world, before the sun changes them. hole: the way to this sun leads past the black hole. */
export interface System { sun: Sun; turns: number; hole: boolean; worlds: [World, World, World]; inner: [number, number] }
export interface Setup {
  ship: Ship
  need: Need
  systems: [System, System][] // the two suns of each choice: from Earth, and from the last world of each sun but the third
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

export const NAMES = ('Aldra Anser Arbor Ashlar Bracken Briar Burrel Calder Clover Cobble Dapple Dorrin Dunmere Eskar Fallow Farrel Fennel Fescue Garnet Gorse Hadder Harebell '
  + 'Hazelin Heron Hollin Inkwell Isling Jessamy Jorren Kelda Larch Linnet Lorrel Lowen Madder Mallow Marl Nessel Nettle Oakum Orrin Osier Pellar Plover Quillan '
  + 'Rill Rowan Rushen Sallow Sedge Sorrel Tansy Tarn Teasel Thistle Tolley Ulmin Umbel Verity Withy Wren Yarrow Yewden Zephrin Zinnel').split(' ')

/** What the sun says about the temperature of its worlds: true and false are sure, null is rolled. */
export const sure = (sun: Sun, trait: number): boolean | null => (trait === COLD ? N.suns[sun].cold : null)

export function makeSetup(seed: number, start: 'first' | 'full'): Setup {
  const way = dice(seed, 'way'), ground = dice(seed, 'worlds'), look = dice(seed, 'look'), begin = dice(seed, 'start'), rocks = dice(seed, 'rocks')
  const names = shuffled(dice(seed, 'names'), NAMES), suns = shuffled(dice(seed, 'suns'), SUNS), choices = N.worlds / 2
  const hole = Math.floor(dice(seed, 'hole')() * (start === 'first' ? 2 : 2 * (choices - 1))) + (start === 'first' ? 2 * (choices - 1) : 2) // one of the ways to the second and the third sun, in a first campaign to the third
  const all = suns.map((sun, i): System => {
    const world = (): World => ({ name: names.pop()!, rock: false, flaws: TRAITS.map((_, t) => { const roll = ground() < N.flawChance; return sure(sun, t) ?? roll }), look: shuffled(look, TRAITS.map((_, t) => t)) })
    const turns = between(way, N.flight.sun[0], N.flight.sun[1]), inner = (): number => between(way, N.flight.world[0], N.flight.world[1])
    return { sun, turns: i === hole ? N.flight.hole : turns, hole: i === hole, worlds: [world(), world(), world()], inner: [inner(), inner()] }
  })
  const systems = Array.from({ length: choices }, (_, i): [System, System] => [all[2 * i], all[2 * i + 1]])
  for (const pair of systems.flatMap(([a, b]) => [[a.worlds[0], b.worlds[0]], a.worlds.slice(1), b.worlds.slice(1)])) {
    const rock = rocks() < N.rockChance, w = pair[rocks() < 0.5 ? 0 : 1]
    if (rock) Object.assign(w, { rock, flaws: TRAITS.map(() => true) })
  }
  return {
    ship: start === 'first' ? 'known' : shuffled(begin, SHIPS)[0],
    need: start === 'first' ? 'food' : shuffled(begin, NEEDS)[0],
    systems, offers: shuffled(dice(seed, 'offers'), OFFERS),
  }
}
