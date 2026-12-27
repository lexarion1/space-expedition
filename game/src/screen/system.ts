/**
 * Space as a place: our own sun, the three pairs of suns between which you choose, the worlds around them, the black hole and the edge. It needs no browser, so the tests can measure it.
 * The run goes to the right: x is ahead, y is to the left of somebody who flies that way. The left one of two suns or worlds is always the left one on the page too.
 * Nothing here is a rule. Where a sun or a world lies says nothing about it. How long a flight takes stands on the way as dots, one for each turn.
 */
import type { Sun } from '../rules/numbers.ts'
import type { Glimpse, View } from '../rules/view.ts'
import { dice, makeSetup, type Offer } from '../rules/world.ts'
import { DARK, lookOf, type Look } from './looks.ts'

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }
/** A world that you did not choose, as you knew it when you left for the other one. */
export type Passed = Glimpse & { side: 0 | 1 }
/** here: you are there. next: you could fly there now, or you are on your way. been: you were there. passed: you flew past. dark: nobody has seen it yet. */
export type Role = 'here' | 'next' | 'been' | 'passed' | 'dark'
/** side: 0 is the left one of the two. sun: null is our own sun. star: the id of its sun. on: you have chosen it. turn: when you landed or will land there. lamp: how brightly your people light it. */
export interface World extends Point { id: string; stop: number; side: 0 | 1; role: Role; name: string; look: Look; rock: boolean; sun: Sun | null; star: string; turn: number | null; lamp: number; mark: 'strong' | 'struggling' | 'dead' | null; on: boolean; offer: Offer | null }
/** sun: null as long as nobody has seen which one it is. ours: the sun of Earth. ahead: the way on from there, as an angle. rings: how far out its worlds go around it. on: you have chosen it. */
export interface SunSpot extends Point { id: string; choice: number; side: 0 | 1; sun: Sun | null; role: Role | 'ours'; on: boolean; ahead: number; rings: number[] }
/** One flight. from, end: the turns on which you leave and land. path: places on it, all equally far from each other. star: the sun around which it goes, or null between two suns. */
export interface Way { to: World | null; side: 0 | 1; on: boolean; hole: boolean; from: number; end: number; star: string | null; path: Point[] }
export interface System {
  seed: number
  turn: number // where the ship is
  at: number // the last stop where you were. 0 is Earth
  star: string // the sun of that stop
  over: boolean // you have passed the edge
  lost: boolean // nobody is left aboard. The View has forgotten where your ship was flying
  suns: SunSpot[]; worlds: World[]
  ways: Way[] // from the last stop to where you can go now
  trail: Way[] // the way that you have flown, from Earth to the last stop
  frame: Point[] // where the ways to both worlds of this choice lead, also after you have left for one of them: the picture holds all of it
  hole: (Point & { choice: number; side: 0 | 1 }) | null // the black hole, as soon as somebody has seen it
  edge: Point[] // the line behind the last suns
  beyond: Point // something out there
  home: { from: Point; at: Point; turn: number; steps: number; of?: string }[] // what flies to Earth, and when it is there
}

const rad = (degrees: number) => (degrees * Math.PI) / 180
const round = (r: number, angle: number, c: Point = { x: 0, y: 0 }): Point => ({ x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle) })
const fit = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
function shortest(angle: number): number { const a = angle % (2 * Math.PI); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a }
const LAMP = { strong: 1, struggling: 0.55, dead: 0 }
const CHOICES = 3, LAST = 2 * CHOICES
/** How far it is from one choice to the next, how far the two suns of a choice lie from the middle, and where the edge is. */
const [STEP, APART, EDGE] = [7.6, 2.95, 3 * 7.6 + 4.4]

// ---------------------------------------------------------------------------------------------- where everything is
/** One sun with its worlds: the one on which you land first, and the two between which you choose there. */
interface Star extends Point { ahead: number; worlds: Point[]; rings: number[] }
let made: { seed: number; ours: Star; pairs: [Star, Star][] } | null = null
/** The places of a run. The seed alone decides them, so nothing ever moves. */
function places(seed: number): { ours: Star; pairs: [Star, Star][] } {
  if (made?.seed === seed) return made
  const d = dice(seed, 'places'), some = (n: number) => (d() - 0.5) * 2 * n
  const at = Array.from({ length: CHOICES }, (_, i) => ([1, -1] as const).map((s) => ({ x: STEP * (i + 1) + some(0.5), y: s * (APART + some(0.25)) })) as [Point, Point])
  const ahead = (p: Point, i: number) => { const to = at[i]; return to ? Math.atan2((to[0].y + to[1].y) / 2 - p.y, (to[0].x + to[1].x) / 2 - p.x) : Math.atan2(-p.y * 0.4, EDGE - p.x) }
  const pairs = at.map((two, i) => two.map((p, side): Star => {
    const out = side ? -1 : 1, on = ahead(p, i + 1), wide = d() < 0.5, rings = [1.5 + some(0.08), (wide ? 2.02 : 2.4) + some(0.06), (wide ? 2.4 : 2.02) + some(0.06)]
    const angles = [on + out * rad(124 + some(6)), on + rad(out > 0 ? 62 + some(6) : 96 + some(6)), on - rad(out > 0 ? 96 + some(6) : 62 + some(6))] // the first world lies outside and in front, so that its sun never hides it from where you come
    return { ...p, ahead: on, rings, worlds: angles.map((a, k) => round(rings[k], a, p)) }
  }) as [Star, Star])
  const side = d() < 0.5 ? 1 : -1
  made = { seed, ours: { x: 0, y: 0, ahead: 0, rings: [1.45], worlds: [round(1.45, side * rad(98 + some(8)))] }, pairs }
  return made
}
/** The line of the edge, and a place beyond it. */
const EDGES = Array.from({ length: 41 }, (_, i) => round(17, rad(-24 + i * 1.2), { x: EDGE - 17, y: 0 })), BEYOND: Point = { x: EDGE + 4.6, y: 1.5 }

/** So many places on a line, all equally far from each other. */
function even(line: (t: number) => Point, n = 48): Point[] {
  const raw = Array.from({ length: 121 }, (_, i) => line(i / 120)), sum = [0]
  for (let i = 1; i < raw.length; i++) sum.push(sum[i - 1] + far(raw[i], raw[i - 1]))
  let k = 0
  return Array.from({ length: n + 1 }, (_, i) => {
    const want = (sum.at(-1)! * i) / n
    while (k < raw.length - 2 && sum[k + 1] < want) k++
    const t = (want - sum[k]) / Math.max(1e-9, sum[k + 1] - sum[k])
    return i === n ? raw.at(-1)! : { x: mix(raw[k].x, raw[k + 1].x, t), y: mix(raw[k].y, raw[k + 1].y, t) }
  })
}
/** Around the sun, from one world to another. */
function around(c: Point, a: Point, b: Point): Point[] {
  const ra = far(a, c), rb = far(b, c), from = Math.atan2(a.y - c.y, a.x - c.x), turn = shortest(Math.atan2(b.y - c.y, b.x - c.x) - from)
  return even((t) => round(mix(ra, rb, t * t * (3 - 2 * t)), from + turn * t, c))
}
/** From one sun to another. It bows away from the sun that you leave, so it never goes through it. bow: more than that, for the way past the black hole. */
function across(a: Point, b: Point, sun: Point, bow = 0): Point[] {
  const d = { x: b.x - a.x, y: b.y - a.y }, side = Math.sign(d.x * (sun.y - a.y) - d.y * (sun.x - a.x)) || 1, k = -side * 0.1 + bow, n = { x: -d.y, y: d.x }
  const late = bow ? k * 0.15 : k * 0.8, p = { x: a.x + d.x * 0.33 + n.x * k, y: a.y + d.y * 0.33 + n.y * k }, q = { x: a.x + d.x * 0.67 + n.x * late, // in the end it is straight, or it would go through the other sun
    y: a.y + d.y * 0.67 + n.y * late }
  return even((t) => { const u = 1 - t, [e, f, g, h] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return { x: e * a.x + f * p.x + g * q.x + h * b.x, y: e * a.y + f * p.y + g * q.y + h * b.y } })
}
/** Where the black hole lies on such a way: beside its middle, on the side away from the other way. The ship bends around it. */
function besides(a: Point, b: Point, side: 0 | 1): Point { const out = side ? -1 : 1, n = Math.hypot(b.x - a.x, b.y - a.y); return { x: mix(a.x, b.x, 0.47) - (out * (b.y - a.y) / n) * 0.5, y: mix(a.y, b.y, 0.47) + (out * (b.x - a.x) / n) * 0.5 } }

