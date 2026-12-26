/** Which picture shows what. It needs no browser, so the tests can read it too. Every picture lies in public/art. */
import type { Module } from '../rules/numbers.ts'
import { dice, makeSetup, type Offer } from '../rules/world.ts'

/** Every kind of ground. Each has a map for the ball in space (map_NAME) and a landscape (land_NAME). */
export const GROUNDS = ['earth', 'green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched', 'rock'] as const
export type Ground = typeof GROUNDS[number]
/**
 * How a world looks. clouds: how much of it they hide, 0 to 1. haze: bad air. size: 1 is normal, a heavy world is bigger.
 * spin, tilt: how it stands in space. tone: the colour of its clouds. day: the light on its ground. fog: what hangs before everything far away there, and how much.
 */
export interface Look { ground: Ground; clouds: number; haze: number; size: number; ring: boolean; spin: number; tilt: number; tone: number[]; day: number[]; fog: number[] }

/** Every world has clouds and daylight of its own. The colours of the clouds stand in a circle: sand, rose, violet, blue, green, cream. */
const TONES = [[1, 0.88, 0.7], [1, 0.78, 0.76], [0.84, 0.78, 1], [0.7, 0.88, 1], [0.74, 0.96, 0.8], [1, 0.97, 0.9]]
const DAYS = [[1.06, 0.98, 0.93], [1, 1, 1], [1.14, 0.94, 0.78], [0.86, 0.94, 1.12]]
const between = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round((x + (b[i] - x) * t) * 100) / 100)
/** The two worlds of one landing never have the same clouds, and never two that are next to each other in the circle. It reads only the names of the run, never what a world is like. */
let run = { seed: NaN, names: [] as string[] }
function clouds(seed: number, name: string): number[] {
  if (run.seed !== seed) run = { seed, names: makeSetup(seed, 'first').worlds.flat().map((w) => w.name) }
  const i = run.names.indexOf(name), d = dice(seed, `clouds ${i >> 1}`), first = Math.floor(d() * TONES.length), other = 2 + Math.floor(d() * (TONES.length - 3))
  return TONES[(first + (i & 1) * other) % TONES.length]
}

/**
 * A world looks like what the player knows about it, and never like more: what the telescope has not seen lies under clouds.
 * traits: air, water, soil, temperature, gravity. true is a danger, null is not known yet.
 */
export function lookOf(seed: number, name: string, traits: readonly (boolean | null)[]): Look {
  const d = dice(seed, `look ${name}`), hot = d() < 0.5, odd = d(), spin = d(), tilt = d() * 0.7 - 0.35, day = DAYS[Math.floor(d() * DAYS.length)]
  if (name === 'Earth') return { ground: 'earth', clouds: 0.5, haze: 0, size: 1, ring: false, spin: 0.55, tilt: 0.3, tone: [1, 1, 1], day: [1, 1, 1], fog: [0, 0, 0, 0] }
  const [air, water, soil, temperature, gravity] = traits, own = clouds(seed, name), hidden = [water, soil, temperature].includes(null)
  const ground: Ground = temperature ? (hot ? (soil ? 'scorched' : 'desert') : soil || water ? 'ice' : 'taiga')
    : water ? (soil ? (odd < 0.5 ? 'rock' : 'desert') : 'steppe') : soil ? 'ocean' : 'green'
  // what is known also colours the clouds: a hot or a cold world, a dry or a wet one
  const known = temperature ? (hot ? [1, 0.6, 0.36] : [0.66, 0.84, 1]) : water ? [0.95, 0.76, 0.5] : water === false ? [0.62, 0.84, 1] : soil === false ? [0.66, 0.92, 0.66] : soil ? [0.8, 0.76, 0.86] : null
  return { ground, tone: known ? between(own, known, 0.5) : own, day, fog: air ? [0.74, 0.82, 0.34, 0.62] : [0, 0, 0, 0], clouds: hidden ? 0.97 : ground === 'rock' || ground === 'desert' ? 0.3 : 0.5, haze: air ? 1 : 0, size: gravity ? 1.12 : 1, ring: !!gravity && odd < 0.6, spin, tilt }
}

/** A world that nobody has seen yet. */
export const DARK: Look = { ground: 'rock', clouds: 0.12, haze: 0, size: 1, ring: false, spin: 0.2, tilt: 0.2, tone: [0.62, 0.74, 1.05], day: [1, 1, 1], fog: [0, 0, 0, 0] }

// ---------------------------------------------------------------------------------------------- one sheet, many pictures
/** The rooms in their sheet: 4 in a row, 512 pixels each. The frame is the last one. */
export const ROOMS = ['homes_a', 'homes_b', 'farm_a', 'farm_b', 'reactor_a', 'reactor_b', 'workshop', 'antenna', 'telescope', 'site', 'bare', 'frame'] as const
export type RoomArt = typeof ROOMS[number]
/** Where the rim of a room lies in its cell: its width and height, and its middle, in parts of the cell. */
export const RIM = { w: 341 / 512, h: 302 / 512, y: (95.5 + 151) / 512 }
/** Two rooms of one kind next to each other do not look the same. */
export function roomArt(what: Module | 'hull' | null, q: number, r: number): RoomArt {
  if (what === null || what === 'hull') return 'bare'
  if (what === 'homes' || what === 'farm' || what === 'reactor') return `${what}_${(q + r) % 2 ? 'b' : 'a'}`
  return what
}

