/* The rules of stage 2, sentence by sentence: builds/02_near-zone/rules.md. What a test expects comes from there and from
 * the numbers of the design (N), never from what the code answers. So a test that fails here is a question to the code first. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { N, type Module, type Need, type Store } from '../src/rules/numbers.ts'
import { BUILDABLE, CREWED, STORES, WORST, act, capacity, forecast, hexAt, newRun, price, Refusal, replay, result, stored, traitsRead, undo, type Hex, type Message, type Run, type Side, type Start, type State } from '../src/rules/run.ts'
import { flyOn, inWords, needsYou, options, reasons, rim, tryOut, view, type View } from '../src/rules/view.ts'
import { dice, makeSetup, NEEDS, OFFERS, SHIPS, TRAITS, type Offer, type Setup, type World } from '../src/rules/world.ts'

// ------------------------------------------------------------------------------------------------ a way made by hand
const turns = (...flights: number[]) => flights.reduce((out, n) => [...out, out.at(-1)! + n], [1])
const bad = (traits: string) => TRAITS.map((t) => traits.includes(t))

/** Flights of 5 turns, and nothing on the way: no flaws, no offers. worlds: what is wrong with world 1, 2 and so on, on both sides. */
function way(worlds: string[] = [], change: Partial<Setup> = {}): Setup {
  const world = (side: string, i: number): World => ({ name: `${side} ${i + 1}`, flaws: bad(worlds[i] ?? ''), look: [0, 1, 2, 3, 4] })
  return { ship: 'known', need: 'food', stops: turns(5, 5, 5, 5, 5, 5, 5), offers: [], worlds: [[], ...Array.from({ length: N.worlds }, (_, i) => [world('Left', i), world('Right', i)])], ...change }
}
const start = (worlds?: string[], change?: Partial<Setup>, begin: Start = 'full') => newRun(1, begin, way(worlds, change))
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
const calmly = (run: Run, stops = 1) => { while (stops--) calmUntil(run, run.setup.stops[run.stop + 1]); return run }
/** Enough to fill a container from any store, and a sealed one. */
const rich = (run: Run) => Object.assign(fill(run), { containers: 1 })
const landed = (run: Run) => run.counts.at(-1)!
/** How many traits you know: of both next worlds at a stop, and of the world ahead in flight. */
const seen = (run: Run) => view(run).stop!.next!.worlds.map((w) => w.traits.filter((x) => x !== null).length)
const ahead = (run: Run) => view(run).flight!.world!.traits.filter((x) => x !== null).length
const first = (run: Run) => view(run).colonies[0]
const flights = (run: Run) => run.flying.map((f) => [f.arrives, f.steps])
const letters = <T extends Message['type']>(run: Run, type: T) => run.news.filter((m): m is Extract<Message, { type: T }> => m.type === type)
const names = (list: { q: number; r: number; module: Module | null }[]) => list.map((h) => `${h.module} ${h.q},${h.r}`)
/** What a farm costs on this hex, which is empty. */
const cost = (run: Run, q = 2, r = 1) => (price(run, q, r, 'farm') as { cost: number }).cost
const FULL = N.module - N.cardBuild, CHEAP = FULL - N.workshop // the card Build alone, and with a workshop
/** How many steps it gets worse at home when you leave this world. */
const worse = (stop: number) => (stop < 1 ? 0 : stop < N.worseFrom ? N.worse : N.worseLate)

/** A copy of this moment, without old letters and other things of the past: that is much faster. */
const copy = (run: Run): Run => ({ ...structuredClone({ ...run, setup: null, news: run.news.filter((m) => m.arrives === run.turn), log: run.log.slice(-1), commands: [] }), setup: run.setup })
/** Why the run refuses this command, or null. A copy tries it, so the run does not change. */
const refusal = (run: Run, command: string) => { try { act(copy(run), command); return null } catch (e) { if (e instanceof Refusal) return e.message; throw e } }
/** Do this if it is allowed. */
const attempt = (run: Run, command: string) => { try { act(run, command); return true } catch (e) { if (e instanceof Refusal) return false; throw e } }
const refused = (run: Run, command: string, why: RegExp) => {
  const before = structuredClone(run)
  assert.throws(() => act(run, command), (e) => e instanceof Refusal && why.test(e.message), command)
  assert.deepEqual(run, before, `"${command}" changed something`)
}

/** A run on world 2, where this offer waits. */
function at(offer: Offer, flaws = 'water soil', change: Partial<Setup> = {}): Run {
  const run = calmly(start(['', flaws], { offers: [offer, ...OFFERS.filter((x) => x !== offer)], ...change }), 2)
  assert.equal(view(run).stop!.offer!.what, offer)
  return run
}

/** The three rows of the table in the design, for a run about food: what is wrong with the world, who stays, and the steps they send. Gravity kills, but Earth does not look for it. */
const KINDS = [['struggling', 'soil', 2, N.sends.struggling], ['strong', 'soil', 3, N.sends.strong], ['wanted', 'gravity', 3, N.sends.wanted]] as const
const fallen = (kind: string): State => (kind === 'struggling' ? 'dead' : 'struggling')

// ------------------------------------------------------------------------------------------------ the start of a run
test('the ship at launch: 12 beds, 6 posts, two empty hexes, no sealed container, and nobody loses a bed', () => {
  const run = start(), v = view(run)
  assert.equal(v.beds, 2 * N.room)
  assert.equal(v.crews - v.idle, 6)
  assert.deepEqual([v.crews, v.capacity, v.stores], [N.crews, 12 * N.hold, { food: N.food, energy: N.energy, materials: N.materials }])
  assert.deepEqual([v.year.food, v.year.energy], [2 * N.farm - N.crews, 3 * N.reactor - 7 - 3 * N.engine]) // seven modules use energy, and 12 hexes need 3 engines
  assert.deepEqual(names(v.hexes.filter((h) => !h.module)).sort(), ['null 2,1', 'null 3,0'], 'there is no lab')
  assert.deepEqual([v.home.children, v.focus, v.stop!.loads, v.containers], [N.children, 'build', N.loads, 0])
  assert.deepEqual([v.year.made.food, cost(run)], [2 * N.farm, CHEAP], 'on turn 1 every crew has worked there before')
})

test('the three ships: rooms, crews and food at launch', () => {
  const known = view(start())
  for (const ship of SHIPS) {
    const v = view(start([], { ship }))
    assert.deepEqual([v.crews, v.hexes.length - known.hexes.length, v.stores.food], { known: [N.crews, 0, N.food], long: [N.ships.long.crews, 1, N.food], full: [N.ships.full.crews, 0, N.ships.full.food] }[ship], ship)
    assert.equal(v.hexes.some((h) => h.module === 'telescope'), ship !== 'full')
    assert.equal(v.hexes.filter((h) => !h.module).length, ship === 'known' ? 2 : 3)
    assert.equal(v.year.used.engines, Math.ceil(v.hexes.length / N.perEngine) * N.engine, 'rounded up: one hex more on the long ship burns one energy more')
    assert.ok(v.idle >= 0 && v.crews <= v.beds, ship)
  }
  assert.equal(hexAt(start([], { ship: 'long' }), 2, 2)!.module, null)
})

test('the dice deal nine starts, all about equally often, and a first campaign is always about food with the known ship', () => {
  const name = (s: Setup) => `${s.ship} ${s.need}`, seen = new Map<string, number>(), begin = new Set<string>()
  for (let seed = 0; seed < 2700; seed++) { const k = name(makeSetup(seed, 'full')); seen.set(k, (seen.get(k) ?? 0) + 1); begin.add(name(makeSetup(seed, 'first'))) }
  assert.deepEqual([...seen.keys()].sort(), SHIPS.flatMap((s) => NEEDS.map((n) => `${s} ${n}`)).sort())
  assert.ok([...seen.values()].every((n) => n > 230 && n < 370), [...seen.values()].join())
  assert.deepEqual([...begin], ['known food'])
})

test('the dice make a way of six worlds: flights of 4 to 6 turns, half of all traits are flaws, and every offer once', () => {
  const lengths = new Set<number>(), looks = TRAITS.map(() => 0)
  let flaws = 0, all = 0
  for (let seed = 0; seed < 300; seed++) {
    const s = makeSetup(seed, 'full'), worlds = s.worlds.flat()
    assert.deepEqual([s.stops[0], s.stops.length, s.worlds.map((w) => w.length)], [1, N.worlds + 2, [0, ...Array(N.worlds).fill(2)]])
    s.stops.slice(1).forEach((t, i) => lengths.add(t - s.stops[i]))
    assert.deepEqual([...s.offers].sort(), [...OFFERS].sort())
    assert.equal(new Set(worlds.map((w) => w.name)).size, 2 * N.worlds, 'no name twice')
    for (const w of worlds) { flaws += w.flaws.filter(Boolean).length; all += w.flaws.length; assert.equal(new Set(w.look).size, TRAITS.length); w.look.slice(0, N.seen).forEach((i) => looks[i]++) }
  }
  assert.deepEqual([...lengths].sort(), Array.from({ length: N.jumpMax - N.jumpMin + 1 }, (_, i) => N.jumpMin + i))
  assert.ok(Math.abs(flaws / all - N.flawChance) < 0.02, `${flaws} of ${all}`)
  assert.ok(looks.every((n) => Math.abs(n * TRAITS.length / all - N.seen / TRAITS.length) < 0.03), `the telescope sees each trait equally often: ${looks}`)
})

test('from turn 1 on you see when you land and when you reach the edge, but not what waits there', () => {
  const run = newRun(7, 'full'), { stops } = run.setup, last = N.worlds + 1
  assert.deepEqual(view(run).places, stops.map((turn, i) => ({ kind: i === 0 ? 'earth' : i === last ? 'edge' : 'world', turn, name: i ? null : 'Earth', colony: null })))
  act(run, 'route right')
  assert.deepEqual(view(run).places.map((p) => p.name), stops.map((_, i) => (i === 0 ? 'Earth' : i === 1 ? run.setup.worlds[1][1].name : null)))
})

// ------------------------------------------------------------------------------------------------ the ship
test('prices follow the design, the discounts add up, and a new hex costs as much as the hull has hexes', () => {
  const run = fill(start()), off = N.workshop + N.cardBuild, hull = 12
  assert.deepEqual(price(run, 2, 1, 'farm'), { cost: N.module - off, turns: N.moduleTurns, grows: false, changes: null })
  assert.deepEqual(price(run, 2, 0, 'homes'), { cost: N.module - off, turns: N.moduleTurns, grows: false, changes: 'farm' })
  assert.deepEqual(price(run, 0, 1, 'hull'), { cost: hull - off, turns: N.hexTurns, grows: true, changes: null })
  assert.deepEqual(price(run, 0, 1, 'farm'), { cost: hull - off + N.module - off, turns: N.hexTurns + N.moduleTurns, grows: true, changes: null }, 'both in one job')
  act(run, 'crew 2,-1 off')
  assert.equal(cost(run), FULL, 'a workshop needs a crew')
  go(run, 'crew 2,-1 on', 'focus grow')
  assert.equal(cost(run), N.module - N.workshop)
  next(go(run, 'build 0,1 hull'))
  assert.deepEqual([hexAt(run, 0, 1)!.module, view(run).capacity], [null, (hull + 1) * N.hold], 'empty, and it holds as much as every other')
  assert.deepEqual(price(run, 0, 2, 'hull'), { cost: hull + 1 - N.workshop, turns: N.hexTurns, grows: true, changes: null })
})

test('a second workshop gives no second discount', () => {
  const run = fill(start())
  until(go(run, 'build 2,1 workshop'), 2 + N.moduleTurns)
  assert.equal(run.hexes.filter((h) => h.module === 'workshop' && h.crew && h.steady).length, 2)
  assert.equal(cost(run, 3, 0), CHEAP)
})

test('one building at a time: you pay when it starts, and it is there when it is done', () => {
  const run = fill(start())
  act(run, 'build 0,1 homes')
  assert.equal(run.stores.materials, 20 - (12 + N.module - 2 * (N.workshop + N.cardBuild)))
  refused(run, 'build 2,1 farm', /one thing at a time/)
  refused(run, 'build 0,1 farm', /working on this room/)
  const done = 1 + N.hexTurns + N.moduleTurns
  until(run, done - 1)
  assert.deepEqual([hexAt(run, 0, 1), view(run).extra], [undefined, { q: 0, r: 1, done, what: 'homes' }])
  next(run)
  assert.equal(hexAt(run, 0, 1)!.module, 'homes')
  fill(run)
  act(run, 'build 2,1 farm')
})

