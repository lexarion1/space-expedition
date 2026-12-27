/** What everybody who draws needs: the scene, the quads, the pictures that come when they are needed, and what this frame is like. */
import type Phaser from 'phaser'
import type { Box } from './system.ts'

export type Uniforms = Record<string, number | number[]>
/** One frame. ms: how long the last one took. eye: where the mouse is, -1 to 1, y goes up. still: nothing moves by itself. free: the part of the window that no panel covers. turn: how long one turn of a flight is seen now, in milliseconds, or 0. All lengths are pixels of the page. */
export interface Frame { time: number; ms: number; still: boolean; eye: { x: number; y: number }; size: { w: number; h: number }; free: Box; rem: number; ratio: number; bare: boolean; fast: number; turn: number }
/** From back to front. Between two of them there is room for a hundred. */
export const LAYER = { sky: 0, world: 10, ship: 100, near: 400, cover: 450, window: 500 }

/** What a shader asks for and does not get, or gets in another size. Then it draws nothing, or nonsense, and the browser does not say a word. */
export function misfits(source: string, given: Uniforms): string[] {
  return [...source.matchAll(/^\s*uniform\s+(float|vec2|vec3|vec4)\s+(\w+)\s*;/gm)].flatMap(([, type, name]) => {
    const x = given[name], n = type === 'float' ? 1 : Number(type[3]), has = x === undefined ? 0 : Array.isArray(x) ? x.length : 1
    return has === n ? [] : [`${name} needs ${n}, not ${has}`]
  })
}

const told = new Set<string>()
/** One step of the drawing. If it fails, the console says so once, and everything else goes on: a fault may never stop the picture for good. */
export function safely(step: () => void) {
  try { step() } catch (e) {
    const what = String((e as Error)?.stack ?? e)
    if (!told.has(what)) { told.add(what); console.error(e) }
  }
}

export class Pen {
  readonly scene: Phaser.Scene
  /** Without WebGL nothing is deep, but everything is still there. */
  readonly deep: boolean
  now: Frame = { time: 0, ms: 16, still: false, eye: { x: 0, y: 0 }, size: { w: 640, h: 400 }, free: { x: 0, y: 0, w: 640, h: 400 }, rem: 16, ratio: 1, bare: false, fast: 0, turn: 0 }
  #asked = new Set<string>()
  #ready = new Set<string>()
  #then = new Map<string, () => void>()

  constructor(scene: Phaser.Scene, deep: boolean) { this.scene = scene; this.deep = deep }

  /** True when all of these pictures of public/art are there. If not, they are on their way: ask again in the next frame. */
  need(...keys: string[]): boolean {
    let all = true
    for (const k of keys) {
      if (this.#ready.has(k)) continue
      all = false
      if (this.#asked.has(k)) continue
      this.#asked.add(k)
      this.scene.load.image(k, `art/${k}.webp`)
    }
    return all
  }
  /** Do this once, as soon as the picture is there. */
  when(key: string, then: () => void) { this.#then.set(key, then); this.need(key) }
  /** The stage calls it in every frame. */
  arrived() {
    const { load, textures } = this.scene
    if (!load.isLoading() && load.list.size) load.start()
    for (const k of this.#asked) if (!this.#ready.has(k) && textures.exists(k)) { this.#ready.add(k); this.#then.get(k)?.(); this.#then.delete(k) }
  }

  /** A rectangle that a shader fills. Every shader gets uTime, uView (the eye) and uFade (1), and what uniforms() says, in every frame. samplers and textures belong together, in this order. */
  quad(name: string, source: string, samplers: string[], textures: string[], uniforms: () => Uniforms): Phaser.GameObjects.Shader {
    let tried = false
    return this.scene.add.shader({
      name, fragmentSource: source, initialUniforms: Object.fromEntries(samplers.map((s, i) => [s, i])),
      setupUniforms: (set: (name: string, value: number | number[]) => void) => {
        const all: Uniforms = { uFade: 1, uTime: this.now.time, uView: [this.now.eye.x, this.now.eye.y], ...uniforms() }
        if (!tried) { tried = true; const wrong = misfits(source, all); if (wrong.length) console.error(`The shader ${name} with ${textures.join()}: ${wrong.join(', ')}`) }
        for (const [k, x] of Object.entries(all)) set(k, x)
      },
    }, 0, 0, 16, 16, textures)
  }
  /** x and y are the middle. A quad that gets another size also needs its middle again. */
  lay(quad: Phaser.GameObjects.Shader, x: number, y: number, w: number, h = w) { quad.setPosition(x, y).setSize(w, h).updateDisplayOrigin() }
}
