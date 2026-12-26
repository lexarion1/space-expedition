/**
 * What the panels are made of: signs, frames, bars and dials. Everything is a line drawing, made here as SVG, so it is sharp at every size and there is no picture to load.
 * The frame of a panel is drawn for its real size in pixels: see frame(). The page calls it after every render, because only then the size is known.
 */
import { N, type Kind, type Sun } from '../rules/numbers.ts'

// ------------------------------------------------------------------------------------------------ signs
/** One family of line signs, each in a box of 24 x 24. A plain string is a path. */
const o = (x: number, y: number, r: number, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${more}/>`
const SIGNS = {
  // stores
  food: 'M12 22V9.500M12 12.200 8 9.200v3.400l4 3 4-3V9.200zM12 17.600l-4-3V18l4 3 4-3v-3.400zM12 9.300 9.500 6 12 2.200 14.500 6z',
  energy: 'M13.500 2 5 13.500h5.700L9.800 22 19 10h-6.200z',
  materials: 'M8.600 4.500h6.800l1.500 5.300H7.100zM4 14.200h6.800l1.500 5.300H2.500zM13.200 14.200H20l1.500 5.300h-9.800z',
  crews: `${o(9, 7.6, 3.3)}<path d="M2.600 20v-2.600c0-2 1.600-3.400 3.600-3.400h5.600c2 0 3.600 1.400 3.600 3.400V20M15.800 4.600a3.200 3.200 0 0 1 0 6M18 14.200c2 .2 3.400 1.500 3.400 3.300V20"/>`,
  container: 'M12 2.500l8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200zM3.500 7.200 12 12l8.500-4.800M12 12v9.500M7.700 4.900l8.600 4.800v3.500',
  storage: 'M3.500 3.500h17v17h-17zM3.500 12h17M7 8.300h4.200V12H7zM13.400 16.800h4.200v3.700h-4.200zM7 16.800h4v3.700H7z',
  knowledge: 'M9 17.200h6M10 20.800h4M9 17.200c0-2.700-3.400-3.700-3.400-7.900a6.400 6.400 0 0 1 12.800 0c0 4.200-3.400 5.200-3.400 7.900M12 13v4',
  letter: 'M2.800 5.500h18.400v13H2.800zM3 6l9 7.400L21 6',
  time: `${o(12, 12, 8.8)}<path d="M12 6.600V12l3.800 2.500"/>`,
  // the five things about a world
  air: 'M3 8.500h10.600a2.600 2.600 0 1 0-2.600-2.600M3 12.500h15.200a2.700 2.700 0 1 1-2.700 2.700M3 16.500h8.300A2.300 2.300 0 1 1 9 18.800',
  water: 'M12 2.500c3.600 4.600 6.300 7.700 6.300 11.500a6.300 6.300 0 0 1-12.600 0C5.700 10.200 8.400 7.100 12 2.500zM9 14.300a3.200 3.200 0 0 0 2.800 3.200',
  soil: 'M12 20v-8.500M12 12.500c0-3.600-2.700-5.700-7.300-5.700 0 3.600 2.700 5.700 7.300 5.700zM12 10c0-3.200 2.400-5.300 6.900-5.300C18.900 8 16.500 10 12 10zM3.500 20.200h17',
  temperature: 'M9.500 14V5a2.500 2.500 0 0 1 5 0v9a4.300 4.300 0 1 1-5 0zM12 9v8.500M17.800 5h3M17.800 8.500h2M17.800 12h3',
  gravity: 'M12 2.800v11M7.300 9.700l4.700 4.700 4.700-4.700M4 18h16M7.500 21.200h9',
  // the three sides
  class: 'M12 4.200 1.800 9.100 12 14l10.200-4.900zM6 11.400v5c0 1.600 2.700 2.900 6 2.900s6-1.300 6-2.900v-5M21 9.800v6.400',
  worlds: `${o(12, 12, 5.8)}<path d="M6.900 14.700c-3.300 2.300-5.200 4.200-4.500 5.200.9 1.300 6.500-1.300 12.200-5.700s8.600-8.500 7.600-9.800c-.7-.9-3.200.1-6.500 2.200"/>`,
  ship: 'M12 2l3.400 6v8.400l3.100 2.500v2.600h-4L12 19.300 9.500 21.500h-4v-2.600l3.100-2.500V8zM12 8.500v5.500',
  earth: `${o(12, 12, 9)}<path d="M3 12h18M12 3c2.600 2.600 3.900 5.600 3.900 9s-1.300 6.400-3.900 9c-2.600-2.600-3.900-5.600-3.900-9S9.400 5.600 12 3z"/>`,
  // the parts of the page
  map: `<path d="M3 5.500l6-2.500 6 2.500 6-2.500v15.500L15 21l-6-2.500L3 21zM9 3v15.500M15 5.500V21"/>`,
  goals: 'M12 2.800l2.800 6 6.400.8-4.700 4.500 1.200 6.500L12 17.500l-5.700 3.100 1.200-6.500L2.800 9.600l6.400-.8z',
  colonies: 'M2.500 20.200h19M4.700 20.200a7.300 7.300 0 0 1 14.600 0M12 12.800V3.500M12 4.200h6.400l-1.800 2.300 1.800 2.300H12',
  tree: `<path d="M12 18.300v-3.500M12 14.800 5.500 11.200V8.300M12 14.800l6.500-3.600V8.300M12 14.800V8.300"/>${o(5.5, 5.8, 2.4)}${o(12, 5.8, 2.4)}${o(18.5, 5.8, 2.4)}<path d="M9.600 18.300h4.800v3.200H9.600z"/>`,
  menu: 'M4 6.500h16M4 12h16M4 17.500h10',
  help: 'M8.300 8.700a3.700 3.700 0 1 1 5.500 3.200c-1.300.7-1.800 1.500-1.800 3.200M12 18.600v.6',
  eye: `<path d="M1.800 12C4.500 7.600 8 5.500 12 5.500s7.500 2.100 10.200 6.500c-2.700 4.400-6.200 6.500-10.200 6.500S4.500 16.400 1.800 12z"/>${o(12, 12, 3)}`,
  sun: `${o(12, 12, 4.3)}<path d="M12 1.800v3M12 19.200v3M1.800 12h3M19.200 12h3M4.800 4.800l2.100 2.100M17.100 17.100l2.100 2.100M4.800 19.200l2.100-2.100M17.100 6.900l2.100-2.100"/>`,
  suns: `${o(6.500, 8, 3.2)}${o(18, 6, 2)}${o(15.500, 17, 3.6)}<path d="M9.800 7.500l6-1.100M8.400 10.700l4.600 3.800M17.700 8l-1.200 5.400"/>`,
  // what one can do
  offer: 'M3 4h18v12.200h-9.200L7 20.500v-4.300H3zM7.500 10.100h1.400M11.300 10.100h1.400M15.100 10.100h1.400',
  load: 'M12 2.500v10.300M7.400 8.200l4.600 4.600 4.600-4.600M6.500 11.500h-3v9h17v-9h-3',
  stay: `<path d="M2.500 20.500h19M4.300 20.500V13a7.700 7.700 0 0 1 15.400 0v7.500"/>${o(12, 11.8, 2.3)}<path d="M8.300 20.500v-2c0-1.600 1.300-2.600 2.800-2.600h1.800c1.500 0 2.800 1 2.800 2.600v2"/>`,
  send: 'M12 14.200V2.800M7.400 7.400 12 2.800l4.600 4.600M6.500 10.500h-3v10h17v-10h-3M8.500 17.200h7',
  next: 'M4 5l7 7-7 7M12.500 5l7 7-7 7',
  fly: 'M2.500 6 8 12l-5.500 6M9.200 6l5.500 6-5.500 6M16 6l5.500 6-5.500 6',
  build: 'M12 2.500l8.200 4.700v9.600L12 21.500l-8.200-4.700V7.200zM12 8v8M8 12h8',
  crew: `${o(9.500, 7, 3.3)}<path d="M3 20v-2.600c0-2 1.700-3.400 3.700-3.400h4.600M17 12v8M13.300 16.400l3.700 3.700 3.700-3.700"/>`,
  open: 'M3.500 10h17v10.500h-17zM3.500 10 6 4.500h12l2.500 5.500M12 4.500V10M9 14.200h6',
  ask: `${o(12, 9, 2.2)}<path d="M12 11.200v10M8 21.200h8M7.300 13.600a6.600 6.600 0 0 1 0-9.200M16.700 13.600a6.600 6.600 0 0 0 0-9.200M4 16.500a10.800 10.800 0 0 1 0-15M20 16.500a10.800 10.800 0 0 0 0-15"/>`,
  undo: 'M8.500 5 4 9.500 8.500 14M4 9.500h10.200a5.300 5.300 0 0 1 0 10.600H8.500',
  turn: 'M5 5l8.500 7L5 19zM18 5v14',
  // the way
  hole: `<circle cx="12" cy="12" r="4.300" fill="currentColor"/><ellipse cx="12" cy="12" rx="10.500" ry="3.500" transform="rotate(-20 12 12)"/>`,
  rock: `<path d="M8 3.500l7.600-.6 5.200 5.700-.7 7.500-6 5-7.200-1.500L2.800 13 4 7.200z"/>${o(10, 10, 1.9)}${o(15.500, 14.200, 1.400)}`,
  edge: 'M5.500 2.500v3.500M5.500 10v4M5.500 18v3.500M10 12h10.500M16.300 7.800l4.200 4.200-4.200 4.200',
  rays: `${o(12, 12, 1.800)}<path d="M12 7.500V2.500l4.500 1.300M15.900 14.250l4.300 2.500-3.400 3.200M8.100 14.250l-4.300 2.500-1.100-4.500"/>`,
  // states
  lock: 'M5.500 11h13v9.500h-13zM8 11V7.500a4 4 0 0 1 8 0V11M12 14.500v2.500',
  check: 'M4 12.500l5.500 5.500L20 6.500',
  cross: 'M5.500 5.500l13 13M18.500 5.500l-13 13',
  alert: 'M12 3.200 2.500 20h19zM12 9.800v4.800M12 16.900v.7',
  bed: `<path d="M3 5v15M3 16.500h18V20M21 16.500V13a3 3 0 0 0-3-3h-7v6.500"/>${o(7, 12.300, 1.900)}`,
  // rooms
  homes: 'M3.200 11.500 12 4l8.800 7.500M6 9.300v10.900h12V9.300M10 20.200v-5.700h4v5.700',
  farm: 'M4.500 20.800C6.500 15.500 10.500 11.500 15 9M5.200 18.600C4 9.300 10 4 20.300 3.700c.2 10.300-5.300 16.300-13.200 14.700',
  reactor: `${o(12, 12, 1.700)}<ellipse cx="12" cy="12" rx="10" ry="3.900"/><ellipse cx="12" cy="12" rx="10" ry="3.900" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="3.900" transform="rotate(120 12 12)"/>`,
  workshop: 'M3.200 18.200l8.600-8.600 2.600 2.600-8.600 8.600zM9.800 6.800l3.700-3.700 7.400 7.400-3.700 3.700z',
  telescope: 'M2.800 13.300l12.400-6.400 2.300 4.400-12.400 6.400zM15 5.800l2.900-1.500 3.400 6.400-2.900 1.500M9.500 15.500 6.700 21.500M12 14.300l3 7.200',
  antenna: `<path d="M4 3.800C4 12 10.800 19 19.300 19zM11.700 11.300l4.700-4.700M8.300 16.600 5.500 21.300h8.300"/>${o(17.700, 5.300, 1.900)}`,
  lab: 'M9 3h6M10 3v6.200L4.600 19a1.600 1.600 0 0 0 1.400 2.300h12a1.600 1.600 0 0 0 1.400-2.300L14 9.200V3M7.200 15.300h9.600',
  engines: 'M8 2.800h8v5.700l2.600 6.300H5.400L8 8.500zM8.300 17.300v3M12 17.300v4.700M15.700 17.300v3',
  hull: 'M12 2.500l8.200 4.700v9.600L12 21.500l-8.200-4.700V7.200z',
} as const
export type SignName = keyof typeof SIGNS
const draw = (inner: string) => (inner[0] === '<' ? inner : `<path d="${inner}"/>`)
/** A sign for the page. Its size comes from the words around it. label: for a sign that stands alone. */
export const icon = (name: SignName, label = '', more = '') => `<svg class="icon ${more}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${draw(SIGNS[name])}</svg>`

/** Every kind of sun has its own sign, and its own color. */
const RAYS = (from: number, to: number, n: number, turn = 0) => `<path d="${Array.from({ length: n }, (_, i) => { const a = turn + (i * 2 * Math.PI) / n, p = (r: number) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`; return `M${p(from)}L${p(to)}` }).join('')}"/>`
const SUNS: Record<Sun, string> = {
  yellow: o(12, 12, 4.600, 'class="full"') + RAYS(7, 10.300, 8),
  red: o(12, 12, 7.600, 'class="full"') + RAYS(9.300, 10.800, 12, 0.260),
  blue: o(12, 12, 3.200, 'class="full"') + RAYS(5, 11.200, 4) + RAYS(5, 7.600, 4, Math.PI / 4),
  two: o(8.300, 14, 5, 'class="full"') + o(17.200, 7.600, 3.300, 'class="full"') + '<path d="M3.300 5.500l1.700 1.700M9.800 3.300l.6 2.300M21 14.300l-2.300-.6M19 20l-1.700-1.700"/>',
  dead: o(12, 12, 2.800, 'class="full"') + '<path d="M13.600 9.400l4-7.400M15 10.300l5.600-5.800M10.400 14.600l-4 7.400M9 13.700l-5.600 5.800"/>',
  young: o(12, 12, 3.400, 'class="full"') + '<path d="M4.300 15.500a8.300 8.300 0 0 1 11-10.600M19.700 8.500a8.300 8.300 0 0 1-11 10.600M2 10a10.600 10.600 0 0 1 5-6.700M22 14a10.600 10.600 0 0 1-5 6.700"/>',
}
export const SUN_COLOR: Record<Sun, string> = { yellow: '#ffd98a', red: '#ff9f73', blue: '#9fd2ff', two: '#ffe0a8', dead: '#dfe9ff', young: '#d9b8ff' }
export const sunSign = (x: Sun, label = '') => `<svg class="icon sunsign" viewBox="0 0 24 24" style="color:${SUN_COLOR[x]}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${SUNS[x]}</svg>`

