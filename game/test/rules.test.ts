/* Rules that the simulation does not have, or where a mistake would be hard to see. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLAN, playRun, playTurn } from '../play/player.ts'
import { N } from '../src/rules/numbers.ts'
import { act, bonusFor, BUILDABLE, capacity, containersOf, forecast, gradeOf, hexAt, idle, newRun, ordersClosed, price, Refusal, replay, stored, undo, type Kind, type Run } from '../src/rules/run.ts'
import { canDo, flyOn, needsYou, nothingLeft, ready, seeEnd, stillTrue, view, type OrderView } from '../src/rules/view.ts'
import { dice, makeSetup, OFFERS, type Offer, type Setup } from '../src/rules/world.ts'

const refused = (run: Run, command: string, why: RegExp) => {
  const before = structuredClone(run)
  assert.throws(() => act(run, command), (e) => e instanceof Refusal && why.test(e.message), command)
  before.log = run.log // what was too expensive is written down
  assert.deepEqual(run, before, `"${command}" changed something`)
}
const start = (seed = 1) => newRun(seed, 'full', { ...makeSetup(seed, 'first'), orders: ['colony', 'build', 'grow'] }) // the known ship and the known orders, with the full delay
const answer = (run: Run, say = 'no') => { if (view(run).stop?.offer?.asks) act(run, `offer ${say}`) }
const leaveStop = (run: Run) => { answer(run); act(run, 'focus build'); act(run, 'route left'); act(run, 'end') }

test('the ship at launch: 12 beds, 6 posts, nobody loses a bed', () => {
  const v = view(start())
  assert.equal(v.beds, 12)
  assert.equal(v.crews - v.idle, 6)
  assert.equal(v.hexes.length, N.layout.length)
  assert.equal(v.year.food, 2 * N.farm - 10)
  assert.equal(v.year.energy, 3 * N.reactor - 7 - 3) // seven modules use energy, the engines need 3 for 12 hexes
})

test('a loud neighbour costs a bed, a quiet one does not', () => {
  const run = start()
  act(run, 'load materials 2')
  act(run, 'build 5,1 reactor') // touches the homes at 5,0
  assert.equal(run.jobs[0].done, run.turn + N.hexTurns + N.moduleTurns)
  assert.equal(view(run).beds, 12, 'not before it is ready')
  leaveStop(run)
  while (run.jobs.length) act(run, 'end')
  assert.equal(view(run).beds, 12 - N.loud)
})

test('a crew makes nothing on its first turn in a new job, and loses nothing if it goes straight back', () => {
  const run = start(), food = forecast(run).food
  act(run, 'crew 2,0 off')
  assert.equal(forecast(run).food, food - N.farm)
  act(run, 'crew 2,0 on')
  assert.equal(forecast(run).food, food)
  act(run, 'crew 2,0 off')
  leaveStop(run)
  act(run, 'crew 2,0 on')
  assert.equal(forecast(run).made.food, N.farm, 'only the other farm works')
})

test('one building at a time, and prices follow the design', () => {
  const run = start()
  assert.deepEqual(price(run, 2, 1, 'farm'), { cost: N.module - N.workshop, turns: N.moduleTurns, grows: false, changes: null })
  act(run, 'focus build')
  assert.deepEqual(price(run, 0, 1, 'hull'), { cost: 12 - N.workshop - N.cardBuild, turns: N.hexTurns, grows: true, changes: null })
  act(run, 'build 2,1 farm')
  refused(run, 'build 1,1 farm', /one building at a time/)
  refused(run, 'build 2,1 farm', /working on this room/)
  refused(run, 'build 4,-1 farm', /antenna stays/)
  refused(run, 'build 9,9 hull', /must touch/)
  assert.match(String(price(run, 2, 1, 'antenna')), /One antenna/)
})

test('a changed module is gone at once, and its crew has nothing to do', () => {
  const run = start()
  act(run, 'load materials 2')
  const before = idle(run)
  act(run, 'build 2,0 homes')
  assert.equal(hexAt(run, 2, 0)!.module, null)
  assert.equal(idle(run), before + 1)
})

test('refused commands change nothing', () => {
  const run = start()
  refused(run, 'end', /bonus first/)
  refused(run, 'route up', /left or right/)
  refused(run, 'leave 3', /next to Cradle/)
  refused(run, 'load food 99', /supplies are left/)
  refused(run, 'claim build', /nothing to claim/)
  refused(run, 'claim grow', /not sent/)
  refused(run, 'open food', /no container/)
  refused(run, 'dance', /do not know/)
  act(run, 'focus scout')
  refused(run, 'focus build', /picked a bonus/)
  refused(run, 'end', /next world first/)
  act(run, 'route left')
  while (run.stop < 1) act(run, 'end')
  refused(run, `leave ${run.crews}`, /must stay/)
  act(run, 'leave 3')
  assert.equal(view(run).stop!.left, 3)
})

test('undo goes back one step, but not past something you learned', () => {
  const run = start(), before = structuredClone(run)
  act(run, 'load food')
  assert.deepEqual(undo(run), before)
  act(run, 'focus scout')
  assert.equal(undo(run), null)
  act(run, 'route right')
  act(run, 'end')
  assert.equal(undo(run), null)
})

test('the scout card shows one more trait, and no telescope shows none', () => {
  const run = start(), seen = () => view(run).stop!.next!.worlds.map((w) => w.traits.filter((x) => x !== null).length)
  assert.deepEqual(seen(), [N.seen, N.seen])
  act(run, 'focus scout')
  assert.deepEqual(seen(), [N.seen + N.cardScout, N.seen + N.cardScout])
  act(run, 'load materials')
  act(run, 'build 3,1 farm')
  assert.deepEqual(seen(), [N.seen + N.cardScout, N.seen + N.cardScout], 'what you have read stays known')
  act(run, 'route left')
  while (run.stop < 1) act(run, 'end')
  assert.deepEqual(seen(), [0, 0])
})

test('without energy the farms go dark last, and the forecast says so', () => {
  const run = start()
  act(run, `drop energy ${run.stores.energy}`)
  assert.deepEqual(forecast(run).dark.map((h) => h.module), ['workshop'])
  act(run, 'crew 0,0 off')
  assert.deepEqual(forecast(run).dark.map((h) => h.module), ['workshop', 'telescope', 'homes', 'homes'])
  assert.equal(forecast(run).made.food, 2 * N.farm)
  assert.equal(forecast(run).beds, 0, 'nobody grows up in dark homes')
  act(run, 'crew 1,0 off')
  assert.deepEqual(forecast(run).dark.map((h) => h.module), ['workshop', 'telescope', 'homes', 'homes', 'farm', 'farm'])
  assert.equal(forecast(run).made.food, 0)
})

test('the third hungry turn of a run costs a crew, also when they are not in a row', () => {
  const run = start()
  const starve = () => { if (run.atStop) { act(run, 'focus build'); if (view(run).stop!.next) act(run, 'route left') } if (run.stores.food) act(run, `drop food ${run.stores.food}`); act(run, 'end') }
  const crews = run.crews
  starve(); starve()
  assert.equal(run.crews, crews)
  starve()
  assert.equal(run.crews, crews - 1)
})

test('a first campaign: messages slow down at stops 4 and 5, and Cradle says so', () => {
  const run = playRun(newRun(3, 'first'), PLAN), slower = run.news.filter((m) => m.type === 'slower')
  assert.deepEqual(slower.map((m) => m.type === 'slower' && m.delay), [N.firstSlow, N.delay])
  assert.deepEqual(slower.map((m) => m.arrives), [run.stops[N.firstSlowStop - 1], run.stops[N.firstFullStop - 1]])
})

test('you learn nothing about Ostara before its message can reach you', () => {
  for (let seed = 0; seed < 40; seed++) {
    const setup = makeSetup(seed, 'full'), empty = { ...setup, rival: { ...setup.rival, stops: [] } }
    const real = newRun(seed, 'full', setup), alone = newRun(seed, 'full', empty)
    const first = setup.rival.stops[0].turn
    while (real.turn < first + 2 * N.delay) {
      assert.deepEqual(view(real), view(alone), `seed ${seed}, turn ${real.turn}`)
      playTurn(real, PLAN)
      playTurn(alone, PLAN)
    }
    assert.notDeepEqual(view(real).news, view(alone).news, 'now the first news of Ostara is here')
  }
})

test('300 runs of nonsense: nothing breaks, and every run can be replayed', () => {
  const spots = N.layout.flatMap((h) => [h, { q: h.q, r: h.r + 1 }, { q: h.q, r: h.r - 1 }]).map((h) => `${h.q},${h.r}`)
  for (let seed = 0; seed < 300; seed++) {
    const run = newRun(seed, seed % 2 ? 'first' : 'full'), d = dice(seed, 'nonsense'), pick = <T,>(list: readonly T[]) => list[Math.floor(d() * list.length)]
    for (let i = 0; i < 700 && !run.over; i++) {
      const store = pick(['food', 'energy', 'materials']), at = pick(spots)
      const command = pick(['end', 'end', `load ${store}`, `load ${store}`, `load ${store} 2`, `build ${at} ${pick([...BUILDABLE, 'hull'])}`, `build ${at} hull`, `crew ${at} ${pick(['on', 'off'])}`,
        `leave ${1 + Math.floor(d() * 4)}`, `focus ${pick(['build', 'grow', 'scout'])}`, `route ${pick(['left', 'right'])}`, `claim ${pick(['colony', 'build', 'grow', 'heavy'])}`, `open ${store}`, `drop ${store} 3`, 'offer yes', 'offer no'])
      if (command.startsWith('leave') && d() < 0.7) continue
      try { act(run, command) } catch (e) { if (!(e instanceof Refusal)) throw e }
      assert.ok(Object.values(run.stores).every((x) => x >= 0) && stored(run) <= capacity(run), `stores, seed ${seed}`)
      assert.ok(idle(run) >= 0 && run.crews >= 0, `crews, seed ${seed}`)
      assert.ok(run.jobs.length <= 1 && run.hexes.length <= N.maxHull)
      view(run)
    }
    for (const line of run.log) line.dear = [] // what was refused is not among the commands
    assert.deepEqual(replay(run.seed, run.start, run.commands), run, `replay of seed ${seed}`)
    if (run.over === 'time') {
      assert.ok(run.orders.every((o) => o.decided), 'every order is decided at the end')
      const v = view(run), told = v.orders.reduce((n, o) => n + (o.result?.winner === 'you' ? o.result.prize : 0), 0) + run.news.reduce((n, m) => n + (m.type === 'first' ? m.bonus : m.type === 'bet' ? (m.won ? m.stake : -m.stake) : 0), 0) + v.gifts.reduce((n, g) => n + g.containers, 0)
      assert.equal(told, containersOf(run, 'you'), 'the news and the offers add up to the score')
      assert.equal(v.gifts.length, new Set(v.gifts.map((g) => g.offer)).size, 'no offer comes twice')
    }
  }
})

test('fly on always moves, and stops for everything that needs you', () => {
  const run = start(5)
  leaveStop(run)
  while (!run.over) {
    if (run.atStop) { answer(run); act(run, 'focus grow'); if (view(run).stop!.next) act(run, 'route left') }
    const before = run.turn
    flyOn(run)
    assert.ok(run.turn > before || run.over)
    assert.ok(needsYou(run))
  }
})

test('a flight passes the turns on which there is nothing new to do', () => {
  let passed = 0, stopped = 0
  for (let seed = 1; seed <= 40; seed++) {
    const run = start(seed)
    while (!run.over) {
      if (run.atStop) { answer(run); while (run.loads && stored(run) < capacity(run)) act(run, `load ${run.stores.food < 25 ? 'food' : run.stores.energy < 20 ? 'energy' : 'materials'}`); act(run, 'focus build'); if (view(run).stop!.next) act(run, 'route left') }
      const was = view(run)
      act(run, 'end')
      const why = needsYou(run, was), v = view(run), can = canDo(run, v), fresh = (type: string) => run.news.some((m) => m.arrives === v.turn && m.type === type)
      if (why) stopped++
      else {
        passed++
        assert.ok(!fresh('colony'), 'the letter from the people left behind is never passed over')
        assert.ok(!fresh('hungry'), 'hunger is never passed over')
        assert.ok(!fresh('ready') || !can.useful, 'the ship is free and could build something useful')
        assert.ok(!v.orders.some((o) => !o.mine && !o.problem && !o.hopeless && o.lastToSend === v.turn), 'the last turn to send a claim is never passed over')
        for (const o of v.orders) if (!o.mine && !o.problem && !o.hopeless) assert.ok(o.now <= was.orders.find((x) => x.kind === o.kind)!.now, 'a claim that got better is never passed over')
      }
      if (why?.includes('build again')) assert.ok(can.useful)
      if (!run.jobs.length) { const h = run.hexes.find((x) => !x.module), p = h && price(run, h.q, h.r, 'farm'); if (h && p && typeof p !== 'string' && run.stores.materials >= p.cost) act(run, `build ${h.q},${h.r} farm`) }
    }
  }
  assert.ok(passed > 100 && stopped > 100, `${passed} passed, ${stopped} stopped`)
})

test('the score counts what Ostara has for being first, never more than that, and says "at least" as long as it is not sure', () => {
  let least = 0, more = 0
  for (let seed = 1; seed <= 80; seed++) {
    const run = newRun(seed, seed % 2 ? 'full' : 'first')
    while (!run.over) {
      playTurn(run, PLAN)
      const v = view(run), real = containersOf(run, 'ostara')
      assert.ok(v.score.ostara <= real, `world ${seed}, turn ${v.turn}: says ${v.score.ostara}, and it has ${real}`)
      for (const o of v.orders) if (o.theirs && o.first?.who === 'ostara' && !v.over) assert.ok(v.score.ostara >= N.first, 'being first counts as soon as the news says it')
      if (!v.least || v.over) continue
      least++
      if (real > v.score.ostara) more++
    }
    const v = view(run)
    assert.deepEqual([v.score.you, v.score.ostara, v.least], [containersOf(run, 'you'), containersOf(run, 'ostara'), false], `world ${seed}: exact at the end`)
  }
  assert.ok(least > 100 && more > 50, `${least} turns with "at least", and on ${more} of them it had more`)
})

test('how good a claim of Ostara is stays a secret until Cradle has decided: nothing on the page depends on it', () => {
  let tried = 0
  for (let seed = 1; seed <= 60; seed++) {
    const run = newRun(seed, seed % 2 ? 'full' : 'first')
    while (!run.over) {
      playTurn(run, PLAN)
      if (run.over) break
      for (const grade of [1, 2, 3]) {
        const other = structuredClone(run)
        let changed = false
        for (const o of other.orders) {
          const c = o.claims.find((x) => x.who === 'ostara')
          if (!c || c.grade === grade || run.news.some((m) => m.type === 'result' && m.kind === o.kind)) continue
          c.grade = grade
          if (o.first?.who === 'ostara') o.first.bonus = bonusFor(o.opens, o.first.turn, grade)
          changed = true
        }
        if (changed) { tried++; assert.deepEqual(view(other), view(run), `world ${seed}, turn ${run.turn}`) }
      }
    }
  }
  assert.ok(tried > 500, `${tried} other claims`)
})

test('the end of a run names a claim of Ostara that your crews made better, and only such a claim', () => {
  let some = 0
  for (let seed = 1; seed <= 150; seed++) for (const offers of ['always', 'never'] as const) {
    const run = playRun(newRun(seed, 'first'), { ...PLAN, offers }), v = view(run)
    if (offers === 'never') assert.deepEqual(v.helped, [], `world ${seed}: you gave it nobody`)
    for (const h of v.helped) {
      some++
      const claim = run.orders.find((o) => o.kind === h.kind)!.claims.find((c) => c.who === 'ostara')!
      assert.deepEqual([claim.sent, claim.grade], [h.turn, h.grade])
      assert.ok(h.grade > h.without && h.crews - h.alone <= h.given && h.given > 0)
      if (h.kind === 'grow') assert.deepEqual([gradeOf(N.crewsFor, h.crews), gradeOf(N.crewsFor, h.alone)], [h.grade, h.without])
    }
  }
  assert.ok(some > 10, `${some} claims`)
})

test('the reason why a flight stopped goes when the player has done something about it', () => {
  const seen: Record<string, number> = {}
  for (let seed = 1; seed <= 60; seed++) {
    const start = seed % 2 ? 'full' as const : 'first' as const, run = newRun(seed, start)
    for (const c of playRun(newRun(seed, start), PLAN).commands) {
      const was = view(run)
      act(run, c)
      const why = c === 'end' ? needsYou(run, was) : null, then = view(run)
      if (!why || then.stop || then.over) continue
      assert.ok(stillTrue(why, then, then, canDo(run, then)), `${why}, on turn ${then.turn} of world ${seed}`)
      const store = why.includes('food') ? 'food' : why.includes('energy') ? 'energy' : null, kind = why.includes('claim') ? 'claim' : why.includes('build again') ? 'build' : why.includes('a room waits') ? 'crew' : store ? 'store' : null
      const does = kind === 'claim' ? ready(then).map((o) => `claim ${o.kind}`) : kind === 'build' ? run.hexes.flatMap((h) => BUILDABLE.map((m) => `build ${h.q},${h.r} ${m}`)) : kind === 'crew' ? run.hexes.map((h) => `crew ${h.q},${h.r} on`) : store && run.containers ? [`open ${store}`] : []
      const after = replay(seed, start, run.commands)
      for (const what of does) try { act(after, what) } catch (e) { assert.ok(e instanceof Refusal) }
      const v = view(after)
      if (after.commands.length === run.commands.length || (store && v.short[store] !== null && v.short[store]! <= v.turn + 1)) continue // nothing could be done, or it was not enough
      seen[kind!] = (seen[kind!] ?? 0) + 1
      assert.equal(stillTrue(why, then, v, canDo(after, v)), false, `${why}, on turn ${then.turn} of world ${seed}, after ${after.commands.at(-1)}`)
    }
  }
  assert.ok(seen.claim > 50 && seen.build > 100 && seen.crew && seen.store, JSON.stringify(seen))
})

test('a claim that the screen calls hopeless never wins', () => {
  let sent = 0
  for (let seed = 1; seed <= 80; seed++) {
    const run = start(seed), late: string[] = []
    while (!run.over) {
      if (run.atStop) { answer(run); while (run.loads && stored(run) < capacity(run)) act(run, `load ${run.stores.food < 25 ? 'food' : run.stores.energy < 20 ? 'energy' : 'materials'}`); act(run, 'focus grow'); if (run.colonies.length === 0 && run.turn > 1 && run.crews > 6) act(run, 'leave 3'); if (view(run).stop!.next) act(run, 'route left') }
      for (const o of view(run).orders) if (o.hopeless && !o.problem) { act(run, `claim ${o.kind}`); late.push(o.kind) }
      act(run, 'end')
    }
    for (const kind of late) { sent++; assert.notEqual(run.orders.find((o) => o.kind === kind)!.decided!.winner, 'you') }
  }
  assert.ok(sent > 5, `${sent} hopeless claims sent`)
})

test('see how it ends: only when nothing is left to claim, and nobody who claimed loses by it', () => {
  let some = 0, some2 = 0
  for (let seed = 1; seed <= 60; seed++) {
    const run = newRun(seed, seed % 2 ? 'full' : 'first')
    assert.equal(nothingLeft(view(run)), false)
    while (!run.over && !nothingLeft(view(run))) playTurn(run, PLAN)
    if (run.over) continue
    some++
    const by = replay(run.seed, run.start, run.commands), sent = view(run).orders.filter((o) => o.mine).length
    seeEnd(run)
    assert.equal(view(run).over, 'time', `seed ${seed}`)
    assert.equal(view(run).orders.filter((o) => o.mine).length, sent)
    const missed = view(by).missed.length
    playRun(by, PLAN) // playing on by hand gives the same race, except for one offer that was seen already
    if (!missed) {
      assert.equal(containersOf(run, 'you'), containersOf(by, 'you'), `seed ${seed}`)
      assert.equal(containersOf(run, 'ostara'), containersOf(by, 'ostara'), `seed ${seed}`)
    } else some2++
    assert.deepEqual(replay(run.seed, run.start, run.commands), run)
  }
  assert.ok(some > 20 && some2 > 3, `${some} runs were settled early, ${some2} with an offer still ahead`)
})

/** A run that has just reached its second stop, where this offer waits, on a world with these flaws. */
function at(offer: Offer, flaws = [false, true, true, false, false], seed = 1): Run {
  const setup = makeSetup(seed, 'first')
  for (const w of setup.worlds[1]) w.flaws = flaws
  setup.orders = ['colony', 'build', 'grow']
  setup.offers = [offer, ...OFFERS.filter((x) => x !== offer)]
  const run = newRun(seed, 'full', setup)
  act(run, 'load food 3')
  leaveStop(run)
  while (!run.atStop) act(run, 'end')
  assert.equal(run.offer, offer)
  return run
}
const both = (run: Run) => ({ crews: run.crews, containers: run.containers, count: containersOf(run, 'you'), loads: run.loads, ostara: run.rival.crews })
const change = (run: Run, say: string) => {
  const a = both(run), stops = [...run.stops], growth = run.growth
  act(run, `offer ${say}`)
  const b = both(run)
  return { crews: b.crews - a.crews, containers: b.containers - a.containers, count: b.count - a.count, loads: b.loads - a.loads, ostara: b.ostara - a.ostara, later: (run.stops[run.stop + 1] ?? 0) - (stops[run.stop + 1] ?? 0), growth: run.growth - growth }
}
const NOTHING = { crews: 0, containers: 0, count: 0, loads: 0, ostara: 0, later: 0, growth: 0 }

