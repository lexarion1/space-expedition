/** The guide of a first campaign: what it says is true, it comes at the right moment, and it points at something that is there. */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CARELESS, PLAN, PLANS } from '../play/player.ts'
import { N } from '../src/rules/numbers.ts'
import { type Start } from '../src/rules/run.ts'
import { type View } from '../src/rules/view.ts'
import { Guide, GUIDED, HIDDEN, tipsForTest, type Tip } from '../src/screen/guide.ts'
import { lookOf } from '../src/screen/looks.ts'
import { nextStep, readyNow, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { steps, turns } from '../src/text/words.ts'
import { Page } from './dom.ts'
import { FORBIDDEN, later, play, press, range, ready, STARTS, words } from './page.ts'

afterEach(Page.shut)

const { FIRST, LATER } = tipsForTest
const open = (seed: number = GUIDED, start: Start = 'first') => new Session({ seed, start, commands: [] })
const state = (s: Session, step: Step | null = null, menu: string | null = null, tree: string | null = null) => ({ s, v: s.view, menu, step, tree })
/** The note that stands on the page now, if any. */
const note = (p: Page) => (p.seen('#coach').length ? p.one('#coach')!.dataset.note : null)

// ================================================================================================ the first stop
test('the guide leads through the first stop, one thing at a time, and whoever does what it says lands without hunger', async () => {
  const p = await Page.open(), said: string[] = []
  p.click('[data-start="guide"]')
  assert.equal(p.saved.seed, GUIDED)
  const PART = { earth: '#earth', goals: '#goals', right: '#right', dial: '#dial', tools: '#tools', rim: '#hexes .rim' }, was = new Set<string>()
  const DO: Record<string, string> = { plus: '#hexes [data-hex="2,1"]', farm: '#console [data-do$=" farm"]', world: '#console [data-do^="route"]', load: '#console [data-go="pack"]', fly: '#fly' }
  for (let i = 0; i < 20 && !said.includes('fly'); i++) {
    const id = note(p), tip = FIRST.find((t) => t.id === id)
    assert.ok(tip, `${id} after ${said}`)
    assert.ok(!said.includes(id!), `${id} comes twice: ${said}`)
    said.push(id!)
    assert.ok(p.seen('#spot').length, `${id}: a light lies on something`)
    assert.ok(p.text('#coach').includes(`${FIRST.indexOf(tip) + 1} of ${FIRST.length}`), 'and it says how much is still to come')
    for (const x of HIDDEN) if (tip.hide?.includes(x)) assert.equal(p.seen(PART[x]).length, 0, `${id}: ${x} waits`); else was.add(x)
    for (const x of was) if (!['rim'].includes(x)) assert.ok(p.seen(PART[x as 'earth']).length, `${id}: ${x} was there already, and stays`)
    if (tip.next) { if (i % 2) p.click('#coach [data-go="tip"]'); else p.press('f') } // the key of the bright button does what the button of the note does
    else { const at = p.all(DO[id!]).filter((x) => p.buttons().includes(x))[0]; assert.ok(at, `${id}: ${DO[id!]} can be pressed`); assert.ok(id === 'farm' || tip.at(state(later2(p))).some((q) => p.all(q).some((x) => x === at || x.contains(at))), `${id}: the light lies on what the player has to press`); p.click(at) }
  }
  assert.deepEqual(said, FIRST.map((t) => t.id), 'nothing of the first stop is left out')
  await p.wait(60_000)
  for (let i = 0; i < 9 && !later({ saved: p.saved }).view.stop; i++) { while (note(p)) p.click('#coach [data-go="tip"]'); p.click('#fly'); await p.wait(60_000) }
  const v = later({ saved: p.saved }).view
  assert.equal(v.stop?.number, 1)
  assert.equal(v.log.filter((l) => l.hungry).length, 0)
  for (const x of ['earth', 'right', 'dial', 'tools'] as const) assert.ok(p.seen(PART[x]).length, `then ${x} is there`)
  p.close()
})
const later2 = (p: Page) => new Session({ ...p.saved })

test('whoever knows it already is not told, and can do things in another order', () => {
  const s = open(), guide = new Guide(true), said: string[] = []
  assert.ok(s.do('build 2,1 farm') && s.do('route left') && s.pack())
  for (let i = 0; i < 9; i++) { const t = guide.tip(state(s)); if (!t) break; said.push(t.id); if (!t.next) break; guide.next(state(s)) }
  assert.deepEqual(said, ['class', 'goals', 'food', 'fly'])
  while (!s.view.stop?.number) s.fly()
  const t = guide.tip(state(s, 'offer'))
  assert.ok(!t || !FIRST.includes(t), 'after the first flight nothing of the first stop comes any more')
})

test('the worlds of the guide teach well: the first choice can be seen, one kind world that Earth looks for and one with the better sun, easy suns, no asteroid early, and the first offer comes at the second world', () => {
  const start = later({ saved: { seed: GUIDED, start: 'first', commands: [] } }).view, near = start.stop!.next!, look = (w: typeof near[number], traits = w.traits) => lookOf(GUIDED, w.name, traits)
  const there = ['left', 'right'].map((way) => { const t = later({ saved: { seed: GUIDED, start: 'first', commands: ['load food', `route ${way}`] } }); while (!t.view.stop?.number) t.fly(); return t })
  assert.deepEqual(there.map((t) => t.view.stop!.deaths).sort(), [0, 1], 'one is kind, and the other costs one crew')
  assert.deepEqual(near.map((w) => !!w.wanted), there.map((t) => t.view.stop!.deaths === 0), 'and Earth looks for the kind one')
  const [kind, hard] = there.map((t) => t.view).sort((a, b) => a.stop!.deaths - b.stop!.deaths)
  assert.ok(hard.sun === 'blue' && hard.stop!.allLoads > kind.stop!.allLoads, 'so the other one has to have something too: more supplies, and the sun that gives more energy')
  assert.notDeepEqual(near[0].traits, near[1].traits, 'the two worlds do not show the same signs')
  for (const w of near) assert.ok(w.traits.includes(true), 'the telescope shows a ✕')
  assert.ok(Math.hypot(...look(near[0]).tone.map((x, i) => x - look(near[1]).tone[i])) > 0.2, 'they do not look the same from afar')
  assert.notEqual(...(there.map((t) => lookOf(GUIDED, t.view.stop!.world.name, t.view.stop!.world.traits).ground) as [string, string]), 'and not from close up')
  assert.deepEqual(near.map((w) => w.sun).sort(), ['blue', 'yellow'])
  for (const w of near) assert.ok(w.land <= 6 && !w.offer, 'the first flight is short, and at its end there is no offer')
  for (const t of there) {
    assert.ok(t.view.stop!.next!.every((w) => w.offer && !w.newSun), 'the second world is at the same sun, and it has the first offer')
    while (t.view.stop?.number !== 3) { for (const w of t.view.stop?.next ?? []) assert.ok(!w.hole, `no black hole so early: ${w.name}`); assert.ok(!t.view.stop?.world.rock, 'and no asteroid'); t.fly() }
  }
  const stars = [PLAN, PLANS.teacher, PLANS.founder, PLANS.captain].map((plan) => { const v = later({ saved: { seed: GUIDED, start: 'first', commands: play(GUIDED, 'first', plan) } }).view; return v.over === 'lost' ? 0 : v.sides.class.stars + v.sides.worlds.stars + v.sides.ship.stars })
  assert.ok(Math.max(...stars) >= 6, `who plays well gets many stars here: ${stars}`)
})

// ================================================================================================ later
/** Every note that a player hears who plays like this, at the moment when it stands on the page. */
function* notes(seed: number, commands: string[], start: Start = 'first') {
  const s = open(seed, start), guide = new Guide(true)
  let last: Tip | null = null
  for (const c of commands) {
    for (;;) {
      const step: Step | null = !s.view.stop ? null : c.startsWith('offer') ? 'offer' : c.startsWith('leave') ? 'stay' : /^(home|ask|help)/.test(c) ? 'send' : c.startsWith('load') ? 'load' : c.startsWith('route') ? 'next' : nextStep(s) // the player opens the question that they answer
      const now = state(s, step), t = guide.tip(now)
      if (!t) break
      guide.show(t, now)
      if (t !== last) yield { t, now, commands: s.saved.commands, text: words(t.text(now)), at: `${t.id} on turn ${s.view.turn} of world ${seed}` }
      last = t
      if (!t.next) break
      guide.next(now)
    }
    s.do(c)
  }
}
/** Simulated players are never hungry. This one takes only materials, and never builds a farm. */
function hungry(seed: number, start: Start = 'first'): string[] {
  let s = open(seed, start)
  while (!s.view.over) { while (s.view.stop?.loads && s.do('load materials')); s = ready(s); assert.ok(s.do('end'), s.note) }
  return s.saved.commands
}
const RUNS = [PLAN, PLANS.giver, { ...CARELESS, send: 'never' as const }]
let all: ReturnType<typeof hear> | null = null
function hear() {
  const out: { seed: number; list: { t: Tip; v: View; text: string; at: string; now: ReturnType<typeof state>; commands: string[] }[] }[] = []
  for (const [seed, start] of [[GUIDED, 'first'], ...range(1, 10).map((x) => [x, STARTS[x % 2]])] as [number, Start][]) for (const commands of [...RUNS.map((plan) => play(seed, start, plan)), hungry(seed, start)]) {
    const list = []
    for (const x of notes(seed, commands, start)) { if (x.t.when) assert.ok(x.t.when(x.now), `${x.at}: it stands there, and its reason is gone`); list.push({ ...x, v: x.now.v }) }
    out.push({ seed, list })
  }
  return out
}
const heard = () => (all ??= hear())

test('the guide says few things on one turn, each of them once, in plain words, and every note has its moment', () => {
  const ever = new Set<string>()
  let most = 0
  for (const { seed, list } of heard()) {
    const ids = list.map((x) => x.t.id), turn = new Map<number, number>()
    ids.forEach((x) => ever.add(x))
    assert.equal(new Set(ids).size, ids.length, `world ${seed}: ${ids}`)
    for (const { t, v, text, at } of list) {
      assert.doesNotMatch(text, /undefined|NaN|\[object|null/, at)
      for (const re of FORBIDDEN) assert.doesNotMatch(text, re, at)
      assert.ok(text.split(/\s+/).length <= 45, `${at}: too many words: ${text}`)
      if (!FIRST.includes(t)) turn.set(v.turn, (turn.get(v.turn) ?? 0) + 1)
    }
    most = Math.max(most, ...turn.values())
  }
  assert.ok(most <= 3 && most >= 2, `${most} notes on one turn, and design/interface-rules.md allows three`)
  assert.deepEqual(LATER.map((t) => t.id).filter((id) => !ever.has(id)), [], 'notes that nobody ever hears')
})

test('a note is true where it stands', () => {
  let n = 0
  const seen = new Set<string>()
  for (const { list } of heard()) for (const { t, v, text, at, now, commands } of list) {
    const yes = (ok: unknown, why: string) => { assert.ok(ok, `${at}: ${why}: ${text}`); n++; seen.add(t.id) }, st = v.stop
    if (/(from|in) the next world/.test(text)) yes(st ? !st.last : v.flight?.world, 'there is a next world')
    if (t.id === 'class') { const t0 = later({ saved: { seed: v.seed, start: v.start, commands: [] } }); yes(text.includes(`Every ${turns(v.home.every)} it gets one step worse`), 'the time between two steps'); void t0 }
    if (t.id === 'food') { const u = later({ saved: { seed: v.seed, start: v.start, commands } }); u.do('route left'); u.fly(); yes(u.view.stores.food < v.stores.food, 'the food gets less') }
    if (t.id === 'hungry') { const u = later({ saved: { seed: v.seed, start: v.start, commands } }); u.do('end'); if (!u.view.over && !u.view.stop) u.do('end'); yes(u.view.log.filter((l) => l.hungry).length > v.log.filter((l) => l.hungry).length, 'they starve on this turn or on the next one') }
    if (t.id === 'dark') yes(v.year.dark.length || v.hexes.some((h) => h.dark), 'a room is dark')
    if (t.id === 'stay' && st) { const n = st.deaths + 2, u = later({ saved: { seed: v.seed, start: v.start, commands } }); yes(u.do(`leave ${n}`) && u.view.colonies.at(-1)!.state === 'strong', `with ${n} crews the colony is strong`); yes(u.view.colonies.at(-1)!.readyIn === N.readyAfter || text.includes(`in ${turns(N.readyAfter)}`), 'and ready then') }
    if (t.id === 'send') { const u = later({ saved: { seed: v.seed, start: v.start, commands } }); yes(['home hold', 'home container'].some((c) => u.do(c)) || v.home.store, 'a container can leave'); yes(text.includes(`${steps(N.containerSteps)} better`), 'its worth') }
    if (t.id === 'learn') yes(v.tree.some((x) => !x.problem), 'something can be learned')
    if (t.id === 'ready') { const c = readyNow(v)[0]; const u = later({ saved: { seed: v.seed, start: v.start, commands } }); yes(u.do(`ask ${c.id}`) && u.view.colonies.find((x) => x.id === c.id)!.state === c.state, 'to ask them does not hurt them') }
    if (t.id === 'lost') yes(v.home.children < N.children, 'children are lost')
    if (t.id === 'gift') { const u = later({ saved: { seed: v.seed, start: v.start, commands } }); yes(v.containers > 0 && (v.stored + N.container > v.capacity || ['food', 'energy', 'materials'].some((x) => u.do(`open ${x}`))), 'it can be opened') }
    if (t.id === 'weak') { const c = v.colonies.find((x) => !x.help)!; yes(c.state === 'struggling' && !c.hurried, `${c.name} can be helped`) }
    if (t.id === 'sun') yes(st!.next!.every((w) => w.newSun), 'both ways lead to another sun')
    if (t.id === 'hole') { const w = st!.next!.find((x) => x.hole)!; yes(w.outside > w.turns, 'more time passes outside') }
    if (t.id === 'letter') yes(v.colonies.some((c) => c.state === 'strong' && !c.sent && text.includes(`In ${turns(c.readyIn!)}`)), 'somebody has a delivery then')
    if (t.id === 'full') yes(v.crews >= v.beds, 'no bed is free')
    if (t.id === 'build') { const u = press(new Session({ seed: v.seed, start: v.start, commands })); yes(u.can.build, 'something can be built') }
    void now
  }
  const never = LATER.map((t) => t.id).filter((id) => !seen.has(id) && !['offer', 'slow'].includes(id)) // these two say nothing that the rules could prove wrong
  assert.deepEqual(never, [], 'notes that no test has looked at')
  assert.ok(n > 300, `${n} notes`)
})

test('no note comes between an offer and its answer, or over an open page', () => {
  const s = open(), guide = new Guide(true)
  assert.ok(s.do('build 2,1 farm') && s.do('route left') && s.pack())
  for (;;) { const t = guide.tip(state(s)); if (!t?.next) break; guide.next(state(s)) }
  while (!s.view.stop?.offer?.asks) { if (s.view.stop?.next && s.view.stop.route === null) s.do('route left'); s.fly() }
  assert.equal(guide.tip(state(s, 'offer'))?.id, 'offer')
  guide.next(state(s, 'offer'))
  for (const step of ['offer', 'load', 'stay', 'send', 'next'] as Step[]) assert.equal(guide.tip(state(s, step)), null, 'the offer stays open until the player has answered')
  assert.ok(s.do('offer yes') || s.do('offer no'), s.note)
  const here = guide.tip(state(s, 'stay'))
  assert.ok(here)
  assert.equal(guide.tip(state(s, 'stay', 'food')), null, 'nothing is explained behind a room or a store')
  assert.equal(guide.tip(state(s, 'stay', null, '')), null, 'and nothing behind the improvements')
  assert.equal(guide.tip(state(s, 'stay')), here, 'afterwards it is still there')
})

test('a note about a question waits until that question is open, and leaves with it. Only the one about your people may open its question', () => {
  assert.deepEqual(LATER.filter((t) => t.leads).map((t) => t.id), ['stay'])
  const s = open(), guide = new Guide(true, { at: 99, seen: LATER.map((t) => t.id).filter((x) => !['stay', 'send'].includes(x)) })
  assert.ok(s.do('build 2,1 farm') && s.do('route left') && s.pack())
  while (!s.view.stop?.number) s.fly()
  while (s.view.stop!.send.hold) assert.ok(s.do('load food') || s.do('load materials'), 'a container for Earth can be filled here')
  if (s.view.stop!.offer?.asks) assert.ok(s.do('offer no') || s.do('offer yes'))
  let step: Step | null = 'load'
  const id = () => { const c = state(s, step), t = guide.tip(c); if (t) guide.show(t, c); return t?.id ?? null }, about = (x: Step) => LATER.filter((t) => t.step === x).map((t) => t.id)
  assert.equal(id(), 'stay', 'the first time you can leave people, the note leads there')
  guide.next(state(s, step))
  assert.ok(!about('send').includes(id()!), 'at the supplies nobody talks about containers')
  step = 'send'
  assert.equal(id(), 'send')
  step = 'load'
  assert.ok(!about('send').includes(id()!), 'who goes on without an answer to the note has seen it')
  step = 'send'
  assert.notEqual(id(), 'send')
})

test('who has done a thing already gets no note about it, also if the note stands there', () => {
  const s = open(), guide = new Guide(true), now = () => state(s, 'stay'), said: string[] = []
  assert.ok(s.do('build 2,1 farm') && s.do('route left') && s.pack())
  while (!s.view.stop?.number) s.fly()
  if (s.view.stop!.offer?.asks) assert.ok(s.do('offer no') || s.do('offer yes'))
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; guide.show(t, now()); if (t.id === 'stay') break; guide.next(now()) }
  assert.equal(guide.tip(now())?.id, 'stay', 'the note stands there')
  assert.ok(s.do('leave 2'), s.note)
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; said.push(t.id); guide.show(t, now()); guide.next(now()) }
  assert.ok(!said.includes('stay'), `after they have left people: ${said}`)
})

