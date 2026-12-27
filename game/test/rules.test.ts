/* The rules of stage 2, sentence by sentence: builds/02_near-zone/rules.md. What a test expects comes from there and from
 * the numbers of the design (N), never from what the code answers. So a test that fails here is a question to the code first. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { N, type Module, type Need, type Store, type Sun } from '../src/rules/numbers.ts'
import { BUILDABLE, CREWED, STORES, WORST, act, capacity, forecast, hexAt, newRun, price, Refusal, replay, result, stored, TWO_SIDED, undo, type Hex, type Message, type Run, type Side, type Start, type State } from '../src/rules/run.ts'
import { canDo, flyOn, inWords, needsYou, options, reasons, rim, tryOut, view, type View } from '../src/rules/view.ts'
import { dice, makeSetup, NAMES, NEEDS, OFFERS, SHIPS, shuffled, SUNS, TRAITS, type Offer, type Setup, type System, type World } from '../src/rules/world.ts'
import { dangerLine, helpsWhen, lastLetter, lastWord, LEARNED, nextTime, remember, review, sight, SIDES, spoken, SUN, tell, verdict } from '../src/text/words.ts'

// ------------------------------------------------------------------------------------------------ a way made by hand
const bad = (traits: string) => TRAITS.map((t) => traits.includes(t))
const ALL = TRAITS.join(' ')
/** A sun that changes nothing, so that a test sees only what it asks for. The six real ones have tests of their own. */
const PLAIN = 'plain' as Sun
N.suns[PLAIN] = { ...N.suns.young, name: 'Plain sun', lab: 0, dust: false }
const PACE = 5 // turns of each flight between two worlds, if a test says nothing else

interface Plan { ship: Setup['ship']; need: Need; offers: Offer[]; suns: [Sun, Sun][]; flights: number[]; holes: number[]; rocks: number[] }
/** Six worlds, and nothing on the way: no flaws, no offers. worlds: what is wrong with world 1, 2 and so on, on both sides. flights: how long the way to each of them is.
 *  suns: the two suns of each choice. holes: to which suns (0, 1, 2) both routes lead past a black hole. rocks: the worlds that are asteroids. */
function way(worlds: string[] = [], { ship = 'known', need = 'food', offers = [], suns = [], flights = [], holes = [], rocks = [] }: Partial<Plan> = {}): Setup {
  const world = (name: string, i: number): World => ({ name, rock: rocks.includes(i + 1), flaws: bad(rocks.includes(i + 1) ? ALL : worlds[i] ?? ''), look: [0, 1, 2, 3, 4] })
  const system = (k: number, side: 0 | 1): System => {
    const sun = suns[k]?.[side] ?? PLAIN, inner = (flights[2 * k + 1] ?? PACE) - N.suns[sun].flight, more = side ? '’' : ''
    return { sun, turns: flights[2 * k] ?? (holes.includes(k) ? N.flight.hole : PACE), hole: holes.includes(k), worlds: [world(`${side ? 'Right' : 'Left'} ${2 * k + 1}`, 2 * k), world(`Left ${2 * k + 2}${more}`, 2 * k + 1), world(`Right ${2 * k + 2}${more}`, 2 * k + 1)], inner: [inner, inner] }
  }
  return { ship, need, offers, systems: [0, 1, 2].map((k): [System, System] => [system(k, 0), system(k, 1)]) }
}
const start = (worlds?: string[], plan?: Partial<Plan>, begin: Start = 'full') => newRun(1, begin, way(worlds, plan))
const go = (run: Run, ...commands: string[]) => { for (const c of commands) act(run, c); return run }
const fill = (run: Run, n = 20) => { for (const s of STORES) run.stores[s] = n; return run }

/** What has to be decided before the ship may leave: no to the offer, and the world on the left. */
function decide(run: Run): Run {
  const offer = view(run).stop?.offer
  if (offer?.asks) act(run, `offer ${offer.no ? 'yes' : 'no'}`)
  if (view(run).stop?.next && run.route === null) act(run, 'route left')
  return run
}
/** End one turn, and nobody goes hungry or sits in the dark. */
function next(run: Run): Run {
  decide(run)
  run.stores.food = run.stores.energy = 20
  return go(run, 'end')
}
const onward = (run: Run, stops = 1) => { while (stops--) do next(run); while (!run.over && !run.atStop); return run }
const until = (run: Run, turn: number) => { while (run.turn < turn) next(run); return run }
/** The same two, and at home it never gets so bad that Earth takes something. */
const calmUntil = (run: Run, turn: number) => { while (run.turn < turn) { run.need = 0; next(run) } return run }
const calmly = (run: Run, stops = 1) => { while (stops--) do { run.need = 0; next(run) } while (!run.over && !run.atStop); return run }
/** Enough to fill a container from any store, and a sealed one. */
const rich = (run: Run) => Object.assign(fill(run), { containers: 1 })
const landed = (run: Run) => run.counts.at(-1)!
/** Pay for these improvements, and for what has to come before them. */
function learn(run: Run, ...keys: string[]): Run {
  for (const key of keys) {
    const x = N.tree.find((y) => y.key === key)!, before = N.tree.find((y) => y.room === x.room && y.level === 2)!
    for (const y of x.level === 2 ? [x] : [before, x]) if (!run.learned.includes(y.key)) { run.knowledge += y.price; act(run, `improve ${y.key}`) }
  }
  return run
}
const value = (key: string) => N.tree.find((x) => x.key === key)!.value
/** How many traits you know: of both next worlds at a stop, and of the world ahead in flight. */
const seen = (run: Run) => (view(run).stop?.next ?? [view(run).flight!.world!]).map((w) => w.traits.filter((x) => x !== null).length)
const first = (run: Run) => view(run).colonies[0]
const flights = (run: Run) => run.flying.map((f) => [f.due - run.outside, f.steps])
const letters = <T extends Message['type']>(run: Run, type: T) => run.news.filter((m): m is Extract<Message, { type: T }> => m.type === type)
const names = (list: { q: number; r: number; module: Module | null }[]) => list.map((h) => `${h.module} ${h.q},${h.r}`)
/** What a farm costs on this hex, which is empty. */
const cost = (run: Run, q = 2, r = 1) => (price(run, q, r, 'farm') as { cost: number }).cost
const FULL = N.module, CHEAP = N.module - N.workshop // without a workshop, and with one
const HULL = N.layout.length

/** A copy of this moment, without old letters and other things of the past: that is much faster. */
const copy = (run: Run): Run => ({ ...structuredClone({ ...run, setup: null, news: run.news.filter((m) => m.arrives === run.turn), log: run.log.slice(-1), commands: [] }), setup: run.setup })
/** Why the run refuses this command, or null. A copy tries it, so the run does not change. */
const refusal = (run: Run, command: string) => { try { act(copy(run), command); return null } catch (e) { if (e instanceof Refusal) return e.message; throw e } }
/** Do this if it is allowed. */
const attempt = (run: Run, command: string) => { try { act(run, command); return true } catch (e) { if (e instanceof Refusal) return false; throw e } }
const refused = (run: Run, command: string, why: RegExp) => {
  const before = structuredClone(run)
  assert.throws(() => act(run, command), (e) => e instanceof Refusal && why.test(e.message) && /^[A-Z\d].*\.$/s.test(e.message), command)
  assert.deepEqual(run, before, `"${command}" changed something`)
}

/** A run on world 2, where this offer waits. */
function at(offer: Offer, flaws = 'water soil', plan: Partial<Plan> = {}): Run {
  const run = calmly(start(['', flaws], { offers: [offer, ...OFFERS.filter((x) => x !== offer)], ...plan }), 2)
  assert.equal(view(run).stop!.offer!.what, offer)
  return run
}
const fallen = (state: State): State => (state === 'strong' ? 'struggling' : 'dead')

// ------------------------------------------------------------------------------------------------ the dice
test('the names: at least 60, short, and each of them once', () => {
  assert.ok(NAMES.length >= 60 && new Set(NAMES).size === NAMES.length, `${NAMES.length}`)
  assert.ok(NAMES.every((x) => /^[A-Z][a-z]{3,8}$/.test(x)))
})

test('the dice make a way: every sun once, 18 names, half of the traits are flaws, and every offer once', () => {
  const place: Record<string, number[]> = Object.fromEntries(SUNS.map((x) => [x, Array(6).fill(0)])), looks = TRAITS.map(() => 0), pairs = { all: 0, rocks: 0, left: 0 }, long: Record<string, number> = {}, runs = 1200
  let flaws = 0, all = 0
  for (let seed = 0; seed < runs; seed++) {
    const s = makeSetup(seed, 'full'), systems = s.systems.flat(), worlds = systems.flatMap((x) => x.worlds)
    assert.deepEqual([s.systems.length, systems.map((x) => x.sun).sort(), worlds.length, new Set(worlds.map((w) => w.name)).size], [3, [...SUNS].sort(), 18, 18])
    assert.deepEqual([...s.offers].sort(), [...OFFERS].sort())
    systems.forEach((x, i) => {
      place[x.sun][i]++
      if (x.hole) assert.equal(x.turns, N.flight.hole)
      for (const [kind, n] of [...(x.hole ? [] : [['sun', x.turns]]), ...x.inner.map((n) => ['world', n])] as [string, number][]) long[`${kind} ${n}`] = (long[`${kind} ${n}`] ?? 0) + 1
      for (const w of x.worlds) {
        assert.equal(new Set(w.look).size, TRAITS.length)
        if (w.rock) { assert.deepEqual(w.flaws, bad(ALL), 'all traits of an asteroid are bad, whatever the sun says'); continue }
        if (x.sun === 'yellow') assert.equal(w.flaws[3], false, 'at a yellow sun the temperature is always good')
        if (x.sun === 'red') assert.equal(w.flaws[3], true, 'at a red sun always bad')
        w.flaws.forEach((y, t) => { if (t === 3 && ['yellow', 'red'].includes(x.sun)) return; all++; flaws += Number(y) })
        w.look.slice(0, N.seen).forEach((i) => looks[i]++)
      }
    })
    for (const [a, b] of s.systems.flatMap(([x, y]) => [[x.worlds[0], y.worlds[0]], x.worlds.slice(1), y.worlds.slice(1)])) {
      assert.ok(!a.rock || !b.rock, 'never an asteroid on both sides')
      pairs.all++
      pairs.rocks += Number(a.rock || b.rock)
      pairs.left += Number(a.rock)
    }
  }
  assert.equal(pairs.all, 9 * runs)
  assert.ok(Math.abs(pairs.rocks / pairs.all - N.rockChance) < 0.02 && Math.abs(pairs.left / pairs.rocks - 0.5) < 0.03, JSON.stringify(pairs))
  assert.ok(Math.abs(flaws / all - N.flawChance) < 0.02, `${flaws} of ${all}`)
  assert.ok(Object.values(place).flat().every((n) => Math.abs(n / runs - 1 / 6) < 0.05), `every sun can stand everywhere: ${JSON.stringify(place)}`)
  assert.ok(looks.every((n) => Math.abs(n / looks.reduce((a, b) => a + b) - 1 / TRAITS.length) < 0.01), `the telescope sees each trait equally often: ${looks}`)
  assert.deepEqual(Object.keys(long).sort(), ['sun 5', 'sun 6', 'world 3', 'world 4'])
  for (const kind of ['sun', 'world']) { const [a, b] = Object.keys(long).filter((x) => x.startsWith(kind)).map((x) => long[x]); assert.ok(Math.abs(a / (a + b) - 0.5) < 0.03, JSON.stringify(long)) }
})

test('the black hole lies on one of the four routes to the second and the third sun, in a first campaign on one of the two to the third', () => {
  for (const [begin, places] of [['full', [2, 3, 4, 5]], ['first', [4, 5]]] as const) {
    const found: Record<number, number> = {}
    for (let seed = 0; seed < 600; seed++) {
      const at = makeSetup(seed, begin).systems.flat().flatMap((x, i) => (x.hole ? [i] : []))
      assert.equal(at.length, 1, 'once in every run')
      found[at[0]] = (found[at[0]] ?? 0) + 1
    }
    assert.deepEqual(Object.keys(found).map(Number), [...places])
    assert.ok(Object.values(found).every((n) => Math.abs(n / 600 - 1 / places.length) < 0.07), JSON.stringify(found))
  }
})

test('fifteen starts, all about equally often, and a first campaign is always about food with the known ship', () => {
  const name = (s: Setup) => `${s.ship} ${s.need}`, seen = new Map<string, number>(), begin = new Set<string>()
  for (let seed = 0; seed < 3000; seed++) { const k = name(makeSetup(seed, 'full')); seen.set(k, (seen.get(k) ?? 0) + 1); begin.add(name(makeSetup(seed, 'first'))) }
  assert.deepEqual([...seen.keys()].sort(), SHIPS.flatMap((s) => NEEDS.map((n) => `${s} ${n}`)).sort())
  assert.ok([...seen.values()].every((n) => n > 150 && n < 250), [...seen.values()].join())
  assert.deepEqual([...begin], ['known food'])
})

// ------------------------------------------------------------------------------------------------ the start of a run
test('the ship at launch: 12 beds, 7 posts, one empty hex, no knowledge, no sealed container, and nobody loses a bed', () => {
  const run = start(), v = view(run)
  assert.deepEqual([v.beds, v.crews, v.idle, v.capacity, v.stores], [2 * N.room, N.crews, N.crews - 7, HULL * N.hold, { food: N.food, energy: N.energy, materials: N.materials }])
  assert.deepEqual([v.year.food, v.year.energy], [2 * N.farm - N.crews, 3 * N.reactor - 8 - 3 * N.engine]) // eight rooms use energy, and 12 hexes need 3 engines
  assert.deepEqual([names(v.hexes.filter((h) => !h.module)), names(v.hexes.filter((h) => h.module === 'lab'))], [['null 2,1'], ['lab 3,0']])
  assert.deepEqual([v.turn, v.outside, v.home.children, v.stop!.loads, v.containers, v.sun, v.engines.turns], [1, 0, N.children, N.loads, 0, null, 0])
  assert.deepEqual([v.year.made.food, cost(run), v.knowledge], [2 * N.farm, CHEAP, { have: 0, each: N.lab }], 'on turn 1 every crew has worked there before')
  assert.ok(Object.values(v.levels).every((x) => x === 1) && v.tree.every((x) => x.state === (x.level === 2 ? 'open' : 'later') && x.problem))
  assert.deepEqual([v.visited, v.stop!.send.of, v.stop!.send.left], [[{ name: 'Earth', traits: TRAITS.map(() => false), given: [], rock: false, sun: null }], 0, 0])
  assert.deepEqual([v.stop!.world.wanted, v.places[0].rock, v.places.at(-1)!.rock], [false, false, false], 'Earth is good, but nobody looks for it')
})

test('the five ships: rooms, crews, food, and what they have learned', () => {
  const is: Record<string, [crews: number, hexes: number, food: number, empty: string[], without: Module | null, learned: string[]]> = {
    known: [N.crews, HULL, N.food, ['2,1'], null, []], long: [8, HULL + 2, N.food, ['2,1', '2,2', '3,2'], null, []], full: [11, HULL, 10, ['2,1', '3,1'], 'telescope', []],
    fast: [9, HULL, N.food, ['2,-1', '2,1'], 'workshop', ['ion-engines']], learned: [9, HULL, 10, ['2,1'], null, ['second-bench']],
  }
  for (const ship of SHIPS) {
    const run = start([], { ship }), v = view(run), [crews, hexes, food, empty, without, learned] = is[ship]
    assert.deepEqual([v.crews, v.hexes.length, v.stores, v.hexes.filter((h) => !h.module).map((h) => `${h.q},${h.r}`).sort()], [crews, hexes, { food, energy: N.energy, materials: N.materials }, empty], ship)
    assert.deepEqual([['telescope', 'workshop'].filter((m) => !v.hexes.some((h) => h.module === m)), run.learned, v.knowledge.have], [without ? [without] : [], learned, 0], ship)
    assert.ok(v.idle >= 0 && v.crews <= v.beds, ship)
    assert.equal(v.year.used.engines, Math.ceil(hexes / N.perEngine) * N.engine, 'rounded up')
  }
  assert.deepEqual([view(start([], { ship: 'fast' })).engines.turns, view(start([], { ship: 'fast' })).stop!.next![0].turns, view(start([], { ship: 'learned' })).knowledge.each], [1, PACE - 1, N.lab + 1])
})

test('each of the three needs: the store that goes home, and what Earth looks for, also with bad air', () => {
  const is: Record<Need, [Store, string]> = { food: ['food', 'water soil'], medicine: ['energy', 'water temperature'], room: ['materials', 'air gravity'] }
  for (const need of NEEDS) for (const trait of TRAITS) {
    const run = onward(start([trait], { need })), v = view(run)
    assert.deepEqual([v.home.store, v.stop!.world.wanted], [is[need][0], !is[need][1].includes(trait)], `${need}, bad ${trait}`)
    assert.equal(first(go(run, 'leave 3')).wanted, !is[need][1].includes(trait))
    act(rich(run), 'home hold')
    assert.equal(run.stores[is[need][0]], 20 - N.container)
  }
})

// ------------------------------------------------------------------------------------------------ the way
// Whoever shows somebody an address with a seed, or keeps a run, counts on this. The numbers of the game may change what comes of a roll, but never the roll.
test('the dice of a seed roll the same in every version of the game', () => {
  const roll = dice(7, 'sun'), way = dice(7, 'way')
  assert.deepEqual([roll(), roll(), roll()].map((x) => x.toFixed(6)), ['0.638798', '0.726418', '0.656273'])
  assert.deepEqual([shuffled(way, [1, 2, 3, 4, 5, 6]), way().toFixed(6)], [[4, 1, 6, 3, 2, 5], '0.596960'])
})

test('from Earth and from the last world of a sun two routes lead to two suns, from its first world to two worlds of the same sun, and after the sixth world there is only the edge', () => {
  for (const [seed, sides] of [[3, 'lrlrlr'], [4, 'rrrrrr'], [5, 'rllrrl']] as const) {
    const run = newRun(seed, 'full', { ...makeSetup(seed, 'full'), ship: 'known', offers: [] }), { systems } = run.setup
    let here: System = systems[0][0]
    for (let stop = 0; stop < N.worlds; stop++) {
      const v = view(run), side = sides[stop] === 'l' ? 0 : 1, news = stop % 2 === 0, pair = systems[Math.floor(stop / 2)]
      assert.deepEqual(v.stop!.next!.map((w) => [w.name, w.sun, w.newSun, w.rock]), (news ? pair.map((s) => [s.worlds[0], s] as const) : here.worlds.slice(1).map((w) => [w, here] as const)).map(([w, s]) => [w.name, s.sun, news, w.rock]))
      assert.deepEqual(v.suns.map((x) => x.pair), systems.map((p, i) => (i <= stop / 2 ? p.map((s) => s.sun) : null)), 'a sun is known when you can fly there')
      if (news) here = pair[side]
      act(run, `route ${side ? 'right' : 'left'}`)
      assert.equal(view(run).suns[Math.floor(stop / 2)].picked, news ? null : [0, 1].find((i) => pair[i] === here), 'you can still change it')
      onward(run)
      assert.deepEqual([run.world.name, view(run).sun], [(news ? here.worlds[0] : here.worlds[1 + side]).name, here.sun])
    }
    const v = view(run)
    assert.deepEqual([v.stop!.last, v.stop!.next, v.stop!.edge], [true, null, { turns: N.flight.edge, land: run.turn + N.flight.edge }])
    refused(run, 'route left', /last world/)
    onward(run)
    assert.equal(run.over, 'time')
  }
})

test('the length of a flight: rolled for each route, 1 turn less to the second world of a red sun and 1 more of a blue one, 4 past the black hole, 3 to the edge', () => {
  for (let seed = 0; seed < 60; seed++) {
    const run = newRun(seed, 'full', { ...makeSetup(seed, 'full'), offers: [] }), d = dice(seed, 'sides')
    while (!run.over) {
      const v = view(run), rolls = !v.stop!.next ? [] : run.stop % 2 ? run.setup.systems[(run.stop - 1) / 2][run.picks.at(-1)!].inner.map((n) => n + ({ red: -1, blue: 1 } as Record<string, number>)[run.sun!] || n) : run.setup.systems[run.stop / 2].map((s) => (s.hole ? 4 : s.turns))
      assert.deepEqual(v.stop!.next?.map((w) => w.turns) ?? [], rolls.map((n) => Math.max(N.flight.min, n - v.engines.turns)), `seed ${seed}, world ${run.stop}, ${run.sun}`)
      const side = d() < 0.5 ? 0 : 1, turns = v.stop!.next?.[side].turns ?? Math.max(N.flight.min, 3 - v.engines.turns), { turn } = run
      if (v.stop!.next) act(run, side ? 'route right' : 'route left')
      onward(run)
      assert.equal(run.turn, turn + turns)
    }
  }
})

test('better engines count from the next flight on, add up with the drifting engine, and never make a flight shorter than 2 turns', () => {
  const run = start([], { flights: [6, 4, 5, 3, 6, 3] }), lengths: number[] = []
  const fly = () => { const { turn } = decide(run); onward(run); lengths.push(run.turn - turn) }
  go(run, 'route left')
  learn(run, 'ion-engines')
  assert.deepEqual([view(run).stop!.next![0].turns, view(run).land], [5, 6], 'bought before you leave, it counts for this flight')
  next(run)
  learn(run, 'star-engines')
  assert.deepEqual([view(run).flight!.turn, view(run).flight!.of, view(run).engines.turns], [6, 5, 2], 'in flight the length is fixed')
  onward(run)
  assert.equal(run.turn, 6)
  fly()
  run.drift = 1 // the drifting engine
  assert.equal(view(run).engines.turns, 3)
  for (let i = 0; i < 5; i++) fly()
  assert.deepEqual(lengths, [2, 2, 2, 3, 2, 2], 'world 2 is 4 turns away, then 5, 3, 6 and 3, and the edge 3')
  assert.equal(run.over, 'time')
})

test('a sun counts from the turn on which you land at its first world until you land at the next sun, also in flight, and up to the edge', () => {
  const run = start([], { suns: [['blue', 'red'], ['two', 'red'], ['young', 'red']] }), made = () => { const x = view(run).makes; return [x.reactor - N.reactor, x.farm - N.farm, x.lab - N.lab] }
  const BLUE = [1, 0, 0], TWO = [0, 1, 0], YOUNG = [0, 0, 1], say: [number, number[]][] = [[0, [0, 0, 0]], [1, BLUE], [2, BLUE], [3, TWO], [4, TWO], [5, YOUNG], [6, YOUNG]]
  while (!run.over) {
    assert.deepEqual(made(), say[run.stop][1], `world ${run.stop}, turn ${run.turn}`)
    assert.equal(view(run).sun, [null, 'blue', 'blue', 'two', 'two', 'young', 'young'][run.stop])
    next(run)
  }
  assert.deepEqual(made(), [0, 0, 0], 'whoever has passed the edge has no sun any more')
})

test('what each of the six suns does, the good and the bad', () => {
  const on = (sun: Sun, flaws = '') => rich(onward(start([flaws, flaws], { suns: [[sun, sun]] }))), base = view(on(PLAIN))
  const same = { ...base.makes }, is: Record<string, [Partial<View['makes']>, number]> = { yellow: [{}, -1], red: [{}, 0], blue: [{ reactor: N.reactor + 1 }, 0], two: [{ farm: N.farm + 1, homes: N.room - 1 }, 0], dead: [{}, 2], young: [{ lab: N.lab + 1 }, 0] }
  for (const sun of SUNS) for (const flaws of ['', 'air soil']) {
    const v = view(on(sun, flaws)), [makes, loads] = is[sun], n = flaws ? 2 : 0, homes = makes.homes ?? N.room
    assert.deepEqual([v.makes, v.stop!.loads, v.beds], [{ ...same, ...makes }, N.loads + n + loads, 2 * homes], `${sun}, ${flaws}`)
    assert.deepEqual([v.year.made, v.knowledge.each], [{ food: 2 * (makes.farm ?? N.farm), energy: 3 * (makes.reactor ?? N.reactor) }, makes.lab ?? N.lab], sun)
  }
  const crowd = on('two') // homes never hold less than nobody
  for (const [q, r] of [[5, -1], [6, -1], [6, 0], [5, 1], [4, 1]]) crowd.hexes.push({ q, r, module: 'reactor', crew: false, steady: false, dim: false, since: 1 })
  hexAt(crowd, 4, 0)!.module = 'reactor'
  assert.equal(view(crowd).beds, 0, 'six loud neighbours and a sun that never sets')
  const dead = on('dead', 'air')
  assert.deepEqual([view(dead).stop!.deaths, view(dead).stop!.kills, view(dead).stop!.rays], [1, [], true], 'the rays kill 1 crew more')
  assert.deepEqual([first(go(dead, 'leave 1')).state, first(go(dead, 'leave 1')).state, first(go(dead, 'leave 1')).state], ['dead', 'struggling', 'strong'], 'once for all who stay')
  assert.equal(view(on('dead', 'water soil')).stop!.deaths, 3)
})