test('every offer does what its button says, and no means nothing, except at the broken ship', () => {
  const o = N.offers, gift = (n: number) => ({ containers: n, count: n })
  const yes: Record<Offer, object> = {
    freighter: { crews: o.freighter.crews }, sleepers: { crews: o.sleepers.crews, ostara: o.sleepers.ostara }, bet: {},
    mine: { crews: -o.mine.crews, ...gift(o.mine.containers) }, valley: { crews: o.valley.crews, loads: -o.valley.loads, later: o.valley.later },
    village: { loads: -o.village.loads, growth: -o.village.birth, ...gift(o.village.containers) }, settlers: { ostara: o.settlers.ostara, ...gift(o.settlers.containers) },
  }
  for (const offer of OFFERS) {
    assert.deepEqual(change(at(offer), 'yes'), { ...NOTHING, ...yes[offer] }, `yes to ${offer}`)
    assert.deepEqual(change(at(offer), 'no'), { ...NOTHING, ...(offer === 'freighter' ? gift(o.freighter.containers) : {}) }, `no to ${offer}`)
  }
})

test('the ship may not leave before you answer, and you answer once. Undo takes an answer back', () => {
  const run = at('valley'), stops = [...run.stops]
  act(run, 'focus build')
  act(run, 'route left')
  refused(run, 'end', /Answer the offer/)
  refused(run, 'offer maybe', /yes or no/)
  act(run, 'offer yes')
  refused(run, 'offer no', /have answered/)
  assert.notDeepEqual(run.stops, stops)
  const back = undo(run)!
  assert.deepEqual(back.stops, stops, 'the way is as it was')
  assert.equal(back.answer, null)
})

