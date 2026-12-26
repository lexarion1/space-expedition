/** Which picture shows what. It needs no browser, so the tests can read it too. Every picture lies in public/art. */
import type { Kind, Level, Module } from '../rules/numbers.ts'
import type { Offer } from '../rules/world.ts'
import type { GROUNDS } from './looks.ts'

// ---------------------------------------------------------------------------------------------- the rooms
export const KINDS = ['homes', 'farm', 'reactor', 'workshop', 'telescope', 'antenna', 'lab'] as const satisfies readonly Module[]
export const LEVELS = [1, 2, 'a', 'b'] as const satisfies readonly Level[]
/** Every room and every engine in each of its four versions, an empty room, and one where people still build. */
export type RoomArt = `${Module}_${Level}` | `engines_${Level}` | 'bare' | 'site'
/** All of them in the small sheet for lists: 6 in a row, 6 rows. */
export const ROOMS: readonly RoomArt[] = [...KINDS.flatMap((k) => LEVELS.map((l) => `${k}_${l}` as const)), 'bare', 'site', ...LEVELS.map((l) => `engines_${l}` as const)]
/** The picture of a room of this kind and this version. An empty room has only one. */
export const roomArt = (what: Kind | 'hull' | null, level: Level = 1): RoomArt => (what === null || what === 'hull' ? 'bare' : `${what}_${level}`)
/** The big sheet with this picture, its cell there (2 in a row), and how many rows the sheet has. */
export function sheet(art: RoomArt): { key: string; cell: [number, number]; rows: number } {
  if (art === 'bare' || art === 'site') return { key: 'hall_other', cell: [art === 'bare' ? 0 : 1, 0], rows: 1 }
  const [kind, level] = art.split('_'), i = LEVELS.findIndex((l) => `${l}` === level)
  return { key: kind === 'engines' ? 'engines' : `hall_${kind}`, cell: [i % 2, Math.floor(i / 2)], rows: 2 }
}

// ---------------------------------------------------------------------------------------------- one sheet, many pictures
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
/** Eight people who stay on a world, seen from behind. suit: where nobody can breathe. A picture is half as wide as it is high. */
export const PEOPLE = 8
export const person = (i: number, more = '', style = '', suit = false) => `<i class="person ${more}" aria-hidden="true" style="${cell((i % PEOPLE) + (suit ? PEOPLE : 0), PEOPLE, 2)};${style}"></i>`
/** The picture of a room, on a card. */
export const roomPic = (art: RoomArt) => `<i class="room" aria-hidden="true" style="${cell(ROOMS.indexOf(art), 6, 6)}"></i>`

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
export type Art = 'class' | 'home' | 'key' | 'end' | `offer:${Offer}` | `land:${typeof GROUNDS[number]}` | `room:${RoomArt}` | `ball:${string}` | `sun:${string}`