test('you land when the page has said it, and you may change the route until you leave', () => {
  const run = start([], { flights: [5] })
  run.setup.systems[0][1].turns = 6
  const lands = () => { const v = view(run); return [v.land, v.places.map((p) => p.turn)] }
  assert.deepEqual(lands(), [7, [1, null]], 'as long as two routes are open, it looks ahead to the longer one')
  assert.deepEqual([view(go(run, 'route left')).land, view(go(run, 'route right')).land], [6, 7])
  assert.deepEqual(view(run).places.map((p) => [p.kind, p.number, p.turn, p.name]), [['earth', 0, 1, 'Earth'], ['world', 1, 7, 'Right 1'], ['edge', 7, null, null]])
  go(run, 'route left', 'end')
  refused(run, 'route right', /Wait until you land/)
  assert.deepEqual([view(run).land, view(run).flight!.world!.name, view(run).flight!.left], [6, 'Left 1', 4])
  assert.deepEqual(view(run).coming.at(-1), { turn: 6, what: 'stop', name: 'Left 1' })
  const last = onward(start(), N.worlds)
  assert.deepEqual(view(last).coming.at(-1), { turn: view(last).land, what: 'edge' })
  onward(run)
  assert.deepEqual([run.turn, view(run).suns[0].picked], [6, 0])
  refused(run, 'end', /next world first/)
})

// ------------------------------------------------------------------------------------------------ what you see from afar
test('of the traits you see 3 with a telescope that works, none without one, and always what is sure: all of an asteroid, and the temperature at a yellow and a red sun', () => {
  const shows = (sun: Sun, telescope: boolean, rocks: number[] = [], stops = 0) => view(calmly(start(Array(6).fill('soil temperature'), { ship: telescope ? 'known' : 'full', suns: Array(3).fill([sun, sun]), rocks }), stops)).stop!.next![0].traits
  const real = bad('soil temperature'), pick = (...i: number[]) => real.map((x, k) => (i.includes(k) ? x : null))
  for (const stops of [0, 1]) {
    assert.deepEqual(shows(PLAIN, true, [], stops), pick(0, 1, 2))
    assert.deepEqual(shows(PLAIN, false, [], stops), pick())
    for (const sun of ['yellow', 'red'] as const) {
      assert.deepEqual(shows(sun, true, [], stops), pick(0, 1, 2, 3), 'what is sure does not count as seen')
      assert.deepEqual(shows(sun, false, [], stops), pick(3))
    }
    for (const telescope of [true, false]) {
      assert.deepEqual(shows('young', telescope, [], stops), pick(), 'dust hides its first world and the other two')
      for (const sun of [PLAIN, 'young', 'yellow'] as Sun[]) assert.deepEqual(shows(sun, telescope, [1, 2], stops), bad(ALL), 'an asteroid, also through dust')
    }
  }
})

test('which traits a telescope shows first is rolled for each world, and what is sure is passed over', () => {
  const run = start(['', ''], { suns: [['red', PLAIN]] }), [a, b] = run.setup.systems[0]
  a.worlds[0].look = [3, 4, 1, 0, 2]
  b.worlds[0].look = [3, 4, 1, 0, 2]
  assert.deepEqual(view(run).stop!.next!.map((w) => w.traits.flatMap((x, i) => (x === null ? [] : [i]))), [[0, 1, 3, 4], [1, 3, 4]])
})

test('you see the sun, the asteroid, the length of the flight, the black hole and the offers without a telescope too. Supplies and what Earth looks for only if you know enough', () => {
  const run = calmly(start(['', 'water', 'soil', '', '', ''], { ship: 'full', offers: [...OFFERS], suns: [[PLAIN, PLAIN], ['dead', 'dead']], rocks: [4], holes: [1] }))
  const [w] = view(run).stop!.next!
  assert.deepEqual([w.sun, w.newSun, w.rock, w.turns, w.hole, w.offer, w.loads, w.wanted], [PLAIN, false, false, PACE, false, OFFERS[0], null, null])
  calmly(run)
  const [x] = view(run).stop!.next!
  assert.deepEqual([x.sun, x.newSun, x.rock, x.turns, x.outside, x.hole, x.traits], ['dead', true, false, N.flight.hole, 2 * N.flight.hole, true, Array(5).fill(null)])
  const [y] = view(calmly(run)).stop!.next!
  assert.deepEqual([y.rock, y.loads, y.wanted], [true, N.loads + 5 + 2, false], 'everything about an asteroid is known')
  const wide = learn(start(['soil']), 'big-mirror')
  assert.deepEqual([view(wide).stop!.next![0].loads, view(wide).stop!.next![0].wanted], [N.loads + 1, false])
  assert.deepEqual([view(start(['soil'])).stop!.next![0].loads, view(start(['soil'])).stop!.next![0].wanted, view(start(['', 'gravity'])).stop!.next![0].wanted], [null, false, true], 'three of the five are enough for one, but not for the other')
})

test('what you have read stays known until you land, also without the telescope. In flight one that works shows the world ahead', () => {
  const run = go(fill(start()), 'build 3,1 homes', 'route left')
  assert.deepEqual(seen(run), [N.seen, N.seen])
  next(run)
  assert.deepEqual(seen(run), [N.seen])
  onward(run)
  assert.deepEqual(seen(run), [0, 0], 'on the next world there is none')
  const late = go(fill(start([], { ship: 'full' })), 'build 3,1 telescope', 'route left')
  assert.deepEqual([seen(late), seen(next(late)), seen(next(late))], [[0, 0], [0], [N.seen]], 'it is ready after 2 turns')
})

test('who lands with a dark telescope sees nothing of the next worlds, but the offers stay in sight. With light it looks at the world ahead', () => {
  for (const [missing, sees] of [[2, N.seen], [3, 0]] as const) { // the workshop, the lab, the telescope
    const run = until(start([], { offers: [...OFFERS] }), PACE)
    act(run, 'crew 1,1 off') // two reactors make 6, and the ship needs 11
    run.stores.energy = 5 - missing
    act(run, 'end')
    assert.deepEqual([letters(run, 'dark')[0].modules, run.atStop], [['workshop', 'lab', 'telescope'].slice(0, missing), true])
    assert.deepEqual([seen(run), view(run).stop!.next!.map((w) => w.offer)], [[sees, sees], OFFERS.slice(0, 2)])
    assert.deepEqual(seen(next(go(run, 'crew 1,1 on'))), [N.seen])
  }
})

// ------------------------------------------------------------------------------------------------ the ship
test('prices follow the design, a new hex costs as much as the hull has hexes, and every discount counts for both', () => {
  const run = fill(start()), off = N.workshop
  assert.deepEqual(price(run, 2, 1, 'farm'), { cost: N.module - off, turns: N.moduleTurns, grows: false, changes: null })
  assert.deepEqual(price(run, 2, 0, 'homes'), { cost: N.module - off, turns: N.moduleTurns, grows: false, changes: 'farm' })
  assert.deepEqual(price(run, 0, 1, 'hull'), { cost: HULL - off, turns: N.hexTurns, grows: true, changes: null })
  assert.deepEqual(price(run, 0, 1, 'lab'), { cost: HULL - off + N.module - off, turns: N.hexTurns + N.moduleTurns, grows: true, changes: null }, 'both in one job')
  act(run, 'crew 2,-1 off')
  assert.equal(cost(run), FULL, 'a workshop needs a crew')
  go(run, 'crew 2,-1 on')
  next(go(run, 'build 0,1 hull'))
  assert.deepEqual([hexAt(run, 0, 1)!.module, view(run).capacity], [null, (HULL + 1) * N.hold], 'empty, and it holds as much as every other')
  assert.deepEqual(price(run, 0, 2, 'hull'), { cost: HULL + 1 - off, turns: N.hexTurns, grows: true, changes: null })
})

test('one workshop and one telescope are enough: you cannot build a second one as long as there is one, also if it is not ready yet', () => {
  const run = fill(start())
  for (const [what, q, r] of [['workshop', 2, -1], ['telescope', 3, 1]] as const) {
    refused(run, `build 2,1 ${what}`, new RegExp(`One ${what} is enough`))
    refused(run, `build 0,1 ${what}`, /is enough/)
    assert.ok(!options(run, 2, 1).some((o) => o.what === what))
    const other = go(structuredClone(run), `build ${q},${r} homes`)
    while (other.jobs.length) next(other)
    go(fill(other), `build 2,1 ${what}`)
    refused(other, `build ${q},${r} ${what}`, /is enough, and your people are building it/)
    while (other.jobs.length) next(other)
    refused(fill(other), `build ${q},${r} ${what}`, /is enough, and you have one/)
  }
  while (run.jobs.length) next(run)
  for (const what of ['homes', 'farm', 'reactor', 'lab']) assert.equal(refusal(run, `build 2,1 ${what}`), null, `more than one ${what}`)
})

test('one building at a time: you pay when it starts, and it is there when it is done', () => {
  const run = fill(start())
  act(run, 'build 0,1 homes')
  assert.equal(run.stores.materials, 20 - (HULL + N.module - 2 * N.workshop))
  refused(run, 'build 2,1 farm', /one thing at a time/)
  refused(run, 'build 0,1 farm', /working on this room/)
  const done = 1 + N.hexTurns + N.moduleTurns
  until(run, done - 1)
  assert.deepEqual([hexAt(run, 0, 1), view(run).extra], [undefined, { q: 0, r: 1, done, what: 'homes' }])
  next(run)
  assert.equal(hexAt(run, 0, 1)!.module, 'homes')
  act(fill(run), 'build 2,1 farm')
})

test('a finished room takes a crew without work by itself. It makes nothing until the next turn, but it uses its energy already', () => {
  for (const [what, made] of [['farm', (v: View) => v.year.made.food], ['reactor', (v: View) => v.year.made.energy], ['lab', (v: View) => v.knowledge.each]] as const) {
    const run = until(go(fill(start()), `build 2,1 ${what}`), 1 + N.moduleTurns), one = { farm: N.farm, reactor: N.reactor, lab: N.lab }[what], had = { farm: 2, reactor: 3, lab: 1 }[what], light = 8 + N.uses[what]
    assert.deepEqual([hexAt(run, 2, 1)!.crew, made(view(run)), view(run).year.used.modules], [true, had * one, light], what)
    assert.deepEqual(letters(run, 'ready').map((m) => [m.what, m.staffed, m.arrives]), [[what, true, run.turn]])
    next(run)
    assert.deepEqual([made(view(run)), view(run).year.used.modules], [(had + 1) * one, light])
    const busy = go(fill(start()), `build 2,1 ${what}`)
    busy.crews = 7 // nobody is free
    until(busy, 1 + N.moduleTurns)
    assert.deepEqual([hexAt(busy, 2, 1)!.module, hexAt(busy, 2, 1)!.crew, view(busy).year.used.modules], [what, false, 8], 'without a crew it uses none')
  }
  const homes = until(go(fill(start()), 'build 2,1 homes'), 1 + N.moduleTurns)
  assert.deepEqual([view(homes).beds, view(homes).year.used.modules], [3 * N.room - 1, 9], 'homes need no crew, so they work at once')
})

test('a new hex must touch the hull, and the hull does not grow for ever', () => {
  const run = fill(start()), free: string[] = []
  for (let q = -4; q < 10; q++) for (let r = -5; r < 6; r++) {
    if (hexAt(run, q, r)) { refused(run, `build ${q},${r} hull`, /already/); continue }
    const near = run.hexes.some((h) => Math.abs(h.q - q) + Math.abs(h.r - r) + Math.abs(h.q + h.r - q - r) === 2)
    if (near) free.push(`${q},${r}`)
    else refused(run, `build ${q},${r} hull`, /must touch/)
    assert.equal(typeof price(run, q, r, 'farm'), near ? 'object' : 'string')
  }
  assert.deepEqual(rim(run).map((p) => `${p.q},${p.r}`).sort(), free.sort())
  while (run.hexes.length < N.maxHull) run.hexes.push({ q: 0, r: -run.hexes.length, module: null, crew: false, steady: false, dim: false, since: 0 })
  refused(run, 'build 0,1 hull', new RegExp(`${N.maxHull}`))
})

test('every room can be changed, except the antenna. It is gone at once, and its crew has nothing to do. You pay first, so a workshop still makes its own change cheaper', () => {
  for (const h of start().hexes) {
    const run = fill(start()), idle = view(run).idle, what = h.module === 'homes' ? 'farm' : 'homes'
    if (h.module === 'antenna') { for (const x of BUILDABLE) refused(run, `build ${h.q},${h.r} ${x}`, /antenna stays/); continue }
    if (h.module) refused(run, `build ${h.q},${h.r} ${h.module}`, /already/)
    act(run, `build ${h.q},${h.r} ${what}`)
    assert.deepEqual([hexAt(run, h.q, h.r)!.module, view(run).idle, run.stores.materials], [null, idle + (CREWED.includes(h.module!) ? 1 : 0), 20 - CHEAP], `${h.module} to ${what}`)
  }
  refused(start(), 'build 2,1 antenna', /antenna/)
  refused(start(), 'build 2,1 engines', /You can build homes, a farm, a reactor, a workshop, a telescope, a lab/)
})

test('each loud neighbour costs homes one bed, with or without a crew, and the page tells beds, price and time before you build, on every hex', () => {
  const beds = (hexes: Hex[]) => hexes.filter((h) => h.module === 'homes')
    .reduce((sum, h) => sum + N.room - N.loud * hexes.filter((x) => ['reactor', 'workshop'].includes(x.module!) && Math.abs(h.q - x.q) + Math.abs(h.r - x.r) + Math.abs(h.q + h.r - x.q - x.r) === 2).length, 0)
  let less = 0
  for (const h of [...start().hexes, ...rim(start())]) for (const what of BUILDABLE) {
    const run = fill(start()), o = options(run, h.q, h.r).find((x) => x.what === what)
    if (!o) continue
    const now = view(run).beds
    run.stores.materials = o.cost - 1
    refused(run, `build ${h.q},${h.r} ${what}`, /costs/)
    run.stores.materials++ // just enough
    act(run, `build ${h.q},${h.r} ${what}`)
    assert.deepEqual([run.stores.materials, o.turns, o.full], [0, run.jobs[0].done - run.turn, ('module' in h ? 0 : HULL) + N.module])
    while (run.jobs.length) next(run)
    assert.equal(view(run).beds, beds(run.hexes), `${what} on ${h.q},${h.r}`)
    assert.equal(o.beds, beds(run.hexes) - now, `${what} on ${h.q},${h.r}`)
    if (what !== 'reactor' || o.beds >= 0) continue
    less++
    act(run, `crew ${h.q},${h.r} off`)
    assert.equal(view(run).beds, now + o.beds, 'nobody works there, and it is just as loud')
  }
  assert.ok(less > 5, 'on some hexes a loud room does cost beds')
})

test('until the next turn a crew in a new job makes nothing and makes nothing cheaper, but its room uses its energy already. It loses nothing if it goes straight back', () => {
  const run = start(), now = () => { const { made, used } = view(run).year; return [made.food, made.energy, view(run).knowledge.each, cost(run), used.modules] }
  const crews = (say: string) => go(run, ...['2,0', '0,0', '3,0', '2,-1'].map((at) => `crew ${at} ${say}`)) // of a farm, a reactor, the lab and the workshop
  const all = [2 * N.farm, 3 * N.reactor, N.lab, CHEAP, 8], less = [N.farm, 2 * N.reactor, 0, FULL]
  assert.deepEqual(now(), all)
  crews('off')
  assert.deepEqual(now(), [...less, 5], 'nobody works there')
  crews('on')
  assert.deepEqual(now(), all, 'they went straight back')
  next(crews('off'))
  crews('on')
  assert.deepEqual(now(), [...less, 8], 'they are new there')
  run.stores.energy = 0 // two reactors make 6, and the ship needs 11
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1', 'lab 3,0', 'telescope 3,1', 'homes 4,0', 'homes 5,0'], 'and what uses energy can go dark')
  next(run)
  assert.deepEqual(now(), all)
})

test('crews have no names: whoever goes to a post that had a crew when the turn began loses nothing. A post that was empty then makes nothing on this turn', () => {
  const now = (run: Run) => { const { made } = view(run).year; return [made.food, made.energy, cost(run)] }
  const left = go(onward(start()), 'leave 4') // three had no work, and the fourth worked in the workshop
  assert.deepEqual([view(left).idle, ...now(left)], [0, 2 * N.farm, 3 * N.reactor, FULL])
  go(left, 'crew 1,1 off', 'crew 2,-1 on')
  assert.deepEqual(now(left), [2 * N.farm, 2 * N.reactor, CHEAP], 'somebody from a reactor stands in for them at once')
  const fresh = onward(start([], { offers: ['sleepers'] }), 2)
  fresh.crews = 7 // everybody works
  go(fresh, 'crew 2,-1 off', 'crew 2,0 off', 'leave 2', 'offer yes', 'crew 2,-1 on', 'crew 2,0 on')
  assert.deepEqual(now(fresh), [2 * N.farm, 3 * N.reactor, CHEAP], 'also people who have only just come aboard')
  const empty = next(go(onward(start()), 'crew 2,-1 off', 'crew 2,0 off')) // two posts are empty when this turn begins
  assert.deepEqual(now(go(empty, 'crew 2,-1 on', 'crew 2,0 on')), [N.farm, 3 * N.reactor, FULL])
  assert.deepEqual(now(next(empty)), [2 * N.farm, 3 * N.reactor, CHEAP])
})

test('who leaves: first those without work, then the workshop, then the labs, then farms and reactors, the newest first', () => {
  const empty = (run: Run) => names(run.hexes.filter((h) => CREWED.includes(h.module!) && !h.crew)).sort(), free = (run: Run) => view(run).idle
  const old = ['workshop 2,-1', 'lab 3,0', 'farm 2,0', 'farm 3,-1', 'reactor 0,0', 'reactor 1,0', 'reactor 1,1'] // all of the same age: farms first, then as in the table of the ship
  const world = (what?: string) => { const run = onward(what ? go(fill(start()), `build 2,1 ${what}`) : start()); run.crews = N.crews; return run }
  for (let n = 1; n < N.crews; n++) { const run = world(), had = free(run); assert.deepEqual(empty(go(run, `leave ${n}`)), old.slice(0, Math.max(0, n - had)).sort(), `${n} leave, and ${had} had no work`) }
  for (const what of ['farm', 'reactor', 'lab']) for (let n = 1; n < N.crews; n++) {
    const run = world(what), had = free(run), order = what === 'lab' ? ['workshop 2,-1', 'lab 2,1', ...old.slice(1)] : ['workshop 2,-1', 'lab 3,0', `${what} 2,1`, ...old.slice(2)]
    assert.deepEqual(empty(go(run, `leave ${n}`)), order.slice(0, Math.max(0, n - had)).sort(), `${n} leave, and the ${what} is new`)
  }
})

// ------------------------------------------------------------------------------------------------ too little energy or food
test('one room goes dark for each missing unit: workshop, lab, telescope, homes, farms, and never the antenna', () => {
  const run = go(start(), 'crew 0,0 off', 'crew 1,0 off', 'crew 1,1 off'), all = 8 + 3 // what the rooms and the engines need
  const order = ['workshop 2,-1', 'lab 3,0', 'telescope 3,1', 'homes 4,0', 'homes 5,0', 'farm 2,0', 'farm 3,-1']
  for (let missing = 0; missing <= all; missing++) {
    run.stores.energy = all - missing
    const { year: y, knowledge } = view(run), dark = names(y.dark), lit = (what: string) => 2 - dark.filter((x) => x.startsWith(what)).length
    assert.deepEqual(dark, order.slice(0, missing))
    assert.deepEqual([y.beds, y.made.food, knowledge.each], [lit('homes') * N.room, lit('farm') * N.farm, missing > 1 ? 0 : N.lab])
  }
  act(decide(run), 'end') // both farms are dark
  assert.deepEqual([run.stores.food, run.stores.energy, run.knowledge], [N.food - N.crews, 0, 0])
  fill(run)
  assert.deepEqual([view(run).year.dark, view(run).year.made.food], [[], 2 * N.farm], 'on the next turn they work again')
})

test('of each kind the newest goes dark first, and of two that are equally new the one that stands first in the table of the ship', () => {
  const run = fill(start())
  for (const job of ['2,1 homes', '0,1 farm', '0,2 lab']) { act(fill(run, 24), `build ${job}`); while (run.jobs.length) next(run) }
  next(run)
  for (const h of run.hexes) if (h.module === 'reactor' && h.crew) act(run, `crew ${h.q},${h.r} off`)
  run.stores.energy = 0
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1', 'lab 0,2', 'lab 3,0', 'telescope 3,1', 'homes 2,1', 'homes 4,0', 'homes 5,0', 'farm 0,1', 'farm 2,0', 'farm 3,-1'])
})

test('dark is for this turn only, and a room without a crew uses no energy', () => {
  const run = decide(start())
  run.stores.energy = 0 // the ship makes two less than it needs
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1', 'lab 3,0'])
  const other = go(structuredClone(run), 'crew 3,-1 off', 'crew 2,0 off')
  assert.deepEqual([view(other).year.dark, view(other).year.energy], [[], 0], 'you choose what stands still')
  act(run, 'end')
  assert.deepEqual([run.stores.energy, letters(run, 'dark').map((m) => m.modules), run.knowledge], [0, [['workshop', 'lab']], 0])
  run.stores.energy = 2
  assert.deepEqual(view(run).year.dark, [])
})

test('on the next turn a dark workshop makes nothing cheaper, and on the turn after that it does again. A dark lab brings nothing on the turn on which it is dark', () => {
  const run = decide(start())
  run.stores.energy = 0
  assert.deepEqual([cost(run), view(run).knowledge.each], [CHEAP, 0], 'it had light until now')
  act(run, 'end')
  run.stores.energy = 2
  assert.deepEqual([cost(run), view(run).knowledge], [FULL, { have: 0, each: N.lab }])
  assert.equal(cost(next(run)), CHEAP)
})

test('two hungry turns of a run cost nobody, and each later one costs a crew, also when they are not in a row', () => {
  const run = start(), gone: number[] = []
  for (const hungry of [true, false, true, false, false, true, true]) {
    decide(run)
    const crews = run.crews, enough = crews - 2 * N.farm
    Object.assign(run.stores, { food: hungry ? enough - 1 : enough, energy: 20 })
    run.growth = 0 // no births here
    act(run, 'end')
    gone.push(crews - run.crews)
    assert.equal(run.stores.food, 0)
  }
  assert.deepEqual(gone, [0, 0, 0, 0, 0, 1, 1])
  assert.deepEqual(letters(run, 'hungry').map((m) => [m.died, m.free]), [[false, 1], [false, 0], [true, 0], [true, 0]])
})

test('knowledge comes last in the year: a lab that loses its crew by hunger brings none, and whoever takes the empty post is new there', () => {
  const run = decide(start())
  Object.assign(run, { crews: 6, hungry: N.freeHungry })
  hexAt(run, 2, -1)!.crew = hexAt(run, 2, -1)!.steady = hexAt(run, 2, 0)!.crew = hexAt(run, 2, 0)!.steady = false
  run.crews = 5 // everybody has work: the lab, a farm and three reactors
  run.stores.food = 0
  assert.deepEqual([view(run).knowledge.each, view(run).year.hungry], [0, true])
  act(run, 'end')
  assert.deepEqual([run.crews, run.knowledge, hexAt(run, 3, 0)!.crew], [4, 0, false])
  go(run, 'crew 1,1 off', 'crew 3,0 on')
  assert.equal(view(run).knowledge.each, 0)
})

test('a turn that ends with exactly 0 food is not hungry: it costs nobody, and births go on', () => {
  const run = start(), eaten = N.crews - 2 * N.farm // more than the farms make
  while (run.turn <= N.birth) {
    decide(run)
    Object.assign(run.stores, { food: eaten - 1, energy: 20 })
    assert.deepEqual([view(run).year.hungry, view(run).year.birthIn], [true, null], 'one less')
    run.stores.food = eaten
    assert.deepEqual([view(run).year.hungry, view(run).year.birthIn], [false, 1 + N.birth - run.turn])
    act(run, 'end')
    assert.equal(run.stores.food, 0)
  }
  assert.deepEqual([run.hungry, letters(run, 'hungry'), letters(run, 'born').length, run.crews], [0, [], 1, N.crews + 1])
})

test('a new crew comes every 6 turns, at the end of the turn on which the clock is full', () => {
  const run = start(), came: number[] = []
  while (came.length < 2) { const was = run.crews; if (next(run).crews > was) came.push(run.turn) }
  assert.deepEqual(came, [1 + N.birth, 1 + 2 * N.birth])
  assert.deepEqual(letters(run, 'born').map((m) => [m.arrives, m.crews]), came.map((turn, i) => [turn, N.crews + 1 + i]))
})

test('full homes, hunger and dark homes stop the clock of a birth, and then it goes on. It does not start again', () => {
  const trouble: Record<string, (run: Run) => void> = {
    full: (run) => { run.crews = view(run).beds },
    hungry: (run) => { run.stores.food = 0 },
    dark: (run) => { run.stores.energy = 0; hexAt(run, 0, 0)!.crew = false }, // five units are missing: both homes go dark
  }
  for (const [why, happens] of Object.entries(trouble)) for (const turn of [2, N.birth]) {
    const run = until(start(), turn)
    assert.equal(view(run).year.born, turn === N.birth)
    for (let i = 0; i < N.freeHungry; i++) {
      fill(decide(run))
      happens(run)
      assert.equal(view(run).year.born, false, why)
      act(run, 'end')
      run.crews = N.crews
      Object.assign(hexAt(run, 0, 0)!, { crew: true, steady: true })
    }
    while (!letters(run, 'born').length) next(run)
    assert.deepEqual([run.turn, run.crews], [1 + N.birth + N.freeHungry, N.crews + 1], `${why} from turn ${turn} on, for ${N.freeHungry} turns`)
  }
})

