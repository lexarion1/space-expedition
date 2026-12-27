/**
 * Where everybody on your ship stands and walks. It needs no browser, so the tests can read it. hull.ts draws all of it.
 * All lengths are metres on the floor: x goes to the right, y comes towards you, and 0, 0 is the middle of a room. A look is in degrees: 0 is right, 90 towards you, -90 away from you.
 */
import type { RoomArt } from './art.ts'
import { DIRS, FLAT, keyOf, ROOT, type Hex } from './shape.ts'

type Hall = Exclude<RoomArt, `engines_${string}`>
/** 0 is the way around the room. A point with a third number is a place where one person works, and this is where they look. */
type Way = (0 | [number, number] | [number, number, number])[]

/**
 * The places in each picture, and the ways to them. Every point lies on a piece of floor that can be seen in the picture: so nobody stands on a table, and nothing that is nearer to you hides their feet.
 * If a picture of art/ changes, its places have to be looked at again: game/art/CONTEXT.md.
 */
const TALL_FARM: Way[] = [[0, [-0.3, 8.1], [-0.9, 6.2], [-0.9, 0.8, 0]], [0, [-6.2, 5.3, -90]], [0, [-4.2, 6.3, -90]], [0, [-1.9, 7.1, -90]], [0, [4.2, 6.4, -60]], [0, [2, 7.9, -100]], [0, [7.9, 3.7, -125]]]
export const WAYS: Record<Hall, Way[]> = {
  homes_1: [[0, [0, 8.2], [0.05, 3.4], [-1.4, 1.9], [-2.4, 1.5, -65], [-3.3, 0.9], [-3.9, -0.6, 10]], [[0.05, 3.4], [0, 1.2, -90]], [[0.05, 3.4], [1.4, 1.6, -70], [3.1, 0.8], [3.9, -0.8, 175]], [0, [-4.6, 6.7, -60]], [0, [4.9, 6.5, -120]]],
  homes_2: [[0, [-0.35, 8.3], [0.1, 4.6], [0.1, 3.2], [-1.3, 1.8], [-2.3, 1.2, -65], [-3.3, 0.7], [-3.9, -0.5, 10]], [[0.1, 3.2], [0, 1.3, -90]], [[0.1, 3.2], [1.4, 1.6, -70], [3.3, 0.6], [4, -0.7, 175]], [0, [-1.6, 8, -90]], [0, [2.9, 7.6, -100]], [0, [6.8, 5.5, -95]]],
  homes_a: [[0, [-0.35, 8.3], [0.1, 4.6], [0.1, 3.2], [3.3, 2.1, -30]], [[0.1, 3.2], [-2.2, 2.9], [-3, 2.3, -160]], [[0.1, 3.2], [0.95, 2.4], [0.9, 0.6], [1, -0.4, -90]], [0, [-1.6, 8, -90]], [0, [2.9, 7.6, -100]], [0, [6.8, 5.5, -95]], [0, [-6.4, 5.7, -90]]],
  homes_b: [[0, [-3, 6.9], [-2.4, 5.1], [-1.4, 3.5], [0.2, 1.2], [1.4, -0.9], [2.6, -2.6], [3.6, -4.1], [4.7, -6], 0], [[-1.4, 3.5], [-1.6, 3.1, -149]], [[1.4, -0.9], [1.6, -0.6, 25]], [[3.6, -4.1], [3.3, -4.3, -149]], [0, [3, 7.1], [3.7, 4.6], [4.9, 2.8, -149]], [0, [-4.9, 6.3, -75]], [0, [1, 8.6, -95]], [0, [-6.5, 5.1, -80]]],
  farm_1: [[0, [-3.2, 7.2, -90]], [0, [0, 7.6, -90]], [0, [2.9, 7.2, -90]], [0, [-7.7, -2.6, 0]], [0, [-7.7, 1.6, 0]], [0, [8.3, -1.4, 180]], [0, [5.6, 4.9, -90]]],
  farm_2: TALL_FARM,
  farm_a: [[0, [-6.5, 5.2, -95]], [0, [-3.3, 5.9, -110]], [0, [-1.4, 8, -95]], [0, [0.4, 7.2, -90]], [0, [3.6, 6.3, -90]], [0, [5.4, 5.6, -90]], [0, [7.9, 3.7, -125]]],
  farm_b: TALL_FARM,
  reactor_1: [[0, [3.3, 7.2, -95]], [0, [-2.9, 7.6, -70]], [0, [-6.1, 5.7, -80]], [0, [-9.4, -2.4, 0]], [0, [9.5, -1.2, 180]], [0, [4.3, -7.5, 110]]],
  reactor_2: [[0, [0, 8.9, -90]], [0, [-3.2, 7.6, -75]], [0, [3.6, 7.2, -105]], [0, [6.6, 5.5, -110]], [0, [-9.6, -1, 0]], [0, [9.6, 0, 180]], [0, [-5.4, -8, 75]]],
  reactor_a: [[0, [-0.7, 8.3, -100]], [0, [3.7, 7.1, -100]], [0, [6.6, 4.9, -80]], [0, [-6.9, 4.7, -85]], [0, [-9.5, -3.2, 0]], [0, [9.5, -2.9, 180]]],
  reactor_b: [[0, [0, 8.7, -90]], [0, [4.4, 7, -110]], [0, [-4.4, 7, -70]], [0, [-9.7, -0.6, 0]], [0, [9.7, -0.8, 180]], [0, [-5.3, -8, 80]], [0, [5.7, -7.8, 100]]],
  workshop_1: [[0, [-3.3, 6.2], [-3.2, 5.3], [-2.6, 4.3, -150]], [0, [3.2, 5.9], [3.1, 4], [2.9, 2.6, -20]], [0, [2, 5.5, -90]], [0, [4.8, 5.9, -85]], [0, [-2, 7.6, -70]], [0, [-5.6, 5.8, -80]]],
  workshop_2: [[0, [-5, 6, -75]], [0, [-2.4, 7.6, -75]], [0, [5.5, 6.1, -95]], [0, [7.1, 5.1, -95]], [0, [7.9, -0.4], [6.9, 0.4, -165]], [0, [-8.7, 1.3, 0]]],
  workshop_a: [[0, [-7.3, 4.9, -85]], [0, [-4.6, 6.6, -60]], [0, [0.9, 8.2, -100]], [0, [-1, 8.3, -75]], [0, [4.2, 7, -95]], [0, [6.9, 5.3, -120]], [0, [8.8, 0.8, 180]], [0, [-8.7, 2.2, 0]]],
  workshop_b: [[0, [-1.6, 7.4], [-1.4, 6.2], [-0.9, 5.2], [0.4, 4.6, -95]], [0, [1.4, 8.6, -90]], [0, [3.6, 7.3, -85]], [0, [5.9, 6, -110]], [0, [-5.6, 5.9, -80]], [0, [-8.7, 1.5, 0]], [0, [8.8, 0.9, 180]]],
  telescope_1: [[0, [0.6, 6.8, -95]], [0, [-1.5, 6.7, -85]], [0, [5, 5.7, -85]], [0, [7.8, 1.5], [6.2, 1.15], [5.2, 0.6, -50]], [0, [-7.2, 4.4, -85]], [0, [-5.6, -6.3], [-4.9, -6.3], [-4, -5.2], [-3.2, -5.1, -90]]],
  telescope_2: [[0, [1.2, 6.9, -100]], [0, [-1.3, 6.9, -80]], [0, [6, 5.3, -100]], [0, [7.7, 1.6], [6.9, 1.05], [5.6, 1.1, -45]], [0, [-6.9, 4.2, -60]], [0, [-8.1, -1.9], [-6.2, -1.9], [-5.1, -2.4, -110]]],
  telescope_a: [[0, [1.5, 7.9, -95]], [0, [3.9, 6.1, -80]], [0, [2.7, 6.4], [2.5, 4.9], [1.9, 3.8, -110]], [0, [-8, 2.2], [-6.1, 1.9, -90]], [0, [-8.1, -1.8], [-6.9, -1.9], [-5.2, -2.4, -110]], [0, [8.2, -1.4], [6.4, -1.5, -95]], [0, [7.3, 3.3, -150]]],
  telescope_b: [[0, [1.6, 7.1, -100]], [0, [-1, 7, -80]], [0, [6.4, 3.3, -100]], [0, [-6.2, 5.4], [-5.4, 4], [-5, 1.9, -25]], [0, [8.7, 0.2, 180]], [0, [-8.6, 0.6, 0]], [0, [3.9, 5.6, -110]]],
  antenna_1: [[0, [-4.3, 6, -70]], [0, [3, 6.6, -95]], [0, [5.6, 5.6, -75]], [0, [-0.3, 8.2], [-0.3, 5.6], [-0.3, 3.7, -90]], [0, [-8.4, 1.2, 0]], [0, [8.4, 0.5, 180]]],
  antenna_2: [[0, [-4.4, 6.1, -75]], [0, [4.2, 6.2, -95]], [0, [-1.9, 7.1, -90]], [0, [1.6, 7.1, -90]], [0, [-8.4, 1.2, 0]], [0, [8.4, 1.5, 180]]],
  antenna_a: [[0, [-3.3, 6.6, -95]], [0, [-1, 7.4, -90]], [0, [1.3, 7.4, -90]], [0, [3.9, 6.5, -90]], [0, [-5.9, 5.3, -75]], [0, [6, 5.3, -105]]],
  antenna_b: [[0, [0.4, 8.2], [0.3, 5.9, -90]], [0, [-1.3, 7.7, -90]], [0, [2, 7.6, -95]], [0, [3.6, 6.9, -110]], [0, [-3, 6.9, -70]], [0, [-4.9, 6, -60]], [0, [5.3, 5.8, -100]]],
  lab_1: [[0, [-4.2, 7], [-3.5, 5.2], [-3.2, 3.4], [-1.4, 1.6, -125]], [0, [0.4, 7.1, -125]], [0, [2.5, 5.3, -125]], [0, [4.6, 4.3, -125]], [0, [7, 2.7, -110]], [0, [-6.2, 5.3, -85]]],
  lab_2: [[0, [2.6, 7.6, -125]], [0, [4.3, 6.6, -125]], [0, [5.9, 5.7, -120]], [0, [-1.5, 7.6], [0.2, 5.6], [1.5, 4.4, -125]], [0, [-4.3, 6.4], [-3.1, 4.7], [-1.2, 2.9, -125]], [0, [-7.1, 5, -85]], [0, [7.9, 4.3, -100]]],
  lab_a: [[0, [-1.9, 7.1, -80]], [0, [0.2, 8.8, -95]], [0, [2.3, 8.1, -95]], [0, [4.6, 7, -110]], [0, [6.7, 5.9, -110]], [0, [-6.9, 5.4, -75]], [0, [8.4, 2.6], [7, 2], [5.6, 2.1, -125]]],
  lab_b: [[0, [4.2, 7.1, -125]], [0, [5.9, 6, -125]], [0, [-5.9, 4.6, -110]], [0, [-7.4, 5, -85]], [0, [7.9, 5, -100]], [0, [-4.5, 7, -80]], [0, [-1.9, 8.4, -90]]],
  bare: [[0, [6, -2.4], [3, -2.8, -90]], [0, [3.4, 4.9, -90]], [0, [-3.1, 5.2], [-3, 3.3, 180]]],
  site: [[0, [8, 2.6], [7, 2.6], [5.8, 2.4, -170]], [0, [-2.2, 7], [-1, 5.9], [-0.4, 4.9], [-0.9, 3.5], [-1.4, 2.6, -140]], [0, [8.6, -2.8, 180]], [0, [-8.7, 0.4, 0]], [0, [-4.8, 6.6, -75]], [0, [1.9, 7.9, -110]], [0, [3.9, 6.9, -100]]],
}

