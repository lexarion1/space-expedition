/**
 * Your ship from above: its rooms, the people who walk through them, its engines and its lamps. It draws a View and never changes it.
 * All rooms lie on one grid. The player can come nearer and move the ship, so there are two steps from a room to the window: the grid at zoom 1 (place), and the glide on top of it (onShip). The page puts its buttons on the grid and lets them glide too.
 */
import Phaser from 'phaser'
import { N, type Kind } from '../rules/numbers.ts'
import type { HexView, View } from '../rules/view.ts'
import { roomArt, sheet, type RoomArt } from './art.ts'
import { LAYER, type Pen, type Uniforms } from './pen.ts'
import { HALL, PLUME } from './shaders.ts'
import type { Box } from './system.ts'

type Spot = { x: number; y: number }
type Key = string // 'q,r'
type Quad = Phaser.GameObjects.Shader | Phaser.GameObjects.Image
const FLAT = 0.766 // the camera looks down at 50 degrees, so the rows are closer together
const ROOT = Math.sqrt(3)
const SIZE = 420 / ROOT * 2 // from the middle of a room to its corner, in pixels of its picture. The picture is 1024 wide
const CELL = 1024 / SIZE, LOW = 96.5 / SIZE // the picture in sizes, and how far its middle lies below the middle of the rim
const DEEP = 207.5 / SIZE // how far the hull goes down below the rim
const FLOOR = 86 / SIZE // how far the floor lies below the rim
const METRE = 1 / 14.43
const BIGGEST = 8.6, NEAREST = 3.4 // of a room, in rem, and how near you can come
const BASE = LAYER.ship + 130 // of the middle row
const HOLD = 4 // so many seconds a better room waits for better(), and then it starts by itself
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] // the neighbours behind the doors: right, low right, low left, left, high left, high right
const TURN = Math.PI / 3

const mix = (a: number, b: number, t: number) => a + (b - a) * t, fit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** From a big thing near you to a small one far away: t is 0 near and 1 far. All of it moves as if only the camera went away. */
function leave(near: { x: number; y: number; size: number }, far: { x: number; y: number; size: number }, t: number) {
  const size = Math.exp(mix(Math.log(near.size), Math.log(far.size), t)), k = Math.abs(near.size - far.size) < 0.01 ? 1 - t : (size - far.size) / (near.size - far.size)
  return { size, x: mix(far.x, near.x, k), y: mix(far.y, near.y, k) }
}
const chance = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })() // nothing here has to be the same twice

/** Who works where: the numbers of the six people of the sheet. 0 ochre, 1 blue, 2 a white coat, 3 green, 4 dark red, 5 a child. */
const WHO: Record<string, number[]> = { homes: [4, 5, 3, 1, 5, 0, 4, 2, 3], farm: [3, 0, 3, 1, 3, 4], reactor: [0, 2, 0, 1, 0, 1], workshop: [1, 0, 1, 4, 1, 0], telescope: [2, 4, 2, 1, 2], antenna: [1, 0, 2, 1, 4], lab: [2, 2, 1, 2, 2, 3], site: [0, 1, 0, 0, 1], bare: [4] }

interface Room { q: number; r: number; art: RoomArt; back: Quad | null; front: Quad | null; was: { back: Quad | null; front: Quad | null } | null; sweep: number; wait: number; cold: number; aim: number; light: number; hot: number; fresh: number; seed: number }
interface Walker { body: Phaser.GameObjects.Image; home: Key; at: Key; who: number; seed: number; ring: number; off: number; dir: 1 | -1; pace: number; work: number; left: number; door: { side: number; t: number } | null; face: number; step: number; fade: number }
interface Motor { body: Phaser.GameObjects.Image; old: Phaser.GameObjects.Image | null; fire: Quad; q: number; r: number; seed: number; change: number; wait: number }
/** A piece of the outer hull that is not a room. x, y: its middle, in sizes from the middle of its room. */
interface Piece { body: Phaser.GameObjects.Image; q: number; r: number; x: number; y: number; w: number; lift: number }
interface Lamp { dot: Phaser.GameObjects.Image; q: number; r: number; x: number; y: number; beat: number; phase: number; color: number; size: number }

