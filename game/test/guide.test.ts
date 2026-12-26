import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARELESS, PLAN, PLANS, playRun } from '../play/player.ts'
import { N } from '../src/rules/numbers.ts'
import { deadly, newRun, result } from '../src/rules/run.ts'
import { view } from '../src/rules/view.ts'
import { Guide, GUIDED, tipsForTest } from '../src/screen/guide.ts'
import { lookOf } from '../src/screen/art.ts'
import { openStep, stepsOf, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { steps } from '../src/text/words.ts'

/** What the guide asks for in the first stop, and an action that does it. */
const DOES: Record<string, string[]> = { take: ['load food'], farm: ['build 2,1 farm'], rest: ['pack'], world: ['route left'], fly: ['fly'] }

test('the guide leads through the first stop, one thing at a time, and then to the first landing', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true)
  let menu: string | null = null
  const now = () => ({ s, v: s.view, menu, step: null }), seen: string[] = [], land = s.view.places[1].turn
  for (let i = 0; i < 40 && s.view.turn < land; i++) {
    const tip = guide.tip(now())
    if (tip) seen.push(tip.id)
    if (!tip) { assert.ok(s.fly()); continue }
    assert.ok(tip.text(now()).length > 20 && !/undefined|NaN/.test(tip.text(now())), tip.id)
    if (tip.next) guide.next(now())
    else if (tip.id === 'plus') menu = '2,1'
    else for (const what of DOES[tip.id]) assert.ok(what === 'pack' ? s.pack() : what === 'fly' ? s.fly() : s.do(what), `${tip.id}: ${s.note}`)
    if (tip.id === 'farm') menu = null
  }
  assert.deepEqual(seen.slice(0, 9), ['class', 'sides', 'ship', 'take', 'plus', 'farm', 'rest', 'world', 'fly'])
  assert.deepEqual(tipsForTest.FIRST.map((t) => t.id), seen.slice(0, 9), 'nothing of the first stop is left out')
  assert.equal(new Set(seen).size, seen.length, 'no tip comes twice')
  assert.equal(s.view.stop?.number, 1)
  assert.equal(s.view.log.filter((l) => l.hungry).length, 0, 'whoever follows the guide lands without hunger')
})

test('no tip comes between an offer and its answer, or over an open page', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true), now = (menu: string | null = null) => ({ s, v: s.view, menu, step: openStep(s, null) })
  for (const what of ['load food', 'load food', 'build 2,1 farm']) s.do(what)
  s.pack(); s.do('route left')
  while (!s.view.stop?.offer) {
    while (guide.tip(now())) { guide.show(guide.tip(now())!, s.view.turn); guide.next(now()) }
    if (s.view.stop && s.view.stop.route === null) { s.pack(); s.do('route left') }
    assert.ok(s.fly(), s.note)
  }
  assert.equal(guide.tip(now())?.id, 'offer')
  guide.next(now())
  assert.equal(guide.tip(now()), null, 'the offer stays open until the player has answered')
  assert.ok(s.do('offer yes'), s.note)
  assert.equal(guide.tip(now('hold')), null, 'nothing is explained behind the storage page')
})

test('a note about a question waits until the player opens it, and leaves with it. It never opens another one', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true)
  s.pack(); s.do('build 2,1 farm'); s.do('route left')
  while (!s.view.stop?.number) s.fly()
  while (s.view.stop?.send.hold) assert.ok(s.do('load food'), 'a container for Earth can be filled here')
  let step: Step | null = 'load'
  const now = () => ({ s, v: s.view, menu: null, step }), id = () => { const t = guide.tip(now()); if (t) guide.show(t, s.view.turn); return t?.id ?? null }, about = (x: Step) => tipsForTest.LATER.filter((t) => t.step === x).map((t) => t.id)
  while (id() && !about('stay').includes(id()!)) { assert.ok(!about('home').includes(id()!)); guide.next(now()) }
  assert.equal(id(), null, 'at the supplies nobody talks about people or containers')
  step = 'stay'
  assert.equal(id(), 'stay')
  guide.next(now())
  assert.equal(id(), null, 'after “I decide” the player decides: nothing else comes before they go on')
  step = 'home'
  assert.equal(id(), 'home')
  step = 'load'
  assert.equal(id(), null, 'who goes on without an answer to the note has seen it')
  step = 'home'
  assert.equal(id(), null)
})

