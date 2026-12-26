/** How every world looks: its ground, its clouds, its air. It needs no browser, so the tests can read it. */
import { N, type Sun } from '../rules/numbers.ts'
import { dice, makeSetup, shuffled, TRAITS } from '../rules/world.ts'

/** Every kind of ground with a map for the ball in space (map_NAME) and a landscape (land_NAME). */
export const GROUNDS = ['earth', 'green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched', 'rock'] as const
/** An asteroid is 'stone': a shader makes it, so there is no map. Its landscape is the one of 'rock': see landOf. */
export type Ground = typeof GROUNDS[number] | 'stone'
/**
 * How a world looks. hidden: nobody knows its ground yet. Then clouds cover all of it, and `ground` says nothing.
 * clouds: how much of it they hide, 0 to 1. haze: bad air. size: 1 is normal. spin, tilt: how it stands in space. tone: the colour of its clouds.
 * day: the light on its ground. fog: what hangs before everything far away there, and how much.
 */
export interface Look { ground: Ground; hidden: boolean; clouds: number; haze: number; size: number; ring: boolean; spin: number; tilt: number; tone: number[]; day: number[]; fog: number[] }
export const landOf = (l: Look): typeof GROUNDS[number] => (l.ground === 'stone' ? 'rock' : l.ground)

/** Light over each ground, as the air scatters it. */
export const AIR: Record<Ground, number[]> = {
  earth: [0.34, 0.6, 1], green: [0.4, 0.7, 1], ocean: [0.3, 0.66, 1], steppe: [0.72, 0.72, 0.66], desert: [0.95, 0.64, 0.4], ice: [0.6, 0.82, 1], taiga: [0.5, 0.76, 0.96], scorched: [1, 0.42, 0.2], rock: [0.55, 0.6, 0.72], stone: [0, 0, 0],
}
/** The air as you see it from space. Over clouds that hide everything it has their colour, so it says nothing either. */
export const airOf = (l: Look): number[] => (l.hidden ? l.tone.map((x) => 0.35 + 0.4 * x) : AIR[l.ground])

/** The colours of the clouds stand in a circle: sand, rose, violet, blue, green, cream. */
const TONES = [[1, 0.82, 0.55], [1, 0.68, 0.62], [0.8, 0.7, 1], [0.56, 0.8, 1], [0.66, 0.94, 0.74], [1, 0.95, 0.86]]
const DAYS = [[1.06, 0.98, 0.93], [1, 1, 1], [1.14, 0.94, 0.78], [0.86, 0.94, 1.12]]
const [WATER, SOIL, TEMPERATURE] = [TRAITS.indexOf('water'), TRAITS.indexOf('soil'), TRAITS.indexOf('temperature')]
/** What the first flaw of a world makes of its ground, and what it is without one. The two worlds of a choice take the two rows, so they never have the same ground, whatever their flaws are. */
const ROWS: Record<'water' | 'soil' | 'temperature' | 'fine', Ground>[] = [
  { water: 'steppe', soil: 'rock', temperature: 'ice', fine: 'green' },
  { water: 'desert', soil: 'ocean', temperature: 'scorched', fine: 'taiga' },
]

/** What the seed says about a world and what everybody may know: its sun, whether it is an asteroid, and which of the two it is. order: the telescope reads the traits in this order. */
interface Card { sun: Sun; rock: boolean; pair: string; side: 0 | 1; order: number[] }
let run = { seed: NaN, cards: new Map<string, Card>() }
function card(seed: number, name: string): Card | undefined {
  if (run.seed !== seed) {
    const cards = new Map<string, Card>()
    makeSetup(seed, 'first').systems.forEach((two, i) => two.forEach((s, side) => s.worlds.forEach((w, k) => cards.set(w.name, { sun: s.sun, rock: w.rock, pair: k ? `${i} ${side}` : `${i}`, side: (k ? k - 1 : side) as 0 | 1, order: w.look }))))
    run = { seed, cards }
  }
  return run.cards.get(name)
}