export class Hull {
  readonly #pen: Pen
  #view: View | null = null
  #rim: { q: number; r: number }[] = []
  #signs: 'none' | 'pale' | 'bright' = 'none'
  #rooms = new Map<Key, Room>()
  #people: Walker[] = []
  #motors: Motor[] = []
  #pieces: Piece[] = []
  #lamps: Lamp[] = []
  #ghosts: Phaser.GameObjects.Graphics | null = null
  #sparks: Phaser.GameObjects.Particles.ParticleEmitter | null = null
  #weld: { q: number; r: number; x: number; y: number; left: number; rest: number; dot: Phaser.GameObjects.Image }[] = [] // people who repair the outer hull
  #hot: string | null = null
  #grid = { size: 40, x: 0, y: 0 }
  #kept: { n: number; seed: number; rem: number; box: Box } | null = null
  #body = { left: 0, right: 0, high: 0, low: 0 } // how far its rooms reach, in sizes
  #goal = { k: 1, x: 0, y: 0 } // the glide that the player wants, and the one that is drawn now
  #glide = { k: 1, x: 0, y: 0 }
  #told = ''
  #shown = { size: 40, x: 0, y: 0 }
  #built = new Set<Kind>() // these rooms were made better a moment ago
  /** The ship glides: a place of the grid is now at place * k + x, y. */
  onGlide: (t: { k: number; x: number; y: number }) => void = () => {}