/** Everything as it is now. passed: the worlds that you did not choose, by stop. */
export function system(v: View, passed: readonly (Passed | undefined)[]): System {
  const map = places(v.seed), at = v.visited.length - 1, over = v.over === 'time'
  const picked = (i: number): 0 | 1 | null => v.suns[i].picked ?? (at === 2 * i && v.stop ? v.stop.route : null)
  /** Which of the two worlds or suns of a stop it was. */
  const side = (stop: number): 0 | 1 => (!stop ? 0 : stop % 2 ? v.suns[(stop - 1) / 2].picked ?? 0 : passed[stop] ? (1 - passed[stop].side) as 0 | 1 : 0)
  const star = (stop: number, s = side(stop)) => (!stop ? 'ours' : stop % 2 ? `sun ${(stop + 1) / 2}-${s}` : `sun ${stop / 2}-${v.suns[stop / 2 - 1].picked ?? 0}`)
  const spot = (stop: number, s = side(stop)): Point => (!stop ? map.ours.worlds[0] : stop % 2 ? map.pairs[(stop - 1) / 2][s].worlds[0] : map.pairs[stop / 2 - 1][v.suns[stop / 2 - 1].picked ?? 0].worlds[1 + s])
  const home = star(at)
  const suns: SunSpot[] = [{ id: 'ours', choice: 0, side: 0, sun: null, role: 'ours', on: true, x: 0, y: 0, ahead: 0, rings: map.ours.rings }]
  map.pairs.forEach((two, i) => two.forEach((p, s) => {
    const { pair } = v.suns[i], id = `sun ${i + 1}-${s}`, to = picked(i), been = at > 2 * i
    suns.push({ id, choice: i + 1, side: s as 0 | 1, sun: pair?.[s] ?? null, x: p.x, y: p.y, ahead: p.ahead, rings: p.rings, on: to === s, role: !pair ? 'dark' : been ? (to !== s ? 'passed' : id === home && !over ? 'here' : 'been') : to === null || to === s || !!v.stop ? 'next' : 'passed' })
  }))

  const worlds: World[] = []
  const add = (stop: number, s: 0 | 1, role: Role, w: { name: string; traits: readonly (boolean | null)[]; rock: boolean; offer?: Offer | null } | null, on = false, turn: number | null = null, sun = star(stop, s), p = spot(stop, s)) => {
    const c = w && (role === 'here' || role === 'been') ? v.colonies.find((x) => x.stop === stop) ?? null : null
    worlds.push({ id: `${stop}-${s}`, stop, side: s, role, name: w?.name ?? '', look: w ? lookOf(v.seed, w.name, w.traits) : DARK, rock: !!w?.rock, sun: suns.find((x) => x.id === sun)!.sun, star: sun, turn, lamp: !stop ? 1 : c ? LAMP[c.state] : 0, mark: c?.state ?? null, on, offer: role === 'next' ? w?.offer ?? null : null, x: p.x, y: p.y })
  }
  v.visited.forEach((w, i) => {
    add(i, side(i), i === at && !!v.stop ? 'here' : 'been', w, false, v.places[i].turn)
    if (i && passed[i]) add(i, passed[i].side, 'passed', passed[i])
  })
  const next = v.stop?.next ?? null, away = v.flight?.world ?? null, stop = at + 1
  if (next) for (const s of [0, 1] as const) add(stop, s, 'next', next[s], v.stop!.route === s, next[s].land)
  if (away) { add(stop, side(stop), 'next', away, true, v.flight!.turn); if (passed[stop]) add(stop, passed[stop].side, 'passed', passed[stop]) }
  for (const x of suns) if (x.sun && x.role !== 'ours') for (const s of [0, 1] as const) { // the other two worlds of a sun: nobody sees them before the first landing there
    const n = 2 * x.choice
    if (!worlds.some((w) => w.stop === n && w.star === x.id && w.side === s) && !(x.role === 'here' && at >= n)) { add(n, s, 'dark', null, false, null, x.id, map.pairs[x.choice - 1][x.side].worlds[1 + s]); worlds.at(-1)!.id += ` ${x.side}` }
  }

  // The rules tell about the black hole when you can see it. Here its place is read from the seed, but only for ways that the player has been shown.
  const setup = makeSetup(v.seed, v.start).systems
  let hole: System['hole'] = null
  setup.forEach((two, i) => two.forEach((x, s) => { if (x.hole && v.suns[i].pair && i) hole = { ...besides(spot(2 * i), spot(2 * i + 1, s as 0 | 1), s as 0 | 1), choice: i + 1, side: s as 0 | 1 } }))
  const way = (from: number, to: World | null, s: 0 | 1, on: boolean, begin: number, end: number): Way => {
    const a = spot(from), sun = suns.find((x) => x.id === star(from))!, inner = !!to && to.star === sun.id, hit = hole as System['hole'], past = !!to && !inner && !!hit && hit.choice === (to.stop + 1) / 2 && hit.side === s
    const path = !to ? across(a, round(17.6, rad(clampEdge(a.y)), { x: EDGE - 17, y: 0 }), sun) : inner ? around(sun, a, to) : across(a, to, sun, past ? (s ? 0.12 : -0.12) : 0)
    return { to, side: s, on, hole: past, from: begin, end, star: inner ? sun.id : null, path }
  }
  const start = v.places[at].turn ?? v.turn, trail = v.visited.slice(1).map((_, i) => way(i, worlds.find((w) => w.stop === i + 1 && w.role !== 'passed' && w.role !== 'dark')!, side(i + 1), true, v.places[i].turn!, v.places[i + 1].turn!))
  const ways = worlds.filter((w) => w.stop === stop && w.role === 'next').map((w) => way(at, w, w.side, w.on, start, w.turn!))
  if (at === LAST) { const end = v.stop?.edge?.land ?? v.flight?.turn ?? v.places.at(-1)!.turn ?? v.turn; ways.push(way(at, null, 0, true, start, Math.max(start + 1, end))) }
  const frame = worlds.filter((w) => w.stop === stop && w.role !== 'dark').flatMap((w) => way(at, w, w.side, false, 0, 1).path.filter((_, i) => i % 6 === 0))
  const s: System = { seed: v.seed, turn: v.turn, at, star: home, over, lost: v.over === 'lost', suns, worlds, ways, trail, frame, hole, edge: EDGES, beyond: BEYOND, home: [] }
  const here = shipAt(s, v.turn), earth = spot(0)
  s.home = v.home.flying.map((f, i) => {
    const n = v.visited.findLastIndex((_, k) => v.places[k].turn! <= f.sent), source = worlds.find((w) => (w.role === 'here' || w.role === 'been') && (f.of ? w.name === f.of : w.stop === n)) ?? here
    const a = { x: source.x, y: source.y }
    return { from: a, at: arc(a, earth, fit((v.turn - f.sent + 0.35) / Math.max(1, f.arrives - f.sent), 0, 1), i), turn: f.arrives, steps: f.steps, of: f.of }
  })
  return s
}
const clampEdge = (y: number) => fit(y * 1.6, -9, 9)
/** A place on a way. turn: also between two turns. */
export function along(w: Way, turn: number): Point {
  const n = w.path.length - 1, t = fit((turn - w.from) / (w.end - w.from), 0, 1) * n, i = Math.min(n - 1, Math.floor(t)), a = w.path[i], b = w.path[i + 1]
  return { x: mix(a.x, b.x, t - i), y: mix(a.y, b.y, t - i) }
}
const last = (s: Pick<System, 'at' | 'worlds'>) => s.worlds.find((w) => w.stop === s.at && (w.role === 'here' || w.role === 'been'))!
/** Where the ship is on this turn: at its last stop, or on the way that you have chosen. */
export function shipAt(s: Pick<System, 'ways' | 'at' | 'worlds'>, turn: number): Point {
  const way = s.ways.find((w) => w.on)
  return way ? along(way, turn) : last(s)
}
/** A place on the way to Earth. It bows a little, each time to the other side, so that two containers do not fly on one line. */
export function arc(a: Point, b: Point, t: number, i = 0): Point {
  const k = Math.sin(t * Math.PI) * (i % 2 ? -1 : 1) * (0.07 + 0.03 * (i % 3))
  return { x: mix(a.x, b.x, t) - (b.y - a.y) * k, y: mix(a.y, b.y, t) + (b.x - a.x) * k }
}

