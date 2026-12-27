/** How every world looks: its ground, its clouds, its air. It needs no browser, so the tests can read it. */
import { N, type Sun } from '../rules/numbers.ts'
import { dice, makeSetup, shuffled, TRAITS, type Offer } from '../rules/world.ts'

/** Every kind of ground with a map for the ball in space (map_NAME) and a landscape (land_NAME). */
export const GROUNDS = ['earth', 'green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched', 'rock'] as const
/** An asteroid is 'stone': a shader makes it, so there is no map. Its landscape is the one of 'rock': see landOf. */
export type Ground = typeof GROUNDS[number] | 'stone'
/**
 * How a world looks. hidden: nobody knows its ground yet. Then clouds cover all of it, and `ground` says nothing.
 * clouds: how much of it they hide, 0 to 1. haze: bad air. size: 1 is normal. spin, tilt: how it stands in space. tone: how bright its closed clouds are.
 * warm: the light of its sun on the ball, the same on its card, on the map and when you land. day: the light on its ground. fog: what hangs before everything far away there, and how much.
 */
export interface Look { ground: Ground; hidden: boolean; clouds: number; haze: number; size: number; ring: boolean; spin: number; tilt: number; tone: number[]; warm: number[]; day: number[]; fog: number[] }
export const landOf = (l: Look): typeof GROUNDS[number] => (l.ground === 'stone' ? 'rock' : l.ground)

/** Light over each ground, as the air scatters it. */
export const AIR: Record<Ground, number[]> = {
  earth: [0.34, 0.6, 1], green: [0.4, 0.7, 1], ocean: [0.3, 0.66, 1], steppe: [0.72, 0.72, 0.66], desert: [0.95, 0.64, 0.4], ice: [0.6, 0.82, 1], taiga: [0.5, 0.76, 0.96], scorched: [1, 0.42, 0.2], rock: [0.55, 0.6, 0.72], stone: [0, 0, 0],
}
/** The air as you see it from space. Over clouds that hide everything it has their colour, so it says nothing either. A ball without any clouds has no air. */
export const airOf = (l: Look): number[] => (l.hidden ? l.tone.map((x) => 0.35 + 0.4 * x) : l.clouds ? AIR[l.ground] : [0, 0, 0])

/** Closed clouds are white or grey, and never the colour of a ground: from white to the grey of rain. */
const TONES = [[1, 0.985, 0.96], [0.86, 0.855, 0.845], [0.72, 0.72, 0.725], [0.58, 0.58, 0.59]]
/** What a day is like under each sun, for a picture of the ground: its colour, and how bright it gets. At a dead sun it stays dark. */
export const DAYLIGHT: Record<Sun, number[]> = { yellow: [1, 0.97, 0.9], red: [1.1, 0.63, 0.45], blue: [0.76, 0.92, 1.22], two: [1.08, 0.98, 0.9], dead: [0.42, 0.52, 0.7], young: [0.94, 0.76, 0.62] }
/** The light of each kind of sun, as it falls on worlds and on your ship. ours: the sun of Earth. */
export const LIGHT: Record<Sun | 'ours', [number, number, number]> = { ours: [1, 0.95, 0.86], yellow: [1, 0.9, 0.7], red: [1, 0.5, 0.3], blue: [0.66, 0.82, 1.15], two: [1, 0.84, 0.72], dead: [0.7, 0.84, 1], young: [1, 0.68, 0.44] }
/** The same light on a ball in space, a little weaker, so that you still see its ground. */
export const warmth = (sun: Sun | 'ours'): number[] => LIGHT[sun].map((x) => 1 + (x - 1) * 0.62)
const DAYS = [[1.04, 0.99, 0.95], [1, 1, 1], [1.08, 0.97, 0.88], [0.93, 0.97, 1.06]]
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