// ---------------------------------------------------------------------------------------------- the floor of one room
export const METRE = 1 / 14.43 // in sizes, see shape.ts
export const GAP = 1.15 // nobody comes nearer to somebody else than this
const PIXELS = 420 / ROOT * 2 // of one size, in the picture of a room
const HALF = ROOT / 2, WIDE = ROOT / METRE // from the middle of a room to the middle of the next one
type Point = { x: number; y: number }
/** The way around a room has two lanes. x, front, back: how far each side of the inner lane is from the middle. wide: from there to the outer lane. */
const AROUND = { x: 9.3, front: 8.55, back: 9.4, wide: 1.25 }, REACTOR = { x: 10, front: 8.55, back: 9.7, wide: 1.2 }
/** What stands on the way: [x, y, how wide]. Some of it is so high that whoever walks behind it would seem to walk on it: the dishes, the cranes, the big telescopes. */
const TALL: [number, number, number][] = [[2.2, -9.9, 0.8]], CRANE: typeof TALL = [[7, -8, 1.5], [-7, -8, 1.5]], DISH: typeof TALL = [[3.7, -9.8, 1.6]]
const STUFF: Partial<Record<string, typeof TALL>> = {
  homes: [[10, -6.9, 1.2], [-9, -8, 0.7]], lab: [[10.6, -7, 0.9], [-10.3, -7, 1], [3.9, -8.5, 1], [-5.2, -8.3, 0.8]], workshop: [[-11, -7, 0.8], [11, -7, 0.8]], reactor_1: [[0.5, -11, 0.9]],
  farm_2: TALL, farm_a: [...TALL, [-2.7, -9.9, 0.7], [3.5, -9.2, 0.7]], farm_b: TALL, workshop_1: [[6.3, -7.4, 1]], workshop_2: CRANE, workshop_a: CRANE, workshop_b: CRANE,
  telescope_1: [[5, -8.6, 1.9]], telescope_2: [[4.3, -9, 1.9]], telescope_b: [[2, -9.2, 0.7]], antenna_1: [[3.2, -9.3, 1.5]], antenna_2: DISH, antenna_a: DISH, antenna_b: DISH, site: [[2.4, -10, 1.4], [4.2, -8.3, 0.9]],
}

