/**
 * The system as a place: a sun, the orbits around it, and all worlds of this run. It needs no browser, so the tests can measure it.
 * Distance is time: the orbit where you land on turn 14 lies as far out as 14 turns fly. The two worlds that you can choose between lie on one orbit, because both flights are equally long.
 * Nothing here is a rule. Where a world lies on its orbit says nothing about it.
 */
import type { Glimpse, View } from '../rules/view.ts'
import { dice, type Offer } from '../rules/world.ts'
import { DARK, lookOf, type Look } from './art.ts'

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }
/** A world that you did not choose, as you knew it when you left for the other one. */
export type Passed = Glimpse & { side: 0 | 1 }
/** here: you are there. next: you could fly there now, or you are on your way. been: you were there. passed: you flew past. dark: nobody has seen it yet. */
export type Role = 'here' | 'next' | 'been' | 'passed' | 'dark'
/** side: 0 is the left one of the two. on: you have chosen it. lamp: how brightly your people light it. */
export interface World extends Point { id: string; stop: number; side: 0 | 1; role: Role; name: string; look: Look; turn: number; lamp: number; mark: 'strong' | 'struggling' | 'dead' | null; on: boolean; offer: Offer | null }
/** The way from where you are, or where you started, to a world or to the edge. */
export interface Way { to: World | null; side: 0 | 1; on: boolean; from: { turn: number; angle: number }; end: { turn: number; angle: number } }
export interface System {
  seed: number
  turn: number // where the ship is
  at: number // the last world where you were. 0 is Earth
  angle: number // where that stop lies, seen from the sun
  worlds: World[]
  orbits: { turn: number; r: number; kind: 'been' | 'next' | 'far' | 'edge' }[] // Earth first, then every landing, then the edge
  ways: Way[]
  trail: Way[] // the way that you have flown: from Earth to the first world, and on to the last one
  home: { from: Point; at: Point; turn: number; steps: number; of?: string }[] // what flies home, and when it is there
}

const rad = (degrees: number) => (degrees * Math.PI) / 180
/** How far from the sun you are on this turn. Earth is 1. */
export const orbit = (turn: number) => 1 + (turn - 1) * 0.115
const round = (r: number, angle: number): Point => ({ x: r * Math.cos(angle), y: r * Math.sin(angle) })
const LAMP = { strong: 1, struggling: 0.55, dead: 0 }
/** The next stop lies so many degrees further around the sun, and its two worlds a little before and a little behind that. */
const [STEP, SPREAD] = [54, 17]