// ================================================================================================ on the page
test('every note points at something that is on the page, and does not cover the way on', async () => {
  const seen = new Map<string, number>()
  for (const { list } of heard()) for (const { t, v, commands } of list) {
    if (FIRST.includes(t) || (seen.get(t.id) ?? 0) >= 2) continue
    const where = `${t.id} on turn ${v.turn} of world ${v.seed}`
    const check = [v.turn, v.home.children, v.crews, v.stores.food, v.stores.energy, v.stores.materials, v.knowledge.have, v.colonies.length].join(' ') // what the page keeps, to see that the rules are still the same
    const p = await Page.open(new Map([['run', JSON.stringify({ run: { seed: v.seed, start: v.start, commands }, check, step: null, since: v.turn - 1, looked: [], said: [], guide: { at: 99, seen: LATER.map((x) => x.id).filter((x) => x !== t.id) } })]]))
    p.click('[data-go="resume"]')
    if (v.stop && t.step && !t.leads && !p.seen(`#console .sheet[data-of="${t.step}"]`).length) { assert.equal(note(p), null, `${where}: it waits`); p.click(`#step-${t.step}`) }
    assert.equal(note(p), t.id, where)
    assert.ok(p.seen('#spot').length, `${where}: a light lies on something`)
    if (t.open) for (const x of t.open) assert.ok(p.seen(x === 'map' ? '#chart' : `#${x}`).length, `${where}: ${x} is open`)
    if (v.stop && t.step) assert.ok(p.seen(`#console .sheet[data-of="${t.step}"]`).length, `${where}: its question is open`)
    p.click('#coach [data-go="tip"]')
    assert.equal(note(p), null, `${where}: one press, and it is gone`)
    assert.ok(p.buttons().some((b) => b.id === 'fly' || b.hasAttribute('data-do')), `${where}: the player can go on`)
    p.close()
    seen.set(t.id, (seen.get(t.id) ?? 0) + 1)
  }
  assert.deepEqual(LATER.map((t) => t.id).filter((x) => !seen.has(x)), [], 'notes that never came')
})

