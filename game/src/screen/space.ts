/**
 * Draws everything in space: the sky, the suns with their worlds, the black hole, the ways, and what flies home. It never changes a View.
 * Your ship and the map are one place: the camera only moves nearer or farther away. Near your ship the sun and the world below you stand as on a stage, so that you always see them, and on the way out they glide to where they are on the map.
 */
import Phaser from 'phaser'
import type { Sun } from '../rules/numbers.ts'
import { dice } from '../rules/world.ts'
import { airOf, AIR, BELT, boulder, LIGHT, ROCKS, SAME, skyAt, stones, warmth, type Ground, type Look, type Sky, type Stone } from './looks.ts'
import { LAYER, type Pen } from './pen.ts'
import { COMET, HOLE, PLANE, PLANET, REACH, ROCK, SKY, SUNS } from './space-shaders.ts'
import { along, arc, ball, below, BIG, between, gone, holeSize, pass, passer, pose, project, shipSpot, small, stand, sunlight, sunSize, TALL, type Box, type Chart, type Passer, type Point, type Pose, type Seen, type SunSpot, type System, type Way, type World } from './system.ts'

type Quad = Phaser.GameObjects.Shader
type Place = { x: number; y: number; size: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, fit = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n)), ease = (t: number) => { const x = fit(t, 0, 1); return x * x * (3 - 2 * x) }
const color = (c: readonly number[], k = 1) => { const [r, g, b] = c.map((x) => Math.round(fit(x * k, 0, 1) * 255)); return (r << 16) | (g << 8) | b }
/** From a big thing near you to a small one far away: t is 0 near and 1 far. All of it moves as if only the camera went away. */
function leave(near: Place, far: Place, t: number): Place {
  if (t <= 0) return near
  if (t >= 1) return far
  const size = Math.exp(mix(Math.log(Math.max(0.01, near.size)), Math.log(Math.max(0.01, far.size)), t)), k = Math.abs(near.size - far.size) < 0.5 ? 1 - t : (size - far.size) / (near.size - far.size)
  return { size, x: mix(far.x, near.x, k), y: mix(far.y, near.y, k) }
}

// ---------------------------------------------------------------------------------------------- quads that the stage uses too
/** The sky, or a piece of it for a small window. size: of the sky in pixels, if it is not the size of the quad. hole: a black hole that bends it: its place on the quad from the upper left corner, and the radius of its black disc. skies: the one here, the one where you fly, and how much of that you see already. */
export function skyQuad(pen: Pen, more: () => { run?: number; speed?: number; dim?: number; fade?: number; size?: [number, number]; hole?: { x: number; y: number; r: number } | null; skies?: [Sky, Sky, number] } = () => ({})): Quad {
  let there = pen.need('space_a')
  const quad: Quad = pen.quad('Sky', SKY, ['uSky'], [there ? 'space_a' : '__WHITE'], () => {
    const m = more(), [w, h] = m.size ?? [quad.displayWidth, quad.displayHeight], [a, b, blend] = m.skies ?? [SAME, SAME, 0]
    if (!there && pen.need('space_a')) { there = true; quad.setTextures(['space_a']) }
    return { uSize: [w, h], uRun: m.run ?? 0, uSpeed: m.speed ?? 0, uDim: m.dim ?? 1, uFade: there ? m.fade ?? 1 : 0, uHole: m.hole ? [m.hole.x, h - m.hole.y, m.hole.r * 1.55] : [0, 0, 0], uTurnA: a.turn, uTurnB: b.turn, uShift: [...a.shift, ...b.shift], uTintA: a.tint, uTintB: b.tint, uBlend: blend }
  })
  return quad
}
const GAS = [1, 0.62, 0.33] // the light of what falls into a black hole
/** What the ground looks like from near by, if it is not a picture of its own: fine_NAME. */
const FINE: Partial<Record<Ground, string>> = { earth: 'steppe', ocean: 'rock' }
/** A world. at: where the middle of the ball is, in heights of the quad from its middle. radius: in half heights. back: with a piece of sky behind it. warm: the colour of its sun. lean: how far it leans towards you, as an angle: for a world that is so big that you only see its upper side. A quad made for an asteroid stays one. */
export function planetQuad(pen: Pen, look: () => Look, more: () => { at?: number[]; radius: number; back?: number; clouds?: number; fade: number; lamp?: number; sun?: number[]; lit?: number; warm?: number[]; lean?: number }): Quad {
  if (look().ground === 'stone') {
    const seed = look().spin, { form, pits, tone } = boulder(seed)
    let there = pen.need('map_rock', 'fine_rock')
    const quad: Quad = pen.quad('Rock', ROCK, ['uMap', 'uFine'], there ? ['map_rock', 'fine_rock'] : ['__WHITE', '__WHITE'], () => {
      const m = more(), t = pen.now.time
      if (!there && pen.need('map_rock', 'fine_rock')) { there = true; quad.setTextures(['map_rock', 'fine_rock']) }
      return { uShape: [quad.displayWidth / quad.displayHeight, 1], uAt: m.at ?? [0, 0], uRadius: m.radius * 0.78, uPixels: quad.displayHeight * pen.now.ratio, uSun: m.sun ?? [-0.62, 0.55, 0.56], uWarm: m.warm ?? look().warm, uTurn: [0.3 + 0.32 * Math.sin(t * 0.031 + seed * 9), seed * 11 + t * 0.02, 0.3 * Math.cos(t * 0.023 + seed * 5)], uForm: form, 'uPits[0]': pits, uTone: tone, uSeed: seed * 17, uLit: m.lit ?? 1, uBack: m.back ?? 0, uFade: there ? m.fade : 0 }
    })
    return quad
  }
  const key = (l: Look) => (l.hidden ? 'map_clouds' : `map_${l.ground}`) // what nobody knows is not even loaded
  let map = pen.need(key(look()), 'map_clouds') ? key(look()) : '', near = '', veil = look().hidden ? 1 : 0, clouds = look().clouds
  const quad: Quad = pen.quad('World', PLANET, ['uMap', 'uClouds', 'uFine', 'uPuff'], [map || '__WHITE', map ? 'map_clouds' : '__WHITE', '__WHITE', '__WHITE'], () => {
    const l = look(), m = more(), pixels = quad.displayHeight * pen.now.ratio, want = key(l), fine = `fine_${FINE[l.ground] ?? l.ground}`, step = pen.now.still ? 1 : 1 - Math.exp(-pen.now.ms / 900)
    if (want !== map && pen.need(want, 'map_clouds')) { map = want; quad.setTextures([want, 'map_clouds', '__WHITE', '__WHITE']); near = '' }
    if (map && near !== fine && !l.hidden && pixels * m.radius > 500 && pen.need(fine, 'fine_clouds')) { near = fine; quad.setTextures([map, 'map_clouds', fine, 'fine_clouds']) } // only for a big one
    if (map === want) { veil = pen.now.still ? (l.hidden ? 1 : 0) : fit(veil + ((l.hidden ? 1 : -1) * Math.min(pen.now.ms, 60)) / 2200, 0, 1); clouds += ((m.clouds ?? l.clouds) - clouds) * step } // the clouds open only when the ground below them is the right one
    const sky = l.tone.map((x) => 0.35 + 0.4 * x), air = airOf(l), sun = m.sun ?? [-0.62, 0.55, 0.56], side = Math.hypot(sun[0], sun[1]) || 1
    return {
      uShape: [quad.displayWidth / quad.displayHeight, 1], uAt: m.at ?? [0, 0], uRadius: m.radius, uPixels: pixels, uDetail: pixels * m.radius < 90 ? -0.6 : 0,
      uSun: sun, uWarm: (m.warm ?? l.warm).map((x) => mix(x, 1, veil * 0.6)), uAir: air.map((x, i) => mix(x, sky[i], veil)), uSpin: l.spin + pen.now.time * 0.0035, uTilt: l.tilt, uLean: m.lean ?? 0, uCloud: fit(clouds, 0, 0.98), uVeil: veil, uHaze: l.haze, uRing: l.ring ? 1 : 0,
      uLamp: [...(m.lean ? [sun[0] < 0 ? 0.44 : -0.44, 0.8] : [(-0.8 * sun[0]) / side, (-0.8 * sun[1]) / side]), m.lamp ?? 0, l.ground === 'earth' ? 1 : 0], uRough: near ? 1 : 0, uBack: m.back ?? 0, uLit: m.lit ?? 1, uTone: l.tone, uFade: map ? m.fade : 0,
    }
  })
  return quad
}
/** A living sun. Each quad stays the kind of sun it was made for. size: the radius of its ball, in half heights of the quad. down: how steeply you look down on its disc, as a sine. dull: one that you flew past. Its light only adds to what is behind it. */
export function sunQuad(pen: Pen, sun: () => Sun | 'ours', more: () => { size: number; fade: number; down?: number; dull?: boolean }): Quad {
  const kind = sun(), quad: Quad = pen.quad(`Sun ${kind}`, SUNS[kind], [], [], () => { const m = more(); return { uSolar: m.size, uPixels: (quad.displayHeight / 2) * m.size * pen.now.ratio, uDown: m.down ?? 0.3, uDull: m.dull ? LIGHT[kind].map((x) => 0.2 + 0.62 * x * x) : [1, 1, 1], uFade: m.fade } })
  return quad
}

