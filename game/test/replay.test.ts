/* The rules of the game against the simulation in _tools/need.py. Both were written apart, from the same documents.
 * The simulation wrote down some runs. Here the game gets the same commands on the same worlds, and after every turn the two have to be in the same state.
 * A "!" stands before a command that the rules refuse. The game has to refuse it too, and stay as it was.
 * If a turn differs, the text says who is right: builds/02_near-zone/rules.md. Then repair that side, never this test.
 * New runs, from the folder above: python3 -I _tools/need.py --record 40 game/test/fixtures/simulated-runs.json */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { N, type Store } from '../src/rules/numbers.ts'
import { act, BUILDABLE, idle, newRun, Refusal, replay, STORES, type Colony, type Run, type Side, type Start } from '../src/rules/run.ts'
import { rim, view, type View } from '../src/rules/view.ts'
import { dice, makeSetup, NEEDS, OFFERS, SHIPS, SUNS, type Offer, type Setup } from '../src/rules/world.ts'

/** growth: the clock of births. need: the step at home, below 0 it is stored. loads: what is left at this stop, 0 in flight. land: the turn of the next landing, null at a stop. When the run is over it says nothing. */
interface State {
  stores: Record<Store, number>; knowledge: number; learned: string[]; containers: number; crews: number; hull: number; beds: number; growth: number; hungry: number
  need: number; children: number; loads: number; land: number | null
  flying: number[][] // when it arrives, in time outside, and its steps
  colonies: [stop: number, alive: number, state: Colony['state'], sent: number, hurried: boolean, helped: boolean, thanked: boolean][] // sent: how many steps, or 0
}
type Known = (boolean | null)[]
/** t, outside: the two clocks. ahead: what the two next worlds offer, left and right. known: what you know of their traits when the turn begins. Both are null in flight. after: the state after these commands. Then comes an "end", and that is not written down. The last one is the edge, with no commands. */
interface Turn { t: number; outside: number; ahead: (Offer | null)[] | null; commands: string[]; known: Known[] | null; after: State }
interface Tape { seed: number; start: Start; setup: Setup; turns: Turn[]; over: 'edge' | 'empty'; result: Record<Side, number[]> }

