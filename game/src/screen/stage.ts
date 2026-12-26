/**
 * Everything that is drawn: one canvas behind the whole page. It draws a View and never changes it.
 * From back to front: the sky, the sun with its orbits and worlds, the ship, and the windows. The ship and the map are one space: the camera only moves nearer or farther away.
 * A window is a hole in the page with data-window, and data-art says which picture the hole shows. So the page decides where a picture is, and the stage makes it deep.
 */
import Phaser from 'phaser'
import { N } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { RIM, roomArt, ROOMS, SEATS, type Ground, type Look, type RoomArt } from './art.ts'
import { CLASSROOM, PAINTING, PLANE, PLANET, ROOM, SKY, SUN } from './shaders.ts'
import { along, arc, ball, between, pose, project, shipSpot, sunlight, sunSize, type Box, type Chart, type Point, type Pose, type World } from './system.ts'

type Uniforms = Record<string, number | number[]>
type Part = Phaser.GameObjects.Shader | Phaser.GameObjects.Image
/** Where a room lies on the page, in pixels, counted from the corner of the ship's part. size: from the middle to a corner. */
export interface Place { x: number; y: number; size: number }

const FLAT = 0.766 // the ship is seen from above at 50 degrees, so its rows are closer together
const HULL = 0.53 // how far the front of a room goes down, in sizes
const BIGGEST = 4.6 // of a room, in rem
const LAYER = { sky: 0, world: 10, ship: 100, near: 400, cover: 450, window: 500 }
/** Light over each ground, as the air scatters it. */
const AIR: Record<Ground, number[]> = {
  earth: [0.34, 0.6, 1], green: [0.4, 0.7, 1], ocean: [0.3, 0.66, 1], steppe: [0.72, 0.72, 0.66], desert: [0.95, 0.64, 0.4], ice: [0.6, 0.82, 1], taiga: [0.5, 0.76, 0.96], scorched: [1, 0.42, 0.2], rock: [0.55, 0.6, 0.72],
}
/** The width of each picture for a height of 1, and which part stays in view when a window is narrower or lower. */
const SHAPE: Record<string, { wide: number; x: number; y: number }> = {
  offer: { wide: 1024 / 688, x: 0.5, y: 0.35 }, land: { wide: 2688 / 1520, x: 0.4, y: 0.25 }, key: { wide: 2688 / 1520, x: 0.5, y: 0.6 }, end: { wide: 2688 / 1520, x: 0.5, y: 0.5 }, class: { wide: 2336 / 1744, x: 0.5, y: 0.5 },
}

/** One picture in one window. want: 1 while it is shown, 0 when another one takes its place. */
interface Painter { id: string; key: string; parts: Part[]; fade: number; want: number; put(box: Box): void; tell(state: Record<string, unknown>): void }
interface Room { inside: Part; frame: Phaser.GameObjects.Image; art: RoomArt; cold: number; light: number; hot: number; q: number; r: number; seed: number }
/** One world. r: its size on the map, in pixels. big: it is the one below your ship, or the one that you fly to, or the one that you have just left. shown: how much of it is there. lit: how bright it is. */
interface Globe { world: World; quad: Phaser.GameObjects.Shader | null; map: string; r: number; big: boolean; shown: number; lit: number; clouds: number; lamp: number; sun: number[]; ring: boolean }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }
/** From a big thing near you to a small one far away: t is 0 near and 1 far. All of it moves as if only the camera went away. */
function leave(near: { x: number; y: number; size: number }, far: { x: number; y: number; size: number }, t: number) {
  const size = Math.exp(mix(Math.log(near.size), Math.log(far.size), t)), k = Math.abs(near.size - far.size) < 0.01 ? 1 - t : (size - far.size) / (near.size - far.size)
  return { size, x: mix(far.x, near.x, k), y: mix(far.y, near.y, k) }
}

export class Stage extends Phaser.Scene {
  /** Nothing moves by itself: for players who asked for less movement. */
  still = false
  /** Only the sky and one big window: the first screen, and the end of a run. */
  bare = false
  #ratio = 1
  #most = 1 // the ratio that the screen really has
  #rem = 16
  #size = { w: 640, h: 400 }
  #area: Box = { x: 0, y: 0, w: 640, h: 400 } // the part of the page where the ship is
  #free = { top: 0, bottom: 0 } // what the page needs above and below the ship
  #grid = { size: 40, x: 0, y: 0 }
  #kept: { w: number; h: number; n: number; seed: number } | null = null
  #view: View | null = null
  #rim: { q: number; r: number }[] = []
  #signs: 'none' | 'pale' | 'bright' = 'none'
  #eye = { x: 0, y: 0 }
  #mouse = { x: 0, y: 0, at: -9 }
  #time = 0
  #run = 0
  #speed = 0
  #asked = new Set<string>()
  #sky: Part | null = null
  #rooms = new Map<string, Room>()
  #ghosts: Phaser.GameObjects.Graphics | null = null
  #engines: { body: Phaser.GameObjects.Image; fire: Phaser.GameObjects.Image; seed: number }[] = []
  #specks: { dot: Phaser.GameObjects.Image; x: number; y: number; z: number }[] = []
  #hot: string | null = null
  #chart: Chart | null = null
  #pose: Pose | null = null
  #move: { from: Pose; was: number; t: number; ms: number; first: boolean } | null = null // the camera is on its way. first: the run begins
  #map = 0 // 0: you are at your ship. 1: you look at the map
  #turn = 1 // where the ship is on the map, also between two turns
  #shown = { size: 40, x: 0, y: 0 } // the ship as it is drawn now. On the page it is always at #grid
  #body = { left: 0, right: 0, high: 0, low: 0 } // how far its rooms reach, in sizes of a room
  #globes = new Map<string, Globe>()
  #sun: Phaser.GameObjects.Shader | null = null
  #plane: Phaser.GameObjects.Shader | null = null
  #lines: Phaser.GameObjects.Graphics | null = null
  #glow: Phaser.GameObjects.Image | null = null
  #crates: { body: Phaser.GameObjects.Image; light: Phaser.GameObjects.Image }[] = []
  #letters: { name: string; out: boolean; t: number }[] = [] // light on its way, t: from 0 to 1, and then a ring
  #rays: Phaser.GameObjects.Graphics | null = null
  #sunR = 10
  #two: [string, string | null] = ['', null] // the world below the ship, or the last one, and the one that you fly to
  #way = 0 // from 0, the last world, to 1, the next one
  #goal = 0
  #painters: Painter[] = []
  #slow = 0
  #frames = 0

  /** The page hides its names while the camera moves. */
  onMove: (on: boolean) => void = () => {}

  constructor() { super('stage') }

  /** Without WebGL nothing is deep, but every picture is still there. */
  get deep(): boolean { return this.renderer.type === Phaser.WEBGL }

