/**
 * Everything that is drawn: one canvas behind the whole page. It draws a View and never changes it.
 * From back to front: space (space.ts), your ship (hull.ts), and the windows. Ship and maps are one space: the camera only moves nearer or farther away.
 * A window is a hole in the page with data-window, and data-art says which picture the hole shows. So the page decides where a picture is, and the stage makes it deep.
 */
import Phaser from 'phaser'
import type { Kind } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { SEATS, sheet, type RoomArt } from './art.ts'
import { DEEP, SOFT, soften } from './depth.ts'
import { Hull } from './hull.ts'
import type { Look } from './looks.ts'
import { LAYER, Pen, safely } from './pen.ts'
import { CLASSROOM, HALL, PAINTING } from './shaders.ts'
import { lively } from './shape.ts'
import { planetQuad, skyQuad, Space, sunQuad } from './space.ts'
import type { Box, Chart } from './system.ts'

type Part = Phaser.GameObjects.Shader | Phaser.GameObjects.Image
/** The width of each picture for a height of 1, and which part stays in view when a window is narrower or lower. */
const SHAPE: Record<string, { wide: number; x: number; y: number }> = {
  offer: { wide: 1024 / 688, x: 0.5, y: 0.35 }, land: { wide: 2688 / 1520, x: 0.4, y: 0.25 }, home: { wide: 2688 / 1520, x: 0.4, y: 0.25 }, key: { wide: 2688 / 1520, x: 0.5, y: 0.6 }, end: { wide: 2688 / 1520, x: 0.5, y: 0.5 }, class: { wide: 2336 / 1744, x: 0.5, y: 0.5 },
}
/** One picture in one window. want: 1 while it is shown, 0 when another one takes its place. */
interface Painter { id: string; key: string; parts: Part[]; fade: number; want: number; put(box: Box): void; tell(state: Record<string, unknown>): void }

export class Stage extends Phaser.Scene {
  /** Nothing moves by itself: for players who asked for less movement. */
  still = false
  /** Only the sky and one big window: the first screen, and the end of a run. */
  bare = false
  /** The ship is moving fast right now: turns pass. */
  fast = false
  /** How long one turn of the flight is seen, in milliseconds. 0: nobody waits for it. */
  turn = 0
  #pen!: Pen
  #space!: Space
  #hull!: Hull
  #ratio = 1
  #most = 1 // the ratio that the screen really has
  #size = { w: 640, h: 400 }
  #mouse = { x: 0, y: 0, at: -9 }
  #speed = 0
  #painters: Painter[] = []
  #waiting = false
  #slow = 0
  #frames = 0

  /** The page hides its names while the camera moves. */
  onMove: (on: boolean) => void = () => {}
  /** The player zooms or drags the ship: the buttons on its rooms go with it. */
  onShip: (t: { k: number; x: number; y: number }) => void = () => {}

  constructor() { super('stage') }

