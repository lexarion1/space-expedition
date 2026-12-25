/** The drawing: the route on top, the ship below it. Plain shapes, no art yet. It only draws a View. */
import Phaser from 'phaser'
import { N, type Module } from '../rules/numbers.ts'
import type { HexView, View } from '../rules/view.ts'
import { COLOR, FILL, INK, type Look } from './colors.ts'

/** What a room is good for, in two words. The antenna and the telescope say it with their names. */
const MAKES: Partial<Record<Module, string>> = { farm: `+${N.farm} food`, reactor: `+${N.reactor} energy`, workshop: `−${N.workshop} cost`, lab: 'not used' }
// Sizes in rem, like the page: everything on the screen grows together with the window and with the text setting.
const MAP = 6.3, STRIP = 2.7 // height of the route, and of the line of words between it and the ship
const HEX = 3.75, WORDS = 0.9375 // the biggest room, and the smallest words
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Liberation Sans", Arial, sans-serif' // as on the page

export interface Place { x: number; y: number; size: number }

export class ShipScene extends Phaser.Scene {
  #layer!: Phaser.GameObjects.Container
  #stars: { dot: Phaser.GameObjects.Rectangle; x: number; y: number }[] = [] // x and y: 0 to 1 of the window
  #view: View | null = null
  #rim: { q: number; r: number }[] = []
  #free = false
  #kept: { width: number; height: number; n: number; seed: number } | null = null
  #before = new Map<string, string>()
  #grid = { size: 40, x: 0, y: 0 }
  #ratio = 1
  #rem = 16
  #ahead: (Place | null)[] = [null, null]
  #hot: 0 | 1 | null = null
  /** No movement: for players who asked for less of it. */
  still = false
  /** Only the ship and the stars, for the first screen. */
  bare = false
  /** The places where the ship could grow stand out: the player is about to build. */
  build = false

  constructor() { super('ship') }

  create() {
    for (let i = 0; i < 90; i++) this.#stars.push({ dot: this.add.rectangle(0, 0, i % 7 ? 1 : 2, i % 7 ? 1 : 2, 0xffffff, 0.15 + Math.random() * 0.35), x: Math.random(), y: Math.random() })
    this.#layer = this.add.container()
    this.#draw()
  }