// ---------------------------------------------------------------------------------------------- the camera
/** x and y: the place on the plane that it looks at, and px, py is where that place lies in the window. yaw: which way it looks. pitch: how steeply down. far: how far away it is. lens: in pixels. */
export interface Pose { x: number; y: number; yaw: number; pitch: number; far: number; px: number; py: number; lens: number }
/** size: pixels for one unit there. deep: how far from the camera. behind: you cannot see it, it lies behind you. */
export interface Seen { x: number; y: number; size: number; deep: number; behind: boolean }
export function project(p: Point, c: Pose): Seen {
  const dx = p.x - c.x, dy = p.y - c.y, right = dx * Math.cos(c.yaw) + dy * Math.sin(c.yaw), away = dy * Math.cos(c.yaw) - dx * Math.sin(c.yaw)
  const real = c.far + away * Math.cos(c.pitch), deep = Math.max(0.05, real), size = c.lens / deep
  return { x: c.px + right * size, y: c.py - away * Math.sin(c.pitch) * size, size, deep, behind: real < 0.3 }
}
/** From where the light of its sun comes, for a ball at this place: to the right, up, and towards you. A little of it always comes from your side, so that you can see what kind of world it is. */
export function sunlight(p: Point, sun: Point, c: Pose, soft = 0.42): [number, number, number] {
  const n = Math.max(0.001, far(p, sun)), dx = (sun.x - p.x) / n, dy = (sun.y - p.y) / n, right = dx * Math.cos(c.yaw) + dy * Math.sin(c.yaw), away = dy * Math.cos(c.yaw) - dx * Math.sin(c.yaw)
  const d = [right, away * Math.sin(c.pitch), Math.max(soft, -away * Math.cos(c.pitch))], k = Math.hypot(...d)
  return [d[0] / k, d[1] / k, d[2] / k]
}
/** Between two poses. t: 0 to 1. What is far away and what is near change equally fast. */
export function between(a: Pose, b: Pose, t: number): Pose {
  if (t >= 1) return b
  const slow = (x: number, y: number) => Math.exp(mix(Math.log(x), Math.log(y), t))
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), yaw: a.yaw + shortest(b.yaw - a.yaw) * t, pitch: mix(a.pitch, b.pitch, t), far: slow(a.far, b.far), px: mix(a.px, b.px, t), py: mix(a.py, b.py, t), lens: slow(a.lens, b.lens) }
}
/** What must be in the picture: a place, and how many pixels it needs on each side. */
type Must = Point & { left: number; right: number; up: number; down: number }
/** The nearest camera that has all of them in this part of the window. */
function frame(all: Must[], yaw: number, pitch: number, area: Box, long: number): Pose {
  let c: Pose = { x: all[0].x, y: all[0].y, yaw, pitch, far: 14, px: area.x + area.w / 2, py: area.y + area.h / 2, lens: Math.max(area.w, area.h) * long }
  for (let i = 0; i < 40; i++) {
    const p = all.map((m) => ({ m, ...project(m, c) })), left = Math.min(...p.map((q) => q.x - q.m.left)), right = Math.max(...p.map((q) => q.x + q.m.right)), top = Math.min(...p.map((q) => q.y - q.m.up)), low = Math.max(...p.map((q) => q.y + q.m.down))
    const size = c.lens / c.far, dx = ((left + right) / 2 - c.px) / size, dy = (c.py - (top + low) / 2) / size / Math.sin(pitch), over = Math.max((right - left) / area.w, (low - top) / area.h)
    c = { ...c, x: c.x + (dx * Math.cos(yaw) - dy * Math.sin(yaw)) * 0.7, y: c.y + (dx * Math.sin(yaw) + dy * Math.cos(yaw)) * 0.7, far: Math.max(2.4, c.far * (1 + (over - 1) * 0.7)) }
  }
  return c
}

/** ship: you look at your ship, and past it at the sun of this place. sun: this sun with its worlds, and the way on. suns: the whole run. */
export type Shot = 'ship' | 'sun' | 'suns'
/** How big the name plates are, in rem, or null for something without one. small: the same plate with less on it, for a crowded map. */
export interface Size { w: number; h: number; small?: { w: number; h: number } | null }
export interface Plates { world(w: World, shot: Shot): Size | null; sun(s: SunSpot, shot: Shot): Size | null; hole: Size; edge?: Size }
const NONE: Plates = { world: () => null, sun: () => null, hole: { w: 0, h: 0 } }

/** In a small part of the window everything is a little smaller, and in a very low one a lot, or the systems would lie on top of each other. */
export const small = (area: Box, rem: number) => fit(Math.min(area.w / (62 * rem), area.h / (36 * rem)), 0.4, 1.2)
/** Where you see the sun of this place from your ship, when you are at a world: high on the right. */
export const high = (area: Box): Point => ({ x: area.x + area.w * 0.83, y: area.y + area.h * 0.17 })
/** How far the flight is on this turn, 0 to 1. 0 at a stop. */
export function gone(s: System, turn = s.turn): number { const w = s.ways.find((x) => x.on); return w ? fit((turn - w.from) / (w.end - w.from), 0, 1) : 0 }