test('the hold: 5 for each hex, what does not fit is lost, and energy goes in first', () => {
  const run = start(), nearly = () => Object.assign(run.stores, { food: 30, energy: 15, materials: 12 }) // three places are free
  nearly()
  act(run, 'load food')
  assert.deepEqual([run.stores.food, run.loads], [33, N.loads - 1])
  refused(run, 'load food', /full/)
  go(run, 'drop materials 7', 'load energy')
  assert.deepEqual(run.stores, { food: 33, energy: 15 + N.load, materials: 5 })
  run.containers = 2
  nearly()
  act(run, 'open materials')
  assert.deepEqual([run.stores.materials, run.containers], [15, 1])
  refused(run, 'open food', /full/)
  const last = go(fill(start()), 'crew 2,-1 off', 'crew 3,0 off', 'build 3,1 homes', 'route left')
  last.crews = 5 // they make 1 food and 1 energy more than they use, and there is one free place
  last.stores.materials = HULL * N.hold - 41
  assert.deepEqual([view(last).year.food, view(last).year.energy], [1, 1])
  act(last, 'end')
  assert.deepEqual([last.stores.food, last.stores.energy], [20, 21])
})

test('you can take a load if at least a part of it fits, and the rest of it is lost. The next one needs a place of its own', () => {
  for (let free = 0; free <= N.loads * N.load; free++) for (let n = 1; n <= N.loads; n++) {
    const run = start(), fit = Math.ceil(free / N.load), command = `load food ${n}`
    Object.assign(run.stores, { food: 0, energy: 0, materials: HULL * N.hold - free })
    if (n > fit) { refused(run, command, fit > 1 ? new RegExp(`Only ${fit} supplies fit`) : fit ? /Only 1 supply fits/ : /full/); continue }
    act(run, command)
    assert.deepEqual([run.stores.food, run.loads], [Math.min(free, n * N.load), N.loads - n], `${n} loads, and ${free} places are free`)
  }
})

// ------------------------------------------------------------------------------------------------ better rooms
test('the tree: 24 improvements, one of level 2 and two of level 3 for each of eight kinds, with their prices, and words for each of them', () => {
  const kinds = [...new Set(N.tree.map((x) => x.room))]
  assert.deepEqual([N.tree.length, kinds.sort()], [24, ['antenna', 'engines', 'farm', 'homes', 'lab', 'reactor', 'telescope', 'workshop']])
  for (const kind of kinds) assert.deepEqual(N.tree.filter((x) => x.room === kind).map((x) => [x.level, x.price]), [[2, ({ lab: 10, engines: 12 } as Record<string, number>)[kind] ?? 8], ['a', 14], ['b', 14]], kind)
  assert.deepEqual(Object.keys(LEARNED).sort(), N.tree.map((x) => x.key).sort())
})

test('labs make knowledge, it costs no room in the hold, and you buy on any turn: level 3 only after level 2, and one of the two closes the other', () => {
  const run = fill(start()), hold = stored(run), node = (key: string) => view(run).tree.find((x) => x.key === key)!
  refused(run, 'improve tall-farms', /costs 8 knowledge, and you have 0/)
  refused(run, 'improve night-harvest', /needs Tall farms first/)
  refused(run, 'improve', /which improvement/)
  refused(run, 'improve better-soup', /which improvement/)
  for (let i = 1; i <= 4; i++) { next(run); assert.equal(run.knowledge, i * N.lab) }
  assert.equal(stored(run) - run.stores.materials, 2 * 20 + 2 * N.farm - run.crews + 3 * N.reactor - 11, 'nothing of it lies in the hold')
  assert.ok(hold && !run.atStop)
  act(run, 'improve tall-farms')
  assert.deepEqual([run.knowledge, node('tall-farms').state, view(run).levels.farm, run.log.at(-1)!.bought], [0, 'learned', 2, ['tall farms']])
  refused(run, 'improve tall-farms', /learned this already/)
  run.knowledge = 13
  refused(run, 'improve harvest-robots', /costs 14 knowledge, and you have 13/)
  assert.deepEqual([node('harvest-robots').state, node('night-harvest').state, node('twin-core').state], ['open', 'open', 'later'])
  run.knowledge = 40
  act(run, 'improve night-harvest')
  assert.deepEqual([run.knowledge, view(run).levels.farm, node('harvest-robots').state], [26, 'b', 'closed'])
  refused(run, 'improve harvest-robots', /picked Night harvest/)
  assert.deepEqual([node('double-decks').problem, view(go(run, 'improve double-decks', 'improve nursery')).levels.homes, run.knowledge], [null, 'a', 4])
  assert.deepEqual(run.learned, ['tall-farms', 'night-harvest', 'double-decks', 'nursery'])
  const over = onward(calmly(start(), N.worlds))
  over.knowledge = 99
  refused(over, 'improve tall-farms', /over/)
})

test('more beds, food, energy, knowledge and what a workshop saves: at once, for each room, also for one that you build later, and on top of the sun', () => {
  const all: [string[], Module, number, (v: View, run: Run) => number, number][] = [ // what you learn, the room, how much more each of them gives, where you see it, and how many there are
    [['double-decks'], 'homes', 2, (v) => v.beds, 2], [['tall-farms'], 'farm', 1, (v) => v.year.made.food, 2], [['tall-farms', 'night-harvest'], 'farm', 2, (v) => v.year.made.food, 2], [['hot-core'], 'reactor', 1, (v) => v.year.made.energy, 3],
    [['hot-core', 'twin-core'], 'reactor', 2, (v) => v.year.made.energy, 3], [['second-bench'], 'lab', 1, (v) => v.knowledge.each, 1], [['big-tools'], 'workshop', 2, (v, run) => FULL - cost(run), 1],
  ]
  for (const sun of [PLAIN, 'blue', 'two', 'young'] as Sun[]) for (const [keys, room, more, look, rooms] of all) {
    const run = fill(onward(start([], { suns: [[sun, sun]] }))), before = look(view(run), run)
    learn(run, ...keys)
    assert.equal(look(view(run), run), before + more * rooms, `${keys} at a ${sun} sun`)
    if (room === 'workshop') continue
    const beds = room === 'homes' ? N.loud : 0 // of a reactor next to it
    for (go(run, `build 2,1 ${room}`); run.jobs.length;) next(run)
    if (room !== 'homes') next(run) // its crew starts on the next turn
    assert.equal(look(view(run), run), (before / rooms + more) * (rooms + 1) - beds, `${keys}, and one room more`)
  }
})

test('the nursery: a new crew every 5 turns, and a clock that is past it is full at the end of this turn', () => {
  assert.equal(value('nursery'), 5)
  for (const waited of [0, 2, 3, 5]) {
    const run = until(start([], { flights: [9] }), 1 + waited)
    assert.equal(view(run).year.birthIn, N.birth - waited)
    Object.assign(run.stores, { food: 40, energy: 15, materials: 0 })
    learn(run, 'nursery')
    const { turn } = run, first = turn + Math.max(1, 5 - waited)
    assert.deepEqual([view(run).year.birthIn, view(run).bornAt], [first - turn, first <= view(run).land ? first : null])
    until(run, first)
    assert.deepEqual([letters(run, 'born').map((m) => m.arrives), run.growth], [[first], 0])
    until(run, first + 5)
    assert.deepEqual(letters(run, 'born').map((m) => m.arrives), [first, first + 5])
  }
})

test('the sleeping hall: a crew without a post eats nothing, a crew in a new job has a post, and in dark homes nobody sleeps', () => {
  const run = learn(start(), 'sleeping-hall'), eat = () => view(run).year.used.people
  assert.equal(eat(), 7, 'three have no work')
  go(run, 'crew 3,0 off')
  assert.equal(eat(), 6)
  next(run)
  go(run, 'crew 3,0 on')
  assert.equal(eat(), 7, 'on the first turn too')
  run.stores.food = 1
  assert.deepEqual([view(run).year.food, view(run).year.hungry], [2 * N.farm - 7, false])
  go(run, 'crew 0,0 off', 'crew 1,0 off')
  Object.assign(run.stores, { food: 20, energy: 11 - N.reactor - 4 }) // four units are missing: one of the two homes still has light
  assert.deepEqual([names(view(run).year.dark).at(-1), eat()], ['homes 4,0', 5])
  run.stores.energy--
  assert.deepEqual([names(view(run).year.dark).at(-1), eat()], ['homes 5,0', N.crews])
})

test('harvest robots and the self-running core: the crews are free at once, the rooms work without them and use their energy, and a new one takes no crew', () => {
  for (const [key, room, posts, made, has] of [['harvest-robots', 'farm', ['2,0', '3,-1'], (v: View) => v.year.made.food, 2 * (N.farm + 1)], ['self-running-core', 'reactor', ['0,0', '1,0', '1,1'], (v: View) => v.year.made.energy, 3 * (N.reactor + 1)]] as const) {
    const run = fill(start())
    go(run, `crew ${posts[0]} off`) // a room without its crew works too from now on
    learn(run, key)
    assert.deepEqual([view(run).idle, made(view(run)), view(run).year.used.modules, view(run).hexes.filter((h) => h.module === room).map((h) => [h.crew, h.works, h.waits])], [3 + posts.length, has, 8, posts.map(() => [false, true, false])], key)
    for (const say of ['on', 'off']) refused(run, `crew ${posts[1]} ${say}`, /need no crew any more/)
    for (go(run, `build 2,1 ${room}`); run.jobs.length;) next(run)
    assert.deepEqual([hexAt(run, 2, 1)!.crew, letters(run, 'ready')[0].staffed, made(view(run)), view(run).year.used.modules], [false, false, has / posts.length * (posts.length + 1), 8 + N.uses[room]], 'it works at once')
    const few = onward(learn(start(), key))
    go(few, `leave ${few.crews - 1}`)
    assert.equal(made(view(few)), has, 'they also work if nearly everybody has left')
  }
})

test('fast hands: every job 1 turn sooner and at least 1 turn long, if a workshop works when it starts', () => {
  const time = (run: Run) => [['2,1', 'farm'], ['0,1', 'hull'], ['0,1', 'farm']].map(([place, what]) => { const [q, r] = place.split(',').map(Number); return (price(run, q, r, what as Module) as { turns: number }).turns })
  const run = fill(start())
  assert.deepEqual(time(run), [2, 1, 3])
  learn(run, 'fast-hands')
  assert.deepEqual([time(run), cost(run)], [[1, 1, 2], FULL - N.workshop - 2], 'a room on a new hex is one job')
  go(run, 'crew 2,-1 off')
  assert.deepEqual([time(run), cost(run)], [[2, 1, 3], FULL])
  go(run, 'crew 2,-1 on', 'build 2,-1 homes')
  assert.equal(run.jobs[0].done, run.turn + 1, 'the workshop itself')
  assert.ok(!options(run, 2, 1).some((o) => o.turns !== 2))
})

test('the container press: 2 containers may leave from each world, as long as a workshop works, and each one goes where you want', () => {
  const run = rich(learn(onward(start()), 'container-press')), send = () => { const { given, left, of } = view(run).stop!.send; return [given, left, of] }
  assert.deepEqual(send(), [[], 2, 2])
  go(run, 'leave 1', 'home hold', 'help 1 container')
  assert.deepEqual([send(), view(run).visited.at(-1)!.given, first(run).state], [[['Earth', 'Left 1'], 0, 2], ['Earth', 'Left 1'], 'strong'])
  refused(rich(run), 'home hold', /2 containers have left/)
  rich(onward(run))
  go(run, 'home hold', 'home container')
  assert.deepEqual([send(), flights(run).map((x) => x[1])], [[['Earth', 'Earth'], 0, 2], [1, 1]])
  rich(onward(run))
  go(run, 'crew 2,-1 off', 'home hold')
  assert.deepEqual(send(), [['Earth'], 0, 1])
  refused(run, 'home container', /One container has left/)
  go(run, 'crew 2,-1 on', 'home container')
  run.crews = 1 // on the next world nobody works
  for (const h of run.hexes) h.crew = false
  rich(onward(run))
  assert.deepEqual(send(), [[], 1, 1])
  const other = go(rich(learn(onward(start()), 'container-press')), 'leave 1', 'help 1 container', 'home hold')
  assert.deepEqual(view(other).stop!.send.given, ['Left 1', 'Earth'], 'in the order in which they left')
})

test('the big mirror shows all 5 traits as soon as you buy it, if a telescope works, and nothing through dust', () => {
  const run = start()
  assert.deepEqual([seen(run), seen(learn(run, 'big-mirror')), seen(next(run))], [[3, 3], [5, 5], [5]])
  assert.deepEqual([seen(learn(start([], { ship: 'full' }), 'big-mirror')), seen(learn(start([], { suns: [['young', PLAIN]] }), 'big-mirror'))], [[0, 0], [0, 5]])
  const dark = decide(start())
  dark.stores.energy = 5 - 3 // with two reactors three rooms go dark: also the telescope
  go(dark, 'crew 0,0 off', 'end')
  assert.deepEqual(seen(learn(dark, 'big-mirror')), [3], 'what it has shown before stays known')
  assert.deepEqual(seen(next(dark)), [5], 'with light it shows the rest')
})

test('survey probes: 2 supplies more on each world where the telescope works when you land, or at once if you buy them there. Not on Earth', () => {
  const run = start(['', 'soil'])
  learn(run, 'survey-probes')
  assert.deepEqual([view(run).stop!.loads, view(run).stop!.next![0].loads], [N.loads, N.loads + 2], 'the page counts them in')
  onward(run)
  assert.deepEqual([view(run).stop!.loads, view(run).stop!.allLoads], [N.loads + 2, N.loads + 2])
  const later = go(onward(start()), 'load food 2')
  learn(later, 'survey-probes')
  assert.deepEqual([view(later).stop!.loads, view(later).stop!.allLoads], [N.loads, N.loads + 2], 'bought here, after two loads')
  const blind = onward(learn(start([], { ship: 'full' }), 'survey-probes'))
  assert.equal(view(blind).stop!.loads, N.loads)
  const dark = until(learn(start(), 'survey-probes'), PACE), ahead = () => view(dark).flight!.world!.loads
  go(dark, 'crew 0,0 off')
  assert.equal(ahead(), N.loads + 2)
  dark.stores.energy = 5 - 3
  assert.equal(ahead(), N.loads, 'the page knows that the telescope will be dark when you land')
  act(dark, 'end')
  assert.deepEqual([dark.atStop, view(dark).stop!.loads], [true, N.loads], 'you land with a dark telescope')
  learn(dark, 'big-tools')
  assert.equal(view(dark).stop!.loads, N.loads)
})

test('landing maps: the first of water, soil, temperature and gravity kills nobody, or else the rays of a dead sun. People who stay here already are counted again', () => {
  const kill = ['water', 'soil', 'temperature', 'gravity']
  for (const sun of [PLAIN, 'dead'] as Sun[]) for (let n = 0; n < 16; n++) {
    const flaws = kill.filter((_, i) => n & (1 << i)), rays = sun === 'dead' ? 1 : 0, run = onward(start([['air', ...flaws].join(' ')], { suns: [[sun, sun]] }))
    const is = () => { const { deaths, kills, rays, maps } = view(run).stop!; return [deaths, kills.map((i) => TRAITS[i]), rays, maps] }
    assert.deepEqual(is(), [flaws.length + rays, flaws, rays > 0, null])
    run.crews = 12
    go(run, 'leave 5')
    const { alive } = first(run)
    learn(run, 'landing-maps')
    assert.deepEqual(is(), flaws.length ? [flaws.length - 1 + rays, flaws.slice(1), rays > 0, TRAITS.indexOf(flaws[0] as 'water')] : [0, [], false, rays ? -1 : null], `${sun}, ${flaws}`)
    assert.equal(first(run).alive, alive + (flaws.length || rays ? 1 : 0), 'people who stay here already are counted again')
  }
  for (const last of ['ask 1', 'help 1 food']) {
    const run = fill(onward(start(['soil water'])))
    go(run, last === 'ask 1' ? 'leave 4' : 'leave 3', last)
    const { alive } = first(run)
    assert.deepEqual([first(learn(run, 'landing-maps')).alive, view(run).stop!.deaths], [alive, 1], `not after ${last}`)
  }
  const blind = go(onward(learn(start(['soil'], { ship: 'full' }), 'landing-maps')), 'leave 1')
  assert.equal(first(blind).state, 'dead', 'without a telescope')
  const early = go(onward(learn(start(['soil']), 'landing-maps')), 'leave 1')
  assert.equal(first(early).state, 'struggling', 'bought before you land')
  assert.deepEqual([first(early).wanted, view(early).stop!.world.wanted], [false, false], 'the soil is still bad, and Earth looks for a good one')
})

test('a clear line: colonies are ready after 8 turns and not after 12, also those that you have left already', () => {
  const run = calmly(go(onward(start()), 'leave 2'))
  assert.equal(first(run).readyIn, N.readyAfter - PACE)
  learn(run, 'clear-line')
  assert.deepEqual([first(run).ready, first(run).readyIn, first(run).ask.hurried], [false, 8 - PACE, true])
  calmUntil(run, run.turn + 3)
  assert.deepEqual([first(run).ready, first(run).readyIn, first(run).ask.hurried], [true, 0, false])
  const late = calmly(go(onward(start()), 'leave 2'), 2)
  assert.deepEqual([first(late).readyIn, first(learn(late, 'clear-line')).readyIn], [2, 0], 'ready at once')
})

test('good advice: 1 step more with each delivery of a colony that leaves after that, also if Earth takes it, and not with containers and offers', () => {
  const run = rich(calmly(go(onward(start(['', 'soil'], { offers: ['station'] })), 'leave 2'))), steps = () => [view(run).colonies.map((c) => c.ask.steps), view(run).stop!.offer!.steps]
  assert.deepEqual(steps(), [[N.sends.wanted], O.station.steps])
  learn(run, 'good-advice')
  run.need = 5
  assert.deepEqual(steps(), [[N.sends.wanted + 1], O.station.steps])
  go(run, 'offer no', 'leave 2', 'home container', 'ask 1')
  assert.deepEqual(flights(run), [[N.delay, O.station.steps], [N.delay, 1], [N.delay, N.sends.wanted + 1]])
  Object.assign(run, { flying: [], need: 5 })
  while (!run.colonies[1].sent) next(run)
  assert.deepEqual(run.colonies[1].sent, { turn: run.turn, steps: N.sends.struggling + 1, hurried: true, taken: true })
})

test('radio school: 1 child less is lost each time they are counted, at the edge too, and never less than nobody', () => {
  for (const world of [1, N.worlds + 1]) for (let step = 0; step <= WORST; step++) {
    const run = learn(calmly(start(), world - 1), 'radio-school'), left = run.children
    decide(run)
    while (!run.over && !(run.atStop && run.stop === world)) { run.need = step - (run.outside % N.worseEvery === 1 && run.turn + 1 === view(run).land ? 1 : 0); next(run) }
    assert.deepEqual([landed(run).step, landed(run).lost, left - run.children], [step, Math.max(0, N.lost[step] - 1), Math.max(0, N.lost[step] - 1)], `step ${step} at ${world}`)
  }
})

test('the field lab brings 4 knowledge when you land on a world with a lab that works, and nothing at the edge', () => {
  const run = learn(start(), 'field-lab'), gains: number[] = []
  while (!run.over) { const had = run.knowledge; next(run); if (run.atStop || run.over) gains.push(run.knowledge - had - (N.lab + 1)) }
  assert.deepEqual(gains, [...Array(N.worlds).fill(4), 0])
  const bought = learn(onward(start()), 'field-lab')
  assert.equal(bought.knowledge, PACE * N.lab, 'bought here, it waits for the next landing')
  const dark = until(learn(start(), 'field-lab'), PACE), had = dark.knowledge
  dark.stores.energy = 0 // the workshop and the lab go dark
  act(dark, 'end')
  assert.deepEqual([dark.atStop, dark.knowledge], [true, had])
  const off = go(until(learn(start(), 'field-lab'), PACE), 'crew 3,0 off')
  assert.equal(next(off).knowledge, had, 'without a crew')
})

test('seed boxes make a struggling colony strong 8 turns after you left it, before the mail of that turn, if a lab works and nobody has hurried it. It still thanks you, and it can still be asked', () => {
  const run = learn(go(onward(start(['soil', ''])), 'leave 2'), 'seed-boxes'), begun = run.turn
  assert.deepEqual([first(run).state, first(run).thanksAt], ['struggling', null], 'who knows if a lab works after the next landing')
  calmUntil(run, begun + 7)
  assert.deepEqual([first(run).state, first(run).thanksAt, view(run).coming.map((c) => c.what)], ['struggling', begun + 8, ['thanks', 'stop']], 'the page promises the gift')
  run.stores.energy = 0
  assert.equal(first(go(structuredClone(run), 'crew 0,0 off')).thanksAt, null, 'but not if the lab has no light then')
  calmUntil(run, begun + 8)
  assert.deepEqual([first(run).state, first(run).helped, first(run).thanked, run.containers], ['strong', false, true, 1])
  assert.deepEqual(letters(run, 'grown').map((m) => [m.name, m.arrives]), [['Left 1', begun + 8]])
  assert.deepEqual([first(run).ask.problem, first(run).ask.steps, first(run).help], [null, N.sends.struggling, 'They need no help.'], 'one crew sends what one crew sends')
  const hole = go(learn(calmly(start(['', 'soil'], { holes: [1] }), 2), 'seed-boxes'), 'leave 2', 'route left'), here = hole.turn
  assert.equal(first(hole).thanksAt, here + N.flight.hole, 'past the black hole both come in half the time')
  assert.deepEqual([first(calmly(hole)).thanked, hole.turn], [true, here + N.flight.hole])
  const late = calmUntil(go(onward(start(['soil'])), 'leave 2'), begun + 9)
  learn(late, 'seed-boxes')
  calmUntil(late, begun + 10)
  assert.deepEqual([first(late).state, first(late).thanked], ['strong', false], 'strong too late for a gift')
  const idle = learn(go(onward(start(['soil'])), 'leave 2', 'crew 3,0 off'), 'seed-boxes')
  calmUntil(idle, begun + 9)
  assert.equal(first(idle).state, 'struggling', 'without a lab that works nothing grows')
  go(idle, 'crew 3,0 on')
  assert.deepEqual([first(idle).state, first(calmUntil(idle, begun + 10)).state], ['struggling', 'strong'], 'the crew works from the next turn on')
  const hurt = learn(go(onward(start()), 'leave 2', 'ask 1'), 'seed-boxes')
  assert.equal(first(calmUntil(hurt, begun + 14)).state, 'struggling', 'a hurry stays')
})

test('cold engines use no energy', () => {
  const run = start(), used = () => view(run).year.used
  assert.equal(used().engines, 3)
  learn(run, 'cold-engines')
  assert.deepEqual([used(), view(run).engines.turns], [{ modules: 8, engines: 0, people: N.crews }, 1])
})

// ------------------------------------------------------------------------------------------------ two clocks
test('on Earth it gets worse on turns 3, 5, 7 and so on, also in flight, until you fly past the black hole. There 2 turns pass outside on each turn', () => {
  const run = start([], { holes: [1] }), worse: number[] = [], clock: number[] = []
  run.need = 0
  while (run.turn < 17) { const { need } = run; next(run); clock.push(run.outside); if (run.need > need) worse.push(run.turn); run.need = Math.min(run.need, 1) }
  assert.deepEqual(worse, [3, 5, 7, 9, 11, 12, 13, 14, 15, 17], 'you land on world 2 on turn 11, and on world 3 on turn 15')
  assert.deepEqual(clock, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 19, 20])
  assert.deepEqual([view(run).home.every, view(run).home.next], [N.worseEvery, 2])
})

test('past the black hole your colonies are ready sooner, and letters, deliveries and gifts come sooner. Aboard everything goes on as always', () => {
  for (const holes of [[], [1]]) {
    const run = rich(calmly(go(onward(start([], { holes, flights: [5, 5, 4] })), 'leave 2'))), left = run.turn, crews = run.crews, speed = holes.length ? 2 : 1
    go(run, 'leave 3', 'home container')
    assert.deepEqual(view(run).stop!.next![0].outside, 4 * speed)
    assert.deepEqual(view(run).stop!.next![0].ready, speed === 2 ? ['Left 1'] : [], 'the page says it before you choose')
    calmly(run)
    assert.deepEqual([run.turn - left, view(run).colonies.map((c) => c.ready)], [4, [speed === 2, false]])
    const came = (type: Message['type']) => letters(run, type).map((m) => ('name' in m ? `${m.name} ` : '') + (m.arrives - left))
    assert.deepEqual(came('colony'), ['Left 1 -2', `Left 2 ${speed === 2 ? 2 : 3}`], '3 turns outside')
    assert.deepEqual([came('thanks'), run.containers], speed === 2 ? [['Left 1 2', 'Left 2 4'], 2] : [['Left 1 3'], 1], '8 turns outside')
    assert.deepEqual(came('fed'), [speed === 2 ? '2' : '4'], '2 turns there and 2 turns back')
    assert.deepEqual([run.knowledge, run.crews - (crews - 3)], [(run.turn - 1) * N.lab, letters(run, 'born').filter((m) => m.arrives > left).length])
  }
})

test('if two turns pass outside at once, they come one after the other: first it gets worse, if it is time for that, and then steps come off', () => {
  for (const [wait, stored] of [[1, 1], [2, 2]] as const) {
    const run = decide(calmly(start([], { holes: [1] }), 2)) // it gets worse on the second one
    Object.assign(run, { need: -N.storedSteps, flying: [{ sent: run.turn, out: run.outside, due: run.outside + wait, steps: 1, what: 'container' }] })
    next(run)
    assert.equal(view(run).home.stored, stored, `it arrives on turn ${wait} of two`)
  }
})

