import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLAN, playRun } from '../play/player.ts'
import { containersOf, newRun } from '../src/rules/run.ts'
import { Guide, GUIDED } from '../src/screen/guide.ts'
import { openStep, stepsOf, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'

/** What the guide asks for in the first stop, and an action that does it. */
const DOES: Record<string, string[]> = {
  take: ['load food', 'load food'], bonus: ['focus build'], farm: ['build 2,1 farm'],
  rest: ['pack'], world: ['route right'], fly: ['fly'],
}

test('the guide leads through the first stop, one thing at a time, and then to the first landing', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true)
  let menu: string | null = null
  const now = () => ({ s, v: s.view, menu }), seen: string[] = []
  for (let i = 0; i < 40 && s.view.turn < 6; i++) {
    const tip = guide.tip(now())
    if (tip) seen.push(tip.id)
    if (!tip) { assert.ok(s.fly()); continue }
    assert.ok(tip.text(now()).length > 20 && !/undefined|NaN/.test(tip.text(now())), tip.id)
    if (tip.next) guide.next(now())
    else if (tip.id === 'plus') menu = '2,1'
    else for (const what of DOES[tip.id]) assert.ok(what === 'pack' ? s.pack() : what === 'fly' ? s.fly() : s.do(what), `${tip.id}: ${s.note?.text}`)
    if (tip.id === 'farm') menu = null
  }
  assert.deepEqual(seen.slice(0, 10), ['ship', 'food', 'take', 'bonus', 'plus', 'farm', 'rest', 'orders', 'world', 'fly'])
  assert.equal(new Set(seen).size, seen.length, 'no tip comes twice')
  assert.equal(s.view.stop?.number, 2)
  assert.ok(s.view.short.food === null || s.view.short.food > 6, 'whoever follows the guide lands with food')
})

test('no tip comes between an offer and its answer, or over an open page', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true)
  for (const what of ['load food', 'load food', 'focus build', 'build 2,1 farm']) s.do(what)
  s.pack(); s.do('route right')
  while (s.view.turn < 6) { s.fly(); while (guide.tip({ s, v: s.view, menu: null }) && s.view.turn < 6) guide.next({ s, v: s.view, menu: null }) }
  const now = (menu: string | null = null) => ({ s, v: s.view, menu })
  assert.equal(guide.tip(now())?.id, 'offer')
  guide.next(now())
  assert.equal(guide.tip(now()), null, 'the offer stays open until the player has answered')
  assert.ok(s.do('offer yes'))
  assert.equal(guide.tip(now('hold')), null, 'nothing is explained behind the storage page')
  assert.ok(guide.tip(now()), 'then the guide goes on')
})

test('the guide says at most three things on one turn, each of them once, and never what is over', () => {
  let most = 0
  for (const seed of [GUIDED, 1, 2, 3, 4, 5, 6, 7]) for (const offers of ['always', 'wise'] as const) {
    const { commands } = playRun(newRun(seed, 'first'), { ...PLAN, offers }), s = new Session({ seed, start: 'first' }), guide = new Guide(true), said = new Map<number, string[]>()
    for (const c of commands) {
      for (;;) {
        const now = { s, v: s.view, menu: null }, t = guide.tip(now)
        if (!t) break
        guide.show(t, s.view.turn)
        if (t.when) { assert.ok(t.when(now), `${t.id} on turn ${s.view.turn} of world ${seed}`); said.set(s.view.turn, [...(said.get(s.view.turn) ?? []), t.id]) }
        if (!t.next) break
        guide.next(now)
      }
      s.do(c)
    }
    const all = [...said.values()].flat()
    assert.equal(new Set(all).size, all.length, `world ${seed}: ${all}`)
    for (const [turn, list] of said) { assert.ok(list.length <= 3, `world ${seed}, turn ${turn}: ${list}`); most = Math.max(most, list.length) }
  }
  assert.equal(most, 3)
})

test('who has done a thing already gets no note about it, also if the note stands there', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(true), now = () => ({ s, v: s.view, menu: null }), said: string[] = []
  s.pack(); s.do('focus build'); s.do('build 2,1 farm'); s.do('route right')
  while (s.view.turn < 6) s.fly()
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; guide.show(t, s.view.turn); if (t.id === 'settle') break; guide.next(now()); if (t.id === 'offer') s.do('offer yes') }
  assert.equal(guide.tip(now())?.id, 'settle', 'the note stands there')
  assert.ok(s.do(`leave 3`), s.note?.text)
  for (let i = 0; i < 12; i++) { const t = guide.tip(now()); if (!t) break; said.push(t.id); guide.show(t, s.view.turn); guide.next(now()) }
  assert.ok(!said.includes('settle'), `after they have left people: ${said}`)
})

test('the worlds of the guide have an Ostara that can win, and a player who can win too', () => {
  const runs = [1, 2, 3].flatMap((build) => (['always', 'wise'] as const).map((offers) => playRun(newRun(GUIDED, 'first'), { ...PLAN, want: { colony: 1, build, grow: 1, heavy: 1 }, offers })))
  const mean = (who: 'you' | 'ostara') => runs.reduce((n, r) => n + containersOf(r, who), 0) / runs.length
  assert.ok(mean('ostara') >= 5, `Ostara wins ${mean('ostara')} containers`)
  assert.ok(mean('you') >= 5, `the player wins ${mean('you')}`)
})

test('people are left behind only by a player who opens that step', () => {
  const s = new Session({ seed: GUIDED, start: 'first' })
  s.pack(); s.do('focus build'); s.do('route right')
  while (s.view.turn < 6) s.fly()
  assert.ok(stepsOf(s).some((x) => x.id === 'settle' && !x.done))
  const opened: Step[] = []
  for (let id = openStep(s, null); id && !opened.includes(id); id = openStep(s, null, id)) opened.push(id)
  assert.ok(opened.includes('world') && !opened.includes('settle'), opened.join())
  assert.equal(openStep(s, 'settle'), 'settle')
})

test('who leaves the guide sees no tip again', () => {
  const s = new Session({ seed: GUIDED, start: 'first' }), guide = new Guide(false)
  assert.equal(guide.tip({ s, v: s.view, menu: null }), null)
})

test('pack for me: the ship lands without hunger, in every world', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = new Session({ seed, start: 'first' })
    assert.ok(s.pack())
    const { short, stop, stored, capacity } = s.view
    assert.ok(stop!.loads === 0 || stored === capacity)
    for (const what of ['food', 'energy'] as const) assert.ok(short[what] === null || short[what] > stop!.next!.turn, `seed ${seed}: ${what} ends on turn ${short[what]}, landing on ${stop!.next!.turn}`)
  }
})