/** The nearest camera for a shot. size: of the plates, because they need room too. */
export function pose(s: System, shot: Shot, area: Box, rem: number, size: Plates = NONE, turn = s.turn): Pose {
  const sun = s.suns.find((x) => x.id === s.star)!, k = small(area, rem), way = s.ways.find((w) => w.on)
  if (shot === 'ship') { // from behind the ship, over it to the sun. Between two suns it turns from the one to the other
    const from = (p: Point, c: Point): Pose => ({ x: c.x, y: c.y, yaw: Math.atan2(c.y - p.y, c.x - p.x) - rad(90), pitch: rad(9), far: far(p, c) + 1.2, px: high(area).x, py: high(area).y, lens: Math.max(area.w, area.h * 1.3) * 0.52 })
    const here = from(shipAt(s, way && way.star ? turn : way ? way.from : turn), sun)
    if (!way || way.star || !way.to) return !way || way.star ? here : { ...here, far: here.far + 5 * gone(s, turn) }
    return between(here, from(way.to, s.suns.find((x) => x.id === way.to!.star)!), smooth(gone(s, turn)))
  }
  const plate = (b: { w: number; h: number } | null) => (b && b.h * rem < area.h * 0.45 ? { w: b.w * rem, h: b.h * rem } : { w: 0, h: 0 }), gap = 0.5 * rem // a very low map keeps no room for a big one, or nothing else would be left of the map
  const must = (p: Point, r: number, b = { w: 0, h: 0 }, where: 'up' | 'down' | 'left' | 'right' = 'down'): Must => {
    const flat = where === 'left' || where === 'right', x = Math.max(r, flat ? 0 : b.w / 2), y = Math.max(r, flat ? b.h / 2 : 0), more = flat ? (b.w ? b.w + gap : 0) : b.h ? b.h + gap : 0
    return { x: p.x, y: p.y, left: x + (where === 'left' ? more : 0), right: x + (where === 'right' ? more : 0), up: y + (where === 'up' ? more : 0), down: y + (where === 'down' ? more : 0) }
  }
  const best = (all: Must[][], yaws: number[], pitches: number[], long: number, want: (c: Pose) => number) => all.flatMap((m) => yaws.flatMap((y) => pitches.map((p) => frame(m, y, rad(p), area, long)))).sort((a, b) => want(b) - want(a))[0]
  if (shot === 'suns') {
    const all = s.suns.map((x) => must(x, (x.sun ? 2.4 : 1.4) * rem * k)).concat([...s.edge.filter((_, i) => i % 10 === 0).map((p) => must(p, 0.8 * rem)), must(s.worlds[0], 1.6 * rem * k), ...s.worlds.filter((w) => w.stop === s.at || (w.stop === s.at + 1 && w.role !== 'dark')).map((w) => must(w, 1.6 * rem * k))], s.over ? [must(s.beyond, 1.4 * rem)] : [], s.hole ? [must(s.hole, 1.4 * rem * k)] : [])
    return best([all], [-12, -20, -28, -36, -44].map(rad), [34, 44, 54], 2.6, (c) => c.lens / c.far)
  }
  // The frame stays the same from the choice until the landing: so both worlds count as they were when you chose, whatever has become of them.
  const base = last(s), next = s.worlds.filter((w) => w.stop === s.at + 1 && w.role !== 'dark'), way0 = s.ways.find((w) => !w.to), all: Must[] = [must(base, (WORLD.sun.here[2] + 0.5) * rem * k), must({ x: base.x, y: base.y }, 0, { w: 6.4 * rem * k, h: 5.4 * rem * k }, 'up')]
  const yaw = sun.ahead - rad(90)
  if (!next.length && !way0) for (const r of [0, 90, 180, 270]) all.push(must(round(sun.rings.at(-1)!, rad(r), sun), 0.6 * rem)) // the run was lost here: all of this sun
  if (s.at % 2 === 0 || !next.length) all.push(must(sun, (0.5 + 2.9 * BIG[sun.sun ?? 'ours'] * BODY[sun.sun ?? 'ours']) * rem * k)) // on the way to another sun, this one is still all there
  else all.push(must(sun, 3 * rem * k, plate(size.sun({ ...sun, role: 'here' }, shot)), 'up'))
  if (way0) { const end = way0.path.at(-1)!; all.push(must(end, 3 * rem * k)); if (s.over) all.push(must(s.beyond, 2.4 * rem)); return best([all], [yaw], [30, 38, 46], 1.5, (c) => c.lens / c.far) }
  const wide = shipWide(shot, rem, k) // the ship is on this way later, and no panel may hide it then
  for (const p of s.frame) all.push({ x: p.x, y: p.y, left: wide / 2, right: wide / 2, up: wide * TALL, down: wide * TALL })
  const other = [...new Set(next.map((w) => w.star))].filter((id) => id !== sun.id).map((id) => s.suns.find((x) => x.id === id)!)
  for (const x of other) all.push(must(x, 2.2 * rem * k, plate(size.sun({ ...x, role: 'next' }, shot)), 'up'))
  if (s.hole && s.hole.choice === (s.at + 2) / 2) all.push(must(s.hole, 2 * rem * k))
  const with2 = (where: (w: World) => 'down' | 'left' | 'right') => [...all, ...next.flatMap((w) => [must(w, (WORLD.sun.next[2] + 0.3) * rem * k, plate(size.world({ ...w, role: 'next', on: false }, shot)), where(w)), ...(w.look.ring ? [-1, 1].map((side) => must(w, 0, { w: WORLD.sun.next[2] * RING * rem * k, h: 0 }, side < 0 ? 'left' : 'right')) : [])])]
  return best([with2(() => 'down'), with2((w) => (w.side ? 'right' : 'left'))], [yaw], [22, 30, 38, 46, 54], 1.5, (c) => c.lens / c.far)
}
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Pixels for one unit, and the least and the most, in rem: the radius of a world in each shot. */
const WORLD: Record<Shot, Record<Role, [number, number, number]>> = {
  ship: { here: [0.2, 0.6, 1.3], next: [0.2, 0.6, 1.3], been: [0.2, 0.55, 1.3], passed: [0.16, 0.45, 1], dark: [0.16, 0.45, 1] },
  sun: { here: [0.34, 2.2, 3], next: [0.36, 1.9, 3], been: [0.2, 0.7, 1.7], passed: [0.18, 0.6, 1.4], dark: [0.16, 0.36, 1.2] },
  suns: { here: [0.3, 0.95, 1.4], next: [0.3, 1.05, 1.5], been: [0.24, 0.62, 1.1], passed: [0.18, 0.42, 0.8], dark: [0.16, 0.26, 0.6] },
}
/** How far the ring of a world reaches, in radii of its ball. */
const RING = 1.95
/** How big a world is in the window, in pixels: what counts now is big, wherever it is. */
export function ball(w: Pick<World, 'role' | 'look'>, seen: Seen, shot: Shot, rem: number, k = 1): number {
  const [real, least, most] = WORLD[shot][w.role]
  return fit(real * seen.size, least * rem * k, most * rem * k) * w.look.size
}
/** How big each kind of sun is, for a yellow one of 1. young: the ball in its disc. */
export const BIG: Record<Sun | 'ours', number> = { ours: 1, yellow: 1, red: 1.7, blue: 0.85, two: 0.95, dead: 0.2, young: 0.72 }
/** How far its bright body reaches, in radii of the ball: two suns stand next to each other, a young one has its disc, a dead one its glow. */
export const BODY: Record<Sun | 'ours', number> = { ours: 1, yellow: 1, red: 1, blue: 1.5, two: 1.6, dead: 4, young: 3.4 }
/** The radius of a sun in the window. */
export function sunSize(s: Pick<SunSpot, 'sun' | 'role'>, seen: Seen, shot: Shot, rem: number, k = 1): number {
  const near = s.role === 'here' || s.role === 'ours' || s.role === 'been'
  if (!s.sun && s.role !== 'ours') return 0.16 * rem // a far light
  const one = shot === 'suns' ? fit(0.42 * seen.size, 0.72 * rem * k, 1.5 * rem * k) : shot === 'sun' ? fit(0.4 * seen.size, (near ? 1.1 : 1.05) * rem * k, 2.9 * rem * k) : fit(0.36 * seen.size, 0.12 * rem, 2.7 * rem * k)
  return one * BIG[s.sun ?? 'ours']
}
export const holeSize = (seen: Seen, shot: Shot, rem: number, k = 1): number => (shot === 'ship' ? fit(0.3 * seen.size, 0.2 * rem, 2 * rem) : shot === 'sun' ? fit(0.34 * seen.size, 0.95 * rem * k, 1.9 * rem * k) : fit(0.34 * seen.size, 0.62 * rem * k, 1.1 * rem * k))