interface Node extends Point { next: { to: number; far: number }[]; look: number | null } // look: in radians, at a place where people work
export interface Floor { nodes: Node[]; places: number[]; round: number[]; doors: number[] } // round: the outer lane, where people may stop. doors: where the way leaves through each door, in the order of DIRS. -1: there is no way to it
const floors = new Map<string, Floor>()
/** The ways in this picture. flip: it is shown as in a mirror. */
export function floor(art: Hall, flip: boolean): Floor {
  const name = `${art} ${flip}`, done = floors.get(name)
  if (done) return done
  const nodes: Node[] = [], [kind] = art.split('_'), a = kind === 'reactor' ? REACTOR : AROUND, stuff = [...STUFF[kind] ?? [], ...STUFF[art] ?? []]
  const add = (x: number, y: number, look: number | null = null) => nodes.push({ x, y, look, next: [] }) - 1
  const link = (i: number, k: number, back = 1) => { const p = nodes[i], q = nodes[k], far = Math.hypot(p.x - q.x, p.y - q.y); if (stuff.some(([x, y, r]) => away({ x, y }, { x, y }, p, q) < r)) return; p.next.push({ to: k, far }); q.next.push({ to: i, far: far * back }) } // back: to go against the others is a longer way
  const lane = (more: number) => { // its corners from the upper right one on, and between two of them the door and two more points
    const x = a.x + more, f = a.front + more, b = a.back + more, low = (f - x / 2) / HALF, high = (x / 2 - b) / HALF, corner = [[x, high], [x, low], [0, f / HALF], [-x, low], [-x, high], [0, -b / HALF]], door = [[x, 0], [f / 2, f * HALF], [-f / 2, f * HALF], [-x, 0], [-b / 2, -b * HALF], [b / 2, -b * HALF]]
    return corner.flatMap((c, i) => { const d = door[i], e = corner[(i + 1) % 6]; return [c, [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2], d, [(d[0] + e[0]) / 2, (d[1] + e[1]) / 2]] }).map(([x, y]) => add(x, y))
  }
  const inner = lane(0), outer = lane(a.wide), seen = new Map<string, number>()
  inner.forEach((n, i) => link(n, outer[i]))
  /** The point of the inner lane that is nearest to this one. */
  const around = (p: Point): number => {
    let best = 0, at: Point = p, least = 1e9
    inner.forEach((n, i) => { const q = nearest(p, nodes[n], nodes[inner[(i + 1) % inner.length]]), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < least) { least = d; best = i; at = q } })
    const near = [inner[best], inner[(best + 1) % inner.length]].find((n) => Math.hypot(nodes[n].x - at.x, nodes[n].y - at.y) < 0.3)
    if (near !== undefined) return near
    const n = add(at.x, at.y)
    inner.splice(best + 1, 0, n)
    return n
  }
  const lines = WAYS[art].map((way) => way.map((p, i) => {
    const [x, y, look] = p || (way[i + 1] || way[i - 1]) as [number, number], key = `${x} ${y}`
    if (!p) return around({ x, y })
    if (!seen.has(key)) seen.set(key, add(x, y, look === undefined ? null : (look * Math.PI) / 180))
    return seen.get(key)!
  }))
  inner.forEach((n, i) => link(n, inner[(i + 1) % inner.length], 1.7))
  outer.forEach((n, i) => link(outer[(i + 1) % outer.length], n, 1.7))
  for (const way of lines) way.forEach((n, i) => { if (i) link(way[i - 1], n) })
  const all = [outer[12]] // everything that can be reached from the front
  for (const n of all) for (const { to } of nodes[n].next) if (!all.includes(to)) all.push(to)
  const free = (n: number) => all.includes(n), doors = [2, 6, 10, 14, 18, 22].map((i) => (free(outer[i]) ? outer[i] : -1))
  if (flip) for (const n of nodes) { n.x = -n.x; if (n.look !== null) n.look = Math.PI - n.look }
  const made: Floor = { nodes, places: nodes.flatMap((n, i) => (n.look === null ? [] : [i])), round: outer.filter((n) => free(n) && !doors.includes(n)), doors: flip ? [3, 2, 1, 0, 5, 4].map((i) => doors[i]) : doors }
  floors.set(name, made)
  return made
}
/** The point of the line from a to b that is nearest to p. */
function nearest(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy, t = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0
  return { x: a.x + dx * t, y: a.y + dy * t }
}
/** How near two lines come to each other. A line may be only a point. */
export function away(a: Point, b: Point, c: Point, d: Point): number {
  const side = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0
  const far = (p: Point, q: Point, r: Point) => { const n = nearest(p, q, r); return Math.hypot(n.x - p.x, n.y - p.y) }
  return Math.min(far(a, c, d), far(b, c, d), far(c, a, b), far(d, a, b))
}