// ---------------------------------------------------------------------------------------------- the belt of stones around our own sun
const WIDE = 64 // the pixels of a picture
/** Small pictures of stones that the sun lights from the right, a little from above: a row of sharp ones, and one of the same out of focus, as a camera sees what is too near. */
function rocks(scene: Phaser.Scene) {
  if (scene.textures.exists('rocks')) return
  const t = scene.textures.createCanvas('rocks', ROCKS * WIDE, 2 * WIDE)!, d = dice(5, 'rocks'), all = t.context.createImageData(ROCKS * WIDE, 2 * WIDE), blur = 6
  for (let n = 0; n < ROCKS; n++) {
    const waves = [2, 3, 4, 5, 7].map((k) => [k, (0.2 * d()) / Math.sqrt(k), d() * 6.3]), lean = d() * 3.14, flat = 0.55 + 0.35 * d(), pits = Array.from({ length: 7 }, () => { const a = d() * 6.3, r = Math.sqrt(d()) * 0.8; return [r * Math.cos(a), r * Math.sin(a), 0.12 + 0.24 * d()] }), sharp = new Float32Array(WIDE * WIDE * 2)
    for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) {
      const x = ((i + 0.5) / WIDE - 0.5) * 2.7, y = (0.5 - (j + 0.5) / WIDE) * 2.7, u = x * Math.cos(lean) + y * Math.sin(lean), v = (y * Math.cos(lean) - x * Math.sin(lean)) / flat, a = Math.atan2(v, u), edge = 0.86 * (1 + waves.reduce((sum, [k, big, at]) => sum + big * Math.cos(k * a + at), 0)), far = Math.hypot(u, v) / edge
      let [nx, ny] = [x * 0.92, y * 0.92]
      for (const [px, py, big] of pits) { const dx = u - px, dy = v - py, q = Math.hypot(dx, dy) / big; if (q < 1.25) { const k = 2.6 * q * (q < 1 ? -1 : 0.8) * Math.exp(-q * q); nx += k * (dx * Math.cos(lean) - dy * Math.sin(lean)) / big; ny += k * (dx * Math.sin(lean) + dy * Math.cos(lean)) / big } }
      const nz = Math.sqrt(Math.max(0.03, 1 - far * far)), long = Math.hypot(nx, ny, nz), light = Math.max(0, (nx * 0.83 + ny * 0.34 + nz * 0.44) / long)
      sharp[(j * WIDE + i) * 2] = (0.035 + 0.96 * light) * fit((1 - far) * 14 + 0.5, 0, 1)
      sharp[(j * WIDE + i) * 2 + 1] = fit((1 - far) * 14 + 0.5, 0, 1)
    }
    for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) for (const soft of [0, 1]) {
      let c = 0, a = 0, k = 0
      for (let y = soft ? -blur : 0; y <= (soft ? blur : 0); y++) for (let x = soft ? -blur : 0; x <= (soft ? blur : 0); x++) if (x * x + y * y <= blur * blur) {
        k++
        if (i + x < 0 || j + y < 0 || i + x >= WIDE || j + y >= WIDE) continue
        const o = ((j + y) * WIDE + i + x) * 2
        c += sharp[o]; a += sharp[o + 1]
      }
      const o = ((j + soft * WIDE) * ROCKS * WIDE + n * WIDE + i) * 4
      all.data[o] = all.data[o + 1] = all.data[o + 2] = a ? 255 * Math.sqrt(c / a) : 0
      all.data[o + 3] = (255 * a) / k
    }
    for (const soft of [0, 1]) t.add(`${soft}${n}`, 0, n * WIDE, soft * WIDE, WIDE, WIDE)
  }
  t.context.putImageData(all, 0, 0)
  t.refresh()
}

// ---------------------------------------------------------------------------------------------- the space of a run
/** What passes by just now, and how much of it is there. */
interface Passing { what: Passer; key: string; quad: Quad; at: Place; sun: number[]; shown: number }
/** One world. shown: how much of it is there. lit: how bright it is. */
interface Globe { world: World; quad: Quad | null; stone: boolean; r: number; big: boolean; shown: number; lit: number; at: Place; sun: number[]; warm: number[] }
/** One sun, with the lines around it. */
interface Star { sun: SunSpot; quad: Quad | null; kind: Sun | 'ours' | null; dot: Phaser.GameObjects.Image; plane: Quad | null; r: number; at: Place; shown: number; lines: number; down: number }

export class Space {
  /** The camera moves: hide the names meanwhile. */
  onMove: (on: boolean) => void = () => {}
  /** The sun of this place, for the light on your ship. x, y: pixels of the window. */
  readonly light: { x: number; y: number; color: [number, number, number]; power: number } = { x: 0, y: 0, color: [1, 0.95, 0.86], power: 1 }
  #pen: Pen
  #sky: Quad | Phaser.GameObjects.Image | null = null
  #run = 0
  #chart: Chart | null = null
  #late: System | null = null // the flight before the landing, as long as the world still comes nearer
  #pose: Pose | null = null
  #area: Box = { x: 0, y: 0, w: 640, h: 400 }
  #move: { from: Pose; area: Box; was: number; t: number; ms: number; first: boolean } | null = null // the camera is on its way. first: the run begins
  #map = 0 // 0: you are at your ship. 1: you look at a map
  #turn = 1 // where the ship is, also between two turns
  #speed = 0
  #ahead = 0 // how much of the next turn has passed already, 0 to 1
  #ended: number | null = null // since when the run is over
  #globes = new Map<string, Globe>()
  #stars = new Map<string, Star>()
  #hole: Quad | null = null
  #dark: { x: number; y: number; r: number } | null = null // the black hole in the window
  #lines: Phaser.GameObjects.Graphics
  #mark: Phaser.GameObjects.Graphics // you are here
  #skies: { key: string; here: Sky; there: Sky } | undefined
  #blend = 0
  #flat: Phaser.GameObjects.Graphics | null = null // without WebGL: everything is a disc
  #beyond: Phaser.GameObjects.Image
  #flash: Phaser.GameObjects.Image
  #crates: { body: Phaser.GameObjects.Image | null; light: Phaser.GameObjects.Image; at: Point }[] = []
  #letters: { name: string; out: boolean; t: number; ship: () => Point }[] = []
  #rays: Phaser.GameObjects.Graphics | null = null
  #belt: { all: (Stone & { body?: Phaser.GameObjects.Image })[]; from: string } = { all: [], from: '' } // from: where the eye was when they were laid out
  #stay = { at: '', sec: 0 } // how long you have been at this place
  #passer: Passing | null = null
  #shade = 0 // how much of the sun a moon hides