test('one click ends the guide for good, everything is on the page then, and the run goes on', async () => {
  const store = new Map<string, string>()
  let p = await Page.open(store)
  p.click('[data-start="guide"]')
  p.click('#coach [data-go="noguide"]')
  assert.equal(note(p), null)
  for (const q of ['#earth', '#goals', '#right', '#dial', '#tools', '#hexes .rim']) assert.ok(p.seen(q).length, `${q} is there`)
  p.press('5'); p.click('#console [data-do^="route"]'); p.click('#end')
  for (let i = 0; i < 6; i++) { assert.equal(note(p), null); p.click('#fly'); await p.wait(60_000) }
  const was = p.saved
  p.close()
  p = await Page.open(store)
  p.click('[data-go="resume"]')
  assert.deepEqual([p.saved.commands, note(p)], [was.commands, null], 'also after a break')
  p.close()
})

test('whoever comes back in the first stop goes on with the note where they were', async () => {
  const store = new Map<string, string>()
  let p = await Page.open(store)
  p.click('[data-start="guide"]')
  for (let i = 0; i < 3; i++) p.click('#coach [data-go="tip"]')
  p.click('#hexes [data-hex="2,1"]'); p.click('#console [data-do$=" farm"]')
  const was = note(p)
  assert.equal(was, 'world')
  p.close()
  p = await Page.open(store)
  p.click('[data-go="resume"]')
  assert.equal(note(p), was)
  p.close()
})