/** The two worlds of a choice share these dice: how bright their clouds are, and which of them takes which row. */
function pairOf(seed: number, c: Card) {
  const p = dice(seed, `pair ${c.pair}`), first = Math.floor(p() * TONES.length), other = 1 + Math.floor(p() * (TONES.length - 1))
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
  if (name === 'Earth') return { ground: 'earth', hidden: false, clouds: 0.5, haze: 0, size: 1, ring: false, spin: 0.55, tilt: 0.3, tone: [1, 1, 1], warm: warmth('ours'), day: [1, 1, 1], fog: [0, 0, 0, 0] }
  const c: Card = card(seed, name) ?? { sun: 'yellow', rock: false, pair: name, side: 0, order: shuffled(d, [0, 1, 2, 3, 4]) }, { tone, row } = pairOf(seed, c)
  const sun = DAYLIGHT[c.sun], light = (x: number[], a: number) => [...x.map((y, i) => y * sun[i]), a]
  if (c.rock) return { ground: 'stone', hidden: false, clouds: 0, haze: 0, size: 0.8, ring: false, spin, tilt, tone, warm: warmth(c.sun), day: [0.94, 0.97, 1.06].map((x, i) => x * sun[i]), fog: [0, 0, 0, 0] }
  const cold = N.suns[c.sun].cold // at a red sun every world is too cold, and everybody knows it: ice or a frozen forest, and nothing hot
  let ground: Ground | null = cold ? (row === ROWS[0] ? 'ice' : 'taiga') : row.fine
  if (!cold) for (const t of c.order) {
    if (t !== WATER && t !== SOIL && t !== TEMPERATURE) continue
    if (traits[t] === false) continue
    ground = traits[t] ? row[t === WATER ? 'water' : t === SOIL ? 'soil' : 'temperature'] : null
    break
  }
  const bad = traits[0] === true, bare = bad && ground === 'rock' // a grey moon with bad air has none at all: no fog, no clouds, and a black sky. With good air its sky is blue
  return { ground: ground ?? 'rock', hidden: !ground, clouds: !ground ? 1 : bare ? 0 : (ground === 'rock' || ground === 'desert' || ground === 'scorched' ? 0.28 : 0.42) + some * 0.12, haze: bad && ground && !bare ? 0.55 : 0, size: 1, ring: odd < 0.22, spin, tilt, tone, warm: warmth(c.sun), day: day.map((x, i) => x * sun[i]), fog: bare ? [0, 0, 0, 0] : bad ? light([0.74, 0.82, 0.34], 0.5) : ground === 'rock' ? light([0.9, 1.25, 1.9], 0.62) : [0, 0, 0, 0] }
}

/** No two asteroids are alike. seed: from 0 to 1. form: how much shorter than 1 it is on each side. pits: five big craters, as a direction and a size. tone: its colour. */
export function boulder(seed: number): { form: number[]; pits: number[]; tone: number[] } {
  const d = dice(Math.floor(seed * 1e9), 'boulder'), long = d(), size = [0.36, 0.5, 0.42, 0.26, 0.2]
  const pits = size.flatMap((s, i) => { const a = i * 2.39996 + d() * 1.4, y = Math.max(-0.98, Math.min(0.98, 0.92 - 0.46 * i + (d() - 0.5) * 0.3)), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r, s * (0.7 + 0.5 * d())] })
  return { form: [1 + 0.1 * d(), 1.34 + 0.12 * d(), 1 + 0.34 * long], pits, tone: [[0.44, 0.42, 0.4], [0.5, 0.45, 0.39], [0.36, 0.36, 0.37], [0.5, 0.42, 0.35]][Math.floor(d() * 4)] }
}

