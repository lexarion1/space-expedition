/** Every number of the game. The file is made from the design by tools/numbers.ts: never type a number into the code. */
import data from './numbers.json' with { type: 'json' }

export type Module = 'homes' | 'farm' | 'reactor' | 'workshop' | 'lab' | 'antenna' | 'telescope'
export type Kind = 'colony' | 'build' | 'grow' | 'heavy'
/** The ships that a run can start with. known: the one of the design, and of every first campaign. */
export type Ship = 'known' | 'long' | 'full'
type Layout = { q: number; r: number; module: Module | null }[]
export type Numbers = Omit<typeof data, 'layout' | 'uses' | 'ships' | 'starts'> & {
  layout: Layout
  ships: Record<Ship, { layout: Layout; crews: number; food: number }>
  starts: { ship: Ship; orders: Kind[] }[]
  uses: Record<Module, number>
}
export const N = data as Numbers