  create() {
    const deep = this.renderer.type === Phaser.WEBGL
    if (deep) (this.renderer as Phaser.Renderer.WebGL.WebGLRenderer).getExtension('EXT_shader_texture_lod')
    const soft = this.textures.createCanvas('soft', 128, 128)!, c = soft.context, g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
    soft.refresh()
    this.#pen = new Pen(this, deep)
    this.#space = new Space(this.#pen)
    this.#hull = new Hull(this.#pen)
    this.#space.onMove = (on) => this.onMove(on)
    this.#hull.onGlide = (t) => this.onShip(t)
    this.#pen.need('parts', 'crew', 'engines', 'hull')
    this.#pen.when('parts', () => ['shuttle', 'pod'].forEach((n, i) => this.textures.get('parts').add(n, 0, i * 512, 0, 512, 512)))
    addEventListener('pointermove', (e) => { this.#mouse = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, at: performance.now() / 1000 } })
  }

  /** Ask for everything that a run may show, so that nothing has to be waited for later. */
  prepare(keys: string[]) { this.#pen.need(...keys) }

  // ---------------------------------------------------------------------------------------------- the window of the browser, and what the page leaves free of it
  fit(width: number, height: number, ratio: number, rem: number) {
    this.#most = Math.min(2, ratio)
    if (this.#ratio > this.#most || !this.#frames) this.#ratio = this.#most
    this.#size = { w: width, h: height }
    Object.assign(this.#pen.now, { size: this.#size, rem })
    this.#resize()
    this.#hull.layOut()
  }
  /** The part of the window that no open panel covers. The maps move there. Your ship stays where it is, and moves only if a panel would cover the room that is open (pick). */
  frame(free: Box, pick: string | null = null, alone = false) { this.#pen.now.still = this.still; this.#pen.now.free = { x: free.x, y: free.y, w: Math.max(80, free.w), h: Math.max(80, free.h) }; this.#hull.frame(alone ? this.#pen.now.free : this.#rest(), pick) }
  /** What stays free of the window when every panel is open: between the two columns, below the plate at the top, above the console. */
  #rest(): Box {
    const at = (id: string) => document.getElementById(id)?.getBoundingClientRect(), left = at('left'), right = at('right'), { now } = this.#pen, { rem, size, free } = now, game = document.getElementById('game')
    if (!left?.width || !right?.width || !game) return this.#last.w ? this.#last : free
    const low = parseFloat(getComputedStyle(game).getPropertyValue('--low')) || 18, x = left.right + 0.4 * rem, y = 6.8 * rem, shown = at('console')
    this.#last = { x, y, w: Math.max(80, right.left - 0.4 * rem - x), h: Math.max(80, (shown?.width ? Math.min(shown.top, size.h - (low + 0.8) * rem) : size.h - (low + 0.8) * rem) - 0.4 * rem - y) }
    return this.#last
  }
  #last: Box = { x: 0, y: 0, w: 0, h: 0 }
  #resize() {
    const { w, h } = this.#size, r = this.#ratio
    this.scale.resize(Math.round(w * r), Math.round(h * r))
    this.scale.setZoom(1 / r)
    this.cameras.main.setSize(w * r, h * r).setOrigin(0, 0).setZoom(r)
    this.#pen.now.ratio = r
  }

  // ---------------------------------------------------------------------------------------------- the ship and space
  show(view: View, rim: { q: number; r: number }[], signs: 'none' | 'pale' | 'bright' = 'none') { this.#pen.now.still = this.still; this.#hull.show(view, rim, signs) }
  /** Where every sun and world is, and from where you look at it. The page calls it after every show. opening: begin with a look at all of it. */
  look(chart: Chart, opening = false) { this.#pen.now.still = this.still; this.#space.look(chart, opening) }
  /** The middle of a room in the window at zoom 1, and from there to a corner. */
  place(q: number, r: number): { x: number; y: number; size: number } { return this.#hull.place(q, r) }
  zoom(by: number, x: number, y: number): boolean { return this.#hull.zoom(by, x, y) }
  drag(dx: number, dy: number) { this.#hull.drag(dx, dy) }
  /** The whole ship is in view again. */
  home() { this.#hull.home() }
  /** Light up one room, or a free place next to the ship. */
  point(key: string | null) { this.#hull.point(key) }
  /** An improvement was bought. Call it before show. */
  better(kind: Kind) { this.#hull.better(kind) }
  signal(name: string, out = false, wait = 0) { if (!this.still && !this.bare) this.#space.signal(name, out, wait, () => this.#middle()) }
  #middle() { const b = this.#hull.box(); return { x: b.x + b.w / 2, y: b.y + b.h * 0.42 } }

  /** down: the shuttle brings people to the world where you are. home: a container leaves for Earth, or for the colony with this name. */
  play(what: 'down' | 'home', name = 'Earth') {
    if (this.still || this.bare || !this.#pen.need('parts')) return
    const b = this.#hull.box(), f = this.#pen.now.free, rem = this.#pen.now.rem, s = rem * 5.4, from = { x: b.x + b.w * 0.72, y: b.y + b.h * 0.8 }
    const body = this.add.image(from.x, from.y, 'parts', what === 'down' ? 'shuttle' : 'pod').setDepth(LAYER.near - 5).setDisplaySize(s, s), k = body.scale
    const fire = this.add.image(from.x, from.y, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0x66e0ff).setDepth(LAYER.near - 6)
    const goal = this.#space.spot(name) ?? { x: f.x, y: f.y + rem * 3 }
    if (what === 'down' && this.#space.near < 0.5) goal.x = from.x + (goal.y - from.y) * 0.53 // near your ship the world is so big that it lies below every room: so the shuttle flies where its nose points
    const to = what === 'down' ? { ...goal, scale: k * 0.14, angle: 62 } : { ...goal, scale: k * 0.1, angle: goal.x < from.x ? -24 : 24 }
    const way = what === 'down' ? null : Math.atan2(goal.y - from.y, goal.x - from.x) // the fire is always behind it
    if (what === 'down') body.setAngle(38)
    this.tweens.add({
      targets: body, ...to, duration: what === 'down' ? 2100 : 1800, ease: 'Sine.easeIn',
      onUpdate: () => { const r = body.displayWidth, d = way ?? body.rotation; fire.setPosition(body.x - Math.cos(d) * r * 0.45, body.y - Math.sin(d) * r * 0.45).setDisplaySize(r * 0.9, r * 0.6) },
      onComplete: () => { body.destroy(); fire.destroy() },
    })
  }

  // ---------------------------------------------------------------------------------------------- the windows
  /** Look at the page again: which windows are there, and what do they show? The page calls it after every change. */
  windows() {
    const seen = new Set<string>()
    for (const e of document.querySelectorAll<HTMLElement>('[data-window]')) {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('dialog:not([open])')) continue // a closed panel still has its pictures
      const id = e.dataset.window!, key = e.dataset.art!, state = e.dataset.state ? JSON.parse(e.dataset.state) : {}
      seen.add(id)
      const kind = key.split(':')[0], now = this.#painters.find((p) => p.id === id && p.want)
      if (now && (now.key === key || (kind === 'ball' && now.key.startsWith('ball') && !state.fresh))) { now.tell(state); continue }
      const next = this.#paint(id, key, state)
      if (!next) { this.#waiting = true; continue }
      if (now) now.want = 0
      next.fade = this.still || !now ? 1 : 0
      this.#painters.push(next)
    }
    for (const p of this.#painters) if (!seen.has(p.id)) p.want = p.fade = 0
  }

  #paint(id: string, key: string, first: Record<string, unknown>): Painter | null {
    const pen = this.#pen, [kind, what = ''] = key.split(':'), depth = id === 'cover' ? LAYER.cover : LAYER.window
    let state = first
    const painter: Painter = { id, key, parts: [], fade: 0, want: 1, put: () => {}, tell: (s) => { state = s } }
    const fill = (b: Box, q: Phaser.GameObjects.Shader) => pen.lay(q, b.x + b.w / 2, b.y + b.h / 2, b.w, b.h), sky = () => skyQuad(pen, () => ({ fade: painter.fade, dim: 0.8, run: 900 })).setDepth(depth)
    if (kind === 'ball') {
      const look = () => state.look as Look
      if (!pen.need(`map_${look().ground === 'stone' ? 'rock' : look().ground}`, 'map_clouds')) return null
      if (!pen.deep) return this.#flat(painter, `map_${look().ground === 'stone' ? 'rock' : look().ground}`, depth, 2)
      const quad = planetQuad(pen, look, () => ({ radius: (state.radius as number ?? 0.8) * (look().ring ? 0.62 : 1), at: state.at as number[] ?? [0, 0], back: state.back as number ?? 0, fade: painter.fade * (state.fade as number ?? 1), lamp: state.lamp as number ?? 0 })).setDepth(depth)
      painter.parts = [quad]
      painter.put = (b) => fill(b, quad)
      return painter
    }
    if (kind === 'sun') {
      if (!pen.deep || !pen.need('space_a')) return null
      const back = sky(), quad = sunQuad(pen, () => what as Parameters<typeof sunQuad>[1] extends () => infer S ? S : never, () => ({ size: state.size as number ?? ({ dead: 0.09, two: 0.3, young: 0.3 } as Record<string, number>)[what] ?? 0.42, fade: painter.fade })).setDepth(depth + 1)
      painter.parts = [back, quad]
      painter.put = (b) => { fill(b, back); fill(b, quad) }
      return painter
    }
    if (kind === 'room') {
      const art = what as RoomArt, { key: file, cell, rows } = sheet(art), engine = art.startsWith('engines')
      if (!pen.need(file, 'space_a')) return null
      if (engine || !pen.deep) {
        const back = pen.deep ? sky() : null, t = this.textures.get(file), name = `${cell[0]}${cell[1]}`
        if (!t.has(name)) t.add(name, 0, cell[0] * 1024, cell[1] * 1024, 1024, 1024)
        const image = this.add.image(0, 0, file, name).setDepth(depth + 1)
        painter.parts = [...(back ? [back] : []), image]
        painter.put = (b) => { if (back) fill(b, back); const s = Math.min(b.w * 0.94, b.h * 1.35) * (state.zoom as number ?? 1), cold = state.cold as number ?? 0, g = Math.round(255 * (1 - cold * 0.6)); image.setPosition(b.x + b.w / 2, b.y + b.h / 2).setDisplaySize(s, s).setAlpha(painter.fade).setTint(Phaser.Display.Color.GetColor(g, g, Math.min(255, g + 20))) }
        return painter
      }
      let wide = 300
      const back = sky(), hall = pen.quad('Hall', HALL, ['uPicture'], [file], () => { const t = this.still ? 0 : pen.now.time; return { uCell: cell, uRows: rows, uFlip: 0, uPart: 0, uLight: 1, uLive: this.still ? 0 : 1, uCold: state.cold as number ?? 0, uHot: [0, 0], uNew: 0, uSeed: id.length, uSweep: 1, uSun: [0.35, 0.32, 0.28], uSide: 0.6, uFade: painter.fade, uTilt: [0, 0], uWave: Math.sin(t * 0.72), uGlint: 1.2 * Math.sin(t * 0.24), uSoft: 6 - Math.log2(1024 / Math.max(8, wide * pen.now.ratio)), uDoorA: [0, 0, 0], uDoorB: [0, 0, 0], ...lively(art, t, id.length, 0) } }).setDepth(depth + 1)
      painter.parts = [back, hall]
      painter.put = (b) => { const s = Math.min(b.w * 1.16, b.h * (b.w > b.h * 1.3 ? 1.5 : 1.06)) * (state.zoom as number ?? 1); wide = s; fill(b, back); pen.lay(hall, b.x + b.w / 2, b.y + b.h / 2 + s * 0.02, s) }
      return painter
    }
    const shape = SHAPE[kind], picture = kind === 'class' ? 'class_full' : kind === 'home' ? 'land_earth' : key.replace(':', '_'), depths = kind === 'class' ? 'class_d' : `${picture}_d`
    if (!shape || !pen.need(picture, ...(pen.deep ? [depths] : []), ...(kind === 'class' ? ['class_empty'] : []))) return null
    let box: Box = { x: 0, y: 0, w: 1, h: 1 }
    const crop = () => { // the part of the picture that fills the window, a little smaller, so that its edges never show when it moves
      const wide = box.w / box.h, free = 0.9775 - (state.from as number ?? 0), zoom = Math.min(0.955 * (state.zoom as number ?? 1), free / Math.min(1, wide / shape.wide)), w = Math.min(1, wide / shape.wide) * zoom, h = Math.min(1, shape.wide / wide) * zoom
      const x = state.from ? 1 : state.x as number ?? shape.x, y = Math.min(pen.deep ? 9 : 1, state.y as number ?? shape.y)
      return [0.0225 + (0.955 - w) * x, 0.0225 + (0.955 - h) * y, w, h] // from its left and its lower edge
    }
    if (!pen.deep) return this.#flat(painter, picture, depth, shape.wide, (b) => { box = b; return crop() }, () => state.tone as number[] | undefined)
    const deep = (state.deep as number ?? 1) * (kind === 'class' ? 0.015 : DEEP), turned = ([x, y, w, h]: number[]) => (state.turn ? [x + w, y, -w, h] : [x, y, w, h]), common = () => ({ uCrop: turned(crop()), uDeep: [state.turn ? -deep : deep, deep * shape.wide * 0.7], uFocus: 0.45, uSize: [box.w, box.h], uMotes: this.still ? 0 : 1, uFade: painter.fade })
    const quad = kind === 'class'
      ? pen.quad('Class', CLASSROOM, ['uPicture', 'uDepth', 'uEmpty', 'uMask', 'uSoft'], ['class_full', 'class_d', 'class_empty', this.#seats(state), this.#soft('class_d', shape.wide)], () => ({ ...common(), uGloom: state.gloom as number ?? 0, 'uCandle[0]': SEATS.flatMap((_, i) => { const s = SEATS[(state.lost as number[] ?? [])[i]]; return s ? [s.candle[0], 1 - s.candle[1], s.size] : [0, 0, 0] }) }))
      : pen.quad('Painting', PAINTING, ['uPicture', 'uDepth', 'uSoft'], [picture, depths, this.#soft(depths, shape.wide)], () => ({ ...common(), uLight: state.light as number ?? 1, uTone: state.tone as number[] ?? [1, 1, 1], uFog: state.fog as number[] ?? [0, 0, 0, 0], uDome: state.dome as number[] ?? [0, 0, 0, 0], uSky: state.sky as number[] ?? [0, 0, 0], uHill: state.hill as number[] ?? [0, 0, 0] }))
    quad.setDepth(depth)
    painter.parts = [quad]
    painter.put = (b) => { box = b; fill(b, quad) }
    if (kind === 'class') painter.tell = (s) => { state = s; this.#seats(s) }
    return painter
  }
  /** Without WebGL: the picture as it is. */
  #flat(painter: Painter, picture: string, depth: number, wide: number, part?: (b: Box) => number[], tone?: () => number[] | undefined): Painter {
    const image = this.add.image(0, 0, picture).setDepth(depth), t = image.frame
    painter.parts = [image]
    painter.put = (b) => {
      const k = Math.max(b.w / wide, b.h), W = b.w / (k * wide), H = b.h / k, [x, y, w, h] = part?.(b) ?? [(1 - W) / 2, (1 - H) / 2, W, H], [r, g, u] = (tone?.() ?? [1, 1, 1]).map((c) => Math.min(255, Math.round(c * 255)))
      image.setCrop(x * t.width, (1 - y - h) * t.height, w * t.width, h * t.height).setDisplaySize(b.w / w, b.h / h).setPosition(b.x + (0.5 - x) * (b.w / w), b.y + (y + h - 0.5) * (b.h / h)).setTint(Phaser.Display.Color.GetColor(r, g, u)).setAlpha(painter.fade)
    }
    return painter
  }

  /** The depth of a picture as the shader needs it: see depth.ts. */
  #soft(key: string, wide: number): string {
    const name = `${key}_soft`, w = SOFT, h = Math.round(SOFT / wide)
    if (this.textures.exists(name)) return name
    const t = this.textures.createCanvas(name, w, h)!, c = t.context
    c.imageSmoothingQuality = 'high'
    c.drawImage(this.textures.get(key).getSourceImage() as HTMLImageElement, 0, 0, w, h)
    const all = c.getImageData(0, 0, w, h), soft = soften(Array.from({ length: w * h }, (_, i) => all.data[i * 4]), w, h)
    soft.forEach((x, i) => { all.data[i * 4] = all.data[i * 4 + 1] = all.data[i * 4 + 2] = Math.round(x); all.data[i * 4 + 3] = 255 })
    c.putImageData(all, 0, 0)
    t.refresh()
    return name
  }

  /** Who sits in the class: a small picture for the shader. lost: these chairs stay empty, and a candle stands there. away: these children are at home today. */
  #seats(state: Record<string, unknown>): string {
    const t = (this.textures.exists('seats') ? this.textures.get('seats') : this.textures.createCanvas('seats', 512, 384)) as Phaser.Textures.CanvasTexture, c = t.context
    const lost = state.lost as number[] ?? [], away = state.away as number[] ?? [], key = `${lost}/${away}`
    if ((t.customData as { key?: string }).key === key) return 'seats'
    ;(t.customData as { key?: string }).key = key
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
    c.fillStyle = '#0f0'
    for (const i of lost) { const { candle: [x, y], size: k } = SEATS[i]; c.beginPath(); c.ellipse(x * 512, (y - 0.002 * k) * 384, 0.067 * k * 512, 0.06 * k * 384, 0, 0, 7); c.fill() } // as far as its light reaches
    c.globalCompositeOperation = 'source-over'
    t.refresh()
    return 'seats'
  }

  // ---------------------------------------------------------------------------------------------- every frame
  update(_: number, ms: number) {
    const now = this.#pen.now, dt = Math.min(ms, 100) / 1000
    this.#pen.arrived()
    this.#pace(ms)
    Object.assign(now, { ms, still: this.still, bare: this.bare, turn: this.turn })
    if (this.still) { now.eye.x = now.eye.y = 0; this.#speed = 0 }
    else {
      now.time += dt
      const idle = performance.now() / 1000 - this.#mouse.at > 5, t = now.time, to = idle ? { x: Math.sin(t * 0.31) * 0.5, y: Math.cos(t * 0.23) * 0.35 } : this.#mouse, k = 1 - Math.exp(-dt * (idle ? 1.2 : 5))
      now.eye.x += (to.x - now.eye.x) * k
      now.eye.y += (to.y - now.eye.y) * k
      this.#speed += ((this.fast ? 1 : 0) - this.#speed) * (1 - Math.exp(-dt * 3))
    }
    now.fast = this.#speed
    for (const step of [() => this.#space.update(), () => this.#ship(), () => this.#panes(dt)]) safely(step) // if one of them fails, the others are still drawn
  }
  #ship() {
    const { now } = this.#pen, { light, near } = this.#space
    this.#hull.light = { color: light.color, power: light.power, side: Math.max(-1, Math.min(1, (light.x - this.#middle().x) / (now.size.w * 0.4))) }
    this.#hull.update(near, near > 0 ? this.#space.ship() : { x: 0, y: 0, w: 1 })
  }
  #panes(dt: number) {
    const { now } = this.#pen
    if (this.#waiting) { this.#waiting = false; this.windows() }
    const ship = this.#hull.box(), room = ship.h / 2
    let holes = ''
    for (const p of [...this.#painters]) {
      p.fade += (p.want - p.fade) * (1 - Math.exp(-dt * 7))
      const e = p.want || p.fade > 0.02 ? document.querySelector<HTMLElement>(`[data-window="${p.id}"]`) : null
      if (!e || (!p.want && p.fade < 0.02)) { for (const o of p.parts) o.destroy(); this.#painters.splice(this.#painters.indexOf(p), 1); continue }
      const b = e.getBoundingClientRect(), on = b.width > 1 && b.height > 1
      for (const o of p.parts) o.setVisible(on)
      if (on) p.put({ x: b.x, y: b.y, w: b.width, h: b.height })
      if (on && p.want && p.id !== 'cover' && b.right > ship.x - room && b.x < ship.x + ship.w + room && b.bottom > ship.y - room && b.y < ship.y + ship.h + room) holes += `M${Math.round(b.x)} ${Math.round(b.y)}h${Math.round(b.width)}v${Math.round(b.height)}h${-Math.round(b.width)}z`
    }
    if (holes !== this.#holes) { this.#holes = holes; document.getElementById('world')!.style.clipPath = holes && `path(evenodd, "M0 0H${now.size.w}V${now.size.h}H0Z${holes}")` } // a picture in a panel is a hole in it: no sign of a room behind it may shine through
  }
  #holes = ''

  /** If this computer is too slow for so many pixels, draw fewer of them. */
  #pace(ms: number) {
    if (++this.#frames < 30 || document.hidden || ms > 300) return // a page in the background gets few frames, and that says nothing about this computer
    this.#slow = this.#slow * 0.95 + ms * 0.05
    if (this.#frames % 45 || this.#slow < 27) return
    const next = this.#ratio > 1 ? Math.max(1, this.#ratio - 0.5) : this.#ratio > 0.6 && this.#slow > 45 ? this.#ratio - 0.2 : this.#ratio
    if (next !== this.#ratio) { this.#ratio = next; this.#resize(); this.#slow = 0 }
  }
}

/** Phaser asks for the next frame only after this one: a fault that comes out of here would be the last thing that anybody sees. */
class Game extends Phaser.Game { override step(time: number, delta: number) { safely(() => super.step(time, delta)) } }

export function startStage(parent: HTMLElement): Stage {
  const stage = new Stage()
  new Game({
    type: Phaser.AUTO, parent, width: innerWidth, height: innerHeight, backgroundColor: '#05070d', banner: false, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.NONE }, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance' }, scene: stage,
  })
  return stage
}