/** The run, as it is written down. The time outside begins at 0 here. */
const state = (run: Run, v: View): State => ({
  stores: v.stores, knowledge: v.knowledge.have, learned: [...run.learned], containers: v.containers, crews: v.crews, hull: v.hexes.length, beds: v.beds, growth: run.growth, hungry: run.hungry,
  need: v.home.step - v.home.stored, children: v.home.children, loads: run.atStop ? run.loads : 0, land: v.flight?.turn ?? null,
  flying: v.home.flying.map((f) => [f.due, f.steps]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
  colonies: v.colonies.map((c) => [c.stop, c.alive, c.state, c.sent?.steps ?? 0, c.hurried, c.helped, c.thanked]),
})
const ahead = (v: View) => v.stop?.next?.map((w) => w.offer) ?? null
const known = (v: View): Known[] | null => v.stop?.next?.map((w) => w.traits) ?? null
const ending = (run: Run) => (run.over === 'time' ? 'edge' : 'empty')
const count = (v: View) => Object.fromEntries(Object.entries(v.sides).map(([side, x]) => [side, [x.count, x.stars]])) as Tape['result']

/** Play the tape, and compare every turn. */
function play({ seed, start, setup, turns, over, result }: Tape): Run {
  const run = newRun(seed, start, structuredClone(setup)), from = turns[0].outside // whoever wrote it down may have begun to count at 0 or at 1
  for (const { t, outside, after, ...x } of turns) {
    const turn = `turn ${t}`, v = view(run)
    assert.deepEqual([v.turn, v.outside], [t, outside - from], `${turn}: the two clocks`)
    assert.deepEqual(ahead(v) ?? [null, null], x.ahead ?? [null, null], `${turn}: what the next worlds offer`)
    assert.deepEqual(known(v), x.known, `${turn}: what you know of the next worlds`)
    for (const c of x.commands) {
      if (c[0] === '!') {
        const before = structuredClone(run)
        assert.throws(() => act(run, c.slice(1)), Refusal, `${turn}: the rules refuse "${c.slice(1)}"`)
        assert.deepEqual(run, before, `${turn}: "${c.slice(1)}" is refused, and still it changed something`)
        continue
      }
      assert.doesNotThrow(() => act(run, c), `${turn}: ${c}`)
      assert.ok(idle(run) >= 0, `${turn}: ${c}, and more crews work than are aboard`)
    }
    const now = state(run, view(run))
    assert.deepEqual(now, { ...after, land: run.over ? now.land : after.land, flying: after.flying.map(([at, steps]) => [at - from, steps]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) }, `${turn}, before the end of it`)
    if (!run.over) assert.doesNotThrow(() => act(run, 'end'), `the end of ${turn}`)
  }
  const v = view(run)
  assert.equal(ending(run), over)
  assert.deepEqual(count(v), result)
  assert.deepEqual(replay(seed, start, run.commands, setup), run, 'the same commands give the same run')
  return run
}

/** Somebody tries this and that, and it is written down in the same way. */
function record(seed: number, start: Start): Tape {
  const setup = makeSetup(seed, start), run = newRun(seed, start, setup), d = dice(seed, 'tape'), turns: Turn[] = [], pick = <T,>(list: readonly T[]) => list[Math.floor(d() * list.length)]
  while (!run.over) {
    const v = view(run), x: Turn = { t: v.turn, outside: v.outside, ahead: ahead(v), commands: [], known: known(v), after: state(run, v) }, h = pick([...v.hexes, ...rim(run)]), better = v.tree.find((y) => !y.problem)
    const say = (c: string) => { try { act(run, c); x.commands.push(c); return true } catch (e) { if (!(e instanceof Refusal)) throw e; x.commands.push(`!${c}`); return false } }
    for (let i = seed % 3 ? 0 : 3; v.stop && i < 3; i++) say(`load ${v.stores.food + 5 * i < 25 ? 'food' : pick(STORES)}`)
    const odd = [`build ${h.q},${h.r} ${pick(BUILDABLE)}`, `crew ${h.q},${h.r} ${pick(['on', 'off', 'on'])}`, `leave ${pick([1, 2, 3])}`, `home ${pick(['hold', 'container'])}`, `ask ${pick([1, 2, 3])}`, `help 1 ${pick(['container', ...STORES])}`, `open ${pick(STORES)}`, `improve ${pick(N.tree).key}`, `drop materials 1`, `offer ${pick(['yes', 'no'])}`, 'end now']
    for (let i = v.stop ? 6 : 1; i--;) say(pick(odd))
    if (better && d() < 0.5) say(`improve ${better.key}`)
    if (view(run).stop?.offer?.asks && !say(`offer ${pick(['yes', 'no'])}`) && !say('offer no')) say('offer yes')
    if (v.stop?.next) say(`route ${pick(['left', 'right'])}`)
    x.after = state(run, view(run))
    turns.push(x)
    act(run, 'end')
  }
  const v = view(run)
  if (run.over === 'time') turns.push({ t: v.turn, outside: v.outside, ahead: null, commands: [], known: null, after: state(run, v) })
  return { seed, start, setup, turns, over: ending(run), result: count(v) }
}

test('a run that was written down gives the same states again, whether the time outside begins at 0 or at 1. A tape with one wrong number does not', () => {
  const ends = new Set<string>()
  for (let seed = 0; seed < 60; seed++) {
    const tape: Tape = JSON.parse(JSON.stringify(record(seed, seed % 4 ? 'full' : 'first'))), later = structuredClone(tape)
    ends.add(ending(play(tape)))
    for (const x of later.turns) { x.outside++; x.after.flying.forEach((f) => f[0]++) }
    play(later)
    const { after } = later.turns[seed % later.turns.length], wrong = [() => after.stores.food++, () => after.need++, () => after.learned.push('tall-farms'), () => after.flying.push([99, 1]), () => after.knowledge--][seed % 5]
    wrong()
    assert.throws(() => play(later), assert.AssertionError)
  }
  assert.deepEqual([...ends].sort(), ['edge', 'empty'])
})

const tapes: Tape[] = JSON.parse(readFileSync(new URL('./fixtures/simulated-runs.json', import.meta.url), 'utf8'))
const old = tapes.some((x) => !Array.isArray(x.setup.systems)) && 'The recorded runs still have the old format, before the suns. Write new ones: python3 -I _tools/need.py --record 40 game/test/fixtures/simulated-runs.json'

test('the simulation wrote down the first campaign, all fifteen starts, and both answers to every offer', { skip: old }, (t) => {
  const starts = new Set(tapes.map((x) => `${x.start} ${x.setup.ship} ${x.setup.need}`)), answers = new Set<string>(), learned = new Set(tapes.flatMap((x) => x.turns.at(-1)!.after.learned)), suns = new Set(tapes.flatMap((x) => x.setup.systems.flat().map((s) => s.sun)))
  assert.deepEqual([...starts].sort(), ['first known food', ...SHIPS.flatMap((s) => NEEDS.map((n) => `full ${s} ${n}`))].sort())
  assert.deepEqual([...suns].sort(), [...SUNS].sort())
  for (const { turns } of tapes) {
    let here: Offer | null = null // what the world of this stop offers. It was picked at the stop before
    for (const { ahead, commands } of turns) {
      for (const c of commands) if (c.startsWith('offer')) answers.add(`${here} ${c.split(' ')[1]}`)
      if (ahead) here = ahead[commands.findLast((c) => c.startsWith('route')) === 'route left' ? 0 : 1]
    }
  }
  assert.deepEqual([...answers].sort(), OFFERS.flatMap((x) => [`${x} no`, `${x} yes`]).sort())
  const never = N.tree.filter((x) => !learned.has(x.key)).map((x) => x.name)
  if (never.length) t.diagnostic(`Nobody in these runs has learned: ${never.join(', ')}`)
})

for (const tape of old ? [] : tapes) {
  const { seed, start, setup: { ship, need }, over, result } = tape
  test(`run ${seed}: ${start === 'first' ? 'first campaign' : `${ship} ship, ${need}`}, ${over === 'empty' ? 'a lost ship' : `${Object.values(result).map(([, stars]) => stars).join(' + ')} stars`}`, () => { play(tape) })
}