// ---------------------------------------------------------------------------------------------- the people
export interface Room extends Hex { art: Hall; flip: boolean }
/** x, y: from the middle of the room 0, 0 of the ship. at: the room where somebody is. to: the next point of their way, nobody else goes there. null: they stand. work: they do something at a place. fade: 0 to 1, how much is seen of them. step: how far they have walked, or worked. tall: how big they are drawn, 1 in most rooms. */
export interface Person extends Point { home: string; at: string; who: number; face: number; work: boolean; to: Point | null; fade: number; gone: boolean; step: number; readonly seed: number; pace: number; node: number; way: number[]; aim: number; door: number; rest: number; wait: number; calm: number; tall: number }
const CHILD = [5, 7]
/** How big people are drawn in a room where whole houses stand: as big as everywhere else, they would reach up to the upper floor. */
const BESIDE: Partial<Record<Hall, number>> = { homes_2: 0.75, homes_a: 0.75 }
const middle = (h: Hex): Point => ({ x: WIDE * (h.q + h.r / 2), y: WIDE * HALF * h.r })

/** Everybody on the ship. A line that somebody is going to walk belongs to them until they are there, and nobody starts on a line that comes too near to another one. So people never stand in each other. */
export class Crowd {
  all: Person[] = []
  /** Can people walk into this room now? */
  open: (key: string) => boolean = () => true
  #rooms = new Map<string, Room>()
  readonly #dice: () => number
  constructor(dice: () => number = Math.random) { this.#dice = dice }

  /** rooms: all that people can walk in. want: who belongs to each of them. now: people are there at once, and do not appear slowly. */
  settle(rooms: readonly Room[], want: ReadonlyMap<string, readonly number[]>, now = false) {
    const was = this.#rooms
    this.#rooms = new Map(rooms.map((r) => [keyOf(r), r]))
    const same = (key: string) => { const a = was.get(key), b = this.#rooms.get(key); return !!a && !!b && a.art === b.art && a.flip === b.flip }
    const rest = new Map([...want].map(([key, list]) => [key, [...list]]))
    for (const p of this.all) {
      const list = rest.get(p.home), i = !p.gone && this.#rooms.has(p.home) ? list?.indexOf(p.who) ?? -1 : -1
      p.gone = i < 0
      if (i >= 0) list!.splice(i, 1)
    }
    this.all = this.all.filter((p) => !p.gone || (!now && this.#rooms.has(p.at)))
    for (const p of this.all) if (!p.gone) {
      const lost = p.door >= 0 && !same(this.#behind(p.at, p.door)) // the room behind the door where they go is gone, or it is another one now
      if (!same(p.at) || (lost && !p.way.length)) { p.at = p.home; this.#put(p); p.fade = now ? 1 : 0 } // so is the room around them, or they are in the door already
      else if (lost) p.door = -1 // they only go as far as the door, and think again
    }
    for (const [key, list] of rest) if (this.#rooms.has(key)) for (const who of list) {
      const p: Person = { home: key, at: key, who, x: 0, y: 0, face: 0, work: false, to: null, fade: now ? 1 : 0, gone: false, step: this.#dice() * 8, seed: this.#dice(), pace: CHILD.includes(who) ? 1.75 : 1 + this.#dice() * 0.5, node: 0, way: [], aim: -1, door: -1, rest: 0, wait: 0, calm: 0, tall: 1 }
      this.#put(p)
      this.all.push(p)
    }
  }
  clear() { this.all = [] }
  step(dt: number) {
    this.all = this.all.filter((p) => { p.fade = Math.max(0, Math.min(1, p.fade + (p.gone ? -dt : dt) * 1.4)); return !p.gone || p.fade > 0 })
    for (const p of this.all) if (!p.gone) this.#live(p, dt)
  }

  #floor(key: string): Floor { const r = this.#rooms.get(key)!; return floor(r.art, r.flip) }
  #tall(p: Person): number { return BESIDE[this.#rooms.get(p.at)!.art] ?? 1 }
  #spot(key: string, node: number): Point { const m = middle(this.#rooms.get(key)!), n = this.#floor(key).nodes[node]; return { x: m.x + n.x, y: m.y + n.y } }
  #behind(key: string, side: number): string { const [q, r] = key.split(',').map(Number); return keyOf({ q: q + DIRS[side][0], r: r + DIRS[side][1] }) }
  /** The room behind this door, if people can walk there now. */
  #next(key: string, side: number): string | null { const to = this.#behind(key, side); return this.#rooms.has(to) && this.open(to) && this.#floor(key).doors[side] >= 0 && this.#floor(to).doors[(side + 3) % 6] >= 0 ? to : null }
  /** Would somebody on this line come too near to another person, or to where another one goes? Whoever stands too near already may walk away. */
  #free(p: Person, a: Point, b: Point): boolean {
    return this.all.every((o) => { if (o === p || o.gone) return true; const to = o.to ?? o, d = away(a, b, o, to); if (d >= GAP) return true; const now = away(a, a, o, to); return now < GAP && away(b, b, o, to) > now + 0.05 && d >= now - 0.01 })
  }
  /** Somebody is here from now on: at a free place, or where the way around is free. */
  #put(p: Person) {
    const f = this.#floor(p.at), mix = (list: number[]) => list.map((n) => [this.#dice(), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n), spots = [...(this.#dice() < 0.85 ? mix(f.places) : []), ...mix(f.round), ...mix(f.places)]
    const free = spots.find((n) => { const s = this.#spot(p.at, n); return this.#free({ ...p, x: s.x, y: s.y }, s, s) && this.all.every((o) => o === p || o.at !== p.at || o.aim !== n) }) ?? spots[0], look = f.nodes[free].look
    Object.assign(p, this.#spot(p.at, free), { tall: this.#tall(p), node: free, to: null, way: [], aim: free, door: -1, wait: 0, work: look !== null, rest: look !== null ? 2 + this.#dice() * 22 : this.#dice() * 2, face: look ?? this.#dice() * 6 })
  }

  #live(p: Person, dt: number) {
    const left = dt * p.pace * 1.25 // so far they come now
    p.calm += dt
    p.tall += (this.#tall(p) - p.tall) * Math.min(1, dt * 1.6) // on the way through a door, nobody jumps to another size
    if (!p.to) {
      p.step += p.work ? dt * (2.2 + p.seed) : 0
      const look = p.work ? this.#floor(p.at).nodes[p.node].look : null
      if (look !== null) this.#turn(p, look, dt)
      if ((p.rest -= dt) > 0) return
      if (!p.way.length && p.door < 0) return void this.#think(p)
      if (this.#go(p)) return
      if ((p.wait -= dt) < 0) this.#think(p) // somebody stands there and does not go away
      return
    }
    const to = p.to, far = Math.hypot(to.x - p.x, to.y - p.y)
    this.#turn(p, Math.atan2(to.y - p.y, to.x - p.x), dt)
    p.step += left * (12 / ((CHILD.includes(p.who) ? 0.75 : 1.05) * 1.9 * p.tall)) // the feet do not slide
    if (far > left) { p.x += ((to.x - p.x) / far) * left; p.y += ((to.y - p.y) / far) * left; if (far > 0.4 || !p.way.length) { this.#pass(p); return } } else { p.x = to.x; p.y = to.y }
    if (far > left && !this.#free(p, p, this.#spot(p.at, p.way[0]))) return // the corner is cut only if the next line is free
    this.#pass(p)
    p.to = null
    if (!p.way.length && p.door < 0) { // there
      const work = this.#floor(p.at).nodes[p.node].look !== null
      p.work = work
      p.rest = !work ? 0.3 + this.#dice() * 1.7 : p.at === p.home ? 10 + this.#dice() * 24 : 5 + this.#dice() * 7
      p.calm = 0
    } else if (!this.#go(p)) p.wait = 0.6 + this.#dice() * 1.4
  }
  #turn(p: Person, to: number, dt: number) { p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 9) } // people turn, they do not jump
  /** On the way through a door the other room begins in the middle of it. */
  #pass(p: Person) {
    if (p.door < 0 || p.way.length || !p.to) return
    const next = this.#behind(p.at, p.door), a = middle(this.#rooms.get(p.at)!), b = middle(this.#rooms.get(next)!), side = (p.x - (a.x + b.x) / 2) * (b.x - a.x) + (p.y - (a.y + b.y) / 2) * (b.y - a.y)
    if (side <= 0) return
    p.at = next
    p.node = this.#floor(next).doors[(p.door + 3) % 6]
    p.door = -1
  }
  /** The next line of the way, if it is free. */
  #go(p: Person): boolean {
    const through = !p.way.length, room = through ? this.#next(p.at, p.door) : p.at
    if (room === null) { p.door = -1; p.wait = 0; return false }
    const to = this.#spot(room, through ? this.#floor(room).doors[(p.door + 3) % 6] : p.way[0])
    if (!this.#free(p, p, to)) return false
    if (!through) p.node = p.way.shift()!
    p.to = to
    p.work = false
    return true
  }
  /** What now? Most go to another place of their room, some only walk a little, and some look into the next room and come back. */
  #think(p: Person) {
    const f = this.#floor(p.at), dice = this.#dice, home = p.at === p.home, taken = new Set(this.all.flatMap((o) => (o !== p && o.at === p.at ? [o.aim] : []))), any = <T>(list: readonly T[]): T | undefined => list[Math.floor(dice() * list.length)]
    const start = (aim: number, door = -1) => { const way = this.#way(p, aim); if (!way || (!way.length && door < 0)) return false; Object.assign(p, { way, aim: door < 0 ? aim : -1, door, wait: 0.6 + dice() * 1.4 }); if (!this.#go(p)) p.rest = 0; return true }
    const sides = [0, 1, 2, 3, 4, 5].filter((i) => this.#next(p.at, i) !== null), back = home ? -1 : this.#toward(p.at, p.home)
    p.door = -1; p.way = []
    if (!home && (p.calm > 9 || dice() < 0.4) && back >= 0 && start(f.doors[back], back)) return
    const child = CHILD.includes(p.who), wish = dice()
    if (wish < (home ? child ? 0.55 : 0.84 : 0.5)) { const n = any(f.places.filter((n) => !taken.has(n) && n !== p.node)); if (n !== undefined && start(n)) return } else if (home && wish > 0.91 && sides.length) { const i = any(sides)!; if (start(f.doors[i], i)) return }
    const n = any(f.round.filter((n) => !taken.has(n) && n !== p.node))
    if (n !== undefined && start(n)) return
    p.aim = p.node; p.rest = 0.8 + dice() * 1.6 // no way is free: they stay a little longer
  }
  /** The shortest way inside of a room that does not lead through anybody who stands. null: there is none. */
  #way(p: Person, aim: number): number[] | null {
    const { nodes } = this.#floor(p.at), m = middle(this.#rooms.get(p.at)!), from = p.node, stand = this.all.filter((o) => o !== p && !o.gone && !o.to).map((o) => ({ x: o.x - m.x, y: o.y - m.y })).filter((o) => Math.abs(o.x) < 13 && Math.abs(o.y) < 15)
    const far = nodes.map(() => Infinity), by = nodes.map(() => -1), done = nodes.map(() => false)
    far[from] = 0
    for (;;) {
      let i = -1
      far.forEach((d, k) => { if (!done[k] && d < Infinity && (i < 0 || d < far[i])) i = k })
      if (i < 0) return null
      if (i === aim) break
      done[i] = true
      for (const { to, far: d } of nodes[i].next) {
        if (done[to] || far[i] + d >= far[to]) continue
        const a = nodes[i], b = nodes[to]
        if (stand.some((o) => { const near = away(a, b, o, o); return near < GAP && !(i === from && Math.hypot(b.x - o.x, b.y - o.y) > Math.hypot(a.x - o.x, a.y - o.y)) })) continue
        far[to] = far[i] + d; by[to] = i
      }
    }
    const way: number[] = []
    for (let i = aim; i !== from; i = by[i]) way.unshift(i)
    return way
  }
  /** Behind which door the way to that room begins. -1: there is no way. */
  #toward(from: string, to: string): number {
    const first = new Map<string, number>([[from, -1]]), list = [from]
    for (const key of list) for (let i = 0; i < 6; i++) { const next = this.#next(key, i); if (next === null || first.has(next)) continue; first.set(next, key === from ? i : first.get(key)!); if (next === to) return first.get(next)!; list.push(next) }
    return -1
  }
}

/** The floor of a room moves against its rim when the view does. So much of it moves the floor at this place, x, y metres from the middle of the room: like in the shader HALL. */
export function drift(x: number, y: number): number {
  const across = Math.abs(x) * METRE * PIXELS, down = y * METRE * PIXELS * FLAT + 86, rim = (low: number) => Math.max(across / 420, (Math.abs(down - low) + across * 0.4423) / 371.5), soft = (a: number, b: number, n: number) => { const t = Math.max(0, Math.min(1, (n - a) / (b - a))); return t * t * (3 - 2 * t) }
  return (1 - soft(0.62, 0.93, rim(60))) * (1 - 0.5 * soft(0.74, 0.5, rim(77)))
}