/** Where everything is now. passed: the worlds that you did not choose, by stop. */
export function system(v: View, passed: readonly (Passed | undefined)[]): System {
  const at = v.visited.length - 1, from = v.places[at], to = v.places[at + 1] ?? null, worlds: World[] = []
  let far = rad(dice(v.seed, 'orbit')() * 360)
  const middle = v.places.map((_, i) => (i ? (far += rad(STEP - 4 + dice(v.seed, `orbit ${i}`)() * 8)) : far))
  const angle = (stop: number, side: 0 | 1) => middle[stop] + (stop ? (side ? 1 : -1) * rad(SPREAD - 2 + dice(v.seed, `apart ${stop}`)() * 4) : 0)
  const add = (stop: number, side: 0 | 1, role: Role, w: { name: string; traits: readonly (boolean | null)[]; offer?: Offer | null } | null, on = false) => {
    const c = w && role !== 'passed' && role !== 'next' ? v.colonies.find((x) => x.stop === stop) ?? null : null
    worlds.push({ id: `${stop}-${side}`, stop, side, role, name: w?.name ?? '', look: w ? lookOf(v.seed, w.name, w.traits) : DARK, turn: v.places[stop].turn, lamp: !stop ? 1 : c ? LAMP[c.state] : 0, mark: c?.state ?? null, on, offer: role === 'next' ? w?.offer ?? null : null, ...round(orbit(v.places[stop].turn), angle(stop, side)) })
  }
  const sideOf = (stop: number) => (passed[stop] ? 1 - passed[stop].side : 0) as 0 | 1
  v.visited.forEach((w, i) => {
    add(i, sideOf(i), i === at && !!v.stop ? 'here' : 'been', w)
    if (i && passed[i]) add(i, passed[i].side, 'passed', passed[i])
  })
  const next = v.stop?.next?.worlds ?? null, away = v.flight?.world ?? null
  if (next) for (const side of [0, 1] as const) add(at + 1, side, 'next', next[side], v.stop!.route === side)
  if (away) { add(at + 1, sideOf(at + 1), 'next', away, true); if (passed[at + 1]) add(at + 1, passed[at + 1]!.side, 'passed', passed[at + 1]!) }
  v.places.forEach((p, i) => { if (p.kind === 'world' && !worlds.some((w) => w.stop === i)) for (const side of [0, 1] as const) add(i, side, 'dark', null) })

  const start = { turn: from.turn, angle: angle(at, sideOf(at)) }, ahead = worlds.filter((w) => w.stop === at + 1 && w.role === 'next')
  const ways: Way[] = !to ? [] : ahead.length ? ahead.map((w) => ({ to: w, side: w.side, on: w.on, from: start, end: { turn: w.turn, angle: angle(w.stop, w.side) } })) : [{ to: null, side: 0, on: true, from: start, end: { turn: to.turn, angle: middle[at + 1] } }]
  const trail = v.visited.slice(1).map((_, i): Way => ({ to: null, side: 0, on: true, from: { turn: v.places[i].turn, angle: angle(i, sideOf(i)) }, end: { turn: v.places[i + 1].turn, angle: angle(i + 1, sideOf(i + 1)) } }))
  const turn = v.stop ? from.turn : Math.min(v.turn, to?.turn ?? v.turn), here = shipAt({ ways, at, worlds }, turn)
  const home = v.home.flying.map((f) => {
    const stop = v.visited.findLastIndex((_, i) => v.places[i].turn <= f.sent), source = worlds.find((w) => w.role !== 'passed' && (f.of ? w.name === f.of : w.stop === stop)) ?? here
    return { from: { x: source.x, y: source.y }, at: arc(source, worlds[0], Math.max(0, Math.min(1, (v.turn - f.sent + 0.35) / Math.max(1, f.arrives - f.sent)))), turn: f.arrives, steps: f.steps, of: f.of }
  })
  return { seed: v.seed, turn, at, angle: middle[at], worlds, ways, trail, home, orbits: v.places.map((p, i) => ({ turn: p.turn, r: orbit(p.turn), kind: p.kind === 'edge' ? 'edge' : i <= at ? 'been' : i === at + 1 ? 'next' : 'far' })) }
}
/** A place on a way. turn: also between two turns. */
export function along(w: Way, turn: number): Point {
  const t = Math.max(0, Math.min(1, (turn - w.from.turn) / (w.end.turn - w.from.turn)))
  return round(orbit(w.from.turn + t * (w.end.turn - w.from.turn)), w.from.angle + t * (w.end.angle - w.from.angle))
}
/** Where the ship is on this turn: at its last world, or on the way that you have chosen. */
export function shipAt(s: Pick<System, 'ways' | 'at' | 'worlds'>, turn: number): Point {
  const way = s.ways.find((w) => w.on)
  return way ? along(way, turn) : s.worlds.find((w) => w.stop === s.at && w.role !== 'passed')!
}
/** A place on the way home: around the sun, and never through it. */
export function arc(a: Point, b: Point, t: number): Point {
  const ra = Math.hypot(a.x, a.y), rb = Math.hypot(b.x, b.y), from = Math.atan2(a.y, a.x)
  return round(ra + (rb - ra) * t, from + shortest(Math.atan2(b.y, b.x) - from) * t)
}
function shortest(angle: number): number { const a = angle % (2 * Math.PI); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a }