/** Something that passes by. way: how much of its way it has gone, 0 to 1. roll: numbers from 0 to 1, for its place and its size. */
export interface Passer { kind: 'stone' | 'comet' | 'moon'; way: number; roll: number[] }
const LASTS = { stone: 52, comet: 58, moon: 30 } // seconds
/** What passes your window while you stay at one place: seldom, slowly, and never the same thing twice in a row. sec: how long you have been here. A moon can only pass in front of a sun that is one big ball. */
export function passer(seed: number, stop: number, sun: Sun | null, sec: number): Passer | null {
  const d = dice(seed, `passes ${stop}`), all = (Object.keys(LASTS) as Passer['kind'][]).filter((x) => x !== 'moon' || !sun || ['yellow', 'red', 'blue'].includes(sun))
  for (let from = 22 + 26 * d(), last = ''; from <= sec;) {
    const free = all.filter((x) => x !== last), kind = free[Math.floor(d() * free.length)], roll = [d(), d(), d()], way = (sec - from) / LASTS[kind]
    if (way < 1) return { kind, way, roll }
    from += LASTS[kind] + 80 + 90 * d()
    last = kind
  }
  return null
}

/** How much room the mark above your ship needs on the map of all suns, in rem. */
export const MARK = 1.5
/** Half as high as the ship on the map, as a part of its width. */
export const TALL = 0.32
/** From the engines to the tip of the bridge. */
const shipWide = (shot: Shot, rem: number, k: number) => (shot === 'suns' ? 3.4 : 6.3) * rem * Math.max(0.78, k)
/** Where the ship flies on the map, and how wide it is. At a world it hovers above it. It never leaves its part of the window. turn: also between two turns. */
export function shipSpot(s: System, c: Pose, shot: Shot, area: Box, rem: number, turn: number): Seen & { w: number } {
  const seen = project(shipAt(s, turn), c), way = s.ways.find((w) => w.on), k = small(area, rem), w = shipWide(shot, rem, k)
  const out = { x: 0, y: 0 }, over = (world: World, near: number) => {
    if (near <= 0) return
    const p = project(world, c), sun = s.suns.find((x) => x.id === world.star)!, q = project(sun, c), r = ball(world, p, shot, rem, k), up = r + w * 0.29, body = sunSize(sun, q, shot, rem, k)
    const hides = fit(1 - (Math.hypot(p.x - q.x, (p.y - up - q.y) * 1.4) - body - w * 0.27) / (w * 0.36), 0, 1), side = p.x < q.x ? -1 : 1 // it never hovers in front of the sun: then it goes to the side
    out.x += near * hides * side * (r + w * 0.55)
    out.y -= near * up * (1 - hides * 0.92)
  }
  over(last(s), way ? fit(1 - (turn - way.from) / 1.6, 0, 1) : 1)
  if (way?.to) over(way.to, fit(1 - (way.end - turn) / 1.6, 0, 1))
  return { ...seen, x: fit(seen.x + out.x, area.x + w / 2, area.x + area.w - w / 2), y: fit(seen.y + out.y, area.y + w * TALL + (shot === 'suns' ? MARK * rem : 0), area.y + area.h - w * TALL), w }
}
/** What you see from your ship is arranged like a stage. The sun of this place stands high on the right. On the way to another one it moves to the left and gets small, and the new one comes from the right. t: how far the flight is. null: this sun has no part in it. */
export function stand(s: System, id: string, area: Box, rem: number, t: number): { x: number; y: number; size: number } | null {
  const way = s.ways.find((w) => w.on), sun = s.suns.find((x) => x.id === id)!, h = high(area), full = 2.7 * rem * small(area, rem) * BIG[sun.sun ?? 'ours'], leaves = !!way && !way.star
  if (s.over) return id === s.star ? { x: area.x + area.w * 0.07, y: h.y, size: full * 0.06 } : null
  if (id === s.star) return !leaves ? { ...h, size: full } : { x: h.x - area.w * 0.76 * smooth(t), y: h.y + area.h * 0.05 * Math.sin(t * Math.PI), size: Math.max(0.1 * rem, full * (1 - t) ** 2) }
  if (leaves && way.to?.star === id) return { x: area.x + area.w * mix(0.97, 0.83, smooth(t)), y: mix(h.y + area.h * 0.06, h.y, t), size: Math.max(0.1 * rem, full * t ** 2.2) }
  return null
}
/** The black hole when the ship flies past it: it comes from the right, and in the middle of the flight it fills the sky behind the ship. size: of its black disc. */
export function pass(area: Box, t: number): { x: number; y: number; size: number } {
  const big = Math.min(area.h * 0.36, area.w * 0.22)
  return { x: area.x + area.w * (0.5 + 0.52 * Math.cos(Math.PI * smooth(fit(t, 0, 1)))), y: area.y + area.h * (0.34 - 0.06 * Math.cos(Math.PI * t) ** 2), size: big * (0.04 + 0.96 * Math.sin(Math.PI * fit(t, 0, 1)) ** 0.9) }
}

/** The world that you leave, and the one where you will land, seen from your ship: it is big. It lies right below you, or it comes from the right and goes to the left. wide: of the whole window. t: how far the flight is. size: the radius of the ball. */
export function below(area: Box, wide: number, t: number, next: boolean, rock: boolean): { x: number; y: number; size: number } {
  const u = smooth(fit(next ? (t - 0.34) / 0.66 : t * 1.5, 0, 1)), k = next ? u : 1 - u, most = Math.max(wide * 0.56, area.w * 0.62, area.h * 0.95) * (rock ? 0.84 : 1)
  const size = most * (0.07 + 0.93 * k * k * k), top = mix(area.h * (next ? 0.4 : 0.55) - most * 0.07, area.h * 0.735 - (rock ? most * 0.35 : 0), k) // its horizon lies below the middle of the ship, and it is never out of sight on the way there
  return { size, x: area.x + area.w * (0.46 + (next ? 0.6 : -0.74) * (1 - k)), y: area.y + top + size }
}

// ---------------------------------------------------------------------------------------------- the name plates
/**
 * A thing in the window that needs a place for its words. first: the smaller, the sooner it gets its place. w and h: of its words, in pixels. small: fewer words, if there is no room for all of them. need: 'always' gets one, however bad, and 'try' looks everywhere before it is left out.
 * up: rather above than below. spots: other places than around the ball. star: its sun. A plate next to that sun is right too. both: but not if you choose between two worlds of this sun: then only a line says which of them it means. alone: nobody mixes it up with another world of its sun, as with Earth. Its name may stand at that sun, or at your ship if you are there. rival: no plate of another thing may stand nearer to it. near: how far away its words may stand at most. ring: how far a ring reaches to the sides. flat: how high it is, as a part of how wide it is. at: your ship stands at this one. Other names keep away from it, if they can.
 */
