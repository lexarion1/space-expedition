/** Every number of the game. The file is made from the design by tools/numbers.ts: never type a number into the code. */
import data from './numbers.json' with { type: 'json' }

export type Module = 'homes' | 'farm' | 'reactor' | 'workshop' | 'antenna' | 'telescope'
/** The ships that a run can start with. known: the one of the design, and of every first campaign. */
export type Ship = 'known' | 'long' | 'full'
/** What Earth is short of. */
export type Need = 'food' | 'medicine' | 'room'
export type Store = 'food' | 'energy' | 'materials'
type Layout = { q: number; r: number; module: Module | null }[]
export type Numbers = Omit<typeof data, 'layout' | 'uses' | 'ships' | 'needs' | 'sends'> & {
  layout: Layout
  ships: Record<Ship, { layout: Layout; crews: number; food: number }>
  needs: Record<Need, { store: Store; wants: number[]; words: string[] }>
  sends: Record<'struggling' | 'strong' | 'wanted', number>
  uses: Record<Module, number>
}
export const N = data as Numbers
/** How many steps it gets worse at home when you leave this world. 0: Earth, and the launch costs nothing. */
export const worseAt = (stop: number) => (stop < 1 ? 0 : stop < N.worseFrom ? N.worse : N.worseLate)