test('an offer that cannot be taken says why, and does not hold the ship', () => {
  const run = at('valley')
  act(run, 'load materials 1')
  refused(run, 'offer yes', new RegExp(`needs ${N.offers.valley.loads} supplies`))
  assert.equal(view(run).stop!.offer!.asks, false)
  act(run, 'focus build')
  act(run, 'route left')
  act(run, 'end')
  const full = at('valley')
  full.crews = view(full).beds
  refused(full, 'offer yes', /free bed/)
  act(full, 'leave 1')
  assert.equal(view(full).stop!.offer!.asks, true, 'whoever leaves people has a free bed, and is asked')
})

test('a bet is decided by the first claim that reaches Cradle, and you learn it with that news', () => {
  let won = 0, lost = 0, nobody = 0
  for (let seed = 1; seed <= 120; seed++) {
    const run = at('bet', [false, seed % 2 > 0, true, true, seed % 2 > 0], seed)
    const kind = view(run).stop!.offer!.order
    if (!kind) continue
    act(run, 'offer yes')
    let known = 0
    while (!run.over) {
      const before = view(run).bet!.won
      playTurn(run, { ...PLAN, offers: 'never' })
      const v = view(run), told: OrderView['first'] = v.orders.find((o) => o.kind === kind)!.first
      if (before === null && v.bet!.won !== null) { known++; assert.equal(v.bet!.won, told!.who === 'you'); assert.ok(v.news.some((m) => m.type === 'bet' && m.arrives === v.turn)) }
      if (!v.over) assert.equal(v.bet!.won === null, !told, `seed ${seed}: the bet is as old as the news of the first claim`)
    }
    const real = run.orders.find((o) => o.kind === kind)!.first
    if (!real) nobody++
    else { assert.equal(known, 1); if (real.who === 'you') won++; else lost++ }
  }
  assert.ok(won > 10 && lost > 10, `${won} won, ${lost} lost, ${nobody} nobody`)
})