export interface Named { id: string; x: number; y: number; r: number; w: number; h: number; small?: { w: number; h: number } | null; first: number; need?: 'always' | 'try' | false; up?: boolean; spots?: Box[]; star?: string; both?: boolean; alone?: boolean; rival?: boolean; near?: number; ring?: number; flat?: number; at?: string }
/** Where a plate stands. small: it is the one with fewer words. bare: it stands right next to the sun of its world, so it needs no line. tied: it needs a line, however near it is. */
export type Tag = Box & { small?: boolean; bare?: boolean; tied?: boolean }
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
/** How far it is from the edge of a ball to a box. */
const apart = ({ x, y, r, flat = 1 }: Point & { r: number; flat?: number }, b: Box) => { const u = fit(x, b.x, b.x + b.w) - x, v = fit(y, b.y, b.y + b.h) - y, d = Math.hypot(u, v); return d && Math.max(0, d - r / Math.hypot(u / d, v / d / flat)) }
/** Does a line go through a box? */
export function through([p, q]: [Point, Point], b: Box): boolean {
  let [from, to] = [0, 1]
  for (const [a, d, least, most] of [[p.x, q.x - p.x, b.x, b.x + b.w], [p.y, q.y - p.y, b.y, b.y + b.h]]) {
    if (Math.abs(d) < 1e-9) { if (a < least || a > most) return false; continue }
    const [u, v] = [(least - a) / d, (most - a) / d]
    from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v))
  }
  return from < to
}
const turned = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
/** Do two lines cross? */
export const crossed = ([a, b]: [Point, Point], [c, d]: [Point, Point]) => turned(a, b, c) * turned(a, b, d) < 0 && turned(c, d, a) * turned(c, d, b) < 0
/**
 * A place for every plate, where it touches no other plate and covers nothing that counts. It stands nearer to its own ball than to any other, and the line between the two goes through nothing else. One that finds no such place is left out, unless it is needed.
 * keep: what nothing may cover. soft: what a plate covers only if there is no better place.
 */
export function names(all: readonly Named[], area: Box, gap: number, keep: readonly Box[] = [], soft: readonly Box[] = []): Map<string, Tag> {
  let best: ReturnType<typeof placed> | null = null, order = all.filter((n) => n.w).sort((a, b) => a.first - b.first), few = false
  const two = order.filter((n) => n.need === 'always' && n.small)
  for (let i = 0; i < 5; i++) { // somebody who needs a place and finds only a bad one may choose before the others. If that does not help, every plate is a small one
    const go = () => placed(all, order, area, i > 2 ? gap * 0.4 : gap, keep, soft, (n) => !!n.small && (i > 2 || (few && n.need === 'always')), gap / 0.35)
    let now = go()
    if (!few && new Set(two.map((n) => !!now.out.get(n.id)?.small)).size > 1) { few = true; now = go() } // two worlds between which you choose say equally much
    if (!best || now.bad < best.bad) best = now
    if (!now.poor.length) break
    const late = now.poor.at(-1) // whoever came last had the least room. One after the other, so that every try is a new one
    order = [...order.filter((n) => n.id === late), ...order.filter((n) => n.id !== late)]
  }
  return best!.out
}
/** One try, in this order. less: whose plate is a small one from the start. bad: how bad its places are. poor: who got a bad one. */
function placed(all: readonly Named[], order: readonly Named[], area: Box, gap: number, keep: readonly Box[], soft: readonly Box[], less: (n: Named) => boolean, rem: number): { out: Map<string, Tag>; bad: number; poor: string[] } {
  const poor: string[] = []
  let sorrow = 0
  const out = new Map<string, Tag>(), lines: [Point, Point][] = [], round = all.filter((n) => n.r > 0), square = (n: Named): Box[] => [{ x: n.x - n.r, y: n.y - n.r * (n.flat ?? 1), w: 2 * n.r, h: 2 * n.r * (n.flat ?? 1) }, ...(n.ring ? [{ x: n.x - n.ring, y: n.y - n.r * 0.72, w: 2 * n.ring, h: 1.44 * n.r }] : [])], balls = round.flatMap(square)
  const sum = (list: Iterable<Box>, p: Box) => { let s = 0; for (const o of list) s += overlap(p, o); return s }
  for (const n of order) {
    const others = round.filter((o) => o.id !== n.id), walls = [...others.flatMap(square), ...keep], own = round.find((o) => o.id === n.star), rivals = others.filter((o) => o.rival && o !== own && o.at === undefined), ship = others.find((o) => o.at !== undefined && o.at !== n.id)
    const bare = (p: Box) => !!own && !own.w && !n.both && (n.need === 'always' || n.alone) && (apart(own, p) < 0.9 * rem + own.r * 0.5 || (!!n.alone && others.some((o) => o.at === n.id && apart(o, p) < 0.9 * rem))), named = others.filter((o) => o.at === undefined && (o.rival || o.w || o === own)), tie = (p: Box) => (n.r && !bare(p) ? leash(n, p, rem) : null)
    /** How many of the rules it breaks. Nothing is worse than words on other words. An eighth of your ship weighs a little more than one rule. */
    const wrong = (p: Box) => {
      if (!n.r) return lines.filter((x) => through(x, p)).length
      const line = tie(p), d = Math.min(apart(n, p), own && !n.both ? apart(own, p) : Infinity)
      let bad = lines.filter((x) => through(x, p)).length + (overlap(p, area) < p.w * p.h - 1 ? 3 : 0) + (n.near !== undefined && apart(n, p) > n.near ? 1 : 0)
      if (n.star !== undefined || n.rival) for (const o of rivals) if (apart(o, p) <= (bare(p) && !n.alone ? 2 * d + rem : d)) bad++
      for (const b of round.filter((o) => o === n || o.rival || o.need).flatMap(square)) if (overlap(b, p) > 0) bad += 2
      for (const b of out.values()) if (overlap(b, p) > 0) bad += 30
      for (const b of keep) if (overlap(b, p) > 0) bad += (12 * overlap(b, p)) / (b.w * b.h)
      if (line) { for (const b of walls) if (through(line, b)) bad++; for (const b of out.values()) if (through(line, b)) bad++; for (const x of lines) if (crossed(x, line)) bad++ }
      return bad
    }
    const around = ({ w, h }: { w: number; h: number }) => {
      const places: Box[] = [], side = Math.max(n.r, n.ring ?? 0) - n.r
      for (const far of [1, 2.2, 4]) {
        const d = n.r + gap * far, mid = { x: n.x - w / 2, y: n.y - h / 2 }, slope = d * 0.72, up = [mid.x, n.y - d - h], down = [mid.x, n.y + d]
        for (const [x, y] of [n.up ? up : down, n.up ? down : up, [n.x + d + side, mid.y], [n.x - d - side - w, mid.y], [n.x + slope + side, n.y + slope * 0.7], [n.x - slope - side - w, n.y + slope * 0.7], [n.x + slope + side, n.y - slope * 0.7 - h], [n.x - slope - side - w, n.y - slope * 0.7 - h]]) places.push({ x, y, w, h })
      }
      const here = places.map((p) => ({ ...p, x: fit(p.x, area.x, area.x + area.w - w), y: fit(p.y, area.y, area.y + area.h - h) }))
      return [...places.filter((p, i) => p.x === here[i].x && p.y === here[i].y), ...here] // nothing leaves the map, or it would slide behind a panel
    }
    const cost = (p: Box) => p.w * p.h - overlap(p, area) + 4 * sum(out.values(), { x: p.x - gap, y: p.y - gap, w: p.w + 2 * gap, h: p.h + 2 * gap }) + 3 * sum(keep, p) + 4 * sum(balls, p)
    const rank = (list: Box[], far = 0) => list.reduce<{ p: Box; hard: number; odd: boolean; c: number } | null>((best, p, i) => {
      const odd = !!ship && apart(ship, p) <= Math.min(apart(n, p), bare(p) ? apart(own!, p) : Infinity) && !tie(p) // it looks like the name of your ship
      const hard = cost(p), c = hard + (odd ? 3e3 : 0) + (hard < 1 ? 0 : 1e4) + 0.4 * sum(soft, p) + (n.both && apart(own!, p) <= apart(n, p) ? 300 : 0) + (n.star !== undefined || n.rival ? 0 : 300 * rivals.filter((o) => apart(o, p) <= apart(n, p)).length) + (far ? far * Math.hypot(p.x + p.w / 2 - n.x, p.y + p.h / 2 - n.y) : i * 2)
      if (best && best.c <= c) return best // it is worse already: do not look any closer
      const bad = wrong(p)
      return !best || c + bad * 2e4 < best.c ? { p, hard: hard + bad * 2e4, odd, c: c + bad * 2e4 } : best
    }, null)
    let little = less(n), best = rank(n.spots ?? around(little ? n.small! : n))
    if (best && (best.hard >= 1 || best.odd) && n.small && !little) { const b = rank(around(n.small)); if (b && b.c < best.c) { best = b; little = true } }
    if (n.need && best && (best.hard >= 1 || best.odd)) { // look everywhere
      const step = rem * 0.42, { w, h } = n.small ?? n, grid: Box[] = []
      for (let y = area.y; y <= area.y + area.h - h; y += step) for (let x = area.x; x <= area.x + area.w - w; x += step) grid.push({ x, y, w, h })
      const free = rank(grid, 0.6)
      if (free && free.c < best.c) { best = free; little = !!n.small }
    }
    if (n.need && best && best.hard >= 1) { sorrow += n.need === 'always' ? 1e6 + best.hard : 2.2e4; poor.push(n.id) } else if (little) sorrow += 1e3
    if (!best || (best.hard >= 1 && n.need !== 'always')) continue
    const free = bare(best.p), tied = n.need === 'always' && !free && named.some((o) => apart(o, best!.p) <= apart(n, best!.p)), tag: Tag = little || free || tied ? { ...best.p, small: little, bare: free, tied } : best.p, line = n.r ? leash(n, tag, rem) : null
    out.set(n.id, tag)
    if (line) lines.push(line)
  }
  return { out, bad: sorrow, poor }
}

