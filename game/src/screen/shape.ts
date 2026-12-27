/** The shape of your ship and how it moves: where its engines, bridge, masts and tanks stand, how big it is in the window, and how it breathes. It needs no browser, so the tests can read it. hull.ts draws all of it. */
import { N, type Level } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { KINDS, type RoomArt } from './art.ts'
import type { Box } from './system.ts'

export type Hex = { q: number; r: number }
export const FLAT = 0.766 // the camera looks down at 50 degrees, so the rows are closer together
export const ROOT = Math.sqrt(3)
export const DEEP = 207.5 / (420 / ROOT * 2) // how far the hull goes down below the rim
export const DIRS: readonly [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] // the neighbours behind the doors: right, low right, low left, left, high left, high right
export const keyOf = (h: Hex) => `${h.q},${h.r}`
/** The middle of a room, in sizes. */
export const midX = (h: Hex) => ROOT * (h.q + h.r / 2), midY = (h: { r: number }) => 1.5 * FLAT * h.r

// ---------------------------------------------------------------------------------------------- what sticks out
/** The rooms at which something of the outer hull stands. side: the engine that was found hangs under the middle of its room (0), or only under its left (-1) or right side (1). held: free places that lie behind an engine or the bridge. Their + shows only when the player points there, and then this part moves out of the way. crossed: free places whose frame would run over a mast, a tank or the found engine. */
export interface Outside { engines: Hex[]; bridge: Hex; masts: Hex[]; tanks: Hex[]; found: Hex & { side: number } | null; ends: [Hex, Hex]; held: Set<string>; crossed: Set<string> }
/** As many engines as the rules count, at the left end of each row, the middle row first. The bridge is the tip of the ship: it stands at the row that reaches furthest to the right, and if two reach equally far, at the one nearer to the middle. A room that people still build outside counts as a part of the ship, so everything moves away before it is ready. */
export function outside(v: Pick<View, 'hexes' | 'extra' | 'engines'>): Outside {
  const all: Hex[] = [...v.hexes, ...(v.extra ? [v.extra] : [])], taken = new Set(all.map(keyOf)), rows = new Map<number, Hex[]>()
  for (const h of all) rows.set(h.r, [...rows.get(h.r) ?? [], h])
  const mid = [...rows.keys()].reduce((a, b) => a + b, 0) / rows.size, order = [...rows].map(([r, list]) => ({ r, list: list.sort((a, b) => a.q - b.q) })).sort((a, b) => Math.abs(a.r - mid) - Math.abs(b.r - mid) || b.list.length - a.list.length)
  const engines = order.slice(0, Math.ceil(v.hexes.length / N.perEngine)).map((o) => o.list[0]), bridge = order.map((o) => o.list.at(-1)!).reduce((a, b) => (midX(b) > midX(a) + 0.01 ? b : a)), last = order.at(-1)!.list
  const held = new Set([...engines.map((h) => keyOf({ q: h.q - 1, r: h.r })), keyOf({ q: bridge.q + 1, r: bridge.r })])
  // masts stand on the highest row, and tanks hang from the lowest one: two of each, as far apart as the ship allows, and never before an engine
  const next = (h: Hex, side: number) => keyOf({ q: h.q + DIRS[side][0], r: h.r + DIRS[side][1] }), free = (h: Hex, side: number) => !taken.has(next(h, side)) && !held.has(next(h, side))
  const open = (a: number, b: number, up: number) => all.filter((h) => free(h, a) && free(h, b)).sort((x, y) => up * (x.r - y.r) || midX(x) - midX(y))
  const two = (list: Hex[]) => {
    const first = list[0], row = list.filter((h) => h.r === first.r), far = row.length > 1 ? row.at(-1)! : list.slice(1).sort((x, y) => Math.abs(midX(y) - midX(first)) - Math.abs(midX(x) - midX(first)))[0]
    return first ? [first, ...(far ? [far] : [])].sort((x, y) => midX(x) - midX(y)) : []
  }
  // the place at the left end below stays empty for an engine that you may find: its fire burns no tank there, and nothing has to go when it comes. A ship that is too narrow for that has it under one side of a room
  const low = open(1, 2, -1), kept = low.length > 2 ? low[0] : null, masts = two(open(4, 5, 1)), tanks = two(kept ? low.slice(1) : low)
  const aside = () => { for (const [d, side] of [[2, -1], [1, 1]] as const) { const h = all.filter((x) => free(x, d) && !tanks.includes(x)).sort((x, y) => y.r - x.r || midX(x) - midX(y))[0]; if (h) return { ...h, side } } return null }
  const found = !v.engines.found ? null : kept ? { ...kept, side: 0 } : aside()
  const crossed = new Set([...masts.flatMap((h) => [next(h, 4), next(h, 5)]), ...tanks.flatMap((h) => [next(h, 1), next(h, 2)]), ...(found ? [found.side <= 0 ? next(found, 2) : '', found.side >= 0 ? next(found, 1) : ''] : [])].filter(Boolean))
  return { engines, bridge, masts, tanks, found, ends: [last[0], last.at(-1)!], held, crossed }
}