test('a finished module takes a crew without work by itself. Like every new crew it makes nothing until the next turn, but the room uses its energy already', () => {
  const run = until(go(fill(start()), 'build 2,1 farm'), 1 + N.moduleTurns), made = () => [view(run).year.made.food, view(run).year.used.modules]
  assert.deepEqual([hexAt(run, 2, 1)!.crew, ...made()], [true, 2 * N.farm, 8])
  assert.deepEqual(letters(run, 'ready'), [{ type: 'ready', what: 'farm', staffed: true, sent: run.turn, arrives: run.turn }])
  next(run)
  assert.deepEqual(made(), [3 * N.farm, 8])
  const busy = go(fill(start()), 'build 2,1 farm')
  busy.crews = 6 // nobody is free
  until(busy, 1 + N.moduleTurns)
  assert.deepEqual([hexAt(busy, 2, 1)!.module, hexAt(busy, 2, 1)!.crew, view(busy).year.used.modules], ['farm', false, 7], 'without a crew it uses none')
  const homes = until(go(fill(start()), 'build 3,0 homes'), 1 + N.moduleTurns)
  assert.deepEqual([view(homes).beds, view(homes).year.used.modules], [3 * N.room, 8], 'homes need no crew, so they work at once')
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

test('every module can be changed, except the antenna. It is gone at once, and its crew has nothing to do. You pay first, so a workshop still makes its own change cheaper', () => {
  for (const h of start().hexes) {
    const run = fill(start()), idle = view(run).idle, what = h.module === 'homes' ? 'farm' : 'homes'
    if (h.module === 'antenna') { for (const x of BUILDABLE) refused(run, `build ${h.q},${h.r} ${x}`, /antenna stays/); continue }
    if (h.module) refused(run, `build ${h.q},${h.r} ${h.module}`, /already/)
    act(run, `build ${h.q},${h.r} ${what}`)
    assert.deepEqual([hexAt(run, h.q, h.r)!.module, view(run).idle, run.stores.materials], [null, idle + (CREWED.includes(h.module!) ? 1 : 0), 20 - CHEAP], `${h.module} to ${what}`)
  }
  refused(start(), 'build 2,1 antenna', /antenna/)
  refused(start(), 'build 2,1 lab', /You can build homes, a farm, a reactor, a workshop, a telescope/)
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
    assert.deepEqual([run.stores.materials, o.turns, o.full], [0, run.jobs[0].done - run.turn, ('module' in h ? 0 : 12) + N.module])
    while (run.jobs.length) next(run)
    assert.equal(view(run).beds, beds(run.hexes), `${what} on ${h.q},${h.r}`)
    assert.equal(o.beds, beds(run.hexes) - now, `${what} on ${h.q},${h.r}`)
    if (!CREWED.includes(what) || o.beds >= 0) continue
    less++
    act(run, `crew ${h.q},${h.r} off`)
    assert.equal(view(run).beds, now + o.beds, 'nobody works there, and it is just as loud')
  }
  assert.ok(less > 5, 'on some hexes a loud module does cost beds')
})

test('until the next turn a crew in a new job makes nothing and makes nothing cheaper, but its room uses its energy already. It loses nothing if it goes straight back', () => {
  const run = start(), now = () => { const { made, used } = view(run).year; return [made.food, made.energy, cost(run), used.modules] }
  const crews = (say: string) => go(run, ...['2,0', '0,0', '2,-1'].map((at) => `crew ${at} ${say}`)) // of a farm, a reactor and the workshop
  const all = [2 * N.farm, 3 * N.reactor, CHEAP, 7], less = [N.farm, 2 * N.reactor, FULL]
  assert.deepEqual(now(), all)
  crews('off')
  assert.deepEqual(now(), [...less, 5], 'nobody works there')
  crews('on')
  assert.deepEqual(now(), all, 'they went straight back')
  next(crews('off'))
  crews('on')
  assert.deepEqual(now(), [...less, 7], 'they are new there')
  run.stores.energy = 0 // two reactors make 6, and the ship needs 10
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1', 'telescope 3,1', 'homes 4,0', 'homes 5,0'], 'and what uses energy can go dark')
  next(run)
  assert.deepEqual(now(), all)
})

test('crews have no names: whoever goes to a post that had a crew when the turn began loses nothing. A post that was empty then makes nothing on this turn', () => {
  const now = (run: Run) => { const { made } = view(run).year; return [made.food, made.energy, cost(run)] }
  const left = go(onward(start()), 'leave 5') // four had no work, and the fifth worked in the workshop
  assert.deepEqual([view(left).idle, ...now(left)], [0, 2 * N.farm, 3 * N.reactor, FULL])
  go(left, 'crew 1,1 off', 'crew 2,-1 on')
  assert.deepEqual(now(left), [2 * N.farm, 2 * N.reactor, CHEAP], 'somebody from a reactor stands in for them at once')
  const fresh = onward(start([], { offers: ['sleepers'] }), 2)
  fresh.crews = 6 // everybody works
  go(fresh, 'crew 2,-1 off', 'crew 2,0 off', 'leave 2', 'offer yes', 'crew 2,-1 on', 'crew 2,0 on')
  assert.deepEqual(now(fresh), [2 * N.farm, 3 * N.reactor, CHEAP], 'also people who have only just come aboard')
  const empty = next(go(onward(start()), 'crew 2,-1 off', 'crew 2,0 off')) // two posts are empty when this turn begins
  assert.deepEqual(now(go(empty, 'crew 2,-1 on', 'crew 2,0 on')), [N.farm, 3 * N.reactor, FULL])
  assert.deepEqual(now(next(empty)), [2 * N.farm, 3 * N.reactor, CHEAP])
})

test('who dies of hunger leaves an empty post. Whoever takes it is new there, and starts on the next turn', () => {
  const run = go(fill(onward(start([], { offers: ['wreck'] }))), 'build 2,1 reactor') // with it there are seven posts
  until(run, run.setup.stops[2] - 1)
  Object.assign(run, { crews: 7, hungry: N.freeHungry })
  run.stores.food = 0
  act(run, 'end') // they make 6 food and eat 7
  assert.deepEqual([run.crews, view(run).idle, hexAt(run, 2, -1)!.crew], [6, 0, false], 'the workshop has lost its crew')
  const now = () => [cost(run, 3, 0), view(run).year.used.modules], used = view(run).year.used.modules
  go(run, 'offer yes', 'crew 2,-1 on')
  assert.deepEqual(now(), [FULL, used + 1])
  next(run)
  assert.deepEqual(now(), [CHEAP, used + 1])
})

test('who leaves: first those without work, then the workshop, then farms and reactors, the newest first', () => {
  const empty = (run: Run) => names(run.hexes.filter((h) => CREWED.includes(h.module!) && !h.crew)).sort()
  const old = ['workshop 2,-1', 'farm 2,0', 'farm 3,-1', 'reactor 0,0', 'reactor 1,0'] // all of the same age: farms first, then as in the table of the ship
  for (let n = 1; n < N.crews; n++) assert.deepEqual(empty(go(onward(start()), `leave ${n}`)), old.slice(0, Math.max(0, n - 4)).sort(), `${n} leave, and 4 had no work`)
  for (const what of ['farm', 'reactor']) for (let n = 1; n < N.crews; n++) {
    const run = onward(go(fill(start()), `build 2,1 ${what}`))
    assert.deepEqual(empty(go(run, `leave ${n}`)), [old[0], `${what} 2,1`, ...old.slice(1)].slice(0, Math.max(0, n - 3)).sort(), `${n} leave, and the ${what} is new`)
  }
})

// ------------------------------------------------------------------------------------------------ too little energy or food
test('one module goes dark for each missing unit: workshop, telescope, homes, farms, and never the antenna', () => {
  const run = go(start(), 'crew 0,0 off', 'crew 1,0 off', 'crew 1,1 off'), all = 7 + 3 // what the modules and the engines need
  const order = ['workshop 2,-1', 'telescope 3,1', 'homes 4,0', 'homes 5,0', 'farm 2,0', 'farm 3,-1']
  for (let missing = 0; missing <= all; missing++) {
    run.stores.energy = all - missing
    const y = view(run).year, dark = names(y.dark), lit = (what: string) => 2 - dark.filter((x) => x.startsWith(what)).length
    assert.deepEqual(dark, order.slice(0, missing))
    assert.deepEqual([y.beds, y.made.food], [lit('homes') * N.room, lit('farm') * N.farm])
  }
  act(decide(run), 'end') // both farms are dark
  assert.deepEqual([run.stores.food, run.stores.energy], [N.food - N.crews, 0])
  fill(run)
  assert.deepEqual([view(run).year.dark, view(run).year.made.food], [[], 2 * N.farm], 'on the next turn they work again')
})

test('of each kind the newest goes dark first', () => {
  const run = fill(start())
  go(run, 'build 2,1 homes')
  while (run.jobs.length) next(run)
  next(go(fill(run), 'build 3,0 farm'))
  while (run.jobs.length) next(run)
  next(run)
  for (const h of run.hexes) if (h.module === 'reactor' && h.crew) act(run, `crew ${h.q},${h.r} off`)
  run.stores.energy = 0
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1', 'telescope 3,1', 'homes 2,1', 'homes 4,0', 'homes 5,0', 'farm 3,0', 'farm 2,0', 'farm 3,-1'])
})

test('dark is for this turn only, and a module without a crew uses no energy', () => {
  const run = decide(start())
  run.stores.energy = 0 // the ship makes one less than it needs
  assert.deepEqual(names(view(run).year.dark), ['workshop 2,-1'])
  const other = go(structuredClone(run), 'crew 3,-1 off')
  assert.deepEqual([view(other).year.dark, view(other).year.energy], [[], 0], 'you choose what stands still')
  act(run, 'end')
  assert.deepEqual([run.stores.energy, letters(run, 'dark').map((m) => m.modules)], [0, [['workshop']]])
  run.stores.energy = 1
  assert.deepEqual(view(run).year.dark, [])
})

test('on the next turn a dark workshop makes nothing cheaper, and on the turn after that it does again. One of two with light is enough', () => {
  const run = decide(start())
  run.stores.energy = 0
  assert.equal(cost(run), CHEAP, 'it had light until now')
  act(run, 'end')
  assert.deepEqual([letters(run, 'dark')[0].modules, cost(run)], [['workshop'], FULL])
  assert.equal(cost(next(run)), CHEAP)
  for (const [missing, costs] of [[1, CHEAP], [2, FULL]] as const) {
    const two = until(go(fill(start()), 'build 2,1 workshop'), 2 + N.moduleTurns) // both work, and the ship makes two less than it needs
    two.stores.energy = 2 - missing
    act(two, 'end')
    assert.deepEqual([letters(two, 'dark')[0].modules.length, cost(two, 3, 0)], [missing, costs])
  }
})

test('who lands with a dark telescope sees nothing of the next worlds, or only what Scout shows. The offers stay in sight, and what is read stays known', () => {
  for (const [missing, sees] of [[1, N.seen], [2, 0]] as const) {
    const run = go(until(start([], { offers: [...OFFERS] }), 5), 'crew 1,1 off') // two reactors make 6, and the ship needs 10
    run.stores.energy = 4 - missing
    act(run, 'end')
    assert.deepEqual([letters(run, 'dark')[0].modules, run.atStop], [['workshop', 'telescope'].slice(0, missing), true])
    assert.deepEqual([seen(run), view(run).stop!.next!.worlds.map((w) => w.offer)], [[sees, sees], OFFERS.slice(0, 2)])
    const more = sees + N.cardScout
    assert.deepEqual(seen(go(run, 'focus scout', 'crew 1,1 on')), [more, more], 'Scout does not need the telescope')
    next(run)
    assert.equal(ahead(run), N.seen + N.cardScout, 'with light it looks at the world ahead')
    act(run, 'crew 1,1 off')
    run.stores.energy = 2
    act(run, 'end')
    assert.deepEqual([letters(run, 'dark').at(-1)!.modules, ahead(run)], [['workshop', 'telescope'], N.seen + N.cardScout])
  }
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

test('a new crew comes every 6 turns, and 1 turn sooner as long as you have Grow', () => {
  for (const [card, wait] of [['build', N.birth], ['grow', N.birth - N.cardGrow]] as const) {
    const run = start(), came: number[] = []
    Object.assign(run.stores, { food: 30, energy: 20, materials: 0 }) // nobody goes hungry before the first one comes
    if (card !== 'build') act(run, `focus ${card}`)
    assert.deepEqual(view(run).coming.filter((c) => c.what === 'born').map((c) => c.turn), [1 + wait])
    while (came.length < 2) { const was = run.crews; if (next(run).crews > was) came.push(run.turn) }
    assert.deepEqual(came, [1 + wait, 1 + 2 * wait], card)
    assert.deepEqual(letters(run, 'born').map((m) => [m.arrives, m.crews]), came.map((turn, i) => [turn, N.crews + 1 + i]))
  }
  const run = onward(go(start([], { stops: turns(N.birth - N.cardGrow, 5, 5, 5, 5, 5, 5) }), 'focus grow')) // the first one comes when you land
  assert.equal(letters(run, 'born')[0].arrives, run.turn)
  Object.assign(run.stores, { food: 30, energy: 20, materials: 0 })
  assert.deepEqual(view(go(run, 'focus build')).coming.filter((c) => c.what === 'born').map((c) => c.turn), [run.turn + N.birth])
})

test('with Grow a clock that is already past its 5 turns is full at the end of this turn, and then it starts from 0', () => {
  for (const waited of [N.birth - N.cardGrow - 1, N.birth - 1]) { // Grow makes the first one full, and the second one is full already
    const run = start([], { stops: turns(waited, 6, 5, 5, 5, 5, 5) })
    onward(run)
    assert.equal(run.growth, waited)
    assert.equal(view(run).year.birthIn, N.birth - waited)
    go(run, 'focus grow')
    assert.deepEqual([view(run).year.born, view(run).year.birthIn], [true, 1])
    const { turn } = next(run)
    assert.deepEqual([letters(run, 'born').map((m) => m.arrives), run.growth, run.crews], [[turn], 0, N.crews + 1])
    until(run, turn + N.birth - N.cardGrow)
    assert.deepEqual(letters(run, 'born').map((m) => m.arrives), [turn, turn + N.birth - N.cardGrow])
  }
})

test('full homes, hunger and dark homes stop the clock of a birth, and then it goes on. It does not start again', () => {
  const trouble: Record<string, (run: Run) => void> = {
    full: (run) => { run.crews = view(run).beds },
    hungry: (run) => { run.stores.food = 0 },
    dark: (run) => { run.stores.energy = 0; hexAt(run, 0, 0)!.crew = false }, // four units are missing: both homes go dark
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
  assert.equal(view(run).capacity, 12 * N.hold)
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

  const last = fill(start())
  go(last, 'crew 2,-1 off', 'build 3,1 homes', 'route left')
  last.crews = 5 // they make 1 food and 1 energy more than they use, and there is one free place
  last.stores.materials = 12 * N.hold - 41
  assert.deepEqual([view(last).year.food, view(last).year.energy], [1, 1])
  act(last, 'end')
  assert.deepEqual([last.stores.food, last.stores.energy], [20, 21])
})

test('you can take a load if at least a part of it fits, and the rest of it is lost. The next one needs a place of its own', () => {
  for (let free = 0; free <= N.loads * N.load; free++) for (let n = 1; n <= N.loads; n++) {
    const run = start(), fit = Math.ceil(free / N.load), command = `load food ${n}`
    Object.assign(run.stores, { food: 0, energy: 0, materials: 12 * N.hold - free })
    if (n > fit) { refused(run, command, fit > 1 ? new RegExp(`Only ${fit} supplies fit`) : fit ? /Only 1 supply fits/ : /full/); continue }
    act(run, command)
    assert.deepEqual([run.stores.food, run.loads], [Math.min(free, n * N.load), N.loads - n], `${n} loads, and ${free} places are free`)
  }
})

// ------------------------------------------------------------------------------------------------ commands
test('refused commands change nothing', () => {
  const run = go(start(), `drop materials ${N.materials - CHEAP + 1}`)
  const all: [string, RegExp][] = [
    ['end', /next world first/], ['route up', /left or right/], ['leave 1', /on Earth/], ['home hold', /on Earth/], ['home container', /on Earth/], ['home', /container or hold/], ['ask 1', /no colony yet/], ['help 1 food', /no colony yet/],
    ['offer yes', /Nobody offers/], ['offer maybe', /yes or no/], ['load food 9', /supplies are left/], ['load food 0', /how many/], ['load gold', /food, energy or materials/], ['open food', /no sealed container/], ['drop food 16', /You have 15/], ['drop food 0', /how much/],
    ['crew 3,1 on', /need a crew/], ['crew 2,1 on', /need a crew/], ['crew 9,9 on', /need a crew/], ['crew 2,0 on', /works here already/], ['crew 2,0', /on or off/], ['crew here on', /which room/], ['build 2,1 farm', /costs/], ['focus build', /already/], ['focus rest', /build, grow or scout/], ['dance', /do not know/], ['', /do not know/],
  ]
  for (const [command, why] of all) refused(run, command, why)
  for (const c of ['end', 'build 2,1 farm', 'crew 2,0 off', 'load food 1', 'drop food 1', 'open food', 'leave 1', 'home hold', 'ask 1', 'help 1 food', 'focus grow', 'offer yes', 'route left']) refused(run, `${c} 1`, new RegExp(`too long.*"${c}"`))
  act(run, 'route left')
  act(run, 'end')
  run.containers = 1
  for (const c of ['load food', 'leave 1', 'focus grow', 'route left', 'offer no']) refused(run, c, /Wait until you land/)
  for (const c of ['home hold', 'home container']) refused(run, c, /only from a world/)
  act(run, 'crew 2,0 off')
  refused(run, 'crew 2,0 off', /Nobody works/)
  run.crews = 5 // all of them have work now
  refused(run, 'crew 2,0 on', /Every crew has work/)
  refused(go(fill(structuredClone(run)), 'build 2,0 workshop'), 'crew 2,0 on', /still building here. A free crew starts by itself/)
  act(fill(run), 'build 2,0 homes')
  refused(run, 'crew 2,0 on', /still building here.$/) // nobody works in homes
  onward(run).stores.materials = 0
  go(run, `load food ${run.loads - 1}`)
  refused(run, 'load food 2', /Only 1 supply is left/)
  act(run, 'load food')
  refused(run, 'load food', /No supplies are left/)
  for (const c of ['leave', 'leave 0', 'leave -1', 'leave all']) refused(run, c, /how many crews/)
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

test('a run that is over takes no commands', () => {
  const time = onward(go(onward(start(), N.worlds), 'leave 1')), lost = Object.assign(go(onward(start()), 'leave 9', 'route left'), { hungry: N.freeHungry })
  lost.hexes.forEach((h) => { h.crew = false }) // nobody works, so the last crew starves
  lost.stores.food = 0
  for (const over of [time, go(lost, 'end')]) {
    assert.equal(over.over, over === time ? 'time' : 'lost')
    for (const c of ['end', 'load food', 'drop food 1', 'open food', 'build 2,1 farm', 'crew 2,0 off', 'leave 1', 'home hold', 'ask 1', 'help 1 food', 'focus grow', 'offer no', 'route left']) refused(rich(over), c, /This run is over/)
  }
})

test('in flight you can do all that needs no world: build, move crews, open a container, throw stores away and ask', () => {
  const run = fill(next(go(onward(go(onward(start()), 'leave 1')), 'leave 2')), 10)
  run.containers = 1
  go(run, 'build 2,1 farm', 'crew 2,0 off', 'drop food 4', 'open energy', 'ask 1', 'ask 2')
  assert.deepEqual([run.stores, run.containers, run.jobs.length, hexAt(run, 2, 0)!.crew], [{ food: 6, energy: 10 + N.container, materials: 10 - CHEAP }, 0, 1, false])
  assert.deepEqual(flights(run), [[run.turn + N.delay, N.sends.struggling], [run.turn + N.delay, N.sends.wanted]])
})

test('the page shows the stop, the way, the colonies and the rooms as they are', () => {
  const run = go(fill(onward(go(onward(start(['air soil', 'air gravity'])), 'leave 3'))), 'leave 2', 'crew 2,0 off', 'build 3,1 homes', 'home hold', 'ask 1', 'focus grow')
  run.containers = 1
  const v = view(run), s = v.stop!, room = (q: number, r: number) => { const h = view(run).hexes.find((x) => x.q === q && x.r === r)!; return [h.crew, h.works, h.beds, h.job] }
  assert.deepEqual([s.number, s.deadly, s.loads, s.allLoads, s.colony, s.turned, s.send.given, v.containers], [2, 1, N.loads + 2 * N.flawLoads, N.loads + 2 * N.flawLoads, 2, true, 'Earth', 1])
  assert.deepEqual(v.colonies.map((c) => [c.id, c.name, c.stop, c.here]), [[1, 'Left 1', 1, false], [2, 'Left 2', 2, true]])
  assert.deepEqual(v.places.map((p) => p.colony), [null, 1, 2, ...Array(N.worlds - 1).fill(null)])
  assert.deepEqual(v.visited.map((w) => [w.name, TRAITS.filter((_, i) => w.traits[i]).join(' '), w.given]), [['Earth', '', null], ['Left 1', 'air soil', null], ['Left 2', 'air gravity', 'Earth']])
  assert.deepEqual(v.coming.filter((c) => c.what === 'flying').map((c) => [c.turn, c.steps, c.name]), [[run.turn + N.delay, N.containerSteps, undefined], [run.turn + N.delay, N.sends.strong, 'Left 1']])
  assert.deepEqual([room(2, 0), room(3, -1), room(4, 0), room(3, 0)], [[false, false, 0, null], [true, true, 0, null], [false, true, N.room, null], [false, false, 0, null]])
  assert.deepEqual(room(3, 1), [false, false, 0, { what: 'homes', done: run.turn + N.moduleTurns }])
  go(next(run), 'crew 2,0 on')
  assert.deepEqual(room(2, 0), [true, false, 0, null], 'somebody new is there')
  next(run)
  assert.deepEqual(room(2, 0), [true, true, 0, null])
})

test('trying a command on the page does not touch the run, and tells nobody what the next turn or Scout would show', () => {
  const run = fill(onward(start())), before = structuredClone(run)
  assert.equal((tryOut(run, 'leave 2', 'ask 1') as View).colonies[0].state, 'struggling')
  assert.match(tryOut(run, 'leave 2', 'ask 7') as string, /which colony/)
  for (const last of ['end', ' END ', 'focus scout', 'focus  scout']) assert.equal(typeof tryOut(run, 'route left', last), 'string', last)
  assert.deepEqual(run, before)
})

test('undo takes back one step of every kind, but not the end of a turn and not what Scout has shown', () => {
  const run = newRun(1, 'full', way([], { offers: ['wreck', 'mine'] }))
  const on = (...commands: string[]) => {
    for (const c of commands) {
      const before = structuredClone(run)
      act(run, c)
      assert.deepEqual(undo(run), before, c)
    }
  }
  assert.equal(undo(run), null, 'nothing has happened yet')
  on('load food 3', 'drop food 2', 'crew 2,0 off', 'crew 2,0 on', 'build 2,1 farm', 'route right', 'route left')
  while (run.stop < 1) { act(run, 'end'); assert.equal(undo(run), null) }
  on('load food 3', 'leave 1', 'help 1 food', 'ask 1', 'route left')
  while (run.stop < 2) { act(run, 'end'); assert.equal(undo(run), null) }
  on('offer no', 'open food', 'home hold', 'leave 3', 'ask 2', 'load food 1', 'focus grow')
  const other = go(start(), 'load food 1', 'focus scout')
  assert.equal(undo(other), null)
  act(other, 'load food 1')
  assert.equal(undo(undo(other)!), null, 'also not after something else')
  const last = start()
  while (last.stop < N.worlds) go(decide(last), 'end')
  const before = structuredClone(last)
  assert.deepEqual(undo(go(last, 'focus scout')), before, 'after the sixth world there is nothing to see, so nothing has been learned')
})

test('what cannot be taken back does not depend on how the command is written', () => {
  for (const [before, command] of [['load food', 'focus  scout'], ['route left', 'end now']]) {
    const run = go(start(), before)
    if (attempt(run, command)) assert.equal(undo(run), null, `"${command}" was accepted, and undo takes it back`)
  }
})

// ------------------------------------------------------------------------------------------------ the need at home
test('the need: it starts at step 1 in a first campaign and at 2 in a later one, and each world you leave makes it worse. The launch costs nothing, in flight nothing changes, and the edge counts like a stop', () => {
  for (const begin of ['first', 'full'] as const) {
    const run = start([], {}, begin), steps = Array.from({ length: N.worlds + 1 }, (_, i) => Math.min(WORST, N.startStep[begin] + Array.from({ length: i }, (_, k) => worse(k + 1)).reduce((sum, n) => sum + n, 0)))
    while (!run.over) {
      const v = view(run), n = run.counts.length // so many arrivals before this turn
      assert.deepEqual([v.home.step, v.home.stored], [steps[v.stop ? Math.max(0, n - 1) : n], 0], `turn ${run.turn}`)
      assert.deepEqual(v.home.ahead, { turn: run.setup.stops[n + 1], step: steps[n], stored: 0, lost: N.lost[steps[n]], takes: null }, `turn ${run.turn}`)
      next(run)
    }
    assert.deepEqual(run.counts, steps.map((step, i) => ({ turn: run.setup.stops[i + 1], stop: i + 1, step, lost: N.lost[step] })))
    assert.equal(view(run).home.children, N.children - steps.reduce((sum, s) => sum + N.lost[s], 0))
  }
})

test('each flight makes it 2 steps worse, and 3 from world 5 on. The page says it for the next flight and for the one after it, and the office writes once, when you land on world 5', () => {
  assert.deepEqual(Array.from({ length: N.worlds + 1 }, (_, stop) => worse(stop)), [0, N.worse, N.worse, N.worse, N.worse, N.worseLate, N.worseLate], 'the last two flights')
  for (const begin of ['first', 'full'] as const) {
    const run = start([], {}, begin)
    for (let stop = 0; stop <= N.worlds; stop++) {
      const says = { now: worse(stop), next: stop < N.worlds ? worse(stop + 1) : 0 }
      run.need = 0 // so that every step shows
      assert.deepEqual([view(run).home.worse, view(run).home.ahead.step, letters(run, 'faster').length], [says, worse(stop), stop < N.worseFrom ? 0 : 1], `world ${stop}`)
      next(run)
      assert.deepEqual([view(run).home.worse, view(run).home.step, view(run).home.ahead.step], [says, worse(stop), worse(stop)], `after world ${stop}`)
      onward(run)
      assert.equal(landed(run).step, worse(stop))
    }
    const turn = run.setup.stops[N.worseFrom]
    assert.deepEqual(letters(run, 'faster'), [{ type: 'faster', worse: N.worseLate, sent: turn, arrives: turn }], begin)
  }
})

test('what lands on the turn on which you arrive still helps, and one turn later it does not', () => {
  const step = N.lost.findIndex((n) => n > 0) // the first step that costs a child. The flight makes it that bad
  for (const [flight, saved] of [[N.delay, true], [N.delay - 1, false]] as const) {
    const run = fill(onward(start([], { stops: turns(5, flight, 5, 5, 5, 5, 5) })))
    run.need = step - N.worse
    go(run, 'home hold')
    assert.deepEqual(flights(run), [[run.turn + N.delay, N.containerSteps]])
    assert.equal(view(run).home.ahead.lost, saved ? 0 : N.lost[step])
    onward(run)
    assert.deepEqual([landed(run).step, landed(run).lost], saved ? [step - N.containerSteps, 0] : [step, N.lost[step]])
    onward(run)
    assert.equal(landed(run).step, step - N.containerSteps + N.worse, 'at the stop after it both are the same')
  }
  // the same with a colony, which you can ask on any turn
  for (const [early, saved] of [[N.delay, true], [N.delay - 1, false]] as const) {
    const run = go(onward(start()), 'leave 1')
    run.need = step - N.worse
    go(until(run, run.setup.stops[2] - early), 'ask 1')
    onward(run)
    assert.equal(landed(run).lost, saved ? 0 : N.lost[step])
  }
})

test('a container: a sealed one, or 12 of the store that Earth needs. One at each world, and none from Earth', () => {
  const store: Record<Need, Store> = { food: 'food', medicine: 'energy', room: 'materials' }
  for (const need of NEEDS) {
    const run = fill(start([], { need }))
    run.containers = 1
    refused(run, 'home hold', /Earth/)
    refused(run, 'home container', /Earth/)
    fill(onward(run))
    const sealed = go(structuredClone(run), 'home container')
    assert.deepEqual([sealed.containers, sealed.stores, flights(sealed)], [0, run.stores, [[run.turn + N.delay, N.containerSteps]]])
    refused(sealed, 'home hold', /already/)
    go(run, 'home hold')
    assert.deepEqual([run.stores, run.containers], [{ food: 20, energy: 20, materials: 20, [store[need]]: 20 - N.container }, 1])
    refused(run, 'home container', /already/)
    fill(onward(run), N.container - 1)
    refused(run, 'home hold', new RegExp(`takes ${N.container} ${store[need]}`))
    run.stores[store[need]]++
    assert.equal(refusal(run, 'home hold'), null, 'just enough')
    go(run, 'home container')
    refused(onward(run), 'home container', /no sealed container/)
  }
})

test('at most 2 steps are stored, and they are used up before it gets worse', () => {
  const run = go(fill(onward(start())), 'leave 2', 'ask 1', 'home hold')
  run.need = 1 - N.worse // the flight brings it to step 1, and four steps less are on their way
  assert.deepEqual(flights(run).map((f) => f[1]), [N.sends.wanted, N.containerSteps])
  for (let need = -N.storedSteps; need <= N.worse; need += N.worse) {
    const now = [Math.max(0, need), Math.max(0, -need)], said = view(run).home.ahead
    assert.deepEqual([said.step, said.stored, said.lost], [...now, 0])
    onward(run)
    assert.deepEqual([view(run).home.step, view(run).home.stored], now)
  }
})

test('at step 5 Earth takes a delivery itself: from the colony you left first that is alive and has sent nothing yet', () => {
  const run = start(['water soil', '', 'soil'])
  go(onward(run), 'leave 1') // nobody lives
  go(onward(run), 'leave 2', 'ask 2') // it has sent something
  for (const n of [3, 1]) { run.need = 0; run.crews = 10; go(onward(run), `leave ${n}`) }
  assert.deepEqual(run.colonies.map((c) => c.state), ['dead', 'struggling', 'strong', 'struggling'])
  run.need = WORST - 1
  for (const [takes, sends, after] of [['Left 3', N.sends.strong, 'struggling'], ['Left 4', N.sends.struggling, 'dead']] as const) {
    const children = run.children
    assert.deepEqual(view(run).home.ahead, { turn: run.setup.stops[run.stop + 1], step: WORST, stored: 0, lost: N.lost[WORST], takes }, 'the page says it before you fly on')
    onward(run)
    assert.equal(run.children, children - N.lost[WORST], 'the children are lost all the same')
    assert.deepEqual(letters(run, 'taken').at(-1), { type: 'taken', name: takes, state: after, sent: run.turn, arrives: run.turn })
    assert.deepEqual(flights(run), [[run.turn + N.delay, sends]])
    run.flying = [] // the next stop is at the worst step again
    run.need = WORST
  }
  const none = go(onward(start()), 'leave 2', 'ask 1')
  none.flying = []
  none.need = WORST
  assert.equal(view(none).home.ahead.takes, null, 'no colony is left that could send something')
  onward(none)
  assert.deepEqual([landed(none).lost, none.flying, letters(none, 'taken')], [N.lost[WORST], [], []])
})

test('what Earth takes counts as hurried, also if the colony was ready', () => {
  for (const [kind, flaws, crews, steps] of KINDS) for (const stops of [1, N.readyAfter]) {
    const run = go(onward(start([flaws])), `leave ${crews}`)
    for (let i = 1; i < stops; i++) { run.need = 0; onward(run) }
    run.need = WORST
    onward(run)
    const c = first(run), text = `${kind}, ${stops} stops later`
    assert.deepEqual([c.state, c.sent], [fallen(kind), { turn: run.turn, steps, hurried: true, taken: true }], text)
    assert.deepEqual(flights(run), [[run.turn + N.delay, steps]], text)
    refused(run, 'ask 1', kind === 'struggling' ? /Nobody lives/ : /have sent/)
    onward(run)
    assert.deepEqual(letters(run, 'lost').map((m) => m.arrives), kind === 'struggling' ? [c.sent!.turn + N.colonyNews] : [])
  }
})

test('a step that lands on the turn of your arrival keeps Earth from taking anything', () => {
  const run = go(fill(onward(start([], { stops: turns(5, N.delay, 5, 5, 5, 5, 5) }))), 'leave 2', 'home hold')
  run.need = WORST - 1
  assert.deepEqual([view(run).home.ahead.step, view(run).home.ahead.takes], [WORST - 1, null])
  onward(run)
  assert.deepEqual([landed(run).lost, first(run).sent, first(run).state], [N.lost[WORST - 1], null, 'strong'])
})

test('at the edge the children are counted one last time, but Earth takes nothing there', () => {
  const run = go(onward(start(), N.worlds), 'leave 2'), { children } = run, points = view(run).sides.worlds
  run.need = WORST
  while (!run.over) {
    assert.deepEqual([view(run).home.ahead.lost, view(run).home.ahead.takes], [N.lost[WORST], null])
    next(run)
  }
  assert.deepEqual([run.children, landed(run)], [children - N.lost[WORST], { turn: run.setup.stops.at(-1), stop: N.worlds + 1, step: WORST, lost: N.lost[WORST] }])
  assert.deepEqual([first(run).state, first(run).sent, run.flying, letters(run, 'taken'), view(run).sides.worlds], ['strong', null, [], [], points])
})

// ------------------------------------------------------------------------------------------------ colonies
test('each flaw kills one crew, bad air kills nobody but gives a load, and how many live decides', () => {
  const all: [string, number, number, State][] = [
    ['', 1, 1, 'struggling'], ['', 2, 2, 'strong'], ['air', 1, 1, 'struggling'], ['air', 2, 2, 'strong'], ['water', 1, 0, 'dead'], ['water', 2, 1, 'struggling'], ['soil gravity', 3, 1, 'struggling'],
    ['temperature gravity', 4, 2, 'strong'], ['air water soil temperature gravity', 4, 0, 'dead'], ['air water soil temperature gravity', 5, 1, 'struggling'], ['air water soil temperature gravity', 9, 5, 'strong'],
  ]
  for (const [flaws, left, alive, state] of all) {
    const run = onward(start([flaws])), crews = run.crews
    assert.equal(run.loads, N.loads + N.flawLoads * flaws.split(' ').filter(Boolean).length)
    act(run, `leave ${left}`)
    const c = first(run)
    assert.deepEqual([c.alive, c.state, run.crews], [alive, state, crews - left], `${left} on a world with ${flaws || 'no flaw'}`)
  }
})

test('more people at the same stop are counted together, and the flaws only once', () => {
  const run = onward(start(['soil gravity']))
  for (const [more, alive, state] of [[2, 0, 'dead'], [1, 1, 'struggling'], [1, 2, 'strong']] as const) {
    act(run, `leave ${more}`)
    assert.deepEqual([run.colonies.length, first(run).alive, first(run).state], [1, alive, state])
  }
})

test('you may leave people at any world, but one crew must stay aboard', () => {
  const run = start()
  for (let world = 1; world <= N.worlds; world++) { run.crews = N.crews; go(onward(run), 'leave 1') }
  assert.deepEqual(run.colonies.map((c) => c.stop), [1, 2, 3, 4, 5, 6])
  refused(run, `leave ${run.crews}`, /must stay/)
  go(run, `leave ${run.crews - N.mustStay}`)
  refused(run, 'leave 1', /must stay/)
})

test('Earth looks for two good traits, and here bad air counts too', () => {
  const wants: Record<Need, string[]> = { food: ['soil', 'water'], medicine: ['water', 'temperature'], room: ['air', 'gravity'] }
  for (const need of NEEDS) for (let mix = 0; mix < 32; mix++) {
    const flaws = TRAITS.filter((_, i) => mix >> i & 1), run = onward(start([flaws.join(' ')], { need })), good = !wants[need].some((t) => flaws.includes(t as typeof TRAITS[number]))
    assert.equal(view(run).stop!.world.wanted, good)
    act(run, 'leave 6')
    assert.equal(first(run).wanted, good, `${need}: ${flaws}`)
    assert.equal(first(run).ask.steps, good ? N.sends.wanted : N.sends.strong)
  }
})

test('a colony is ready when you arrive at the third stop after it, and the edge is no stop', () => {
  for (let world = 1; world <= N.worlds; world++) {
    const run = go(onward(start(), world), 'leave 2'), from = world + N.readyAfter
    assert.equal(first(run).readyAt, from <= N.worlds ? from : null)
    for (;;) {
      assert.deepEqual([first(run).ask.hurried, first(run).ask.problem], [run.stop < from, null], `left on world ${world}, now on world ${run.stop}`)
      run.need = 0 // or Earth would help itself
      if (run.stop === N.worlds) break
      next(run)
      assert.equal(first(run).ask.hurried, run.stop < from, 'also in flight')
      if (!run.atStop) onward(run)
    }
  }
})

test('each kind of colony sends what the table says, hurried on any turn just as much as ready. Only the hurry hurts it', () => {
  for (const [kind, flaws, crews, steps] of KINDS) for (const wait of [0, 1, 4, 5, 9, 'ready'] as const) {
    const run = go(onward(start([flaws])), `leave ${crews}`), hurried = wait !== 'ready', after = hurried ? fallen(kind) : first(run).state, text = `${kind}, ${wait}`
    run.need = 0
    if (hurried) until(run, run.turn + wait)
    else for (let i = 0; i < N.readyAfter; i++) { run.need = 0; onward(run) }
    const lands = run.turn + N.delay
    const { counts, ...asked } = first(run).ask
    assert.deepEqual(asked, { steps, hurried, after, arrives: lands, problem: null }, text)
    assert.ok(counts <= steps)
    act(run, 'ask 1')
    assert.deepEqual([flights(run), first(run).state, first(run).sent], [[[lands, steps]], after, { turn: run.turn, steps, hurried, taken: false }], text)
    until(run, lands - 1)
    run.need = WORST
    next(run)
    assert.equal(view(run).home.step, WORST - steps, `${text}: every step counts, and at once`)
  }
})

test('the page says how many steps of a delivery count: what Earth cannot store when it comes is lost', () => {
  const seen: Record<string, number> = {}
  for (const begin of ['first', 'full'] as const) for (const world of [1, 2, 4, 5, 6]) for (let need = -N.storedSteps; need <= WORST; need++) for (const flying of [0, 1, 2]) for (const wait of [0, 1, 3]) {
    const run = rich(go(rich(calmly(start(['']), world)), 'leave 2'))
    if (begin === 'first') run.start = begin // letters and containers are faster there
    until(run, run.turn + wait)
    Object.assign(rich(run), { need, flying: flying ? [{ sent: run.turn, arrives: run.turn + 1, steps: flying, what: 'container' }] : [] })
    const said = first(run).ask.counts, says = view(run).stop?.send.counts, { arrives, steps } = first(run).ask, text = `${begin}, world ${world}, ${wait} turns later, need ${need}, ${flying} on the way`
    const later = (...commands: string[]) => until(go(copy(run), ...commands), arrives).need
    if (first(run).ask.problem) continue
    assert.equal(later() - later('ask 1'), said, `${text}: a colony`)
    if (says !== undefined) assert.equal(later() - later('home container'), says, `${text}: a container`)
    const kind = said === steps ? 'all' : said ? 'some' : 'none'
    seen[kind] = (seen[kind] ?? 0) + 1
  }
  for (const offer of ['sleepers', 'mine', 'freighter'] as const) for (let need = -N.storedSteps; need <= 1; need++) {
    const run = rich(at(offer)), answer = offer === 'sleepers' ? 'no' : 'yes'
    run.need = need
    const { steps } = view(run).stop!.offer!, later = (x: string) => until(go(copy(run), `offer ${x}`), run.turn + view(run).travel).need, other = answer === 'yes' ? 'no' : 'yes'
    assert.equal(later(other) - later(answer), steps, `${offer}, need ${need}`)
  }
  assert.ok(seen.all > 100 && seen.some > 20 && seen.none > 5, JSON.stringify(seen))
})

test('the page says how many points the people here bring if they stay, also if a colony of yours is here already', () => {
  const all: [Offer, string, number, number][] = [ // the offer, the dangers, how many you leave before you answer, and the points of that colony
    ['village', 'air', 0, 0], ['village', 'air', 1, N.points[1]], ['village', 'air', 2, N.points[0]], ['village', 'air soil', 1, 0], ['village', 'air soil', 2, N.points[1]],
    ['settlers', 'air', 0, 0], ['settlers', 'air', 1, N.points[1]], ['settlers', 'air', 2, N.points[0]], ['settlers', 'air soil', 1, 0], ['settlers', 'air soil', 2, N.points[1]],
  ]
  for (const [offer, flaws, crews, had] of all) {
    const run = fill(at(offer, flaws)), text = `${offer}, ${flaws}, ${crews} of yours`
    run.loads = 9
    if (crews) go(run, `leave ${crews}`)
    const v = view(run), stay = offer === 'village' ? 'yes' : 'no'
    assert.equal(v.sides.worlds.count, had, text)
    assert.equal(view(go(run, `offer ${stay}`)).sides.worlds.count - had, v.stop!.offer!.points, text)
    assert.equal(v.stop!.offer!.points, N.points[O[offer as 'village' | 'settlers'].alive + (had ? 2 - N.points.indexOf(had) : 0) > 1 ? 0 : 1] - had, text)
  }
})

test('each colony sends once: nothing more comes later, also not if you make it strong again', () => {
  for (const [kind, flaws, crews] of KINDS) for (const help of kind === 'struggling' ? [[]] : [[], ['help 1 energy']]) {
    const run = go(fill(onward(start([flaws]))), `leave ${crews}`, 'ask 1', ...help), state = help.length ? 'strong' : fallen(kind)
    for (; !run.over; run.need = 0, next(run)) {
      assert.deepEqual([first(run).state, first(run).readyAt, first(run).ask.steps, run.flying.length > 0], [state, null, 0, run.turn < first(run).sent!.turn + N.delay])
      refused(run, 'ask 1', state === 'dead' ? /Nobody lives/ : /have sent/)
    }
  }
})

test('a struggling colony sends the same, also from a world that Earth looks for, and a colony that you helped sends like a strong one', () => {
  const run = go(fill(onward(start())), 'leave 1')
  assert.deepEqual([first(run).wanted, first(run).ask.steps, first(run).ask.after], [true, N.sends.struggling, 'dead'])
  act(run, 'help 1 food')
  assert.deepEqual([first(run).ask.steps, first(run).ask.after], [N.sends.wanted, 'struggling'])
  for (let i = 0; i < N.readyAfter; i++) { run.need = 0; onward(run) }
  assert.deepEqual([first(run).ask.steps, first(run).ask.after], [N.sends.wanted, 'strong'])
})

test('a delivery that would land after the edge is refused, on the very turn of the edge it still counts', () => {
  for (const [early, fine] of [[N.delay, true], [N.delay - 1, false]] as const) {
    const run = go(onward(start(), N.worlds), 'leave 1')
    run.need = WORST - N.worse
    until(run, run.setup.stops.at(-1)! - early)
    if (fine) act(run, 'ask 1')
    else refused(run, 'ask 1', /too late/)
    onward(run)
    assert.equal(landed(run).step, WORST - (fine ? N.sends.struggling : 0))
  }
})

/** On world 3 with a full hold and a sealed container. Behind you are two struggling colonies that nobody has hurried. */
const two = () => rich(calmly(go(calmly(go(onward(start()), 'leave 1')), 'leave 1')))
const PACKS = ['container', ...STORES] as const

test('one container leaves from each world, for Earth or for one struggling colony. Whoever comes second gets none, and at the next world one more leaves', () => {
  const ways: [string, string][] = [['home hold', 'Earth'], ['home container', 'Earth'], ...[1, 2].flatMap((id) => PACKS.map((x): [string, string] => [`help ${id} ${x}`, `Left ${id}`]))]
  for (const [one, to] of ways) for (const [other] of ways) {
    const run = two()
    for (const c of [one, other]) assert.equal(refusal(run, c), null)
    assert.equal(view(run).stop!.send.given, null)
    act(run, one)
    const v = view(run), id = to === 'Earth' ? 0 : Number(to.at(-1))
    assert.deepEqual([v.stop!.send.given, v.visited.map((w) => w.given)], [to, [null, null, null, to]], one)
    assert.deepEqual([v.colonies.map((c) => c.state), flights(run)], [[1, 2].map((x) => (x === id ? 'strong' : 'struggling')), id ? [] : [[run.turn + N.delay, N.containerSteps]]], one)
    const again = id > 0 && other.startsWith(`help ${id}`) // they are strong now
    refused(run, other, again ? /need no help|One container/ : /One container has left from this world already/)
    assert.ok(v.stop!.send.hold && v.stop!.send.container && v.colonies.every((c) => c.help), 'the page offers no other one')
    rich(calmly(run))
    assert.deepEqual([view(run).stop!.send.given, refusal(run, other) === null], [null, !again], `${one}, and ${other} at the next world`)
  }
})

test('a container for a colony takes 12 of any one store, or a sealed one as it is. Nothing else is touched, and the page says what is missing', () => {
  for (const pack of PACKS) {
    const run = fill(two(), N.container - 1)
    run.containers = 0
    assert.match(first(run).help!, new RegExp(`${N.container} of one kind, or a sealed container`))
    for (const x of PACKS) refused(run, `help 1 ${x}`, x === 'container' ? /no sealed container/ : new RegExp(`takes ${N.container} ${x}, and you have ${N.container - 1}`))
    if (pack === 'container') run.containers = 1
    else run.stores[pack] = N.container // just enough
    assert.equal(first(run).help, null)
    const { stores, crews, loads, need, flying } = structuredClone(run)
    act(run, `help 1 ${pack}`)
    assert.deepEqual([run.stores, run.containers], [pack === 'container' ? stores : { ...stores, [pack]: 0 }, 0], pack)
    assert.deepEqual([run.crews, run.loads, run.need, run.flying, first(run).state, view(run).colonies[1].state], [crews, loads, need, flying, 'strong', 'struggling'])
    assert.equal(view(run).sides.worlds.count, N.points[0] + N.points[1])
  }
})

test('a container helps only a struggling colony, whether somebody has hurried it or not, and it leaves only from a world', () => {
  const run = rich(onward(start(['soil']))), help = (n: number) => PACKS.forEach((x) => refused(run, `help ${n} ${x}`, n === 1 && first(run).state === 'dead' ? /Nobody lives/ : /need no help/))
  act(run, 'leave 1')
  help(1) // the flaw has killed them
  act(run, 'leave 2')
  help(1) // strong
  act(run, 'ask 1')
  assert.deepEqual([first(run).state, first(run).help], ['struggling', null], 'the hurry has made it weak')
  const later = rich(next(structuredClone(run))) // not yet at the next world
  for (const x of PACKS) refused(later, `help 1 ${x}`, /only from a world/)
  assert.match(first(later).help!, /only from a world/)
  assert.deepEqual([view(rich(calmly(later))).stop!.number, first(later).help], [2, null])
  const never = go(rich(onward(start())), 'leave 1')
  assert.deepEqual([first(never).state, first(never).sent, first(never).help], ['struggling', null, null])
  assert.equal(first(go(never, 'help 1 container')).state, 'strong')
})

test('a container helps a colony as often as you like: at first because it is weak, and again after a hurry, but each time from another world', () => {
  const run = go(rich(onward(start())), 'leave 1', 'help 1 food', 'ask 1') // it was struggling, then strong, and the hurry makes it weak again
  assert.deepEqual([flights(run)[0][1], first(run).state], [N.sends.wanted, 'struggling'])
  for (const c of ['help 1 container', 'help 1 energy', 'home container']) refused(rich(run), c, /One container has left/)
  assert.deepEqual([first(go(rich(calmly(run)), 'help 1 container')).state, view(run).visited.map((w) => w.given)], ['strong', [null, 'Left 1', 'Left 1']])
  calmly(run, 2)
  assert.deepEqual([first(run).state, first(run).ask.problem !== null], ['strong', true], 'it stays strong, and it has sent all that it had')
})

test('asking and helping on the same turn: the order matters, and Earth gets no container from there', () => {
  const strong = go(fill(onward(start())), 'leave 2', 'ask 1', 'help 1 food')
  assert.deepEqual([flights(strong)[0][1], first(strong).state], [N.sends.wanted, 'strong'])
  const saved = go(fill(onward(start())), 'leave 1', 'help 1 food', 'ask 1')
  assert.deepEqual([flights(saved)[0][1], first(saved).state], [N.sends.wanted, 'struggling'])
  for (const run of [strong, saved]) for (const c of ['home hold', 'home container']) refused(rich(run), c, /One container has left/)
  const dead = go(fill(onward(start())), 'leave 1', 'ask 1')
  assert.deepEqual([flights(dead)[0][1], first(dead).state, first(dead).alive], [N.sends.struggling, 'dead', 0])
  refused(dead, 'help 1 food', /Nobody lives/)
  assert.equal(refusal(dead, 'home hold'), null, 'the container of this world is still there')
})

test('a strong colony thanks you once with a container, 8 turns after you left, but not if it is weak on that turn or was helped', () => {
  const all: [string[], boolean][] = [[['leave 2'], true], [['leave 5'], true], [['leave 1'], false], [['leave 1', 'help 1 food'], false], [['leave 2', 'ask 1'], false], [['leave 2', 'ask 1', 'help 1 food'], false]]
  for (const [commands, thanks] of all) {
    const run = go(fill(onward(start())), ...commands), due = run.turn + N.thanksAfter
    assert.equal(first(run).thanksAt, thanks ? due : null)
    assert.deepEqual(view(run).coming.filter((c) => c.what === 'thanks').map((c) => c.turn), thanks ? [due] : [])
    until(run, due - 1)
    assert.equal(run.containers, 0)
    next(run)
    assert.deepEqual([run.containers, letters(run, 'thanks').map((m) => [m.arrives, m.name, m.containers])], thanks ? [N.thanks, [[due, 'Left 1', N.thanks]]] : [0, []], commands.join())
    onward(run, 2)
    assert.equal(run.containers, thanks ? N.thanks : 0)
  }
  assert.equal(first(go(onward(start(), N.worlds), 'leave 2')).thanksAt, null, 'too late for this run')
  // Earth takes its delivery before the gift comes, so the page does not promise it
  const taken = go(onward(start()), 'leave 2')
  for (const [need, thanks] of [[WORST - 1, null], [WORST - N.worse - 1, taken.turn + N.thanksAfter]] as const) {
    taken.need = need
    assert.deepEqual([view(taken).home.ahead.takes, first(taken).thanksAt], [thanks ? null : 'Left 1', thanks])
  }
  // the mail comes before the arrival, so Earth takes its delivery from a colony that has thanked you already
  const run = go(onward(start([], { stops: turns(5, 4, 4, 5, 5, 5, 5) })), 'leave 2')
  onward(run)
  run.need = WORST
  onward(run)
  assert.deepEqual([run.containers, first(run).state], [N.thanks, 'struggling'])
})

test('nobody can join a colony after you have asked or helped it', () => {
  for (const c of ['ask 1', 'help 1 food']) refused(go(fill(onward(start(['soil']))), 'leave 2', c), 'leave 1', /Nobody can join/)
})

test('the offer of this world comes before you ask or help the people here', () => {
  for (const offer of OFFERS) {
    const run = go(fill(at(offer)), 'leave 3')
    run.colonies[0].state = 'strong'
    refused(run, 'ask 1', /offer/)
    run.colonies[0].state = 'struggling'
    refused(run, 'help 1 food', /offer/)
    go(run, `offer ${offer === 'settlers' ? 'yes' : 'no'}`, 'ask 1')
  }
  // the people of another world do not wait for it
  const far = onward(go(onward(start(['', 'soil'], { offers: ['village'] })), 'leave 2'))
  assert.equal(view(far).stop!.offer!.asks, true)
  act(far, 'ask 1')
  // three loads are not enough for the valley, so it needs no answer. The village still has crews for you
  go(at('valley'), 'load food 2', 'leave 4', 'ask 1')
  refused(go(at('village'), 'load food 2', 'leave 4'), 'ask 1', /offer/)
})

// ------------------------------------------------------------------------------------------------ offers
const O = N.offers
/** What an offer can touch. */
const things = (run: Run) => ({ crews: run.crews, containers: run.containers, loads: run.loads, materials: run.stores.materials, steps: run.flying.reduce((sum, f) => sum + f.steps, 0), flaws: run.world.flaws.filter(Boolean).length, growth: run.growth })
const change = (run: Run, say: 'yes' | 'no') => {
  const a = things(run), rest = () => JSON.stringify([run.stores.food, run.stores.energy, run.children, run.need, run.visited, run.hungry]), others = rest()
  act(run, `offer ${say}`)
  assert.equal(rest(), others)
  const b = things(run)
  return { ...Object.fromEntries(Object.entries(b).map(([k, n]) => [k, n - a[k as keyof typeof a]]).filter(([, n]) => n)), ...(run.colonies.length ? { colony: [first(run).alive, first(run).state] } : {}) }
}

test('every offer does what the table says, for both answers', () => {
  const yes: Record<Offer, object> = {
    wreck: { crews: O.wreck.crews, loads: -O.wreck.loads }, sleepers: { crews: O.sleepers.crews }, mine: { crews: -O.mine.crews, steps: O.mine.steps }, valley: { crews: O.valley.crews, loads: -O.valley.loads },
    village: { loads: -O.village.loads, colony: [O.village.alive, 'strong'] }, settlers: { crews: O.settlers.crews }, freighter: { loads: -O.freighter.loads, steps: O.freighter.steps }, garden: { materials: -O.garden.materials, flaws: -O.garden.flaws },
  }
  const no: Partial<Record<Offer, object>> = { wreck: { containers: O.wreck.containers }, sleepers: { steps: O.sleepers.steps }, village: { crews: O.village.crews }, settlers: { loads: -O.settlers.loads, colony: [O.settlers.alive, 'struggling'] } }
  for (const offer of OFFERS) {
    assert.deepEqual(change(fill(at(offer)), 'yes'), yes[offer], `yes to ${offer}`)
    assert.deepEqual(change(fill(at(offer)), 'no'), no[offer] ?? {}, `no to ${offer}`)
  }
})

test('the steps from an offer fly like a container, and do not count as the one of this stop', () => {
  for (const [offer, say] of [['sleepers', 'no'], ['mine', 'yes'], ['freighter', 'yes']] as const) {
    const run = go(fill(at(offer)), `offer ${say}`, 'home hold')
    assert.deepEqual(flights(run), [[run.turn + N.delay, O[offer].steps], [run.turn + N.delay, N.containerSteps]])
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

test('what makes a side impossible, for all eight offers, and when you need no answer: if a Yes is not possible and a No changes nothing', () => {
  const reasons = (run: Run, say: 'yes' | 'no'): RegExp[] => {
    const few = (n: number) => (run.loads < n ? [/supplies/] : []), c = run.colonies[0], met = c?.sent ? [/asked/] : c?.helped ? [/helped/] : []
    if (say === 'no') return run.offer === 'settlers' ? few(O.settlers.loads) : []
    return {
      wreck: few(O.wreck.loads), sleepers: [], settlers: [], freighter: few(O.freighter.loads), village: few(O.village.loads), mine: run.crews - O.mine.crews < N.mustStay ? [/must stay aboard/] : [],
      valley: [...few(O.valley.loads), ...(run.crews >= view(run).beds ? [/free bed/] : [])], garden: [...(run.stores.materials < O.garden.materials ? [/materials/] : []), ...met],
    }[run.offer!]
  }
  // All others have to be answered before you ask or help the people here, so only the garden asks for it
  const people: ((run: Run) => void)[] = [() => {}, (run) => { act(run, 'leave 3') }, (run) => { act(run, 'leave 4'); run.colonies[0].sent = { turn: run.turn, steps: 2, hurried: true, taken: false } }, (run) => { act(run, 'leave 3'); run.colonies[0].helped = true }]
  for (const offer of OFFERS) {
    const here = go(fill(at(offer)), 'route left'), { beds } = view(here), says = { wreck: true, sleepers: true, village: true, settlers: true }[offer as 'wreck'] // here a No brings something too
    for (const meet of offer === 'garden' ? people : people.slice(0, 2)) for (const crews of [N.mustStay, N.mustStay + O.mine.crews, beds - 1, beds]) for (let loads = 0; loads <= O.freighter.loads; loads++) for (const less of [0, 1]) {
      const run = structuredClone(here), text = `${offer}: people ${people.indexOf(meet)}, ${crews} crews, ${loads} loads, ${less} too little for the garden`
      meet(run)
      Object.assign(run, { crews, loads })
      run.hexes.filter((h) => h.crew).slice(crews).forEach((h) => { h.crew = false })
      run.stores.materials = O.garden.materials - less
      const o = view(run).stop!.offer!, [yes, no] = (['yes', 'no'] as const).map((say) => {
        const why = reasons(run, say), told = refusal(run, `offer ${say}`)
        assert.ok(why.length ? why.some((x) => x.test(told ?? '')) : told === null, `${text}. ${say}: ${told}`)
        assert.equal(o[say], told, 'the page says the same')
        return told === null
      })
      const must = yes || (no && !!says)
      assert.deepEqual([o.asks, refusal(run, 'end')], [must, must ? 'Answer the offer first.' : null], text)
    }
  }
})

test('without an answer you may still say Yes later on this turn, if it becomes possible, but not after you have asked or helped the people here', () => {
  const run = go(at('garden'), 'route left')
  run.stores.materials = O.garden.materials - 1
  assert.equal(refusal(run, 'end'), null)
  refused(go(run, 'load materials'), 'end', /Answer the offer/)
  for (const [say, why] of [[['leave 4', 'ask 1'], /asked/], [['leave 3', 'help 1 energy'], /helped/]] as const) {
    const late = go(at('garden'), 'route left')
    late.stores.materials = O.garden.materials - 1
    refused(go(late, ...say, 'load materials'), 'offer yes', why)
    act(late, 'end')
  }
  go(run, 'offer yes', 'end')
  const gone = go(at('garden'), 'route left')
  gone.stores.materials = O.garden.materials - 1
  refused(go(gone, 'offer no', 'load materials'), 'offer yes', /have answered/) // you may also say No, and then it is gone
  act(gone, 'end')
})

test('if only one side is possible, you still have to choose it', () => {
  for (const [offer, can, cannot] of [['settlers', 'yes', 'no'], ['village', 'no', 'yes']] as const) {
    const run = go(at(offer), 'route left')
    run.stores.food = 0
    go(run, `load food ${run.loads - O[offer].loads + 1}`) // one load less than this side needs
    refused(run, `offer ${cannot}`, /supplies/)
    refused(run, 'end', /Answer the offer/)
    go(run, `offer ${can}`, 'end')
  }
})

test('who leaves people has a free bed for the valley, and who comes aboard needs none', () => {
  const run = at('valley')
  run.crews = view(run).beds
  refused(run, 'offer yes', /free bed/)
  go(run, 'leave 1')
  assert.equal(view(run).stop!.offer!.asks, true)
  go(run, 'offer yes')
  for (const [offer, say] of [['wreck', 'yes'], ['sleepers', 'yes'], ['settlers', 'yes'], ['village', 'no']] as const) {
    const full = at(offer), beds = view(full).beds
    full.crews = beds
    act(full, `offer ${say}`)
    assert.equal(full.crews, beds + O[offer].crews)
    assert.deepEqual([view(full).year.born, view(full).year.birthIn], [false, null], 'but nobody is born any more')
  }
})

test('the mine takes a crew like any other loss: those without work first. The crew there is no colony, brings no point and does not write', () => {
  const run = at('mine')
  run.crews = 6
  go(run, 'offer yes')
  assert.deepEqual([run.crews, view(run).idle, hexAt(run, 2, -1)!.crew, run.colonies, view(run).sides.worlds.count], [5, 0, false, [], 0])
  onward(run, 2)
  assert.deepEqual([...letters(run, 'colony'), ...letters(run, 'thanks')], [])
})

test('who lives there already is not killed by a flaw, the flaws kill only yours, and all who live are counted together', () => {
  const all: [Offer, string, number, number][] = [['village', 'yes', 1, 2], ['village', 'yes', 2, 2], ['village', 'yes', 3, 3], ['settlers', 'no', 1, 1], ['settlers', 'no', 2, 1], ['settlers', 'no', 3, 2]] // two flaws kill
  for (const [offer, say, left, alive] of all) for (const order of [[`leave ${left}`, `offer ${say}`], [`offer ${say}`, `leave ${left}`]]) {
    const run = go(at(offer), ...order), c = first(run)
    assert.deepEqual([run.colonies.length, c.left, c.natives, c.alive, c.state], [1, left, O[offer as 'village' | 'settlers'].alive, alive, alive > 1 ? 'strong' : 'struggling'], order.join())
  }
})

test('a colony from an offer is a colony like any other: it writes, it thanks you, it can be asked and helped', () => {
  const village = go(at('village', 'gravity air'), 'offer yes'), turn = village.turn
  assert.deepEqual([first(village).ask.steps, first(village).ask.after, first(village).wanted], [N.sends.wanted, 'struggling', true])
  village.need = 0
  until(village, turn + N.colonyNews)
  assert.deepEqual(letters(village, 'colony'), [{ type: 'colony', name: 'Left 2', left: 0, natives: O.village.alive, alive: O.village.alive, state: 'strong', sent: turn, arrives: turn + N.colonyNews }])
  until(village, turn + N.thanksAfter)
  assert.equal(village.containers, N.thanks)
  for (let i = 0; i < N.readyAfter - 1; i++) { village.need = 0; onward(village) }
  assert.deepEqual([village.stop, first(village).ask.steps, first(village).ask.after], [2 + N.readyAfter, N.sends.wanted, 'strong'])
  const settlers = go(fill(at('settlers')), 'offer no', 'help 1 food')
  assert.equal(first(settlers).state, 'strong')
})

test('the old garden repairs the first two flaws that kill: water, soil, temperature, gravity. If there is only one, it takes that. World and people are counted again, but the loads stay', () => {
  const kills = ['water', 'soil', 'temperature', 'gravity'], wants: Record<Need, string[]> = { food: ['soil', 'water'], medicine: ['water', 'temperature'], room: ['air', 'gravity'] }
  for (const need of NEEDS) for (let mix = 0; mix < 32; mix++) for (const crews of [2, 4]) for (const order of [['offer yes', `leave ${crews}`], [`leave ${crews}`, 'offer yes']]) {
    const flaws: string[] = TRAITS.filter((_, i) => mix >> i & 1), mended = kills.filter((t) => flaws.includes(t)).slice(0, 2), rest = flaws.filter((t) => !mended.includes(t))
    if (!mended.length) continue // nothing to repair, so it is not offered there
    const run = fill(at('garden', flaws.join(' '), { need })), { loads, visited } = structuredClone(run), text = `${need}, ${flaws}: ${order}`
    assert.deepEqual(view(run).stop!.offer!.mends.map((i) => TRAITS[i]).sort(), [...mended].sort(), 'the page names them before you answer')
    go(run, ...order)
    const s = view(run).stop!, c = first(run), alive = crews - rest.filter((t) => t !== 'air').length
    assert.deepEqual([TRAITS.filter((_, i) => s.world.traits[i]), s.deadly, s.loads, s.allLoads, run.visited], [rest, crews - alive, loads, loads, visited], text)
    assert.deepEqual([c.alive, c.state], [alive, alive > 1 ? 'strong' : alive ? 'struggling' : 'dead'], text)
    assert.deepEqual([c.wanted, s.world.wanted], Array(2).fill(!wants[need].some((t) => rest.includes(t))), text)
    assert.deepEqual(s.offer!.mends, [], 'after that there is nothing more to repair')
  }
})

test('offers are dealt from one pile: each world gets the top one that fits it, the left one first, and the one you pass goes under the pile', () => {
  const offers = (run: Run) => view(run).stop!.next!.worlds.map((w) => w.offer), pile: Offer[] = ['garden', 'freighter', 'valley', 'village', 'wreck', 'mine']
  const deals: [string, Offer[], (Offer | null)[]][] = [
    ['', pile, ['wreck', 'mine']], ['air', pile, ['valley', 'village']], ['water', pile, ['garden', 'valley']], ['air water', pile, ['garden', 'freighter']], // 3, 4, 4 and 5 loads, and only bad water kills
    ['', ['garden', 'valley', 'settlers', 'village'], ['settlers', null]], ['', ['garden', 'freighter'], [null, null]], // rare, but possible at the sixth world
  ]
  for (const [flaws, offers, dealt] of deals) assert.deepEqual(view(onward(start(['', flaws], { offers }))).stop!.next!.worlds.map((w) => w.offer), dealt, `${flaws || 'no flaw'}: ${offers}`)
  const few = onward(start([], { offers: ['mine', 'sleepers'] }))
  assert.deepEqual([offers(few), offers(onward(few))], [['mine', 'sleepers'], ['sleepers', null]], 'you fly past the sleepers, and they are back in the pile before the next worlds get theirs')
  for (let seed = 0; seed < 400; seed++) {
    const run = newRun(seed, 'full'), d = dice(seed, 'route'), met: Offer[] = []
    let pile = [...run.setup.offers], dealt: (Offer | null)[] = []
    assert.equal(view(run).stop!.offer, null)
    for (let stop = 0; stop < N.worlds; stop++) {
      const v = view(run).stop!, offers = v.next!.worlds.map((w) => w.offer)
      if (stop < 1) assert.deepEqual(offers, [null, null], 'the first world has none')
      else {
        dealt = run.setup.worlds[stop + 1].map((w) => {
          const loads = N.loads + N.flawLoads * w.flaws.filter(Boolean).length, kills = w.flaws.some((x, i) => x && i !== TRAITS.indexOf('air'))
          const top = pile.find((o) => (o === 'garden' ? kills : loads >= ({ wreck: O.wreck.loads, valley: O.valley.loads, village: O.village.loads, freighter: O.freighter.loads }[o as 'wreck'] ?? 0))) ?? null
          pile = pile.filter((o) => o !== top)
          return top
        })
        assert.deepEqual(offers, dealt, `seed ${seed}, world ${stop}`)
      }
      const side = d() < 0.5 ? 0 : 1
      decide(go(run, `route ${side ? 'right' : 'left'}`))
      onward(run)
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

// ------------------------------------------------------------------------------------------------ the bonus, the telescope, the route
test('the bonus: Build at the start, it stays until you change it, once at each stop, and it counts at once', () => {
  const run = start()
  assert.equal(view(run).focus, 'build')
  onward(run)
  assert.equal(view(run).focus, 'build')
  const soon = () => view(run).coming.find((c) => c.what === 'born')!.turn, was = soon()
  act(run, 'focus grow')
  assert.ok(soon() <= was)
  refused(run, 'focus scout', /changed the bonus here already/)
  refused(run, 'focus grow', /already/)
  onward(run)
  assert.equal(view(run).focus, 'grow')
  act(run, 'focus build')
})

test('the telescope shows 3 traits of both next worlds, Scout two more, and a second telescope nothing', () => {
  const run = fill(start(['air soil gravity']))
  assert.deepEqual(seen(run), [N.seen, N.seen])
  assert.deepEqual(view(run).stop!.next!.worlds[0].traits, [true, false, true, null, null], 'what it shows is true')
  act(run, 'focus scout')
  assert.deepEqual(seen(run), [N.seen + N.cardScout, N.seen + N.cardScout])
  onward(go(run, 'build 2,1 telescope'))
  assert.deepEqual(seen(run), [N.seen + N.cardScout, N.seen + N.cardScout])
  const none = start([], { ship: 'full' })
  assert.deepEqual(seen(none), [0, 0])
  assert.equal(view(none).stop!.next!.worlds[0].wanted, null)
  until(go(fill(none), 'build 3,1 telescope', 'route right'), 1 + N.moduleTurns)
  assert.equal(ahead(none), N.seen, 'a new one looks at the world ahead')
  assert.deepEqual(seen(onward(none)), [N.seen, N.seen])
  const late = fill(until(start([], { ship: 'full' }), 6 - N.moduleTurns)) // ready on turn 6, when you land
  assert.deepEqual(seen(onward(go(late, 'build 3,1 telescope'))), [N.seen, N.seen])
})

test('whether Earth looks for a next world: yes and no only when you have seen enough, and nothing before', () => {
  const glimpse = (flaws: string, look: number[]) => {
    const setup = way([flaws])
    setup.worlds[1][0].look = look
    return view(newRun(1, 'full', setup)).stop!.next!.worlds[0].wanted
  }
  // food: soil and water. The first three of the list are seen: 0 air, 1 water, 2 soil, 3 temperature, 4 gravity
  assert.deepEqual([glimpse('air', [0, 1, 2, 3, 4]), glimpse('soil', [0, 1, 2, 3, 4]), glimpse('soil', [0, 2, 3, 1, 4])], [true, false, false])
  assert.deepEqual([glimpse('soil', [0, 1, 3, 2, 4]), glimpse('', [0, 1, 3, 2, 4]), glimpse('', [0, 3, 4, 1, 2])], [null, null, null])
})

test('without a telescope you see nothing of the next worlds, or only what Scout shows, but what you have read stays known until you land', () => {
  const run = go(fill(start()), 'focus scout', 'build 3,1 farm', 'route right'), all = N.seen + N.cardScout
  assert.deepEqual(seen(run), [all, all])
  next(run)
  assert.equal(ahead(run), all, 'also in flight')
  onward(run)
  assert.deepEqual(seen(run), [N.cardScout, N.cardScout])
  onward(go(run, 'focus grow'))
  assert.deepEqual(seen(run), [0, 0])
})

test('Scout shows 2 traits of both next worlds on top of what a telescope shows, at once and on every landing: without a telescope, with a dark one and with one that works', () => {
  for (const [eyes, sees] of [['none', 0], ['dark', 0], ['works', N.seen]] as const) {
    const run = start([], { ship: eyes === 'none' ? 'full' : 'known' }), more = sees + N.cardScout
    const land = () => {
      until(run, run.setup.stops[run.stop + 1] - 1)
      if (eyes !== 'dark') { next(run); return }
      Object.assign(go(decide(run), 'crew 1,1 off').stores, { food: 20, energy: 2 }) // two reactors make 6, and the ship needs 10
      go(run, 'end', 'crew 1,1 on')
      assert.deepEqual(letters(run, 'dark').at(-1)!.modules, ['workshop', 'telescope'])
    }
    land()
    assert.deepEqual(seen(run), [sees, sees], eyes)
    act(run, 'focus scout')
    assert.deepEqual(seen(run), [more, more], `${eyes}: at once`)
    next(run)
    assert.equal(ahead(run), eyes === 'none' ? N.cardScout : N.seen + N.cardScout, `${eyes}: in flight, where the telescope has light`)
    land()
    assert.deepEqual(seen(run), [more, more], `${eyes}: on every landing`)
    act(run, 'focus build')
    assert.deepEqual(seen(run), [more, more], `${eyes}: what you have seen cannot be taken back`)
    land()
    assert.deepEqual(seen(run), [sees, sees], eyes)
  }
})

test('Scout shows 2 more traits also if you have just torn down the telescope, because what that has shown stays known', () => {
  const run = go(fill(start()), 'build 3,1 farm')
  assert.deepEqual(seen(run), [N.seen, N.seen])
  act(run, 'focus scout')
  assert.deepEqual(seen(run), [N.seen + N.cardScout, N.seen + N.cardScout])
})

test('what you have read with Scout stays known when you change the bonus', () => {
  const run = onward(go(start(), 'focus scout'))
  assert.deepEqual(seen(run), [N.seen + N.cardScout, N.seen + N.cardScout])
  act(run, 'focus grow')
  assert.deepEqual(seen(run), [N.seen + N.cardScout, N.seen + N.cardScout], 'the fourth trait is gone from the page')
})

test('the next world: one of two, you can change it until you leave, and after the sixth there is none', () => {
  const run = start(['', '', '', '', '', '']), sides = ['left', 'right', 'right', 'left', 'right', 'left']
  for (const [i, side] of sides.entries()) {
    const ahead = view(run).stop!.next!
    assert.deepEqual([ahead.worlds.map((w) => w.name), ahead.turn], [[`Left ${i + 1}`, `Right ${i + 1}`], run.setup.stops[i + 1]])
    refused(run, 'end', /next world first/)
    const name = `${side === 'left' ? 'Left' : 'Right'} ${i + 1}`
    next(go(run, 'route left', 'route right', `route ${side}`))
    assert.deepEqual([view(run).flight!.world!.name, view(run).flight!.turn], [name, run.setup.stops[i + 1]])
    onward(run)
    assert.equal(view(run).stop!.world.name, name)
  }
  assert.deepEqual([view(run).stop!.last, view(run).stop!.next], [true, null])
  refused(run, 'route left', /last world/)
  act(run, 'end') // only the offer and the next world have to be decided
  assert.deepEqual(view(run).flight, { turn: run.setup.stops.at(-1), world: null })
})

test('loads that you do not take are gone when you fly on, and every world gives its own', () => {
  const run = go(onward(start(['air soil', 'gravity'])), 'load food 1')
  assert.equal(view(run).stop!.loads, N.loads + 2 * N.flawLoads - 1)
  refused(next(run), 'load food', /Wait until you land/)
  onward(run)
  assert.equal(view(run).stop!.loads, N.loads + N.flawLoads)
})

// ------------------------------------------------------------------------------------------------ messages
test('a first campaign: messages come at once, slow down at stops 4 and 5, and each step is announced. The launch is stop 1', () => {
  const run = start([], {}, 'first'), slow = (stop: number) => (stop < N.firstSlowStop ? 0 : stop < N.firstFullStop ? N.firstSlow : N.delay)
  for (let stop = 1; stop <= N.worlds + 1; stop++) {
    while (!run.over && run.stop === stop - 1) {
      assert.deepEqual([view(run).delay, view(run).travel], [slow(stop), Math.max(1, slow(stop))], `stop ${stop}, turn ${run.turn}`)
      if (stop > 1 && run.atStop) assert.deepEqual(flights(go(fill(run), 'home hold')).at(-1), [run.turn + Math.max(1, slow(stop)), N.containerSteps])
      next(run)
    }
  }
  assert.deepEqual(letters(run, 'slower').map((m) => [m.arrives, m.delay]), [[run.setup.stops[N.firstSlowStop - 1], N.firstSlow], [run.setup.stops[N.firstFullStop - 1], N.delay]])
  const later = start()
  while (!later.over) { assert.deepEqual([view(later).delay, view(later).travel], [N.delay, N.delay]); next(later) }
  assert.equal(letters(later, 'slower').length, 0)
})

test('a colony writes 3 turns after you left, and says how many lived on that day, whatever has happened since', () => {
  const run = go(onward(start(['soil'])), 'leave 3'), turn = run.turn
  go(next(run), 'ask 1') // it is struggling from now on
  until(run, turn + N.colonyNews - 1)
  assert.equal(letters(run, 'colony').length, 0)
  next(run)
  assert.deepEqual(letters(run, 'colony'), [{ type: 'colony', name: 'Left 1', left: 3, natives: 0, alive: 2, state: 'strong', sent: turn, arrives: turn + N.colonyNews }])
  onward(run, 2)
  assert.equal(letters(run, 'colony').length, 1)
  const dead = until(go(onward(start(['soil'])), 'leave 1'), turn + N.colonyNews)
  assert.partialDeepStrictEqual(letters(dead, 'colony')[0], { alive: 0, state: 'dead' })
})

test('what a colony writes: how many live, what it thinks when you ask it, thanks for your help, and the last letter after a hurry that killed it. Each comes 3 turns later', () => {
  const ready = 3 * 5, news = N.colonyNews // the third stop after it, with flights of 5 turns
  const all: [string, [number, string][], [Message['type'], number][]][] = [ // the flaws, what you do and how many turns later, and which letters come
    ['', [[0, 'leave 2']], [['colony', 0]]],
    ['soil', [[0, 'leave 1']], [['colony', 0]]], // nobody has hurried them
    ['', [[0, 'leave 1'], [0, 'ask 1']], [['lost', 0]]], // hurried to its end on the turn on which you left it
    ['', [[0, 'leave 1'], [1, 'ask 1']], [['colony', 0], ['lost', 1]]],
    ['', [[0, 'leave 1'], [4, 'ask 1']], [['colony', 0], ['lost', 4]]],
    ['', [[0, 'leave 2'], [0, 'ask 1']], [['colony', 0], ['sent', 0]]],
    ['', [[0, 'leave 2'], [2, 'ask 1']], [['colony', 0], ['sent', 2]]],
    ['', [[0, 'leave 2'], [ready, 'ask 1']], [['colony', 0], ['sent', ready]]],
    ['', [[0, 'leave 1'], [ready, 'ask 1']], [['colony', 0], ['sent', ready]]], // it was ready, so the delivery kills nobody
    ['', [[0, 'leave 1'], [0, 'help 1 food']], [['colony', 0], ['mended', 0]]],
    ['', [[0, 'leave 1'], [5, 'help 1 container']], [['colony', 0], ['mended', 5]]],
    ['', [[0, 'leave 2'], [0, 'ask 1'], [0, 'help 1 food']], [['colony', 0], ['mended', 0]]], // helped before the letter came
    ['', [[0, 'leave 2'], [4, 'ask 1'], [5, 'help 1 food']], [['colony', 0], ['mended', 5]]],
    ['', [[0, 'leave 2'], [1, 'ask 1'], [5, 'help 1 food']], [['colony', 0], ['sent', 1], ['mended', 5]]], // the letter was there already
  ]
  for (const [flaws, does, writes] of all) {
    const run = onward(start([flaws])), turn = run.turn, text = does.map((x) => x.join(': ')).join(', ')
    for (const [wait, command] of does) go(rich(calmUntil(run, turn + wait)), command)
    while (run.stop < 5) { run.need = 0; next(run) } // nothing comes twice
    const came = run.news.filter((m) => 'name' in m && m.type !== 'thanks')
    assert.deepEqual(came.map((m) => [m.type, m.sent - turn, m.arrives - m.sent]), writes.map(([type, wait]) => [type, wait, news]), text)
    assert.ok(came.every((m) => 'name' in m && m.name === 'Left 1'))
    for (const m of letters(run, 'sent')) assert.equal(m.hurried, m.sent < turn + ready, `${text}: they know whether it was a hurry`)
  }
})

test('two colonies: help for one of them does not keep the letter of the other one from you', () => {
  const run = go(rich(calmly(go(onward(start()), 'leave 2'))), 'leave 2', 'ask 1', 'ask 2', 'help 2 food'), { turn } = run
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
  const colony = ['village yes', 'settlers no'], nothing = ['mine no', 'valley no', 'freighter no', 'garden no']
  for (const offer of OFFERS) for (const answer of ['yes', 'no'] as const) {
    const run = go(fill(at(offer)), `offer ${answer}`), { turn } = run, what = `${offer} ${answer}`, both = () => [letters(run, 'echo').filter((m) => m.name === 'Left 2'), letters(run, 'colony').length]
    calmUntil(run, turn + N.colonyNews - 1)
    assert.deepEqual(both(), [[], 0], what)
    calmly(run, 2)
    assert.deepEqual(both(), [[...colony, ...nothing].includes(what) ? [] : [{ type: 'echo', name: 'Left 2', offer, answer, sent: turn, arrives: turn + N.colonyNews }], colony.includes(what) ? 1 : 0], what)
  }
  const silent = calmly(go(at('valley'), 'load food 2', 'leave 2')) // too few loads are left, so it needs no answer
  assert.deepEqual([letters(silent, 'echo'), letters(silent, 'colony').length], [[], 1])
})

test('the teacher writes when children are lost and when something has arrived, and the letter is as old as every message', () => {
  for (const begin of ['first', 'full'] as const) {
    const run = go(fill(onward(start([], {}, begin))), 'home hold'), wait = begin === 'full' ? N.delay : 0, lands = run.turn + Math.max(1, wait)
    run.need = 4 // 5 when you leave, and 4 when the container is there
    onward(run)
    assert.deepEqual(letters(run, 'fed').map((m) => [m.sent, m.arrives, m.steps, m.step]), [[lands, lands + wait, 1, 4]])
    until(run, run.turn + wait)
    assert.deepEqual(letters(run, 'home').map((m) => [m.sent, m.arrives, m.step, m.lost, m.left]), [[run.setup.stops[2], run.setup.stops[2] + wait, 4, N.lost[4], N.children - N.lost[4]]])
  }
  const run = go(fill(at('sleepers', 'soil')), 'offer no', 'leave 3', 'ask 1', 'home hold')
  until(run, run.turn + 2 * N.delay)
  assert.deepEqual(letters(run, 'fed').map((m) => [m.what, m.of, m.steps]), [['offer', undefined, O.sleepers.steps], ['colony', 'Left 2', N.sends.strong], ['container', undefined, N.containerSteps]])
})

test('of letters that are equally old, the first one from a colony comes first, and older ones come before it', () => {
  const run = go(onward(start([], { offers: ['wreck'] })), 'leave 2'), turn = run.setup.stops[2]
  go(calmUntil(run, turn - 1), 'ask 1')
  go(rich(calmUntil(run, turn)), 'offer yes', 'leave 3', 'ask 2', 'help 1 food')
  calmUntil(run, turn + N.colonyNews)
  const came = run.news.filter((m) => m.arrives === run.turn).map((m) => [m.type, 'name' in m ? m.name : '', m.sent])
  assert.deepEqual(came[0], ['colony', 'Left 2', turn])
  assert.deepEqual(came.slice(1, -1).sort(), [['echo', 'Left 2', turn], ['mended', 'Left 1', turn], ['sent', 'Left 2', turn]])
  assert.deepEqual(came.at(-1), ['fed', '', turn + 1], 'the teacher has written later, and that letter was faster')
})

test('the mail comes oldest first, never too early, and at the edge you hear everything', () => {
  for (let seed = 0; seed < 40; seed++) {
    const run = newRun(seed, seed % 2 ? 'full' : 'first')
    while (!run.over) {
      const known = run.news.length
      if (run.stop === 3 && run.atStop && run.crews > 3 && !view(run).stop!.offer?.asks) go(run, 'leave 2')
      if (run.colonies.length && run.setup.stops.at(-1) === run.turn + N.delay) attempt(run, 'ask 1') // what they think of it would arrive after the end
      next(run)
      const fresh = run.news.slice(known)
      for (const m of fresh) assert.ok(m.arrives === run.turn && m.sent <= m.arrives)
      assert.deepEqual(fresh.map((m) => m.sent), fresh.map((m) => m.sent).sort((a, b) => a - b))
      assert.ok(run.mail.every((m) => m.arrives > run.turn))
    }
    assert.deepEqual(run.mail, [])
    if (run.colonies[0]?.sent && !run.colonies[0].sent.taken) assert.equal(letters(run, 'sent').length + letters(run, 'lost').length, 1)
  }
})

// ------------------------------------------------------------------------------------------------ the end
test('the stars of the three sides, just below and on each border', () => {
  const run = onward(start()), stars = (side: Side) => result(run)[side].stars
  for (const i of [0, 1, 2]) for (const enough of [0, 1]) {
    run.children = N.stars.class[i] - 1 + enough
    run.crews = N.stars.ship[i] - 1 + enough
    const points = N.stars.worlds[i] - 1 + enough, strong = Math.floor(points / N.points[0])
    const states: State[] = ['dead', ...Array(strong).fill('strong'), ...Array((points - strong * N.points[0]) / N.points[1]).fill('struggling')]
    run.colonies = states.map((state) => ({ name: 'x', stop: 9, turn: 1, flaws: bad(''), left: 1, natives: 0, alive: 1, state, wanted: false, sent: null, helped: false, thanked: false }))
    assert.deepEqual([stars('class'), stars('ship'), stars('worlds')], [i + enough, i + enough, i + enough])
    assert.equal(result(run).worlds.count, points)
  }
})

test('the run ends at the edge, one flight after the sixth world', () => {
  const run = onward(start(), N.worlds)
  assert.equal(run.over, false)
  onward(run)
  const v = view(run)
  assert.deepEqual([v.over, v.turn, v.stop, v.flight, run.counts.length], ['time', run.setup.stops.at(-1), null, null, N.worlds + 1])
  assert.deepEqual(v.sides.class, { count: run.children, stars: N.stars.class.filter((x) => run.children >= x).length })
})

test('if nobody is left aboard, the run ends on that turn, and no side gets a star', () => {
  const run = go(onward(go(onward(start()), 'leave 4')), 'leave 6', 'route left')
  run.crews = 1
  assert.ok(view(run).sides.class.stars && view(run).sides.worlds.stars)
  run.hungry = N.freeHungry
  run.stores.food = 0
  act(run, 'end')
  const v = view(run)
  assert.deepEqual([v.over, v.turn, v.crews], ['lost', run.setup.stops[2], 0])
  assert.deepEqual([v.sides.class.stars, v.sides.worlds.stars, v.sides.ship.stars], [0, 0, 0])
  refused(run, 'end', /over/)
})

// ------------------------------------------------------------------------------------------------ fly on
const REASONS: [string, RegExp][] = [['land', /^you reach/], ['over', /run is over/], ['build', /build again/], ['crew', /a room waits/], ['food', /food/], ['energy', /energy/], ['ask', /last moment/], ['starved', /crew has starved/], ['teacher', /teacher/]]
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
/** The flight from Earth, with a sealed container aboard or without one. */
const leaving = (containers = 0, flight = 5) => Object.assign(start([], { stops: turns(flight, 5, 5, 5, 5, 5, 5) }), { containers })

test('a quiet flight costs one key: it stops when you land, and at the edge the run is over', () => {
  const run = start()
  for (let stop = 1; stop <= N.worlds + 1; stop++) {
    run.need = -N.storedSteps // nobody is lost
    assert.deepEqual(stops(run), [[run.setup.stops[stop], stop > N.worlds ? 'over' : 'land']])
  }
})

test('a flight stops when a job is done and you can pay for the next room, but not if you cannot', () => {
  for (const [what, places] of [['homes', 1], ['homes', 0], ['hull', 1]] as const) for (const enough of [true, false]) {
    const run = go(fill(start()), `build ${what === 'hull' ? '0,1' : '2,1'} ${what}`), { done } = run.jobs[0]
    if (!places) hexAt(run, 3, 0)!.module = 'homes' // no hex is empty, so the next room needs a new one: that costs as much again
    assert.deepEqual(stops(run, { food: 30, materials: enough ? (places ? CHEAP : 2 * CHEAP) : CHEAP - 1 }), [...(enough ? [[done, 'build']] : []), [6, 'land']], `${what}, ${places} empty: ${enough}`)
  }
})

test('a flight stops when a room is ready or a crew has grown up, and now a free crew could start in a room that has none', () => {
  const all: [string, number, string[], [number, string][]][] = [ // the crews aboard, and what you do before you leave
    ['the homes are ready, and the workshop waits for one of the free crews', N.crews, ['build 2,1 homes', 'crew 2,-1 off'], [[3, 'crew']]],
    ['the homes are ready, but every room has its crew', N.crews, ['build 2,1 homes'], []],
    ['the homes are ready and the workshop waits, but nobody is free', 5, ['build 2,1 homes'], []],
    ['the new farm has none, and nobody is free', 6, ['build 2,1 farm'], []],
    ['the new farm takes a free crew by itself', N.crews, ['build 2,1 farm'], []],
    ['the new farm takes one by itself, and there is one more for the workshop', N.crews, ['build 2,1 farm', 'crew 2,-1 off'], [[3, 'crew']]],
    ['a crew has grown up, and the workshop waits for it', 5, ['focus grow'], [[6, 'crew']]],
    ['a crew has grown up, but every room has its crew', 6, ['focus grow'], []],
    ['the workshop waits and crews are free, but that is nothing new', N.crews, ['crew 2,-1 off'], []],
  ]
  for (const [text, crews, commands, when] of all) {
    const run = fill(leaving(0, 6))
    run.crews = crews
    if (crews < 6) hexAt(run, 2, -1)!.crew = false
    assert.deepEqual(stops(go(run, ...commands)), [...when, [7, 'land']], text)
  }
})

test('a flight stops one turn before food or energy runs out, if you have a sealed container', () => {
  for (const store of ['food', 'energy'] as const) for (const ends of [3, 4, 5]) {
    const run = leaving(1), [[turn, why]] = stops(run, lasts(run, store, ends))
    assert.deepEqual([turn, why], [ends - 1, store], `${store} for ${ends - 1} turns`)
  }
})

test('what helps against a shortage before you land: a container, a room of the right kind without its crew, or one that would be ready in time. If nothing helps, the flight goes on', () => {
  const all: [string, number, string[], number, Record<'food' | 'energy', boolean>][] = [ // containers, what you do before you leave, the materials that are left, and against which shortage it helps
    ['nothing', 0, [], 0, { food: false, energy: false }],
    ['a sealed container', 1, [], 0, { food: true, energy: true }],
    ['a farm without its crew', 0, ['crew 2,0 off'], 0, { food: true, energy: false }],
    ['a reactor without its crew', 0, ['crew 0,0 off'], 0, { food: false, energy: true }],
    ['a workshop without its crew', 0, ['crew 2,-1 off'], 0, { food: false, energy: false }],
    ['a room that you can pay for', 0, [], CHEAP, { food: true, energy: true }],
    ['one that is a little too expensive', 0, [], CHEAP - 1, { food: false, energy: false }],
    ['materials, but until turn 4 the ship builds something else', 0, ['build 0,1 homes'], CHEAP, { food: false, energy: false }],
  ]
  for (const [text, containers, commands, materials, helps] of all) for (const store of ['food', 'energy'] as const) {
    const run = go(fill(leaving(containers)), ...commands), ends = 3
    const all = stops(run, { food: 45, energy: 25, materials, ...lasts(run, store, ends) }) // of the other store there is enough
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
})

test('a room without its crew helps only if that works before you land, and a new crew starts on the next turn', () => {
  for (const [store, room] of [['food', '2,0'], ['energy', '0,0']] as const) for (const ends of [4, 5, 6]) {
    const run = go(leaving(), `crew ${room} off`), [first] = stops(run, lasts(run, store, ends)), works = ends - 1 + 1
    assert.deepEqual(first, works < 6 ? [ends - 1, store] : [6, 'land'], `not enough ${store} from turn ${ends} on, and you land on turn 6`)
  }
})

test('a shortage that the flight has stopped for does not stop it on every later turn', () => {
  for (const [store, ends] of [['food', 5], ['energy', 3], ['energy', 4]] as const) { // so late that nobody starves
    const run = leaving(1, 6), all = stops(run, lasts(run, store, ends))
    assert.deepEqual(all.filter(([turn]) => turn > ends), [[7, 'land']], `${store} from turn ${ends} on: it stops on ${all}`)
  }
})

test('a flight stops only once for the same shortage: on the turn before it, and not again on the turn itself', () => {
  for (const store of ['food', 'energy'] as const) {
    const run = leaving(1)
    assert.deepEqual(stops(run, lasts(run, store, 4)), [[3, store], [6, 'land']])
  }
  const both = leaving(1)
  assert.deepEqual(stops(both, { ...lasts(both, 'food', 4), ...lasts(both, 'energy', 5) }), [[3, 'food'], [4, 'energy'], [6, 'land']], 'once for each store')
})

test('a flight stops again if the shortage gets worse', () => {
  const run = leaving(1, 6)
  Object.assign(run.stores, { food: 30, energy: 2, materials: CHEAP }) // energy is short from turn 3 on
  go(run, 'route left', 'end', 'build 2,1 homes') // they are ready on turn 4, and use energy too
  assert.deepEqual(names(view(until(structuredClone(run), 3)).year.dark), [])
  const on: number[] = []
  while (!run.atStop) { flyOn(run); on.push(run.turn) }
  assert.deepEqual(letters(run, 'dark').map((m) => [m.arrives, m.modules.length]).slice(0, 2), [[4, 1], [5, 2]])
  assert.ok(on.includes(4), `one more room goes dark at the end of turn 4: it stops on ${on}`)
})

test('if nothing helped before, a flight stops as soon as a colony sends a container that does', () => {
  for (const store of ['food', 'energy'] as const) {
    const run = calmly(go(onward(start([], { stops: turns(5, 5, 4, 5, 5, 5, 5) })), 'leave 2')), gift = first(run).thanksAt!
    if (store === 'food') hexAt(run, 2, 0)!.module = null // one farm less
    assert.deepEqual(stops(run, lasts(run, store, gift - 1)), [[gift, store], [gift + 1, 'land']])
  }
})

test('if nothing helped before, a flight stops as soon as a room is ready that does, also if nobody is free for it', () => {
  const run = calmly(go(fill(calmly(leaving())), 'build 2,1 reactor')), ready = run.turn + N.moduleTurns
  Object.assign(run, { crews: 7, growth: 0 })
  go(fill(run), 'build 3,0 farm')
  assert.deepEqual([view(run).idle, view(run).year.food], [0, -1])
  const other = structuredClone(run)
  assert.deepEqual(stops(run, { food: 1 })[0], [ready, 'food'], 'on the turn before, there was nothing that you could do')
  // and that saves a crew: somebody from the workshop makes food there in time
  Object.assign(decide(other).stores, { food: 1, energy: 20, materials: 0 })
  while (other.turn < ready) act(other, 'end')
  onward(go(other, 'crew 2,-1 off', 'crew 3,0 on'))
  assert.equal(other.crews, 7)
})

test('a flight stops on the last turn on which a colony can still save a child: what you ask for now is there when you land', () => {
  for (const begin of ['first', 'full'] as const) for (const world of [1, 2, 3, 4, 5, 6]) for (let step = 0; step <= WORST; step++) {
    const run = go(calmly(start([], {}, begin), world), 'leave 2'), land = run.setup.stops[world + 1], call = land - view(run).travel, end = world < N.worlds ? 'land' : 'over'
    run.need = step - worse(world)
    const other = structuredClone(run)
    assert.deepEqual(stops(run), [...(N.lost[step] ? [[call, 'ask']] : []), [land, end]], `${begin}, world ${world}, step ${step}`)
    assert.equal(landed(run).lost, N.lost[step])
    if (!N.lost[step]) continue
    Object.assign(decide(other).stores, { food: 40, energy: 20, materials: 0 })
    const saves = N.lost[step] - N.lost[Math.max(0, step - N.sends.wanted)]
    assert.match(flyOn(other), new RegExp(`ask Left ${world}: it saves ${saves} child(ren)?$`))
    onward(go(other, 'ask 1'))
    assert.equal(landed(other).lost, N.lost[step] - saves, 'and that is true')
  }
})

test('the last call names whoever saves the most, and nobody who cannot help', () => {
  const call = (step: number, ...does: string[]) => { // three colonies: a strong one that Earth looks for, a struggling one, and one more
    const run = rich(calmly(go(calmly(go(calmly(go(onward(start(['', 'soil', '', ''])), 'leave 2')), 'leave 2')), 'leave 1')))
    run.need = step - worse(run.stop)
    Object.assign(go(run, ...does), { flying: [] })
    const [[turn, why], ...rest] = stops(structuredClone(run))
    return why === 'ask' && turn === run.setup.stops[5] - N.delay && rest.length === 1 ? flyOn(Object.assign(decide(run), { stores: { food: 40, energy: 20, materials: 0 } })).replace('this is the last moment to ask ', '') : why
  }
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
  assert.deepEqual([stops(dark, { energy: 1 }), letters(dark, 'dark').map((m) => m.arrives)], [[[6, 'land']], [3, 4, 5, 6]])
  for (const begin of ['first', 'full'] as const) for (const step of [2, 3, 5]) {
    const run = onward(start([], {}, begin)), land = run.setup.stops[2]
    run.need = step - worse(1)
    onward(run)
    run.need = 0
    assert.deepEqual(stops(run), [...(N.lost[step] && begin === 'full' ? [[land + N.delay, 'teacher']] : []), [run.setup.stops[3], 'land']], `${begin}, step ${step}`) // in a first campaign the letter is there when you land
    assert.equal(letters(run, 'home').length, N.lost[step] ? 1 : 0)
  }
})

test('all other letters and containers wait for the next stop', () => {
  const all: [Message['type'][], (run: Run) => Run][] = [ // what comes in the next flight, and what you do before it
    [['colony', 'sent', 'fed'], (run) => go(run, 'leave 2', 'ask 1', 'home container')],
    [['lost', 'fed'], (run) => go(run, 'leave 1', 'ask 1')],
    [['colony', 'mended'], (run) => go(run, 'leave 1', 'help 1 container')],
    [['thanks'], (run) => calmly(go(run, 'leave 2'))],
    ...OFFERS.map((offer): [Message['type'][], (run: Run) => Run] => [offer === 'sleepers' ? ['echo', 'fed'] : ['echo'], () => go(rich(at(offer)), `offer ${offer === 'village' || offer === 'sleepers' ? 'no' : 'yes'}`)]),
  ]
  for (const [types, before] of all) {
    const run = before(rich(onward(start()))), from = run.turn, land = run.setup.stops[run.stop + 1]
    run.need = -N.storedSteps
    run.containers = 0
    assert.deepEqual(stops(run), [[land, 'land']], types.join())
    for (const type of types) assert.ok(letters(run, type).some((m) => m.arrives > from && m.arrives < land), `${type} came in flight`)
  }
})

/** A player with simple habits, for tests that need whole runs. Food first, then energy, then a farm. */
function habit(run: Run): void {
  const answer = () => { const v = view(run); if (v.stop?.offer?.asks) act(run, `offer ${v.stop.offer.yes || v.crews > v.beds ? 'no' : 'yes'}`) }
  answer()
  while (run.atStop && run.loads && view(run).stored < view(run).capacity) act(run, `load ${run.stores.food < 25 ? 'food' : run.stores.energy < 20 ? 'energy' : 'materials'}`)
  if (run.atStop && run.stop && run.crews > 9) act(run, 'leave 3')
  answer() // now there may be a free bed for the valley
  if (view(run).stop?.next && run.route === null) act(run, 'route left')
  const h = run.hexes.find((x) => !x.module), p = h && price(run, h.q, h.r, 'farm')
  if (h && p && typeof p !== 'string' && !run.jobs.length && run.stores.materials >= p.cost) act(run, `build ${h.q},${h.r} farm`)
}

type Moment = { run: Run; was: View; v: View; why: string | null; text: string }
const moments: Moment[] = []
/** Every turn in flight of 120 runs, with the view of the turn before. Half of the players have simple habits, and the others try this and that. Now and then a store is nearly empty, a post has no crew or a container is there. */
function voyages(): Moment[] {
  if (moments.length) return moments
  for (let seed = 0; seed < 120; seed++) {
    const run = newRun(seed, seed % 3 ? 'full' : 'first'), d = dice(seed, 'voyages'), wild = seed % 2 > 0
    while (!run.over) {
      if (wild) for (let i = 0; i < (run.atStop ? 14 : 1); i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      if (run.atStop) {
        if (!wild) habit(run)
        for (const s of ['food', 'energy'] as const) if (d() < 0.4) run.stores[s] = Math.floor(d() * 16)
        const posts = run.hexes.filter((h) => h.crew)
        if (posts.length && d() < 0.3) posts[Math.floor(d() * posts.length)].crew = false
        if (d() < 0.2) run.containers++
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
/** The children who will be lost at the next landing, also if you ask this colony now. */
const lostWith = (run: Run, id: number) => { const then = tryOut(run, `ask ${id}`); return typeof then === 'string' ? view(run).home.ahead.lost : then.home.ahead.lost }
/** Colonies that could still save a child at the next landing, but only now. */
const lastCalls = (run: Run, v: View) => v.colonies.filter((c) => c.ask.arrives === v.home.ahead.turn && lostWith(run, c.id) < v.home.ahead.lost)
/** Open a sealed container, and throw away what is in the way. */
function opened(run: Run, store: Store): Run {
  const ship = copy(run)
  ship.containers ||= 1
  for (const s of ['materials', 'energy', 'food'] as const) if (s !== store) ship.stores[s] -= Math.min(ship.stores[s], Math.max(0, stored(ship) + N.container - capacity(ship)))
  return go(ship, `open ${store}`)
}
const open = (run: Run, store: Store) => view(opened(run, store))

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
    else if (kind === 'ask') {
      const calls = lastCalls(run, v), said: number = Number(why.match(/saves (\d+) child/)![1])
      assert.ok(calls.length && calls.some((c) => why.includes(c.name)), text)
      for (const c of v.colonies) if (why.includes(c.name)) assert.equal(lostWith(run, c.id), v.home.ahead.lost - said, text)
      const late = go(copy(run), 'end')
      if (!late.atStop && !late.over) for (const c of calls) assert.equal(lostWith(late, c.id), view(late).home.ahead.lost, `${text}: one turn later it is too late`)
    } else {
      const store = kind as 'food' | 'energy', room: Module = store === 'food' ? 'farm' : 'reactor', empty = v.hexes.filter((h) => h.module === room && !h.crew && !h.job), land = v.home.ahead.turn
      assert.ok(['food', 'energy'].includes(kind) && v.short[store] !== null && v.short[store]! <= v.turn + 1, text)
      assert.ok(v.containers || empty.length || canStart(run, [room]).length, `${text}: nothing helps`)
      const better = (after: View) => assert.ok(after.low[store] > v.low[store], `${text}: ${v.low[store]} without it, and ${after.low[store]} with it`)
      if (v.containers) { better(open(run, store)); tick('a container helps') }
      if (empty.length && v.idle && v.short[store] === v.turn + 1 && v.turn + 1 < land && (store === 'energy' || v.low.energy >= land - v.turn)) { better(view(go(copy(run), `crew ${empty[0].q},${empty[0].r} on`))); tick('a crew helps') }
    }
    }
  }
  for (const [kind] of REASONS.slice(2)) assert.ok(count[kind] > 30, `${kind}: ${JSON.stringify(count)}`)
  assert.ok(count['a container helps'] > 100 && count['a crew helps'] > 30 && count['two reasons'] > 30, JSON.stringify(count))
})

test('a flight passes a turn only if there is nothing new to do on it', () => {
  let passed = 0
  for (const { run, was, v, why, text } of voyages()) {
    if (why) continue
    passed++
    const ready = isNew(run, 'ready')
    assert.ok(!letters(run, 'hungry').some((m) => m.died && m.arrives === v.turn), `${text}: a crew has starved`)
    assert.ok(!isNew(run, 'home'), `${text}: the teacher has written`)
    assert.deepEqual(reasons(run, was), [], text)
    assert.ok(!ready || !canStart(run).length, `${text}: the ship is free and could build something`)
    assert.ok(!(ready || isNew(run, 'born')) || !canStaff(run).length, `${text}: a crew is free and a room waits`)
    assert.deepEqual(lastCalls(run, v).map((c) => c.name), [], `${text}: the last moment to ask them`)
    for (const store of ['food', 'energy'] as const) {
      const told = was.short[store] !== null && was.short[store]! <= was.turn + 1 && was.helps[store] // the turn before has said it, or could have
      if (told || v.short[store] === null || v.short[store]! > v.turn + 1 || v.short[store]! >= v.home.ahead.turn) continue // what runs out only when you land can wait for the world
      const room: Module = store === 'food' ? 'farm' : 'reactor', works = v.turn + 1 // the first turn on which a new crew works
      assert.ok(!v.containers, `${text}: ${store} runs out, and there is a sealed container`)
      if (works < v.home.ahead.turn) assert.ok(!v.hexes.some((h) => h.module === room && !h.crew && !h.job), `${text}: ${store} runs out, and a ${room} has no crew`)
      if (works + N.moduleTurns < v.home.ahead.turn) assert.ok(!canStart(run, [room]).some((c) => hexAt(run, ...(c.match(/-?\d+/g)!.map(Number) as [number, number]))), `${text}: ${store} runs out, and there is time for a new ${room}`)
    }
  }
  assert.ok(passed > 1000, `${passed}`)
})

test('a flight always ends, after one turn at least and at the next world at the latest', () => {
  for (let seed = 0; seed < 60; seed++) {
    const run = newRun(seed, seed % 3 ? 'full' : 'first'), d = dice(seed, 'flights')
    while (!run.over) {
      if (seed % 2) for (let i = 0; i < 9; i++) { const c = nonsense(view(run), d, true); if (c !== 'end') attempt(run, c) }
      else habit(run)
      const { turn } = decide(run), land = run.setup.stops[run.stop + 1], why = flyOn(run), { over } = view(run)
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
      else if (kind === 'ask') for (const c of lastCalls(run, then)) attempt(after, `ask ${c.id}`)
      else fill(after)
      assert.equal(left(after).includes(kind), kind === 'starved' || kind === 'teacher', `${text}, after ${after.commands.at(-1)}`)
    }
  }
  for (const [kind] of REASONS.slice(2)) assert.ok(seen[kind] > 20, `${kind}: ${JSON.stringify(seen)}`)
})

test('the reason stays if what you have done does not help', () => {
  const run = leaving(1)
  Object.assign(decide(run).stores, { food: 40, energy: 3, materials: 5 })
  const why = flyOn(run), still = () => inWords(run, ['energy']) !== ''
  assert.match(why, /^energy runs out next turn/)
  assert.equal(still(), true)
  for (const [command, is] of [['drop materials 5', true], ['crew 2,1 on', true], ['open food', true], ['crew 2,0 off', false]] as const) {
    attempt(run, command) // a crew that leaves a farm saves one energy a turn, and one is missing
    assert.equal(still(), is, command)
  }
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
    if (ship.atStop && ship.stop < N.worlds && ship.route === null) act(ship, 'route left')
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
    if (ship.atStop && ship.stop < N.worlds && ship.route === null) act(ship, 'route left')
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

test('if you change nothing, a store runs short on the turn that the page has named, up to the edge', () => {
  const count = { food: 0, energy: 0, never: 0 }
  for (const [run, text] of ships(60)) {
    const { short } = view(run)
    assert.deepEqual(sail(run, run.setup.stops.at(-1)!).short, short, text)
    for (const s of BOTH) count[short[s] === null ? 'never' : s]++
  }
  assert.ok(Object.values(count).every((n) => n > 300), JSON.stringify(count))
})

test('if you change nothing, the next crew grows up on the turn that the page has named, and before you land just as many starve as it says', () => {
  const count: Record<string, number> = {}, tick = (what: string) => { count[what] = (count[what] ?? 0) + 1 }
  for (const [run, text] of ships(60)) {
    const { bornAt, starve, coming } = view(run), { born } = sail(run, run.setup.stops.at(-1)!), { starved } = sail(run, run.setup.stops[run.stop + 1])
    assert.deepEqual([bornAt, starve], [born, starved], text)
    assert.deepEqual(coming.filter((c) => c.what === 'born').map((c) => c.turn), born === null ? [] : [born], text)
    tick(born === null ? 'nobody' : 'born')
    tick(`${starved} starve`)
  }
  assert.ok(['nobody', 'born', '0 starve', '1 starve', '2 starve'].every((x) => count[x] > 20), JSON.stringify(count))
})

test('if you change nothing, the least that is left before you land comes true. If something is missing, just that much is enough, and one less is not', () => {
  const count = { food: 0, energy: 0, enough: 0 }
  for (const [run, text] of ships(60)) {
    const { low } = view(run), land = run.setup.stops[run.stop + 1], more = structuredClone(run)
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
  assert.ok(Object.values(count).every((n) => n > 300), JSON.stringify(count))
})

test('the least that is left also comes true with a full hold: what does not fit is lost, and energy goes in first', () => {
  const run = go(start(['air water soil temperature gravity'], { stops: turns(4, 6, 5, 5, 5, 5, 5) }), 'load food 2', 'load materials', 'route left', 'end', 'end', 'end', 'end')
  go(run, 'build 0,1 homes', 'leave 6', 'load food 1', 'load energy 6', 'route left') // 60 of 60. Four crews stay, and the ship makes a little energy until the new homes need it
  const said = view(run).low, real = sail(run, run.setup.stops[2])
  assert.deepEqual([real.short, real.full], [{ food: null, energy: null }, true])
  assert.deepEqual(said, real.least)
  Object.assign(run.stores, { food: 0, materials: run.stores.materials + run.stores.food }) // just as full, but now food is missing. That makes no more room for energy
  assert.deepEqual(view(run).low, fed(run, run.setup.stops[2]))
  const count = { food: 0, energy: 0, enough: 0 }
  for (const [ship, text] of ships(60)) for (const free of [0, 2]) {
    const run = structuredClone(ship)
    run.stores.materials += capacity(run) - stored(run) - free
    if (run.stores.materials < 0) continue
    const { low } = view(run)
    assert.deepEqual(low, fed(run, run.setup.stops[run.stop + 1]), `${text}, ${free} free`)
    for (const s of BOTH) if (low[s] < 0) count[s]++
    if (low.food >= 0 && low.energy >= 0) count.enough++
  }
  assert.ok(Object.values(count).every((n) => n > 300), JSON.stringify(count))
})

// ------------------------------------------------------------------------------------------------ thousands of odd moments
/** The same run, but everything that the player cannot know yet is different: hidden traits and which of them comes next, all later worlds and their names, the pile of offers, and the mail that is still on its way. */
function otherwise(run: Run, v: View): Run {
  const other = structuredClone(run), shown = (stop: number, side: number, i: number) =>
    stop === run.stop + 1 && (v.stop?.next?.worlds[side] ?? (run.route === side ? v.flight?.world : null))?.traits[i] !== null && (!!v.stop || run.route === side)
  other.setup.worlds.forEach((pair, stop) => { if (stop > run.stop) pair.forEach((w, side) => { w.flaws = w.flaws.map((x, i) => (shown(stop, side, i) ? x : !x)); w.look = [...w.look.slice(0, traitsRead(run)), ...w.look.slice(traitsRead(run)).reverse()]; if (stop > run.stop + 1) w.name += '?' }) })
  other.pile.reverse()
  other.setup.offers.reverse()
  other.mail = []
  return other
}

/** Every button of the page tells the truth: it says null if the command can be given now, or else the reason that the run gives. */
function honest(run: Run, v: View, n: number, text: string) {
  const s = v.stop, offer = s?.offer, places = [...v.hexes, ...rim(run)], h = places[n % places.length], says: [string, string | null][] = v.colonies.map((c) => [`ask ${c.id}`, c.ask.problem])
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
}

/** Something that a player could type, most of it useless. A calm one leaves fewer people, throws less away and sends more home, so the run lives longer. Nobody likes to hurry a colony. */
function nonsense(v: View, d: () => number, calm: boolean): string {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(d() * list.length)], near = () => pick([0, 0, 0, -1, 1])
  const store = pick(STORES), h = pick(v.hexes), at = `${h.q + near()},${h.r + near()}`, id = pick([1, 1, 2, 2, 3, 4, 5, 6]), ready = v.colonies.find((c) => !c.ask.hurried && !c.ask.problem), weak = v.colonies.find((c) => !c.help)
  const all: [number, string][] = [
    [3, 'end'], [1, `load ${store} ${pick([1, 2, 3])}`], [1, `load ${pick(['food', 'food', 'energy'])} ${pick([1, 2])}`], [1, `open ${store}`], [calm ? 0.05 : 0.4, `drop ${store} ${pick([1, 3, 12])}`],
    [1, `build ${at} ${pick([...BUILDABLE, 'farm', 'hull'])}`], [0.7, `crew ${at} on`], [calm ? 0.07 : 0.3, `crew ${at} off`], [1, `focus ${pick(['build', 'grow', 'scout'])}`], [1, `route ${pick(['left', 'right'])}`],
    [1, `offer ${pick(['yes', 'no'])}`], [calm ? 0.25 : 0.6, `leave ${pick([1, 1, 2, 3, 4])}`], [calm ? 2 : 1, `home ${pick(['hold', 'container'])}`], [0.2, `ask ${id}`], [ready ? 1 : 0, `ask ${ready?.id}`], [0.5, `help ${id} ${store}`], [weak ? 1 : 0, `help ${weak?.id} ${pick(PACKS)}`],
  ]
  let n = d() * all.reduce((sum, [weight]) => sum + weight, 0)
  return all.find(([weight]) => (n -= weight) < 0)![1]
}

test('300 random runs: nothing breaks, the page tells what will happen and no secret, and every run can be played again', () => {
  const count: Record<string, number> = {}, tick = (what: string) => { count[what] = (count[what] ?? 0) + 1 }
  const aboard: Record<string, number> = { 'wreck yes': O.wreck.crews, 'sleepers yes': O.sleepers.crews, 'mine yes': -O.mine.crews, 'valley yes': O.valley.crews, 'village no': O.village.crews, 'settlers yes': O.settlers.crews }
  const where = (list: { q: number; r: number }[]) => list.map((h) => `${h.q},${h.r}`).sort()
  for (let seed = 0; seed < 300; seed++) {
    const begin = seed % 3 ? 'full' : 'first', run = newRun(seed, begin), d = dice(seed, 'nonsense'), calm = d() < 0.7, met: Offer[] = [], sent: string[] = []
    let v = view(run), people = v.crews, need = N.startStep[begin], read = [0, 0, 0], dim: string[] = [], bought: string[] = [], post: [string, string, number][] = [], due: number[] = [] // post: every letter that people on the worlds write. due: how many steps count of each delivery that flies, as the page has said
    const eyes = () => v.hexes.some((h) => h.module === 'telescope' && !dim.includes(`${h.q},${h.r}`)) // one that had light at the end of the last turn, or a new one
    const look = () => { const now = [eyes() ? N.seen : 0, v.focus === 'scout' ? N.cardScout : 0]; read = [...now, now[0] + now[1]].map((n, i) => Math.max(n, read[i])) } // since you landed: the telescope, Scout, and both on the same turn
    look()
    for (let i = 0; i < 2000 && !run.over; i++) {
      if (i % 60 === 0) honest(run, v, i / 60 + seed, `seed ${seed}, turn ${run.turn}`)
      const command = nonsense(v, d, calm), was = v, before = i % 18 ? null : structuredClone(run), text = `seed ${seed}, turn ${run.turn}, ${command}`
      if (!attempt(run, command)) { if (before) assert.deepEqual(run, before, `${text} was refused`); continue }
      v = view(run)
      const [verb, a, b] = command.split(' '), { ahead } = was.home
      // stores, people, jobs
      assert.ok(STORES.every((s) => v.stores[s] >= 0) && v.stored <= v.capacity, text)
      assert.ok(v.idle >= 0 && (v.crews > 0 || v.over === 'lost') && run.jobs.length <= 1 && v.hexes.length <= N.maxHull && v.hexes.every((h) => h.module || (!h.crew && !h.dim)), text)
      if (verb === 'end') {
        // the year does what the page has said before
        const y = was.year, energy = Math.min(was.stores.energy + y.energy, was.stores.energy + Math.max(0, was.capacity - was.stored)), room = was.capacity - was.stored - (energy - was.stores.energy), died = y.hungry && run.hungry > N.freeHungry
        assert.deepEqual(v.stores, { energy, food: y.hungry ? 0 : Math.min(was.stores.food + y.food, was.stores.food + Math.max(0, room)), materials: was.stores.materials }, text)
        people += (y.born ? 1 : 0) - (died ? 1 : 0)
        assert.equal(y.born, y.birthIn === 1)
        assert.deepEqual([was.short.food === was.turn, was.short.energy === was.turn], [y.hungry, was.stores.energy + y.made.energy < y.used.modules + y.used.engines], `${text}: a store that is empty was announced`)
        const line = v.log[was.turn - 1]
        assert.deepEqual({ ...line, bought: line.bought.map((x) => x.split(' ').at(-1)) }, { turn: was.turn, ...v.stores, crews: v.crews, hull: was.hexes.length, step: was.home.step, children: was.home.children, bought, hungry: y.hungry, dark: y.dark.length }, text)
        bought = []
        if (v.over === 'lost') break
        // what was announced comes, and nothing else
        dim = where(y.dark)
        assert.deepEqual(where(v.hexes.filter((h) => h.dim)), dim, text)
        assert.deepEqual(run.news.flatMap((m) => (m.type === 'dark' && m.arrives === v.turn ? m.modules : [])), y.dark.map((h) => h.module), text)
        const news = { ready: 'job', born: 'born', thanks: 'thanks', fed: 'flying' } as Record<string, string>
        const came = [...run.news, ...run.mail].filter((m) => m.sent === v.turn && news[m.type] && !(v.over && m.type === 'thanks')).map((m) => news[m.type]) // a container at the edge is of no use, so nobody promises it
        assert.ok(was.coming.every((c, k, all) => c.turn > was.turn && (!k || c.turn >= all[k - 1].turn)), `${text}: what comes stands in order`)
        assert.deepEqual(was.coming.filter((c) => c.turn === v.turn).map((c) => c.what as string).sort(), [...came, ...(v.stop ? ['stop'] : v.over ? ['edge'] : [])].sort(), text)
        // at home it gets worse, then steps come off, and then the children are counted
        assert.deepEqual(was.home.worse, { now: worse(was.places.filter((p) => p.turn <= was.turn).length - 1), next: worse(was.places.filter((p) => p.turn <= was.turn).length) * Number(was.places[N.worlds].turn > was.turn) }, text)
        if (was.stop) need = Math.min(WORST, need + was.home.worse.now)
        if (was.stop?.colony && !post.some((x) => x[0] === 'lost' && x[1] === was.stop!.world.name)) post.push(['colony', was.stop.world.name, was.turn])
        for (const f of was.home.flying) if (f.arrives === v.turn) {
          const now = Math.max(-N.storedSteps, need - f.steps), said = due.shift()
          if (said !== undefined && said >= 0) { assert.equal(need - now, said, `${text}: so many steps count`); tick(said === f.steps ? 'all count' : said ? 'some count' : 'none count') }
          need = now
        }
        const landed = v.over === 'time' || !!v.stop, lost = landed ? Math.min(was.home.children, N.lost[Math.max(0, need)]) : 0, now = { step: Math.max(0, need), stored: Math.max(0, -need) }
        const takes = v.stop && need === WORST ? was.colonies.find((c) => c.state !== 'dead' && !c.sent) : undefined, taken = run.news.find((m) => m.type === 'taken' && m.arrives === v.turn)
        assert.deepEqual([v.home.step, v.home.stored, was.home.children - v.home.children, taken?.type === 'taken' ? taken.name : null], [now.step, now.stored, lost, takes?.name ?? null], text)
        if (landed) assert.deepEqual(ahead, { turn: v.turn, ...now, lost: N.lost[now.step], takes: takes?.name ?? null }, text)
        else assert.deepEqual(v.home.ahead, ahead, `${text}: nothing was done, so nothing changes`)
        if (takes) {
          const c = v.colonies[takes.id - 1]
          assert.deepEqual([c.sent, c.state], [{ turn: v.turn, steps: takes.ask.steps, hurried: true, taken: true }, fallen(takes.state)], text)
          sent.push(c.name)
          due.push(-1) // Earth takes it, and nobody has said how much of it counts
          if (c.state === 'dead') post.push(['lost', c.name, v.turn])
          tick('taken')
        }
        if (v.stop) {
          read = [0, 0, 0]
          if (!eyes() && v.hexes.some((h) => h.module === 'telescope')) tick('blind')
          if (v.stop.offer) { assert.ok(!met.includes(v.stop.offer.what), text); met.push(v.stop.offer.what) }
          assert.ok(!v.stop.next || run.stop < 1 || v.stop.next.worlds[0].offer !== v.stop.next.worlds[1].offer, text)
        }
      } else if (verb === 'offer') {
        const what = `${was.stop!.offer!.what} ${a}`
        people += aboard[what] ?? 0
        if (v.home.flying.length > was.home.flying.length) due.push(was.stop!.offer!.steps)
        if (['village yes', 'settlers no'].includes(what)) { assert.equal(v.sides.worlds.count - was.sides.worlds.count, was.stop!.offer!.points, `${text}: the points`); tick(`they join ${was.stop!.colony ? `yours, +${was.stop!.offer!.points}` : 'nobody'}`) }
        if (!['village yes', 'settlers no', 'mine no', 'valley no', 'freighter no', 'garden no'].includes(what)) post.push(['echo', was.stop!.world.name, v.turn])
        tick(what)
      } else if (verb === 'ask') {
        const { ask, name } = was.colonies[Number(a) - 1], c = v.colonies[Number(a) - 1]
        assert.deepEqual([c.state, c.sent, run.flying.at(-1)], [ask.after, { turn: v.turn, steps: ask.steps, hurried: ask.hurried, taken: false }, { sent: v.turn, arrives: ask.arrives, steps: ask.steps, what: 'colony', of: name }], text)
        sent.push(name)
        due.push(ask.counts)
        post.push([c.state === 'dead' ? 'lost' : 'sent', name, v.turn])
        tick(ask.hurried ? 'hurried' : 'ready')
      } else if (verb === 'help' || verb === 'home') {
        const sealed = (b ?? a) === 'container', to = b ? was.colonies[Number(a) - 1].name : 'Earth', store = b ?? was.home.store
        assert.deepEqual([was.containers - v.containers, v.stores], sealed ? [1, was.stores] : [0, { ...was.stores, [store]: was.stores[store as Store] - N.container }], text)
        assert.deepEqual([was.stop!.send.given, v.stop!.send.given, v.visited.at(-1)!.given, v.home.flying.length - was.home.flying.length], [null, to, to, b ? 0 : 1], text)
        if (!b) due.push(was.stop!.send.counts)
        if (b) post = [...post.filter((x) => x[0] !== 'sent' || x[1] !== to || x[2] + N.colonyNews <= v.turn), ['mended', to, v.turn]]
        tick(verb)
      } else if (verb === 'load') {
        const n = Number(b ?? 1), free = was.capacity - was.stored
        assert.deepEqual([was.stop!.loads - v.stop!.loads, v.stored - was.stored], [n, Math.min(free, n * N.load)], text)
        assert.ok(free > (n - 1) * N.load, `${text}: a part of each load fits`)
      } else if (verb === 'leave') people -= Number(a)
      else if (verb === 'build') bought.push(b)
      if (!['end', 'ask', 'home', 'offer', 'leave', 'help'].includes(verb)) assert.deepEqual(v.home, was.home, text)
      assert.equal(v.crews, people, `${text}: nobody appears or disappears`)
      assert.equal(new Set(sent).size, sent.length, `${text}: a colony has sent twice`)
      for (const c of v.colonies) if (!c.sent && !c.helped) assert.equal(c.state, c.alive > 1 ? 'strong' : c.alive ? 'struggling' : 'dead', text)
      // secrets
      look()
      for (const [side, w] of (v.stop?.next?.worlds ?? (v.flight?.world ? [v.flight.world] : [])).entries()) {
        const real = run.setup.worlds[run.stop + 1][v.stop ? side : run.route!].flaws
        assert.ok(w.traits.every((x, k) => x === null || x === real[k]), text)
        const shown = w.traits.filter((x) => x !== null).length
        assert.equal(shown, read[0] + read[1], text)
        if (read[2] < read[0] + read[1]) tick('one after the other')
      }
      if (i % 7 === 0) assert.deepEqual(view(otherwise(run, v)), v, `${text}: the page shows something that the player cannot know`)
      if (before && !['end', 'focus scout'].includes(command)) assert.deepEqual(undo(run), before, `${text}, taken back`)
    }
    for (const type of ['thanks', 'born', 'hungry', 'dark', 'lost', 'mended', 'home', 'fed', 'slower', 'sent', 'echo', 'faster'] as const) if (letters(run, type).length) tick(type)
    if (run.over === 'time') assert.deepEqual(run.news.flatMap((m) => (['colony', 'sent', 'mended', 'lost', 'echo'].includes(m.type) && 'name' in m ? [`${m.type} ${m.name} ${m.sent} ${m.arrives}`] : [])).sort(), post.map((x) => `${x.join(' ')} ${Math.min(x[2] + N.colonyNews, run.turn)}`).sort(), `every letter of seed ${seed}`)
    tick(`over: ${run.over}`)
    assert.deepEqual(replay(seed, begin, run.commands), run, `replay of seed ${seed}`)
    if (run.over === 'time') assert.deepEqual([run.counts.length, run.mail], [N.worlds + 1, []])
  }
  const all = [...OFFERS.flatMap((o) => [`${o} yes`, `${o} no`]), 'ready', 'hurried', 'taken', 'blind', 'help', 'thanks', 'born', 'hungry', 'dark', 'lost', 'mended', 'home', 'fed', 'slower', 'sent', 'echo', 'faster', 'over: time', 'over: lost', 'all count', 'they join nobody']
  assert.deepEqual(all.filter((x) => (count[x] ?? 0) < 5), [], `too rare to say anything: ${JSON.stringify(count)}`)
})