test('offers are dealt from one pile: two different ones ahead, none twice, and the late ones stop in time', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const run = newRun(seed, 'full'), met: Offer[] = []
    while (!run.over) {
      if (run.atStop) {
        const v = view(run), next = v.stop!.next, [a, b] = next?.worlds.map((w) => w.offer) ?? []
        assert.equal(v.stop!.number === 1 && !!v.stop!.offer, false, 'nothing at the first stop')
        if (v.stop!.offer) { assert.ok(!met.includes(v.stop!.offer.what), `seed ${seed}`); met.push(v.stop!.offer.what) }
        if (ordersClosed(run)) assert.deepEqual([a ?? null, b ?? null], [null, null], `seed ${seed}: no new offer after the last order`)
        for (const x of [a, b]) if (x) {
          assert.ok(!met.includes(x))
          const o = N.offers[x]
          if ('until' in o) assert.ok(next!.turn <= o.until, `${x} on turn ${next!.turn}`)
          if ('loads' in o) assert.ok(run.setup.worlds[run.stop + 1][x === a ? 0 : 1].flaws.filter(Boolean).length * N.flawLoads + N.loads >= o.loads)
        }
        if (a) assert.notEqual(a, b)
      }
      playTurn(run, { ...PLAN, offers: seed % 2 ? 'always' : 'never' })
    }
    assert.ok(met.length >= 3)
  }
})