// ---------------------------------------------------------------------------------------------- the camera
/** x and y: the place on the plane that it looks at, and px, py is where that place lies on the page. yaw: which way it looks. pitch: how steeply down. far: how far away it is. lens: in pixels. */
export interface Pose { x: number; y: number; yaw: number; pitch: number; far: number; px: number; py: number; lens: number }
/** size: pixels for one unit there. deep: how far from the camera. */
export interface Seen { x: number; y: number; size: number; deep: number }
export function project(p: Point, c: Pose): Seen {
  const dx = p.x - c.x, dy = p.y - c.y, right = dx * Math.cos(c.yaw) + dy * Math.sin(c.yaw), away = dy * Math.cos(c.yaw) - dx * Math.sin(c.yaw)
  const deep = Math.max(0.05, c.far + away * Math.cos(c.pitch)), size = c.lens / deep
  return { x: c.px + right * size, y: c.py - away * Math.sin(c.pitch) * size, size, deep }
}
/** From where the light of the sun comes, for a ball at this place: to the right, up, and towards you. A little of it always comes from your side, so that you can see what kind of world it is. */
export function sunlight(p: Point, c: Pose, soft = 0.42): [number, number, number] {
  const n = Math.max(0.001, Math.hypot(p.x, p.y)), dx = -p.x / n, dy = -p.y / n, right = dx * Math.cos(c.yaw) + dy * Math.sin(c.yaw), away = dy * Math.cos(c.yaw) - dx * Math.sin(c.yaw)
  const d = [right, away * Math.sin(c.pitch), Math.max(soft, -away * Math.cos(c.pitch))], k = Math.hypot(...d)
  return [d[0] / k, d[1] / k, d[2] / k]
}
/** Between two poses. t: 0 to 1. What is far away and what is near change equally fast. */
export function between(a: Pose, b: Pose, t: number): Pose {
  if (t >= 1) return b
  const mix = (x: number, y: number) => x + (y - x) * t, slow = (x: number, y: number) => Math.exp(mix(Math.log(x), Math.log(y)))
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), yaw: a.yaw + shortest(b.yaw - a.yaw) * t, pitch: mix(a.pitch, b.pitch), far: slow(a.far, b.far), px: mix(a.px, b.px), py: mix(a.py, b.py), lens: slow(a.lens, b.lens) }
}
/** What must be in the picture: a place, and how many pixels it needs on each side. */
type Must = Point & { left: number; right: number; up: number; down: number }
/** The nearest camera that has all of them in this part of the page. */
function frame(all: Must[], yaw: number, pitch: number, area: Box): Pose {
  let c: Pose = { x: 0, y: 0, yaw, pitch, far: 9, px: area.x + area.w / 2, py: area.y + area.h / 2, lens: Math.max(area.w, area.h) * 1.5 }
  for (let i = 0; i < 30; i++) {
    const p = all.map((m) => ({ m, ...project(m, c) })), left = Math.min(...p.map((q) => q.x - q.m.left)), right = Math.max(...p.map((q) => q.x + q.m.right)), top = Math.min(...p.map((q) => q.y - q.m.up)), low = Math.max(...p.map((q) => q.y + q.m.down))
    const size = c.lens / c.far, dx = ((left + right) / 2 - c.px) / size, dy = (c.py - (top + low) / 2) / size / Math.sin(pitch), over = Math.max((right - left) / area.w, (low - top) / area.h)
    c = { ...c, x: c.x + (dx * Math.cos(yaw) - dy * Math.sin(yaw)) * 0.8, y: c.y + (dx * Math.sin(yaw) + dy * Math.cos(yaw)) * 0.8, far: Math.max(1.2, c.far * (1 + (over - 1) * 0.8)) }
  }
  return c
}

/** ship: you look at your ship, and past it back to the sun. flight: from where you are to where you can go. all: everything, up to the edge. */
export type Shot = 'ship' | 'flight' | 'all'
export const SHOTS: Shot[] = ['ship', 'flight', 'all']
/** area: the free part of the page. In the shot of the ship it is only a band above it. rem: the size of the words there. */
export function pose(s: System, shot: Shot, area: Box, rem: number): Pose {
  const wide = area.w > area.h * 1.4, must = (p: Point, x: number, up: number, down = up): Must => ({ x: p.x, y: p.y, left: x * rem, right: x * rem, up: up * rem, down: down * rem })
  if (shot === 'ship') { // from behind the ship, looking home
    const p = shipAt(s, s.turn)
    return { x: 0, y: 0, yaw: Math.atan2(p.y, p.x) + rad(90), pitch: rad(8.5), far: Math.hypot(p.x, p.y) + 1.25, px: area.x + area.w * 0.46, py: area.y + area.h * 0.44, lens: area.w * 0.46 }
  }
  if (shot === 'flight') { // the frame stays the same from the choice to the landing
    const next = s.worlds.filter((w) => w.stop === s.at + 1), ends: Point[] = next.length ? next : s.ways.map((w) => along(w, w.end.turn))
    return frame([must({ x: 0, y: 0 }, 1, 1), must(s.worlds.find((w) => w.stop === s.at && w.role !== 'passed')!, 4.2, 5.6, 4.4), ...ends.map((p) => must(p, 5.8, 4.4, 5.4))], s.angle + rad(79), rad(wide ? 38 : 50), area)
  }
  const r = s.orbits.at(-1)!.r + 0.28
  return frame(Array.from({ length: 12 }, (_, i) => must(round(r, (i * Math.PI) / 6), 0.5, 0.5)), s.angle + rad(79), rad(wide ? 40 : 52), area)
}