/** The signs: 4 in a row, 128 pixels each. */
const ICONS = ['food', 'energy', 'materials', 'crews', 'container', 'letter', 'star', 'time', 'air', 'water', 'soil', 'temperature', 'gravity', 'class', 'worlds', 'ship'] as const
export type IconName = typeof ICONS[number]
const cell = (i: number, cols: number, rows: number) => `background-position:${((i % cols) * 100) / (cols - 1)}% ${(Math.floor(i / cols) * 100) / (rows - 1)}%`
/** A sign for the page. Its size comes from the words around it. label: for a sign that stands alone. */
export const icon = (name: IconName, label = '') => `<i class="icon" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} style="${cell(ICONS.indexOf(name), 4, 4)}"></i>`

/** Everybody who writes letters has a face: 4 in a row, 3 rows. */
export const FACES = 12
export const face = (i: number, more = '') => `<i class="face ${more}" aria-hidden="true" style="${cell(i, 4, 3)}"></i>`
/** Whoever writes after an offer has the picture of that offer. */
export const offerFace = (what: Offer) => `<i class="face" aria-hidden="true" style="background:url(art/offer_${what}.webp) center / cover"></i>`
export const TEACHER = '<i class="face teacher" aria-hidden="true"></i>'
/** Eight people, standing. One for each crew that stays on a world. */
export const PEOPLE = 8
export const person = (i: number, more = '', style = '') => `<i class="person ${more}" aria-hidden="true" style="${cell(i % PEOPLE, PEOPLE, 2).replace(/ [^ ]+$/, ' 0')};${style}"></i>`
/** The picture of a room, on a card. */
export const roomPic = (art: RoomArt) => `<i class="room" aria-hidden="true" style="${cell(ROOMS.indexOf(art), 4, 4)}"></i>`

// ---------------------------------------------------------------------------------------------- the class
/**
 * The 24 seats in the picture, row after row from the back, in thousandths of its width and height. A row: where the hair begins, the shoulders, the back edge and the front edge of the desks, and the end of what is under them.
 * A seat: the head, the body from left to right, and the desk from left to right, first at its back edge and then at its front edge.
 */
const ROWS = [[283, 328, 364, 402, 478], [390, 444, 484, 535, 627], [526, 583, 639, 712, 817], [708, 782, 842, 962, 1000]]
const PLACES = [
  [192, 158, 227, 154, 227, 138, 221], [316, 288, 342, 281, 355, 268, 352], [424, 397, 455, 400, 470, 388, 471], [554, 515, 579, 518, 585, 506, 589], [663, 627, 684, 632, 708, 632, 715], [783, 750, 817, 750, 834, 754, 844],
  [153, 112, 182, 109, 202, 87, 196], [287, 243, 338, 247, 339, 233, 337], [435, 404, 464, 387, 468, 378, 475], [562, 518, 595, 518, 605, 515, 617], [700, 673, 735, 661, 754, 667, 769], [836, 803, 876, 793, 892, 804, 906],
  [112, 56, 165, 62, 167, 33, 159], [270, 221, 316, 220, 325, 207, 320], [423, 382, 464, 377, 479, 374, 481], [583, 541, 618, 528, 634, 526, 641], [758, 702, 791, 687, 800, 699, 816], [901, 850, 938, 841, 966, 859, 982],
  [58, 15, 129, -3, 132, -24, 126], [244, 192, 292, 185, 304, 178, 301], [427, 375, 480, 363, 485, 359, 497], [595, 535, 648, 532, 654, 529, 667], [766, 721, 819, 704, 827, 706, 846], [942, 895, 987, 867, 1003, 884, 1024],
]
const ARM = 10 // this child holds up a hand
/** child: the outline of a child. seat: the child with the desk and everything under it. candle: the middle of the desk. All in parts of the picture. */
export const SEATS = PLACES.map(([head, left, right, a, b, c, d], i) => {
  const [hair, shoulders, back, front, floor] = ROWS[Math.floor(i / 6)], wide = (right - left) * 0.24, far = (list: number[][]) => list.map(([x, y]) => [x / 1000, y / 1000] as const)
  const top = [[left, shoulders + 8], [head - wide, shoulders - 6], [head - wide, hair + 14], [head - wide * 0.5, hair], [head + wide * 0.5, hair], [head + wide, hair + 14], ...(i === ARM ? [[head + 6, shoulders - 10], [710, 344], [734, 344], [735, shoulders]] : []), [head + wide, shoulders - 6], [right, shoulders + 8]]
  return { child: far([...top, [right, back], [left, back]]), seat: far([...top, [right, back - 6], [b + 7, back - 4], [d + 7, front], [d + 4, floor], [c - 4, floor], [c - 7, front], [a - 7, back - 4], [left, back - 6]]), candle: far([[(a + b + c + d) / 4, back * 0.62 + front * 0.38]])[0], size: 0.6 + Math.floor(i / 6) * 0.2 }
})

/** Every picture that a window of the page can show, by the word in its data-art. */
export type Art = 'class' | 'home' | 'key' | 'end' | `offer:${Offer}` | `land:${Ground}` | `room:${RoomArt}` | `ball:${string}`