// ------------------------------------------------------------------------------------------------ what changes from run to run
/** A run on its second stop, with these orders, on a world with these flaws, and with this many crews. */
function settling(orders: Kind[], flaws: boolean[], crews: number): Run {
  const setup: Setup = { ...makeSetup(1, 'first'), orders, offers: [] }
  for (const w of setup.worlds[1]) w.flaws = flaws
  const run = newRun(1, 'full', setup)
  leaveStop(run)
  while (!run.atStop) act(run, 'end')
  run.crews = crews
  return run
}
const HEAVY = [false, false, false, false, true], both2: Kind[] = ['colony', 'heavy', 'grow']

test('the three ships: rooms, crews and food at launch, and Ostara always has the known one', () => {
  for (const ship of ['known', 'long', 'full'] as const) {
    const run = newRun(1, 'full', { ...makeSetup(1, 'first'), ship }), v = view(run), known = view(start())
    assert.deepEqual([v.crews - known.crews, v.hexes.length - known.hexes.length, v.stores.food - known.stores.food], { known: [0, 0, 0], long: [-2, 1, 0], full: [1, 0, -10] }[ship], ship)
    assert.equal(v.hexes.some((h) => h.module === 'telescope'), ship !== 'full')
    assert.equal(v.hexes.filter((h) => !h.module).length, known.hexes.filter((h) => !h.module).length + (ship === 'known' ? 0 : 1))
    assert.ok(v.idle >= 0 && v.crews <= v.beds, ship)
    assert.deepEqual([run.rival.crews, run.rival.hull], [N.crews, N.layout.length])
  }
})

