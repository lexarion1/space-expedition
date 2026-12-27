/** A new run after an old one: another need, another ship, other offers and other worlds. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstOffers, freshSeed, pastOf, type Past } from '../src/rules/fresh.ts'
import { act, newRun, replay, type Run } from '../src/rules/run.ts'
import { view } from '../src/rules/view.ts'
import { dice, makeSetup, type Offer, type Setup } from '../src/rules/world.ts'
import { NEED, shipLine } from '../src/text/words.ts'
import { play, range, STARTS } from './page.ts'

const both = <T>(a: readonly T[], b: readonly T[]) => a.filter((x) => b.includes(x)).length
/** Seeds as the page rolls them, but the same ones in every test. */
const rolls = (name: string) => { const d = dice(1, name); return () => 1 + Math.floor(d() * 999_999) }
const cards = (run: Run) => view(run).stop!.next!.flatMap((x) => x.offer ?? [])

test('the offers that a new run is chosen by are those on the cards of its second and its third world', () => {
  let third = 0
  for (const seed of range(1, 60)) for (const side of [0, 1] as const) {
    const run = newRun(seed, 'full'), [second, next] = firstOffers(run.setup, side), fly = () => { const { stop } = run; do { Object.assign(run.stores, { food: 60, energy: 60 }); act(run, 'end') } while (run.stop === stop) }
    act(run, `route ${side ? 'right' : 'left'}`)
    fly()
    assert.deepEqual(cards(run), second, `world ${seed}, side ${side}`)
    act(run, 'route left')
    fly()
    if (run.offer) act(run, 'offer no')
    if (next.length === 2) { third++; assert.deepEqual(cards(run), next, `world ${seed}, side ${side}`) }
  }
  assert.ok(third > 80, `${third}`)
})

test('what you still know of a run: the offers and the suns where you were, and every world whose name you have read', () => {
  for (const start of STARTS) for (const seed of range(1, 14)) {
    const run = newRun(seed, start), offers = new Set<Offer>(), worlds = new Set<string>(), suns = new Set<string>()
    for (const c of play(seed, start)) {
      const { stop, sun } = view(run)
      if (stop?.offer) offers.add(stop.offer.what)
      if (stop?.number) suns.add(sun!)
      for (const x of stop?.next ?? []) worlds.add(x.name)
      const p = pastOf(run)
      assert.deepEqual([new Set(p.offers), new Set(p.suns), new Set(p.worlds)], [offers, suns, worlds], `world ${seed}, turn ${run.turn}`)
      act(run, c)
    }
  }
})

test('a new run has neither the need nor the ship of the last one, hardly any of its offers, and fewer of its worlds than any other', () => {
  const roll = rolls('new runs'), count = (s: Setup, p: Past) => { const all = [firstOffers(s, 0), firstOffers(s, 1)]; return { second: all.reduce((n, [a]) => n + both(a, p.offers), 0), third: all.reduce((n, [, b]) => n + both(b, p.offers), 0), worlds: both(s.systems.flat().flatMap((x) => x.worlds.map((w) => w.name)), p.worlds) } }
  const is = { second: 0, third: 0, worlds: 0, before: 0 }, any = { second: 0, third: 0, worlds: 0 }, seeds = new Set<number>()
  const times: number[] = []
  let past: Past[] = []
  for (const _ of range(0, 59)) {
    const now = performance.now(), seed = freshSeed(past, roll), s = makeSetup(seed, 'full')
    times.push(performance.now() - now)
    seeds.add(seed)
    assert.ok(s.need !== 'food' || s.ship !== 'known', 'the need and the ship of a first campaign never come together again')
    if (past[0]) {
      assert.ok(s.need !== past[0].need && s.ship !== past[0].ship, `${past[0].need} ${past[0].ship}, and then ${s.need} ${s.ship}`)
      const a = count(s, past[0]), b = count(makeSetup(roll(), 'full'), past[0])
      for (const x of ['second', 'third', 'worlds'] as const) { is[x] += a[x]; any[x] += b[x] }
      if (past[1]) is.before += Number(s.need === past[1].need && s.ship === past[1].ship)
    }
    past = [pastOf(replay(seed, 'full', play(seed, 'full'))), ...past].slice(0, 2)
  }
  assert.equal(seeds.size, 60)
  assert.ok(is.second < 4 && any.second > 60, `on the cards of the second world ${is.second} offers come again, and ${any.second} with any seed`)
  assert.ok(is.third < any.third / 2 && is.worlds < any.worlds * 0.7 && is.before < 3, JSON.stringify({ is, any }))
  const usual = times.sort((a, b) => a - b)[30]
  assert.ok(usual < 100, `nobody waits for it: ${usual.toFixed(0)} ms`)
})

test('if nothing is remembered, a new run is still not the one of a first campaign', () => {
  const roll = rolls('nothing')
  for (let i = 0; i < 40; i++) { const s = makeSetup(freshSeed([], roll), 'full'); assert.ok(s.need !== 'food' && s.ship !== 'known', `${s.need} ${s.ship}`) }
})

test('the first line of a new run says what is new: another ship, or the usual one and what Earth needs this time', () => {
  for (const seed of range(1, 60)) {
    const v = view(newRun(seed, 'full')), line = shipLine(v)
    if (v.ship === 'known') assert.equal(line, v.need === 'food' ? 'Your ship this time is the usual one.' : `Your ship is the usual one, but this time ${NEED[v.need].name}.`)
    else assert.ok(line.startsWith('Your ship this time is a ') && line.length > 40, line)
  }
  assert.equal(shipLine(view(newRun(1, 'first'))), '')
})