// ------------------------------------------------------------------------------------------------ the need at home
test('the need: 2 steps are stored in a first campaign and 1 in a later one, it never goes above step 5, and at each landing and at the edge the children of that step are lost', () => {
  for (const [begin, stored] of [['first', 2], ['full', 1]] as const) {
    const run = start([], {}, begin), { home } = view(run)
    assert.deepEqual([home.step, home.stored], [0, stored])
    let need = -stored, left = N.children
    while (!run.over) {
      const { ahead } = view(decide(run)).home
      next(run)
      if ((run.turn - 1) % N.worseEvery === 0) need = Math.min(5, need + 1)
      const now = { step: Math.max(0, need), stored: Math.max(0, -need) }, lands = run.over || run.atStop
      if (lands) left -= N.lost[now.step]
      assert.deepEqual([view(run).home.step, view(run).home.stored, view(run).home.children], [now.step, now.stored, left], `${begin}, turn ${run.turn}`)
      if (lands) assert.deepEqual(ahead, { turn: run.turn, ...now, lost: N.lost[now.step], takes: null }, 'the page has said it before')
    }
    assert.deepEqual(run.counts.map((c) => c.stop), [1, 2, 3, 4, 5, 6, 7])
  }
  assert.deepEqual(N.lost, [0, 0, 0, 1, 2, 3])
})

test('as long as you choose between two routes, you see for both how it will be at home. In one sentence only if both lead to the same', () => {
  const run = calmly(start([], { holes: [1] }), 2)
  run.setup.systems[1][0].hole = false
  run.setup.systems[1][0].turns = 5
  run.need = 1
  const v = view(run)
  assert.deepEqual([v.home.ahead, v.stop!.next!.map((w) => w.home)], [null, [{ step: 3, stored: 0, lost: 1, takes: null }, { step: 5, stored: 0, lost: 3, takes: null }]])
  assert.deepEqual(view(go(run, 'route right')).home.ahead, { turn: run.turn + 4, step: 5, stored: 0, lost: 3, takes: null })
  assert.equal(view(start()).home.ahead!.turn, 1 + PACE, 'both routes are alike')
})

test('as long as you choose between two routes that take you equally long, nobody promises what only the one past the black hole would bring so soon', () => {
  for (const side of [0, 1] as const) {
    const run = rich(calmly(start([], { holes: [1] }), 2))
    run.setup.systems[1][side ? 0 : 1].hole = false
    go(run, 'home container')
    const arrives = () => view(run).home.flying[0].arrives - run.turn
    assert.deepEqual([view(run).stop!.next!.map((w) => w.turns), arrives()], [[N.flight.hole, N.flight.hole], N.delay], 'by the way without it')
    assert.equal(go(run, `route ${side ? 'right' : 'left'}`) && arrives(), N.delay / N.holeTime)
  }
})

test('what reaches Earth on the turn on which you land still helps, and one turn later it does not', () => {
  for (const late of [0, 1]) {
    const run = until(go(calmly(start()), 'leave 2', 'route left'), 1 + 2 * PACE - N.delay + late)
    run.need = 3 // it gets worse once more before you land, or it has just done so
    const at = view(run).home.ahead!, steps = first(run).ask.steps
    go(run, 'ask 1')
    onward(run)
    assert.deepEqual([landed(run).step, landed(run).lost], late ? [at.step, N.lost[at.step]] : [at.step - steps, 0])
  }
})

test('a container: a sealed one, or 12 of the store that Earth needs. One from each world, and none from Earth. It takes 1 step off when it arrives', () => {
  const run = rich(start())
  for (const c of ['home hold', 'home container']) refused(run, c, /still on Earth/)
  onward(run)
  Object.assign(run.stores, { food: N.container - 1, energy: 20, materials: 20 })
  run.containers = 0
  refused(run, 'home hold', /takes 12 food, and you have 11/)
  refused(run, 'home container', /no sealed container/)
  run.stores.food++
  act(run, 'home hold')
  assert.deepEqual([run.stores.food, flights(run)], [0, [[N.delay, N.containerSteps]]])
  rich(run)
  refused(run, 'home container', /One container has left/)
  rich(onward(run))
  act(run, 'home container')
  assert.deepEqual([run.containers, run.stores.food], [0, 20])
  const { need } = run
  next(next(run))
  assert.equal(run.need, Math.min(5, need + 1) - 1)
})

test('at most 2 steps are stored, and what comes on top of that is lost. The page says how many steps count', () => {
  const run = rich(calmly(start(['', ''], {}, 'full')))
  run.need = -1
  go(run, 'leave 2')
  // on its way it gets worse once, on the first of the two turns
  assert.deepEqual([view(run).stop!.send.counts, first(run).ask.counts, first(run).ask.steps], [1, 2, N.sends.wanted])
  act(run, 'ask 1')
  assert.equal(view(run).stop!.send.counts, 0, 'after that nothing more fits')
  act(run, 'home container')
  next(next(run))
  assert.deepEqual([view(run).home.step, view(run).home.stored], [0, 2])
})

test('at step 5 Earth takes a delivery when you land: from the colony you left first that is alive and has sent nothing. It is a hurry, also if the colony was ready, and it flies on this turn', () => {
  const run = calmly(start(['', 'soil water', '', 'soil']), 1), worst = () => { run.need = 5; const { ahead } = view(decide(run)).home; onward(run); return ahead!.takes }
  go(run, 'leave 2')
  onward(run)
  go(run, 'leave 2') // both die
  calmly(run)
  go(run, 'leave 2')
  calmly(run)
  go(run, 'leave 2') // one of them lives
  assert.ok(first(run).ready)
  assert.deepEqual(view(run).colonies.map((c) => c.state), ['strong', 'dead', 'strong', 'struggling'])
  assert.equal(worst(), 'Left 1')
  assert.deepEqual([first(run).state, first(run).hurried, first(run).sent, flights(run)], ['struggling', true, { turn: run.turn, steps: N.sends.wanted, hurried: true, taken: true }, [[N.delay, N.sends.wanted]]])
  assert.deepEqual(letters(run, 'taken').map((m) => [m.name, m.state, m.arrives, run.outside - m.out]), [['Left 1', 'struggling', run.turn, 0]], 'the office writes at once')
  go(run, 'leave 1') // nothing kills here
  run.flying = []
  assert.equal(worst(), 'Left 3')
  assert.deepEqual(view(run).colonies.map((c) => c.state), ['struggling', 'dead', 'struggling', 'struggling', 'struggling'])
  run.flying = []
  assert.equal(worst(), null, 'at the edge Earth takes nothing')
  assert.deepEqual([run.over, landed(run).lost, view(run).colonies[3].sent], ['time', 3, null])
})

test('a struggling colony dies if Earth takes from it', () => {
  const run = calmly(go(calmly(start()), 'leave 1'))
  run.need = 5
  onward(run)
  assert.deepEqual([first(run).state, first(run).alive, letters(run, 'taken')[0].state], ['dead', 0, 'dead'])
})

// ------------------------------------------------------------------------------------------------ colonies
test('each flaw kills one crew, once, bad air kills nobody but gives a load, and how many live decides', () => {
  for (const [flaws, deaths] of [['', 0], ['air', 0], ['soil', 1], ['air soil', 1], ['water soil temperature gravity', 4], [ALL, 4]] as const) for (let n = 1; n <= 6; n++) {
    const run = onward(start([flaws])), many = flaws ? flaws.split(' ').length : 0
    assert.deepEqual([view(run).stop!.deaths, view(run).stop!.loads], [deaths, N.loads + many * N.flawLoads])
    const alive = Math.max(0, n - deaths), state = alive >= 2 ? 'strong' : alive ? 'struggling' : 'dead'
    go(run, `leave ${n}`)
    assert.deepEqual([first(run).alive, first(run).state, view(run).sides.worlds.count], [alive, state, { strong: 2, struggling: 1, dead: 0 }[state]], `${flaws}, ${n} stay`)
  }
  const run = onward(start(['soil']))
  assert.deepEqual([first(go(run, 'leave 1')).state, first(go(run, 'leave 1')).state, first(go(run, 'leave 1')).state], ['dead', 'struggling', 'strong'], 'more people at the same stop are counted together')
  const rock = onward(start([], { rocks: [1] }))
  assert.deepEqual([view(rock).stop!.world.rock, view(rock).stop!.loads, view(rock).stop!.deaths], [true, N.loads + 5, 4])
})

test('you may leave people at any world but not on Earth, and one crew must stay aboard', () => {
  refused(start(), 'leave 1', /on Earth/)
  const run = onward(start())
  refused(run, `leave ${run.crews}`, /At least 1 crew must stay/)
  go(run, `leave ${run.crews - 1}`)
  assert.equal(run.crews, 1)
  for (const c of ['leave', 'leave 0', 'leave -1', 'leave all']) refused(run, c, /how many crews/)
})

test('a colony is ready 12 turns after you left it. Before that you hurry it: it sends just as much, but a strong one struggles then, and a struggling one is dead', () => {
  const all: [flaws: string, stay: number, state: State, steps: number][] = [['', 2, 'strong', 3], ['gravity', 5, 'strong', 3], ['soil', 3, 'strong', 2], ['water', 3, 'strong', 2], ['', 1, 'struggling', 1], ['soil', 2, 'struggling', 1]]
  assert.deepEqual(N.sends, { struggling: 1, strong: 2, wanted: 3 })
  for (const [flaws, stay, state, steps] of all) for (const wait of [1, 11, 12, 13]) {
    const run = go(calmly(start([flaws])), `leave ${stay}`)
    calmUntil(run, run.turn + wait)
    const { ask, readyIn, ready } = first(run), hurried = wait < 12
    assert.deepEqual([ask.steps, ask.hurried, ask.after, ready, readyIn, ask.problem], [steps, hurried, hurried ? fallen(state) : state, !hurried, Math.max(0, 12 - wait), null], `${flaws}, ${stay}, after ${wait} turns`)
    go(run, 'ask 1')
    assert.deepEqual([first(run).state, first(run).sent, flights(run), first(run).hurried, first(run).readyIn], [hurried ? fallen(state) : state, { turn: run.turn, steps, hurried, taken: false }, [[N.delay, steps]], hurried, null])
    refused(run, 'ask 1', hurried && state === 'struggling' ? /Nobody lives there/ : /sent their delivery already/)
    assert.deepEqual([first(run).ask.steps, first(run).ask.counts, first(run).ask.hurried], [0, 0, false], 'there is nothing more to ask for')
  }
})

test('a strong colony can send something on the turn on which you leave it. A struggling one that has only just begun has nothing yet, and can be asked from the next turn on', () => {
  const run = go(calmly(start()), 'leave 1')
  refused(run, 'ask 1', /nothing to send yet/)
  assert.equal(first(next(structuredClone(run))).ask.problem, null)
  go(run, 'leave 1', 'ask 1')
  assert.deepEqual([first(run).state, first(run).sent!.steps], ['struggling', 3])
  const lost = go(at('settlers'), 'offer no')
  refused(lost, 'ask 1', /nothing to send yet/)
  assert.equal(first(next(lost)).ask.problem, null)
})

test('how much a colony sends depends on how many live there, and not on how they are: a container that makes 1 crew strong does not make it send more', () => {
  const run = rich(go(calmly(start(['soil'])), 'leave 2'))
  go(run, 'help 1 container')
  assert.deepEqual([first(run).state, first(run).alive, first(run).ask.steps, first(run).ask.after], ['strong', 1, N.sends.struggling, 'struggling'])
  go(run, 'ask 1')
  assert.deepEqual([first(run).state, flights(run)], ['struggling', [[N.delay, 1]]])
})

test('a hurry stays: no container makes this colony strong again, also not if Earth has taken the delivery. One that was ready can be helped before and after', () => {
  const run = rich(go(calmly(start()), 'leave 2', 'ask 1'))
  refused(run, 'help 1 container', /hurried them, and no container/)
  assert.match(first(run).help!, /hurried them/)
  const taken = calmly(go(calmly(start()), 'leave 2'))
  taken.need = 5
  rich(onward(taken))
  refused(taken, 'help 1 food', /hurried them/)
  const patient = rich(calmly(go(calmly(start(['soil'])), 'leave 2'), 3))
  go(patient, 'ask 1')
  assert.deepEqual([first(patient).state, first(patient).hurried], ['struggling', false])
  go(patient, 'help 1 food')
  assert.equal(first(patient).state, 'strong')
})

test('a container for a colony takes 12 of any one store, or a sealed one as it is, and Earth gets none from this world. It helps only a struggling colony, and only from a world', () => {
  for (const pack of [...STORES, 'container'] as const) {
    const run = rich(go(calmly(start(['soil'])), 'leave 2'))
    act(run, `help 1 ${pack}`)
    assert.deepEqual([run.stores, run.containers], [{ food: 20, energy: 20, materials: 20, ...(pack === 'container' ? {} : { [pack]: 20 - N.container }) }, pack === 'container' ? 0 : 1])
    assert.deepEqual([first(run).state, first(run).helped, view(run).stop!.send.given, view(run).sides.worlds.count], ['strong', true, ['Left 1'], 2])
    refused(rich(run), 'home hold', /One container has left/)
    refused(run, 'leave 1', /helped the people here already. Nobody can join/)
    refused(rich(calmly(run)), 'help 1 food', /need no help/)
  }
  const run = go(calmly(start(['soil', '', 'soil'])), 'leave 2')
  Object.assign(run.stores, { food: 11, energy: 11, materials: 11 })
  for (const what of STORES) refused(run, `help 1 ${what}`, new RegExp(`takes 12 ${what}, and you have 11`))
  refused(run, 'help 1 container', /no sealed container/)
  assert.deepEqual(STORES.map((what) => view({ ...run, stores: { ...run.stores, [what]: 12 } }).colonies[0].help), [null, null, null], '12 of one kind are enough')
  assert.match(first(run).help!, /12 of one kind, or a sealed container/)
  rich(next(run))
  refused(run, 'help 1 food', /only from a world/)
  const dead = rich(go(calmly(start(['soil'])), 'leave 1'))
  refused(dead, 'help 1 food', /Nobody lives there/)
})

test('nobody can join a colony after you have asked or helped it', () => {
  refused(go(calmly(start()), 'leave 2', 'ask 1'), 'leave 1', /asked the people here already. Nobody can join/)
  refused(go(rich(calmly(start())), 'leave 1', 'help 1 food'), 'leave 1', /helped the people here already. Nobody can join/)
})

test('what would reach Earth after the end of the run you cannot ask for. On the very turn of the edge it still counts', () => {
  for (const begin of ['first', 'full'] as const) {
    const run = go(calmly(start([], {}, begin), N.worlds), 'leave 2'), end = run.turn + N.flight.edge
    calmUntil(run, end - N.delay)
    const other = structuredClone(run)
    go(run, 'ask 1')
    run.need = 3
    next(run)
    next(run)
    assert.deepEqual([run.over, landed(run).step], ['time', 3 + 1 - N.sends.wanted], 'on the way it got worse once')
    next(other)
    refused(other, 'ask 1', /too late/)
  }
})

test('a strong colony thanks you once with a sealed container, 8 turns after you left it, but not if it is weak on that turn or was helped', () => {
  const run = go(calmly(start()), 'leave 2'), due = run.turn + N.thanksAfter
  assert.equal(first(run).thanksAt, due)
  calmUntil(run, due - 1)
  assert.deepEqual([run.containers, view(run).coming.filter((c) => c.what === 'thanks')], [0, [{ turn: due, what: 'thanks', name: 'Left 1' }]])
  calmUntil(run, due)
  assert.deepEqual([run.containers, first(run).thanked, letters(run, 'thanks').map((m) => [m.arrives, m.containers])], [1, true, [[due, N.thanks]]])
  calmUntil(run, due + 10)
  assert.equal(run.containers, 1)
  for (const [text, stay, last] of [['a struggling one', 1, []], ['a helped one', 1, ['help 1 food']], ['a hurried one', 2, ['ask 1']]] as const) {
    const run = go(rich(calmly(start())), `leave ${stay}`, ...last)
    run.containers = 0
    assert.equal(first(run).thanksAt, null, text)
    calmUntil(run, due + 1)
    assert.deepEqual([run.containers, first(run).thanked], [0, false], text)
  }
  const slow = go(calmly(start([], { flights: [5, 5, 5, 5, 5, 5] }), N.worlds), 'leave 2')
  assert.equal(first(slow).thanksAt, null, 'after the end nobody promises anything')
  for (const [engines, comes] of [[false, true], [true, false]]) {
    const run = calmly(start([], { flights: [5, 5, 5, 5, 5, 6] }), 5), due = run.turn + N.thanksAfter
    if (engines) learn(run, 'ion-engines')
    run.containers = 0
    assert.equal(first(go(run, 'leave 2', 'route left')).thanksAt, comes ? due : null, 'from the fifth world on you know when the end is, and faster engines bring it sooner')
    calmly(run, 2)
    assert.deepEqual([run.over, first(run).thanked], ['time', comes])
  }
})

// ------------------------------------------------------------------------------------------------ offers
test('every offer does what the table says, for both answers', () => {
  type Is = { crews?: number; containers?: number; steps?: number; wait?: number; loads?: number; materials?: number; energy?: number; knowledge?: number; faster?: number; points?: number }
  const all: Record<Offer, [Is, Is]> = {
    wreck: [{ crews: 1, loads: -3 }, { containers: 3, steps: 1 }], sleepers: [{ crews: 2 }, { steps: 3 }], mine: [{ crews: -1, steps: 2 }, {}], station: [{ knowledge: 20 }, { steps: 1 }], engine: [{ faster: 1, materials: -12 }, { energy: 15 }],
    freighter: [{ steps: 1, wait: 4, loads: -5 }, {}], valley: [{ crews: 1, loads: -5 }, { steps: 1 }], village: [{ points: 2, loads: -5 }, { crews: 3 }], settlers: [{ crews: 2 }, { points: 1, loads: -2 }], garden: [{ materials: -15 }, {}],
  }
  for (const offer of OFFERS) for (const [i, answer] of (['yes', 'no'] as const).entries()) {
    const run = fill(at(offer)), look = () => { const v = view(run); return { crews: v.crews, containers: v.containers, loads: v.stop!.loads, materials: v.stores.materials, energy: v.stores.energy, knowledge: v.knowledge.have, faster: v.engines.turns, points: v.sides.worlds.count } }, before = look()
    Object.assign(run, { need: 5, crews: 8 })
    before.crews = 8
    run.stores.energy = before.energy = 0
    const o = view(run).stop!.offer!, worth = (what: 'steps' | 'points') => Math.max(...all[offer].map((x) => (x as Partial<Record<typeof what, number>>)[what] ?? 0))
    assert.deepEqual([o[answer], o.steps, o.points], [null, worth('steps'), worth('points')], 'the page says how much it is worth now')
    act(run, `offer ${answer}`)
    const { steps = 0, wait = N.delay, ...is } = all[offer][i], after = look()
    for (const [what, n] of Object.entries(after)) assert.equal(n - before[what as keyof typeof before], is[what as keyof typeof is] ?? 0, `${offer} ${answer}: ${what}`)
    assert.deepEqual(flights(run), steps ? [[wait, steps]] : [], `${offer} ${answer}`)
    assert.deepEqual(view(run).stop!.send.given, [], 'it does not count as the container of this stop')
    refused(run, `offer ${answer}`, /answered this offer/)
  }
})

test('the freighter needs 4 turns, but never less than a container, and what does not fit into the hold is lost from the energy of the engine', () => {
  const run = start(['', 'water soil'], { offers: ['freighter'] }, 'first')
  calmly(run, 2)
  act(run, 'offer yes')
  assert.deepEqual(flights(run), [[N.offers.freighter.turns, 1]])
  const full = at('engine')
  Object.assign(full.stores, { food: 30, energy: 20, materials: 5 }) // five places are free
  refused(full, 'offer yes', /costs 12 materials, and you have 5/)
  act(full, 'offer no')
  assert.deepEqual(full.stores, { food: 30, energy: 25, materials: 5 })
  const quick = fill(at('engine'))
  assert.equal(view(quick).stop!.next![0].turns, PACE)
  act(quick, 'offer yes')
  assert.equal(view(quick).stop!.next![0].turns, PACE - 1)
  assert.equal(view(learn(quick, 'ion-engines')).stop!.next![0].turns, PACE - 2, 'they add up')
})

test('which worlds have which offer: loads are counted with the sun but without probes, a flaw has to kill, and an asteroid has only five of them', () => {
  const kill = (x: string) => /water|soil|temperature|gravity/.test(x), mend = (x: string) => /water|soil|temperature/.test(x)
  const loads = (x: string, sun: string) => 3 + x.split(' ').filter(Boolean).length + ({ yellow: -1, dead: 2 }[sun] ?? 0)
  const fits: Record<Offer, (flaws: string, sun: string, rock: boolean, world: number) => boolean> = {
    wreck: () => true, sleepers: () => true, mine: () => true, station: () => true, engine: () => true, freighter: (x, sun, _, world) => loads(x, sun) >= 5 && world !== 6, valley: (x, sun, rock) => loads(x, sun) >= 5 && !rock,
    village: (x, sun, rock) => loads(x, sun) >= 5 && kill(x) && !rock, settlers: (x, _, rock) => kill(x) && !rock, garden: (x, _, rock) => mend(x) && !rock,
  }
  const some = ['', 'air', 'soil', 'gravity', 'air water', 'air gravity', 'water soil temperature']
  for (const offer of OFFERS) for (const sun of ['yellow', 'dead', PLAIN]) for (const x of [...some, 'rock']) for (const world of [2, 5, 6]) {
    const rock = x === 'rock', flaws = rock ? ALL : x, run = calmly(learn(start(Array(6).fill(flaws), { suns: Array(3).fill([sun, sun]), rocks: rock ? [world] : [] }), 'survey-probes'), world - 2)
    run.pile = [offer]
    calmly(run) // here the next worlds get their offers
    const has = view(run).stop!.next!.some((w) => w.offer === offer)
    assert.equal(has, fits[offer](flaws, sun, rock, world), `${offer}, ${sun} sun, ${x || 'nothing'} is bad, world ${world}`)
  }
})
const O = N.offers
/** Offers where a No brings something to somebody too. */
const BOTH_SIDES: Offer[] = ['wreck', 'sleepers', 'station', 'engine', 'valley', 'village', 'settlers']

test('offers are dealt from one pile: each world gets the top one that fits it, the left one first, and the one you pass goes under the pile', () => {
  const offers = (run: Run) => view(run).stop!.next!.map((w) => w.offer), pile: Offer[] = ['garden', 'freighter', 'valley', 'village', 'wreck', 'mine']
  const deals: [string, Offer[], (Offer | null)[]][] = [
    ['', pile, ['wreck', 'mine']], ['air', pile, ['wreck', 'mine']], ['water', pile, ['garden', 'wreck']], ['gravity air', pile, ['freighter', 'valley']], ['air water', pile, ['garden', 'freighter']],
    ['', ['garden', 'valley', 'settlers', 'village', 'station'], ['station', null]], ['', ['garden', 'freighter'], [null, null]], // rare, but possible at the sixth world
  ]
  for (const [flaws, offers, dealt] of deals) assert.deepEqual(view(onward(start(['', flaws], { offers }))).stop!.next!.map((w) => w.offer), dealt, `${flaws || 'no flaw'}: ${offers}`)
  const few = onward(start([], { offers: ['mine', 'sleepers'] }))
  assert.deepEqual([offers(few), offers(onward(few))], [['mine', 'sleepers'], ['sleepers', null]], 'you fly past the sleepers, and they are back in the pile before the next worlds get theirs')
  for (let seed = 0; seed < 300; seed++) {
    const run = newRun(seed, 'full'), d = dice(seed, 'route'), met: Offer[] = []
    let pile = [...run.setup.offers], dealt: (Offer | null)[] = []
    assert.equal(view(run).stop!.offer, null)
    for (let stop = 0; stop < N.worlds; stop++) {
      const v = view(run).stop!, offers = v.next!.map((w) => w.offer)
      if (stop < 1) assert.deepEqual(offers, [null, null], 'the first world has none')
      else {
        const systems = run.setup.systems.flat(), all = systems.flatMap((s) => s.worlds.map((w) => ({ ...w, sun: s.sun })))
        dealt = v.next!.map(({ name }) => {
          const w = all.find((x) => x.name === name)!, loads = 3 + w.flaws.filter(Boolean).length + ({ yellow: -1, dead: 2 } as Record<string, number>)[w.sun]! || 3 + w.flaws.filter(Boolean).length, many = loads >= 5, [, water, soil, heat, gravity] = w.flaws
          const can: Record<Offer, boolean> = { wreck: true, sleepers: true, mine: true, station: true, engine: true, freighter: many && stop < 5, valley: many && !w.rock, village: many && !w.rock && (water || soil || heat || gravity), settlers: !w.rock && (water || soil || heat || gravity), garden: !w.rock && (water || soil || heat) }
          const top = pile.find((o) => can[o]) ?? null
          pile = pile.filter((o) => o !== top)
          return top
        })
        assert.deepEqual(offers, dealt, `seed ${seed}, world ${stop}`)
      }
      const side = d() < 0.5 ? 0 : 1
      onward(decide(go(run, `route ${side ? 'right' : 'left'}`)))
      if (run.over) break
      if (stop < 1) continue
      const here = view(run).stop!.offer, passed = dealt[1 - side]
      assert.deepEqual([here?.what ?? null, here?.answer ?? null], [dealt[side], null])
      if (passed) pile.push(passed)
      if (!here) continue
      assert.ok(!met.includes(here.what), 'no offer comes twice')
      met.push(here.what)
    }
  }
})

test('the ship may not leave before you answer, and you answer once', () => {
  for (const offer of OFFERS) {
    const run = go(fill(at(offer)), 'route left')
    refused(run, 'end', /Answer the offer/)
    act(run, 'offer yes')
    refused(run, 'offer no', /have answered/)
    act(run, 'end')
    refused(run, 'offer no', /Wait until you land/)
  }
})