/** The belt of stones around our own sun: how far out it begins and ends, in the plane of the worlds. */
export const BELT = [2.15, 2.75]
export const ROCKS = 8 // so many different pictures of a stone there are
/** One of them. x, y: from the middle of the sun. high: above the plane. size: half as wide as it is. look: which picture. turn: in degrees. */
export interface Stone { x: number; y: number; high: number; size: number; look: number; turn: number; tone: number[] }
/** Most are small, a few are big, and no two lie alike. */
export function stones(): Stone[] {
  const d = dice(3, 'belt')
  return Array.from({ length: 1100 }, () => {
    const a = d() * 2 * Math.PI, r = BELT[0] + ((BELT[1] - BELT[0]) * (d() + d())) / 2, size = 0.0028 * Math.min(8, (0.02 + 0.98 * d()) ** -0.6), light = 0.46 + 0.54 * d() * d(), warm = d() * 0.16
    return { x: r * Math.cos(a), y: r * Math.sin(a), high: (d() + d() + d() - 1.5) * 0.09, size, look: Math.floor(d() * ROCKS), turn: (d() - 0.5) * 70, tone: [light, light * (1 - warm * 0.6), light * (1 - warm * 1.3)] }
  })
}

/** The grounds that the photograph of an offer agrees with, if people can breathe there. The offers that are not here lie in space or deep under the ground, and that fits every world. */
const TAKEN: Partial<Record<Offer, Ground[]>> = { wreck: ['steppe'], mine: ['green', 'steppe', 'desert', 'scorched'], valley: ['green'], village: ['steppe', 'desert'], settlers: ['steppe', 'desert', 'scorched', 'ocean'], garden: ['green', 'steppe', 'desert'] }
/** On every other world it lies under a dome, in a cave or in a wreck, and the words say so. Then the window shows only a part of the photograph, without its sky and its hills. Or the shader draws a dome, or the wall of a cave, where they were: see DOME in shaders.ts. */
const INSIDE: Partial<Record<Offer, object>> = {
  wreck: { zoom: 0.6, x: 0.85, y: 0.5 }, mine: { zoom: 0.66, x: 0.1, y: 0.5 }, village: { zoom: 0.62, x: 0.18, y: 0.3 }, settlers: { zoom: 0.78, x: 0.53, y: 0.19, dome: [-0.13, 0, 0, 0] },
  valley: { zoom: 0.838, x: 1, y: 1.6, dome: [0.17, 0.757, 0.836, 0.73] }, garden: { zoom: 0.9, x: 0.64, y: 2.08, dome: [0.2, 0.735, 0.83, 0.55] }, // these two reach above the upper edge of the photograph, for more of the dome
}
/** The hills of each ground, seen from far away through old glass. */
const HILLS: Record<Ground, number[]> = { earth: [0.6, 0.7, 0.5], green: [0.58, 0.72, 0.42], ocean: [0.52, 0.58, 0.64], steppe: [0.95, 0.82, 0.55], desert: [1.12, 0.74, 0.5], ice: [1.15, 1.25, 1.36], taiga: [0.92, 1.02, 1.1], scorched: [0.62, 0.36, 0.28], rock: [0.75, 0.75, 0.78], stone: [0.62, 0.6, 0.58] }
/** What stands behind the glass of a dome: the sky of this world, and its hills, in the light of its sun. Where there is no air, the sky is black. */
function outside(l: Look, sun: number[]): { sky: number[]; hill: number[] } {
  const short = (x: number) => Math.round(x * 1000) / 1000, bad = l.haze > 0, sky = bad ? [0.74, 0.76, 0.42] : AIR[l.ground].map((x) => x + (1 - x) * 0.45)
  return { sky: sky.map((x, i) => short(l.clouds ? x * sun[i] * 0.7 : [0.012, 0.014, 0.02][i])), hill: HILLS[l.ground].map((x, i) => short(x * sun[i])) }
}
export function inside(seed: number, w: { name: string; traits: readonly boolean[] }, what: Offer): boolean {
  const on = TAKEN[what]
  return !!on && (w.traits[0] || !on.includes(lookOf(seed, w.name, w.traits).ground) || (what === 'settlers' && card(seed, w.name)?.sun === 'two')) // they sit under the stars, and between two suns it never gets dark
}
/** Which part of its photograph an offer shows, and in which light: the one of this sun, or the one of lamps. */
export function offerShot(seed: number, w: { name: string; traits: readonly boolean[] }, what: Offer): object {
  const sun = DAYLIGHT[card(seed, w.name)?.sun ?? 'yellow']
  if (inside(seed, w, what)) return { ...INSIDE[what], ...(what === 'valley' || what === 'garden' ? { tone: sun, ...outside(lookOf(seed, w.name, w.traits), sun) } : { tone: [1, 0.88, 0.7] }) }
  return { tone: TAKEN[what] ? sun : what === 'sleepers' || what === 'station' ? [1, 1, 1] : sun.map((x) => 0.4 + 0.6 * x) }
}
/** The ground of a world where you have landed, in the light of its sun. stop: which of your worlds it is. free: only the side of the photograph where nobody stands. If you have seen this ground before in this run, you see it as in a mirror, or another part of it. */
export function landShot(seed: number, worlds: readonly { name: string; traits: readonly boolean[] }[], stop: number, free: boolean): object {
  const look = lookOf(seed, worlds[stop].name, worlds[stop].traits), seen = worlds.slice(1, stop).filter((w) => landOf(lookOf(seed, w.name, w.traits)) === landOf(look)).length
  const lit = look.ground === 'scorched' && card(seed, worlds[stop].name)?.sun === 'dead' ? 2.1 : 1 // this photograph is dark already, and in the light of a dead sun nobody could read it. Only here, where you have landed: before that no light may tell what the ground is
  return { tone: look.day.map((x) => x * lit), fog: look.fog, ...(free ? { from: 0.52 } : seen % 4 > 1 ? { from: 0.4 } : {}), ...(seen % 4 > 1 ? { zoom: 0.72 } : {}), ...(seen % 2 ? { turn: 1 } : {}) }
}

