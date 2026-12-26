/* The rules of the game against the simulation in _tools/need.py. Both were written apart, from the same documents.
 * The simulation wrote down 40 runs. Here the game gets the same commands on the same worlds, and after every turn the two have to be in the same state.
 * A "!" stands before a command that the rules refuse. The game has to refuse it too, and stay as it was.
 * If a turn differs, the text says who is right: builds/02_near-zone/rules.md. Then repair that side, never this test.
 * New runs, from the folder above: python3 -I _tools/need.py --record 40 game/test/fixtures/simulated-runs.json */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { act, idle, newRun, Refusal, replay, type Colony, type Run, type Side, type Start } from '../src/rules/run.ts'
import { view, type View } from '../src/rules/view.ts'
import { NEEDS, OFFERS, SHIPS, type Offer, type Setup } from '../src/rules/world.ts'

interface State {
  food: number; energy: number; materials: number; containers: number; crews: number; hull: number; beds: number; growth: number; hungry: number
  need: number; children: number; loads: number // need: below 0 it is stored. loads: what is left at this stop, 0 in flight
  flying: number[][] // the turn it arrives and its steps, sorted
  colonies: [stop: number, alive: number, state: Colony['state'], sent: boolean, helped: boolean, thanked: boolean][]
}
/** ahead: what the two next worlds offer, before the commands. known: how many traits you know of each of them, or of the world you fly to, before the "end". after: the state after it. */
interface Turn { t: number; ahead: (Offer | null)[] | null; commands: string[]; known: number[]; after: State }
interface Tape { seed: number; start: Start; setup: Omit<Setup, 'worlds'> & { worlds: boolean[][][] }; turns: Turn[]; over: Run['over']; result: Record<Side, number[]> }
const tapes: Tape[] = JSON.parse(readFileSync(new URL('./fixtures/simulated-runs.json', import.meta.url), 'utf8'))

/** The simulation knows no names, and only how many traits you know, not which. So these two can be anything. */
const setupOf = ({ setup }: Tape): Setup => ({ ...setup, worlds: setup.worlds.map((pair, i) => pair.map((flaws, side) => ({ name: `World ${i}${'ab'[side]}`, flaws, look: [0, 1, 2, 3, 4] }))) })

/** The run, as the simulation writes it down. */
const state = (run: Run, v: View): State => ({
  ...v.stores, containers: v.containers, crews: v.crews, hull: v.hexes.length, beds: v.beds, growth: run.growth, hungry: run.hungry,
  need: v.home.step - v.home.stored, children: v.home.children, loads: run.atStop ? run.loads : 0,
  flying: v.home.flying.map((f) => [f.arrives, f.steps]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
  colonies: v.colonies.map((c) => [c.stop, c.alive, c.state, !!c.sent, c.helped, c.thanked]),
})

const traits = (v: View): number[] => [...v.stop?.next?.worlds ?? [], v.flight?.world].flatMap((w) => w ? [w.traits.filter((x) => x !== null).length] : [])

test('the simulation wrote down the first campaign, all nine starts, and both answers to every offer', () => {
  const starts = new Set(tapes.map((x) => `${x.start} ${x.setup.ship} ${x.setup.need}`)), answers = new Set<string>()
  assert.deepEqual([...starts].sort(), ['first known food', ...SHIPS.flatMap((s) => NEEDS.map((n) => `full ${s} ${n}`))].sort())
  for (const { turns } of tapes) {
    let here: Offer | null = null // what the world of this stop offers. It was picked at the stop before
    for (const { ahead, commands } of turns) {
      for (const c of commands) if (c.startsWith('offer')) answers.add(`${here} ${c.split(' ')[1]}`)
      if (ahead) here = ahead[commands.findLast((c) => c.startsWith('route')) === 'route left' ? 0 : 1]
    }
  }
  assert.deepEqual([...answers].sort(), OFFERS.flatMap((x) => [`${x} no`, `${x} yes`]).sort())
})

for (const tape of tapes) {
  const { seed, start, setup: { ship, need }, turns, over, result } = tape
  test(`run ${seed}: ${start === 'first' ? 'first campaign' : `${ship} ship, ${need}`}, ${over === 'lost' ? 'a lost ship' : `${Object.values(result).map(([, stars]) => stars).join(' + ')} stars`}`, () => {
    const setup = setupOf(tape), run = newRun(seed, start, setup)
    let v = view(run)
    for (const { t, ahead, commands, known, after } of turns) {
      assert.equal(v.turn, t)
      assert.deepEqual([0, 1].map((i) => v.stop?.next?.worlds[i].offer ?? null), ahead ?? [null, null], `turn ${t}: what the next worlds offer`)
      for (const c of commands) {
        if (c[0] === '!') {
          const before = structuredClone(run)
          assert.throws(() => act(run, c.slice(1)), Refusal, `turn ${t}: the rules refuse "${c.slice(1)}"`)
          assert.deepEqual(run, before, `turn ${t}: "${c.slice(1)}" is refused, and still it changed something`)
          continue
        }
        if (c === 'end') assert.deepEqual(traits(view(run)), known, `turn ${t}: how many traits you know`)
        assert.doesNotThrow(() => act(run, c), `turn ${t}: ${c}`)
        assert.ok(idle(run) >= 0, `turn ${t}: ${c}, and more crews work than are aboard`)
      }
      v = view(run)
      assert.deepEqual(state(run, v), after, `after turn ${t}`)
    }
    assert.equal(v.over, over)
    assert.deepEqual(Object.fromEntries(Object.entries(v.sides).map(([side, x]) => [side, [x.count, x.stars]])), result)
    assert.deepEqual(replay(seed, start, run.commands, setup), run, 'the same commands give the same run')
  })
}
