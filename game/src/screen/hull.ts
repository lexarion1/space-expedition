/**
 * Your ship from above: its rooms, the people who walk through them, its engines and its lamps. It draws a View and never changes it.
 * All rooms lie on one grid. The player can come nearer and move the ship, so there are two steps from a room to the window: the grid at zoom 1 (place), and the glide on top of it (onShip). The page puts its buttons on the grid and lets them glide too.
 */
import Phaser from 'phaser'
import type { Kind } from '../rules/numbers.ts'
import type { HexView, View } from '../rules/view.ts'
import { roomArt, sheet, type RoomArt } from './art.ts'
import { LAYER, type Pen, type Uniforms } from './pen.ts'
import { HALL, PART, PLUME } from './shaders.ts'
import { breath, DEEP, DIRS, fitInto, FLAT, glint, inside, lively, midX, midY, outside, reach, ROOT, uncover, wave, type Hex, type Outside } from './shape.ts'
import type { Box } from './system.ts'
import { Crowd, drift, METRE, type Person, type Room as Hall } from './walk.ts'

type Spot = { x: number; y: number }
type Key = string // 'q,r'
type Quad = Phaser.GameObjects.Shader | Phaser.GameObjects.Image
const SIZE = 420 / ROOT * 2 // from the middle of a room to its corner, in pixels of its picture. The picture is 1024 wide
const CELL = 1024 / SIZE, LOW = 96.5 / SIZE // the picture in sizes, and how far its middle lies below the middle of the rim
const FLOOR = 86 / SIZE // how far the floor lies below the rim
const TALL = 1.9 // people are drawn so much bigger than they are, or nobody would see them
const BIGGEST = 8.6, NEAREST = 3.4 // of a room, in rem, and how near you can come
const BASE = LAYER.ship + 130 // of the middle row
const HOLD = 4 // so many seconds a better room waits for better(), and then it starts by itself

const mix = (a: number, b: number, t: number) => a + (b - a) * t, fit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
/** From a big thing near you to a small one far away: t is 0 near and 1 far. All of it moves as if only the camera went away. */
function leave(near: { x: number; y: number; size: number }, far: { x: number; y: number; size: number }, t: number) {
  const size = Math.exp(mix(Math.log(near.size), Math.log(far.size), t)), k = Math.abs(near.size - far.size) < 0.01 ? 1 - t : (size - far.size) / (near.size - far.size)
  return { size, x: mix(far.x, near.x, k), y: mix(far.y, near.y, k) }
}
const chance = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } })() // nothing here has to be the same twice

/** Who works where: the numbers of the eight people of the sheet. 0 a mechanic, 1 a pilot in blue, 2 a scientist in a white coat, 3 a gardener, 4 a cook, 5 a child, 6 a pilot in grey, 7 another child. */
const WHO: Record<string, number[]> = { homes: [4, 5, 3, 1, 7, 0, 6, 2, 5], farm: [3, 0, 3, 6, 3, 4], reactor: [0, 2, 6, 1, 0, 6], workshop: [6, 0, 1, 0, 6, 0], telescope: [2, 4, 1, 6, 2], antenna: [1, 6, 2, 0, 1], lab: [2, 6, 1, 2, 3, 2], site: [0, 6, 0, 1, 0], bare: [4] }

interface Room { q: number; r: number; art: RoomArt; back: Quad | null; front: Quad | null; was: { back: Quad | null; front: Quad | null; art: RoomArt } | null; sweep: number; wait: number; cold: number; aim: number; light: number; hot: number; open: number; fresh: number; seed: number }
/** An engine. x, y: the middle of its room, in sizes: it glides there when the ship has grown. out: 0 to 1, how far it has moved out of the way of the mouse. look: the version that is drawn. */
interface Motor { body: Quad; old: Quad | null; fire: Quad; q: number; r: number; x: number; y: number; out: number; seed: number; look: number; change: number; wait: number }
/** A piece of the outer hull that is not a room. x, y: the middle of its room, dx, dy: from there to its own middle, w: how wide it is, all in sizes. turns: how far it turns, in radians. */
interface Piece { id: string; body: Quad; fire: Quad | null; q: number; r: number; x: number; y: number; dx: number; dy: number; w: number; out: number; turns: number; yaw: number }
interface Lamp { dot: Phaser.GameObjects.Image; q: number; r: number; x: number; y: number; beat: number; phase: number; color: number; size: number }