/** Every note that a player hears who plays like this, at the moment when it stands on the page. */
function* notes(seed: number, commands: string[]) {
  const s = new Session({ seed, start: 'first' }), guide = new Guide(true)
  for (const c of commands) {
    for (;;) {
      const step: Step | null = c.startsWith('leave') ? 'stay' : /^(home|ask|help)/.test(c) ? 'home' : c.startsWith('load') ? 'load' : /^(route|focus)/.test(c) ? 'next' : openStep(s, null) // the player opens the question that they answer
      const now = { s, v: s.view, menu: null, step }, t = guide.tip(now)
      if (!t) break
      guide.show(t, s.view.turn)
      yield { t, now, text: t.text(now).replace(/<[^>]*>/g, ''), at: `${t.id} on turn ${s.view.turn} of world ${seed}` }
      if (!t.next) break
      guide.next(now)
    }
    s.do(c)
  }
}
/** Simulated players are never hungry any more. This one takes only materials, and never builds a farm. */
function hungry(seed: number): string[] {
  const s = new Session({ seed, start: 'first' })
  while (!s.view.over) {
    if (s.view.stop?.offer?.asks) assert.ok(s.do('offer no') || s.do('offer yes'))
    while (s.view.stop?.loads && s.do('load materials'));
    if (s.view.stop?.next) s.do('route left')
    assert.ok(s.do('end'), s.note)
  }
  return s.saved.commands
}

test('the guide says at most three things on one turn, each of them once, and never what is over', () => {
  const heard = new Set<string>()
  let most = 0
  for (const seed of [GUIDED, 1, 2, 3, 4, 5, 6, 7]) for (const commands of [...[PLAN, PLANS.giver, { ...CARELESS, send: 'never' as const }].map((plan) => playRun(newRun(seed, 'first'), plan).commands), hungry(seed)]) {
    const said = new Map<number, string[]>()
    for (const { t, now, text, at } of notes(seed, commands)) {
      assert.doesNotMatch(text, /undefined|NaN|\[object/, at)
      if (t.when) { assert.ok(t.when(now), at); said.set(now.v.turn, [...(said.get(now.v.turn) ?? []), t.id]) }
    }
    const all = [...said.values()].flat()
    all.forEach((x) => heard.add(x))
    assert.equal(new Set(all).size, all.length, `world ${seed}: ${all}`)
    for (const [turn, list] of said) { assert.ok(list.length <= 3, `world ${seed}, turn ${turn}: ${list}`); most = Math.max(most, list.length) }
  }
  assert.equal(most, 3)
  assert.deepEqual(tipsForTest.LATER.map((t) => t.id).filter((id) => !heard.has(id)), [], 'every tip has its moment')
})

test('a note is true where it stands: from which world a container can leave, and how much worse a flight makes it', () => {
  const wrong: string[] = []
  let all = 0
  for (const seed of [GUIDED, ...Array.from({ length: 40 }, (_, i) => i + 1)]) for (const plan of [PLAN, { ...CARELESS, send: 'never' as const }, { ...PLANS.miser, offers: 'no' as const }]) for (const { now: { v }, text, at } of notes(seed, playRun(newRun(seed, 'first'), plan).commands)) {
    const here = v.stop?.number && !v.stop.send.given, last = v.stop ? v.stop.last : !v.flight?.world
    all++
    if (/(from|in) the next world/.test(text) && last) wrong.push(`${at}, and there is no next world: ${text}`)
    else if (/from the next world/.test(text) && here) wrong.push(`${at}, and it can leave from this one: ${text}`)
    if (/each flight makes it/.test(text) && !text.includes(`each flight makes it ${steps(v.home.worse.now)} worse`)) wrong.push(`${at}, which is world ${v.stop?.number}, and this flight makes it ${steps(v.home.worse.now)} worse: ${text}`)
  }
  assert.equal(wrong.length, 0, `${wrong.length} of ${all} are wrong:\n${wrong.slice(0, 4).join('\n')}`)
  assert.ok(all > 1000, `${all} notes`)
})

test('who has done a thing already gets no note about it, also if the note stands there', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true), now = () => ({ s, v: s.view, menu: null, step: 'stay' as Step }), said: string[] = []
  s.pack(); s.do('build 2,1 farm'); s.do('route left')
  while (!s.view.stop?.number) s.fly()
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; guide.show(t, s.view.turn); if (t.id === 'stay') break; guide.next(now()) }
  assert.equal(guide.tip(now())?.id, 'stay', 'the note stands there')
  assert.ok(s.do('leave 2'), s.note)
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; said.push(t.id); guide.show(t, s.view.turn); guide.next(now()) }
  assert.ok(!said.includes('stay'), `after they have left people: ${said}`)
})