test('the dice deal every start of the table, nothing else, and about equally often. A first campaign stays as it was', () => {
  const name = (s: { ship: string; orders: string[] }) => [s.ship, ...s.orders].join(' '), seen = new Map<string, number>(), first = new Set<string>()
  for (let seed = 0; seed < 3200; seed++) { const k = name(makeSetup(seed, 'full')); seen.set(k, (seen.get(k) ?? 0) + 1); first.add(name(makeSetup(seed, 'first'))) }
  assert.deepEqual([...seen.keys()].sort(), N.starts.map(name).sort())
  assert.equal(seen.size, 16)
  assert.ok(Math.min(...seen.values()) > 140 && Math.max(...seen.values()) < 260, [...seen.values()].join())
  assert.deepEqual([...first].sort(), ['known colony build grow', 'known colony grow build'])
})

test('a heavy world: the stars come from how many you leave, not from how many live, and only gravity counts', () => {
  for (const [left, stars] of [[2, 0], [3, 1], [4, 1], [5, 2], [7, 2], [8, 3]]) {
    const run = settling(both2, [true, true, true, true, true], 12)
    act(run, `leave ${left}`)
    const o = view(run).orders.find((x) => x.kind === 'heavy')!
    assert.equal(o.now, stars, `${left} crews`)
  }
  const light = settling(both2, [false, true, true, true, false], 12)
  act(light, 'leave 8')
  refused(light, 'claim heavy', /nothing to claim/)
  const twice = settling(both2, HEAVY, 12)
  act(twice, 'leave 3'); act(twice, 'leave 2')
  assert.equal(view(twice).orders.find((x) => x.kind === 'heavy')!.now, 2, 'more people during the same stop')
})