test('the offer of this world comes before you ask or help the people here', () => {
  for (const offer of ['wreck', 'garden', 'station'] as const) {
    const run = go(rich(at(offer)), 'leave 4')
    refused(run, 'ask 1', /Answer the offer/)
    const weak = go(rich(at(offer)), 'leave 3')
    refused(weak, 'help 1 food', /Answer the offer/)
    go(run, 'offer no', 'ask 1')
    go(weak, 'offer no', 'help 1 food')
  }
})

test('what makes a side impossible, for all ten offers, and when you need no answer: if a Yes is not possible and a No changes nothing', () => {
  const reasons = (run: Run, say: 'yes' | 'no'): RegExp[] => {
    const few = (n: number) => (run.loads < n ? [/supplies/] : []), poor = (n: number) => (run.stores.materials < n ? [/materials/] : []), c = run.colonies[0], met = c?.sent ? [/asked/] : c?.helped ? [/helped/] : []
    if (say === 'no') return run.offer === 'settlers' ? few(O.settlers.loads) : []
    return {
      wreck: few(O.wreck.loads), sleepers: [], station: [], settlers: [], engine: poor(O.engine.materials), freighter: few(O.freighter.loads), village: few(O.village.loads), mine: run.crews - O.mine.crews < N.mustStay ? [/must stay aboard/] : [],
      valley: [...few(O.valley.loads), ...(run.crews >= view(run).beds ? [/free bed/] : [])], garden: [...poor(O.garden.materials), ...met],
    }[run.offer!]
  }
  assert.deepEqual([...TWO_SIDED].sort(), [...BOTH_SIDES].sort(), 'where a No brings something too')
  // All others have to be answered before you ask or help the people here, so only the garden asks for it
  const people: ((run: Run) => void)[] = [() => {}, (run) => { act(run, 'leave 3') }, (run) => { act(run, 'leave 4'); run.colonies[0].sent = { turn: run.turn, steps: 2, hurried: true, taken: false } }, (run) => { act(run, 'leave 3'); run.colonies[0].helped = true }]
  for (const offer of OFFERS) {
    const here = go(fill(at(offer)), 'route left'), { beds } = view(here)
    for (const meet of offer === 'garden' ? people : people.slice(0, 2)) for (const crews of [N.mustStay, N.mustStay + O.mine.crews, beds - 1, beds]) for (let loads = 0; loads <= 5; loads++) for (const materials of [11, 12, 14, 15]) {
      const run = structuredClone(here), text = `${offer}: people ${people.indexOf(meet)}, ${crews} crews, ${loads} loads, ${materials} materials`
      meet(run)
      Object.assign(run, { crews, loads })
      run.hexes.filter((h) => h.crew).slice(crews).forEach((h) => { h.crew = false })
      run.stores.materials = materials
      const o = view(run).stop!.offer!, [yes, no] = (['yes', 'no'] as const).map((say) => {
        const why = reasons(run, say), told = refusal(run, `offer ${say}`)
        assert.ok(why.length ? why.some((x) => x.test(told ?? '')) : told === null, `${text}. ${say}: ${told}`)
        assert.equal(o[say], told, 'the page says the same')
        return told === null
      })
      const must = yes || (no && BOTH_SIDES.includes(offer))
      assert.deepEqual([o.asks, refusal(run, 'end')], [must, must ? 'Answer the offer first.' : null], text)
    }
  }
})

test('without an answer you may still say Yes later on this turn, if it becomes possible, but not after you have asked or helped the people here. Or you say No, and the offer is gone', () => {
  const poor = () => { const run = go(at('garden'), 'route left'); run.stores.materials = O.garden.materials - 1; return run }, run = poor()
  assert.equal(refusal(run, 'end'), null)
  refused(go(run, 'load materials'), 'end', /Answer the offer/)
  for (const [say, why] of [[['leave 4', 'ask 1'], /asked/], [['leave 3', 'help 1 energy'], /helped/]] as const) {
    const late = poor()
    late.stores.food = 5
    refused(go(late, ...say, 'load materials'), 'offer yes', why)
    act(late, 'end')
  }
  go(run, 'offer yes', 'end')
  const gone = poor()
  gone.stores.food = 5
  refused(go(gone, 'offer no', 'load materials'), 'offer yes', /have answered/)
  act(gone, 'end')
})

test('if only one side is possible, you still have to choose it', () => {
  for (const [offer, can, cannot] of [['settlers', 'yes', 'no'], ['village', 'no', 'yes'], ['wreck', 'no', 'yes']] as const) {
    const run = go(at(offer), 'route left')
    run.stores.food = 0
    go(run, `load food ${run.loads - O[offer].loads + 1}`) // one load less than this side needs
    refused(run, `offer ${cannot}`, /supplies/)
    refused(run, 'end', /Answer the offer/)
    go(run, `offer ${can}`, 'end')
  }
})

test('who leaves people has a free bed for the valley, a birth there does not touch the clock, and who comes aboard needs no bed', () => {
  const run = at('valley')
  run.crews = view(run).beds
  refused(run, 'offer yes', /free bed/)
  const { growth } = go(run, 'leave 1')
  assert.equal(view(run).stop!.offer!.asks, true)
  assert.equal(go(run, 'offer yes').growth, growth)
  for (const [offer, say] of [['wreck', 'yes'], ['sleepers', 'yes'], ['settlers', 'yes'], ['village', 'no']] as const) {
    const full = at(offer), beds = view(full).beds
    full.crews = beds
    act(full, `offer ${say}`)
    assert.equal(full.crews, beds + O[offer].crews)
    assert.deepEqual([view(full).year.born, view(full).year.birthIn], [false, null], 'but nobody is born any more')
  }
})

test('the mine takes a crew like any other loss: those without work first. The crew there is no colony, brings no point and cannot be asked', () => {
  const run = at('mine')
  run.crews = 7
  go(run, 'offer yes')
  assert.deepEqual([run.crews, view(run).idle, hexAt(run, 2, -1)!.crew, run.colonies, view(run).sides.worlds.count], [6, 0, false, [], 0])
  refused(run, 'ask 1', /no colony yet/)
  onward(run, 2)
  assert.deepEqual([...letters(run, 'colony'), ...letters(run, 'thanks')], [])
})

test('who lives there already is not killed by a flaw, the flaws kill only yours, and all who live are counted together', () => {
  const all: [Offer, string, number, number][] = [['village', 'yes', 1, 4], ['village', 'yes', 2, 4], ['village', 'yes', 3, 5], ['settlers', 'no', 1, 1], ['settlers', 'no', 2, 1], ['settlers', 'no', 3, 2]] // two flaws kill
  for (const [offer, say, left, alive] of all) for (const order of [[`leave ${left}`, `offer ${say}`], [`offer ${say}`, `leave ${left}`]]) {
    const run = go(at(offer), ...order), c = first(run)
    assert.deepEqual([run.colonies.length, c.left, c.natives, c.alive, c.state], [1, left, O[offer as 'village' | 'settlers'].alive, alive, alive > 1 ? 'strong' : 'struggling'], order.join())
  }
  const rays = go(calmly(start(['', 'soil gravity'], { offers: ['village'], suns: [['dead', 'dead']] }), 2), 'offer yes', 'leave 3')
  assert.equal(first(rays).alive, O.village.alive, 'the rays do not kill them either')
})

test('a colony from an offer is a colony like any other: it writes, it thanks you, it can be asked and helped', () => {
  const village = go(at('village', 'gravity air'), 'offer yes'), { turn } = village
  assert.deepEqual([first(village).ask.steps, first(village).ask.after, first(village).wanted], [N.sends.wanted, 'struggling', true])
  calmUntil(village, turn + N.colonyNews)
  assert.deepEqual(letters(village, 'colony').map((m) => [m.name, m.left, m.natives, m.alive, m.state, m.sent, m.arrives]), [['Left 2', 0, O.village.alive, O.village.alive, 'strong', turn, turn + N.colonyNews]])
  calmUntil(village, turn + N.thanksAfter)
  assert.equal(village.containers, N.thanks)
  calmUntil(village, turn + N.readyAfter)
  assert.deepEqual([first(village).ask.steps, first(village).ask.after], [N.sends.wanted, 'strong'])
  const settlers = go(fill(at('settlers')), 'offer no', 'help 1 food')
  assert.equal(first(settlers).state, 'strong')
  assert.deepEqual((['village', 'settlers'] as const).map((x) => view(at(x)).stop!.offer!.points), [N.points[0], N.points[1]])
  const joined = go(at('village', 'gravity air'), 'leave 4')
  assert.equal(view(joined).stop!.offer!.points, 0, 'the page says what they would bring: two are strong already')
})

test('the old garden repairs the first two flaws of water, soil and temperature. World and people are counted again, and the supplies stay as they were when you landed', () => {
  const fix = ['water', 'soil', 'temperature'], wants: Record<Need, string[]> = { food: ['soil', 'water'], medicine: ['water', 'temperature'], room: ['air', 'gravity'] }
  for (const need of NEEDS) for (let mix = 0; mix < 32; mix++) for (const crews of [2, 4]) for (const order of [['offer yes', `leave ${crews}`], [`leave ${crews}`, 'offer yes']]) {
    const flaws: string[] = TRAITS.filter((_, i) => mix >> i & 1), mended = fix.filter((t) => flaws.includes(t)).slice(0, 2), rest = flaws.filter((t) => !mended.includes(t))
    if (!mended.length) continue // nothing to repair, so it is not offered there
    const run = fill(at('garden', flaws.join(' '), { need })), visited = structuredClone(run.visited), text = `${need}, ${flaws}: ${order}`
    assert.deepEqual(view(run).stop!.offer!.mends.map((i) => TRAITS[i]).sort(), [...mended].sort(), 'the page names them before you answer')
    go(run, ...order)
    const s = view(run).stop!, c = first(run), alive = crews - rest.filter((t) => t !== 'air').length
    assert.deepEqual([TRAITS.filter((_, i) => s.world.traits[i]), s.deaths, s.loads, s.allLoads, run.visited], [rest, crews - alive, N.loads + flaws.length, N.loads + flaws.length, visited], text)
    assert.deepEqual([c.alive, c.state], [Math.max(0, alive), alive > 1 ? 'strong' : alive ? 'struggling' : 'dead'], text)
    assert.deepEqual([c.wanted, s.world.wanted], Array(2).fill(!wants[need].some((t) => rest.includes(t))), text)
    assert.deepEqual(s.offer!.mends, [], 'after that there is nothing more to repair')
  }
  const both = [['load food 4', 'offer yes'], ['offer yes', 'load food 4']].map((order) => {
    const run = at('garden', 'water soil')
    Object.assign(run.stores, { food: 0, energy: 0, materials: 15 })
    return go(run, ...order)
  })
  assert.deepEqual(both.map((run) => [view(run).stop!.loads, view(run).stop!.allLoads, run.stores]), Array(2).fill([1, 5, { food: 20, energy: 0, materials: 0 }]), 'nobody wins anything by loading first')
  const maps = go(fill(learn(at('garden', 'water soil gravity'), 'landing-maps')), 'offer yes')
  assert.deepEqual([view(maps).stop!.deaths, view(maps).stop!.kills, view(maps).stop!.maps], [0, [], 4], 'then the maps go around the gravity')
})

// ------------------------------------------------------------------------------------------------ messages
test('a first campaign: messages come at once, slow down at stops 4 and 5, and each step is announced. The launch is stop 1', () => {
  const run = start([], {}, 'first'), slow = (stop: number) => (stop < N.firstSlowStop ? 0 : stop < N.firstFullStop ? N.firstSlow : N.delay)
  assert.deepEqual([slow(1), slow(3), slow(4), slow(5)], [0, 0, 1, 2])
  for (let stop = 1; stop <= N.worlds + 1; stop++) while (!run.over && run.stop === stop - 1) {
    assert.deepEqual([view(run).delay, view(run).travel], [slow(stop), Math.max(1, slow(stop))], `stop ${stop}, turn ${run.turn}`)
    if (stop > 1 && run.atStop) assert.deepEqual(flights(go(fill(run), 'home hold')).at(-1), [Math.max(1, slow(stop)), N.containerSteps])
    next(run)
  }
  assert.deepEqual(letters(run, 'slower').map((m) => [m.arrives, m.delay]), [[1 + 3 * PACE, N.firstSlow], [1 + 4 * PACE, N.delay]])
  const later = start()
  while (!later.over) { assert.deepEqual([view(later).delay, view(later).travel], [N.delay, N.delay]); next(later) }
  assert.equal(letters(later, 'slower').length, 0)
})

test('two bounds that the numbers of today never reach: a room costs at least 2, and the freighter is never sooner than a container', (t) => {
  const { workshop } = N, { turns } = O.freighter
  t.after(() => { N.workshop = workshop; O.freighter.turns = turns })
  N.workshop = 99
  O.freighter.turns = 1
  const run = go(fill(at('freighter', ALL)), 'offer yes'), p = price(run, 1, 2, 'farm')
  assert.deepEqual([cost(run), (p as { cost: number }).cost, flights(run)], [N.cheapest, 2 * N.cheapest, [[N.delay, O.freighter.steps]]])
})

test('two rules that the numbers of today hide: past the black hole it can get worse twice on one turn, and two children need two free beds', (t) => {
  const { worseEvery } = N, { crews } = O.valley
  t.after(() => { N.worseEvery = worseEvery; O.valley.crews = crews })
  const past = decide(calmly(start([], { holes: [1] }), 2))
  N.worseEvery = 1
  past.need = -1
  assert.equal(next(past).need, -1 + N.holeTime)
  N.worseEvery = worseEvery
  O.valley.crews = 2
  const run = at('valley'), { beds } = view(run)
  run.crews = beds - 1
  refused(run, 'offer yes', /free bed/)
  run.crews = beds - 2
  assert.equal(go(run, 'offer yes').crews, beds)
})

test('before you pick a route, you see which colonies will be ready when you land there, and not those that are ready already', () => {
  const run = calmly(go(calmly(go(calmly(start([], { flights: [5, 4, 5, 4, 5, 4] })), 'leave 2')), 'leave 2')) // left on turns 6 and 10, and now it is turn 15
  const ready = () => view(run).stop!.next!.map((w) => w.ready)
  assert.deepEqual([run.turn, ready()], [15, [['Left 1'], ['Left 1']]])
  calmly(run)
  assert.deepEqual([run.turn, first(run).ready, ready()], [19, true, [['Left 2'], ['Left 2']]])
  go(run, 'ask 2')
  assert.deepEqual(ready(), [[], []], 'who has sent everything is never ready again')
})

test('what a colony writes: how many live, what it thinks when you ask it, thanks for your help, and the last letter after a hurry that killed it. Each comes 3 turns later', () => {
  const ready = N.readyAfter, news = N.colonyNews
  const all: [string, [number, string][], [Message['type'], number][]][] = [ // the flaws, what you do and how many turns later, and which letters come
    ['', [[0, 'leave 2']], [['colony', 0]]],
    ['soil', [[0, 'leave 1']], [['colony', 0]]], // nobody has hurried them
    ['', [[0, 'leave 1'], [1, 'ask 1']], [['colony', 0], ['lost', 1]]],
    ['', [[0, 'leave 1'], [4, 'ask 1']], [['colony', 0], ['lost', 4]]],
    ['', [[0, 'leave 2'], [0, 'ask 1']], [['colony', 0], ['sent', 0]]],
    ['', [[0, 'leave 2'], [2, 'ask 1']], [['colony', 0], ['sent', 2]]],
    ['', [[0, 'leave 2'], [ready, 'ask 1']], [['colony', 0], ['sent', ready]]],
    ['', [[0, 'leave 1'], [ready, 'ask 1']], [['colony', 0], ['sent', ready]]], // it was ready, so the delivery kills nobody
    ['', [[0, 'leave 1'], [0, 'help 1 food']], [['colony', 0], ['mended', 0]]],
    ['', [[0, 'leave 1'], [5, 'help 1 container']], [['colony', 0], ['mended', 5]]],
    ['', [[0, 'leave 1'], [14, 'ask 1'], [15, 'help 1 food']], [['colony', 0], ['mended', 15]]], // helped before the letter came
    ['', [[0, 'leave 1'], [12, 'ask 1'], [15, 'help 1 food']], [['colony', 0], ['sent', 12], ['mended', 15]]], // the letter was there already
  ]
  for (const [flaws, does, writes] of all) {
    const run = onward(start([flaws])), turn = run.turn, text = does.map((x) => x.join(': ')).join(', ')
    for (const [wait, command] of does) go(rich(calmUntil(run, turn + wait)), command)
    while (run.stop < 6) { run.need = 0; next(run) } // nothing comes twice
    const came = run.news.filter((m) => 'name' in m && m.type !== 'thanks')
    assert.deepEqual(came.map((m) => [m.type, m.sent - turn, m.arrives - m.sent]), writes.map(([type, wait]) => [type, wait, news]), text)
    assert.ok(came.every((m) => 'name' in m && m.name === 'Left 1'))
    for (const m of letters(run, 'sent')) assert.equal(m.hurried, m.sent < turn + ready, `${text}: they know whether it was a hurry`)
  }
})

test('a colony says how many lived on the day you left it, whatever has happened since', () => {
  const run = go(onward(start(['soil'])), 'leave 3'), { turn } = run
  go(next(run), 'ask 1') // it is struggling from now on
  calmUntil(run, turn + N.colonyNews)
  assert.deepEqual(letters(run, 'colony').map((m) => [m.left, m.natives, m.alive, m.state]), [[3, 0, 2, 'strong']])
  const dead = calmUntil(go(onward(start(['soil'])), 'leave 1'), turn + N.colonyNews)
  assert.deepEqual(letters(dead, 'colony').map((m) => [m.alive, m.state]), [[0, 'dead']])
})

test('two colonies: help for one of them does not keep the letter of the other one from you', () => {
  const run = go(rich(calmly(go(onward(start()), 'leave 2'))), 'leave 1', 'ask 1', 'help 2 food'), { turn } = run
  calmUntil(run, turn + N.colonyNews)
  assert.deepEqual([letters(run, 'sent').map((m) => m.name), letters(run, 'mended').map((m) => m.name)], [['Left 1'], ['Left 2']])
})

test('if Earth takes a delivery, the office says so at once. The colony writes nothing about it, unless it was the end of it', () => {
  for (const [crews, last] of [[2, false], [1, true]] as const) {
    const run = go(onward(start()), `leave ${crews}`)
    run.need = WORST
    const { turn } = onward(run)
    assert.deepEqual([letters(run, 'taken').map((m) => [m.sent, m.arrives, m.state]), first(run).alive], [[[turn, turn, last ? 'dead' : 'struggling']], last ? 0 : 2])
    calmUntil(run, turn + N.colonyNews)
    assert.deepEqual([letters(run, 'sent'), letters(run, 'lost').map((m) => [m.name, m.sent])], [[], last ? [['Left 1', turn]] : []])
  }
})

test('the people of an offer write 3 turns after your answer, but not if a colony comes out of it, because that writes itself, and not if nothing has changed', () => {
  const colony = ['village yes', 'settlers no'], nothing = ['mine no', 'freighter no', 'garden no']
  for (const offer of OFFERS) for (const answer of ['yes', 'no'] as const) {
    const run = go(fill(at(offer)), `offer ${answer}`), { turn } = run, what = `${offer} ${answer}`, both = () => [letters(run, 'echo').filter((m) => m.name === 'Left 2').map((m) => [m.offer, m.answer, m.sent, m.arrives]), letters(run, 'colony').length]
    calmUntil(run, turn + N.colonyNews - 1)
    assert.deepEqual(both(), [[], 0], what)
    calmly(run, 2)
    assert.deepEqual(both(), [[...colony, ...nothing].includes(what) ? [] : [[offer, answer, turn, turn + N.colonyNews]], colony.includes(what) ? 1 : 0], what)
  }
  const silent = calmly(go(at('freighter'), 'load food 2', 'leave 2')) // too few supplies are left for a Yes, and a No changes nothing, so it needs no answer
  assert.deepEqual([letters(silent, 'echo'), letters(silent, 'colony').length], [[], 1])
})

test('the teacher writes when children are lost and when something has arrived, and the letter is as old as every message', () => {
  for (const begin of ['first', 'full'] as const) {
    const run = go(fill(onward(start([], {}, begin))), 'home hold'), wait = begin === 'full' ? N.delay : 0, lands = run.turn + Math.max(1, wait), { turn } = run
    run.need = 3
    onward(run)
    const step = run.need
    assert.deepEqual(letters(run, 'fed').map((m) => [m.sent, m.arrives, m.steps]), [[lands, lands + wait, 1]])
    calmUntil(run, run.turn + wait)
    assert.deepEqual(letters(run, 'home').map((m) => [m.sent, m.arrives, m.step, m.lost, m.left]), [[turn + PACE, turn + PACE + wait, step, N.lost[step], N.children - N.lost[step]]])
  }
  const run = go(fill(at('sleepers', 'soil')), 'offer no', 'leave 3', 'ask 1', 'home hold')
  until(run, run.turn + 2 * N.delay)
  assert.deepEqual(letters(run, 'fed').map((m) => [m.what, m.of, m.steps]), [['offer', undefined, O.sleepers.steps], ['colony', 'Left 2', N.sends.strong], ['container', undefined, N.containerSteps]])
})

test('of letters that are equally old, the first one from a colony comes first, and older ones come before it', () => {
  const run = go(onward(start([], { offers: ['wreck'] })), 'leave 2'), turn = 1 + 2 * PACE
  rich(calmUntil(run, turn))
  go(run, 'offer yes', 'leave 1', 'ask 1', 'help 2 food')
  calmUntil(run, turn + N.colonyNews)
  const came = run.news.filter((m) => m.arrives === run.turn).map((m) => [m.type, 'name' in m ? m.name : '', m.sent])
  assert.deepEqual(came.slice(0, 4), [['colony', 'Left 2', turn], ['echo', 'Left 2', turn], ['sent', 'Left 1', turn], ['mended', 'Left 2', turn]], 'the others keep the order in which they were written')
  assert.deepEqual(came.slice(4).map((x) => x[0]), run.turn === turn + 3 ? came.slice(4).map((x) => x[0]) : [])
  assert.ok(came.every((x, i) => !i || x[2] >= came[i - 1][2]))
})

test('if two turns pass outside at once, the oldest letter still comes first, also if a younger one was due one turn sooner', () => {
  const run = go(onward(start([], { holes: [1] })), 'leave 2'), gift = run.outside + N.thanksAfter // it is due in the middle of a turn past the black hole
  go(rich(calmly(run)), 'home container')
  while (run.outside < gift) { run.need = 0; next(run) }
  assert.deepEqual([run.ticks, run.outside], [N.holeTime, gift + 1])
  assert.deepEqual(run.news.filter((m) => m.arrives === run.turn).map((m) => [m.type, run.outside - m.out]).slice(0, 2), [['fed', N.delay], ['thanks', 1]])
})

test('the mail comes oldest first, never too early, and at the edge you hear everything', () => {
  for (let seed = 0; seed < 40; seed++) {
    const run = newRun(seed, seed % 2 ? 'full' : 'first')
    while (!run.over) {
      const known = run.news.length
      if (run.stop === 3 && run.atStop && run.crews > 3 && !view(run).stop!.offer?.asks) go(run, 'leave 2')
      if (run.colonies.length && view(run).stop?.last) attempt(run, 'ask 1')
      if (run.colonies.length && view(run).flight && !view(run).flight!.world && view(run).flight!.left === N.delay) attempt(run, 'ask 1') // what they think of it would arrive after the end
      next(run)
      const fresh = run.news.slice(known)
      for (const m of fresh) assert.ok(m.arrives === run.turn && m.sent <= m.arrives && (run.over || (m.due > run.outside - run.ticks && m.due <= run.outside)))
      assert.deepEqual(fresh.map((m) => m.out), fresh.map((m) => m.out).sort((a, b) => a - b))
      assert.ok(run.mail.every((m) => m.due > run.outside))
    }
    assert.deepEqual(run.mail, [])
    if (run.colonies[0]?.sent && !run.colonies[0].sent.taken) assert.equal(letters(run, 'sent').length + letters(run, 'lost').length, 1)
  }
})