test('the worlds of the guide teach well: the first choice can be seen, a ✕ on both sides, one kind world and one that Earth looks for, and easy offers', () => {
  const run = newRun(GUIDED, 'first'), [a, b] = run.setup.worlds[1], [ga, gb] = view(run).stop!.next!.worlds, look = (g: typeof ga) => lookOf(GUIDED, g.name, g.traits)
  assert.deepEqual([deadly(a.flaws), deadly(b.flaws)], [0, 1], 'one is kind, and the other costs one crew')
  assert.notDeepEqual(ga.traits, gb.traits, 'the two worlds do not show the same signs')
  assert.ok(gb.wanted === true && ga.wanted !== true, 'the page says that Earth looks for the other one')
  for (const g of [ga, gb]) assert.ok(g.traits.includes(true), 'the telescope shows a ✕')
  assert.ok(Math.hypot(...look(ga).tone.map((x, i) => x - look(gb).tone[i])) > 0.2, 'they do not look the same from afar')
  assert.notEqual(lookOf(GUIDED, a.name, a.flaws).ground, lookOf(GUIDED, b.name, b.flaws).ground, 'and not from close up')
  assert.ok(run.setup.stops[2] <= 10, 'the first two flights are short')
  const stars = [PLAN, PLANS.teacher, PLANS.founder, PLANS.captain].map((plan) => { const r = playRun(newRun(GUIDED, 'first'), plan), x = result(r); return r.over === 'lost' ? 0 : x.class.stars + x.worlds.stars + x.ship.stars })
  assert.ok(Math.max(...stars) >= 6, `who plays well gets many stars here: ${stars}`)
})

test('people are left behind only by a player who opens that question', () => {
  const s = new Session({ seed: GUIDED, start: 'first' })
  s.pack(); s.do('route left')
  while (!s.view.stop?.number) s.fly()
  assert.ok(stepsOf(s).some((x) => x.id === 'stay' && !x.done))
  const opened: Step[] = []
  for (let id = openStep(s, null); id && !opened.includes(id); id = openStep(s, null)) opened.push(id)
  assert.equal(s.view.crews, N.crews, 'to open a question changes nothing')
  assert.equal(openStep(s, 'stay'), 'stay')
})

test('who leaves the guide sees no tip again', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(false)
  assert.equal(guide.tip({ s, v: s.view, menu: null, step: null }), null)
})

test('pack for me: the ship lands without hunger, in every world and from every stop', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const s = new Session({ seed, start: seed % 2 ? 'first' : 'full' })
    for (let stop = 0; stop < 3; stop++) {
      const v = s.view, hungry = v.log.filter((l) => l.hungry).length
      if (v.stop!.offer?.asks) assert.ok(s.do('offer yes') || s.do('offer no'))
      if (s.view.stop!.loads && s.view.stored < s.view.capacity) assert.ok(s.pack())
      const { low, stop: st, stored, capacity } = s.view
      assert.ok(st!.loads === 0 || stored === capacity, `seed ${seed}: it takes all that fits`)
      if (stop === 0 && v.ship !== 'full') for (const what of ['food', 'energy'] as const) assert.ok(low[what] >= 0, `seed ${seed}: ${-low[what]} ${what} missing before the landing`)
      s.do('route left')
      const land = s.view.home.ahead.turn, enough = s.view.short.food === null || s.view.short.food >= land
      while (s.view.turn < land && !s.view.over) assert.ok(s.do('end'), s.note)
      if (enough) assert.equal(s.view.log.filter((l) => l.hungry).length, hungry, `seed ${seed}, stop ${stop}: the page said that the food is enough`)
    }
  }
})