/** The sky at a sun. turn: how the picture of the sky is turned and mirrored (a matrix). shift: how far it is moved. tint: its colour. */
export interface Sky { turn: number[]; shift: number[]; tint: number[] }
const MIST: Record<Sun | 'ours', number[]> = { ours: [1, 1, 1], yellow: [1.2, 1.02, 0.8], red: [1.45, 0.8, 0.66], blue: [0.62, 0.95, 1.6], two: [1.15, 0.86, 1.3], dead: [0.6, 0.95, 1.15], young: [1.5, 1, 1.15] }
export const SAME: Sky = { turn: [1, 0, 0, 1], shift: [0, 0], tint: [1, 1, 1] }
const BAND = 0.39 // the band of clouds goes up through the picture, from the left to the right
/** Every sun of a run has another one, so you see that you are somewhere else: the band of clouds goes another way, and you see another part of it. which: the number of the sun, from 0 to 6. */
export function skyAt(seed: number, which: number, sun: Sun | 'ours'): Sky {
  if (sun === 'ours') return SAME
  const d = dice(seed, `sky ${which}`), way = BAND + (((which * 3) % 7) * Math.PI) / 7 + (d() - 0.5) * 0.14, back = d() < 0.5 ? Math.PI : 0, near = 0.72 + 0.2 * d(), bright = 0.85 + 0.4 * d()
  const a = (which % 2 ? BAND + way : BAND - way) + back, c = Math.cos(a) * near, s = Math.sin(a) * near, on = [0, 0.32, -0.32, -0.16, 0.48, -0.48, 0.16][which] + (d() - 0.5) * 0.06, off = (d() - 0.5) * 0.2
  return { turn: which % 2 ? [c, s, s, -c] : [c, -s, s, c], shift: [0.45 * (on * Math.cos(BAND) - off * Math.sin(BAND)), 0.9 * (on * Math.sin(BAND) + off * Math.cos(BAND))], tint: MIST[sun].map((x) => x * bright) }
}

/** A world that nobody has seen yet: a dark ball, and nothing on it can be made out. */
export const DARK: Look = { ground: 'rock', hidden: true, clouds: 1, haze: 0, size: 1, ring: false, spin: 0.2, tilt: 0.2, tone: [0.7, 0.71, 0.74], warm: [1, 1, 1], day: [1, 1, 1], fog: [0, 0, 0, 0] }