  update(_: number, ms: number) {
    if (this.still || !(this.bare || this.#view?.flight)) return
    const w = this.scale.width / this.#ratio
    for (const [i, s] of this.#stars.entries()) {
      s.x = (s.x + 1 - ((ms / 1000) * (4 + (i % 5) * 4)) / w) % 1
      s.dot.x = s.x * w
    }
  }

  /** Where a hex lies, in pixels of the page. The buttons on the page use it. */
  place(q: number, r: number): Place {
    const { size, x, y } = this.#grid
    return { x: x + size * Math.sqrt(3) * (q + r / 2), y: y + size * 1.5 * r, size }
  }

  /** Where a next world stands on the route, for a button on top of it. */
  ahead(side: 0 | 1): Place | null { return this.#ahead[side] }

  /** Show which of the two next worlds the mouse is on. */
  point(side: 0 | 1 | null) {
    if (side === this.#hot) return
    this.#hot = side
    this.#draw()
  }

  /** ratio: how many real pixels one pixel of the page has. rem: the size of the words on the page. */
  fit(width: number, height: number, ratio: number, rem: number) {
    if (rem !== this.#rem) this.#kept = null
    this.#ratio = ratio
    this.#rem = rem
    this.scale.resize(width * ratio, height * ratio)
    this.scale.setZoom(1 / ratio)
    this.cameras.main.setSize(width * ratio, height * ratio).setOrigin(0, 0).setZoom(ratio)
    for (const s of this.#stars) s.dot.setPosition(s.x * width, s.y * height)
    this.#layOut(width, height)
    this.#draw()
  }

  /** free: something could be built outside the hull now, so the places there show a plus. */
  show(view: View, rim: { q: number; r: number }[], free: boolean) {
    this.#view = view
    this.#rim = rim
    this.#free = free
    this.#layOut(this.scale.width / this.#ratio, this.scale.height / this.#ratio)
    this.#draw()
  }

  #layOut(width: number, height: number) {
    if (!this.#view) return
    const all = [...this.#view.hexes, ...(this.bare ? [] : this.#rim), ...(this.#view.extra ? [this.#view.extra] : [])]
    const xs = all.map((h) => Math.sqrt(3) * (h.q + h.r / 2)), ys = all.map((h) => 1.5 * h.r)
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), low = Math.max(...ys), over = this.bare ? 0 : (MAP + STRIP) * this.#rem
    // the ship stays where it is as long as everything fits: rooms that jump away from the mouse cost a wrong click
    const { size: s, x: x0, y: y0 } = this.#grid, kept = this.#kept, n = this.#view.hexes.length
    this.#kept = this.bare ? null : { width, height, n, seed: this.#view.seed }
    if (kept && !this.bare && kept.width === width && kept.height === height && kept.seed === this.#view.seed && n >= kept.n && x0 + s * (left - 0.95) >= 0 && x0 + s * (right + 0.95) <= width && y0 + s * (top - 1) >= over - 8 && y0 + s * (low + 1) <= height) return
    const wide = (width - this.#rem) / (right - left + 1.9), whole = (height - over - this.#rem) / (low - top + 2.1)
    const size = Math.max(1, Math.min(HEX * this.#rem, wide, Math.max(whole, Math.min(2.4 * this.#rem, (height - over) / (low - top + 1.2))))) // in a low window the lowest free places are cut in half, so that the words stay readable
    this.#grid = { size, x: width * (this.bare ? 0.7 : 0.5) - (size * (left + right)) / 2, y: size > whole ? over + size * (1.05 - top) : over + (height - over) / 2 - (size * (top + low)) / 2 }
  }

  /** most: the widest that these words may be. Longer ones shrink. */
  #text(x: number, y: number, text: string, px: number, color: string, bold = false, most = Infinity) {
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${px}px`, color, fontStyle: bold ? '600' : 'normal' }).setOrigin(0.5).setResolution(this.#ratio)
    if (t.width > most) t.setScale(most / t.width)
    this.#layer.add(t)
    return t
  }

  #corners(x: number, y: number, size: number) {
    return Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 180) * (60 * i - 90)
      return new Phaser.Math.Vector2(x + size * Math.cos(a), y + size * Math.sin(a))
    })
  }

  #draw() {
    if (!this.#layer || !this.#view) return
    this.tweens.killAll()
    this.#layer.removeAll(true)
    const v = this.#view, g = this.add.graphics()
    this.#layer.add(g)
    if (!this.bare) this.#route(v, g)
    if (this.#free && !this.bare) for (const p of this.#rim) {
      const { x, y, size } = this.place(p.q, p.r)
      g.lineStyle(this.build ? 1.5 : 1, this.build ? 0xe8b25c : 0x7785a0, this.build ? 0.8 : 0.5).strokePoints(this.#corners(x, y, size * 0.86), true, true)
      this.#text(x, y, '+', size * 0.46, this.build ? INK.yours : '#a9b5cb')
    }
    const now = new Map<string, string>()
    for (const h of v.hexes) {
      this.#hex(g, h)
      now.set(`${h.q},${h.r}`, h.module ?? 'empty')
    }
    if (v.extra) {
      const { x, y, size } = this.place(v.extra.q, v.extra.r)
      g.lineStyle(2, COLOR[v.extra.what], 0.9).strokePoints(this.#corners(x, y, size * 0.92), true, true)
      this.#work(x, y, size, v.extra.what === 'hull' ? 'new room' : v.extra.what, v.extra.done)
    }
    // what is new since the last picture lights up once
    if (this.#before.size && !this.still) for (const [key, module] of now) if (this.#before.get(key) !== module && module !== 'empty') {
      const [q, r] = key.split(',').map(Number), { x, y, size } = this.place(q, r)
      const glow = this.add.graphics({ x, y }).fillStyle(0xffffff, 0.55).fillPoints(this.#corners(0, 0, size * 0.94), true)
      this.#layer.add(glow)
      this.tweens.add({ targets: glow, alpha: 0, scale: 1.25, duration: 700, ease: 'Cubic.easeOut' })
    }
    this.#before = now
  }

  /** The words of a room: its name, and one line below it. Both stay readable in a small room. */
  #words(x: number, y: number, size: number, name: string, line: string, color: string, low: string) {
    const least = Math.min(WORDS * this.#rem, size * 0.42), most = size * 1.56 // no words are bigger than the room
    const step = Math.max(least * 1.12, size * 0.3), up = y - (step - size * 0.3) / 2 // big words need the place of both lines
    this.#text(x, up, name, Math.max(least, size * 0.27), color, true, most)
    if (line) this.#text(x, up + step, line, Math.max(least, size * 0.22), low, false, size * 1.42)
  }
  #work(x: number, y: number, size: number, what: string, done: number) {
    this.#words(x, y - size * 0.1, size, what, `turn ${done}`, INK.name, INK.low)
  }

  #hex(g: Phaser.GameObjects.Graphics, h: HexView) {
    const { x, y, size } = this.place(h.q, h.r), corners = this.#corners(x, y, size * 0.95)
    if (h.job) {
      g.fillStyle(0x1b2333, 1).fillPoints(corners, true).lineStyle(2, COLOR[h.job.what], 0.9).strokePoints(corners, true, true)
      return this.#work(x, y, size, h.job.what === 'hull' ? 'new room' : h.job.what, h.job.done)
    }
    const look: Look = h.module ?? 'empty', needs = h.module === 'farm' || h.module === 'reactor' || h.module === 'workshop'
    const dark = h.dark, off = dark || h.module === 'lab' || (needs && !h.crew)
    g.fillStyle(COLOR[look], look === 'empty' ? 0.9 : off ? FILL.off : FILL.on).fillPoints(corners, true)
    g.lineStyle(2, look === 'empty' ? 0x7785a0 : COLOR[look], off ? 0.5 : 1).strokePoints(corners, true, true)
    if (!h.module) {
      this.#text(x, y - size * 0.2, '+', size * 0.6, INK.yours)
      return void this.#text(x, y + size * 0.4, 'empty', Math.max(Math.min(WORDS * this.#rem, size * 0.42), size * 0.22), INK.low, false, size * 1.42)
    }
    if (h.crew) this.#person(g, x + size * 0.5, y - size * 0.42, size * 0.13)
    this.#glyph(g, h.module, x, y - size * 0.42, size * 0.24, off ? 0.45 : 1)
    const line = dark ? '✕ goes dark' : needs && !h.crew ? '✕ no crew' : needs && !h.works ? 'next turn' : h.module === 'homes' ? `${h.beds} beds` : (h.module && MAKES[h.module]) ?? ''
    this.#words(x, y + size * (line ? 0.06 : 0.14), size, h.module, line, off ? INK.low : INK.name, dark || (needs && !h.crew) ? INK.warn : INK.low)
  }

  /** A crew at work. */
  #person(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number) {
    g.fillStyle(0xf2f5fa, 0.9).fillCircle(x, y - s * 0.75, s * 0.6).fillRoundedRect(x - s * 0.9, y, s * 1.8, s * 1.3, { tl: s * 0.8, tr: s * 0.8, bl: 0, br: 0 })
  }

  #glyph(g: Phaser.GameObjects.Graphics, module: Module, x: number, y: number, s: number, alpha: number) {
    const c = COLOR[module]
    g.fillStyle(c, alpha).lineStyle(Math.max(1.5, s * 0.22), c, alpha)
    switch (module) {
      case 'homes': g.fillTriangle(x - s, y, x + s, y, x, y - s * 0.9).fillRect(x - s * 0.7, y, s * 1.4, s * 0.8); break
      case 'farm': for (const i of [-1, 0, 1]) g.lineBetween(x + i * s * 0.7, y + s * 0.8, x + i * s * 0.7, y - s * 0.3).fillCircle(x + i * s * 0.7, y - s * 0.5, s * 0.3); break
      case 'reactor': g.strokeCircle(x, y, s * 0.85).fillCircle(x, y, s * 0.35); break
      case 'workshop': g.strokeRect(x - s * 0.75, y - s * 0.75, s * 1.5, s * 1.5).fillRect(x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6); break
      case 'lab': g.strokeTriangle(x, y - s * 0.9, x - s * 0.8, y + s * 0.8, x + s * 0.8, y + s * 0.8); break
      case 'antenna': g.lineBetween(x, y + s * 0.9, x, y - s * 0.2).fillCircle(x, y - s * 0.3, s * 0.25).beginPath().arc(x, y - s * 0.3, s * 0.75, Math.PI * 1.15, Math.PI * 1.85).strokePath(); break
      case 'telescope': g.strokeCircle(x - s * 0.15, y - s * 0.15, s * 0.65).lineBetween(x + s * 0.35, y + s * 0.35, x + s * 0.9, y + s * 0.9); break
    }
  }

  /**
   * Turns from left to right: Cradle, the worlds you have seen, your ship, the next worlds, and your claims on their way back.
   * Words stand in four rows, two above the line and two below. A word that finds no free place is left out: the page says it too.
   * What comes later then loses its mark as well, because a mark without a word says nothing.
   */
  #route(v: View, g: Phaser.GameObjects.Graphics) {
    const rem = this.#rem, w = this.scale.width / this.#ratio, pad = 2.4 * rem, y = 2.95 * rem, taken: [number, number, number][] = []
    const at = (turn: number) => pad + ((w - 2 * pad) * (turn - 1)) / (v.last - 1)
    const rows = { '-2': -2.35, '-1': -1.15, 1: 1.2, 2: 2.4 }
    /** gap: 0 puts the middle of the words at x. Otherwise they start this far to the right of it, or end this far to the left. mark: something stands at x that belongs to these words, so both find a place or none of them. */
    const say = (x: number, row: -2 | -1 | 1 | 2, words: string, color: string, bold = false, gap = 0, mark = 0) => {
      const t = this.#text(x, y + rem * rows[row], words, WORDS * rem, color, bold), half = t.width / 2, best = x + Math.sign(gap) * half + gap * rem
      t.x = Math.max(half + rem / 2, Math.min(w - half - rem / 2, best))
      const from = (mark ? Math.min(t.x - half, x - mark * rem) : t.x - half) - rem / 3, to = (mark ? Math.max(t.x + half, x + mark * rem) : t.x + half) + rem / 3
      if ((mark && t.x !== best) || taken.some(([r, a, b]) => r === row && a < to && b > from)) { t.destroy(); return false }
      return !!taken.push([row, from, to])
    }
    const ship = at(v.turn)
    g.lineStyle(2, 0x6d7a96, 1).lineBetween(at(1), y, ship, y).lineStyle(1, 0x6d7a96, 0.6).lineBetween(ship, y, at(v.last), y)
    for (let t = 1; t <= v.last; t++) g.lineBetween(at(t), y - 2, at(t), y + 2)
    g.fillStyle(0xe8b25c, 1).fillCircle(at(1) - 0.75 * rem, y, 0.4 * rem)
    if (!v.over) say(ship, -1, `turn ${v.turn}`, INK.name, true)
    const branch = (turn: number, side: 0 | 1 | null, name: string, on: boolean) => {
      const by = side === null ? 0 : (side ? 0.85 : -0.85) * rem, hot = side !== null && this.#hot === side
      g.lineStyle(on || hot ? 2.5 : 1, on || hot ? 0xe8b25c : 0x8c99b3, 1).lineBetween(ship, y, at(turn), y + by)
      if (on) g.fillStyle(0xe8b25c, 1).fillCircle(at(turn), y + by, 0.36 * rem)
      else g.fillStyle(0x0c111a, 1).fillCircle(at(turn), y + by, 0.36 * rem).strokeCircle(at(turn), y + by, 0.36 * rem)
      say(at(turn), side ? 2 : side === 0 ? -2 : 1, name, on || hot ? INK.yours : INK.low, on)
      if (side !== null) this.#ahead[side] = { x: at(turn), y: y + (side ? 1.75 : -1.7) * rem, size: 2.2 * rem }
    }
    this.#ahead = [null, null]
    if (v.stop?.next) for (const i of [0, 1] as const) branch(v.stop.next.turn, i, v.stop.next.worlds[i].name, v.stop.route === i)
    else if (v.flight) branch(v.flight.turn, null, v.flight.world.name, true)
    const claims = v.orders.flatMap((o) => (o.mine && o.mine.arrives > v.turn ? [o.mine] : []))
    for (const sent of new Set(claims.map((c) => c.sent))) { // claims of one turn fly together
      const list = claims.filter((c) => c.sent === sent), words = list.length > 1 ? `your ${list.length} claims` : 'your claim', d = 0.34 * rem
      const x = at(sent) + ((at(1) - at(sent)) * (v.turn - sent + 0.35)) / (list[0].arrives - sent + 0.35), places: [-1 | -2, number][] = [[-1, 0.6], [-1, -0.75], [-2, 0.6], [-2, -0.75]] // the words stand next to their arrow, at the same height
      const found = places.find(([row, gap]) => say(x, row, words, INK.yours, false, gap, 0.5)), dy = y + rem * (found ? rows[found[0]] : -0.55)
      g.fillStyle(0xf4d9a8, 1).fillTriangle(x - d * 1.4, dy, x + d, dy - d, x + d, dy + d)
    }
    for (const s of [...v.stops].reverse()) {
      g.fillStyle(0xa9b5cb, 1).fillCircle(at(s.turn), y, 0.27 * rem)
      if (s.turn > 2) say(at(s.turn), 1, s.name, INK.low)
    }
    say(at(1), 1, 'Cradle', '#e8c98c')
    if ((v.stop?.next?.turn ?? v.flight?.turn ?? v.turn) < v.last - 3) say(at(v.last), -1, `end: turn ${v.last}`, INK.route)
    for (const c of v.coming) if ((c.what === 'job' || c.what === 'born') && c.turn < v.last) {
      const x = at(c.turn), words = c.what === 'born' ? 'new crew' : c.module === 'hull' ? 'new room' : c.module!
      const places: [1 | 2, number][] = [[2, 0], [2, 0.5], [2, -0.5], [2, -1.2]] // below the mark, or beside it
      if (c.turn >= (v.stop?.next?.turn ?? Infinity)) places.push([1, 0.5]) // from the lower of the two worlds on, the row next to the line is free
      if (places.some(([row, gap]) => say(x, row, words, INK.route, false, gap))) g.lineStyle(1, 0xa9b5cb, 0.9).lineBetween(x, y + 3, x, y + 0.6 * rem)
    }
    g.fillStyle(0xf2f5fa, 1).fillTriangle(ship - 0.45 * rem, y - 0.4 * rem, ship - 0.45 * rem, y + 0.4 * rem, ship + 0.5 * rem, y)
  }
}

export function startDrawing(parent: HTMLElement): ShipScene {
  const scene = new ShipScene()
  new Phaser.Game({ type: Phaser.AUTO, parent, width: 640, height: 400, transparent: true, banner: false, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false }, scale: { mode: Phaser.Scale.NONE }, scene })
  return scene
}