const fit = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n))
/** How big a world is on the page, in pixels: what counts now is big, wherever it is. */
export function ball(w: Pick<World, 'role' | 'stop' | 'look'>, seen: Seen, shot: Shot, rem: number): number {
  const [real, least, most] = shot === 'ship' ? [0.085, 0.52, 1.15]
    : shot === 'all' ? (w.role === 'next' || w.role === 'here' ? [0.16, 1.05, 1.5] : w.role === 'been' ? [0.14, 0.85, 1.3] : [0.1, w.role === 'dark' ? 0.68 : 0.6, 0.9])
    : w.role === 'next' ? [0.3, 2.5, 3.5] : w.role === 'here' ? [0.3, 2, 2.8] : w.role === 'been' ? [0.17, 1, 2] : [0.12, 0.65, 1.2]
  return fit(real * seen.size, least * rem, most * rem) * w.look.size
}
export const sunSize = (seen: Seen, shot: Shot, rem: number) => (shot === 'ship' ? fit(0.1 * seen.size, 0.5 * rem, 0.95 * rem) : shot === 'all' ? fit(0.22 * seen.size, 0.85 * rem, 1.6 * rem) : fit(0.22 * seen.size, 1.1 * rem, 2.8 * rem))
/** Where the ship flies on the map, and how wide it is. At a world it hovers above it. turn: also between two turns. */
export function shipSpot(s: System, c: Pose, shot: Shot, rem: number, turn: number): Seen & { w: number } {
  const seen = project(shipAt(s, turn), c), way = s.ways.find((w) => w.on), w = (shot === 'all' ? 3 : 5.6) * rem, last = s.worlds.find((x) => x.stop === s.at && x.role !== 'passed')!
  const over = (world: World, near: number) => (near > 0 ? near * (ball(world, project(world, c), shot, rem) + w * 0.32) : 0)
  const up = over(last, way ? fit(1 - (turn - way.from.turn) / 2.2, 0, 1) : 1) + (way?.to ? over(way.to, fit(1 - (way.end.turn - turn) / 2.2, 0, 1)) : 0)
  return { ...seen, y: seen.y - up, w }
}

// ---------------------------------------------------------------------------------------------- the names next to them
/** A thing on the page that needs a place for its words. first: the smaller, the sooner it gets its place. w and h: of its words, in pixels. spots: other places than around the ball. */
export interface Named { id: string; x: number; y: number; r: number; w: number; h: number; first: number; need?: boolean; spots?: Box[] }
export const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
/** A place for every name, where it covers no other name and no world. A name that finds none is left out, unless it is needed. keep: what nothing may cover. soft: what a name covers only if there is no better place. */
export function names(all: readonly Named[], area: Box, gap: number, keep: readonly Box[] = [], soft: readonly Box[] = []): Map<string, Box> {
  const out = new Map<string, Box>(), balls = all.filter((n) => n.r > 0).map((n) => ({ x: n.x - n.r, y: n.y - n.r, w: 2 * n.r, h: 2 * n.r }))
  for (const n of [...all].sort((a, b) => a.first - b.first)) {
    const places: Box[] = [...(n.spots ?? [])]
    if (!n.spots) for (const far of [1, 2.2, 4]) {
      const d = n.r + gap * far, mid = { x: n.x - n.w / 2, y: n.y - n.h / 2 }, slope = d * 0.72
      for (const [x, y] of [[mid.x, n.y + d], [n.x + d, mid.y], [mid.x, n.y - d - n.h], [n.x - d - n.w, mid.y], [n.x + slope, n.y + slope * 0.7], [n.x - slope - n.w, n.y + slope * 0.7], [n.x + slope, n.y - slope * 0.7 - n.h], [n.x - slope - n.w, n.y - slope * 0.7 - n.h]]) places.push({ x, y, w: n.w, h: n.h })
    }
    if (n.need) for (const p of [...places]) places.push({ ...p, x: fit(p.x, area.x, area.x + area.w - p.w), y: fit(p.y, area.y, area.y + area.h - p.h) })
    const sum = (list: readonly Box[], p: Box) => list.reduce((s, o) => s + overlap(p, o), 0)
    const cost = (p: Box) => p.w * p.h - overlap(p, area) + 3 * sum([...out.values()], p) + 3 * sum(keep, p) + sum(balls, p)
    const best = places.map((p, i) => { const hard = cost(p); return { p, hard, c: hard + 0.4 * sum(soft, p) + i * 2 } }).sort((a, b) => a.c - b.c)[0]
    if (best && (best.hard < 1 || n.need)) out.set(n.id, best.p)
  }
  return out
}