// ---------------------------------------------------------------------------------------------- where it is in the window
export type Grid = { size: number; x: number; y: number }
export type Glide = { k: number; x: number; y: number }
/** How far the ship reaches with all its free places, in sizes. */
export function reach(body: Hex[], rim: Hex[]): Box {
  const xs = [...body, ...rim].map(midX), ys = [...body, ...rim].map(midY), x = body.map(midX), y = body.map(midY)
  const left = Math.min(...xs, Math.min(...x) - 1.75) - 0.95, right = Math.max(...xs, Math.max(...x) + 1.1) + 0.95, high = Math.min(...ys, Math.min(...y) - 0.8) - FLAT - 0.1, low = Math.max(...ys, Math.max(...y) + 0.25) + FLAT + DEEP + 0.1
  return { x: left, y: high, w: right - left, h: low - high }
}
/** The grid that shows all of it in this part of the window, and never bigger than most. */
export function fitInto(all: Box, part: Box, most: number): Grid {
  const size = Math.max(1, Math.min(most, part.w / all.w, part.h / all.h))
  return { size, x: part.x + part.w / 2 - size * (all.x + all.w / 2), y: part.y + part.h / 2 - size * (all.y + all.h / 2) }
}
export const inside = (all: Box, g: Grid, part: Box, slack = 2) => g.x + g.size * all.x >= part.x - slack && g.x + g.size * (all.x + all.w) <= part.x + part.w + slack && g.y + g.size * all.y >= part.y - slack && g.y + g.size * (all.y + all.h) <= part.y + part.h + slack
/** The room that the player has picked must not lie under a panel. So the ship glides away from there, no farther than it has to, and keeps its size. If the room is in view, nothing moves. */
export function uncover(h: Hex, g: Grid, t: Glide, free: Box): Glide {
  const s = g.size * t.k, x = (g.x + g.size * midX(h)) * t.k + t.x, y = (g.y + g.size * midY(h)) * t.k + t.y, push = (from: number, to: number, a: number, b: number) => (to - from > b - a ? (a + b - from - to) / 2 : from < a ? a - from : to > b ? b - to : 0)
  return { k: t.k, x: t.x + push(x - s * 0.9, x + s * 0.9, free.x, free.x + free.w), y: t.y + push(y - s * 0.8, y + s * (0.8 + DEEP * 0.6), free.y, free.y + free.h) }
}

// ---------------------------------------------------------------------------------------------- how it breathes
/** The whole ship is heavy: it rises and falls once in ten seconds, sways a little and rolls by a hair. x, y: in rem. roll: in radians. tilt: how far the floors move against the rims, in parts of the picture of a room. */
export const breath = (t: number) => ({ x: Math.sin(t * 0.23 + 1) * 0.06, y: Math.sin(t * 0.62) * 0.15 + Math.sin(t * 0.37 + 2) * 0.05, roll: Math.sin(t * 0.31 + 0.6) * 0.0026, tilt: [Math.sin(t * 0.31 + 0.6) * 0.005, Math.sin(t * 0.62 + 0.5) * 0.004] as [number, number] })
/** The lamps swell and dim from the bridge to the engines, one room after the other. x: where the room is, in sizes. -1 to 1. */
export const wave = (t: number, x: number, r: number) => Math.sin(t * 0.72 + x * 0.62 - r * 0.5)
/** Where the light of the sun lies on the ship, in sizes: it wanders over all of it and stays longer on the side of the sun. */
export const glint = (t: number, left: number, right: number, side: number) => (left + right) / 2 + (right - left) * (0.62 * Math.sin(t * 0.24) + 0.18 * side)