  constructor(pen: Pen) {
    this.#pen = pen
    const { scene } = pen
    if (!scene.textures.exists('glow')) { // a soft light
      const t = scene.textures.createCanvas('glow', 128, 128)!, c = t.context, g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [at, a] of [[0, 1], [0.06, 0.92], [0.14, 0.42], [0.3, 0.16], [0.55, 0.05], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
      t.refresh()
    }
    this.#lines = scene.add.graphics().setDepth(LAYER.world + 6)
    this.#mark = scene.add.graphics().setDepth(LAYER.near - 1)
    this.#beyond = this.#glow(LAYER.world + 4)
    this.#flash = this.#glow(LAYER.ship - 3)
  }
  #glow(depth: number) { return this.#pen.scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setVisible(false) }

  /** 0: you are at your ship. 1: you look at a map. Between: the camera is on its way. */
  get near(): number { return this.#map }
  get moving(): boolean { return !!this.#move }

  /** Everything as it is now, and from where you look at it. The page calls it after every change. opening: begin with a look at all of it. */
  look(c: Chart, opening = false) {
    const was = this.#chart
    if (c.system.lost && was && was.system.seed === c.system.seed && was.system.turn <= c.system.turn) c = { ...c, system: { ...was.system, turn: c.system.turn } } // your ship stays where it was, somewhere on its way
    const s = c.system, { still } = this.#pen.now, fresh = !was || was.system.seed !== s.seed || was.system.turn > s.turn, goal = c.shot === 'ship' ? 0 : 1
    if (!was || was.system.turn !== s.turn) this.#ahead = 0
    this.#chart = c
    if (fresh) { this.#clear(); this.#turn = s.turn; this.#speed = 0; this.#late = null }
    const flown = was && !fresh && was.system.at < s.at ? was.system.ways.find((w) => w.on) : null
    this.#late = !still && was && !fresh && goal === 0 && this.#map < 0.5 && (flown || this.#late) && s.at === (this.#late ?? was.system).at + 1 ? this.#late ?? was.system : null
    for (const world of s.worlds) {
      const old = this.#globes.get(world.id)
      if (old) old.world = world
      else this.#globes.set(world.id, { world, quad: null, stone: false, r: 0, big: false, shown: 0, lit: this.#lit(world, s), at: { x: 0, y: 0, size: 0 }, sun: [-0.6, 0.6, 0.5], warm: [1, 1, 1] })
    }
    for (const [id, g] of this.#globes) if (!s.worlds.some((w) => w.id === id)) { g.quad?.destroy(); this.#globes.delete(id) }
    for (const sun of s.suns) {
      const old = this.#stars.get(sun.id)
      if (old) old.sun = sun
      else this.#stars.set(sun.id, { sun, quad: null, kind: null, dot: this.#glow(LAYER.world + 10), plane: null, r: 0, at: { x: 0, y: 0, size: 0 }, shown: 0, lines: 0, down: 0.3 })
    }
    const { w, h } = this.#pen.now.size, far = opening && !still && fresh ? pose(s, 'suns', { x: w * 0.06, y: h * 0.12, w: w * 0.88, h: h * 0.76 }, c.rem) : null
    if (far) { this.#pose = far; this.#map = 1; this.#area = c.area }
    const moved = (a: object, b: object, much: number) => Object.entries(a).some(([k, x]) => Math.abs(x - (b as Record<string, number>)[k]) > much)
    const other = !was || was.shot !== c.shot || moved(c.area, was.area, 0.5) || (goal === 1 && moved(c.pose, was.pose, 0.002))
    if (!this.#pose || still || (fresh && !far) || was?.rem !== c.rem && !far) { this.#pose = c.pose; this.#area = { ...c.area }; this.#map = goal; this.#stop() }
    else if (other || far) { this.#move = { from: this.#pose, area: { ...this.#area }, was: this.#map, t: 0, ms: far ? 2400 : was!.shot !== c.shot ? (was!.shot === 'ship' || goal === 0 ? 1000 : 850) : moved(c.area, was!.area, 0.5) ? 520 : 800, first: !!far }; this.onMove(true) }
    if (still || fresh) for (const x of [...this.#globes.values(), ...this.#stars.values()]) x.r = 0 // it has its size at once
  }
  #stop() { if (this.#move) { this.#move = null; this.onMove(false) } }
  #clear() {
    for (const g of this.#globes.values()) g.quad?.destroy()
    for (const x of this.#stars.values()) { x.quad?.destroy(); x.dot.destroy(); x.plane?.destroy() }
    this.#globes.clear()
    this.#stars.clear()
  }
  /** A world that does not count any more is darker. */
  #lit(w: World, s: System) { return w.role === 'dark' ? 0.34 : w.role === 'passed' ? 0.5 : w.role === 'next' && !w.on && s.ways.some((x) => x.on) ? 0.6 : 1 }

  update() {
    const p = this.#pen, { now } = p, on = !now.bare, ms = Math.min(now.ms, 100), soon = (t: number) => (now.still ? 1 : 1 - Math.exp(-ms / t)), c = this.#chart
    if (!now.still) this.#run += (ms / 1000) * ((now.bare || !c?.system.ways.some((w) => w.on && w.from < c.system.turn) ? 5 : 26) + 900 * now.fast)
    this.#heaven()
    this.#lines.clear().setVisible(on)
    this.#mark.clear().setVisible(on)
    this.#dark = null
    if (!c || !this.#pose) return
    const s = this.#late ?? c.system, way = s.ways.find((w) => w.on)
    this.#ahead = now.turn && way && !this.#late ? Math.min(1, this.#ahead + now.ms / now.turn) : 0 // it glides on between two turns
    const goal = this.#late ? way!.end : Math.min(way?.end ?? s.turn, s.turn + this.#ahead), pull = way?.hole ? 3.6 : 6.5, dt = ms / 1000 // like a spring without any swing: it starts softly and stops softly. Past the black hole it takes its time
    this.#speed += (pull * pull * (goal - this.#turn) - 2 * pull * this.#speed) * dt
    this.#turn = now.still ? goal : this.#turn + this.#speed * dt
    if (now.still || Math.abs(goal - this.#turn) + Math.abs(this.#speed) < 0.002) { this.#turn = goal; this.#speed = 0 }
    if (this.#late && way!.end - this.#turn < 0.02) { this.#late = null; this.#turn = c.system.turn; this.#speed = 0 }
    this.#camera(c, ms)
    const t = gone(s, this.#turn), map = this.#map, pose1 = this.#pose!, flat = this.#pen.deep ? null : (this.#flat ??= p.scene.add.graphics().setDepth(LAYER.world + 8))
    flat?.clear().setVisible(on)
    this.#between(s, t)
    this.#black(c, s, t, map, pose1, on)
    this.#sunny(c, s, t, map, pose1, on, soon)
    this.#balls(c, s, t, map, pose1, on, soon)
    this.#passing(c, s, map, on, ms)
    this.#layers(pose1)
    this.#paths(c, s, map, pose1, on)
    this.#freight(c, pose1, on, soon(150))
    this.#signals(ms, on)
  }

  // ---------------------------------------------------------------------------------------------- the sky
  /** The sky of the sun where you are goes over into the one of the sun where you fly. */
  #between(s: System, t: number) {
    const sky = (id: string) => { const i = s.suns.findIndex((x) => x.id === id), x = s.suns[i]; return skyAt(s.seed, i, x.role === 'ours' ? 'ours' : x.sun ?? 'yellow') }
    const to = s.ways.find((x) => x.on)?.to?.star ?? s.star, key = `${s.seed} ${s.star} ${to}`
    if (key !== this.#skies?.key) this.#skies = { key, here: sky(s.star), there: sky(to) }
    this.#blend = to === s.star ? 0 : ease(fit(t * 1.6 - 0.3, 0, 1))
  }
  #heaven() {
    const p = this.#pen, { w, h } = p.now.size
    if (!this.#sky) {
      if (!p.need('space_a')) return
      this.#sky = p.deep ? skyQuad(p, () => ({ run: this.#run, speed: p.now.fast, hole: this.#dark, skies: this.#skies && [this.#skies.here, this.#skies.there, this.#blend] })) : p.scene.add.image(0, 0, 'space_a').setOrigin(0)
      this.#sky.setDepth(LAYER.sky)
    }
    if (this.#sky instanceof Phaser.GameObjects.Shader) p.lay(this.#sky, w / 2, h / 2, w, h)
    else this.#sky.setDisplaySize(w, h)
  }

  // ---------------------------------------------------------------------------------------------- the camera
  #camera(c: Chart, ms: number) {
    const live = () => (c.shot === 'ship' ? pose(this.#late ?? c.system, 'ship', this.#area, c.rem, undefined, this.#turn) : c.pose), m = this.#move
    if (!m) { this.#area = { ...c.area }; this.#pose = live(); return }
    m.t = Math.min(1, m.t + Math.min(ms, 60) / m.ms)
    const k = m.t < 0.5 ? 4 * m.t ** 3 : 1 - (2 - 2 * m.t) ** 3 / 2
    this.#area = { x: mix(m.area.x, c.area.x, k), y: mix(m.area.y, c.area.y, k), w: mix(m.area.w, c.area.w, k), h: mix(m.area.h, c.area.h, k) }
    this.#pose = between(m.from, live(), k)
    this.#map = mix(m.was, c.shot === 'ship' ? 0 : 1, k)
    if (m.t === 1) this.#stop()
  }

  // ---------------------------------------------------------------------------------------------- the suns
  #sunny(c: Chart, s: System, t: number, map: number, now: Pose, on: boolean, soon: (t: number) => number) {
    const p = this.#pen, a = this.#area, { w, h } = p.now.size, shot = c.shot === 'ship' ? 'sun' : c.shot, k = small(a, c.rem)
    let best = -1
    for (const x of this.#stars.values()) {
      const { sun } = x, seen = project(sun, now), kind = sun.role === 'ours' ? 'ours' : sun.sun, near = stand(s, sun.id, a, c.rem, t)
      const real = sunSize(sun, seen, shot, c.rem, k), far: Place = { x: seen.x, y: seen.y, size: near || !kind ? real : mix(Math.min(real, fit(0.05 * seen.size, 0.08 * c.rem, 0.3 * c.rem) * BIG[kind]), real, ease(map)) }
      const at = near ? leave(near, far, map) : far, there = (near ? 1 : seen.behind ? 0 : 1) * this.#beside(at, map)
      x.r += (at.size - x.r) * (x.r && !near ? soon(120) : 1)
      x.at = { ...at, size: x.r }
      x.shown += (there * (s.over && map < 0.5 && !near ? 0 : 1) - x.shown) * soon(160)
      x.down = Math.sin(now.pitch)
      const inside = on && x.shown > 0.01 && x.at.x > -400 && x.at.x < w + 400 && x.at.y > -400 && x.at.y < h + 400
      if (kind && near && x.r > best) { // the light for your ship comes from the nearest sun
        best = x.r
        const l = this.light, col = LIGHT[kind], q = soon(200)
        l.x = x.at.x; l.y = x.at.y
        l.color = l.color.map((v, i) => mix(v, col[i], q)) as [number, number, number]
        l.power = mix(l.power, (1 - 0.35 * this.#shade) * fit(0.35 + 0.65 * (near.size / Math.max(1, stand({ ...s, ways: [] }, s.star, a, c.rem, 0)?.size ?? 1)), 0.35, 1), q)
      }
      if (!p.deep) { if (inside) this.#disc(x, kind); this.#ellipses(x, now, map); x.dot.setVisible(false); continue }
      const wake = sun.role === 'passed' ? 0.6 : 1, breath = p.now.still ? 1 : 0.86 + 0.14 * Math.sin(p.now.time * 1.3 + sun.x * 9 + sun.y * 5)
      if (!kind || x.r < 0.7) { // a far light. Nobody has seen yet which sun it is
        x.quad?.setVisible(false)
        const size = (kind ? 2.2 : 2.6) * c.rem * (kind ? 1 : mix(0.55, 1, map))
        x.dot.setVisible(inside).setPosition(x.at.x, x.at.y).setDisplaySize(size, size).setTint(kind ? color(LIGHT[kind], 0.9) : 0xb9c6e6).setAlpha(x.shown * breath * (kind ? 0.9 * wake : 0.85))
      } else {
        x.dot.setVisible(false)
        if (!x.quad || x.kind !== kind) { x.quad?.destroy(); x.kind = kind; x.quad = sunQuad(p, () => kind, () => ({ size: 1 / REACH[kind], fade: x.shown, dull: x.sun.role === 'passed', down: mix(Math.max(0.2, x.down), x.down, this.#map) })) }
        x.quad.setVisible(inside)
        if (inside) p.lay(x.quad, x.at.x, x.at.y, 2 * x.r * REACH[kind])
      }
      this.#rings(x, s, t, map, now, on, soon)
    }
    if (this.#dark && map < 0.5 && s.ways.find((q) => q.on)?.hole) { const l = this.light, q = ease(Math.sin(Math.PI * t) * 1.5), hot = this.#hot()!; l.x = mix(l.x, hot.x, q); l.y = mix(l.y, hot.y, q); l.color = l.color.map((v, i) => mix(v, GAS[i], q)) as [number, number, number]; l.power = Math.max(l.power, 1.8 * q) }
  }
  /** From your ship you see the stones of the belt one by one. On a map they are only dots, and PLANE draws them. */
  #stones(x: Star, now: Pose, map: number, on: boolean) {
    const p = this.#pen, much = on && p.deep ? x.shown * fit(1 - map * 3, 0, 1) * fit(x.lines / 0.2, 0, 1) : 0, { w, h } = p.now.size, belt = this.#belt, from = much < 0.01 ? '' : [...Object.values(now), x.at.x, much, w, h].map((n) => n.toFixed(4)).join()
    if (from === belt.from) return
    belt.from = from
    if (!from) { for (const o of belt.all) o.body?.destroy(); belt.all = []; return }
    if (!belt.all.length) { rocks(p.scene); belt.all = stones() }
    const eye = { x: now.x + now.far * Math.cos(now.pitch) * Math.sin(now.yaw), y: now.y - now.far * Math.cos(now.pitch) * Math.cos(now.yaw) }
    for (const o of belt.all) {
      const at = { x: x.sun.x + o.x, y: x.sun.y + o.y }, seen = project(at, now), y = seen.y - o.high * Math.cos(now.pitch) * seen.size, real = 2.7 * o.size * seen.size, big = Math.max(real, 2.2), inside = !seen.behind && seen.deep > 0.12 && seen.x > -big && seen.x < w + big && y > -big && y < h + big
      if (!inside) { o.body?.setVisible(false); continue }
      const [ax, ay, bx, by] = [x.sun.x - at.x, x.sun.y - at.y, eye.x - at.x, eye.y - at.y], face = 0.5 + (0.5 * (ax * bx + ay * by)) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1), light = 0.3 + 0.7 * face // behind the sun you see their bright side, and before it the dark one
      o.body ??= p.scene.add.image(0, 0, 'rocks', `0${o.look}`).setDepth(LAYER.world + 5).setAngle(o.turn)
      o.body.setVisible(true).setFrame(`${real > 17 ? 1 : 0}${o.look}`).setFlipX(seen.x > x.at.x).setPosition(seen.x, y).setDisplaySize(big, big).setTint(color(o.tone, light)).setAlpha(much * Math.min(1, (real / big) ** 1.4) * fit((seen.deep - 0.12) * 6, 0, 1))
    }
  }
  /** The lines around a sun, on which its worlds are. */
  #rings(x: Star, s: System, t: number, map: number, now: Pose, on: boolean, soon: (t: number) => number) {
    const p = this.#pen, { sun } = x, { w, h } = p.now.size, here = sun.id === s.star, known = sun.role !== 'dark'
    const want = !known ? 0 : mix(here ? 0.32 * fit(1 - t * 4, 0, 1) : 0, sun.role === 'passed' ? 0.28 : here || sun.role === 'next' ? 1 : 0.62, map)
    x.lines += (want - x.lines) * soon(120)
    if (sun.role === 'ours') this.#stones(x, now, map, on)
    if (!on || x.lines < 0.01) { x.plane?.setVisible(false); return }
    const around = Array.from({ length: 12 }, (_, i) => project({ x: sun.x + 3.4 * Math.cos((i * Math.PI) / 6), y: sun.y + 3.4 * Math.sin((i * Math.PI) / 6) }, now)), wide = around.some((q) => q.behind || q.deep < 0.6)
    const left = wide ? 0 : fit(Math.min(...around.map((q) => q.x)), 0, w), right = wide ? w : fit(Math.max(...around.map((q) => q.x)), 0, w), top = wide ? 0 : fit(Math.min(...around.map((q) => q.y)), 0, h), low = wide ? h : fit(Math.max(...around.map((q) => q.y)), 0, h)
    if (right - left < 2 || low - top < 2) { x.plane?.setVisible(false); return }
    x.plane ??= p.quad('Plane', PLANE, [], [], () => {
      const m = this.#pose!, size = p.now.size, ours = x.sun.role === 'ours', q = x.plane!, ahead = this.#chart!.system.at % 2 === 1 && x.sun.role === 'here'
      return {
        uSize: [q.displayWidth, q.displayHeight], uFrom: [q.x - q.displayWidth / 2, size.h - (q.y + q.displayHeight / 2)], uEye: [m.x - x.sun.x, m.y - x.sun.y, m.yaw, m.pitch], uLens: [m.far, m.px, size.h - m.py, m.lens],
        'uRing[0]': Array.from({ length: 4 }, (_, i) => (x.sun.rings[i] ? [x.sun.rings[i], (ahead && i ? 1.15 : 0.72) * x.lines, 0, ahead && i ? 0.7 : 0] : [0, 0, 0, 0])).flat(),
        uBelt: ours ? BELT : [90, 91], uFar: this.#map, uDust: 0.62 * x.lines, uWarm: LIGHT[x.sun.sun ?? 'ours'], uFade: x.shown,
      }
    }).setDepth(LAYER.world + 5)
    x.plane.setVisible(true)
    p.lay(x.plane, (left + right) / 2, (top + low) / 2, right - left, low - top)
  }

  // ---------------------------------------------------------------------------------------------- the worlds
  #balls(c: Chart, s: System, t: number, map: number, now: Pose, on: boolean, soon: (t: number) => number) {
    const p = this.#pen, a = this.#area, { w: W, h: H } = p.now.size, { eye } = p.now, way = s.ways.find((w) => w.on), shot = c.shot, k = small(a, c.rem), far = ease(map)
    const last = s.worlds.find((w) => w.stop === s.at && (w.role === 'here' || w.role === 'been')), near = new Set([s.star, way?.to?.star])
    for (const g of this.#globes.values()) {
      const w = g.world, big = w.id === last?.id || w.id === way?.to?.id, seen = project(w, now), sun = s.suns.find((x) => x.id === w.star)!, want = c.worlds.find((x) => x.world.id === w.id)?.r ?? ball(w, seen, shot === 'ship' ? 'sun' : shot, c.rem, k)
      if (g.big !== big) { g.big = big; if (map < 0.5) g.shown = 0 } // it comes out of the dark at its new place
      const small = map < 0.5 && !big ? ball(w, seen, 'ship', c.rem, k) : want
      g.r += (small - g.r) * (g.r ? soon(160) : 1)
      g.lit += (this.#lit(w, s) - g.lit) * soon(350)
      g.shown += ((big || (near.has(w.star) && !seen.behind && !s.over) ? (big ? 1 : this.#beside(seen, map)) : far) - g.shown) * (big ? soon(90) : soon(map > 0.5 ? 120 : 260))
      let at: Place = { x: seen.x, y: seen.y, size: g.r }, from = sunlight(w, sun, now)
      const lit = this.#stars.get(w.star)!, warm = warmth(lit.kind ?? w.sun ?? 'ours'), full = big && map < 1
      if (full) { // near your ship it is big: right below you, or it comes from the right and goes to the left
        const next = w.id === way?.to?.id, rock = w.look.ground === 'stone', big = below(a, W, t, next, rock), gone = next ? t <= 0.34 : t >= 0.66
        at = leave({ size: s.over ? 0 : big.size, x: big.x - eye.x * 9, y: big.y + eye.y * 7 }, at, map)
        const side = fit((this.light.x - at.x) / (a.w * 0.3), -1, 1), up = (rock ? 0.4 : 0.24) + 0.4 * (1 - Math.abs(side)), n = Math.hypot(side, up) // the sun stands behind it: one half of what you see is day, and it is night on the side away from the sun
        from = [mix(side / n, from[0], map), mix(up / n, from[1], map), mix(rock ? 0.26 : 0.14, from[2], map)]
        if (gone && map < 0.002) at.size = 0
      }
      g.at = at
      g.sun = from
      const hot = map < 0.5 ? this.#hot() : null
      g.warm = warm
      if (hot && at.size) { // a black hole gives light too, or its gas does
        const x = hot.x - at.x, y = at.y - hot.y, d = Math.hypot(x, y), q = 0.85 * ease((7 - d / (this.#dark!.r + at.size * 0.5)) / 3) * (1 - ease(map * 2)), n = Math.hypot(x, y, 0.35 * d) || 1
        g.sun = from.map((v, i) => mix(v, [x / n, y / n, 0.35 * d / n][i], q)) as [number, number, number]
        g.warm = warm.map((v, i) => mix(v, 1.25 * GAS[i], q))
      }
      const visible = on && g.shown > 0.004 && at.size > 0.4 && at.x > -at.size * 2.4 && at.x < W + at.size * 2.4 && at.y > -at.size * 2.4 && at.y < H + at.size * 2.4
      if (!p.deep) { if (visible) this.#plain(g); continue }
      if (!visible) { g.quad?.setVisible(false); continue }
      const stone = w.look.ground === 'stone'
      if (!g.quad || g.stone !== stone) { g.quad?.destroy(); g.stone = stone; g.quad = planetQuad(p, () => g.world.look, () => ({ radius: g.stone ? 0.62 : g.world.look.ring ? 0.46 : 0.8, fade: g.shown, lamp: g.world.lamp, sun: g.sun, lit: g.lit, warm: g.warm, lean: g.big ? 0.82 * (1 - ease(this.#map)) : 0 })) }
      p.lay(g.quad, at.x, at.y, (2 * at.size) / (stone ? 0.62 * 0.78 : w.look.ring ? 0.46 : 0.8))
      g.quad.setVisible(true)
    }
  }

  // ---------------------------------------------------------------------------------------------- the black hole
  #black(c: Chart, s: System, t: number, map: number, now: Pose, on: boolean) {
    const p = this.#pen, a = this.#area, past = s.ways.find((w) => w.on)?.hole ? pass(a, t) : null
    if (!s.hole || !on || (map < 0.004 && (!past || t <= 0 || t >= 1))) { this.#hole?.setVisible(false); return }
    const seen = project(s.hole, now), far = { x: seen.x, y: seen.y, size: holeSize(seen, c.shot === 'ship' ? 'sun' : c.shot, c.rem, small(a, c.rem)) }
    const at = past && t > 0 && t < 1 ? leave({ ...past, x: past.x - p.now.eye.x * 5, y: past.y + p.now.eye.y * 4 }, far, map) : { ...far, size: far.size * ease(map * 1.4) }
    if (at.size < 0.5) { this.#hole?.setVisible(false); return }
    this.#dark = { x: at.x, y: at.y, r: at.size }
    if (!p.deep) { this.#flat!.fillStyle(0xffb46a, 0.3).fillCircle(at.x, at.y, at.size * 1.6).fillStyle(0xffc890, 0.8).fillEllipse(at.x, at.y, at.size * 5.4, at.size * 1.2, 96).fillStyle(0x000000, 1).fillCircle(at.x, at.y, at.size).lineStyle(1.5, 0xfff0d8, 1).strokeCircle(at.x, at.y, at.size); return }
    const wide = 9.4, high = 6.4 // of the quad, in radii of the black disc
    this.#hole ??= p.quad('Hole', HOLE, [], [], () => { const q = this.#hole!, big = ease(q.displayHeight / high / 60); return { uShape: [q.displayWidth / q.displayHeight, 1], uRadius: 2 / high, uPixels: q.displayHeight * p.now.ratio, uTip: mix(0.3, 0.115, big) + p.now.eye.y * 0.02, uRoll: mix(-0.12, -0.2, big) + p.now.eye.x * 0.02, uGas: 1 } })
    this.#hole.setVisible(true)
    p.lay(this.#hole, at.x, at.y, at.size * wide, at.size * high)
  }

  /** The brightest place of its gas is on the left, where the gas runs towards you. */
  #hot() { const d = this.#dark; return d && { x: d.x - 1.7 * d.r, y: d.y - 0.3 * d.r } }
  /** Near the black hole you see no other sun and no small world: their light is bent away with the sky. 0 to 1. */
  #beside(p: Point, map: number) { const d = map < 0.5 ? this.#dark : null; return d ? ease((Math.hypot(p.x - d.x, p.y - d.y) / d.r - 1.7) / 1.2) : 1 }

  /** Now and then something passes while your ship stands at a world. It means nothing, and with "Less movement" nothing comes. */
  #passing(c: Chart, s: System, map: number, on: boolean, ms: number) {
    const p = this.#pen, a = this.#area, { rem } = c, { x: X, y: Y } = this.light, here = `${s.seed} ${s.at}`, still = p.now.still || !p.deep
    if (this.#stay.at !== here) this.#stay = { at: here, sec: 0 }
    const stay = on && !s.over && !this.#late && !s.ways.some((w) => w.on && w.from < s.turn) && !p.now.turn, star = s.suns.find((x) => x.id === s.star)!
    if (stay) this.#stay.sec += ms / 1000
    const what = still || !stay ? null : passer(s.seed, s.at, star.sun, this.#stay.sec), key = what ? `${here} ${what.kind} ${what.roll[0]}` : ''
    let q = this.#passer
    this.#shade = 0
    if (q && (still || (q.key !== key && q.shown < 0.01))) { q.quad.destroy(); q = this.#passer = null }
    if (!q && what && map < 0.5) {
      const look: Look = { ground: what.kind === 'stone' ? 'stone' : 'rock', hidden: false, clouds: 0, haze: 0, size: 1, ring: false, spin: what.roll[1], tilt: 0.3, tone: [1, 1, 1], warm: warmth(star.sun ?? 'ours'), day: [1, 1, 1], fog: [0, 0, 0, 0] }
      const made: Passing = q = this.#passer = { what, key, at: { x: 0, y: 0, size: 1 }, sun: [0, 0, 1], shown: 0, quad: what.kind === 'comet'
        ? p.quad('Comet', COMET, [], [], () => { const d = Math.hypot(made.at.x - X, made.at.y - Y) || 1; return { uWay: [(made.at.x - this.light.x) / d, (this.light.y - made.at.y) / d], uFade: made.shown } })
        : planetQuad(p, () => look, () => ({ radius: 0.8, fade: made.shown, sun: made.sun, lit: what.kind === 'stone' ? 0.62 : 1 })) }
      q.quad.setDepth(what.kind === 'comet' ? LAYER.world + 7 : LAYER.world + 70)
    }
    if (!q) return
    if (what && q.key === key) q.what = what
    const { kind, way, roll: [i, j, k] } = q.what, edge = ease(Math.min(way, 1 - way) * (kind === 'moon' ? 5 : 8))
    if (kind === 'moon') { // across the sun, a little above or below its middle
      const r = this.#stars.get(s.star)!.r, size = Math.max(0.28 * rem, r * (0.2 + 0.16 * i)), wide = r * 2 + 4.6 * rem, tip = (j - 0.5) * 0.9, u = (2 * way - 1) * (k < 0.5 ? 1 : -1), off = (i - 0.5) * r * 0.7
      q.at = { x: X + u * wide * Math.cos(tip) - off * Math.sin(tip), y: Y + u * wide * Math.sin(tip) + off * Math.cos(tip), size }
      const dx = X - q.at.x, dy = q.at.y - Y, n = Math.hypot(dx, dy) || 1, over = fit(n / (r * 1.6), 0, 1)
      q.sun = [(dx / n) * over, (dy / n) * over, -0.55] // the sun is behind it: you see its dark side, and a thin bright edge
      this.#shade = q.shown * fit((r + size - n) / (2 * size), 0, 1)
    } else if (kind === 'stone') { // through the sky above your ship
      const u = j < 0.5 ? 1 - way : way
      q.at = { x: a.x + a.w * mix(-0.04, 1.04, u), y: a.y + a.h * (0.05 + 0.1 * i) + a.h * 0.07 * (k - 0.5) * u, size: rem * (0.8 + 0.7 * k) }
      const dx = X - q.at.x, dy = q.at.y - Y, n = Math.hypot(dx, dy) || 1
      q.sun = [(dx / n) * 0.9, (dy / n) * 0.9, 0.3]
    } else q.at = { x: a.x + a.w * (0.2 + 0.16 * i) + rem * 2.4 * (way - 0.5), y: a.y + a.h * (0.06 + 0.1 * j) + rem * 0.9 * (0.5 - way), size: rem * (5.5 + 2.5 * k) }
    q.shown += ((q.key === key ? edge * (kind === 'comet' ? 0.8 : 1) : 0) * fit(1 - map * 4, 0, 1) - q.shown) * (1 - Math.exp(-ms / 260))
    q.quad.setVisible(on && q.shown > 0.004)
    p.lay(q.quad, q.at.x, q.at.y, (2 * q.at.size) / (kind === 'comet' ? 1 : kind === 'stone' ? 0.8 * 0.78 : 0.8))
  }

  /** What is nearer stands in front. */
  #layers(now: Pose) {
    const list: { o: Phaser.GameObjects.Shader | Phaser.GameObjects.Image | null; deep: number }[] = []
    for (const g of this.#globes.values()) list.push({ o: g.quad, deep: g.big && this.#map < 0.5 ? 0 : project(g.world, now).deep })
    for (const x of this.#stars.values()) list.push({ o: x.quad, deep: project(x.sun, now).deep }, { o: x.dot, deep: project(x.sun, now).deep })
    const s = this.#chart!.system
    if (this.#hole && s.hole) list.push({ o: this.#hole, deep: this.#map < 0.5 ? 99 : project(s.hole, now).deep })
    list.sort((a, b) => b.deep - a.deep).forEach(({ o }, i) => { const d = LAYER.world + 12 + i; if (o && o.depth !== d) o.setDepth(d) })
  }

  // ---------------------------------------------------------------------------------------------- lines
  #paths(c: Chart, s: System, map: number, now: Pose, on: boolean) {
    const g = this.#lines, far = ease(map * 1.3 - 0.3), { rem } = c, { time, still } = this.#pen.now
    this.#beyond.setVisible(false)
    this.#flash.setVisible(false)
    if (!on) return
    if (!s.over) this.#ended = null
    else this.#answer(s, now, far, rem)
    if (far < 0.01) return
    const at = (p: Point) => project(p, now), stroke = (w: Way, a: number, b: number, wide: number, col: number, alpha: number) => { // a: from which turn, b: until which
      const n = w.path.length - 1, i0 = fit((a - w.from) / (w.end - w.from), 0, 1) * n, i1 = fit((b - w.from) / (w.end - w.from), 0, 1) * n
      if (i1 - i0 < 0.01) return
      const line = [i0, ...Array.from({ length: Math.max(0, Math.ceil(i1) - Math.floor(i0) - 1) }, (_, i) => Math.floor(i0) + 1 + i), i1].map((i) => { const q = Math.min(n - 1, Math.floor(i)); return at({ x: mix(w.path[q].x, w.path[q + 1].x, i - q), y: mix(w.path[q].y, w.path[q + 1].y, i - q) }) }).filter((q) => !q.behind)
      g.lineStyle(wide, col, alpha).beginPath()
      line.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)))
      g.strokePath()
    }
    for (const w of s.trail) { stroke(w, w.from, w.end, 5, 0xf2b45a, far * 0.1); stroke(w, w.from, w.end, 1.7, 0xf6c97e, far * 0.8) } // where you have been
    const chosen = s.ways.some((w) => w.on)
    for (const w of s.ways) {
      const col = w.on ? 0xf6c97e : 0xb4c6ea, strong = far * (w.on ? 1 : chosen ? 0.26 : 0.75), n = w.end - w.from
      if (w.on) { stroke(w, w.from, this.#turn, 5, 0xf2b45a, strong * 0.12); stroke(w, w.from, this.#turn, 1.9, col, strong * 0.95) }
      stroke(w, w.on ? this.#turn : w.from, w.end, w.on ? 1.5 : 1.2, col, strong * 0.36)
      for (let i = 1; i < n; i++) { // one dot is one turn
        const q = at(along(w, w.from + i)), past = w.on && w.from + i < this.#turn + 0.05, r = fit(q.size * 0.035, 1.9, 4.2) * (w.on ? 1.15 : 1)
        if (q.behind) continue
        g.fillStyle(0x05070d, strong * 0.9).fillCircle(q.x, q.y, r + 1.6).fillStyle(col, strong * (past ? 0.45 : 1)).fillCircle(q.x, q.y, r)
        if (w.hole) g.lineStyle(1, 0xffc890, strong * 0.8).strokeCircle(q.x, q.y, r + 3.2) // here two turns pass outside
      }
    }
    if (c.shot === 'suns') { // your ship is small here, so a mark says where you are
      const { x, y, w } = this.ship(), g = this.#mark, a = ease(far * 3 - 2), top = y - w * TALL - (0.42 + (still ? 0 : 0.1 * Math.sin(time * 2.2))) * rem, half = 0.44 * rem, high = 0.6 * rem
      const tip = [{ x, y: top }, { x: x - half, y: top - high }, { x, y: top - high * 0.72 }, { x: x + half, y: top - high }] as Phaser.Math.Vector2[]
      g.lineStyle(3.4, 0x05070d, 0.8 * a).strokePoints(tip, true).fillStyle(0xffffff, a).fillPoints(tip, true)
      for (const [from, to] of [[200, 340], [20, 160]]) {
        const arc = Array.from({ length: 25 }, (_, i) => { const u = ((from + ((to - from) * i) / 24) * Math.PI) / 180; return { x: x + w * 0.55 * Math.cos(u), y: y + w * TALL * Math.sin(u) } }) as Phaser.Math.Vector2[]
        g.lineStyle(3.4, 0x05070d, 0.5 * a).strokePoints(arc).lineStyle(1.4, 0xffffff, 0.85 * a).strokePoints(arc)
      }
    }
    // the edge: a dashed line that nobody has drawn
    const edge = s.edge.map(at), glint = still ? 0 : time * 0.35
    for (let i = 0; i + 1 < edge.length; i++) {
      const u = i / (edge.length - 1), end = Math.sin(u * Math.PI) ** 0.7, q = edge[i], r = edge[i + 1]
      if (i % 2) continue
      g.lineStyle(1.5, 0x9fb3dc, far * end * (0.5 + 0.22 * Math.sin(i * 0.5 - glint * 6))).lineBetween(q.x, q.y, r.x, r.y)
    }
  }
  /** Behind the edge. There is nothing. Your ship blinks twice into the dark. After a while something very far away blinks back, three times, and from then on you can just see it. Nobody explains it. */
  #answer(s: System, now: Pose, far: number, rem: number) {
    const { time, still } = this.#pen.now, a = this.#area, gone = time - (this.#ended ??= time), seen = project(s.beyond, now), at = leave({ x: a.x + a.w * 0.86, y: a.y + a.h * 0.2, size: 1 }, { x: seen.x, y: seen.y, size: 1 }, this.#map)
    const t = gone % 11, blink = (from: number, wide: number) => Math.exp(-(((t - from) / wide) ** 2)), mine = blink(2.4, 0.13) + blink(3, 0.13), back = blink(6, 0.2) + blink(6.75, 0.2) + blink(7.7, 0.26), known = still ? 1 : ease((gone - 6) / 2)
    const size = rem * (still ? 2.4 : 1.7 + 2.6 * back)
    this.#beyond.setVisible(true).setPosition(at.x, at.y).setDisplaySize(size, size).setTint(0xcfe4ff).setAlpha(still ? 0.8 : 0.34 * known + 0.66 * Math.min(1, back))
    if (still || mine < 0.02 || far < 0.5) return
    const ship = this.ship()
    this.#flash.setVisible(true).setPosition(ship.x + ship.w * 0.42, ship.y).setDisplaySize(rem * 3.4 * mine, rem * 3.4 * mine).setTint(0xffd9a0).setAlpha(Math.min(1, mine) * far)
  }

  // ---------------------------------------------------------------------------------------------- what flies home, and letters
  /** A container with a light. */
  #freight(c: Chart, now: Pose, on: boolean, step: number) {
    const { home } = c.system, p = this.#pen, { textures } = p.scene, { time, still } = p.now, there = p.need('parts')
    if (there && !textures.get('parts').has('pod')) textures.get('parts').add('pod', 0, 512, 0, 512, 512)
    while (this.#crates.length > home.length) { const x = this.#crates.pop()!; x.body?.destroy(); x.light.destroy() }
    while (this.#crates.length < home.length) this.#crates.push({ body: null, light: this.#glow(LAYER.ship - 7), at: { ...home[this.#crates.length].at } })
    home.forEach((f, i) => {
      const x = this.#crates[i], size = mix(1.25, c.shot === 'suns' ? 1.25 : 1.6, this.#map) * c.rem
      if (there && !x.body) x.body = p.scene.add.image(0, 0, 'parts', 'pod').setDepth(LAYER.ship - 6).setAngle(150)
      x.at = Math.hypot(f.at.x - x.at.x, f.at.y - x.at.y) > 8 ? { ...f.at } : arc(x.at, f.at, step)
      const q = project(x.at, now), clear = this.#beside(q, this.#map), seen = on && !q.behind && clear > 0.01
      x.body?.setVisible(seen).setPosition(q.x, q.y).setDisplaySize(size, size).setAlpha(clear)
      x.light.setVisible(seen).setPosition(q.x, q.y).setDisplaySize(size * 3.4, size * 3.4).setTint(0xffd9a0).setAlpha(clear * (0.6 + (still ? 0 : 0.25 * Math.sin(time * 3 + i))))
    })
  }
  /** Where the ship stands on the map right now: its middle and its width. */
  ship(): { x: number; y: number; w: number } {
    const c = this.#chart, s = this.#late ?? c?.system
    if (!c || !s || !this.#pose) return { x: 0, y: 0, w: 1 }
    const { x, y, w } = shipSpot(s, this.#pose, c.shot === 'ship' ? 'sun' : c.shot, this.#area, c.rem, this.#turn), first = this.#move?.first ? Math.max(0.001, ease((this.#move.t - 0.34) / 0.3)) : 1 // at the start of a run it rises from Earth when the camera comes near
    return { x, y, w: w * first }
  }
  /** Where a world is in the window now, for a big one a place on its ground: an asteroid is flatter than a ball. What lies outside is at the edge, and what lies behind you is on the left: from there you come. */
  spot(name: string): Point | null {
    const g = [...this.#globes.values()].find((x) => x.world.name === name), { w, h } = this.#pen.now.size, a = this.#area
    if (!g || !this.#pose) return null
    const q: Seen = project(g.world, this.#pose), p = g.big && this.#map < 0.5 ? { x: g.at.x, y: g.at.y - g.at.size * (g.stone ? 0.58 : 0.86) } : q.behind ? { x: -14, y: a.y + a.h * 0.3 } : q
    return { x: fit(p.x, -14, w + 14), y: fit(p.y, -14, h + 14) }
  }
  /** A letter is light. It runs from the world where it was written to your ship, or the other way when you write. wait: it leaves that much later, in seconds. ship: where the ship is. */
  signal(name: string, out: boolean, wait: number, ship: () => Point) { const { still, bare } = this.#pen.now; if (!still && !bare) this.#letters.push({ name, out, t: -wait / 0.8, ship }) }
  #signals(ms: number, on: boolean) {
    if (!this.#letters.length && !this.#rays) return
    const g = (this.#rays ??= this.#pen.scene.add.graphics().setDepth(LAYER.ship - 2).setBlendMode(Phaser.BlendModes.ADD)), r = this.#pen.now.rem
    g.clear().setVisible(on)
    this.#letters = this.#letters.filter((l) => (l.t += Math.min(ms, 60) / 800) < 1.6)
    for (const l of this.#letters) {
      const world = this.spot(l.name), ship = l.ship()
      if (!world || l.t < 0) continue
      const [a, b] = l.out ? [ship, world] : [world, ship], bow = (b.x - a.x) * 0.08, at = (t: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) - Math.sin(t * Math.PI) * Math.abs(bow) }), col = l.name === 'Earth' ? 0xffc27a : 0x8fe3f0, head = Math.min(1, l.t)
      for (let i = 0; i < 16; i++) { // the tail
        const p = at(Math.max(0, l.t - 0.34 + i * 0.02)), q = at(Math.max(0, l.t - 0.32 + i * 0.02))
        if (l.t - 0.34 + i * 0.02 < 1) g.lineStyle(r * (0.03 + i * 0.008), col, 0.05 + i * 0.045).lineBetween(p.x, p.y, q.x, q.y)
      }
      const p = at(head), late = Math.max(0, (l.t - 1) / 0.6)
      if (l.t < 1) g.fillStyle(col, 0.22).fillCircle(p.x, p.y, r * 0.42).fillStyle(0xffffff, 0.95).fillCircle(p.x, p.y, r * 0.15)
      else g.lineStyle(r * 0.12 * (1 - late), col, 0.8 * (1 - late)).strokeCircle(p.x, p.y, r * (0.4 + late * 2.2))
    }
  }

  // ---------------------------------------------------------------------------------------------- without WebGL
  #disc(x: Star, kind: Sun | 'ours' | null) {
    const g = this.#flat!, { x: X, y: Y } = x.at, r = Math.max(1.4, x.r), col = kind ? color(LIGHT[kind]) : 0xb9c6e6, a = x.shown * (x.sun.role === 'passed' ? 0.5 : 1)
    if (!kind) { g.fillStyle(col, 0.5 * a).fillCircle(X, Y, r); return }
    if (kind === 'young') g.lineStyle(r * 0.7, 0xb8683a, 0.55 * a).strokeEllipse(X, Y, r * 5.6, r * 2)
    if (kind === 'dead') g.lineStyle(1.5, 0x9fc4f0, 0.7 * a).lineBetween(X - r * 14, Y + r * 6, X + r * 14, Y - r * 6)
    g.fillStyle(col, 0.22 * a).fillCircle(X, Y, r * 1.8).fillStyle(kind === 'red' ? 0xc8401c : kind === 'yellow' || kind === 'ours' ? 0xffe2a6 : col, a)
    if (kind === 'two') g.fillCircle(X - r * 0.8, Y, r * 0.74).fillStyle(0xcfe0ff, a).fillCircle(X + r, Y, r * 0.53)
    else g.fillCircle(X, Y, r)
  }
  #ellipses(x: Star, now: Pose, map: number) {
    if (x.sun.role === 'dark' || map < 0.02) return
    for (const r of x.sun.rings) {
      const line = Array.from({ length: 65 }, (_, i) => project({ x: x.sun.x + r * Math.cos((i * Math.PI) / 32), y: x.sun.y + r * Math.sin((i * Math.PI) / 32) }, now)).filter((q) => !q.behind)
      this.#lines.lineStyle(1.2, 0x7f95c4, 0.45 * map * (x.sun.role === 'passed' ? 0.5 : 1)).strokePoints(line.map((q) => new Phaser.Math.Vector2(q.x, q.y)))
    }
  }
  #plain(g: Globe) {
    const { look } = g.world, col = look.ground === 'stone' ? [0.5, 0.48, 0.45] : look.hidden ? look.tone.map((v) => v * 0.7) : AIR[look.ground], f = this.#flat!, r = g.at.size * (look.ground === 'stone' ? 0.8 : 1)
    f.fillStyle(0x05070d, 1).fillCircle(g.at.x, g.at.y, r).fillStyle(color(col, 0.8), g.shown * g.lit).fillCircle(g.at.x, g.at.y, r)
  }
}