  create() {
    if (this.deep) (this.renderer as Phaser.Renderer.WebGL.WebGLRenderer).getExtension('EXT_shader_texture_lod')
    this.#need('space_a', 'rooms', 'rooms_d', 'parts', 'map_clouds')
    const soft = this.textures.createCanvas('soft', 128, 128)!, c = soft.context, g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
    soft.refresh()
    for (let i = 0; i < 16; i++) this.#specks.push({ dot: this.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setDepth(LAYER.near), x: (i * 0.381) % 1, y: (i * 0.618) % 1, z: 0.4 + ((i * 7) % 10) / 10 })
    addEventListener('pointermove', (e) => { this.#mouse = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, at: performance.now() / 1000 } })
  }

  // ---------------------------------------------------------------------------------------------- pictures that come when they are needed
  /** True when all of these pictures are there. If not, they are on their way. */
  #need(...keys: string[]): boolean {
    let all = true
    for (const k of keys) {
      if (this.textures.exists(k)) continue
      all = false
      if (this.#asked.has(k)) continue
      this.#asked.add(k)
      this.load.image(k, `art/${k}.webp`)
    }
    return all
  }
  /** Ask for everything that a run may show, so that nothing has to be waited for later. */
  prepare(keys: string[]) { this.#need(...keys) }

  #ready = new Set<string>()
  #arrived() {
    if (!this.load.isLoading() && this.load.list.size) this.load.start()
    for (const k of this.#asked) {
      if (this.#ready.has(k) || !this.textures.exists(k)) continue
      this.#ready.add(k)
      const t = this.textures.get(k)
      if (k.endsWith('_d')) t.setFilter(Phaser.Textures.FilterMode.LINEAR)
      if (k === 'rooms') ROOMS.forEach((n, i) => t.add(n, 0, (i % 4) * 512, Math.floor(i / 4) * 512, 512, 512))
      if (k === 'parts') ['engine', 'shuttle', 'pod'].forEach((n, i) => t.add(n, 0, (i % 2) * 512, Math.floor(i / 2) * 512, 512, 512))
      if (k === 'space_a') this.#sky ??= this.#makeSky()
      if (k === 'rooms' || k === 'rooms_d' || k === 'parts') this.#ship()
    }
  }

  // ---------------------------------------------------------------------------------------------- quads
  /** The uniforms that every shader has. */
  #common(): Uniforms { return { uTime: this.#time, uView: [this.#eye.x, this.#eye.y] } }
  #quad(name: string, source: string, samplers: string[], textures: string[], uniforms: () => Uniforms): Phaser.GameObjects.Shader {
    return this.add.shader({
      name, fragmentSource: source, initialUniforms: Object.fromEntries(samplers.map((s, i) => [s, i])),
      setupUniforms: (set: (name: string, value: number | number[]) => void) => { for (const [k, x] of Object.entries({ uFade: 1, ...this.#common(), ...uniforms() })) set(k, x) },
    }, 0, 0, 16, 16, textures)
  }
  /** x and y are the middle. A quad that gets another size also needs its middle again. */
  #lay(quad: Phaser.GameObjects.Shader, x: number, y: number, w: number, h = w) { quad.setPosition(x, y).setSize(w, h).updateDisplayOrigin() }
  #makeSky(): Part {
    if (!this.deep) return this.add.image(0, 0, 'space_a').setOrigin(0).setDepth(LAYER.sky)
    return this.#quad('Sky', SKY, ['uSky'], ['space_a'], () => ({ uSize: [this.#size.w, this.#size.h], uRun: this.#run, uSpeed: this.#speed, uDim: 1 })).setDepth(LAYER.sky)
  }
  /** at: where the middle of the ball is, in heights of the quad from its middle. radius: in half heights. back: with a piece of sky behind it. */
  #planet(look: () => Look, more: () => { at?: number[]; radius: number; back?: number; clouds?: number; fade: number; lamp?: number; sun?: number[]; lit?: number }): Phaser.GameObjects.Shader {
    const quad = this.#quad('World', PLANET, ['uMap', 'uClouds'], [`map_${look().ground}`, 'map_clouds'], () => {
      const l = look(), m = more(), pixels = quad.displayHeight * this.#ratio
      return {
        uShape: [quad.displayWidth / quad.displayHeight, 1], uAt: m.at ?? [0, 0], uRadius: m.radius, uPixels: pixels, uDetail: pixels * m.radius < 90 ? -0.6 : 0,
        uSun: m.sun ?? [-0.62, 0.55, 0.56], uAir: AIR[l.ground], uSpin: l.spin + this.#time * 0.0035, uTilt: l.tilt, uCloud: m.clouds ?? l.clouds, uHaze: l.haze * 0.9, uRing: l.ring ? 1 : 0,
        uLamp: [0.18, 0.62, m.lamp ?? 0, l.spin * 40], uBack: m.back ?? 0, uLit: m.lit ?? 1, uTone: l.tone, uFade: m.fade,
      }
    })
    return quad
  }

  // ---------------------------------------------------------------------------------------------- the ship
  /** Where a room lies on the page. The buttons and the words of the page use it. */
  place(q: number, r: number): Place {
    const { size, x, y } = this.#grid
    return { x: x + size * Math.sqrt(3) * (q + r / 2), y: y + size * 1.5 * FLAT * r, size }
  }
  /** Light up one room, or a free place next to the ship. */
  point(key: string | null) { this.#hot = key }

  /** area: the part of the page where the ship is. top and bottom: what the page needs there for its words. */
  fit(width: number, height: number, ratio: number, rem: number, area: Box, top: number, bottom: number) {
    if (rem !== this.#rem) this.#kept = null
    this.#most = Math.min(2, ratio)
    if (this.#ratio > this.#most || !this.#frames) this.#ratio = this.#most
    this.#rem = rem
    this.#size = { w: width, h: height }
    this.#area = area
    this.#free = { top, bottom }
    this.#resize()
    this.#layOut()
    this.#ship()
  }
  #resize() {
    const { w, h } = this.#size, r = this.#ratio
    this.scale.resize(Math.round(w * r), Math.round(h * r))
    this.scale.setZoom(1 / r)
    this.cameras.main.setSize(w * r, h * r).setOrigin(0, 0).setZoom(r)
  }

  /** rim: the free places where the ship could grow. They always have room, so the ship keeps its size when their signs come and go. Pale signs: there are not enough materials now. */
  show(view: View, rim: { q: number; r: number }[], signs: 'none' | 'pale' | 'bright' = 'none') {
    const fresh = this.#view?.seed !== view.seed || this.#view.turn > view.turn, was = fresh ? null : this.#view
    this.#view = view
    this.#rim = rim
    this.#signs = signs
    this.#layOut()
    this.#ship(was)
  }

  #layOut() {
    const v = this.#view
    if (!v) return
    const all = [...v.hexes, ...this.#rim, ...(v.extra ? [v.extra] : [])], { w, h } = this.#area
    const xs = all.map((p) => Math.sqrt(3) * (p.q + p.r / 2)), ys = all.map((p) => 1.5 * FLAT * p.r), body = v.hexes.map((p) => Math.sqrt(3) * (p.q + p.r / 2)), rows = v.hexes.map((p) => 1.5 * FLAT * p.r)
    this.#body = { left: Math.min(...body), right: Math.max(...body), high: Math.min(...rows), low: Math.max(...rows) }
    const left = Math.min(...xs, Math.min(...body) - 1.15), right = Math.max(...xs), high = Math.min(...ys), low = Math.max(...ys), top = this.#free.top, room = h - top - this.#free.bottom
    // the ship stays where it is as long as everything fits: rooms that jump away from the mouse cost a wrong click
    const { size: s, x: x0, y: y0 } = this.#grid, kept = this.#kept, n = v.hexes.length
    this.#kept = { w, h, n, seed: v.seed }
    if (kept && kept.w === w && kept.h === h && kept.seed === v.seed && n >= kept.n && x0 + s * (left - 0.9) >= 0 && x0 + s * (right + 0.9) <= w && y0 + s * (high - FLAT) >= top - 8 && y0 + s * (low + FLAT + HULL) <= h - this.#free.bottom + 8) return
    const size = Math.max(1, Math.min(BIGGEST * this.#rem, (w - this.#rem) / (right - left + 1.8), room / (low - high + 2 * FLAT + HULL)))
    this.#grid = { size, x: w / 2 - (size * (left + right)) / 2, y: top + room / 2 - (size * (high + low + HULL)) / 2 }
  }

  /** Every room as it is now. was: the view before, so that what is new can light up. */
  #ship(was: View | null = null) {
    const v = this.#view
    if (!v || !this.#ready.has('rooms') || (this.deep && !this.#ready.has('rooms_d'))) return
    const now = new Set<string>(), list = [...v.hexes.map((h) => ({ q: h.q, r: h.r, art: h.job ? 'site' as const : roomArt(h.module, h.q, h.r), dark: h.dark, off: ['farm', 'reactor', 'workshop'].includes(h.module ?? '') && !h.crew, empty: !h.module && !h.job })), ...(v.extra ? [{ q: v.extra.q, r: v.extra.r, art: 'site' as const, dark: false, off: false, empty: false }] : [])]
    for (const h of list) {
      const key = `${h.q},${h.r}`, old = this.#rooms.get(key)
      now.add(key)
      if (old && old.art !== h.art) { this.#drop(old); this.#rooms.delete(key) }
      const room = this.#rooms.get(key) ?? this.#makeRoom(h.q, h.r, h.art)
      if (!this.#rooms.has(key)) { this.#rooms.set(key, room); if (was && (old || !was.hexes.some((x) => x.q === h.q && x.r === h.r))) room.hot = 2.2 }
      room.cold = h.dark ? 1 : h.off ? 0.62 : 0
      room.light = h.empty ? 0.72 : 1
      room.frame.setTint(h.dark ? 0x6f7896 : h.off ? 0xa4acc4 : 0xffffff)
    }
    for (const [key, room] of this.#rooms) if (!now.has(key)) { this.#drop(room); this.#rooms.delete(key) }
    this.#motors(v)
    this.#stand()
  }
  #drop(room: Room) { room.inside.destroy(); room.frame.destroy() }
  #makeRoom(q: number, r: number, art: RoomArt): Room {
    const i = ROOMS.indexOf(art), frame = this.add.image(0, 0, 'rooms', 'frame').setDepth(LAYER.ship + r * 10 + 5)
    const room: Room = { inside: null!, frame, art, cold: 0, light: 1, hot: 0, q, r, seed: (q * 7 + r * 13) % 11 }
    let cold = -1
    room.inside = !this.deep ? this.add.image(0, 0, 'rooms', art)
      : this.#quad('Room', ROOM, ['uPicture', 'uDepth'], ['rooms', 'rooms_d'], () => {
        cold = cold < 0 || this.still ? room.cold : cold + (room.cold - cold) * 0.08
        return { uCell: [i % 4, Math.floor(i / 4)], uDeep: [0.019, 0.015], uFocus: 0.42, uLight: room.light, uGlow: this.still ? 0 : 1, uCold: cold, uHot: room.hot, uSeed: room.seed }
      })
    room.inside.setDepth(LAYER.ship + r * 10)
    return room
  }
  /** As many engines as the rules count, at the ends of the rows, the middle row first. */
  #motors(v: View) {
    if (!this.#ready.has('parts')) return
    const taken = new Set(v.hexes.map((h) => `${h.q},${h.r}`)), ends = v.hexes.filter((h) => !taken.has(`${h.q - 1},${h.r}`)).sort((a, b) => Math.abs(a.r) - Math.abs(b.r) || a.q + a.r / 2 - b.q - b.r / 2 || a.r - b.r)
    const n = Math.min(ends.length, Math.ceil(v.hexes.length / N.perEngine))
    while (this.#engines.length > n) { const e = this.#engines.pop()!; e.body.destroy(); e.fire.destroy() }
    while (this.#engines.length < n) this.#engines.push({ body: this.add.image(0, 0, 'parts', 'engine'), fire: this.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0x66e0ff).setOrigin(0.82, 0.5), seed: this.#engines.length * 2.1 })
    this.#engines.forEach((e, i) => {
      const { q, r } = ends[i]
      e.body.setDepth(LAYER.ship + r * 10 - 1).setData('at', { q, r })
      e.fire.setDepth(LAYER.ship + r * 10 - 2)
    })
  }
  /** Put every part of the ship where it belongs: near you, or small on the map, or on the way between the two. */
  #stand() {
    const near = this.#grid, b = this.#body, c = this.#chart
    if (this.#map < 0.0005 || !c || !this.#pose) this.#shown = near
    else {
      const spot = shipSpot(c.system, this.#pose, c.shot === 'ship' ? 'flight' : c.shot, c.rem, this.#turn), mx = (b.left + b.right) / 2, my = (b.high + b.low + HULL) / 2
      const p = leave({ x: near.x + near.size * mx, y: near.y + near.size * my, size: near.size }, { x: spot.x, y: spot.y, size: spot.w / (b.right - b.left + 2.6) }, this.#map)
      const size = p.size * (this.#move?.first ? Math.max(0.001, ease((this.#move.t - 0.34) / 0.3)) : 1) // at the start of a run it rises from Earth when the camera comes near
      this.#shown = { size, x: p.x - size * mx, y: p.y - size * my }
    }
    const { x: ax, y: ay } = this.#area, { size } = this.#shown, k = (Math.sqrt(3) * size) / (RIM.w * 512), low = (0.5 - RIM.y) * 512 * k
    const place = (q: number, r: number) => ({ x: this.#shown.x + size * Math.sqrt(3) * (q + r / 2), y: this.#shown.y + size * 1.5 * FLAT * r })
    for (const room of this.#rooms.values()) {
      const p = place(room.q, room.r)
      if (room.inside instanceof Phaser.GameObjects.Shader) this.#lay(room.inside, ax + p.x, ay + p.y + low, 512 * k)
      else room.inside.setPosition(ax + p.x, ay + p.y + low).setScale(k)
      room.frame.setPosition(ax + p.x, ay + p.y + low).setScale(k)
    }
    for (const e of this.#engines) {
      const { q, r } = e.body.getData('at'), p = place(q, r)
      e.body.setPosition(ax + p.x - size * 1.3, ay + p.y + size * 0.36).setDisplaySize(size * 1.4, size * 1.4)
      e.fire.setPosition(ax + p.x - size * 1.72, ay + p.y + size * 0.36)
    }
  }

  /** The free places around the ship: a thin line, and the one under the mouse is filled. */
  #places(on: boolean) {
    const g = (this.#ghosts ??= this.add.graphics().setDepth(LAYER.ship - 2)), { x: ax, y: ay } = this.#area, s = this.#grid.size * 0.93
    const pale = this.#signs === 'pale'
    g.clear().setVisible(on)
    if (!on || this.#signs === 'none') return
    for (const p of this.#rim) {
      const at = this.place(p.q, p.r), hot = this.#hot === `${p.q},${p.r}`, corners = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 90); return new Phaser.Math.Vector2(ax + at.x + s * Math.cos(a), ay + at.y + s * Math.sin(a) * FLAT) })
      if (hot) g.fillStyle(0xe8b25c, 0.24).fillPoints(corners, true)
      g.lineStyle(hot ? 2 : 1.2, pale ? 0x9fb0cc : 0xe8c890, hot ? 0.95 : pale ? 0.2 : 0.36).strokePoints(corners, true, true)
    }
  }

  // ---------------------------------------------------------------------------------------------- the system: the sun, the orbits, and every world
  /** The system as it is now, and from where you look at it. The page calls it after every change. opening: begin with a look at all of it. */
  look(c: Chart, opening = false) {
    const was = this.#chart, s = c.system, fresh = !was || was.system.seed !== s.seed || was.system.turn > s.turn, resized = !!was && (was.rem !== c.rem || was.area.w !== c.area.w || (was.shot === c.shot && was.area.h !== c.area.h))
    this.#chart = c
    if (fresh) { for (const g of this.#globes.values()) g.quad?.destroy(); this.#globes.clear(); this.#two = ['', null]; this.#way = this.#goal = 0; this.#turn = s.turn }
    for (const world of s.worlds) {
      const old = this.#globes.get(world.id), lit = world.role === 'passed' ? 0.55 : world.role === 'dark' ? 0.62 : world.role === 'next' && !world.on && s.ways.some((w) => w.on) ? 0.62 : 1
      if (old) Object.assign(old, { world, lit: this.still ? lit : old.lit })
      else this.#globes.set(world.id, { world, quad: null, map: '', r: 0, big: false, shown: 0, lit, clouds: world.look.clouds, lamp: world.lamp, sun: [-0.6, 0.6, 0.5], ring: world.look.ring })
    }
    this.#pair(c)
    const goal = c.shot === 'ship' ? 0 : 1, far = opening && !this.still && fresh ? pose(s, 'all', { x: 0, y: 0, w: this.#area.w, h: this.#area.h }, c.rem) : null
    if (far) { this.#pose = far; this.#map = 1; this.#turn = s.turn }
    const p = this.#pose, same = p && !far && Object.entries(c.pose).every(([k, x]) => Math.abs(x - p[k as keyof Pose]) < 0.001) && this.#map === goal
    if (!p || this.still || (fresh && !far) || resized || same) { this.#pose = c.pose; this.#map = goal; this.#stop() }
    else if (!was || far || was.shot !== c.shot || Object.entries(c.pose).some(([k, x]) => Math.abs(x - was.pose[k as keyof Pose]) > 0.001)) { this.#move = { from: p, was: this.#map, t: 0, ms: far ? 2300 : was!.shot === c.shot ? 700 : goal === (was!.shot === 'ship' ? 0 : 1) ? 850 : 1050, first: !!far }; this.onMove(true) }
    if (this.still || fresh) for (const g of this.#globes.values()) g.r = 0 // it has its size at once
  }
  #stop() { if (this.#move) { this.#move = null; this.onMove(false) } }
  get moving(): boolean { return !!this.#move }

  /** The two worlds that are big near the ship: the one below it, and in a flight the last one and the next one. */
  #pair({ system: s }: Chart) {
    const id = (w: World | undefined) => w?.id ?? null, here = s.worlds.find((w) => w.role === 'here'), last = id(s.worlds.find((w) => w.stop === s.at && w.role !== 'passed'))!, to = id(s.ways.find((w) => w.on)?.to ?? undefined)
    if (here) {
      if (this.#two[1] === here.id) this.#goal = 1 // you land: it still comes nearer
      else if (this.#two[0] !== here.id) { this.#two = [here.id, null]; this.#way = this.#goal = 0 }
    } else {
      if (this.#goal === 1) this.#way = this.#goal = 0 // the last landing was still on its way
      this.#two = [last, to]
      const way = s.ways.find((w) => w.on)
      this.#goal = way ? Math.min(0.93, (s.turn - way.from.turn + 0.4) / Math.max(1, way.end.turn - way.from.turn)) : 0
    }
    if (this.still || this.#map > 0.5) this.#way = this.#goal
    this.#land()
  }
  /** The next world is the one below you now. */
  #land() {
    if (this.#goal !== 1 || this.#way < 0.995 || !this.#two[1]) return
    this.#two = [this.#two[1], null]
    this.#way = this.#goal = 0
  }

  #space(ms: number) {
    const c = this.#chart, a = this.#area
    if (!c || !this.#pose) return
    const s = c.system, soon = (t: number) => (this.still ? 1 : 1 - Math.exp(-ms / t)), on = !this.bare
    if (this.#move) { // the camera
      const m = this.#move
      m.t = Math.min(1, m.t + Math.min(ms, 60) / m.ms)
      const k = m.t < 0.5 ? 4 * m.t ** 3 : 1 - (2 - 2 * m.t) ** 3 / 2
      this.#pose = between(m.from, c.pose, k)
      this.#map = mix(m.was, c.shot === 'ship' ? 0 : 1, k)
      if (m.t === 1) { this.#pose = c.pose; this.#stop() }
    }
    this.#turn += (s.turn - this.#turn) * soon(150)
    this.#way += (this.#goal - this.#way) * soon(this.#map > 0.5 ? 1 : 420)
    this.#land()
    const now = this.#pose, map = this.#map, light = project({ x: 0, y: 0 }, now), far = ease(map)
    this.#sunR += (sunSize(light, c.shot, c.rem) - this.#sunR) * (this.#move ? soon(120) : soon(60))
    if (this.deep) this.#shine(c, now, light, on)
    // the worlds
    for (const g of this.#globes.values()) {
      const w = g.world, i = this.#two.indexOf(w.id), seen = project(w, now), want = c.worlds.find((x) => x.world.id === w.id)?.r ?? ball(w, seen, c.shot, c.rem), other = s.ways.some((x) => x.on)
      if (g.big !== i >= 0) { g.big = i >= 0; if (map < 0.5) g.shown = 0 } // it comes out of the dark at its new place
      g.r += (want - g.r) * (g.r ? soon(160) : 1)
      const open = w.role === 'next' && !w.on // the two worlds that you can choose light up when you look at them, one after the other
      g.lit += ((w.role === 'passed' ? 0.55 : w.role === 'dark' || (open && other) ? 0.62 : open && map < (w.side ? 0.99 : 0.9) ? 0.12 : 1) - g.lit) * soon(350)
      g.clouds += (w.look.clouds - g.clouds) * soon(900)
      g.shown += ((g.big || w.role === 'been' ? 1 : far) - g.shown) * (g.big || w.role !== 'been' ? soon(90) : soon(500))
      let at = { x: seen.x, y: seen.y, size: g.r }, sun = sunlight(w, now)
      if (g.big && map < 1) { // near your ship it is big: right below you, or it comes from the right and goes to the left
        const next = i === 1, t = next ? ease((this.#way - 0.3) / 0.7) : 1 - ease(this.#way * 1.35), big = Math.max(a.w * 0.66, a.h * 0.74) * w.look.size, size = big * (0.1 + 0.9 * t * t), out = 1 - t
        const near = { size, x: a.w * (0.56 + (next ? 0.62 : -0.82) * out) - this.#eye.x * 9, y: a.h * (0.98 + 0.16 * t - 0.42 * out * (next ? 1 : 0.7)) + size * 0.36 * t + this.#eye.y * 7 }
        at = leave(near, at, map)
        sun = [mix(-0.5, sun[0], map), mix(0.74, sun[1], map), mix(0.44, sun[2], map)]
        if (t < 0.002 && map < 0.002) at.size = 0
      }
      g.sun = sun
      const visible = on && g.shown > 0.004 && at.size > 0.4 && at.x > -at.size * 3 && at.x < a.w + at.size * 3 && at.y < a.h + at.size * 3
      if (!this.deep) { g.quad = null; if (visible) this.#plain.push({ ...at, look: w.look, shown: g.shown * g.lit, deep: seen.deep }); continue }
      if (!visible) { g.quad?.setVisible(false); continue }
      const picture = `map_${w.look.ground}`
      if (!this.#need(picture, 'map_clouds')) continue
      if (!g.quad) { g.map = picture; g.quad = this.#globe(g) }
      if (g.map !== picture) { g.map = picture; g.quad.setTextures([picture, 'map_clouds']) }
      g.ring = w.look.ring
      this.#lay(g.quad, a.x + at.x, a.y + at.y, (2 * at.size) / (g.ring ? 0.46 : 0.8))
      g.quad.setVisible(true).setDepth(LAYER.world + 60 - Math.min(58, seen.deep * 5))
    }
    this.#ways(c, now, far, on)
    this.#freight(c, now, on, soon(150))
    this.#signals(ms, on)
    this.#glow ??= this.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc27a).setDepth(LAYER.ship - 3)
    if (map > 0.0005 || this.#shown !== this.#grid) this.#stand()
    const wide = this.#shown.size * (this.#body.right - this.#body.left + 2.6)
    this.#glow.setVisible(on && map > 0.01).setAlpha(0.42 * far).setPosition(a.x + this.#shown.x + (this.#shown.size * (this.#body.left + this.#body.right)) / 2, a.y + this.#shown.y + (this.#shown.size * (this.#body.high + this.#body.low + HULL)) / 2).setDisplaySize(wide * 2.4, wide * 1.7)
  }
  #globe(g: Globe): Phaser.GameObjects.Shader {
    return this.#planet(() => g.world.look, () => ({ radius: g.ring ? 0.46 : 0.8, clouds: g.clouds, fade: g.shown, lamp: g.world.lamp, sun: g.sun, lit: g.lit }))
  }
  /** The sun, and the plane with the orbits. */
  #shine(c: Chart, now: Pose, light: { x: number; y: number; deep: number }, on: boolean) {
    const a = this.#area, s = c.system, half = () => Math.max(this.#sunR * 15, a.w * 0.3)
    this.#plane ??= this.#quad('Plane', PLANE, [], [], () => {
      const m = this.#map, k = this.#chart!, p = this.#pose!, rings = k.system.orbits.flatMap((o) => {
        const near = o.kind === 'been' ? 0.34 : 0, far = { been: 0.62, next: 1.15, far: 0.5, edge: 0.95 }[o.kind]
        return [o.r, mix(near, far, m), o.kind === 'far' || o.kind === 'edge' ? 1 : 0, o.kind === 'next' ? 1 : o.kind === 'edge' ? 0.75 : 0]
      })
      return { uSize: [this.#area.w, this.#area.h], uEye: [p.x, p.y, p.yaw, p.pitch], uLens: [p.far, p.px, p.py, p.lens], 'uRing[0]': [...rings, ...Array.from({ length: 36 - rings.length }, () => 0)], uBelt: [k.system.orbits.at(-1)!.r + 0.06, k.system.orbits.at(-1)!.r + 0.5], uDust: mix(0.3, 0.55, m) }
    }).setDepth(LAYER.world - 2)
    this.#sun ??= this.#quad('Sun', SUN, [], [], () => ({ uSolar: this.#sunR / half() }))
    void s
    this.#lay(this.#plane, a.x + a.w / 2, a.y + a.h / 2, a.w, a.h)
    this.#lay(this.#sun, a.x + light.x, a.y + light.y, 2 * half())
    this.#plane.setVisible(on)
    this.#sun.setVisible(on).setDepth(LAYER.world + 60 - Math.min(58, light.deep * 5))
    void now
  }
  #plain: { x: number; y: number; size: number; look: Look; shown: number; deep: number }[] = [] // without WebGL: every world is a disc
  /** The ways to the next worlds, with one dot for each turn. Without WebGL also the orbits, the sun and the worlds. */
  #ways(c: Chart, now: Pose, far: number, on: boolean) {
    const g = (this.#lines ??= this.add.graphics().setDepth(LAYER.world - 1)), a = this.#area, s = c.system, at = (p: Point) => { const q = project(p, now); return { ...q, x: a.x + q.x, y: a.y + q.y } }
    g.clear().setVisible(on)
    if (!on) return
    if (!this.deep) {
      for (const o of s.orbits) {
        const alpha = (o.kind === 'been' ? mix(0.3, 0.5, far) : (o.kind === 'next' ? 0.8 : 0.4) * far)
        if (alpha > 0.01) g.lineStyle(1.2, o.kind === 'next' || o.kind === 'edge' ? 0xe8b25c : 0x7f95c4, alpha).strokePoints(Array.from({ length: 97 }, (_, i) => at({ x: o.r * Math.cos((i * Math.PI) / 48), y: o.r * Math.sin((i * Math.PI) / 48) })).filter((q) => q.deep > 0.4).map((q) => new Phaser.Math.Vector2(q.x, q.y)))
      }
      const sun = at({ x: 0, y: 0 })
      g.fillStyle(0xffb35c, 0.25).fillCircle(sun.x, sun.y, this.#sunR * 1.7).fillStyle(0xfff0d0, 1).fillCircle(sun.x, sun.y, this.#sunR)
      for (const w of this.#plain.sort((x, y) => y.deep - x.deep)) { const [r, green, b] = AIR[w.look.ground].map((x) => Math.round(x * 200)); g.fillStyle(0x05070d, 1).fillCircle(a.x + w.x, a.y + w.y, w.size).fillStyle((r << 16) | (green << 8) | b, w.shown).fillCircle(a.x + w.x, a.y + w.y, w.size) }
      this.#plain = []
    }
    if (far < 0.01) return
    for (const w of s.trail) for (let i = 0, n = (w.end.turn - w.from.turn) * 4; i < n; i++) { // where you have been
      const p = at(along(w, w.from.turn + i / 4)), q = at(along(w, w.from.turn + (i + 1) / 4))
      g.lineStyle(Math.max(1.2, Math.min(2.4, p.size * 0.012)), 0xf2c072, far * 0.6).lineBetween(p.x, p.y, q.x, q.y)
    }
    const chosen = s.ways.some((w) => w.on)
    for (const w of s.ways) {
      const n = w.end.turn - w.from.turn, color = w.on ? 0xf2c072 : 0xa9bcdf, strong = far * (w.on ? 0.95 : chosen ? 0.22 : 0.6)
      for (let i = 0; i < n * 6; i++) {
        const t = w.from.turn + i / 6, p = at(along(w, t)), q = at(along(w, t + 1 / 6)), gone = w.on && t < this.#turn
        g.lineStyle(Math.max(1, Math.min(3, p.size * 0.012)) * (w.on ? 1.3 : 1), color, strong * (gone ? 0.75 : 0.42)).lineBetween(p.x, p.y, q.x, q.y)
        if (i && i % 6 === 0) g.fillStyle(color, strong * (gone ? 0.5 : 1)).fillCircle(p.x, p.y, Math.max(1.6, Math.min(4.2, p.size * 0.02)) * (w.on ? 1.25 : 1))
      }
    }
  }
  /** What flies home: a container with a light, on its way around the sun. */
  #freight(c: Chart, now: Pose, on: boolean, step: number) {
    const a = this.#area, home = c.system.home
    if (!this.#ready.has('parts')) return
    while (this.#crates.length > home.length) { const x = this.#crates.pop()!; x.body.destroy(); x.light.destroy() }
    while (this.#crates.length < home.length) this.#crates.push({ body: this.add.image(0, 0, 'parts', 'pod').setDepth(LAYER.ship - 6).setAngle(150).setData('at', { ...home[this.#crates.length].at }), light: this.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd9a0).setDepth(LAYER.ship - 7) })
    home.forEach((f, i) => {
      const { body, light } = this.#crates[i], at = body.getData('at') as Point, moved = arc(at, f.at, step), p = project(moved, now), size = (c.shot === 'ship' ? 1.3 : 1.7) * c.rem
      body.setData('at', moved).setVisible(on).setPosition(a.x + p.x, a.y + p.y).setDisplaySize(size, size)
      light.setVisible(on).setPosition(a.x + p.x, a.y + p.y).setDisplaySize(size * 2.6, size * 2.6).setAlpha(0.55 + (this.still ? 0 : 0.2 * Math.sin(this.#time * 3 + i)))
    })
  }

  /** The middle of your ship on the screen. */
  #middle(): Point {
    const a = this.#area, s = this.#shown, b = this.#body
    return { x: a.x + s.x + (s.size * (b.left + b.right)) / 2, y: a.y + s.y + (s.size * (b.high + b.low + HULL)) / 2 }
  }
  /** Where a world stands on the screen now. What lies outside is at the edge. */
  #spot(name: string): Point | null {
    const w = this.#chart?.system.worlds.find((x) => x.name === name), a = this.#area
    if (!w || !this.#pose) return null
    const p = project(w, this.#pose)
    return { x: a.x + Math.max(-14, Math.min(a.w + 14, p.x)), y: a.y + Math.max(0, Math.min(a.h + 14, p.y)) }
  }
  /** A letter is light. It runs from the world where it was written to your ship, or the other way when you write. wait: it leaves that much later, in seconds. */
  signal(name: string, out = false, wait = 0) { if (!this.still && !this.bare) this.#letters.push({ name, out, t: -wait / 0.8 }) }
  #signals(ms: number, on: boolean) {
    if (!this.#letters.length && !this.#rays) return
    const g = (this.#rays ??= this.add.graphics().setDepth(LAYER.ship - 2).setBlendMode(Phaser.BlendModes.ADD)), ship = this.#middle(), r = this.#rem
    g.clear().setVisible(on)
    this.#letters = this.#letters.filter((l) => (l.t += Math.min(ms, 60) / 800) < 1.6)
    for (const l of this.#letters) {
      const world = this.#spot(l.name)
      if (!world || l.t < 0) continue
      const [a, b] = l.out ? [ship, world] : [world, ship], at = (t: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }), color = l.name === 'Earth' ? 0xffc27a : 0x8fe3f0, head = Math.min(1, l.t)
      for (let i = 0; i < 16; i++) { // the tail
        const p = at(Math.max(0, l.t - 0.34 + i * 0.02)), q = at(Math.max(0, l.t - 0.32 + i * 0.02))
        if (l.t - 0.34 + i * 0.02 < 1) g.lineStyle(r * (0.03 + i * 0.008), color, 0.05 + i * 0.045).lineBetween(p.x, p.y, q.x, q.y)
      }
      const p = at(head), late = Math.max(0, (l.t - 1) / 0.6)
      if (l.t < 1) g.fillStyle(color, 0.22).fillCircle(p.x, p.y, r * 0.42).fillStyle(0xffffff, 0.95).fillCircle(p.x, p.y, r * 0.15)
      else g.lineStyle(r * 0.12 * (1 - late), color, 0.8 * (1 - late)).strokeCircle(p.x, p.y, r * (0.4 + late * 2.2))
    }
  }

  // ---------------------------------------------------------------------------------------------- the windows
  /** Look at the page again: which windows are there, and what do they show? The page calls it after every change. */
  windows() {
    const seen = new Set<string>()
    for (const e of document.querySelectorAll<HTMLElement>('[data-window]')) {
      if (getComputedStyle(e).visibility === 'hidden' || e.closest('dialog:not([open])')) continue // the first screen and the end of a run lie over the game, and a closed page still has its pictures
      const id = e.dataset.window!, key = e.dataset.art!, state = e.dataset.state ? JSON.parse(e.dataset.state) : {}
      seen.add(id)
      const [kind] = key.split(':'), now = this.#painters.find((p) => p.id === id && p.want)
      const same = now && (now.key === key || (kind === 'planet' && now.key === 'planet' && !state.fresh))
      if (same) { now.tell(state); continue }
      const next = this.#paint(id, key, state)
      if (!next) { this.#waiting = true; continue }
      if (now) now.want = 0
      if (this.still || !now) next.fade = this.still || !now ? 1 : 0
      this.#painters.push(next)
    }
    for (const p of this.#painters) if (!seen.has(p.id)) p.want = p.fade = 0
  }
  #waiting = false

  #paint(id: string, key: string, first: Record<string, unknown>): Painter | null {
    const [kind, what = ''] = key.split(':'), depth = id === 'cover' ? LAYER.cover : LAYER.window
    let state = first
    const painter: Painter = { id, key, parts: [], fade: 0, want: 1, put: () => {}, tell: (s) => { state = s } }
    const fill = (b: Box, s: Phaser.GameObjects.Shader) => this.#lay(s, b.x + b.w / 2, b.y + b.h / 2, b.w, b.h)
    if (kind === 'planet') {
      const look = () => state.look as Look
      if (!this.#need(`map_${look().ground}`, 'map_clouds')) return null
      if (!this.deep) return this.#flat(painter, `map_${look().ground}`, depth, 2)
      let clouds = look().clouds, map = `map_${look().ground}`
      const quad = this.#planet(look, () => {
        clouds += (look().clouds - clouds) * (this.still ? 1 : 0.03)
        return { radius: (state.radius as number ?? 0.8) * (look().ring ? 0.62 : 1), at: state.at as number[] ?? [0, 0], back: state.back as number ?? 0, clouds, fade: painter.fade * (state.fade as number ?? 1), lamp: state.lamp as number ?? 0 }
      }).setDepth(depth)
      painter.parts = [quad]
      const pod = state.pod && this.#ready.has('parts') ? this.add.image(0, 0, 'parts', 'pod').setDepth(depth + 1) : null
      if (pod) painter.parts.push(pod)
      painter.key = 'planet'
      painter.tell = (s) => { state = s; const m = `map_${look().ground}`; if (m !== map && this.#need(m)) { map = m; quad.setTextures([m, 'map_clouds']) } }
      painter.put = (b) => {
        fill(b, quad)
        pod?.setPosition(b.x + b.w * 0.36 + this.#eye.x * 8 + Math.sin(this.#time * 0.6) * 3, b.y + b.h * 0.52 - this.#eye.y * 5 + Math.cos(this.#time * 0.8) * 3).setDisplaySize(b.h * 0.66, b.h * 0.66)
      }
      return painter
    }
    if (kind === 'room') {
      if (!this.#ready.has('rooms') || (this.deep && !this.#ready.has('rooms_d'))) return null
      const i = ROOMS.indexOf(what as RoomArt), frame = this.add.image(0, 0, 'rooms', 'frame').setDepth(depth + 2)
      const inside: Part = this.deep ? this.#quad('Room', ROOM, ['uPicture', 'uDepth'], ['rooms', 'rooms_d'], () => ({ uCell: [i % 4, Math.floor(i / 4)], uDeep: [0.026, 0.02], uFocus: 0.42, uLight: 1.06, uGlow: this.still ? 0 : 1, uCold: state.cold as number ?? 0, uHot: 0, uSeed: 1, uFade: painter.fade })) : this.add.image(0, 0, 'rooms', what)
      inside.setDepth(depth + 1)
      const sky = this.deep ? this.#quad('Sky', SKY, ['uSky'], ['space_a'], () => ({ uSize: [this.#size.w * 0.7, this.#size.h * 0.7], uRun: this.#run + 900, uSpeed: 0, uDim: 0.75, uFade: painter.fade })).setDepth(depth) : null
      painter.parts = [...(sky ? [sky] : []), inside, frame]
      painter.put = (b) => {
        if (sky) fill(b, sky)
        const k = (b.h * 0.97) / (RIM.h * 512 + 104), x = b.x + b.w / 2, y = b.y + b.h * 0.5 + (0.5 - RIM.y) * 512 * k - 52 * k
        if (inside instanceof Phaser.GameObjects.Shader) this.#lay(inside, x, y, 512 * k)
        else inside.setPosition(x, y).setScale(k)
        frame.setPosition(x, y).setScale(k).setAlpha(painter.fade)
      }
      return painter
    }
    const shape = SHAPE[kind], picture = kind === 'class' ? 'class_full' : key.replace(':', '_'), depths = kind === 'class' ? 'class_d' : `${picture}_d`
    if (!shape || !this.#need(picture, ...(this.deep ? [depths] : []), ...(kind === 'class' ? ['class_empty'] : []))) return null
    if (!this.deep) return this.#flat(painter, picture, depth, shape.wide)
    let box: Box = { x: 0, y: 0, w: 1, h: 1 }
    const crop = () => { // the part of the picture that fills the window, a little smaller, so that its edges never show when it moves
      const wide = box.w / box.h, zoom = 0.955 * (state.zoom as number ?? 1), w = Math.min(1, wide / shape.wide) * zoom, h = Math.min(1, shape.wide / wide) * zoom
      const x = state.x as number ?? shape.x, y = state.y as number ?? shape.y
      return [0.0225 + (0.955 - w) * x, 0.0225 + (0.955 - h) * y, w, h]
    }
    const deep = (state.deep as number ?? 1) * (kind === 'class' ? 0.015 : 0.022), common = () => ({ uCrop: crop(), uDeep: [deep, deep * shape.wide * 0.7], uFocus: 0.45, uSize: [box.w, box.h], uMotes: this.still ? 0 : 1, uFade: painter.fade })
    const quad = kind === 'class'
      ? this.#quad('Class', CLASSROOM, ['uPicture', 'uDepth', 'uEmpty', 'uMask'], ['class_full', 'class_d', 'class_empty', this.#seats(state)], () => ({ ...common(), uGloom: state.gloom as number ?? 0 }))
      : this.#quad('Painting', PAINTING, ['uPicture', 'uDepth'], [picture, depths], () => ({ ...common(), uLight: state.light as number ?? 1, uTone: state.tone as number[] ?? [1, 1, 1], uFog: state.fog as number[] ?? [0, 0, 0, 0] }))
    quad.setDepth(depth)
    painter.parts = [quad]
    painter.put = (b) => { box = b; fill(b, quad) }
    if (kind === 'class') painter.tell = (s) => { state = s; this.#seats(s) }
    return painter
  }
  /** Without WebGL: the picture as it is. */
  #flat(painter: Painter, picture: string, depth: number, wide: number): Painter {
    const image = this.add.image(0, 0, picture).setDepth(depth), t = image.frame
    painter.parts = [image]
    painter.put = (b) => {
      const k = Math.max(b.w / wide, b.h), w = (b.w / (k * wide)) * t.width, h = (b.h / k) * t.height
      image.setCrop((t.width - w) / 2, (t.height - h) / 2, w, h).setScale((k * wide) / t.width, k / t.height).setPosition(b.x + b.w / 2, b.y + b.h / 2).setAlpha(painter.fade)
    }
    return painter
  }

  /** Who sits in the class: a small picture for the shader. lost: these chairs stay empty, and a candle stands there. away: these children are at home today. */
  #seats(state: Record<string, unknown>): string {
    const t = (this.textures.exists('seats') ? this.textures.get('seats') : this.textures.createCanvas('seats', 512, 384)) as Phaser.Textures.CanvasTexture, c = t.context
    const lost = state.lost as number[] ?? [], away = state.away as number[] ?? [], key = `${lost}/${away}`
    if ((t.customData as { key?: string }).key === key) return 'seats'
    ;(t.customData as { key?: string }).key = key
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#000'
    c.fillRect(0, 0, 512, 384)
    c.lineJoin = 'round'
    c.lineWidth = 3
    const shape = (points: readonly (readonly [number, number])[], color: string) => { // with a soft edge
      c.beginPath()
      points.forEach(([x, y], i) => (i ? c.lineTo(x * 512, y * 384) : c.moveTo(x * 512, y * 384)))
      c.closePath()
      c.fillStyle = color
      c.fill()
      c.globalAlpha = 0.5
      c.strokeStyle = color
      c.stroke()
      c.globalAlpha = 1
    }
    SEATS.forEach((s, i) => (lost.includes(i) || away.includes(i) ? shape(s.seat, '#f00') : shape(s.child, '#000'))) // from the back row to the front one: whoever sits in front of an empty seat stays
    c.globalCompositeOperation = 'lighter'
    const spot = (x: number, y: number, w: number, h: number, color: string, hard: number) => {
      c.save()
      c.translate(x, y)
      c.scale(w, h)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
      g.addColorStop(0, color); g.addColorStop(hard, color); g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
    for (const i of lost) { const { candle: [x, y], size: k } = SEATS[i]; spot(x * 512, y * 384, 13 * k, 15 * k, 'rgb(0,190,0)', 0.05); spot(x * 512, (y - 0.012) * 384, 2.6 * k, 5 * k, 'rgb(0,255,0)', 0.4) }
    t.refresh()
    return 'seats'
  }

  // ---------------------------------------------------------------------------------------------- things that happen once
  /** down: the shuttle brings people to the world. home: a container leaves for Earth, or for the world with this name. */
  play(what: 'down' | 'home', name = 'Earth') {
    if (this.still || !this.#ready.has('parts') || this.bare) return
    const a = this.#area, s = this.#grid.size * 1.5, from = { x: a.x + this.#grid.x + this.#grid.size * 4, y: a.y + this.#grid.y + this.#grid.size * 1.6 }
    const body = this.add.image(from.x, from.y, 'parts', what === 'down' ? 'shuttle' : 'pod').setDepth(LAYER.near - 5).setDisplaySize(s, s), k = body.scale
    const fire = this.add.image(from.x, from.y, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0x66e0ff).setDepth(LAYER.near - 6)
    const goal = this.#spot(name) ?? { x: a.x, y: a.y + this.#rem * 3 }, to = what === 'down' ? { x: a.x + a.w * 0.66, y: a.y + a.h * 0.93, scale: k * 0.16, angle: 62 } : { ...goal, scale: k * 0.1, angle: goal.x < from.x ? -24 : 24 }
    const way = what === 'down' ? null : Math.atan2(goal.y - from.y, goal.x - from.x) // the fire is always behind it
    if (what === 'down') body.setAngle(38)
    this.tweens.add({
      targets: body, ...to, duration: what === 'down' ? 1900 : 1700, ease: 'Sine.easeIn',
      onUpdate: () => { const r = body.displayWidth, d = way ?? body.rotation; fire.setPosition(body.x - Math.cos(d) * r * 0.45, body.y - Math.sin(d) * r * 0.45).setDisplaySize(r * 0.9, r * 0.6) },
      onComplete: () => { body.destroy(); fire.destroy() },
    })
  }

  // ---------------------------------------------------------------------------------------------- every frame
  update(_: number, ms: number) {
    this.#arrived()
    this.#pace(ms)
    const dt = Math.min(ms, 100) / 1000, flying = !!this.#view?.flight
    if (this.still) { this.#eye.x = this.#eye.y = 0 }
    else {
      this.#time += dt
      const idle = performance.now() / 1000 - this.#mouse.at > 5, t = this.#time, to = idle ? { x: Math.sin(t * 0.31) * 0.5, y: Math.cos(t * 0.23) * 0.35 } : this.#mouse, k = 1 - Math.exp(-dt * (idle ? 1.2 : 5))
      this.#eye.x += (to.x - this.#eye.x) * k
      this.#eye.y += (to.y - this.#eye.y) * k
      this.#speed += ((this.fast ? 1 : 0) - this.#speed) * (1 - Math.exp(-dt * 3))
      this.#run += dt * (this.bare ? 5 : flying ? 26 : 5) + dt * 900 * this.#speed
    }
    if (this.#sky) {
      if (this.#sky instanceof Phaser.GameObjects.Shader) this.#lay(this.#sky, this.#size.w / 2, this.#size.h / 2, this.#size.w, this.#size.h)
      else this.#sky.setDisplaySize(this.#size.w, this.#size.h)
    }
    this.#space(ms)
    this.#breathe(dt)
    if (this.#waiting) { this.#waiting = false; this.windows() }
    for (const p of [...this.#painters]) {
      p.fade += (p.want - p.fade) * (1 - Math.exp(-dt * 7))
      const e = p.want || p.fade > 0.02 ? document.querySelector<HTMLElement>(`[data-window="${p.id}"]`) : null
      if (!e || (!p.want && p.fade < 0.02)) { for (const o of p.parts) o.destroy(); this.#painters.splice(this.#painters.indexOf(p), 1); continue }
      const b = e.getBoundingClientRect(), on = b.width > 1 && b.height > 1
      for (const o of p.parts) o.setVisible(on)
      if (on) p.put({ x: b.x, y: b.y, w: b.width, h: b.height })
    }
  }
  /** The ship is moving fast right now: turns pass. */
  fast = false

  #breathe(dt: number) {
    const s = this.#shown.size, on = !this.bare && !!this.#view
    for (const [key, room] of this.#rooms) {
      const want = key === this.#hot ? 1 : 0
      room.hot += (want - room.hot) * (1 - Math.exp(-dt * (room.hot > 1 ? 2 : 12)))
      room.inside.setVisible(on)
      room.frame.setVisible(on)
    }
    this.#places(on && this.#map < 0.02)
    for (const e of this.#engines) {
      const push = 0.35 + 0.65 * Math.max(this.#speed, this.#view?.flight ? 0.5 : 0), wave = this.still ? 0 : Math.sin(this.#time * 21 + e.seed) * 0.05 + Math.sin(this.#time * 7 + e.seed) * 0.05
      e.body.setVisible(on)
      e.fire.setVisible(on).setAlpha(0.35 + 0.55 * push).setDisplaySize(s * (0.9 + 2.6 * push * push + wave), s * (0.62 + 0.18 * push + wave))
    }
    const { w, h } = this.#size
    for (const d of this.#specks) {
      if (!this.still) d.x = (d.x + 1 - (dt * (0.004 + 0.5 * this.#speed) * d.z)) % 1
      const size = 5 + d.z * 16
      d.dot.setPosition(d.x * (w + 80) - 40 - this.#eye.x * 40 * d.z, d.y * h + this.#eye.y * 28 * d.z).setDisplaySize(size * (1 + this.#speed * 5), size).setAlpha(this.still ? 0 : 0.045 + 0.05 * d.z)
    }
  }

  /** If this computer is too slow for so many pixels, draw fewer of them. */
  #pace(ms: number) {
    if (++this.#frames < 30 || document.hidden || ms > 300) return // a page in the background gets few frames, and that says nothing about this computer
    this.#slow = this.#slow * 0.95 + ms * 0.05
    if (this.#frames % 45 || this.#slow < 27) return
    const next = this.#ratio > 1 ? Math.max(1, this.#ratio - 0.5) : this.#ratio > 0.6 && this.#slow > 45 ? this.#ratio - 0.2 : this.#ratio
    if (next !== this.#ratio) { this.#ratio = next; this.#resize(); this.#slow = 0 }
  }
}

export function startStage(parent: HTMLElement): Stage {
  const stage = new Stage()
  new Phaser.Game({
    type: Phaser.AUTO, parent, width: innerWidth, height: innerHeight, backgroundColor: '#05070d', banner: false, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.NONE }, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance' }, scene: stage,
  })
  return stage
}