/** Everything about the map that the page and the stage both need, in pixels from the corner of the middle part. */
export interface Chart {
  system: System; shot: Shot; pose: Pose; area: Box; rem: number
  worlds: { world: World; x: number; y: number; r: number; tag: Box | null }[] // tag: where its name stands
  orbits: { turn: number; edge: boolean; tag: Box }[]
  home: { x: number; y: number; r: number; turn: number; steps: number; of?: string }[]
  ship: Box | null // null: it is not on the map, because you are on it
}
/** tag: how big the words of a world are, in rem, or null if it has none. */
export function chart(s: System, shot: Shot, area: Box, rem: number, tag: (w: World, shot: Shot) => { w: number; h: number } | null): Chart {
  const c = pose(s, shot, area, rem), sun = project({ x: 0, y: 0 }, c), glow = sunSize(sun, shot, rem)
  const seen = s.worlds.filter((w) => shot !== 'ship' || w.role === 'been').map((world) => { const p = project(world, c); return { world, x: p.x, y: p.y, r: ball(world, p, shot, rem) } })
  const [one, two] = seen.filter((w) => w.world.role === 'next'), apart = two ? Math.hypot(one.x - two.x, one.y - two.y) : 0
  if (two && one.r + two.r > apart * 0.94) { const k = (apart * 0.94) / (one.r + two.r); one.r *= k; two.r *= k } // you can always tell them apart
  const spot = shot === 'ship' ? null : shipSpot(s, c, shot, rem, s.turn), ship = spot && { x: spot.x - spot.w / 2, y: spot.y - spot.w * 0.36, w: spot.w, h: spot.w * 0.72 }
  const home = s.home.map((f) => { const p = project(f.at, c); return { x: p.x, y: p.y, r: (shot === 'ship' ? 0.65 : 0.85) * rem, turn: f.turn, steps: f.steps, of: f.of } })
  const flying = !s.worlds.some((w) => w.role === 'here')
  const FIRST: Record<Role, number> = { next: 0, here: 1, been: 2, passed: 5, dark: 9 }
  const all: Named[] = seen.map(({ world, x, y, r }) => { const t = tag(world, shot); return { id: world.id, x, y, r, w: (t?.w ?? 0) * rem, h: (t?.h ?? 0) * rem, first: FIRST[world.role] + (world.stop ? 0 : 0.5), need: !!t && world.role === 'next' } })
  if (shot !== 'ship') s.orbits.forEach((o, i) => { // the turn stands on the line itself, as near to the front as it can
    if (o.kind === 'been' || (shot === 'flight' && o.kind === 'far')) return
    const w = (o.kind === 'edge' ? 9.6 : 4.4) * rem, h = 1.4 * rem, spots = Array.from({ length: 60 }, (_, k) => project(round(o.r, c.yaw + rad(-90 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 6)), c)).map((p) => ({ x: p.x - w / 2, y: p.y - h / 2, w, h }))
    all.push({ id: `orbit ${i}`, x: 0, y: 0, r: 0, w, h, first: o.kind === 'next' ? 3 : o.kind === 'edge' ? 3.5 : 4, spots })
  })
  const square = (p: Point, r: number): Box => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }), dots = shot === 'ship' ? [] : s.ways.flatMap((w) => Array.from({ length: w.end.turn - w.from.turn - 1 }, (_, i) => square(project(along(w, w.from.turn + i + 1), c), 0.55 * rem)))
  const inner = { x: area.x + 0.4 * rem, y: area.y, w: area.w - 0.8 * rem, h: area.h - (shot === 'ship' ? 0 : 0.4 * rem) }
  const tags = names(all.filter((n) => n.w), inner, 0.35 * rem, [square(sun, glow * 1.1), ...(ship && !flying ? [ship] : []), ...all.filter((n) => !n.w).map((n) => square(n, n.r))], [...dots, ...home.map((p) => square(p, p.r))]) // during a flight the names stand still, whatever flies past them
  return {
    system: s, shot, pose: c, area, rem, home, ship, worlds: seen.map((x) => ({ ...x, tag: tags.get(x.world.id) ?? null })),
    orbits: s.orbits.flatMap((o, i) => { const t = tags.get(`orbit ${i}`); return t ? [{ turn: o.turn, edge: o.kind === 'edge', tag: t }] : [] }),
  }
}
