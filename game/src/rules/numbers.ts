/** Every number of the game. The file is made from the design by tools/numbers.ts: never type a number into the code. */
import data from './numbers.json' with { type: 'json' }

export type Module = 'homes' | 'farm' | 'reactor' | 'workshop' | 'telescope' | 'antenna' | 'lab'
/** What can get better. */
export type Kind = Module | 'engines'
/** a: the first improvement of level 3 in the table of the design, b: the second one. */
export type Level = 1 | 2 | 'a' | 'b'
export type Sun = 'yellow' | 'red' | 'blue' | 'two' | 'dead' | 'young'
/** The ships that a run can start with. known: the one of the design, and of every first campaign. */
export type Ship = 'known' | 'long' | 'full' | 'fast' | 'learned'
/** What Earth is short of. */
export type Need = 'food' | 'medicine' | 'room'
export type Store = 'food' | 'energy' | 'materials'
/** key: the name in kebab-case. says: the sentence of the table. value: the number in it, 0 if it has none. */
export interface Improvement { key: string; name: string; room: Kind; level: 2 | 'a' | 'b'; price: number; value: number; says: string }
/** What a sun changes, for as long as it counts. loads: on each of its worlds. flight: turns on the way to its second world. farm, reactor, lab: what each of them makes more. beds: in each homes. rays: crews who die on each of its worlds.
 *  cold: true: the temperature of its worlds is always a flaw, false: never, null: it is rolled. dust: a telescope shows nothing of its worlds. */
export interface SunNumbers { name: string; good: string; bad: string; loads: number; flight: number; farm: number; reactor: number; lab: number; beds: number; rays: number; cold: boolean | null; dust: boolean }
type Layout = { q: number; r: number; module: Module | null }[]
export type Numbers = Omit<typeof data, 'layout' | 'uses' | 'ships' | 'needs' | 'sends' | 'tree' | 'suns'> & {
  layout: Layout
  ships: Record<Ship, { layout: Layout; crews: number; food: number; learned: string[] }>
  needs: Record<Need, { store: Store; wants: number[]; words: string[] }>
  sends: Record<'struggling' | 'strong' | 'wanted', number>
  uses: Record<Module, number>
  tree: Improvement[]
  suns: Record<Sun, SunNumbers>
}
export const N = data as Numbers