export class Hull {
  readonly #pen: Pen
  #view: View | null = null
  #rim: { q: number; r: number }[] = []
  #signs: 'none' | 'pale' | 'bright' = 'none'
  #rooms = new Map<Key, Room>()
  readonly #crowd = new Crowd(chance)
  #people = new Map<Person, Phaser.GameObjects.Image>() // their pictures
  #moved = false // a room has got its new picture: its people come back
  #out: Outside | null = null
  #motors: Motor[] = []
  #pieces: Piece[] = []
  #lamps: Lamp[] = []
  #ghosts: Phaser.GameObjects.Graphics | null = null
  #sparks: Phaser.GameObjects.Particles.ParticleEmitter | null = null
  #weld: { q: number; r: number; x: number; y: number; left: number; rest: number; dot: Phaser.GameObjects.Image }[] = [] // people who repair the outer hull
  #hot: string | null = null
  #grid = { size: 40, x: 0, y: 0 }
  #kept: { seed: number; rem: number; box: Box } | null = null
  #rest: Box = { x: 0, y: 0, w: 640, h: 400 } // the part of the window that no panel ever covers
  #pick: string | null = null
  #body = { left: 0, right: 0, high: 0, low: 0 } // how far its rooms reach, in sizes
  #goal = { k: 1, x: 0, y: 0 } // the glide that the player wants, and the one that is drawn now
  #glide = { k: 1, x: 0, y: 0 }
  #told = ''
  #shown = { size: 40, x: 0, y: 0 }
  #built = new Set<Kind>() // these rooms were made better a moment ago
  #roll = 0 // of the whole ship, in radians
  #lift = 0 // how much higher or lower the ship is drawn now, in pixels
  #sway = 0
  #tilt = [0, 0]
  #at = performance.now()
  /** The ship glides: a place of the grid is now at place * k + x, y. */
  onGlide: (t: { k: number; x: number; y: number }) => void = () => {}