// ================================================================================================ help on the way
test('people are left behind only by a player who presses that button: the bright button alone leaves nobody', async () => {
  for (const seed of [4, 8]) {
    const p = await Page.open(new Map(), `?seed=${seed}&do=load food;route left`)
    for (let i = 0; i < 60 && !later({ saved: p.saved }).view.over; i++) {
      const pick = p.buttons().filter((b) => b.closest('#console') && /^(offer no|route left)$/.test(b.getAttribute('data-do') ?? ''))[0]
      if (/^(Answer|Pick)/.test(p.text('#says')) && pick) p.click(pick); else p.click('#fly')
      await p.wait(60_000)
    }
    const { commands } = p.saved
    assert.ok(commands.filter((c) => c === 'end').length > 20)
    assert.deepEqual(commands.filter((c) => /^(leave|home|ask|help|open|build)/.test(c)), [], 'it does nothing that the player has not chosen')
    p.close()
  }
})

test('pack for me: the ship takes all that fits, and lands without hunger, in every world and from every stop', () => {
  for (let seed = 1; seed <= 150; seed++) {
    let s = open(seed, STARTS[seed % 2])
    for (let stop = 0; stop < 2 && !s.view.over; stop++) {
      const hunger = s.view.log.filter((l) => l.hungry).length
      s = ready(s)
      if (s.view.stop!.loads && s.view.stored < s.view.capacity) {
        const was = s.saved.commands.length
        assert.ok(s.pack())
        if (seed < 30 && s.saved.commands.length > was) { const u = press(s); assert.ok(u.undo()); assert.equal(u.saved.commands.length, was, 'one Undo takes all of it back') }
      }
      const { low, stop: st, stored, capacity, land, short } = s.view
      assert.ok(st!.loads === 0 || stored === capacity, `seed ${seed}: it takes all that fits`)
      if (stop === 0 && s.view.ship !== 'full') for (const what of ['food', 'energy'] as const) assert.ok(low[what] >= 0, `seed ${seed}: ${-low[what]} ${what} missing before the landing`)
      const t = later(s)
      while (t.view.turn < land && !t.view.over) t.fly()
      if (short.food === null) assert.equal(t.view.log.filter((l) => l.hungry).length, hunger, `seed ${seed}, stop ${stop}: the page said that the food is enough`)
      s = new Session(t.saved)
    }
  }
})
