/** One colour for each room, for the drawing and for the page. It needs no browser, so the tests can read the page too. */
import type { Module } from '../rules/numbers.ts'

export type Look = Module | 'hull' | 'empty'
export const COLOR: Record<Look, number> = {
  homes: 0xe8b25c, farm: 0x7fbf6a, reactor: 0xe8785a, workshop: 0x8fa3b8, lab: 0x6f6a80, antenna: 0x63c5d6, telescope: 0x9a8fe0, hull: 0x55617a, empty: 0x2a3448,
}
/** The words in the drawing. low: the second line of a room, and names on the route. A test measures them against every room. */
export const INK = { name: '#f2f5fa', low: '#dfe6f2', route: '#c6d0e0', yours: '#f4d9a8', warn: '#ffc4b5' }
/** How much of its colour a room shows: full at work, and little when it is dark or has no crew. */
export const FILL = { on: 0.3, off: 0.16 }
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`
export const colorOf = (what: Module | 'hull') => css(COLOR[what])