// ------------------------------------------------------------------------------------------------ bars and rings
/** An amount as a row of small blocks. from, to: a part that comes or goes. */
export const blocks = (n: number, all: number, more = '', then = n) => `<span class="blocks ${more}" aria-hidden="true">${Array.from({ length: all }, (_, i) => `<i class="${i < Math.min(n, then) ? 'on' : i < n ? 'less' : i < then ? 'soon' : ''}"></i>`).join('')}</span>`

const at = (c: number, r: number, degrees: number) => { const a = ((degrees - 90) * Math.PI) / 180; return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}` }
/** A part of a circle. 0 degrees is at the top, and it goes with the clock. */
export const arc = (c: number, r: number, from: number, to: number) => `M${at(c, r, from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(c, r, to)}`
/** A small dial: n of all parts of the ring are lit, and a number or a sign stands in the middle. */
export function dial(n: number, all: number, inner: string, more = '', label = ''): string {
  const gap = all > 1 ? Math.min(16, 90 / all) : 0, step = 360 / all
  return `<span class="dial ${more}" ${label ? `role="img" aria-label="${label}"` : ''}><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="thin" cx="20" cy="20" r="19"/>${Array.from({ length: all }, (_, i) => `<path class="${i < n ? 'on' : ''}" d="${all === 1 ? arc(20, 15.500, 0, 359.900) : arc(20, 15.500, i * step + gap / 2, (i + 1) * step - gap / 2)}"/>`).join('')}</svg><b>${inner}</b></span>`
}

// ------------------------------------------------------------------------------------------------ frames
export type FrameKind = 'side' | 'letters' | 'map' | 'console' | 'top' | 'tree' | 'plate' | 'strip' | 'page' | 'tip'
export interface Hole { x: number; y: number; w: number; h: number }
type P = [number, number]
const line = (p: P[], closed = false) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + (closed ? 'Z' : '')
const box = (h: Hole) => `M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}z`
/** Short slanted bars, one after the other, each a little paler. */
const hatch = (x: number, y: number, n: number, u: number, back = false) => Array.from({ length: n }, (_, i) => `<path class="fill" opacity="${(1 - i * (0.72 / n)).toFixed(2)}" d="${line([[x + (back ? -i : i) * u * 0.62, y], [x + (back ? -i : i) * u * 0.62 + u * 0.3, y], [x + (back ? -i : i) * u * 0.62 + u * 0.3 - u * 0.42, y + u * 0.55], [x + (back ? -i : i) * u * 0.62 - u * 0.42, y + u * 0.55]], true)}"/>`).join('')
/** A ruler: short lines on the edge of a panel, every fifth one longer. */
const ruler = (x: number, y: number, n: number, step: number, u: number, down: boolean, side = 1) => `<path class="tick" d="${Array.from({ length: n }, (_, i) => { const l = u * (i % 5 ? 0.22 : 0.42) * side; return down ? `M${x} ${(y + i * step).toFixed(1)}h${l.toFixed(1)}` : `M${(x + i * step).toFixed(1)} ${y}v${l.toFixed(1)}` }).join('')}"/>`

/**
 * The frame of a panel, w x h pixels big. u: one rem in pixels. title: how wide its ribbon is. holes: the windows in it: there the panel has no ground, and the deep pictures shine through.
 * From back to front: the ground, a thin line around it with cut corners, a thicker line at some corners, and at most two ornaments that are never behind words.
 */
export function frame(kind: FrameKind, w: number, h: number, u: number, title = 0, holes: readonly Hole[] = []): string {
  const e = 0.5, c = u * 0.95, W = w - e, H = h - e, ground = (p: P[], more = '') => `<path class="ground ${more}" fill-rule="evenodd" d="${line(p, true)}${holes.map(box).join('')}"/>`
  const thin = (p: P[], closed = false) => `<path class="thin" d="${line(p, closed)}"/>`, thick = (...p: P[]) => `<path class="thick" d="${line(p)}"/>`, i = u * 0.34
  switch (kind) {
    case 'side': case 'letters': {
      const t = title + u * 0.7, low = u * 1.35
      return ground([[i, i], [w - c - i * 0.4, i], [w - i, c + i * 0.4], [w - i, h - c - i * 0.4], [w - c - i * 0.4, h - i], [low + i * 0.4, h - i], [i, h - low - i * 0.4]])
        + thin([[e, u * 1.9], [e, H - low], [low, H], [W - c, H], [W, H - c], [W, c], [W - c, e], [t + (kind === 'side' ? u * 3.3 : 0), e]])
        + thick([W - c - u * 2.2, u * 0.11], [W - c, u * 0.11], [W - u * 0.11, c], [W - u * 0.11, c + u * 1.3])
        + thick([u * 0.11, h - low - u * 2.6], [u * 0.11, h - low], [low, h - u * 0.11], [low + u * 1.6, h - u * 0.11])
        + (kind === 'side' ? hatch(t + u * 0.45, u * 0.02, 5, u) : `<path class="dots" d="M${e} ${(h * 0.4).toFixed(1)}V${(h * 0.4 + Math.min(u * 7, h * 0.3)).toFixed(1)}"/>`)
    }
    case 'map': {
      const n = u * 0.5, m: P[] = [[c, e], [W - c, e], [W, c], [W, H - c], [W - c, H], [c, H], [e, H - c], [e, c]], notch = (x: number, y: number, dx: number, dy: number) => `<path class="fill" d="${line([[x - dy * n, y - dx * n], [x + dx * n * 0.9, y + dy * n * 0.9], [x + dy * n, y + dx * n]], true)}"/>`
      return ground([[c + 1, i], [w - c - 1, i], [w - i, c + 1], [w - i, h - c - 1], [w - c - 1, h - i], [c + 1, h - i], [i, h - c - 1], [i, c + 1]]) + thin(m, true)
        + thick([u * 0.11, c + u * 1.5], [u * 0.11, c], [c, u * 0.11], [c + u * 2, u * 0.11]) + thick([W - u * 0.11, h - c - u * 1.5], [W - u * 0.11, h - c], [w - c, h - u * 0.11], [w - c - u * 2, h - u * 0.11])
        + notch(w / 2, H - 1, 0, -1)
    }
    case 'console': {
      const s = u * 1.7, k = u * 1.1, j = i * 0.42, half = Math.min(u * 6, w * 0.14)
      return ground([[s + j, i], [w - s - j, i], [w - i, s + j], [w - i, h - k - j], [w - k - j, h - i], [k + j, h - i], [i, h - k - j], [i, s + j]])
        + thin([[s, e], [W - s, e], [W, s], [W, H - k], [W - k, H], [k, H], [e, H - k], [e, s]], true)
        + thick([u * 0.12, s + u * 1.9], [u * 0.12, s], [s, u * 0.12], [s + u * 1.1, u * 0.12]) + thick([W - u * 0.12, s + u * 1.9], [W - u * 0.12, s], [w - s, u * 0.12], [w - s - u * 1.1, u * 0.12])
        + thick([u * 0.12, h - k - u * 1.4], [u * 0.12, h - k], [k, h - u * 0.12], [k + u * 3.2, h - u * 0.12]) + thick([W - u * 0.12, h - k - u * 1.4], [W - u * 0.12, h - k], [w - k, h - u * 0.12], [w - k - u * 3.2, h - u * 0.12])
        + [0, 1, 2, 3].map((x) => { const d = x * u * 0.42; return `<path class="mid" opacity="${1 - x * 0.2}" d="${line([[u * 0.1 + d - u * 0.18, s - u * 0.5 - d], [u * 0.1 + d - u * 0.5, s - u * 0.82 - d]])}${line([[w - u * 0.1 - d + u * 0.18, s - u * 0.5 - d], [w - u * 0.1 - d + u * 0.5, s - u * 0.82 - d]])}"/>` }).join('')
        + `<path class="fill" d="${line([[w / 2 - half, h - u * 0.05], [w / 2 + half, h - u * 0.05], [w / 2 + half - u * 0.35, h + u * 0.24], [w / 2 - half + u * 0.35, h + u * 0.24]], true)}"/>`
    }
    case 'top': { // it hangs from the edge of the window, and its middle hangs lower. title: how wide the middle is
      const y = h - u * 0.95, m = w / 2, a = title / 2 + u * 0.2, b = a - u * 0.95, s = u * 1.55, d = u * 0.34
      const outer = (g: number): P[] => [[-g * 0.6, 0], [s - g * 0.35, y + g], [m - a - g * 0.42, y + g], [m - b - g * 0.42, h + g], [m + b + g * 0.42, h + g], [m + a + g * 0.42, y + g], [w - s + g * 0.35, y + g], [w + g * 0.6, 0]]
      const wing = (dir: 1 | -1) => { const x = (n: number) => (dir > 0 ? w + n : -n); return `<path class="fill" d="${line([[x(u * 0.72), 0], [x(u * 1.5), 0], [x(u * 1.05), u * 0.75], [x(u * 0.42), u * 0.75]], true)}"/>` }
      return ground([[0, 0], ...outer(0).slice(1, -1), [w, 0]]) + `<path class="thin" d="${line(outer(d))}"/>` + thick([m - a - u * 3.5, y + d], [m - a - d * 0.42, y + d], [m - b - d * 0.42, h + d], [m + b + d * 0.42, h + d], [m + a + d * 0.42, y + d], [m + a + u * 3.5, y + d])
        + thick([-d * 0.6 + u * 0.45, u * 1.1], [s - d * 0.35, y + d], [s + u * 2.2, y + d]) + thick([w + d * 0.6 - u * 0.45, u * 1.1], [w - s + d * 0.35, y + d], [w - s - u * 2.2, y + d]) + wing(1) + wing(-1)
    }
    case 'tree': case 'page': {
      const s = u * 1.5, big = kind === 'tree', t = title / 2 + u * 0.5
      return ground([[s, i], [w - s, i], [w - i, s], [w - i, h - s], [w - s, h - i], [s, h - i], [i, h - s], [i, s]], 'full')
        + (title ? thin([[w / 2 - t, e], [s, e], [e, s], [e, H - s], [s, H], [W - s, H], [W, H - s], [W, s], [W - s, e], [w / 2 + t, e]]) : thin([[s, e], [W - s, e], [W, s], [W, H - s], [W - s, H], [s, H], [e, H - s], [e, s]], true))
        + thick([u * 0.12, s + u * 3], [u * 0.12, s], [s, u * 0.12], [s + u * 4, u * 0.12]) + thick([W - u * 0.12, h - s - u * 3], [W - u * 0.12, h - s], [w - s, h - u * 0.12], [w - s - u * 4, h - u * 0.12])
        + thick([W - u * 0.12, s + u * 1], [W - u * 0.12, s], [w - s, u * 0.12], [w - s - u, u * 0.12]) + thick([u * 0.12, h - s - u], [u * 0.12, h - s], [s, h - u * 0.12], [s + u, h - u * 0.12])
        + (big ? ruler(i + u * 0.1, h * 0.3, 21, (h * 0.4) / 20, u, true) + ruler(w - i - u * 0.1, h * 0.3, 21, (h * 0.4) / 20, u, true, -1) : hatch(w - s - u * 5.2, h - u * 0.62, 5, u))
    }
    case 'plate': { // below the dial: it says what the big button does
      const s = u * 1.1, m = h / 2
      return ground([[s, i], [w - s, i], [w - i, m], [w - s, h - i], [s, h - i], [i, m]]) + thin([[s - i * 0.5, e], [W - s + i * 0.5, e], [W, m], [W - s + i * 0.5, H], [s - i * 0.5, H], [e, m]], true)
        + thick([u * 0.14 + s * 0.45, m - (m * 0.45)], [u * 0.14, m], [u * 0.14 + s * 0.45, m + m * 0.45]) + thick([w - u * 0.14 - s * 0.45, m - m * 0.45], [w - u * 0.14, m], [w - u * 0.14 - s * 0.45, m + m * 0.45])
    }
    case 'strip': {
      const s = u * 0.8
      return ground([[s, 0], [w - s, 0], [w, h / 2], [w - s, h], [s, h], [0, h / 2]], 'light') + `<path class="mid" d="${line([[s * 0.55 - u * 0.3, 1], [-u * 0.3, h / 2], [s * 0.55 - u * 0.3, h - 1]])}${line([[w - s * 0.55 + u * 0.3, 1], [w + u * 0.3, h / 2], [w - s * 0.55 + u * 0.3, h - 1]])}"/>`
    }
    case 'tip': {
      const s = u * 0.8
      return ground([[e, e], [W - s, e], [W, s], [W, H], [s, H], [e, H - s]], 'full') + thin([[e, e], [W - s, e], [W, s], [W, H], [s, H], [e, H - s]], true) + thick([u * 0.1, u * 0.1], [u * 0.1, Math.min(h - s, u * 2.4)]) + thick([w - s - u * 1.4, u * 0.1], [w - s, u * 0.1], [w - u * 0.1, s], [w - u * 0.1, s + u * 0.5])
    }
  }
}

/** The big ring around the button that means "go on". parts: the state of each of the five round buttons. n, all: how far this flight has come. */
export function wheel(parts: readonly string[], n: number, all: number): string {
  const c = 100, from = -112, step = 224 / 5
  const marks = Array.from({ length: 61 }, (_, i) => { const a = -120 + i * 4; return `M${at(c, 97.500, a)}L${at(c, i % 5 ? 95 : 92, a)}` }).join('')
  const way = all ? Array.from({ length: all }, (_, i) => { const w = 300 / all, a = -150 + i * w; return `<path class="way ${i < n ? 'on' : ''}" d="${arc(c, 49, a + 2.500, a + w - 2.500)}"/>` }).join('') : `<path class="way" d="${arc(c, 49, -150, 150)}"/>`
  return `<svg class="wheel" viewBox="0 0 200 200" aria-hidden="true"><path class="base" d="${arc(c, 70, -128, 128)}"/><path class="tick" d="${marks}"/><path class="thin" d="${arc(c, 97.500, -128, 128)}"/><path class="thin" d="${arc(c, 55.500, -140, 140)}"/>
    ${parts.map((x, i) => `<path class="part ${x}" d="${arc(c, 90, from + i * step + 3, from + (i + 1) * step - 3)}"/>`).join('')}${way}
    <path class="foot" d="${arc(c, 90, -128, -115)}${arc(c, 90, 115, 128)}"/></svg>`
}

/** The kinds of rooms in the order of the tree. */
export const KINDS: Kind[] = [...new Set(N.tree.map((x) => x.room))]
