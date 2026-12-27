/** Which run comes next. After a run that you have played the new one has to feel new. So many seeds are rolled, and the one is taken that has the least in common with your last two runs. The rules of a run know nothing of it. */
import type { Need, Ship, Sun } from './numbers.ts'
import { fits, type Run } from './run.ts'
import { makeSetup, type Offer, type Setup } from './world.ts'

/** What a player still knows of a run. offers: those of the worlds where they landed. worlds: the names on every card that they saw. suns: where they were. */
export interface Past { seed: number; need: Need; ship: Ship; offers: Offer[]; worlds: string[]; suns: Sun[] }
export function pastOf(run: Run): Past {
  const { setup, stop, picks, pile, ahead } = run
  return {
    seed: run.seed, need: setup.need, ship: setup.ship, offers: setup.offers.filter((x) => !pile.includes(x) && !ahead.includes(x)), suns: run.visited.flatMap((w, i) => (i % 2 && w.sun ? [w.sun] : [])),
    worlds: setup.systems.flatMap((pair, i) => (stop < 2 * i ? [] : pair.flatMap((x, side) => (stop > 2 * i && picks[i] === side ? x.worlds : [x.worlds[0]])))).map((w) => w.name),
  }
}

/** The offers on the cards of the second and of the third world, if you fly to this sun first. */
export function firstOffers(setup: Setup, side: 0 | 1): [Offer[], Offer[]] {
  const pile = [...setup.offers], [first, next] = setup.systems, deal = (all: { world: Setup['systems'][0][0]['worlds'][0]; sun: Sun }[], stop: number) => all.flatMap(({ world, sun }) => { const i = pile.findIndex((x) => fits(x, world, sun, stop)); return i < 0 ? [] : pile.splice(i, 1) })
  return [deal(first[side].worlds.slice(1).map((world) => ({ world, sun: first[side].sun })), 2), deal(next.map((x) => ({ world: x.worlds[0], sun: x.sun })), 3)]
}

/** How much of this run a player has just seen: the sooner it comes, the more it counts. Infinity: that may not be. */
export function likeness(setup: Setup, [last, before]: readonly Past[]): number {
  if (setup.need === last.need || setup.ship === last.ship || (setup.need === 'food' && setup.ship === 'known')) return Infinity
  const both = <T>(a: readonly T[], b: readonly T[]) => a.filter((x) => b.includes(x)).length, names = setup.systems.map((pair) => pair.flatMap((x) => x.worlds.map((w) => w.name))), cards = [firstOffers(setup, 0), firstOffers(setup, 1)]
  const seen = (x: Past) => cards.reduce((sum, [a, b]) => sum + 6 * both(a, x.offers) + 3 * both(b, x.offers), 0) + setup.systems.reduce((sum, pair, i) => sum + (3 - i) * (both(pair.map((y) => y.sun), x.suns) + both(names[i], x.worlds)), 0)
  return seen(last) + (before ? seen(before) / (last.suns.length ? 3 : 1) + 6 * Number(setup.need === before.need) + 6 * Number(setup.ship === before.ship) : 0)
}

/** Nobody remembers anything: then it is a player who has seen the first campaign at most. */
const FIRST: Past = { seed: 0, need: 'food', ship: 'known', offers: [], worlds: [], suns: [] }
const ROLLS = 2000
/** The seed of a new run. past: the last run, and the one before it. roll: gives any seed. */
export function freshSeed(past: readonly Past[], roll: () => number): number {
  const known = past.length ? past : [FIRST]
  let best = roll(), least = likeness(makeSetup(best, 'full'), known)
  for (let i = 1; i < ROLLS || least === Infinity; i++) {
    const seed = roll(), x = likeness(makeSetup(seed, 'full'), known)
    if (x < least) [best, least] = [seed, x]
  }
  return best
}