test('one colony counts for one order, and people who come after the claim do not count any more', () => {
  const run = settling(both2, HEAVY, 13), now = (kind: Kind) => view(run).orders.find((o) => o.kind === kind)!.now
  act(run, 'leave 5')
  assert.deepEqual([now('colony'), now('heavy')], [2, 2], 'before a claim it could be either')
  act(run, 'claim heavy')
  assert.equal(now('colony'), 0)
  refused(run, 'claim colony', /nothing to claim/)
  act(run, 'leave 3')
  assert.equal(now('colony'), 0, 'it is still the same colony')
  assert.equal(run.orders.find((o) => o.kind === 'heavy')!.claims[0].grade, 2)
  assert.deepEqual(undo(undo(run)!)!.colonies.map((c) => c.used), [undefined], 'taking the claim back frees the colony')
})

test('Ostara builds faster only while "Build big" is open for it, and no work is lost when the pace changes', () => {
  const quiet = (orders: Kind[]) => { const setup = makeSetup(1, 'first'); return newRun(1, 'full', { ...setup, orders, rival: { ...setup.rival, hexShift: 0, stops: [] } }) }
  const grows = (run: Run, turns: number) => { const out: number[] = []; for (let i = 0; i < turns; i++) { const was = run.rival.hull, t = run.turn; if (run.atStop) leaveStop(run); else act(run, 'end'); if (run.rival.hull > was) out.push(t) } return out }
  assert.deepEqual(grows(quiet(['colony', 'grow', 'build']), 12), [3, 6, 9, 12], 'nobody claims anything, so the third order never comes')
  const open = grows(quiet(['colony', 'build', 'grow']), 12), heard = Math.max(1, N.delay - 1)
  assert.ok(open.length > 4, open.join())
  // each usual turn is a third of a room, and each turn with the open order is half of one
  let work = 0
  const sum: number[] = []
  for (let t = 1; t <= 12; t++) { work += t >= heard ? 3 : 2; if (work >= 6) { work -= 6; sum.push(t) } }
  assert.deepEqual(open, sum)
})

test('Ostara on a heavy world: it leaves as many as it can spare, keeps its share aboard, and pays for the claim', () => {
  let n = 0
  for (let seed = 0; seed < 400; seed++) {
    const run = newRun(seed, 'full')
    if (!run.setup.orders.includes('heavy')) continue
    while (!run.over) {
      const was = run.rival.crews, t = run.turn, had = new Set(run.rival.claimed)
      playTurn(run, PLAN)
      const o = run.orders.find((x) => x.kind === 'heavy'), claim = o?.claims.find((c) => c.who === 'ostara' && c.sent === t)
      if (!claim || had.has('heavy')) continue
      n++
      assert.ok(run.setup.rival.stops.find((s) => s.turn === t)!.worlds.some((w) => w[4]), 'it stands on a heavy world')
      assert.ok(run.rival.crews >= N.rivalKeeps, `seed ${seed}: ${was} crews, then ${run.rival.crews}`)
    }
  }
  assert.ok(n > 100, `${n} claims`)
})