test('every letter has words, nobody says a thing twice in a run, and no text calls a sun a star', () => {
  const texts = new Set<string>(), seen = new Set<string>()
  for (let seed = 0; seed < 60; seed++) {
    const run = newRun(seed, seed % 3 ? 'full' : 'first'), d = dice(seed, 'letters'), said: string[] = []
    while (!run.over) {
      for (let i = 0; i < 8; i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      if (run.atStop) for (const text of sight(view(run)).split(/(?<=[.!?]) /)) texts.add(text)
      if (seed % 4) next(run)
      else act(decide(run), 'end') // some of them are hungry and sit in the dark
      for (const m of view(run).over === 'lost' ? [] : run.news.filter((x) => x.arrives === run.turn)) {
        const t = tell(view(run), m)
        assert.ok(t.text && t.age >= 0 && !/undefined|NaN|WORLD|null/.test(t.from + t.text + t.gain), JSON.stringify(t))
        texts.add(t.text)
        seen.add(m.type)
        if (['world', 'home'].includes(t.who)) said.push(t.text)
      }
    }
    assert.equal(new Set(said).size, said.length, `seed ${seed}: ${said.filter((x, i) => said.indexOf(x) < i)}`)
    const v = view(run)
    for (const text of [lastLetter(v), lastWord(v), verdict(v), nextTime(v) ?? '', ...SIDES.map((x) => review(v, x))]) assert.ok(!/undefined|NaN/.test(text), text)
    for (const text of [lastLetter(v), lastWord(v)]) texts.add(text)
  }
  for (const text of [...texts, ...Object.values(SUN).flatMap((x) => [x.name, x.good, x.bad, ...x.sights]), ...Object.values(LEARNED)]) assert.ok(!/\bstars?\b/i.test(text), text)
  for (const type of ['home', 'fed', 'taken', 'colony', 'thanks', 'mended', 'sent', 'echo', 'lost', 'slower', 'ready', 'born', 'hungry', 'dark']) assert.ok(seen.has(type), `${type}: ${[...seen]}`)
})

test('what kills on a world, in one sentence', () => {
  const say = (flaws: string, sun: Sun = PLAIN, ...keys: string[]) => { const run = onward(learn(start([flaws], { suns: [[sun, sun]] }), ...keys)), s = view(run).stop!; return dangerLine(s.world.traits, s) }
  assert.equal(say(''), 'There is no danger here. Everybody you leave lives.')
  assert.equal(say('air'), 'Only the air is bad, and your domes keep it out. Everybody you leave lives.')
  assert.equal(say('soil air'), 'The soil kills one crew that you leave here. The air is bad too, but your domes keep it out.')
  assert.equal(say('soil gravity', 'dead'), 'The soil, gravity and rays of the sun kill 3 crews that you leave here.')
  assert.equal(say('', 'dead'), 'The rays of the sun kill one crew that you leave here.')
  assert.equal(say('', 'dead', 'landing-maps'), 'Nothing kills here. Your maps lead them around the rays of the sun. Everybody you leave lives.')
  assert.equal(say('soil gravity', PLAIN, 'landing-maps'), 'The gravity kills one crew that you leave here. Your maps lead them around the soil.')
  assert.equal(dangerLine(bad('soil water')), 'The water and soil kill 2 crews that you leave here.')
})

// ------------------------------------------------------------------------------------------------ the end
test('the stars of the three sides, just below and on each border', () => {
  assert.deepEqual([N.stars, N.points], [{ class: [12, 18, 23], worlds: [2, 4, 7], ship: [8, 12, 16] }, [2, 1]])
  const run = go(onward(start()), 'leave 1'), stars = (side: Side) => result(run)[side].stars, [one] = run.colonies
  for (const i of [0, 1, 2]) for (const enough of [0, 1]) {
    run.children = N.stars.class[i] - 1 + enough
    run.crews = N.stars.ship[i] - 1 + enough
    const points = N.stars.worlds[i] - 1 + enough, strong = Math.floor(points / 2), states: State[] = ['dead', ...Array(strong).fill('strong'), ...Array(points - 2 * strong).fill('struggling')]
    run.colonies = states.map((state) => ({ ...one, state }))
    assert.deepEqual([stars('class'), stars('ship'), stars('worlds')], [i + enough, i + enough, i + enough])
    assert.equal(result(run).worlds.count, points)
  }
})

test('the run ends at the edge, one flight after the sixth world, and takes no commands any more', () => {
  const run = calmly(start(), N.worlds)
  assert.equal(run.over, false)
  onward(go(run, 'leave 1'))
  const v = view(run)
  assert.deepEqual([v.over, v.turn, v.stop, v.flight, run.counts.length, v.places.length], ['time', 1 + N.worlds * PACE + N.flight.edge, null, null, N.worlds + 1, N.worlds + 2])
  assert.deepEqual([v.land, v.places.at(-1)!.turn, v.home.ahead, v.short, v.coming], [v.turn, v.turn, { turn: v.turn, step: v.home.step, stored: 0, lost: 0, takes: null }, { food: null, energy: null }, []], 'nothing comes after the end')
  assert.deepEqual(v.sides.class, { count: run.children, stars: N.stars.class.filter((x) => run.children >= x).length })
  for (const c of ['end', 'load food', 'drop food 1', 'open food', 'build 2,1 farm', 'crew 2,0 off', 'leave 1', 'home hold', 'ask 1', 'help 1 food', 'improve tall-farms', 'offer no', 'route left']) refused(rich(run), c, /This run is over/)
})

test('if nobody is left aboard, the run ends on that turn, and no side gets a star', () => {
  const run = go(onward(go(onward(start()), 'leave 4')), 'leave 6', 'route left')
  run.crews = 1
  run.hexes.forEach((h) => { h.crew = h.module === 'lab' })
  assert.ok(view(run).sides.class.stars && view(run).sides.worlds.stars)
  run.hungry = N.freeHungry
  run.stores.food = 0
  const { turn, knowledge } = run
  act(run, 'end')
  const v = view(run)
  assert.deepEqual([v.over, v.turn, v.crews, run.knowledge], ['lost', turn, 0, knowledge])
  assert.deepEqual([v.sides.class.stars, v.sides.worlds.stars, v.sides.ship.stars], [0, 0, 0])
  refused(run, 'end', /over/)
  assert.equal(lastWord(run), '')
})

test('the message without a name knows one thing that you did. The first case that fits is the one, and in the next run it says it in another way', () => {
  const end = (run: Run) => { while (!run.over) { run.need = Math.min(run.need, 3); next(run) } return run }, lose = (run: Run) => { run.need = 4; onward(run); return run }
  const offers = (offer: Offer, say: string) => go(fill(at(offer, 'water soil', { offers: [offer] })), `offer ${say}`)
  const all: [string, () => Run, string?][] = [
    ['garden', () => end(offers('garden', 'yes'))], ['gone', () => end(next(go(next(go(offers('sleepers', 'no'), 'leave 3')), 'ask 1'))), ' 2'], ['sleepers', () => end(offers('sleepers', 'no'))], ['books', () => end(offers('station', 'yes'))],
    ['hole', () => end(start([], { holes: [1] }))], ['class', () => { const run = start(); while (!run.over) { run.need = 0; next(run) } return run }],
    ['lives', () => end(go(lose(start()), 'leave 2')), 'Left 1'], ['nobody', () => end(lose(start()))],
  ]
  const said = new Set<string>()
  for (const [about, make, name = ''] of all) {
    const run = make()
    let was: string[] = []
    for (let i = 0; i < 12; i++) {
      remember(was)
      run.seed = i
      const text = lastWord(run), now = spoken().filter((x) => x.startsWith('voice'))
      assert.ok(now.length === 1 && now[0].startsWith(`voice ${about} `) && !was.includes(now[0]), `${about}: ${now}, after ${was}`)
      assert.ok(text.includes(name) && text === lastWord(run), text)
      said.add(text)
      was = now
    }
  }
  remember([])
  assert.equal(said.size, 3 * all.length, [...said].join(' | '))
  assert.equal(lastWord(start()), '', 'not before the edge')
})

// ------------------------------------------------------------------------------------------------ commands
test('refused commands change nothing, and each says why in a full sentence', () => {
  const run = go(start(), `drop materials ${N.materials - CHEAP + 1}`)
  const all: [string, RegExp][] = [
    ['end', /next world first/], ['route up', /left or right/], ['leave 1', /on Earth/], ['home hold', /on Earth/], ['home container', /on Earth/], ['home', /container or hold/], ['ask 1', /no colony yet/], ['help 1 food', /no colony yet/],
    ['offer yes', /Nobody offers/], ['offer maybe', /yes or no/], ['load food 9', /supplies are left/], ['load food 0', /how many/], ['load gold', /food, energy or materials/], ['open food', /no sealed container/], ['drop food 16', /You have 15/], ['drop food 0', /how much/],
    ['crew 3,1 on', /need a crew/], ['crew 2,1 on', /need a crew/], ['crew 9,9 on', /need a crew/], ['crew 2,0 on', /works here already/], ['crew 2,0', /on or off/], ['crew here on', /which room/], ['build 2,1 farm', /costs/], ['improve tall-farms', /costs 8/], ['dance', /do not know/], ['', /do not know/], ['focus grow', /do not know/],
  ]
  for (const [command, why] of all) refused(run, command, why)
  for (const c of ['end', 'build 2,1 farm', 'crew 2,0 off', 'load food 1', 'drop food 1', 'open food', 'leave 1', 'home hold', 'ask 1', 'help 1 food', 'improve tall-farms', 'offer yes', 'route left']) refused(run, `${c} 1`, new RegExp(`too long.*"${c}"`))
  go(run, 'route left', 'end')
  run.containers = 1
  for (const c of ['load food', 'leave 1', 'route left', 'offer no']) refused(run, c, /Wait until you land/)
  for (const c of ['home hold', 'home container']) refused(run, c, /only from a world/)
  act(run, 'crew 2,0 off')
  refused(run, 'crew 2,0 off', /Nobody works/)
  run.crews = 6 // all of them have work now
  refused(run, 'crew 2,0 on', /Every crew has work/)
  refused(go(fill(structuredClone(run)), 'build 2,0 lab'), 'crew 2,0 on', /still building here. A free crew starts by itself/)
  act(fill(run), 'build 2,0 homes')
  refused(run, 'crew 2,0 on', /still building here.$/) // nobody works in homes
  onward(run).stores.materials = 0
  go(run, `load food ${run.loads - 1}`)
  refused(run, 'load food 2', /Only 1 supply is left/)
  act(run, 'load food')
  refused(run, 'load food', /No supplies are left/)
  go(run, 'leave 1')
  for (const c of ['ask', 'ask 0', 'ask 2', 'help', 'help 2 food']) refused(run, c, /which colony/)
  for (const c of ['help 1', 'help 1 gold', 'help 1 hold']) refused(run, c, /food, energy, materials or container/)
})

test('capitals and spaces do not matter, also not around the comma of a room', () => {
  for (const [typed, meant] of [['  BUILD 2, 1   Farm ', 'build 2,1 farm'], ['crew 2 , -1 off', 'crew 2,-1 off'], ['Load  FOOD', 'load food']]) {
    const run = go(start(), typed)
    assert.deepEqual([run, run.commands], [go(start(), meant), [meant]], typed)
  }
  refused(start(), 'build 2 1 farm', /too long/)
})

test('in flight you can do all that needs no world: build, move crews, improve, open a container, throw stores away and ask', () => {
  const run = fill(next(go(onward(go(onward(start()), 'leave 1')), 'leave 2')), 10)
  Object.assign(run, { containers: 1, knowledge: 8 })
  go(run, 'build 2,1 farm', 'crew 2,0 off', 'drop food 4', 'open energy', 'ask 1', 'ask 2', 'improve clear-line')
  assert.deepEqual([run.stores, run.containers, run.jobs.length, hexAt(run, 2, 0)!.crew, run.learned], [{ food: 6, energy: 10 + N.container, materials: 10 - CHEAP }, 0, 1, false, ['clear-line']])
  assert.deepEqual(flights(run), [[N.delay, N.sends.struggling], [N.delay, N.sends.wanted]])
})

test('trying a command on the page does not touch the run, and tells nobody what the next turn or a better telescope would show', () => {
  const run = Object.assign(fill(onward(start())), { knowledge: 20 }), before = structuredClone(run)
  assert.equal((tryOut(run, 'leave 2', 'ask 1') as View).colonies[0].state, 'struggling')
  assert.match(tryOut(run, 'leave 2', 'ask 7') as string, /which colony/)
  assert.equal((tryOut(run, 'improve tall-farms') as View).year.made.food, 2 * N.farm + 2)
  for (const last of ['end', ' END ', 'improve big-mirror', 'improve  BIG-mirror']) assert.equal(typeof tryOut(run, 'route left', last), 'string', last)
  assert.deepEqual(run, before)
})

test('undo takes back one step of every kind, but not the end of a turn and not what a better telescope has shown', () => {
  const run = newRun(1, 'full', way([], { offers: ['wreck', 'mine'] }))
  const on = (...commands: string[]) => {
    for (const c of commands) {
      const before = structuredClone(run)
      act(run, c)
      assert.deepEqual(undo(run), before, c)
    }
  }
  assert.equal(undo(run), null, 'nothing has happened yet')
  on('load energy 3', 'drop food 2', 'crew 2,0 off', 'crew 2,0 on', 'build 2,1 farm', 'route right', 'route left')
  while (run.stop < 1) { act(run, 'end'); assert.equal(undo(run), null) }
  on('load food 3', 'improve tall-farms', 'leave 1', 'help 1 food', 'route left')
  while (run.stop < 2) { act(run, 'end'); assert.equal(undo(run), null) }
  on('offer no', 'open food', 'home container', 'leave 2', 'ask 2', 'load food 1', 'improve clear-line')
  const learned = (ship: Setup['ship']) => { const run = start([], { ship }); while (run.knowledge < 8) act(decide(run), 'end'); return run }, other = learned('known'), blind = learned('full'), before = structuredClone(blind)
  assert.equal(undo(go(other, 'improve big-mirror')), null)
  act(other, 'crew 2,0 off')
  assert.equal(undo(undo(other)!), null, 'also not after something else')
  assert.deepEqual(undo(go(blind, 'improve big-mirror')), before, 'without a telescope it has shown nothing')
})

// ------------------------------------------------------------------------------------------------ fly on
const REASONS: [string, RegExp][] = [['land', /^you reach/], ['over', /run is over/], ['build', /build again/], ['crew', /a room waits/], ['food', /food/], ['energy', /energy/], ['ask', /last moment/], ['starved', /crew has starved/], ['teacher', /teacher/], ['ready', /delivery ready/], ['learn', /enough knowledge/], ['gift', /container has come/]]
/** The reasons in this sentence, in one word each: the most urgent one, and then the last moment to ask. */
const kinds = (why: string) => why.split(/, and (?=this is the last moment)/).map((x) => REASONS.find(([, is]) => is.test(x))?.[0] ?? x)
/** Fly to the next world with these stores, and nobody does anything on the way: the turn of every stop, and its reasons in one word each. */
function stops(run: Run, stores: Partial<Run['stores']> = {}): [number, string][] {
  Object.assign(decide(run).stores, { food: 40, energy: 20, materials: 0, ...stores })
  const out: [number, string][] = [], { stop } = run
  while (run.stop === stop) { const why = flyOn(run); out.push([run.turn, kinds(why).join(' and ')]) }
  return out
}
/** So much of this store that nothing of it is left when that turn begins, if nothing changes. */
const lasts = (run: Run, store: 'food' | 'energy', turn: number) => ({ [store]: -view(run).year[store] * (turn - run.turn) })
/** Nobody learns anything, so no improvement is a reason to stop. */
const dull = (run: Run) => Object.assign(run, { knowledge: -999 })
/** The flight from Earth, with a sealed container aboard or without one. */
const leaving = (containers = 0, flight = PACE) => Object.assign(dull(start([], { flights: [flight] })), { containers })

test('a store that is empty now and one that is empty next turn are not the same words', () => {
  for (const store of ['food', 'energy'] as const) {
    const run = go(leaving(), 'route left', 'end'), less = -view(run).year[store], says = (have: number) => { run.stores[store] = have; return inWords(run, [store]) }
    assert.ok(less > 0)
    assert.deepEqual([less - 1, less, 2 * less - 1, 2 * less].map(says), [`there is not enough ${store} for this turn`, `${store} runs out next turn`, `${store} runs out next turn`, ''])
  }
})

test('a quiet flight costs one key: it stops when you land, and at the edge the run is over', () => {
  const run = dull(start())
  for (let stop = 1; stop <= N.worlds + 1; stop++) {
    run.need = -N.storedSteps // nobody is lost
    const { land } = view(decide(run))
    assert.deepEqual(stops(run), [[land, stop > N.worlds ? 'over' : 'land']])
  }
})

test('a flight stops when a job is done and you can pay for the next room, but not if you cannot', () => {
  for (const [what, places] of [['homes', 1], ['homes', 0], ['hull', 1]] as const) for (const enough of [true, false]) {
    const run = go(fill(leaving()), `build ${what === 'hull' || places ? '0,1' : '2,1'} ${what}`), { done } = run.jobs[0], room = places ? CHEAP : CHEAP + HULL - N.workshop // no hex is empty, so the next room needs a new one
    assert.deepEqual(stops(run, { food: 30, energy: 15, materials: enough ? room : room - 1 }), [...(enough ? [[done, 'build']] : []), [6, 'land']], `${what}, ${places} empty: ${enough}`)
  }
})

test('a flight stops when a room is ready or a crew has grown up, and now a free crew could start in a room that has none', () => {
  const all: [string, number, string[], [number, string][]][] = [ // the crews aboard, and what you do before you leave
    ['the homes are ready, and the workshop waits for one of the free crews', N.crews, ['build 2,1 homes', 'crew 2,-1 off'], [[3, 'crew'], [7, 'crew']]],
    ['the homes are ready, but every room has its crew', N.crews, ['build 2,1 homes'], []],
    ['the homes are ready and the workshop waits, but nobody is free before one grows up', 6, ['build 2,1 homes'], [[7, 'crew']]],
    ['the new farm has none, and nobody is free before one grows up', 7, ['build 2,1 farm'], [[7, 'crew']]],
    ['the new farm takes a free crew by itself', N.crews, ['build 2,1 farm'], []],
    ['the new farm takes one by itself, and there is one more for the workshop', N.crews, ['build 2,1 farm', 'crew 2,-1 off'], [[3, 'crew'], [7, 'crew']]],
    ['a crew has grown up, and the workshop waits for it', 6, [], [[7, 'crew']]],
    ['a crew has grown up, but every room has its crew', 7, [], []],
    ['the workshop waits and crews are free: that is nothing new until the next one has grown up', N.crews, ['crew 2,-1 off'], [[7, 'crew']]],
  ] // the clock is full at the end of turn 6
  for (const [text, crews, commands, when] of all) {
    const run = fill(leaving(0, 7))
    run.crews = crews
    if (crews < 7) hexAt(run, 2, -1)!.crew = false
    assert.deepEqual(stops(go(run, ...commands), { energy: 20 }), [...when, [8, 'land']], text)
  }
})

test('a flight stops when you can pay for an improvement that helps, and for the same one again only after you have bought something', () => {
  const [two, three] = [2, 3].map((level) => N.tree.find((x) => (level === 2) === (x.level === 2))!.price), when = (from: number, price: number) => from + Math.ceil(price / N.lab)
  assert.deepEqual(stops(start([], { flights: [8] })), [[when(1, two), 'learn'], [9, 'land']], 'once, and not for each price of level 2, one turn after the other. Level 3 needs level 2 first')
  const from = (...learned: string[]) => { const run = start([], { flights: [40] }); Object.assign(run, { learned }); Object.assign(decide(run).stores, { food: 90, energy: 90, materials: 0 }); return run }, says = 'you have enough knowledge for an improvement'
  /** Fly on, buy these at the next stops, one at each, and then nothing more: the turns of all stops. */
  const buys = (run: Run, ...keys: string[]) => { const all: number[] = []; for (let why = flyOn(run); !run.atStop; why = flyOn(run)) if (why === says) { all.push(run.turn); if (keys.length) { const key = keys.shift()!; if (key) act(run, `improve ${key}`) } } return all }
  const at = when(1, two), then = when(1, three)
  assert.deepEqual(buys(from()), [at], 'whoever buys nothing hears it once')
  assert.deepEqual(buys(from(), 'clear-line'), [at, when(at, two), when(at, three)], 'the knowledge is gone, so level 2 is new again, and then the first one of level 3. After that nothing')
  assert.deepEqual(buys(from('clear-line', 'tall-farms')), [at, then], 'level 2, and level 3')
  assert.deepEqual(buys(from('clear-line', 'tall-farms'), '', 'radio-school'), [at, then, when(then, three)], 'who has bought one of level 3 has passed over the cheaper ones')
  assert.deepEqual(buys(from('clear-line'), '', 'radio-school'), [at, then, when(then, two)], 'but if nothing else is left, they are new again')
})

test('a flight stops for a container that comes on the way, if your people can start a room only with what is in it', () => {
  const due = 1 + PACE + N.thanksAfter, fly = (materials: number, sealed = 0) => { const run = dull(calmly(go(onward(start([], { flights: [5, 5, 9] })), 'leave 2'))); run.need = -2; run.containers = sealed; Object.assign(decide(run).stores, { food: 30, energy: 15, materials }); return run }
  const run = fly(0)
  assert.deepEqual([flyOn(run), run.turn], ['a container has come, and its materials pay for a room', due])
  assert.ok(run.containers === N.thanks && !canStart(run).length)
  act(run, 'open materials')
  assert.ok(canStart(run).length && !inWords(run, ['gift']), 'now they can, and the reason is gone')
  for (const [text, other] of [['there was a container aboard before, so nothing is new', fly(0, 1)], ['they could start one without it', fly(20)]] as const) assert.notEqual((flyOn(other), other.turn), due, text)
})

test('no flight stops for an improvement that changes nothing any more', () => {
  const tells = (stop: number, learned: string[], knowledge: number, drift = 0) => {
    const run = fill(calmly(start([], { flights: [6, 6, 6, 6, 6, 6] }), stop))
    Object.assign(run, { learned, payable: {}, knowledge: -999, drift })
    decide(run)
    act(run, 'end')
    run.knowledge = knowledge - view(run).knowledge.each
    const was = view(run)
    assert.ok(was.knowledge.each > 0 && was.tree.every((x) => x.problem), 'nothing can be paid for one turn before')
    act(run, 'end')
    assert.ok(view(run).tree.some((x) => !x.problem), `${knowledge} knowledge are enough for something`)
    return reasons(run, was).includes('learn')
  }
  const rest = (...but: string[]) => N.tree.filter((x) => !but.includes(x.key)).map((x) => x.key), price = (key: string) => N.tree.find((x) => x.key === key)!.price
  assert.deepEqual([N.worlds - 1, N.worlds].map((stop) => tells(stop, rest('good-advice', 'radio-school'), price('good-advice'))), [true, false], 'after the last world nothing is worth a stop')
  assert.deepEqual([N.worlds - 2, N.worlds - 1].map((stop) => tells(stop, rest('big-mirror', 'survey-probes', 'landing-maps'), price('big-mirror'))), [true, false], 'on the way to the last world there is no other world to look at')
  assert.deepEqual([0, N.flight.edge - N.flight.min].map((drift) => tells(N.worlds - 1, rest('ion-engines', 'star-engines', 'cold-engines'), price('ion-engines'), drift)), [true, false], 'the last flight cannot get any shorter')
})

test('a flight stops when a colony has become ready that has sent nothing yet, and what it sends now reaches Earth before the end', () => {
  const run = dull(calmly(go(onward(start([], { flights: [5, 5, 9] })), 'leave 2'))), due = 1 + PACE + N.readyAfter
  run.need = -2
  assert.deepEqual(stops(run), [[1 + PACE + N.thanksAfter, 'gift'], [due, 'ready'], [1 + 2 * PACE + 9, 'land']])
  for (const sent of [true, false]) for (const [flights, tells] of [[[5, 5, 5, 5, 3, 9], true], [[5, 5, 5, 5, 5, 3], false]] as const) { // left on world 4 at turn 21, ready on turn 33. World 6 is on turn 33, or on turn 29 and the edge on 32
    const run = dull(go(calmly(start([], { flights: [...flights] }), 4), 'leave 2', ...(sent ? ['ask 1'] : [])))
    const all: string[] = []
    while (!run.over) { run.need = -2; all.push(...stops(run).map(([turn, why]) => `${turn} ${why}`)) }
    assert.equal(all.some((x) => x.includes('ready')), false, `${flights}, ${sent}: ${all}, ${tells}`) // on the turn on which you land you see it anyway
  }
  const late = dull(go(calmly(start(), N.worlds), 'leave 2'))
  Object.assign(late.colonies[0], { out: late.outside - N.readyAfter + 2 }) // ready one turn before the edge
  late.need = -2
  assert.deepEqual(stops(late), [[late.turn, 'over']], 'too late')
  const just = dull(go(calmly(start(), N.worlds), 'leave 2'))
  Object.assign(just.colonies[0], { out: just.outside - N.readyAfter + 1 })
  just.need = -2
  const { turn } = just
  assert.deepEqual(stops(just), [[turn + 1, 'ready'], [turn + 3, 'over']], 'it still arrives in time')
})

test('a flight stops one turn before food or energy runs out, if you have a sealed container, and only once for the same shortage', () => {
  for (const store of ['food', 'energy'] as const) for (const ends of [3, 4, 5]) {
    const run = leaving(1), all = stops(run, lasts(run, store, ends))
    const starves = store === 'food' && ends + N.freeHungry < 6 ? [[ends + N.freeHungry, 'food']] : [] // that is worse, and it says so again
    assert.deepEqual(all, [[ends - 1, store], ...starves, [6, 'land']], `${store} for ${ends - 1} turns`)
  }
  const both = leaving(1)
  assert.deepEqual(stops(both, { ...lasts(both, 'food', 4), ...lasts(both, 'energy', 5) }), [[3, 'food'], [4, 'energy'], [6, 'land']], 'once for each store')
})

test('what helps against a shortage before you land: a container, a room of the right kind without its crew, one that would be ready in time, or an improvement. If nothing helps, the flight goes on', () => {
  const all: [string, number, string[], number, number, Record<'food' | 'energy', boolean>][] = [ // containers, what you do before you leave, the materials and the knowledge that are left, and against which shortage it helps
    ['nothing', 0, [], 0, 0, { food: false, energy: false }],
    ['a sealed container', 1, [], 0, 0, { food: true, energy: true }],
    ['a farm without its crew', 0, ['crew 2,0 off'], 0, 0, { food: true, energy: false }],
    ['a reactor without its crew', 0, ['crew 0,0 off'], 0, 0, { food: false, energy: true }],
    ['a workshop without its crew', 0, ['crew 2,-1 off'], 0, 0, { food: false, energy: false }],
    ['a room that you can pay for', 0, [], CHEAP, 0, { food: true, energy: true }],
    ['one that is a little too expensive', 0, [], CHEAP - 1, 0, { food: false, energy: false }],
    ['materials, but until turn 4 the ship builds something else', 0, ['build 0,1 homes'], CHEAP, 0, { food: false, energy: false }],
    ['knowledge for tall farms, a hot core and cold engines', 0, [], 0, 8, { food: true, energy: true }],
  ]
  for (const [text, containers, commands, materials, knowledge, helps] of all) for (const store of ['food', 'energy'] as const) {
    const run = go(fill(leaving(containers)), ...commands), ends = 3
    run.knowledge = knowledge || -999
    const all = stops(run, { food: 40, energy: 12, materials, ...lasts(run, store, ends) }) // of the other store there is enough
    if (helps[store]) assert.deepEqual(all[0], [ends - 1, store], `${text}, and too little ${store}`)
    else assert.ok(all.every(([, why]) => why !== store), `${text}, and too little ${store}: it stops on ${all}`)
  }
})

test('a new room helps only if its crew works before you land: it is ready after 2 turns, and the crew starts one turn later', () => {
  for (const store of ['food', 'energy'] as const) for (const flight of [4, 5, 6, 7, 8]) {
    const run = leaving(0, flight), land = 1 + flight, ends = 4, [first] = stops(run, { food: 30, materials: CHEAP, ...lasts(run, store, ends) })
    const works = ends - 1 + N.moduleTurns + 1
    assert.deepEqual(first, works < land ? [ends - 1, store] : [land, 'land'], `${store}, and you land on turn ${land}`)
  }
  for (const flight of [4, 5, 6, 7]) {
    const run = Object.assign(dull(learn(start([], { flights: [flight] }), 'harvest-robots')), { containers: 0 }), land = 1 + flight, ends = 4, [first] = stops(run, { materials: CHEAP, ...lasts(run, 'food', ends) })
    assert.deepEqual(first, ends - 1 + N.moduleTurns < land ? [ends - 1, 'food'] : [land, 'land'], `a farm without a crew works as soon as it is ready, and you land on turn ${land}`)
  }
})

test('a room without its crew helps only if that works before you land, and a new crew starts on the next turn', () => {
  for (const [store, room] of [['food', '2,0'], ['energy', '0,0']] as const) for (const ends of [4, 5, 6]) {
    const run = go(leaving(), `crew ${room} off`), [first] = stops(run, lasts(run, store, ends)), works = ends - 1 + 1
    assert.deepEqual(first, works < 6 ? [ends - 1, store] : [6, 'land'], `not enough ${store} from turn ${ends} on, and you land on turn 6`)
  }
  const run = go(until(start(), PACE), 'crew 0,0 off', 'crew 1,0 off')
  run.knowledge = 0
  Object.assign(run.stores, { food: 0, energy: 0, materials: 0 })
  assert.deepEqual([view(run).short.energy, view(run).helps.energy, view(run).helps.food], [PACE, true, false], 'a crew that was there on this turn goes straight back, also on the last turn before you land')
})

test('a flight stops again if the shortage gets worse: more rooms go dark, or the first crew would starve', () => {
  const run = leaving(1, 6)
  Object.assign(run.stores, { food: 30, energy: 4, materials: CHEAP }) // energy is short from turn 3 on
  go(run, 'route left', 'end', 'build 2,1 homes') // they are ready on turn 4, and use energy too
  const on: number[] = []
  while (!run.atStop) { flyOn(run); on.push(run.turn) }
  assert.deepEqual(letters(run, 'dark').map((m) => [m.arrives, m.modules.length]).slice(0, 2), [[4, 2], [5, 3]])
  assert.ok(on.includes(4), `one more room goes dark at the end of turn 4: it stops on ${on}`)
  const hungry = leaving(1, 6)
  assert.deepEqual(stops(hungry, { food: 0 }).map((x) => x.join(' ')), ['3 food', '4 starved', '5 starved', '6 starved', '7 land'], 'on turn 3 the first crew would starve at the end of the turn')
})

test('if nothing helped before, a flight stops as soon as a colony sends a container that does', () => {
  for (const store of ['food', 'energy'] as const) {
    const run = dull(calmly(go(onward(start([], { flights: [5, 5, 4] })), 'leave 2'))), gift = first(run).thanksAt!
    if (store === 'food') hexAt(run, 2, 0)!.module = null // one farm less
    run.need = -2
    assert.deepEqual(stops(run, lasts(run, store, gift - 1)), [[gift, store], [gift + 1, 'land']])
  }
})

test('a flight stops on the last turn on which a colony can still save a child: what you ask for now is there when you land', () => {
  for (const begin of ['first', 'full'] as const) for (const world of [1, 2, 3, 4, 5, 6]) for (const holes of world === 2 || world === 4 ? [[], [world / 2]] : [[]]) for (let need = -2; need <= WORST; need++) {
    const run = go(dull(calmly(start([], { holes }, begin), world)), 'leave 2')
    run.need = need
    decide(run)
    const { turn, outside } = run, { land, travel } = view(run), pace = holes.length ? N.holeTime : 1, at = view(run).home.ahead!, call = land - Math.ceil(travel / pace), other = structuredClone(run), text = `${begin}, world ${world}, step ${need}, ${holes}`
    assert.deepEqual(stops(run), [...(at.lost ? [[call, 'ask']] : []), [land, world < N.worlds ? 'land' : 'over']], text)
    assert.equal(landed(run).lost, at.lost)
    if (!at.lost) continue
    Object.assign(other.stores, { food: 40, energy: 20, materials: 0 })
    const why = flyOn(other), saves = Number(why.match(/ask Left \d: it saves (\d) child(ren)?$/)![1])
    onward(go(other, 'ask 1'))
    assert.equal(landed(other).lost, at.lost - saves, `${text}: that is true`)
    let step = need // and now by hand
    for (let t = outside + 1; t <= outside + (land - turn) * pace; t++) {
      if (t % N.worseEvery === 0) step = Math.min(WORST, step + 1)
      if (t === outside + (call - turn) * pace + travel) step = Math.max(-N.storedSteps, step - N.sends.wanted)
    }
    assert.equal(saves, at.lost - N.lost[Math.max(0, step)], text)
  }
})

test('the last call names whoever saves the most, and nobody who cannot help', () => {
  const call = (step: number, ...does: string[]) => { // three colonies: a strong one that Earth looks for, a struggling one, and one more
    const run = rich(calmly(go(calmly(go(calmly(go(dull(onward(start(['', 'soil', '', '']))), 'leave 2')), 'leave 2')), 'leave 1')))
    Object.assign(next(go(run, ...does)), { flying: [], need: step - 2 }) // you leave world 4 on turn 21, and it gets worse on turns 23 and 25
    const all = stops(structuredClone(run)).filter(([, why]) => why !== 'ready')
    return all.length === 2 && all[0][1] === 'ask' && all[0][0] === run.flight!.land - N.delay ? flyTo(run, all[0][0]).replace('this is the last moment to ask ', '') : all[0][1]
  }
  const flyTo = (run: Run, turn: number) => { Object.assign(run.stores, { food: 40, energy: 20, materials: 0 }); let why = ''; while (run.turn < turn) why = flyOn(run); return why.replace(/^.*ready for Earth, and /, '') }
  assert.equal(call(5), 'Left 1: it saves 3 children')
  assert.equal(call(3), 'Left 1 or Left 2 or Left 3: it saves 1 child', 'one step is enough for that')
  assert.equal(call(5, 'ask 1'), 'Left 2 or Left 3: it saves 1 child', 'the first one has sent all that it had')
  assert.equal(call(5, 'ask 1', 'ask 2'), 'Left 3: it saves 1 child', 'the second one is dead')
  assert.equal(call(5, 'ask 1', 'ask 2', 'ask 3'), 'land', 'nobody is left who could send something')
  assert.equal(call(2), 'land', 'nobody would be lost')
})

test('a flight stops when a crew has starved and when the teacher writes that a child is lost. Hunger that costs nobody and dark rooms do not stop it, if nothing helps', () => {
  const hungry = leaving()
  assert.deepEqual(stops(hungry, { food: 0 }), [[4, 'starved'], [5, 'starved'], [6, 'land']])
  assert.deepEqual(letters(hungry, 'hungry').map((m) => [m.arrives, m.died]), [[2, false], [3, false], [4, true], [5, true], [6, true]])
  const dark = leaving()
  assert.deepEqual([stops(dark, { energy: 2 }), letters(dark, 'dark').map((m) => m.arrives)], [[[6, 'land']], [3, 4, 5, 6]])
  for (const begin of ['first', 'full'] as const) for (const step of [2, 3, 5]) {
    const run = dull(onward(start([], {}, begin))), land = 1 + 2 * PACE
    decide(run)
    run.need = 0
    run.need = step - view(run).home.ahead!.step
    onward(run)
    assert.equal(landed(run).step, step)
    run.need = -2
    assert.deepEqual(stops(run), [...(N.lost[step] && begin === 'full' ? [[land + N.delay, 'teacher']] : []), [land + PACE, 'land']], `${begin}, step ${step}`) // in a first campaign the letter is there when you land
    assert.equal(letters(run, 'home').length, N.lost[step] ? 1 : 0)
  }
})

test('all other letters wait for the next stop, and so does a container that changes nothing', () => {
  const all: [Message['type'][], (run: Run) => Run][] = [ // what comes in the next flight, and what you do before it
    [['colony', 'sent', 'fed'], (run) => go(run, 'leave 2', 'ask 1', 'home container')],
    [['colony', 'mended'], (run) => go(run, 'leave 1', 'help 1 container')],
    [['thanks'], (run) => calmly(go(run, 'leave 2'))],
    ...OFFERS.map((offer): [Message['type'][], (run: Run) => Run] => [['sleepers', 'station'].includes(offer) ? ['echo', 'fed'] : ['echo'], () => go(rich(at(offer)), `offer ${['village', 'sleepers', 'station'].includes(offer) ? 'no' : 'yes'}`)]),
  ]
  for (const [types, before] of all) {
    const run = dull(before(rich(onward(start())))), from = run.turn
    run.need = -N.storedSteps
    run.containers = 0
    const { land } = view(decide(run))
    assert.deepEqual(stops(run, types[0] === 'thanks' ? { materials: 20 } : {}), [[land, 'land']], types.join())
    for (const type of types) assert.ok(letters(run, type).some((m) => m.arrives > from && m.arrives < land), `${type} came in flight`)
  }
})

/** A player with simple habits, for tests that need whole runs. Food first, then energy, then a farm. */
function habit(run: Run): void {
  const answer = () => { const v = view(run); if (v.stop?.offer?.asks) act(run, `offer ${v.stop.offer.yes || v.crews > v.beds ? 'no' : 'yes'}`) }
  answer()
  while (run.atStop && run.loads && view(run).stored < view(run).capacity) act(run, `load ${run.stores.food < 25 ? 'food' : run.stores.energy < 20 ? 'energy' : 'materials'}`)
  if (run.atStop && run.stop && run.crews > 8) act(run, 'leave 2')
  answer() // now there may be a free bed for the valley
  if (view(run).stop?.next && run.route === null) act(run, 'route left')
  const h = run.hexes.find((x) => !x.module), p = h && price(run, h.q, h.r, 'farm')
  if (h && p && typeof p !== 'string' && !run.jobs.length && run.stores.materials >= p.cost) act(run, `build ${h.q},${h.r} farm`)
}

type Moment = { run: Run; was: View; v: View; why: string | null; text: string }
const moments: Moment[] = []
/** Every turn in flight of 160 runs, with the view of the turn before. Half of the players have simple habits, and the others try this and that. Now and then a store is nearly empty, a post has no crew or a container is there. */
function voyages(): Moment[] {
  if (moments.length) return moments
  for (let seed = 0; seed < 160; seed++) {
    const run = newRun(seed, seed % 3 ? 'full' : 'first'), d = dice(seed, 'voyages'), wild = seed % 2 > 0
    while (!run.over) {
      if (wild) for (let i = 0; i < (run.atStop ? 14 : 1); i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      if (run.atStop) {
        if (!wild) habit(run)
        for (const s of ['food', 'energy'] as const) if (d() < 0.4) run.stores[s] = Math.floor(d() * 16)
        const posts = run.hexes.filter((h) => h.crew)
        if (posts.length && d() < 0.3) posts[Math.floor(d() * posts.length)].crew = false
        if (d() < 0.2) run.containers++
        if (d() < 0.3) run.stores.materials += Math.min(CHEAP + 2, capacity(run) - stored(run))
        if (d() < 0.5) run.knowledge = 0
        if (!wild && d() < 0.7) run.need = -2 // Earth takes less, so more colonies become ready
      }
      const was = view(decide(run)), why = needsYou(go(run, 'end'), was)
      if (!run.atStop && !run.over) moments.push({ run: copy(run), was, v: view(run), why, text: `seed ${seed}, turn ${run.turn}: ${why}` })
    }
  }
  return moments
}
const isNew = (run: Run, type: Message['type']) => run.news.some((m) => m.type === type && m.arrives === run.turn)
/** Rooms with something in them that the ship can start now, and posts that a free crew can take now. */
const canStart = (run: Run, what: readonly Module[] = BUILDABLE) => [...run.hexes.filter((h) => !h.module), ...rim(run)].flatMap((h) => what.map((m) => `build ${h.q},${h.r} ${m}`)).filter((c) => !refusal(run, c))
const canStaff = (run: Run, what: readonly Module[] = CREWED) => run.hexes.filter((h) => what.includes(h.module!)).map((h) => `crew ${h.q},${h.r} on`).filter((c) => !refusal(run, c))
const canLearn = (run: Run) => N.tree.map((x) => x.key).filter((key) => !refusal(run, `improve ${key}`))
/** The children who will be lost at the next landing, also if you ask this colony now. */
const lostWith = (run: Run, id: number) => { const then = tryOut(run, `ask ${id}`); return typeof then === 'string' ? view(run).home.ahead!.lost : then.home.ahead!.lost }
/** Colonies that could still save a child at the next landing, but only now. */
const lastCalls = (run: Run, v: View) => v.colonies.filter((c) => c.ask.arrives === v.land && lostWith(run, c.id) < v.home.ahead!.lost)
/** Colonies that have become ready on this turn, and can still send something. */
const freshly = (run: Run, was: View, v: View) => v.colonies.filter((c, i) => c.ready && !was.colonies[i]?.ready && !refusal(run, `ask ${c.id}`)).map((c) => c.name)
/** Open a sealed container, and throw away what is in the way. */
function opened(run: Run, store: Store): Run {
  const ship = copy(run)
  ship.containers ||= 1
  for (const s of ['materials', 'energy', 'food'] as const) if (s !== store) ship.stores[s] -= Math.min(ship.stores[s], Math.max(0, stored(ship) + N.container - capacity(ship)))
  return go(ship, `open ${store}`)
}

test('every stop in flight has something that you can do now, or a loss that has just happened', () => {
  const count: Record<string, number> = {}
  for (const { run, was, v, why, text } of voyages()) {
    if (!why) continue
    const tick = (what: string) => { count[what] = (count[what] ?? 0) + 1 }
    if (kinds(why).length > 1) tick('two reasons')
    for (const kind of kinds(why)) {
      tick(kind)
      if (kind === 'starved') assert.ok(letters(run, 'hungry').at(-1)!.died && isNew(run, 'hungry') && was.year.hungry, text)
      else if (kind === 'teacher') assert.ok(isNew(run, 'home') && v.home.children < N.children, text)
      else if (kind === 'build') assert.ok(isNew(run, 'ready') && canStart(run).length, text)
      else if (kind === 'crew') assert.ok((isNew(run, 'ready') || isNew(run, 'born')) && canStaff(run).length, text)
      else if (kind === 'learn') assert.ok(run.stop < N.worlds && canLearn(run).some((key) => run.payable[key] === v.turn && was.tree.find((x) => x.key === key)!.problem && !helpsWhen(v, v.tree.find((x) => x.key === key)!).off), text)
      else if (kind === 'gift') assert.ok(isNew(run, 'thanks') && !was.containers && !canStart(run).length && canStart(opened(run, 'materials')).length, text)
      else if (kind === 'ready') assert.ok(freshly(run, was, v).length && freshly(run, was, v).every((name) => why.includes(name)), text)
      else if (kind === 'ask') {
        const calls = lastCalls(run, v), said: number = Number(why.match(/saves (\d+) child/)![1])
        assert.ok(calls.length && calls.some((c) => why.includes(c.name)), text)
        for (const c of v.colonies) if (why.split('last moment')[1].includes(c.name)) assert.equal(lostWith(run, c.id), v.home.ahead!.lost - said, text)
        const late = go(copy(run), 'end')
        if (!late.atStop && !late.over) for (const c of calls) assert.equal(lostWith(late, c.id), view(late).home.ahead!.lost, `${text}: one turn later it is too late`)
      } else {
        const store = kind as 'food' | 'energy', room: Module = store === 'food' ? 'farm' : 'reactor', empty = v.hexes.filter((h) => h.module === room && h.waits)
        assert.ok(['food', 'energy'].includes(kind) && v.short[store] !== null && v.short[store]! <= v.turn + 1, text)
        const better = (after: Run) => view(after).low[store] > v.low[store], wise = canLearn(run).filter((key) => better(go(copy(run), `improve ${key}`)))
        assert.ok(v.containers || empty.length || canStart(run, [room]).length || wise.length, `${text}: nothing helps`)
        if (v.containers) { assert.ok(better(opened(run, store)), `${text}: a container`); tick('a container helps') }
        if (wise.length) tick('an improvement helps')
        if (empty.length && v.idle && v.short[store] === v.turn + 1 && v.turn + 1 < v.land && (store === 'energy' || v.low.energy >= v.land - v.turn)) { assert.ok(better(go(copy(run), `crew ${empty[0].q},${empty[0].r} on`)), `${text}: a crew`); tick('a crew helps') }
      }
    }
  }
  for (const [kind] of REASONS.slice(2)) assert.ok(count[kind] > (kind === 'gift' ? 2 : 15), `${kind}: ${JSON.stringify(count)}`)
  assert.ok(count['a container helps'] > 60 && count['a crew helps'] > 15 && count['two reasons'] > 15 && count['an improvement helps'] > 15, JSON.stringify(count))
})

test('a flight passes a turn only if there is nothing new to do on it', () => {
  let passed = 0
  for (const { run, was, v, why, text } of voyages()) {
    if (why) continue
    passed++
    const ready = isNew(run, 'ready')
    assert.ok(!letters(run, 'hungry').some((m) => m.died && m.arrives === v.turn), `${text}: a crew has starved`)
    assert.ok(!isNew(run, 'home'), `${text}: the teacher has written`)
    assert.deepEqual([reasons(run, was), freshly(run, was, v)], [[], []], text)
    if (run.stop < N.worlds - 1) for (const x of v.tree) if (!x.problem && run.payable[x.key] === v.turn && !helpsWhen(v, x).off) assert.ok(was.tree.some((y) => !y.problem && (y.level === 2) === (x.level === 2)), `${text}: ${x.name} is new and helps`) // one turn before you could already pay for another one of its level
    assert.ok(!ready || !canStart(run).length, `${text}: the ship is free and could build something`)
    assert.ok(!(ready || isNew(run, 'born')) || !canStaff(run).length, `${text}: a crew is free and a room waits`)
    assert.deepEqual(lastCalls(run, v).map((c) => c.name), [], `${text}: the last moment to ask them`)
    for (const store of ['food', 'energy'] as const) {
      const told = was.short[store] !== null && was.short[store]! <= was.turn + 1 && was.helps[store] // the turn before has said it, or could have
      if (told || v.short[store] === null || v.short[store]! > v.turn + 1 || v.short[store]! >= v.land) continue // what runs out only when you land can wait for the world
      const room: Module = store === 'food' ? 'farm' : 'reactor', works = v.turn + 1 // the first turn on which a new crew works
      assert.ok(!v.containers, `${text}: ${store} runs out, and there is a sealed container`)
      if (works < v.land) assert.ok(!v.hexes.some((h) => h.module === room && h.waits), `${text}: ${store} runs out, and a ${room} has no crew`)
      if (works + N.moduleTurns < v.land) assert.ok(!canStart(run, [room]).some((c) => hexAt(run, ...(c.match(/-?\d+/g)!.map(Number) as [number, number]))), `${text}: ${store} runs out, and there is time for a new ${room}`)
    }
  }
  assert.ok(passed > 700, `${passed}`)
})

test('a flight always ends, after one turn at least and at the next world at the latest', () => {
  for (let seed = 0; seed < 60; seed++) {
    const run = newRun(seed, seed % 3 ? 'full' : 'first'), d = dice(seed, 'flights')
    while (!run.over) {
      if (seed % 2) for (let i = 0; i < 9; i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      else habit(run)
      const { turn } = decide(run), { land } = view(run), why = flyOn(run), { over } = view(run)
      assert.ok(why && (over === 'lost' || (run.turn > turn && run.turn <= land)), `seed ${seed}, turn ${turn}: ${why}`)
      if (run.turn === land && over !== 'lost') assert.match(why, over ? /run is over/ : /^you reach/)
    }
  }
})

test('every reason why a flight stopped goes when you have done something about it, and then the next one is named. What is over stays', () => {
  const seen: Record<string, number> = {}
  for (const { run, was, v: then, why, text } of voyages()) {
    if (!why) continue
    const all = reasons(run, was), left = (after: Run) => kinds(inWords(after, all))
    assert.equal(inWords(run, all), why, text)
    assert.ok(kinds(why).length === 1 || kinds(why)[1] === 'ask', text)
    assert.equal(kinds(why).includes('ask'), all.includes('ask'), `${text}: the last moment to ask is always named`)
    for (const kind of kinds(why)) {
      if ((seen[kind] ?? 0) > 60) continue
      seen[kind] = (seen[kind] ?? 0) + 1
      const after = kind === 'food' || kind === 'energy' ? opened(run, kind) : copy(run), v = view(after)
      if (kind === 'food' || kind === 'energy') { assert.equal(left(after).includes(kind), v.short[kind] !== null && v.short[kind]! <= then.turn + 1, `${text}, and there is a container more`); continue }
      if (kind === 'build') act(after, canStart(run)[0])
      else if (kind === 'crew') while (canStaff(after).length && view(after).idle) act(after, canStaff(after)[0])
      else if (kind === 'ask' || kind === 'ready') for (const c of view(after).colonies) attempt(after, `ask ${c.id}`)
      else if (kind === 'learn') while (canLearn(after).length) act(after, `improve ${canLearn(after)[0]}`)
      else if (kind === 'gift') Object.assign(after, opened(after, 'materials'))
      else fill(after)
      assert.equal(left(after).includes(kind), kind === 'starved' || kind === 'teacher', `${text}, after ${after.commands.at(-1)}`)
    }
  }
  for (const [kind] of REASONS.slice(2)) assert.ok(seen[kind] > (kind === 'gift' ? 2 : 15), `${kind}: ${JSON.stringify(seen)}`)
})

// ------------------------------------------------------------------------------------------------ what the page says about the turns to come
const BOTH = ['food', 'energy'] as const
/** Play on to this turn and change nothing: the first turn that each store cannot pay for, the least that is left of it, whether the hold was full on the way, when the first crew grows up, and how many starve. */
function sail(run: Run, to: number) {
  const ship = structuredClone(run), least = { food: run.stores.food, energy: run.stores.energy }, short: View['short'] = { food: null, energy: null }
  const packed = () => stored(ship) >= capacity(ship)
  let full = packed()
  while (ship.turn < to && !ship.over) {
    const { hungry, made, used } = forecast(ship)
    if (hungry) short.food ??= ship.turn
    if (ship.stores.energy + made.energy < used.modules + used.engines) short.energy ??= ship.turn
    act(ship, 'end')
    for (const s of BOTH) least[s] = Math.min(least[s], ship.stores[s])
    full ||= packed()
  }
  const fresh = <T extends Message['type']>(type: T) => letters(ship, type).filter((m) => m.sent > run.turn)
  return { short, least, full, born: fresh('born')[0]?.sent ?? null, starved: ship.log.slice(run.turn - 1).filter((x, i, all) => x.hungry && x.crews < (all[i - 1]?.crews ?? run.crews)).length }
}
/** Play on to this turn, and whatever is missing comes from nowhere and takes no space: nobody ever goes hungry and no room is dark. The least that is left. Below 0: so much was missing. */
function fed(run: Run, to: number) {
  const ship = structuredClone(run), low = { food: run.stores.food, energy: run.stores.energy }, gift = { food: 0, energy: 0 }
  while (ship.turn < to) {
    const { made, used } = forecast({ ...ship, stores: { food: 999, energy: 999, materials: 0 } })
    const food = Math.max(0, used.people - made.food - ship.stores.food), energy = Math.max(0, used.modules + used.engines - made.energy - ship.stores.energy)
    Object.assign(ship.stores, { food: ship.stores.food + food, energy: ship.stores.energy + energy, materials: ship.stores.materials - food }) // energy goes into the hold first, so only the food would be in the way
    act(ship, 'end')
    ship.stores.materials += food
    gift.food += food
    gift.energy += energy
    for (const s of BOTH) low[s] = Math.min(low[s], ship.stores[s] - gift[s])
  }
  return low
}
/** Every turn of runs in which somebody tries this and that. Nothing is offered, so the ship may always fly on. */
function* ships(seeds: number): Generator<[Run, string]> {
  for (let seed = 0; seed < seeds; seed++) {
    const begin = seed % 3 ? 'full' : 'first', run = newRun(seed, begin, { ...makeSetup(seed, begin), offers: [] }), d = dice(seed, 'ships')
    while (!run.over) {
      for (let i = 0; i < 12; i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      if (view(run).stop?.next && run.route === null) act(run, 'route left')
      yield [run, `seed ${seed}, turn ${run.turn}`]
      act(run, 'end')
    }
  }
}

test('if you change nothing, a store runs short on the turn that the page has named, up to the next landing', () => {
  const count = { food: 0, energy: 0, never: 0 }
  for (const [run, text] of ships(90)) {
    const { short, land } = view(run)
    assert.deepEqual(sail(run, land).short, short, text)
    for (const s of BOTH) count[short[s] === null ? 'never' : s]++
  }
  assert.ok(Object.values(count).every((n) => n > 200), JSON.stringify(count))
})

test('if you change nothing, the next crew grows up on the turn that the page has named, and before you land just as many starve as it says', () => {
  const count: Record<string, number> = {}, tick = (what: string) => { count[what] = (count[what] ?? 0) + 1 }
  for (const [run, text] of ships(90)) {
    const { bornAt, starve, coming, land } = view(run), { born, starved } = sail(run, land)
    assert.deepEqual([bornAt, starve], [born, starved], text)
    assert.deepEqual(coming.filter((c) => c.what === 'born').map((c) => c.turn), born === null ? [] : [born], text)
    tick(born === null ? 'nobody' : 'born')
    tick(`${starved} starve`)
  }
  assert.ok(['nobody', 'born', '0 starve', '1 starve', '2 starve'].every((x) => count[x] > 20), JSON.stringify(count))
})

test('if you change nothing, the least that is left before you land comes true. If something is missing, just that much is enough, and one less is not', () => {
  const count = { food: 0, energy: 0, enough: 0 }
  for (const [run, text] of ships(90)) {
    const { low, land } = view(run), more = structuredClone(run)
    for (const s of BOTH) more.stores[s] -= Math.min(0, low[s])
    const real = sail(more, land)
    if (real.full) continue // that is the next test
    assert.deepEqual([real.short, real.least], [{ food: null, energy: null }, { food: Math.max(0, low.food), energy: Math.max(0, low.energy) }], text)
    if (low.food >= 0 && low.energy >= 0) count.enough++
    for (const s of BOTH) if (low[s] < 0) {
      const less = structuredClone(more)
      less.stores[s]--
      assert.notEqual(sail(less, land).short[s], null, `${text}: ${-low[s]} ${s} are missing, and one less was enough`)
      count[s]++
    }
  }
  assert.ok(Object.values(count).every((n) => n > 200), JSON.stringify(count))
})

test('the least that is left also comes true with a full hold: what does not fit is lost, and energy goes in first', () => {
  const count = { food: 0, energy: 0, enough: 0 }
  for (const [ship, text] of ships(90)) for (const free of [0, 2]) {
    const run = structuredClone(ship)
    run.stores.materials += capacity(run) - stored(run) - free
    if (run.stores.materials < 0) continue
    const { low, land } = view(run)
    assert.deepEqual(low, fed(run, land), `${text}, ${free} free`)
    for (const s of BOTH) if (low[s] < 0) count[s]++
    if (low.food >= 0 && low.energy >= 0) count.enough++
  }
  assert.ok(Object.values(count).every((n) => n > 200), JSON.stringify(count))
  // There is more energy on every turn until new homes need light and make the ship bigger. In a full hold nothing of that can be saved for later
  const run = learn(start([], { flights: [9] }), 'hot-core'), { q, r } = rim(run)[0]
  go(rich(run), 'route left', `build ${q},${r} homes`)
  assert.ok(view(run).year.energy > 0)
  for (const [food, energy, free] of [[capacity(run) - 1, 1, 0], [5, 1, 0], [0, 1, 1], [0, 0, 1]]) {
    Object.assign(run.stores, { food, energy, materials: capacity(run) - food - energy - free })
    assert.deepEqual(view(run).low, fed(run, view(run).land), `${food} food, ${energy} energy and ${free} free`)
    assert.ok(view(run).low.energy < 0, 'so little does not last until you land')
  }
})

// ------------------------------------------------------------------------------------------------ thousands of odd moments
const PACKS = [...STORES, 'container'] as const
/** The same run, but everything that the player cannot know yet is different: hidden traits and which of them comes next, all later suns, worlds and flights, the pile of offers, and the mail that is still on its way. */
function otherwise(run: Run, v: View): Run {
  const other = structuredClone(run), { systems } = other.setup, at = Math.max(0, run.stop), choice = Math.floor(at / 2), first = at % 2 === 0
  const turn = (w: World) => { w.name += '?'; w.flaws = w.flaws.map((x) => !x); w.rock = !w.rock; w.look.reverse() }
  const half = (w: World, traits: (boolean | null)[]) => { w.flaws = w.flaws.map((x, i) => (traits[i] === null ? !x : x)); if (!w.rock) { const open = w.look.filter((i) => traits[i] === null); w.look = [...w.look.filter((i) => !open.includes(i)), ...open.reverse()] } }
  const shown = (side: number) => v.stop?.next?.[side].traits ?? (run.route === side ? v.flight?.world?.traits : undefined)
  systems.forEach((pair, k) => pair.forEach((s, side) => {
    if (k > choice) { s.sun = SUNS[(SUNS.indexOf(s.sun) + 1) % SUNS.length]; s.turns++; s.hole = !s.hole }
    if (k > choice || (k === choice && first)) { s.inner = [9, 9]; turn(s.worlds[1]); turn(s.worlds[2]) }
    if (k > choice) turn(s.worlds[0])
    else if (k === choice && first && shown(side)) half(s.worlds[0], shown(side)!)
    else if (k === choice && !first && side === run.picks[k]) for (const i of [0, 1]) if (shown(i)) half(s.worlds[i + 1], shown(i)!)
  }))
  other.pile.reverse()
  other.setup.offers.reverse()
  other.mail = []
  return other
}

/** Every button of the page tells the truth: it says null if the command can be given now, or else the reason that the run gives. */
function honest(run: Run, v: View, n: number, text: string) {
  const s = v.stop, offer = s?.offer, places = [...v.hexes, ...rim(run)], h = places[n % places.length], says: [string, string | null][] = [...v.colonies.map((c): [string, string | null] => [`ask ${c.id}`, c.ask.problem]), ...v.tree.map((x): [string, string | null] => [`improve ${x.key}`, x.problem])]
  if (s) says.push(['home hold', s.send.hold], ['home container', s.send.container])
  if (offer && !offer.answer) says.push(['offer yes', offer.yes], ['offer no', offer.no])
  for (const [command, why] of says) assert.equal(refusal(run, command), why, `${text}: what the page says about "${command}"`)
  assert.equal(!refusal(run, 'end'), !(offer?.asks || (s?.next && s.route === null)), `${text}: whether the ship may leave`)
  for (const c of v.colonies) {
    const all = PACKS.map((x) => refusal(run, `help ${c.id} ${x}`))
    if (c.help && !c.help.includes('of one kind')) assert.deepEqual(all, PACKS.map(() => c.help), `${text}: help for ${c.name}`)
    else assert.equal(all.includes(null), !c.help, `${text}: help for ${c.name}`)
  }
  for (const o of options(run, h.q, h.r)) assert.equal(!refusal(run, `build ${h.q},${h.r} ${o.what}`), !o.problem, `${text}: ${o.what} on ${h.q},${h.r}`)
  assert.deepEqual(canDo(run), { build: canStart(run).length > 0, staff: canStaff(run).length > 0, learn: canLearn(run).length > 0 }, text)
}

/** Something that a player could type, most of it useless. A calm one leaves fewer people, throws less away and sends more home, so the run lives longer. Nobody likes to hurry a colony. */
function nonsense(v: View, d: () => number, calm: boolean): string {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(d() * list.length)], near = () => pick([0, 0, 0, -1, 1])
  const store = pick(STORES), h = pick(v.hexes), at = `${h.q + near()},${h.r + near()}`, id = pick([1, 1, 2, 2, 3, 4, 5, 6]), ready = v.colonies.find((c) => !c.ask.hurried && !c.ask.problem), weak = v.colonies.find((c) => !c.help), better = v.tree.filter((x) => !x.problem), post = v.idle ? v.hexes.find((x) => x.waits) : undefined
  const all: [number, string][] = [
    [3, 'end'], [1, `load ${store} ${pick([1, 2, 3])}`], [1, `load ${pick(['food', 'food', 'energy'])} ${pick([1, 2])}`], [1, `open ${store}`], [calm ? 0.05 : 0.4, `drop ${store} ${pick([1, 3, 12])}`],
    [1, `build ${at} ${pick([...BUILDABLE, 'farm', 'hull'])}`], [0.7, `crew ${at} on`], [post ? 1 : 0, `crew ${post?.q},${post?.r} on`], [calm ? 0.07 : 0.3, `crew ${at} off`], [0.2, `improve ${pick(N.tree).key}`], [better.length ? (calm ? 0.4 : 1) : 0, `improve ${better.length ? pick(better).key : ''}`], [1, `route ${pick(['left', 'right'])}`],
    [1, `offer ${pick(['yes', 'no'])}`], [calm ? 0.25 : 0.6, `leave ${pick([1, 1, 2, 3, 4])}`], [calm ? 2 : 1, `home ${pick(['hold', 'container'])}`], [0.2, `ask ${id}`], [ready ? 1 : 0, `ask ${ready?.id}`], [0.5, `help ${id} ${store}`], [weak ? 1 : 0, `help ${weak?.id} ${pick(PACKS)}`],
  ]
  let n = d() * all.reduce((sum, [weight]) => sum + weight, 0)
  return all.find(([weight]) => (n -= weight) < 0)![1]
}

const ONE: Module[] = ['workshop', 'telescope']

test('300 random runs: nothing breaks, the page tells what will happen and no secret, and every run can be played again', (t) => {
  const count: Record<string, number> = {}, tick = (what: string) => { count[what] = (count[what] ?? 0) + 1 }
  const aboard: Record<string, number> = { 'wreck yes': 1, 'sleepers yes': 2, 'mine yes': -1, 'valley yes': 1, 'village no': 3, 'settlers yes': 2 }
  const where = (list: { q: number; r: number }[]) => list.map((h) => `${h.q},${h.r}`).sort()
  const { lab, farm } = N
  t.after(() => Object.assign(N, { lab, farm }))
  for (let seed = 0; seed < 300; seed++) {
    Object.assign(N, seed % 2 ? { lab, farm } : { lab: 15 * lab, farm: 2 * farm }) // every other ship is so well off that it learns nearly everything
    const begin = seed % 3 ? 'full' : 'first', run = newRun(seed, begin), d = dice(seed, 'nonsense'), calm = d() < 0.7, met: Offer[] = [], sent: string[] = [], ended = new Set<string>()
    let v = view(run), people = v.crews, need = N.startStep[begin], outside = 0, dim: string[] = [], bought: string[] = [], post: [string, string, number][] = [], due: [number, number][] = [] // post: every letter that people on the worlds write, with the time outside. due: when each delivery arrives, and how many steps of it count, as the page has said
    for (let i = 0; i < 2000 && !run.over; i++) {
      if (i % 60 === 0) honest(run, v, i / 60 + seed, `seed ${seed}, turn ${run.turn}`)
      const command = nonsense(v, d, calm), was = v, before = i % 18 ? null : structuredClone(run), text = `seed ${seed}, turn ${run.turn}, ${command}`
      if (!attempt(run, command)) { if (before) assert.deepEqual(run, before, `${text} was refused`); continue }
      v = view(run)
      const [verb, a, b] = command.split(' '), { ahead } = was.home
      // stores, people, jobs
      assert.ok(STORES.every((s) => v.stores[s] >= 0) && v.stored <= v.capacity && v.knowledge.have >= 0, text)
      assert.ok(v.idle >= 0 && (v.crews > 0 || v.over === 'lost') && run.jobs.length <= 1 && v.hexes.length <= N.maxHull && v.hexes.every((h) => h.module || (!h.crew && !h.dim)), text)
      for (const m of ONE) assert.ok(v.hexes.filter((h) => h.module === m).length + run.jobs.filter((j) => j.what === m).length <= 1, text)
      if (verb === 'end') {
        // the year does what the page has said before
        const y = was.year, energy = Math.min(was.stores.energy + y.energy, was.stores.energy + Math.max(0, was.capacity - was.stored)), room = was.capacity - was.stored - (energy - was.stores.energy), died = y.hungry && run.hungry > N.freeHungry
        assert.deepEqual(v.stores, { energy, food: y.hungry ? 0 : Math.min(was.stores.food + y.food, was.stores.food + Math.max(0, room)), materials: was.stores.materials }, text)
        people += (y.born ? 1 : 0) - (died ? 1 : 0)
        assert.equal(y.born, y.birthIn === 1)
        if (was.turn < was.land) assert.deepEqual([was.short.food === was.turn, was.short.energy === was.turn], [y.hungry, was.stores.energy + y.made.energy < y.used.modules + y.used.engines], `${text}: a store that is empty was announced`)
        const line = v.log[was.turn - 1]
        assert.deepEqual({ ...line, bought: line.bought.map((x) => x.split(' ').at(-1)) }, { began: line.began, turn: was.turn, ...v.stores, knowledge: was.knowledge.have + was.knowledge.each, crews: v.crews, hull: was.hexes.length, step: was.home.step, children: was.home.children, bought, hungry: y.hungry, dark: y.dark.length }, text)
        bought = []
        if (was.stop?.colony && !ended.has(was.stop.world.name)) post.push(['colony', was.stop.world.name, outside])
        if (v.over === 'lost') break
        const lab = v.hexes.some((h) => h.module === 'lab' && h.steady && !h.dim)
        assert.equal(v.knowledge.have - was.knowledge.have, was.knowledge.each + (v.stop && v.levels.lab === 'a' && lab ? 4 : 0), `${text}: the knowledge`)
        // what was announced comes, and nothing else
        dim = where(y.dark)
        assert.deepEqual(where(v.hexes.filter((h) => h.dim)), dim, text)
        assert.deepEqual(run.news.flatMap((m) => (m.type === 'dark' && m.arrives === v.turn ? m.modules : [])), y.dark.map((h) => h.module), text)
        const news = { ready: 'job', born: 'born', thanks: 'thanks', fed: 'flying' } as Record<string, string>
        const came = [...run.news, ...run.mail].filter((m) => m.sent === v.turn && news[m.type] && !(v.over && m.type === 'thanks')).map((m) => news[m.type]) // a container at the edge is of no use, so nobody promises it
        assert.ok(was.coming.every((c, k, all) => c.turn > was.turn && (!k || c.turn >= all[k - 1].turn)), `${text}: what comes stands in order`)
        const grown = run.news.filter((m) => m.type === 'grown' && m.arrives === v.turn).map((m) => (m as { name: string }).name)
        assert.deepEqual(was.coming.filter((c) => c.turn === v.turn).map((c) => c.what as string).sort(), [...came, ...(v.stop ? ['stop'] : v.over ? ['edge'] : [])].sort(), text)
        // time passes outside: it gets worse, steps come off, and then the children are counted
        const pace = was.flight?.hole || (was.stop?.next && was.stop.next[was.stop.route!].hole) ? 2 : 1
        for (let k = 0; k < pace; k++) {
          outside++
          if (outside % 2 === 0) need = Math.min(5, need + 1)
          for (const f of was.home.flying) if (f.due === outside) {
            const now = Math.max(-2, need - f.steps), [[, said]] = due.splice(due.findIndex(([at]) => at === outside), 1)
            if (said >= 0) { assert.equal(need - now, said, `${text}: so many steps count`); tick(said === f.steps ? 'all count' : said ? 'some count' : 'none count') }
            need = now
          }
        }
        if (pace > 1) tick('past the black hole')
        assert.deepEqual([v.outside, v.home.next], [outside, 2 - (outside % 2)], text)
        const landed = v.over === 'time' || !!v.stop, less = was.levels.antenna === 'b' ? 1 : 0, lost = landed ? Math.min(was.home.children, Math.max(0, N.lost[Math.max(0, need)] - less)) : 0, now = { step: Math.max(0, need), stored: Math.max(0, -need) }
        const takes = v.stop && need === WORST ? was.colonies.find((c) => c.state !== 'dead' && !c.sent) : undefined, taken = run.news.find((m) => m.type === 'taken' && m.arrives === v.turn)
        assert.deepEqual([v.home.step, v.home.stored, was.home.children - v.home.children, taken?.type === 'taken' ? taken.name : null], [now.step, now.stored, lost, takes?.name ?? null], text)
        assert.equal(landed, was.land === v.turn, `${text}: you land when the page has said it`)
        if (landed) assert.deepEqual(ahead, { turn: v.turn, ...now, lost, takes: takes?.name ?? null }, text)
        else assert.deepEqual(v.home.ahead, ahead, `${text}: nothing was done, so nothing changes`)
        if (landed && was.flight?.world) assert.deepEqual(was.flight.world.ready.filter((x) => x !== takes?.name), v.colonies.filter((c) => c.ready && !was.colonies[c.id - 1].ready).map((c) => c.name), text)
        if (takes) {
          const c = v.colonies[takes.id - 1]
          assert.deepEqual([c.sent, c.state, c.hurried], [{ turn: v.turn, steps: takes.ask.steps, hurried: true, taken: true }, fallen(grown.includes(c.name) ? 'strong' : takes.state), true], text)
          sent.push(c.name)
          due.push([outside + v.travel, -1]) // Earth takes it, and nobody has said how much of it counts
          if (c.state === 'dead') { post.push(['lost', c.name, outside]); ended.add(c.name) }
          tick('taken')
        }
        for (const name of grown) { const c = was.colonies.find((x) => x.name === name)!; assert.ok(c.state === 'struggling' && !c.hurried && v.levels.lab === 'b' && lab, text); tick('grown') }
        for (const c of v.colonies) if (c.hurried) assert.notEqual(c.state, 'strong', `${text}: a hurry stays`)
        if (v.stop) {
          tick(`${v.sun} sun`)
          if (v.stop.world.rock) tick('asteroid')
          const eyes = v.hexes.some((h) => h.module === 'telescope' && !h.dim)
          if (!eyes && v.hexes.some((h) => h.module === 'telescope')) tick('blind')
          assert.deepEqual([v.stop.loads, v.stop.maps !== null], [v.stop.allLoads, eyes && v.levels.telescope === 'b' && (v.stop.world.traits.slice(1).some(Boolean) || v.sun === 'dead')], text)
          assert.equal(v.stop.allLoads, 3 + v.stop.world.traits.filter(Boolean).length + (v.sun === 'yellow' ? -1 : v.sun === 'dead' ? 2 : 0) + (eyes && v.levels.telescope === 'a' ? 2 : 0), text)
          if (v.stop.offer) { assert.ok(!met.includes(v.stop.offer.what), text); met.push(v.stop.offer.what) }
          assert.ok(!v.stop.next || run.stop < 1 || v.stop.next[0].offer !== v.stop.next[1].offer || !v.stop.next[0].offer, text)
        }
      } else if (verb === 'offer') {
        const what = `${was.stop!.offer!.what} ${a}`
        people += aboard[what] ?? 0
        if (v.home.flying.length > was.home.flying.length) due.push([v.home.flying.at(-1)!.due, was.stop!.offer!.steps])
        if (['village yes', 'settlers no'].includes(what)) { assert.equal(v.sides.worlds.count - was.sides.worlds.count, was.stop!.offer!.points, `${text}: the points`); tick(`they join ${was.stop!.colony ? `yours, +${was.stop!.offer!.points}` : 'nobody'}`) }
        if (!['village yes', 'settlers no', 'mine no', 'freighter no', 'garden no'].includes(what)) post.push(['echo', was.stop!.world.name, outside])
        tick(what)
      } else if (verb === 'ask') {
        const { ask, name } = was.colonies[Number(a) - 1], c = v.colonies[Number(a) - 1], f = v.home.flying.at(-1)!
        assert.deepEqual([c.state, c.sent, [f.sent, f.out, f.due, f.arrives, f.steps, f.what, f.of]], [ask.after, { turn: v.turn, steps: ask.steps, hurried: ask.hurried, taken: false }, [v.turn, outside, outside + v.travel, ask.arrives, ask.steps, 'colony', name]], text)
        sent.push(name)
        due.push([outside + v.travel, ask.counts])
        post.push([c.state === 'dead' ? 'lost' : 'sent', name, outside])
        if (c.state === 'dead') ended.add(name)
        tick(ask.hurried ? 'hurried' : 'ready')
      } else if (verb === 'help' || verb === 'home') {
        const sealed = (b ?? a) === 'container', to = b ? was.colonies[Number(a) - 1].name : 'Earth', store = b ?? was.home.store
        assert.deepEqual([was.containers - v.containers, v.stores], sealed ? [1, was.stores] : [0, { ...was.stores, [store]: was.stores[store as Store] - N.container }], text)
        assert.deepEqual([v.stop!.send.given, v.visited.at(-1)!.given, v.home.flying.length - was.home.flying.length], [[...was.stop!.send.given, to], [...was.stop!.send.given, to], b ? 0 : 1], text)
        assert.ok(v.stop!.send.given.length <= (v.levels.workshop === 'b' ? 2 : 1), text)
        if (v.stop!.send.given.length > 1) tick('two containers')
        if (!b) due.push([outside + v.travel, was.stop!.send.counts])
        if (b) post = [...post.filter((x) => x[0] !== 'sent' || x[1] !== to || x[2] + N.colonyNews <= outside), ['mended', to, outside]]
        tick(verb)
      } else if (verb === 'load') {
        const n = Number(b ?? 1), free = was.capacity - was.stored
        assert.deepEqual([was.stop!.loads - v.stop!.loads, v.stored - was.stored], [n, Math.min(free, n * N.load)], text)
        assert.ok(free > (n - 1) * N.load, `${text}: a part of each load fits`)
      } else if (verb === 'improve') {
        const x = N.tree.find((y) => y.key === a)!
        assert.deepEqual([was.knowledge.have - v.knowledge.have, v.levels[x.room], run.learned.at(-1)], [x.price, x.level, a], text)
        bought.push(x.name.toLowerCase().split(' ').at(-1)!)
        tick(a)
      } else if (verb === 'leave') people -= Number(a)
      else if (verb === 'build') bought.push(b)
      if (!['end', 'ask', 'home', 'offer', 'leave', 'help', 'improve', 'route'].includes(verb)) assert.deepEqual(v.home, was.home, text)
      assert.equal(v.crews, people, `${text}: nobody appears or disappears`)
      assert.equal(new Set(sent).size, sent.length, `${text}: a colony has sent twice`)
      assert.deepEqual(v.places.map((p) => p.colony), v.places.map((_, k) => v.colonies.find((c) => c.stop === k)?.id ?? null), `${text}: which place has which colony`)
      if (v.stop) assert.equal(v.stop.colony, v.colonies.find((c) => c.here)?.id ?? null, text)
      assert.equal(v.hexes.reduce((n, h) => n + h.beds, 0), v.beds, `${text}: the beds of each homes`)
      for (const c of v.colonies) {
        const since = v.outside - run.colonies[c.id - 1].out - (v.levels.antenna === 1 ? 12 : 8), none = !!c.sent || c.state === 'dead'
        assert.deepEqual([c.here, c.ready, c.readyIn, c.waits], [c.stop === v.stop?.number, !none && since >= 0, none ? null : Math.max(0, -since), none || since < 0 ? null : since], `${text}: the delivery of ${c.name}`)
      }
      // secrets
      for (const w of v.stop?.next ?? (v.flight?.world ? [v.flight.world] : [])) {
        const real = run.setup.systems.flat().flatMap((s) => s.worlds).find((x) => x.name === w.name)!, sure = w.rock ? 5 : ['yellow', 'red'].includes(w.sun) ? 1 : 0
        assert.ok(w.traits.every((x, k) => x === null || x === real.flaws[k]), text)
        const known = w.traits.filter((x) => x !== null).length, most = w.sun === 'young' ? sure : Math.min(5, sure + (v.levels.telescope === 1 ? 3 : 5))
        assert.ok(known >= sure && known <= most, `${text}: ${known} of ${w.name}`)
        if (v.hexes.some((h) => h.module === 'telescope' && !h.dim)) assert.equal(known, most, text)
      }
      if (i % 7 === 0) assert.deepEqual({ ...view(otherwise(run, v)), missed: null }, { ...v, missed: null }, `${text}: the page shows something that the player cannot know`) // missed: what would have been, and that is no secret after the end
      if (before && command !== 'end' && command !== 'improve big-mirror') assert.deepEqual(undo(run), before, `${text}, taken back`)
    }
    for (const type of ['thanks', 'born', 'hungry', 'dark', 'lost', 'mended', 'home', 'fed', 'slower', 'sent', 'echo'] as const) if (letters(run, type).length) tick(type)
    if (run.over === 'time') assert.deepEqual(run.news.flatMap((m) => (['colony', 'sent', 'mended', 'lost', 'echo'].includes(m.type) && 'name' in m ? [`${m.type} ${m.name} ${m.out} ${m.due}`] : [])).sort(), post.map((x) => `${x.join(' ')} ${Math.min(x[2] + N.colonyNews, run.outside)}`).sort(), `every letter of seed ${seed}`)
    tick(`over: ${run.over}`)
    assert.deepEqual(replay(seed, begin, run.commands), run, `replay of seed ${seed}`)
    if (run.over === 'time') assert.deepEqual([run.counts.length, run.mail], [N.worlds + 1, []])
  }
  const all = [...OFFERS.flatMap((o) => [`${o} yes`, `${o} no`]), ...N.tree.map((x) => x.key), ...SUNS.map((x) => `${x} sun`), 'asteroid', 'past the black hole', 'two containers', 'grown', 'ready', 'hurried', 'taken', 'blind', 'help', 'thanks', 'born', 'hungry', 'dark', 'lost', 'mended', 'home', 'fed', 'slower', 'sent', 'echo', 'over: time', 'over: lost', 'all count', 'they join nobody']
  assert.deepEqual(all.filter((x) => (count[x] ?? 0) < 2), [], `too rare to say anything: ${JSON.stringify(count)}`)
})