/** The two worlds of a choice share these dice: the colours of their clouds, and which of them takes which row. */
function pairOf(seed: number, c: Card) {
  const p = dice(seed, `pair ${c.pair}`), first = Math.floor(p() * TONES.length), other = 2 + Math.floor(p() * (TONES.length - 3))
  return { tone: TONES[(first + c.side * other) % TONES.length], row: ROWS[p() < 0.5 ? c.side : 1 - c.side] }
}
/** A world with a bad temperature: do people burn there, or do they freeze? The words follow the picture. At a red sun everybody freezes. */
export function isHot(seed: number, name: string): boolean {
  const c = card(seed, name)
  return !!c && !N.suns[c.sun].cold && pairOf(seed, c).row === ROWS[1]
}

/**
 * How this world looks to somebody who knows these traits. traits: air, water, soil, temperature, gravity. true is a flaw, null is not known yet.
 *
 * Its true ground is decided before the run and never changes: the first flaw of water, soil and temperature makes it, in the order in which a telescope reads them.
 * So as soon as you see any ground, it is the one on which you will land. As long as a trait is unknown that could still decide it, clouds cover the whole ball, and nothing shines through.
 *
 * Can somebody read an unknown trait from the picture? No. Clouds, ring, size and tilt come from the name alone. The ground comes from known traits alone: the loop below stops at the first one that is not known.
 * And that a world is hidden says only that such a trait is not known, which the page says too. The order is rolled apart from the traits, so it tells nothing about them. test/system.test.ts tries all of that.
 * What you learn later can only open the clouds, and bad air then lies over the ground as a thin yellow veil.
 */
export function lookOf(seed: number, name: string, traits: readonly (boolean | null)[]): Look {
  const d = dice(seed, `look ${name}`), odd = d(), spin = d(), tilt = d() * 0.7 - 0.35, day = DAYS[Math.floor(d() * DAYS.length)], some = d()
  if (name === 'Earth') return { ground: 'earth', hidden: false, clouds: 0.5, haze: 0, size: 1, ring: false, spin: 0.55, tilt: 0.3, tone: [1, 1, 1], day: [1, 1, 1], fog: [0, 0, 0, 0] }
  const c: Card = card(seed, name) ?? { sun: 'yellow', rock: false, pair: name, side: 0, order: shuffled(d, [0, 1, 2, 3, 4]) }, { tone, row } = pairOf(seed, c)
  if (c.rock) return { ground: 'stone', hidden: false, clouds: 0, haze: 0, size: 0.8, ring: false, spin, tilt, tone, day: [0.94, 0.97, 1.06], fog: [0, 0, 0, 0] }
  const cold = N.suns[c.sun].cold // at a red sun every world is too cold, and everybody knows it: ice or a frozen forest, and nothing hot
  let ground: Ground | null = cold ? (row === ROWS[0] ? 'ice' : 'taiga') : row.fine
  if (!cold) for (const t of c.order) {
    if (t !== WATER && t !== SOIL && t !== TEMPERATURE) continue
    if (traits[t] === false) continue
    ground = traits[t] ? row[t === WATER ? 'water' : t === SOIL ? 'soil' : 'temperature'] : null
    break
  }
  const bad = traits[0] === true
  return { ground: ground ?? 'rock', hidden: !ground, clouds: !ground ? 1 : (ground === 'rock' || ground === 'desert' || ground === 'scorched' ? 0.28 : 0.42) + some * 0.12, haze: bad ? 0.55 : 0, size: 1, ring: odd < 0.22, spin, tilt, tone, day, fog: bad ? [0.74, 0.82, 0.34, 0.5] : [0, 0, 0, 0] }
}

/** A world that nobody has seen yet: a dark ball, and nothing on it can be made out. */
export const DARK: Look = { ground: 'rock', hidden: true, clouds: 1, haze: 0, size: 1, ring: false, spin: 0.2, tilt: 0.2, tone: [0.62, 0.74, 1.05], day: [1, 1, 1], fog: [0, 0, 0, 0] }

/** The light of each kind of sun, as it falls on worlds and on your ship. ours: the sun of Earth. */
export const LIGHT: Record<Sun | 'ours', [number, number, number]> = { ours: [1, 0.95, 0.86], yellow: [1, 0.9, 0.7], red: [1, 0.5, 0.3], blue: [0.66, 0.82, 1.15], two: [1, 0.84, 0.72], dead: [0.7, 0.84, 1], young: [1, 0.68, 0.44] }