/** A thin line from a thing to its name, for a name that could not stay next to it. */
export function leash(p: Point & { r: number }, b: Tag, rem: number): [Point, Point] | null {
  const to = { x: fit(p.x, b.x, b.x + b.w), y: fit(p.y, b.y, b.y + b.h) }, d = far(p, to), k = (p.r + 0.15 * rem) / d
  return b.bare || d - p.r < (b.tied ? 0.2 : 0.9) * rem ? null : [{ x: mix(p.x, to.x, k), y: mix(p.y, to.y, k) }, to]
}

/** Everything about the map that the page and the stage both need, in pixels of the window. */
export interface Chart {
  system: System; shot: Shot; pose: Pose; area: Box; rem: number
  worlds: { world: World; x: number; y: number; r: number; tag: Tag | null }[] // tag: where its name plate stands
  suns: { sun: SunSpot; x: number; y: number; r: number; tag: Tag | null }[] // r: of its bright body
  hole: { x: number; y: number; r: number; tag: Tag | null } | null
  edge: { tag: Box; turn: number } | null // its name lies along the line. turn: how much, in degrees. tag: the box around it
  home: { x: number; y: number; r: number; turn: number; steps: number; of?: string }[]
  ship: Box | null // null: it is not on the map, because you are on it
}
/** wide: of the whole window. taken: where no name may be. */
export function chart(s: System, shot: Shot, area: Box, rem: number, size: Plates, wide = area.w, taken: readonly Box[] = []): Chart {
  const c = pose(s, shot, area, rem, size), k = small(area, rem), way = s.ways.find((w) => w.on), t = gone(s), inside = (p: Point, r = 0) => p.x > area.x - r && p.x < area.x + area.w + r && p.y > area.y - r && p.y < area.y + area.h + r
  const own = shot === 'ship' ? new Set([last(s).id, way?.to?.id]) : new Set() // from your ship, these are not small balls
  const near = new Set([s.star, way?.to?.star]), worlds = s.worlds.filter((w) => shot !== 'ship' || (near.has(w.star) && !own.has(w.id))).flatMap((world) => { const p = project(world, c); return shot === 'ship' && (p.behind || !inside(p)) ? [] : [{ world, x: p.x, y: p.y, r: ball(world, p, shot, rem, k) }] })
  const [one, two] = worlds.filter((w) => w.world.role === 'next'), apart = two ? Math.hypot(one.x - two.x, one.y - two.y) : 0
  if (two && one.r + two.r > apart * 0.94) { const f = (apart * 0.94) / (one.r + two.r); one.r *= f; two.r *= f } // you can always tell them apart
  const suns = s.suns.flatMap((sun) => {
    const at = shot === 'ship' ? stand(s, sun.id, area, rem, t) : null, body = BODY[sun.sun ?? 'ours'], p = project(sun, c)
    return at ? [{ sun, x: at.x, y: at.y, r: at.size * body }] : shot === 'ship' && (p.behind || !inside(p) || s.over) ? [] : [{ sun, x: p.x, y: p.y, r: sunSize(sun, p, shot, rem, k) * (sun.sun || sun.role === 'ours' ? body : 1) }]
  })
  const past = shot === 'ship' && way?.hole && s.hole ? pass(area, t) : null, q = s.hole && project(s.hole, c), hole = past ? { x: past.x, y: past.y, r: past.size } : q && (shot !== 'ship') ? { x: q.x, y: q.y, r: holeSize(q, shot, rem, k) } : null
  const spot = shot === 'ship' ? null : shipSpot(s, c, shot, area, rem, s.turn), ship = spot && { x: spot.x - spot.w / 2, y: spot.y - spot.w * TALL, w: spot.w, h: 2 * spot.w * TALL }
  const home = s.home.map((f) => { const p = project(f.at, c); return { x: p.x, y: p.y, r: (shot === 'ship' ? 0.65 : 0.85) * rem, turn: f.turn, steps: f.steps, of: f.of } })
  const goal = shot === 'ship' && way?.to && t > 0.34 && t < 1 ? way.to : null, rock = goal?.look.ground === 'stone', big = goal && below(area, wide, t, true, rock) // the world where you will land comes nearer
  const lost = (w: { world: World; x: number; y: number }) => !!hole && w.world.role !== 'next' && w.world.role !== 'here' && Math.hypot((w.x - hole.x) / 4.4, (w.y - hole.y) / (past ? 2.9 : 1.9)) < hole.r // in front of the black hole or behind it: a name there would be the name of the hole
  const flying = !s.worlds.some((w) => w.role === 'here'), px = (b: Size | null) => ({ w: (b?.w ?? 0) * rem, h: (b?.h ?? 0) * rem, small: b?.small ? { w: b.small.w * rem, h: b.small.h * rem } : null })
  const FIRST: Record<Role | 'ours', number> = { next: 0, here: 2, been: 4, ours: 4.5, passed: 6, dark: 9 }
  const covered = (p: Point) => taken.some((b) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) // your ship hides it, so a name would look like the name of a room
  const same = !!two && one.world.star === two.world.star // both choices are worlds of the sun where you are
  const dim = worlds.filter((w) => shot !== 'ship' && w.world.role === 'dark') // on a map a name may cover a world that nobody has seen, if there is no better place
  const all: Named[] = worlds.filter((w) => !dim.includes(w)).map(({ world, x, y, r }) => { // first the two that you can choose, then your own people
    const b = lost({ world, x, y }) || covered({ x, y }) ? null : size.world(world, shot), mine = shot !== 'ship' && !!world.mark && world.mark !== 'dead'
    return { id: world.id, x, y, r, ...px(b), first: (mine && world.role !== 'next' ? 0.5 : FIRST[world.role]) + (world.on ? 0 : 0.1), need: !!b && (world.role === 'next' ? 'always' : (mine || !world.stop) && shot === 'suns' && 'try'), star: shot === 'suns' ? world.star : '', both: shot === 'suns' && same && world.role === 'next', alone: !world.stop, rival: world.role === 'next' || world.role === 'here' || !world.stop || shot === 'ship', ...(shot === 'ship' ? { near: 3.4 * rem } : {}), ...(world.look.ring ? { ring: r * RING } : {}) }
  })
  for (const { sun, x, y, r } of suns) { const b = size.sun(sun, shot); all.push({ id: sun.id, x, y, r, ...px(b), first: FIRST[sun.role] + 1, need: !!b && sun.role === 'next' && 'always', up: true, rival: !!sun.sun || sun.role === 'ours', ...(sun.sun === 'young' ? { flat: Math.max(0.36, Math.sin(c.pitch)) } : {}) }) } // the disc of a young one is flat
  const you = ship && (shot === 'suns' ? { ...ship, y: ship.y - MARK * rem, h: ship.h + MARK * rem } : ship) // with the mark above it
  if (you && !flying) all.push({ id: 'ship', x: you.x + you.w / 2, y: you.y + you.h / 2, r: Math.max(you.w, you.h) / 2, w: 0, h: 0, first: 9, flat: 0.5, at: last(s).id }) // no name that stands next to it may belong to another thing
  if (hole && shot !== 'ship') all.push({ id: 'hole', x: hole.x, y: hole.y, r: hole.r * 2, ...px(size.hole), first: 0.8, need: 'try', near: 7 * rem })
  if (goal && big) {
    const b = px(size.world(goal, shot)), gap = 0.5 * rem
    worlds.push({ world: goal, x: big.x, y: big.y, r: big.size })
    all.push({ id: goal.id, x: big.x, y: big.y, r: 0, ...b, first: 0, spots: Array.from({ length: 23 }, (_, i) => 105 + (i % 2 ? 4 : -4) * i).map((a) => { const [c, d] = [Math.cos(rad(a)), Math.sin(rad(a))], out = big.size + gap; return { x: big.x + c * out + (b.w * (c - 1)) / 2, y: big.y - d * out - (b.h * (d + 1)) / 2, ...b } }) })
  }
  const slope = new Map<Box, number>()
  if (shot === 'suns' || (shot === 'sun' && s.at === LAST)) { // its name follows the dashed line, as far as possible from every sun: it is not the name of one of them
    const b = px(size.edge ?? { w: 6.6, h: 1.3 }), line = s.edge.map((p) => project(p, c)), things = [...suns, ...worlds, ...(hole ? [hole] : [])], spots: { box: Box; near: number }[] = []
    for (let i = 3; i < line.length - 3; i++) for (const side of [1, -1]) {
      const p = line[i], q = [line[i - 2], line[i + 2]], n = Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y) || 1, [u, v] = [(q[1].x - q[0].x) / n, (q[1].y - q[0].y) / n], out = side * (b.h / 2 + 0.3 * rem), at = { x: p.x - v * out, y: p.y + u * out }
      const w = Math.abs(u) * b.w + Math.abs(v) * b.h, h = Math.abs(v) * b.w + Math.abs(u) * b.h, box = { x: at.x - w / 2, y: at.y - h / 2, w, h }, near = Math.min(...things.map((x) => far(x, at) - x.r))
      if (near < 3.4 * rem + b.w / 2 || q.some((x) => x.behind)) continue
      let turn = (Math.atan2(v, u) * 180) / Math.PI
      if (turn > 90) turn -= 180
      if (turn <= -90) turn += 180
      slope.set(box, turn)
      spots.push({ box, near })
    }
    all.push({ id: 'edge', x: 0, y: 0, r: 0, ...b, first: 5, spots: spots.sort((a, z) => z.near - a.near).map((x) => x.box) })
  }
  const square = (p: Point, r: number): Box => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }), dots = shot === 'ship' ? [] : s.ways.flatMap((w) => Array.from({ length: Math.max(0, w.end - w.from - 1) }, (_, i) => square(project(along(w, w.from + i + 1), c), 0.55 * rem)))
  const inner = { x: area.x + 0.4 * rem, y: area.y + 0.3 * rem, w: area.w - 0.8 * rem, h: area.h - 0.6 * rem }
  const tags = names(all.map((n) => (n.w && (n.spots || inside(n, n.r)) ? n : { ...n, w: 0 })), inner, 0.35 * rem, [...(you && !flying ? [you] : []), ...(big ? [square(big, big.size * 0.82)] : []), ...taken], [...dots, ...(you && flying ? [you] : []), ...(shot === 'suns' ? suns.map((x) => square(x, x.r * 1.5)) : []), ...dim.map((w) => square(w, w.r)), ...home.map((p) => square(p, p.r))])
  const edge = tags.get('edge')
  return {
    system: s, shot, pose: c, area, rem, home, ship, worlds: worlds.map((x) => ({ ...x, tag: tags.get(x.world.id) ?? null })), suns: suns.map((x) => ({ ...x, tag: tags.get(x.sun.id) ?? null })),
    hole: hole && { ...hole, tag: tags.get('hole') ?? null }, edge: edge ? { tag: edge, turn: slope.get(edge)! } : null,
  }
}