  constructor(pen: Pen) { this.#pen = pen; this.#crowd.open = (key) => (this.#rooms.get(key)?.sweep ?? 0) >= 1 }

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
    const was = this.#view, fresh = !was || was.seed !== view.seed || was.turn > view.turn, unseen = fresh || this.#pen.now.bare // nobody has seen the ship as it was, so nothing changes before their eyes
    this.#view = view; this.#rim = rim; this.#signs = signs
    if (fresh) { this.#kept = null; this.#crowd.clear(); this.#goal = { k: 1, x: 0, y: 0 }; for (const m of this.#motors.splice(0)) { m.body.destroy(); m.old?.destroy(); m.fire.destroy() } } // another run: nothing changes before your eyes
    this.layOut()
    this.#build(unseen ? null : was)
  }
  point(key: string | null) { this.#hot = key }
  /** rest: the part of the window that stays free when every panel is open. The ship is as big as this part, so it does not move when a panel opens or closes. pick: the room that is open. Only if a panel covers that one, the ship glides away. */
  frame(rest: Box, pick: string | null) {
    this.#rest = rest
    this.layOut()
    const { free } = this.#pen.now, was = this.#free, less = free.x > was.x + 1 || free.x + free.w < was.x + was.w - 1 || free.h < was.h - 1
    const far = pick && (pick !== this.#pick || less) ? pick.split(',').map(Number) : null
    this.#pick = pick; this.#free = { ...free }
    if (!far) return
    this.#goal = uncover({ q: far[0], r: far[1] }, this.#grid, this.#goal, this.#pen.now.free)
    if (this.#pen.now.still) this.#glide = { ...this.#goal }
  }
  #free: Box = { x: 0, y: 0, w: 0, h: 0 }
  /** An improvement was bought: all rooms of this kind are rebuilt before your eyes, one after the other. The page may say so before show, or a moment later, when nothing hides the ship any more. */
  better(kind: Kind) {
    this.#built.add(kind)
    let n = 0
    for (const room of this.#rooms.values()) if (room.was && room.sweep === 0 && room.art.startsWith(kind)) room.wait = n++ * 0.3
    if (kind === 'engines') for (const m of this.#motors) m.wait = 0
  }

  /** Fit the ship into its part of the window. It stays where it is as long as everything has room: rooms that jump away from the mouse cost a wrong click. */
  layOut() {
    const v = this.#view, { rem } = this.#pen.now, f = this.#rest
    if (!v) return
    const { extra } = v, body = [...v.hexes, ...(extra ? [extra] : [])], all = reach(body, [...this.#rim, ...(extra ? DIRS.map(([q, r]) => ({ q: extra.q + q, r: extra.r + r })) : [])]), g = this.#grid, kept = this.#kept
    this.#body = { left: Math.min(...body.map(midX)), right: Math.max(...body.map(midX)), high: Math.min(...body.map(midY)), low: Math.max(...body.map(midY)) }
    if (kept && kept.rem === rem && kept.seed === v.seed && Object.entries(kept.box).every(([k, x]) => Math.abs(x - f[k as keyof Box]) < 1) && inside(all, g, f)) return
    const next = fitInto(all, f, BIGGEST * rem)
    if (kept && kept.seed === v.seed && !this.#pen.now.still) { // what is drawn stays where it is, and then glides to the new place
      const k = (this.#glide.k * g.size) / next.size
      this.#glide = { k, x: this.#glide.k * g.x + this.#glide.x - k * next.x, y: this.#glide.k * g.y + this.#glide.y - k * next.y }
    }
    this.#grid = next
    this.#kept = { seed: v.seed, rem, box: { ...f } }
    this.#goal = this.#goal.k <= 1.001 ? { k: 1, x: 0, y: 0 } : this.#inside(this.#goal)
    if (!kept || kept.seed !== v.seed || this.#pen.now.still) this.#glide = { ...this.#goal }
  }

  // ---------------------------------------------------------------------------------------------- its rooms
  /** Pictures for the rooms that this ship has. */
  prepare(arts: readonly RoomArt[]) { this.#pen.need(...arts.map((a) => sheet(a).key)) }

  #build(was: View | null) {
    const v = this.#view
    if (!v) return
    const level = (what: HexView['module']) => (what ? v.levels[what] : 1), now = new Set<Key>(), next = [...v.hexes.map((h) => h.job?.what), v.extra?.what].find((x) => x && x !== 'hull') as HexView['module'] | undefined
    if (next) this.#pen.need(sheet(roomArt(next, level(next))).key) // its picture is there before the room is ready
    const list = [...v.hexes.map((h) => ({ q: h.q, r: h.r, what: h.module, art: h.job ? 'site' as const : roomArt(h.module, level(h.module)), dark: h.dark, off: h.waits || h.dim, empty: !h.module && !h.job })), ...(v.extra ? [{ q: v.extra.q, r: v.extra.r, what: null, art: 'site' as const, dark: false, off: false, empty: false }] : [])]
    let row = 0
    for (const h of list) {
      const key = `${h.q},${h.r}`, old = this.#rooms.get(key)
      now.add(key)
      const room = old ?? this.#room(h.q, h.r, h.art)
      if (old && old.art !== h.art) {
        this.#clear(old)
        const waits = old.back && old.art !== 'site' && old.art !== 'bare' && h.art !== 'site' // only a better room waits for better(). A room that is ready is there at once
        old.was = { back: old.back, front: old.front, art: old.art }
        old.art = h.art
        Object.assign(old, this.#quads(old), { sweep: was && !this.#pen.now.still ? 0 : 1, wait: waits ? (this.#built.has(h.what!) ? row++ * 0.3 : HOLD) : 0 })
        if (old.sweep === 1) this.#clear(old)
      } else if (!old) { this.#rooms.set(key, room); if (was && !this.#pen.now.still) room.sweep = 0 }
      room.aim = h.dark ? 1 : h.off ? 0.5 : 0
      if (!old) room.cold = room.aim
      room.light = h.empty ? 0.8 : 1
    }
    for (const [key, room] of this.#rooms) if (!now.has(key)) { this.#clear(room); room.back?.destroy(); room.front?.destroy(); this.#rooms.delete(key) }
    this.#outside(v, !was)
    this.#built.clear()
    this.#settle(v)
  }
  #clear(room: Room) { room.was?.back?.destroy(); room.was?.front?.destroy(); room.was = null }
  #room(q: number, r: number, art: RoomArt): Room {
    const room: Room = { q, r, art, back: null, front: null, was: null, sweep: 1, wait: 0, cold: 0, aim: 0, light: 1, hot: 0, open: 0, fresh: 0, seed: ((q * 7 + r * 13) % 11 + 11) % 11 }
    return Object.assign(room, this.#quads(room))
  }
  #quads(room: Room): { back: Quad | null; front: Quad | null } {
    const { key, cell, rows } = sheet(room.art), at = BASE + room.r * 10, art = room.art
    if (!this.#pen.need(key)) return { back: null, front: null } // the next frame asks again
    if (!this.#pen.deep) return { back: this.#pen.scene.add.image(0, 0, key, this.#frame(key, cell)).setDepth(at), front: null }
    const flip = (room.q + room.r) & 1 // two rooms of one kind next to each other do not look the same
    const part = (n: number): Quad => this.#pen.quad('Hall', HALL, ['uPicture'], [key], () => ({ ...this.#hall(room, art, cell, rows, flip), uPart: n, uSweep: room.art === art ? room.sweep : 1 })).setDepth(at + n * 6)
    return { back: part(0), front: part(1) }
  }
  #hall(room: Room, art: RoomArt, cell: [number, number], rows: number, flip: number): Uniforms {
    const { light } = this, { still, time, eye, ratio } = this.#pen.now, t = still ? 0 : time, x = midX(room), b = this.#body
    const door = (i: number) => { const n = room.cold > 0.02 ? this.#rooms.get(`${room.q + DIRS[i][0]},${room.r + DIRS[i][1]}`) : null; return n && n.sweep >= 1 && n.art !== 'bare' ? 1 - Math.min(1, n.cold * 1.6) : 0 }
    return {
      uCell: cell, uRows: rows, uFlip: flip, uLight: room.light, uLive: still ? 0 : 1, uCold: room.cold, uHot: [room.hot, room.open], uNew: room.fresh, uSeed: room.seed, uSun: light.color.map((c) => c * light.power), uSide: light.side,
      uView: [eye.x, eye.y], uTilt: this.#tilt, uWave: still ? 0 : wave(t, x, room.r), uGlint: glint(t, b.left, b.right, light.side) - x, uSoft: 6 - Math.log2(1024 / Math.max(8, CELL * this.#shown.size * ratio)), uDoorA: [door(0), door(1), door(2)], uDoorB: [door(3), door(4), door(5)], ...lively(art, t, room.seed, flip),
    }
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
  /** Everything that stands outside, from shape.ts. What is there already glides to its new place. now: nobody sees the change, so all of it is there at once. */
  #outside(v: View, now: boolean) {
    if (!this.#pen.need('engines', 'hull', 'soft')) { this.#late = true; return }
    const out = (this.#out = outside(v)), look = LEVEL.indexOf(`${v.levels.engines}`), add = this.#pen.scene.add, still = now || this.#pen.now.still
    const left = [...this.#motors], mine = out.engines.map((h) => { const i = left.findIndex((m) => m.r === h.r); return i < 0 ? null : left.splice(i, 1)[0] }) // an engine stays in its row
    this.#motors = out.engines.map((h, n) => {
      const m = mine[n] ?? left.pop() ?? this.#motor(h, look, n, still)
      if (m.look !== look) { m.old?.destroy(); m.old = m.body; m.look = look; m.body = this.#engine(m); m.change = still ? 1 : 0; m.wait = this.#built.has('engines') ? 0 : HOLD }
      if (still) Object.assign(m, { x: midX(h), y: midY(h) })
      m.q = h.q; m.r = h.r
      for (const [o, d] of [[m.body, -2], [m.old, -3], [m.fire, -4]] as const) o?.setDepth(BASE + h.r * 10 + d)
      return m
    })
    for (const m of left) { m.body.destroy(); m.old?.destroy(); m.fire.destroy() }
    const want: { id: string; cell: number; h: Hex; dx: number; dy: number; w: number; depth: number; turns: number }[] = [
      { id: 'bridge', cell: 0, h: out.bridge, dx: ROOT / 2 + 0.8, dy: 0.2, w: 1.72, depth: -2, turns: 0 }, // its collar lies against the wall. Wings that give off heat stand above the ship, and tanks look out from under the hull
      ...out.masts.map((h, i) => ({ id: `mast${i}`, cell: 2, h, dx: 0, dy: -FLAT - 0.36, w: 1.16, depth: -6, turns: 0.62 })), ...out.tanks.map((h, i) => ({ id: `tank${i}`, cell: 1, h, dx: 0, dy: FLAT + DEEP + 0.02, w: 1.02, depth: -6, turns: 0 })),
      ...(out.found ? [{ id: 'found', cell: 2, h: out.found, dx: out.found.side * ROOT / 4, dy: FLAT * (1 - Math.abs(out.found.side) / 4) + DEEP + 0.1, w: 1.38, depth: -5, turns: 0 }] : []),
    ]
    this.#pieces = this.#pieces.filter((p) => want.some((x) => x.id === p.id) || (p.body.destroy(), p.fire?.destroy(), false))
    for (const { id, cell, h, dx, dy, w, depth, turns } of want) {
      let p = this.#pieces.find((x) => x.id === id)
      if (!p) { const n: Piece = (p = { id, body: this.#part(id === 'found' ? 'engines' : 'hull', cell, () => this.#stand(n)), fire: id === 'found' ? this.#fire(8.3, () => OLD) : null, q: h.q, r: h.r, x: midX(h), y: midY(h), dx, dy, w, out: 0, turns, yaw: 0 }); this.#pieces.push(n) }
      Object.assign(p, { q: h.q, r: h.r, dx, dy }, still ? { x: midX(h), y: midY(h) } : {})
      p.body.setDepth(BASE + h.r * 10 + depth); p.fire?.setDepth(BASE + h.r * 10 + depth - 1)
    }
    for (const l of this.#lamps) l.dot.destroy()
    this.#lamps = []
    const lamp = (h: Hex, x: number, y: number, color: number, beat: number, phase: number, size = 0.34) => this.#lamps.push({ dot: add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(color).setDepth(LAYER.near - 20), q: h.q, r: h.r, x, y, beat, phase, color, size })
    lamp(out.bridge, ROOT / 2 + 1.6, 0.14, 0xffffff, 1.7, 0, 0.42)
    for (const h of out.masts) lamp(h, 0, -FLAT - 0.86, 0xff5a3c, 2.6, h.q * 0.7)
    for (const h of out.tanks) lamp(h, 0, FLAT + DEEP + 0.42, 0x7ddcff, 3.1, h.q * 0.9 + 1)
    lamp(out.ends[0], -ROOT / 2, -0.32, 0xff4a3a, 2.2, 0.4, 0.26); lamp(out.ends[1], ROOT / 2, -0.32, 0x58ff9a, 2.2, 1.5, 0.26)
  }
  /** A picture of the sheet of engines, or of the other parts of the hull. */
  #part(key: 'engines' | 'hull', n: number, more: () => Uniforms): Quad {
    const cell: [number, number] = [n % 2, Math.floor(n / 2)]
    return this.#pen.deep ? this.#pen.quad('Part', PART, ['uPicture'], [key], () => ({ uCell: cell, uTurn: 0, uLive: this.#pen.now.still ? 0 : 1, uSun: this.light.color.map((c) => c * this.light.power), uSide: this.light.side, uPush: 0, uHeat: [0, 0, 0], uOld: 0, ...more() })) : this.#pen.scene.add.image(0, 0, key, this.#frame(key, cell))
  }
  /** What the shader has to know about something that stands at x (in sizes) and is w wide. */
  #lit(x: number, r: number, w: number): Uniforms { const { still, time } = this.#pen.now, t = still ? 0 : time, b = this.#body; return { uWave: still ? 0 : wave(t, x, r), uGlint: (glint(t, b.left, b.right, this.light.side) - x) / w } }
  #engine(m: Motor): Quad {
    const { look } = m, body: Quad = this.#part('engines', look, () => ({ ...this.#lit(m.x - 1.6, m.r, 2), uSeed: m.seed, uPush: this.#push, uHeat: HOT[look], uFade: body === m.old ? 1 - m.change * m.change : m.change }))
    return body
  }
  #motor(h: Hex, look: number, n: number, there: boolean): Motor {
    const m = { q: h.q, r: h.r, x: midX(h), y: midY(h), out: 0, seed: n * 2.1, look, change: there ? 1 : 0, wait: 0, old: null } as unknown as Motor
    return Object.assign(m, { body: this.#engine(m), fire: this.#fire(n * 3.7, () => m.look) })
  }
  #stand(p: Piece): Uniforms { return { ...this.#lit(p.x + p.dx, p.r, p.w), uSeed: p.dx + p.q, uTurn: p.yaw, ...(p.id === 'found' ? { uOld: 1, uPush: this.#push, uHeat: HOT[OLD] } : {}) } }
  #late = false
  #fire(seed: number, look: () => number): Quad {
    if (!this.#pen.deep) return this.#pen.scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0x66e0ff)
    return this.#pen.quad('Plume', PLUME, [], [], () => ({ uHeat: HOT[look()], uTail: TAIL[look()], uPush: this.#push, uThin: [0.1, 0.75, 1, 0.55, 0.3][look()], uSeed: seed })).setBlendMode(Phaser.BlendModes.ADD) as Quad
  }
  #push = 0.3

  // ---------------------------------------------------------------------------------------------- its people
  /** So many people as each room should have now. */
  #settle(v: View) {
    if (!this.#pen.need('crew')) { this.#late = true; return }
    const t = this.#pen.scene.textures.get('crew')
    if (!t.has('0')) for (let i = 0; i < 1024; i++) t.add(`${i}`, 0, (i % 32) * 128, Math.floor(i / 32) * 128, 128, 128)
    const want = new Map<Key, number[]>()
    for (const h of v.hexes) want.set(`${h.q},${h.r}`, h.job ? WHO.site : h.dark ? [] : h.module === 'homes' ? WHO.homes : !h.module ? [] : h.crew ? WHO[h.module] : [])
    if (v.extra) want.set(`${v.extra.q},${v.extra.r}`, WHO.site)
    const rooms: Hall[] = []
    for (const [key, room] of this.#rooms) {
      const { q, r, sweep, was } = room, art = sweep >= 1 ? room.art : was?.art // as long as it is rebuilt, people stand in the old one
      if (art) rooms.push({ q, r, art: art as Hall['art'], flip: this.#pen.deep && !!((q + r) & 1) })
      if (sweep < 1 && (!was || was.art === 'site' || was.art === 'bare')) want.delete(key)
    }
    this.#crowd.settle(rooms, want, this.#pen.now.still)
  }
  #calm = false
  #walk(dt: number) {
    const { size, x, y } = this.#shown, { still, eye } = this.#pen.now, on = this.#visible && size > 14, k = (size * 1024) / SIZE, b = this.#body, cx = x + (size * (b.left + b.right)) / 2
    if (still !== this.#calm) { this.#calm = still; if (still) this.#crowd.clear(); this.#moved = true } // nobody stops in the middle of a way
    if (this.#moved && this.#view) { this.#moved = false; this.#settle(this.#view) }
    if (!still) this.#crowd.step(dt)
    const here = new Set(this.#crowd.all)
    for (const [p, body] of this.#people) if (!here.has(p)) { body.destroy(); this.#people.delete(p) }
    for (const p of here) {
      const room = this.#rooms.get(p.at)!
      let body = this.#people.get(p)
      if (!body) this.#people.set(p, (body = this.#pen.scene.add.image(0, 0, 'crew', '0')))
      body.setVisible(on && p.fade > 0)
      if (!on) continue
      const look = ((Math.round((p.face + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8, n = p.who * 128 + look * 16 + (p.work ? 12 + (Math.floor(p.step) % 4) : p.to ? Math.floor(p.step) % 12 : 3)
      const sx = p.x * METRE, dy = p.y * METRE * FLAT - midY(room), go = still ? 0 : drift((sx - midX(room)) / METRE, dy / METRE / FLAT) * k // people stand on the floors: they go along when the floors move and when the ship rolls
      const big = size * 1.76 * METRE * TALL * p.tall, px = x + size * sx - (eye.x * 0.0135 + this.#tilt[0]) * go, py = y + size * (p.y * METRE * FLAT + FLOOR) + (eye.y * 0.01 + this.#tilt[1]) * go
      body.setFrame(`${n}`).setPosition(px, py - big * 0.318 + (px - cx) * this.#roll).setDisplaySize(big, big).setDepth(BASE + room.r * 10 + 3 + dy).setAlpha(p.fade)
      const dark = 1 - 0.5 * Math.min(1, room.cold * 1.3), tint = SHINE[room.art] ?? [1, 0.97, 0.92]
      body.setTint(Phaser.Display.Color.GetColor(...(tint.map((c) => Math.round(255 * Math.min(1, c * dark))) as [number, number, number])))
    }
  }

  // ---------------------------------------------------------------------------------------------- every frame
  /** Where the ship is drawn: its middle on the page. far: where it is on the map, with its width there. near: 0 at the ship, 1 at the map. */
  #visible = false
  update(near: number, far: { x: number; y: number; w: number }) {
    const { ms, still, rem, bare, time } = this.#pen.now, dt = Math.min(ms, 100) / 1000, v = this.#view
    if (this.#late && v) { this.#late = false; this.#outside(v, true); this.#settle(v) }
    this.#visible = !bare && !!v
    const g = this.#glide, to = this.#goal, soft = still ? 1 : 1 - Math.exp(-dt * 9)
    g.k = Math.exp(mix(Math.log(g.k), Math.log(to.k), soft)); g.x = mix(g.x, to.x, soft); g.y = mix(g.y, to.y, soft)
    if (Math.abs(g.k - to.k) < 0.0005 && Math.abs(g.x - to.x) < 0.1 && Math.abs(g.y - to.y) < 0.1) Object.assign(g, to)
    const life = breath(time), calm = still ? 0 : 1 - near
    this.#roll = life.roll * calm; this.#tilt = life.tilt.map((x) => x * calm)
    this.#sway = life.x * rem * g.k * calm; this.#lift = life.y * rem * g.k * calm
    const seen = { k: g.k, x: g.x + this.#sway, y: g.y + this.#lift }, say = `${seen.k.toFixed(4)} ${seen.x.toFixed(1)} ${seen.y.toFixed(1)}`
    if (say !== this.#told) { this.#told = say; this.onGlide(seen) } // the buttons of the page breathe with the rooms
    const grid = { size: this.#grid.size * g.k, x: this.#grid.x * g.k + seen.x, y: this.#grid.y * g.k + seen.y }, b = this.#body
    if (near < 0.0005) this.#shown = grid
    else {
      const mx = (b.left + b.right) / 2, my = (b.high + b.low + DEEP) / 2, p = leave({ x: grid.x + grid.size * mx, y: grid.y + grid.size * my, size: grid.size }, { x: far.x, y: far.y, size: Math.max(0.2, far.w / (b.right - b.left + 5.1)) }, near)
      this.#shown = { size: p.size, x: p.x - p.size * mx, y: p.y - p.size * my }
    }
    this.#draw(dt, time)
    this.#walk(dt)
    this.#mend(dt)
    this.#vent(dt)
    this.#places(this.#visible && near < 0.02, rem)
  }
  /** Where a point of the ship lies in the window now, with the roll of the ship. x, y: in sizes. */
  #where(x: number, y: number): Spot {
    const { size, x: x0, y: y0 } = this.#shown, b = this.#body, dx = size * (x - (b.left + b.right) / 2), dy = size * (y - (b.high + b.low) / 2)
    return { x: x0 + size * x - dy * this.#roll, y: y0 + size * y + dx * this.#roll }
  }
  #draw(dt: number, time: number) {
    const { size } = this.#shown, on = this.#visible, still = this.#pen.now.still, roll = this.#roll, now = performance.now(), real = Math.min(30, (now - this.#at) / 1000), soft = still ? 1 : 1 - Math.exp(-dt * 3.2)
    this.#at = now
    const lay = (o: Quad | null, cx: number, cy: number, w: number, h = w) => { if (!o) return; if (o instanceof Phaser.GameObjects.Shader) this.#pen.lay(o, cx, cy, w, h); else o.setPosition(cx, cy).setDisplaySize(w, h); o.setRotation(roll) }
    const crowd = new Set(this.#crowd.all.map((p) => p.at)), { w: ww, h: wh } = this.#pen.now.size
    for (const [key, room] of this.#rooms) {
      if (!room.back) Object.assign(room, this.#quads(room))
      const p = this.#where(midX(room), midY(room) + LOW), want = key === this.#hot ? 1 : 0, seen = on && p.x > -size * 1.2 && p.x < ww + size * 1.2 && p.y > -size * 1.5 && p.y < wh + size * 1.2
      room.hot += (want - room.hot) * (1 - Math.exp(-dt * 12)); room.open += ((key === this.#pick ? 1 : 0) - room.open) * (1 - Math.exp(-dt * 12))
      room.fresh = Math.max(0, room.fresh - dt * 0.5)
      room.cold = still ? room.aim : room.cold + (room.aim - room.cold) * (1 - Math.exp(-dt * 2.4))
      if (room.sweep < 1) { // by the clock on the wall: a page that was asleep does not show an old building site when it wakes up
        const past = real - Math.max(0, room.wait)
        room.wait -= real
        if (past > 0 && room.back) { room.sweep = Math.min(1, room.sweep + past / 1.8); if (room.sweep >= 1) { room.fresh = 1; this.#clear(room); this.#moved = true } }
      }
      if (seen && room.sweep > 0 && room.sweep < 1) this.#spray(p.x + (chance() - 0.5) * size * 1.6, p.y + ((30 + (1.06 - room.sweep * 1.12) * 980 - 512) / SIZE) * size, 2, 0x9fe8ff)
      for (const [o, show] of [[room.back, true], [room.front, crowd.has(key) || !!room.was], [room.was?.back, true], [room.was?.front, false]] as const) if (o) { o.setVisible(seen && show); lay(o, p.x, p.y, CELL * size) }
    }
    this.#push = still ? 0.3 : 0.2 + 0.05 * Math.sin(time * 0.72) + (this.#view?.flight ? 0.32 : 0.02) + 0.45 * this.#pen.now.fast
    const hot = this.#hot
    for (const m of this.#motors) {
      m.x += (midX(m) - m.x) * soft; m.y += (midY(m) - m.y) * soft
      m.out += ((hot === `${m.q - 1},${m.r}` ? 1 : 0) - m.out) * soft
      const w = 2 * size, p = this.#where(m.x - ROOT / 2 - 0.72 - m.out * ROOT, m.y + 0.24), shake = still ? 0 : Math.sin(time * 31 + m.seed) * size * 0.0022 * this.#push
      if (m.wait > 0) m.wait -= real
      else m.change = Math.min(1, m.change + real / 1.6)
      for (const [o, a] of [[m.body, m.change], [m.old, 1 - m.change * m.change]] as const) if (o) { o.setVisible(on && a > 0); lay(o, p.x, p.y + shake, w); if (o instanceof Phaser.GameObjects.Image) o.setAlpha(a) }
      if (m.old && m.change >= 1) { m.old.destroy(); m.old = null }
      const [dx, dy, wide] = NOZZLE[m.look], long = size * (1.5 + 2.6 * this.#push)
      m.fire.setVisible(on)
      lay(m.fire, p.x - w / 2 + dx * w - long / 2, p.y - w / 2 + dy * w + shake, long, wide * w)
    }
    for (const o of this.#pieces) {
      o.x += (midX(o) - o.x) * soft; o.y += (midY(o) - o.y) * soft
      o.out += ((o.id === 'bridge' && hot === `${o.q + 1},${o.r}` ? 1 : 0) - o.out) * soft
      o.yaw = still ? 0.12 : o.turns * Math.sin(time * 0.21 + o.x * 0.5)
      const p = this.#where(o.x + o.dx + o.out * ROOT, o.y + o.dy), w = o.w * size
      o.body.setVisible(on)
      lay(o.body, p.x, p.y, w)
      if (o.fire) { const [dx, dy, wide] = NOZZLE[OLD], long = size * (0.9 + 1.7 * this.#push); o.fire.setVisible(on); lay(o.fire, p.x - w / 2 + dx * w - long / 2, p.y - w / 2 + dy * w, long, wide * w) }
    }
    for (const l of this.#lamps) {
      const p = this.#where(midX(l) + l.x, midY(l) + l.y), t = ((time + l.phase) % l.beat) / l.beat, light = still ? 0.4 : Math.exp(-t * 9) + 0.12
      l.dot.setVisible(on && size > 10).setPosition(p.x, p.y).setDisplaySize(l.size * size, l.size * size).setAlpha(light * 0.9)
    }
  }
  #puffs: Phaser.GameObjects.Particles.ParticleEmitter | null = null
  #steam = { q: 0, r: 0, side: 1, left: 0, rest: 2.5 }
  /** Now and then the hull lets out steam: a white breath that freezes and is gone. */
  #vent(dt: number) {
    const v = this.#view, s = this.#steam, { size } = this.#shown, rem = this.#pen.now.rem
    if (!v || !this.#visible || this.#pen.now.still || size < 24) return
    if (s.left <= 0) {
      if ((s.rest -= dt) > 0) return
      const open = v.hexes.flatMap((h) => [1, 2].filter((i) => !this.#rooms.has(`${h.q + DIRS[i][0]},${h.r + DIRS[i][1]}`)).map((i) => ({ q: h.q, r: h.r, side: i === 1 ? 1 : -1 }))), h = open[Math.floor(chance() * open.length)]
      Object.assign(s, h ?? {}, { left: h ? 1.1 + chance() * 1.3 : 0, rest: 1.6 + chance() * 3.4 })
      return
    }
    s.left -= dt
    const e = (this.#puffs ??= this.#pen.scene.add.particles(0, 0, 'soft', { lifespan: { min: 900, max: 2300 }, speed: { min: rem * 0.9, max: rem * 2.6 }, scale: { start: rem * 0.0016, end: rem * 0.016 }, alpha: { start: 0.34, end: 0 }, tint: 0xd8ecff, emitting: false }).setDepth(LAYER.near - 18)), p = this.#where(midX(s) + s.side * ROOT * 0.27, midY(s) + FLAT * 0.72 + DEEP * 0.72)
    e.setEmitterAngle(s.side > 0 ? { min: 32, max: 62 } : { min: 118, max: 148 })
    if (chance() < dt * 34) e.emitParticleAt(p.x, p.y, 1)
  }
  #spray(x: number, y: number, n: number, tint: number) {
    const rem = this.#pen.now.rem, e = (this.#sparks ??= this.#pen.scene.add.particles(0, 0, 'soft', { lifespan: { min: 260, max: 820 }, speed: { min: rem * 1.2, max: rem * 7 }, gravityY: rem * 9, scale: { start: rem * 0.0042, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(LAYER.near - 15))
    e.particleTint = tint
    e.emitParticleAt(x, y, n)
  }
  /** Somebody always repairs the outer hull: a small bright light that flickers, and sparks that fall into space. */
  #mend(dt: number) {
    const v = this.#view, { size } = this.#shown, on = this.#visible && size > 24 && !this.#pen.now.still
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
      const at = this.#where(midX(w) + w.x, midY(w) + w.y), light = chance()
      w.dot.setPosition(at.x, at.y).setDisplaySize(size * (0.16 + 0.22 * light), size * (0.16 + 0.22 * light)).setAlpha(0.35 + 0.65 * light)
      if (chance() < dt * 34) this.#spray(at.x, at.y, 1, 0xffcf8a)
    }
  }
  /** The free places around the ship: a thin frame, and the one under the mouse is filled. */
  #places(on: boolean, rem: number) {
    const g = (this.#ghosts ??= this.#pen.scene.add.graphics().setDepth(BASE - 90)), s = this.#shown.size, pale = this.#signs === 'pale', asked = this.#rim.some((p) => `${p.q},${p.r}` === this.#pick) // somebody chooses a place to build
    g.clear().setVisible(on)
    if (!on || this.#signs === 'none') return
    for (const p of this.#rim) {
      const key = `${p.q},${p.r}`, { x: cx, y: cy } = this.#where(midX(p), midY(p)), hot = key === this.#hot || key === this.#pick
      if (!hot && (this.#out?.held.has(key) || (!asked && this.#out?.crossed.has(key)))) continue // an engine stands there, or the lines would run over a mast or a tank
      const corner = (i: number, k: number) => { const a = (Math.PI / 180) * (60 * i - 90); return new Phaser.Math.Vector2(cx + s * k * Math.cos(a), cy + s * k * Math.sin(a) * FLAT) }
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
const NOZZLE = [[0.1, 0.52, 0.62], [0.1, 0.5, 0.5], [0.08, 0.535, 0.3], [0.09, 0.51, 0.46], [0.08, 0.535, 0.3]]
/** The versions of the engine in this order, and as the last one the engine that you have found. HOT, TAIL: the colour of the fire at the nozzle, and farther away. */
const LEVEL = ['1', '2', 'a', 'b'], OLD = 4
const HOT = [[1, 0.62, 0.3], [0.45, 0.75, 1], [0.8, 0.75, 1], [0.5, 1, 0.78], [0.2, 0.45, 1]], TAIL = [[1, 0.28, 0.08], [0.1, 0.3, 1], [0.4, 0.2, 1], [0.05, 0.6, 0.5], [0.04, 0.1, 0.9]]
/** The light in some rooms colours the people in it. */
const SHINE: Partial<Record<RoomArt, number[]>> = { farm_b: [1, 0.82, 0.96], reactor_1: [0.8, 0.95, 1.1], reactor_2: [0.8, 0.95, 1.15], reactor_a: [0.8, 0.95, 1.15], reactor_b: [0.88, 0.8, 1.15], homes_1: [1.05, 0.9, 0.72], homes_2: [1.05, 0.9, 0.72], homes_a: [1.05, 0.9, 0.72], homes_b: [1.05, 0.9, 0.72] }