  constructor(pen: Pen) { this.#pen = pen }

  // ---------------------------------------------------------------------------------------------- where it is
  /** The middle of a room in the window at zoom 1. */
  place(q: number, r: number): { x: number; y: number; size: number } {
    const { size, x, y } = this.#grid
    return { x: x + size * ROOT * (q + r / 2), y: y + size * 1.5 * FLAT * r, size }
  }
  /** The box around the ship as it is drawn now. */
  box(): Box {
    const { size, x, y } = this.#shown, b = this.#body
    return { x: x + size * (b.left - 0.9), y: y + size * (b.high - FLAT), w: size * (b.right - b.left + 1.8), h: size * (b.low - b.high + 2 * FLAT + DEEP) }
  }
  /** by > 1 is nearer. False: it is already as far away as it goes. */
  zoom(by: number, x: number, y: number): boolean {
    const g = this.#goal
    if (by < 1 && g.k <= 1.001) return false
    const k = fit(g.k * by, 1, NEAREST), f = k / g.k
    this.#goal = this.#inside({ k, x: x - (x - g.x) * f, y: y - (y - g.y) * f })
    return true
  }
  drag(dx: number, dy: number) {
    this.#goal = this.#inside({ k: this.#goal.k, x: this.#goal.x + dx, y: this.#goal.y + dy })
    if (this.#goal.k === this.#glide.k) this.#glide = { ...this.#goal } // it sticks to the hand
  }
  /** Back to where the whole ship is in view. */
  home() { this.#goal = { k: 1, x: 0, y: 0 } }
  /** Some of the ship is always in the free part of the window. */
  #inside(t: { k: number; x: number; y: number }) {
    const f = this.#pen.now.free, g = this.#grid, b = this.#body, span = (a: number, z: number, from: number, size: number, at: number) => {
      const low = a * t.k, high = z * t.k, edge = size * 0.28
      return high - low < size ? fit(at, from + edge - high, from + size - edge - low) : fit(at, from + size * 0.6 - high, from + size * 0.4 - low)
    }
    const x = span(g.x + g.size * (b.left - 0.9), g.x + g.size * (b.right + 0.9), f.x, f.w, t.x), y = span(g.y + g.size * (b.high - FLAT), g.y + g.size * (b.low + FLAT + DEEP), f.y, f.h, t.y)
    return { k: t.k, x, y }
  }

  /** rim: the free places where the ship could grow. They always have room, so the ship keeps its size when their signs come and go. */
  show(view: View, rim: { q: number; r: number }[], signs: 'none' | 'pale' | 'bright') {
    const was = this.#view, fresh = !was || was.seed !== view.seed || was.turn > view.turn
    this.#view = view; this.#rim = rim; this.#signs = signs
    if (fresh) { this.#kept = null; for (const w of this.#people) w.body.destroy(); this.#people = []; this.#goal = { k: 1, x: 0, y: 0 } }
    this.layOut()
    this.#build(fresh ? null : was)
  }
  point(key: string | null) { this.#hot = key }
  /** An improvement was bought: all rooms of this kind are rebuilt before your eyes, one after the other. The page may say so before show, or a moment later, when nothing hides the ship any more. */
  better(kind: Kind) {
    this.#built.add(kind)
    let n = 0
    for (const room of this.#rooms.values()) if (room.was && room.sweep === 0 && room.art.startsWith(kind)) room.wait = n++ * 0.3
    if (kind === 'engines') for (const m of this.#motors) m.wait = 0
  }

  /** Fit the ship into the free part of the window. It stays where it is as long as everything has room: rooms that jump away from the mouse cost a wrong click. */
  layOut() {
    const v = this.#view, { free: f, rem } = this.#pen.now
    if (!v) return
    const all = [...v.hexes, ...this.#rim, ...(v.extra ? [v.extra] : [])], X = (p: { q: number; r: number }) => ROOT * (p.q + p.r / 2), Y = (p: { r: number }) => 1.5 * FLAT * p.r
    const xs = all.map(X), ys = all.map(Y), body = [...v.hexes, ...(v.extra ? [v.extra] : [])]
    this.#body = { left: Math.min(...body.map(X)), right: Math.max(...body.map(X)), high: Math.min(...body.map(Y)), low: Math.max(...body.map(Y)) }
    const left = Math.min(...xs, this.#body.left - 1.75), right = Math.max(...xs, this.#body.right + 1.1), high = Math.min(...ys, this.#body.high - 0.8), low = Math.max(...ys, this.#body.low + 0.25), wide = right - left + 1.9, tall = low - high + 2 * FLAT + DEEP + 0.2
    const g = this.#grid, kept = this.#kept, n = body.length, size = Math.max(1, Math.min(BIGGEST * rem, f.w / wide, f.h / tall))
    if (kept && kept.rem === rem && kept.seed === v.seed && n >= kept.n && Object.entries(kept.box).every(([k, x]) => Math.abs(x - f[k as keyof Box]) < 1)
      && g.x + g.size * (left - 0.95) >= f.x - 2 && g.x + g.size * (right + 0.95) <= f.x + f.w + 2 && g.y + g.size * (high - FLAT) >= f.y - 2 && g.y + g.size * (low + FLAT + DEEP) <= f.y + f.h + 2) { kept.n = n; return }
    const next = { size, x: f.x + f.w / 2 - (size * (left + right)) / 2, y: f.y + f.h / 2 - (size * (high + low + DEEP)) / 2 }
    if (kept && kept.seed === v.seed && !this.#pen.now.still) { // what is drawn stays where it is, and then glides to the new place
      const k = (this.#glide.k * g.size) / next.size
      this.#glide = { k, x: this.#glide.k * g.x + this.#glide.x - k * next.x, y: this.#glide.k * g.y + this.#glide.y - k * next.y }
    }
    this.#grid = next
    this.#kept = { n, seed: v.seed, rem, box: { ...f } }
    this.#goal = this.#goal.k <= 1.001 ? { k: 1, x: 0, y: 0 } : this.#inside(this.#goal)
    if (!kept || kept.seed !== v.seed || this.#pen.now.still) this.#glide = { ...this.#goal }
  }

  // ---------------------------------------------------------------------------------------------- its rooms
  /** Pictures for the rooms that this ship has. */
  prepare(arts: readonly RoomArt[]) { this.#pen.need(...arts.map((a) => sheet(a).key)) }

  #build(was: View | null) {
    const v = this.#view
    if (!v) return
    const level = (what: HexView['module']) => (what ? v.levels[what] : 1), now = new Set<Key>(), taken = new Set(v.hexes.map((h) => `${h.q},${h.r}`))
    const list = [...v.hexes.map((h) => ({ q: h.q, r: h.r, what: h.module, fresh: !!was?.hexes.find((x) => x.q === h.q && x.r === h.r)?.job, art: h.job ? 'site' as const : roomArt(h.module, level(h.module)), dark: h.dark, off: h.waits || h.dim, empty: !h.module && !h.job })), ...(v.extra ? [{ q: v.extra.q, r: v.extra.r, what: null, fresh: false, art: 'site' as const, dark: false, off: false, empty: false }] : [])]
    let row = 0
    for (const h of list) {
      const key = `${h.q},${h.r}`, old = this.#rooms.get(key)
      now.add(key)
      const room = old ?? this.#room(h.q, h.r, h.art)
      if (old && old.art !== h.art) {
        this.#clear(old)
        old.was = { back: old.back, front: old.front }
        old.art = h.art
        Object.assign(old, this.#quads(old), { sweep: was && !this.#pen.now.still ? 0 : 1, wait: old.was.back && h.art !== 'site' && !h.fresh ? (this.#built.has(h.what!) ? row++ * 0.3 : HOLD) : 0 })
        if (old.sweep === 1) this.#clear(old)
      } else if (!old) { this.#rooms.set(key, room); if (was && !this.#pen.now.still) room.sweep = 0 }
      room.aim = h.dark ? 1 : h.off ? 0.5 : 0
      if (!old) room.cold = room.aim
      room.light = h.empty ? 0.8 : 1
    }
    for (const [key, room] of this.#rooms) if (!now.has(key)) { this.#clear(room); room.back?.destroy(); room.front?.destroy(); this.#rooms.delete(key) }
    this.#outside(v, taken)
    this.#built.clear()
    this.#settle(v)
  }
  #clear(room: Room) { room.was?.back?.destroy(); room.was?.front?.destroy(); room.was = null }
  #room(q: number, r: number, art: RoomArt): Room {
    const room: Room = { q, r, art, back: null, front: null, was: null, sweep: 1, wait: 0, cold: 0, aim: 0, light: 1, hot: 0, fresh: 0, seed: ((q * 7 + r * 13) % 11 + 11) % 11 }
    return Object.assign(room, this.#quads(room))
  }
  #quads(room: Room): { back: Quad | null; front: Quad | null } {
    const { key, cell, rows } = sheet(room.art), at = BASE + room.r * 10, art = room.art
    if (!this.#pen.need(key)) return { back: null, front: null } // the next frame asks again
    if (!this.#pen.deep) return { back: this.#pen.scene.add.image(0, 0, key, this.#frame(key, cell)).setDepth(at), front: null }
    const flip = (room.q + room.r) & 1 // two rooms of one kind next to each other do not look the same
    const part = (n: number): Quad => this.#pen.quad('Hall', HALL, ['uPicture'], [key], () => ({ ...this.#hall(room, cell, rows, flip), uPart: n, uSweep: room.art === art ? room.sweep : 1 })).setDepth(at + n * 6)
    return { back: part(0), front: part(1) }
  }
  #hall(room: Room, cell: [number, number], rows: number, flip: number): Uniforms {
    const { light } = this
    return { uCell: cell, uRows: rows, uFlip: flip, uLight: room.light, uLive: this.#pen.now.still ? 0 : 1, uCold: room.cold, uHot: room.hot, uNew: room.fresh, uSeed: room.seed, uSun: light.color.map((c) => c * light.power), uSide: light.side }
  }
  /** The light of the sun out there. side: -1 it stands on the left, 1 on the right. */
  light: { color: number[]; power: number; side: number } = { color: [1, 0.9, 0.75], power: 0.5, side: 0.6 }
  /** Without WebGL: a cell of a sheet as a frame. */
  #frame(key: string, [x, y]: [number, number]): string {
    const t = this.#pen.scene.textures.get(key), name = `${x}${y}`
    if (!t.has(name)) t.add(name, 0, x * 1024, y * 1024, 1024, 1024)
    return name
  }

  // ---------------------------------------------------------------------------------------------- its engines and what else sticks out
  /** As many engines as the rules count, at the left end of each row, the middle row first. The bridge is at the other end. */
  #outside(v: View, taken: Set<Key>) {
    if (!this.#pen.need('engines', 'hull', 'soft')) { this.#late = true; return }
    const rows = new Map<number, HexView[]>()
    for (const h of v.hexes) rows.set(h.r, [...rows.get(h.r) ?? [], h])
    const mid = [...rows.keys()].reduce((a, b) => a + b, 0) / rows.size, order = [...rows].map(([r, list]) => ({ r, list: list.sort((a, b) => a.q - b.q) })).sort((a, b) => Math.abs(a.r - mid) - Math.abs(b.r - mid) || b.list.length - a.list.length)
    const ends = order.slice(0, Math.ceil(v.hexes.length / N.perEngine)).map((o) => o.list[0]), i = ['1', '2', 'a', 'b'].indexOf(`${v.levels.engines}`), frame = this.#frame('engines', [i % 2, Math.floor(i / 2)]), add = this.#pen.scene.add
    while (this.#motors.length > ends.length) { const m = this.#motors.pop()!; m.body.destroy(); m.old?.destroy(); m.fire.destroy() }
    ends.forEach((h, n) => {
      const m = this.#motors[n] ??= { body: add.image(0, 0, 'engines', frame), old: null, fire: this.#fire(n * 3.7), q: 0, r: 0, seed: n * 2.1, change: 1, wait: 0 }
      if (m.body.frame.name !== frame) { m.old?.destroy(); m.old = m.body; m.body = add.image(0, 0, 'engines', frame); m.change = this.#pen.now.still ? 1 : 0; m.wait = this.#built.has('engines') ? 0 : HOLD }
      m.q = h.q; m.r = h.r
      for (const [o, d] of [[m.body, -2], [m.old, -3], [m.fire, -4]] as const) o?.setDepth(BASE + h.r * 10 + d)
    })
    this.#heat = i
    for (const p of this.#pieces) p.body.destroy()
    for (const l of this.#lamps) l.dot.destroy()
    this.#pieces = []; this.#lamps = []
    const piece = (cell: [number, number], h: HexView, x: number, y: number, w: number, depth: number, turn = 0) => { this.#pieces.push({ body: add.image(0, 0, 'hull', this.#frame('hull', cell)).setDepth(depth).setFlipY(turn === 180), q: h.q, r: h.r, x, y, w, lift: 0 }) }
    const lamp = (h: HexView, x: number, y: number, color: number, beat: number, phase: number, size = 0.34) => this.#lamps.push({ dot: add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(color).setDepth(LAYER.near - 20), q: h.q, r: h.r, x, y, beat, phase, color, size })
    const nose = order[0].list.at(-1)!
    piece([0, 0], nose, ROOT / 2 + 0.56, 0.2, 1.72, BASE + nose.r * 10 - 2)
    lamp(nose, ROOT / 2 + 1.36, 0.14, 0xffffff, 1.7, 0, 0.42)
    // wings that give off heat stand above the highest row, and below the lowest one they look out from under the hull
    const rs = [...rows.keys()].sort((a, b) => a - b), high = rows.get(rs[0])!, low = rows.get(rs.at(-1)!)!, free = (h: HexView, side: number) => !taken.has(`${h.q + DIRS[side][0]},${h.r + DIRS[side][1]}`)
    for (const h of new Set([high[0], high.at(-1)!])) if (free(h, 4) && free(h, 5)) { piece([0, 1], h, 0, -FLAT - 0.36, 1.16, BASE + h.r * 10 - 6); lamp(h, 0, -FLAT - 0.86, 0xff5a3c, 2.6, h.q * 0.7) }
    for (const h of new Set([low[0], low.at(-1)!])) if (free(h, 1) && free(h, 2)) { piece([1, 0], h, 0, FLAT + DEEP + 0.02, 1.02, BASE + h.r * 10 - 6); lamp(h, 0, FLAT + DEEP + 0.42, 0x7ddcff, 3.1, h.q * 0.9 + 1) }
    lamp(order.at(-1)!.list[0], -ROOT / 2, -0.32, 0xff4a3a, 2.2, 0.4, 0.26); lamp(order.at(-1)!.list.at(-1)!, ROOT / 2, -0.32, 0x58ff9a, 2.2, 1.5, 0.26)
  }
  #late = false
  #heat = 0
  #fire(seed: number): Quad {
    if (!this.#pen.deep) return this.#pen.scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0x66e0ff)
    const HOT = [[1, 0.62, 0.3], [0.45, 0.75, 1], [0.8, 0.75, 1], [0.5, 1, 0.78]], TAIL = [[1, 0.28, 0.08], [0.1, 0.3, 1], [0.4, 0.2, 1], [0.05, 0.6, 0.5]]
    return this.#pen.quad('Plume', PLUME, [], [], () => ({ uHeat: HOT[this.#heat], uTail: TAIL[this.#heat], uPush: this.#push, uThin: [0.1, 0.75, 1, 0.55][this.#heat], uSeed: seed })).setBlendMode(Phaser.BlendModes.ADD) as Quad
  }
  #push = 0.3

  // ---------------------------------------------------------------------------------------------- its people
  /** So many people as each room should have now. */
  #settle(v: View) {
    if (!this.#pen.need('crew')) { this.#late = true; return }
    const t = this.#pen.scene.textures.get('crew')
    if (!t.has('0')) for (let i = 0; i < 576; i++) t.add(`${i}`, 0, (i % 32) * 64, Math.floor(i / 32) * 64, 64, 64)
    const want = new Map<Key, number[]>()
    for (const h of v.hexes) want.set(`${h.q},${h.r}`, h.job ? WHO.site : h.dark ? [] : h.module === 'homes' ? WHO.homes : !h.module ? [] : h.crew ? WHO[h.module] : [])
    if (v.extra) want.set(`${v.extra.q},${v.extra.r}`, WHO.site)
    for (const w of this.#people) { const list = want.get(w.home), i = list?.indexOf(w.who) ?? -1; if (i < 0 || !this.#rooms.has(w.at)) w.left = -1; else { want.set(w.home, list!.filter((_, n) => n !== i)); if (w.left < 0) w.left = 1 } }
    for (const [key, list] of want) for (const who of list) {
      const body = this.#pen.scene.add.image(0, 0, 'crew', '0')
      this.#people.push({ body, home: key, at: key, who, seed: chance() * 9, ring: chance() * Math.PI * 2, off: chance() * 0.9 - 0.35, dir: chance() < 0.5 ? 1 : -1, pace: who === 5 ? 1.75 : 1 + chance() * 0.5, work: chance() < 0.45 ? 3 + chance() * 8 : 0, left: 4 + chance() * 14, door: null, face: 0, step: chance() * 8, fade: 0 })
    }
  }
  /** Where somebody stands who is this far (in metres) from the middle, on a six-sided way around it. angle 0 is the door on the right. */
  static #spot(angle: number, far: number): Spot { const a = ((angle % TURN) + TURN + TURN / 2) % TURN - TURN / 2, d = (far * METRE) / Math.cos(a); return { x: d * Math.cos(angle), y: d * Math.sin(angle) } }
  #walk(dt: number) {
    const { size, x, y } = this.#shown, still = this.#pen.now.still, on = this.#visible && size > 14
    this.#people = this.#people.filter((w) => {
      w.fade = fit(w.fade + (w.left < 0 ? -dt : dt) * 1.4, 0, 1)
      const room = this.#rooms.get(w.at)
      if (!room || (w.left < 0 && w.fade <= 0)) { w.body.destroy(); return false }
      w.body.setVisible(on && w.fade > 0)
      if (!on) return true
      const inner = 8.75, way = 9.75 + w.off, [q, r] = [room.q, room.r]
      let p: Spot, dir = w.face, over = 0
      if (!still) w.left -= w.left < 0 ? 0 : dt
      if (w.door) { // through the door into the next room
        const d = w.door, a = d.side * TURN, long = 25 - 2 * way
        d.t += (dt * w.pace * 1.25) / long
        const far = way + d.t * long
        p = { x: Math.cos(a) * far * METRE, y: Math.sin(a) * far * METRE }
        dir = a
        if (d.t > 0.5) over = 1
        if (d.t >= 1) { const [dq, dr] = DIRS[d.side]; w.at = `${q + dq},${r + dr}`; w.ring = a + Math.PI; w.door = null; w.left = w.at === w.home ? 8 + chance() * 20 : 5 + chance() * 8; w.dir = chance() < 0.5 ? 1 : -1 }
      } else if (w.work > 0 || still) { // busy at the edge of the machines
        if (!still) w.work -= dt
        p = Hull.#spot(w.ring, inner + w.off * 0.3); dir = w.ring + Math.PI
      } else {
        const before = w.ring
        w.ring += (w.dir * dt * w.pace * 1.25) / (way * 1.06)
        p = Hull.#spot(w.ring, way)
        const side = Math.round(w.ring / TURN), a = side * TURN + (w.dir * Math.PI) / 2
        dir = a
        if (w.left <= 0 && (before - side * TURN) * (w.ring - side * TURN) <= 0) { // it passes a door, and wants to go
          const s = ((side % 6) + 6) % 6, to = `${q + DIRS[s][0]},${r + DIRS[s][1]}`, next = this.#rooms.get(to)
          if (next && next.sweep >= 1 && (w.at === w.home || to === w.home || chance() < 0.3)) { w.ring = side * TURN; w.door = { side: s, t: 0 } } else if (w.at === w.home) w.left = 1 + chance() * 3
        }
        if (chance() < dt * 0.11) w.work = 2.5 + chance() * 7
        else if (chance() < dt * 0.03) w.dir = -w.dir as 1 | -1
      }
      const turn = Math.atan2(Math.sin(dir - w.face), Math.cos(dir - w.face)) // people turn, they do not jump
      w.face += turn * Math.min(1, dt * 9)
      const busy = w.work > 0 && !w.door
      if (!still) w.step += dt * (busy ? 2.2 + (w.seed % 1) : w.pace * 7.2)
      const look = ((Math.round((w.face + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8, n = w.who * 96 + look * 12 + (busy || still ? 8 + (Math.floor(w.step) % 4) : Math.floor(w.step) % 8)
      const cx = x + size * ROOT * (q + r / 2), cy = y + size * 1.5 * FLAT * r + size * FLOOR, big = size * 2.6 * METRE * 1.32, h = Math.max(room.cold, 0)
      const row = over && w.door ? r + DIRS[w.door.side][1] : r, dy = p.y * FLAT
      w.body.setFrame(`${n}`).setPosition(cx + p.x * size, cy + dy * size - big * 0.235).setDisplaySize(big, big).setDepth(BASE + row * 10 + 2 + (over ? 0 : dy) + (over ? -1 : 1)).setAlpha(w.fade)
      const k = h > 0.75 ? 0.5 : 1, tint = SHINE[room.art] ?? [1, 0.97, 0.92]
      w.body.setTint(Phaser.Display.Color.GetColor(...(tint.map((c) => Math.round(255 * Math.min(1, c * k))) as [number, number, number])))
      return true
    })
  }

  // ---------------------------------------------------------------------------------------------- every frame
  /** Where the ship is drawn: its middle on the page. far: where it is on the map, with its width there. near: 0 at the ship, 1 at the map. */
  #visible = false
  update(near: number, far: { x: number; y: number; w: number }) {
    const { ms, still, rem, bare, time } = this.#pen.now, dt = Math.min(ms, 100) / 1000, v = this.#view
    if (this.#late && v) { this.#late = false; this.#outside(v, new Set(v.hexes.map((h) => `${h.q},${h.r}`))); this.#settle(v) }
    this.#visible = !bare && !!v
    const g = this.#glide, to = this.#goal, soft = still ? 1 : 1 - Math.exp(-dt * 9)
    g.k = Math.exp(mix(Math.log(g.k), Math.log(to.k), soft)); g.x = mix(g.x, to.x, soft); g.y = mix(g.y, to.y, soft)
    if (Math.abs(g.k - to.k) < 0.0005 && Math.abs(g.x - to.x) < 0.1 && Math.abs(g.y - to.y) < 0.1) Object.assign(g, to)
    const say = `${g.k.toFixed(4)} ${g.x.toFixed(2)} ${g.y.toFixed(2)}`
    if (say !== this.#told) { this.#told = say; this.onGlide({ ...g }) }
    const grid = { size: this.#grid.size * g.k, x: this.#grid.x * g.k + g.x, y: this.#grid.y * g.k + g.y }, b = this.#body
    if (near < 0.0005) this.#shown = grid
    else {
      const mx = (b.left + b.right) / 2, my = (b.high + b.low + DEEP) / 2, p = leave({ x: grid.x + grid.size * mx, y: grid.y + grid.size * my, size: grid.size }, { x: far.x, y: far.y, size: Math.max(0.2, far.w / (b.right - b.left + 3.4)) }, near)
      this.#shown = { size: p.size, x: p.x - p.size * mx, y: p.y - p.size * my }
    }
    this.#draw(dt, time)
    this.#walk(dt)
    this.#mend(dt)
    this.#places(this.#visible && near < 0.02, rem)
  }
  #draw(dt: number, time: number) {
    const { size, x, y } = this.#shown, on = this.#visible, still = this.#pen.now.still, at = (q: number, r: number) => ({ x: x + size * ROOT * (q + r / 2), y: y + size * 1.5 * FLAT * r })
    const lay = (o: Quad | null, cx: number, cy: number, w: number, h = w) => { if (!o) return; if (o instanceof Phaser.GameObjects.Shader) this.#pen.lay(o, cx, cy, w, h); else o.setPosition(cx, cy).setDisplaySize(w, h) }
    const crowd = new Set(this.#people.map((w) => w.at)), { w: ww, h: wh } = this.#pen.now.size
    for (const [key, room] of this.#rooms) {
      if (!room.back) Object.assign(room, this.#quads(room))
      const p = at(room.q, room.r), want = key === this.#hot ? 1 : 0, seen = on && p.x > -size * 1.2 && p.x < ww + size * 1.2 && p.y > -size * 1.5 && p.y < wh + size
      room.hot += (want - room.hot) * (1 - Math.exp(-dt * 12))
      room.fresh = Math.max(0, room.fresh - dt * 0.5)
      room.cold = still ? room.aim : room.cold + (room.aim - room.cold) * (1 - Math.exp(-dt * 2.4))
      if (room.sweep < 1) {
        if (room.wait > 0) room.wait -= dt
        else if (room.back) { room.sweep = Math.min(1, room.sweep + dt / 2.1); if (room.sweep >= 1) { room.fresh = 1; this.#clear(room) } }
      }
      if (seen && room.sweep > 0 && room.sweep < 1) this.#spray(p.x + (chance() - 0.5) * size * 1.6, p.y + LOW * size + ((30 + (1.06 - room.sweep * 1.12) * 980 - 512) / SIZE) * size, 2, 0x9fe8ff)
      for (const [o, show] of [[room.back, true], [room.front, crowd.has(key) || !!room.was], [room.was?.back, true], [room.was?.front, false]] as const) if (o) { o.setVisible(seen && show); lay(o, p.x, p.y + LOW * size, CELL * size) }
    }
    this.#push = still ? 0.3 : 0.2 + 0.12 * Math.sin(time * 1.3) * 0.3 + (this.#view?.flight ? 0.32 : 0.02) + 0.45 * this.#pen.now.fast
    for (const m of this.#motors) {
      const p = at(m.q, m.r), w = 2 * size, cx = p.x - size * (ROOT / 2 + 0.72), cy = p.y + size * 0.24, shake = still ? 0 : Math.sin(time * 31 + m.seed) * size * 0.0022 * this.#push
      if (m.wait > 0) m.wait -= dt
      else m.change = Math.min(1, m.change + dt / 1.6)
      m.body.setVisible(on).setPosition(cx, cy + shake).setDisplaySize(w, w).setAlpha(m.change)
      if (m.old) { m.old.setVisible(on).setPosition(cx, cy + shake).setDisplaySize(w, w).setAlpha(1 - m.change * m.change); if (m.change >= 1) { m.old.destroy(); m.old = null } }
      const [dx, dy, wide] = NOZZLE[this.#heat], long = size * (1.5 + 2.6 * this.#push)
      m.fire.setVisible(on)
      lay(m.fire, cx - w / 2 + dx * w - long / 2, cy - w / 2 + dy * w + shake, long, wide * w)
    }
    for (const p of this.#pieces) { const a = at(p.q, p.r); p.body.setVisible(on).setPosition(a.x + p.x * size, a.y + p.y * size).setDisplaySize(p.w * size, p.w * size) }
    for (const l of this.#lamps) {
      const a = at(l.q, l.r), t = ((time + l.phase) % l.beat) / l.beat, light = still ? 0.4 : Math.exp(-t * 9) + 0.12
      l.dot.setVisible(on && size > 10).setPosition(a.x + l.x * size, a.y + l.y * size).setDisplaySize(l.size * size, l.size * size).setAlpha(light * 0.9)
    }
  }
  #spray(x: number, y: number, n: number, tint: number) {
    const rem = this.#pen.now.rem, e = (this.#sparks ??= this.#pen.scene.add.particles(0, 0, 'soft', { lifespan: { min: 260, max: 820 }, speed: { min: rem * 1.2, max: rem * 7 }, gravityY: rem * 9, scale: { start: rem * 0.0042, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(LAYER.near - 15))
    e.particleTint = tint
    e.emitParticleAt(x, y, n)
  }
  /** Somebody always repairs the outer hull: a small bright light that flickers, and sparks that fall into space. */
  #mend(dt: number) {
    const v = this.#view, { size, x, y } = this.#shown, on = this.#visible && size > 24 && !this.#pen.now.still
    if (!v) return
    while (this.#weld.length < 2) this.#weld.push({ q: 0, r: 0, x: 0, y: 0, left: 0, rest: 2 + this.#weld.length * 5, dot: this.#pen.scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0xbfe4ff).setDepth(LAYER.near - 16) })
    for (const w of this.#weld) {
      w.dot.setVisible(on && w.left > 0)
      if (!on) continue
      if (w.left <= 0) {
        if ((w.rest -= dt) > 0) continue
        const open = v.hexes.filter((h) => [1, 2].some((s) => !this.#rooms.has(`${h.q + DIRS[s][0]},${h.r + DIRS[s][1]}`))), h = open[Math.floor(chance() * open.length)]
        if (!h) { w.rest = 5; continue }
        const side = !this.#rooms.has(`${h.q},${h.r + 1}`) ? 1 : -1, t = 0.2 + chance() * 0.6
        Object.assign(w, { q: h.q, r: h.r, x: side * t * (ROOT / 2), y: FLAT - (t * FLAT) / 2 + 0.12 + chance() * 0.18, left: 1.4 + chance() * 2.2, rest: 3 + chance() * 7 })
      }
      w.left -= dt
      const at = { x: x + size * (ROOT * (w.q + w.r / 2) + w.x), y: y + size * (1.5 * FLAT * w.r + w.y) }, light = chance()
      w.dot.setPosition(at.x, at.y).setDisplaySize(size * (0.16 + 0.22 * light), size * (0.16 + 0.22 * light)).setAlpha(0.35 + 0.65 * light)
      if (chance() < dt * 34) this.#spray(at.x, at.y, 1, 0xffcf8a)
    }
  }
  /** The free places around the ship: a thin frame, and the one under the mouse is filled. */
  #places(on: boolean, rem: number) {
    const g = (this.#ghosts ??= this.#pen.scene.add.graphics().setDepth(BASE - 90)), s = this.#shown.size, pale = this.#signs === 'pale'
    g.clear().setVisible(on)
    if (!on || this.#signs === 'none') return
    for (const p of this.#rim) {
      const cx = this.#shown.x + s * ROOT * (p.q + p.r / 2), cy = this.#shown.y + s * 1.5 * FLAT * p.r, hot = this.#hot === `${p.q},${p.r}`, corner = (i: number, k: number) => { const a = (Math.PI / 180) * (60 * i - 90); return new Phaser.Math.Vector2(cx + s * k * Math.cos(a), cy + s * k * Math.sin(a) * FLAT) }
      const corners = Array.from({ length: 6 }, (_, i) => corner(i, 0.93)), color = pale ? 0x9fb0cc : 0x7ddcf4
      if (hot) g.fillStyle(0x3fc8ea, 0.2).fillPoints(corners, true)
      g.lineStyle(rem * (hot ? 0.1 : 0.06), color, hot ? 0.95 : pale ? 0.16 : 0.26).strokePoints(corners, true, true)
      for (let i = 0; i < 6; i++) { // its corners are brighter, as on the frames of the page
        const a = corners[i], b = corners[(i + 1) % 6], c = corners[(i + 5) % 6], near = (z: Phaser.Math.Vector2) => new Phaser.Math.Vector2(mix(a.x, z.x, 0.16), mix(a.y, z.y, 0.16))
        g.lineStyle(rem * (hot ? 0.16 : 0.11), color, hot ? 1 : pale ? 0.35 : 0.7).strokePoints([near(c), a, near(b)], false)
      }
    }
  }
}
/** Where the fire leaves each version of the engine, in parts of its picture: the middle of the nozzle, and how wide the fire is there. */
const NOZZLE = [[0.1, 0.52, 0.62], [0.1, 0.5, 0.5], [0.08, 0.535, 0.3], [0.09, 0.51, 0.46]]
/** The light in some rooms colours the people in it. */
const SHINE: Partial<Record<RoomArt, number[]>> = { farm_b: [1, 0.55, 0.95], reactor_1: [0.8, 0.95, 1.1], reactor_2: [0.8, 0.95, 1.15], reactor_a: [0.8, 0.95, 1.15], reactor_b: [0.88, 0.8, 1.15], homes_1: [1.05, 0.9, 0.72], homes_2: [1.05, 0.9, 0.72], homes_a: [1.05, 0.9, 0.72], homes_b: [1.05, 0.9, 0.72] }