/** What turns in a room: the middle of it and how far it reaches, the point that it turns around, how far it leans (radians), and how narrow it gets when it looks away. In pixels of the picture, 1024 wide. */
const TURNS: Partial<Record<RoomArt, { at: [number, number, number, number]; foot: [number, number]; lean: number; thin: number }>> = {
  antenna_1: { at: [540, 350, 212, 200], foot: [506, 478], lean: 0.12, thin: 0.78 }, antenna_2: { at: [541, 350, 215, 200], foot: [530, 478], lean: 0.1, thin: 0.8 }, antenna_a: { at: [550, 330, 215, 200], foot: [530, 450], lean: 0.1, thin: 0.8 }, antenna_b: { at: [550, 330, 215, 200], foot: [530, 450], lean: 0.1, thin: 0.8 },
  telescope_1: { at: [545, 358, 218, 195], foot: [490, 452], lean: 0.06, thin: 0.93 }, telescope_2: { at: [568, 380, 200, 205], foot: [560, 490], lean: 0.08, thin: 0.8 }, telescope_a: { at: [521, 366, 120, 130], foot: [515, 430], lean: 0.12, thin: 0.78 }, telescope_b: { at: [556, 307, 110, 115], foot: [552, 365], lean: 0.12, thin: 0.78 },
}
/** The line in the floor of each picture: half as wide as it is, and where its front and its back corner lie. In pixels of the picture. Then how its sides lean, its front and its back, where the picture is not quite even. */
const LINE: Record<Exclude<RoomArt, `engines_${string}`>, number[]> = {
  homes_1: [285, 735, 250, 0, 0.455, 0.42], homes_2: [288, 735, 250, 0, 0.455, 0.42], homes_a: [288, 735, 249, 0, 0.455, 0.43], homes_b: [289, 737, 248, 0, 0.46, 0.43], farm_1: [280, 745, 247], farm_2: [283, 736, 240], farm_a: [283, 737, 240], farm_b: [281, 738, 240],
  reactor_1: [308, 734, 246], reactor_2: [320, 740, 229, 0.045, 0.45, 0.43], reactor_a: [318, 741, 226, 0.03, 0.47, 0.425], reactor_b: [326, 742, 243, 0.05, 0.455, 0.395], workshop_1: [272, 731, 251], workshop_2: [277, 732, 249], workshop_a: [277, 734, 249], workshop_b: [278, 736, 250],
  telescope_1: [269, 717, 249], telescope_2: [268, 717, 249], telescope_a: [266, 718, 249], telescope_b: [267, 718, 250], antenna_1: [259, 725, 270], antenna_2: [259, 725, 269], antenna_a: [259, 726, 269], antenna_b: [259, 726, 270],
  lab_1: [275, 722, 259, 0, 0.44, 0.43], lab_2: [302, 746, 226, 0, 0.49], lab_a: [302, 752, 226, 0, 0.48], lab_b: [302, 747, 226, 0, 0.49], bare: [255, 724, 276], site: [279, 733, 260],
}
/** What the shader of a room has to know about its kind, its level and its machines. t: seconds. flip: 1 shows it as in a mirror. */
export function lively(art: RoomArt, t: number, seed: number, flip: number) {
  const [kind, level] = art.split('_') as [typeof KINDS[number], `${Level}`], m = TURNS[art], turn = Math.sin(t * 0.33 + seed) * 0.75 + Math.sin(t * 0.13 + seed * 2) * 0.25, x = (n: number) => (flip ? 1024 - n : n)
  const line = LINE[art as keyof typeof LINE] ?? [0, 0, 0]
  return {
    uKind: art === 'site' ? KINDS.length + 1 : KINDS.indexOf(kind) + 1, uBetter: level === '2' ? 1 : level === 'a' || level === 'b' ? 2 : 0,
    uLine: line.slice(0, 3), uLean: [line[3] ?? 0, line[4] ?? 0.462, line[5] ?? 0.455], uPink: art === 'farm_b' ? 1 : 0,
    uMove: m ? [x(m.at[0]), ...m.at.slice(1)] : [0, 0, 0, 0], uTurn: m ? [x(m.foot[0]), m.foot[1], (flip ? -1 : 1) * m.lean * turn, 1 - (1 - m.thin) * (0.5 + 0.5 * Math.cos(t * 0.33 + seed + 0.7))] : [0, 0, 0, 1],
  }
}
