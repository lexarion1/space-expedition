/* The rules of the game against the simulation in _tools/near_zone.py. Both were written apart, from the same design.
 * The simulation wrote down 40 runs. Here the game plays the same moves on the same worlds, and every turn has to match.
 * New runs: python3 -I _tools/near_zone.py --record 40 game/test/fixtures/simulated-runs.json */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { N, type Module } from '../src/rules/numbers.ts'
import { act, bedsAt, containersOf, hexAt, idle, newRun, replay, touches, travel, type Run } from '../src/rules/run.ts'
import { view } from '../src/rules/view.ts'
import type { Offer, Setup } from '../src/rules/world.ts'

type Turn = { t: number; offer: 'yes' | 'no' | null; ahead?: (Offer | null)[]; open: string[]; drop: Record<string, number>; load: string[]; leave: number; claim: string[]; build: [string, number, number][]; focus?: string; route: number | null; crews_at: Record<string, number>; have: Record<string, number>; crews: number; hull: number; rival: [number, number] }
type Tape = { seed: number; start: 'first' | 'full'; setup: { ship: Setup['ship']; orders: Setup['orders']; stops: number[]; worlds: boolean[][][]; offers: Offer[]; rival: Setup['rival'] }; turns: Turn[]; lost: boolean; prize: number; orders: Record<string, { first: string | null; winner: string | null; grade: number; claims: [number, string, number][] }> }
const tapes: Tape[] = JSON.parse(readFileSync(new URL('./fixtures/simulated-runs.json', import.meta.url), 'utf8'))

const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]

/** The simulation has no map of the ship. So put each module where it disturbs nobody. */
function quietPlace(run: Run, what: string, grows: boolean): string {
  const places = grows
    ? run.hexes.flatMap((h) => AROUND.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))).filter((p) => !hexAt(run, p.q, p.r))
    : run.hexes.filter((h) => !h.module)
  const loud = what === 'reactor' || what === 'workshop'
  const bad = (p: { q: number; r: number }) => loud ? run.hexes.filter((h) => h.module === 'homes' && touches(h, p)).length : what === 'homes' ? N.room - bedsAt(run.hexes, p) : 0
  const best = places.sort((a, b) => bad(a) - bad(b) || a.q - b.q || a.r - b.r)[0]
  return `${best.q},${best.r}`
}

function staff(run: Run, want: Record<string, number>) {
  for (const on of [false, true]) for (const what of ['farm', 'reactor', 'workshop'] as Module[]) {
    for (;;) {
      const here = run.hexes.filter((h) => h.module === what), now = here.filter((h) => h.crew).length
      if (on ? now >= want[what] : now <= want[what]) break
      const h = on ? here.filter((x) => !x.crew).sort((a, b) => Number(b.steady) - Number(a.steady))[0] : here.filter((x) => x.crew).sort((a, b) => Number(a.steady) - Number(b.steady))[0]
      act(run, `crew ${h.q},${h.r} ${on ? 'on' : 'off'}`)
    }
  }
}

const ABOUT_WORLDS = ['colony', 'heavy'] // these are claimed right after people have left

test('the simulation wrote down every start that the dice can deal, and heavy worlds with each number of stars that Ostara waits for', () => {
  const name = (s: { ship: string; orders: string[] }) => [s.ship, ...s.orders].join(' '), dealt = new Set(tapes.filter((x) => x.start === 'full').map((x) => name(x.setup)))
  assert.deepEqual([...dealt].sort(), N.starts.map(name).sort())
  const grades = tapes.flatMap((x) => x.orders.heavy?.claims ?? []), of = (who: string) => new Set(grades.filter(([, w]) => (w === 'you') === (who === 'you')).map(([, , g]) => g))
  assert.deepEqual([[...of('you')].sort(), [...of('ostara')].sort()], [[1, 2, 3], [2, 3]], 'one star of Ostara is rare: it waits for more')
})

for (const tape of tapes) {
  test(`run ${tape.seed}, ${tape.start}, ${tape.setup.ship} ship, ${tape.setup.orders.join(', ')}, ends with ${tape.prize} containers`, () => {
    const setup: Setup = {
      ship: tape.setup.ship, orders: tape.setup.orders, stops: tape.setup.stops, offers: tape.setup.offers, rival: { ...tape.setup.rival, crewShift: 0, hexShift: 0 },
      worlds: tape.setup.worlds.map((pair) => pair.map((flaws) => ({ name: 'World', flaws, look: [0, 1, 2, 3, 4] }))),
    }
    const run = newRun(tape.seed, tape.start, setup)
    for (const turn of tape.turns) {
      if (turn.t === N.last) break // nobody acts on the last turn
      assert.equal(run.turn, turn.t)
      const room = () => run.hexes.length * N.hold - run.stores.food - run.stores.energy - run.stores.materials
      if (turn.ahead) assert.deepEqual([run.ahead[0] ?? null, run.ahead[1] ?? null], turn.ahead, `turn ${turn.t}: what the next worlds offer`)
      if (turn.offer) act(run, `offer ${turn.offer}`)
      for (const what of turn.open) if (room()) act(run, `open ${what}`) // the simulation wastes a container on a full hold
      if (turn.leave) act(run, `leave ${turn.leave}`)
      for (const what of turn.claim) if (ABOUT_WORLDS.includes(what)) act(run, `claim ${what}`)
      for (const [what, n] of Object.entries(turn.drop)) act(run, `drop ${what} ${n}`)
      for (const what of turn.load) if (room()) act(run, `load ${what}`)
      if (turn.focus) act(run, `focus ${turn.focus}`)
      for (const what of turn.claim) if (!ABOUT_WORLDS.includes(what) && turn.t + travel(run) <= N.last) act(run, `claim ${what}`)
      staff(run, turn.crews_at)
      for (const [what, cost, grows] of turn.build) {
        const before = run.stores.materials
        act(run, what === 'hex' ? `build ${quietPlace(run, what, true)} hull` : `build ${quietPlace(run, what, !!grows)} ${what}`)
        assert.equal(before - run.stores.materials, cost, `turn ${turn.t}: price of ${what}`)
      }
      if (turn.route !== null) act(run, `route ${turn.route ? 'right' : 'left'}`)
      if (view(run).stop?.offer?.asks) { assert.equal(turn.offer, null); act(run, 'offer no') } // it became possible after people left, and the simulation does not look again
      act(run, 'end')
      const log = run.log.find((l) => l.turn === turn.t)!
      assert.deepEqual({ food: log.food, energy: log.energy, materials: log.materials, crews: log.crews, hull: log.hull },
        { ...turn.have, crews: turn.crews, hull: turn.hull }, `turn ${turn.t}`)
      assert.deepEqual([run.rival.crews, run.rival.hull], turn.rival, `Ostara on turn ${turn.t}`)
    }
    for (const [kind, o] of Object.entries(tape.orders)) {
      const mine = run.orders.find((x) => x.kind === kind)!
      assert.equal(mine.first?.who ?? null, o.first?.toLowerCase() ?? null, `first with ${kind}`)
      assert.equal(mine.decided?.winner ?? null, o.winner?.toLowerCase() ?? null, `winner of ${kind}`)
    }
    assert.equal(containersOf(run, 'you'), tape.prize)
    assert.ok(idle(run) >= 0)
    assert.deepEqual(replay(run.seed, run.start, run.commands, setup), run, 'the same commands give the same run')
  })
}