/** The small map in the corner: flat, from above, in a box of w x h. The run goes to the right, or up if the box is higher than wide. */
export function mini(s: System, w: number, h: number): { suns: (Point & { sun: Sun | null; role: SunSpot['role']; on: boolean })[]; flown: Point[]; ways: { from: Point; to: Point; on: boolean; hole: boolean }[]; ship: Point; edge: Point[] } {
  const wide = w >= h, [long, broad] = wide ? [w, h] : [h, w], pad = Math.min(long, broad) * 0.12, [x0, x1, y1] = [-1.6, EDGE + 0.4, 6.2]
  const at = (p: Point): Point => { const a = pad + ((p.x - x0) / (x1 - x0)) * (long - 2 * pad), b = broad / 2 - (p.y / y1) * (broad / 2 - pad); return wide ? { x: a, y: b } : { x: b, y: h - a } }
  const some = (list: Point[]) => list.filter((_, i) => i % 6 === 0).map(at), way = s.ways.find((x) => x.on), cut = way ? Math.round(gone(s) * (way.path.length - 1)) : 0
  const flown = [...(s.trail.length ? s.trail.flatMap((x) => some(x.path)) : [at(s.worlds[0])]), ...(way && cut ? [...some(way.path.slice(0, cut + 1)), at(way.path[cut])] : [])]
  return { suns: s.suns.map((x) => ({ ...at(x), sun: x.sun, role: x.role, on: x.on })), flown, ways: s.ways.map((x) => ({ from: at(x.path[0]), to: at(x.path.at(-1)!), on: x.on, hole: x.hole })), ship: at(shipAt(s, s.turn)), edge: s.edge.filter((_, i) => i % 5 === 0).map(at) }
}
