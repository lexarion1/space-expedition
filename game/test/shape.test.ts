/** The shape of the ship and how it moves: what hull.ts draws, tested without a screen. */
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { N } from '../src/rules/numbers.ts'
import type { View } from '../src/rules/view.ts'
import { LEVELS, ROOMS, type RoomArt } from '../src/screen/art.ts'
import { hexes } from '../src/screen/panels.ts'
import { misfits } from '../src/screen/pen.ts'
import { Session } from '../src/screen/session.ts'
import { HALL } from '../src/screen/shaders.ts'
import { breath, DIRS, fitInto, glint, inside, keyOf, lively, midX, midY, outside, reach, uncover, wave, type Glide, type Hex } from '../src/screen/shape.ts'
import { at, later, place, press, range, states, STARTS } from './page.ts'

const runs = () => STARTS.flatMap((start) => [...states(range(3, 8), start, 6)].map((s) => ({ s, v: s.view, rim: s.rim() })))

test('no + lies on an engine or on the bridge, but the place can still be used', () => {
  let seen = 0
  for (const start of STARTS) for (const s of states(range(3, 6), start, 8)) {
    const { held } = outside(s.view), html = hexes(s, place, null, null)
    if (!html.includes('class="hex rim')) continue
    const signs = [...html.matchAll(/class="hex rim ([^"]*)" data-hex="([^"]*)"/g)]
    for (const [, kind, key] of signs) { assert.equal(kind.split(' ').includes('held'), held.has(key), at(s, key)); seen += +held.has(key) }
    for (const key of held) if (s.rim().some((p) => keyOf(p) === key)) assert.ok(signs.some(([, , k]) => k === key), at(s, `${key} is no button any more`))
  }
  assert.ok(seen > 20)
})

test('every engine that the rules count is on the ship as long as it has rows for them, and none of them stands in a room or in a building site', () => {
  for (const { s, v } of runs()) {
    const out = outside(v), all = [...v.hexes, ...(v.extra ? [v.extra] : [])], taken = new Set(all.map(keyOf)), rows = new Set(all.map((h) => h.r)).size
    assert.equal(out.engines.length, Math.min(rows, Math.ceil(v.hexes.length / N.perEngine)), at(s, 'engines'))
    for (const key of out.held) assert.ok(!taken.has(key), at(s, `something stands in ${key}`))
    for (const [list, sides] of [[out.masts, [4, 5]], [out.tanks, [1, 2]]] as const) {
      assert.ok(list.length > 0, at(s, 'masts and tanks'))
      for (const h of list) for (const i of sides) { const key = keyOf({ q: h.q + DIRS[i][0], r: h.r + DIRS[i][1] }); assert.ok(!taken.has(key) && !out.held.has(key), at(s, `a mast or a tank in ${key}`)) }
    }
  }
})

test('a room built in the place of an engine moves this engine, and takes none away', () => {
  const s = new Session({ seed: 8741062, start: 'first', commands: ['load materials', 'load materials', 'load materials'] }), before = outside(s.view), t = press(s, 'build -1,0 farm'), after = outside(t.view)
  assert.ok(before.held.has('-1,0'))
  assert.equal(after.engines.length, before.engines.length)
  assert.deepEqual(after.engines.find((h) => h.r === 0), { ...t.view.extra })
  assert.ok(after.held.has('-2,0') && !after.held.has('-1,0'))
})

test('the engine that was found hangs under the ship as soon as it is built in', () => {
  let seen = 0
  for (const seed of range(1, 60)) for (const s of states([seed], 'full', 1)) {
    if (s.view.stop?.offer?.what !== 'engine' || s.view.stop.offer.answer || s.view.stop.offer.yes) continue
    assert.equal(outside(s.view).found, null)
    const v = later(s, 'offer yes').view
    assert.ok(v.engines.found && outside(v).found, at(s, 'the found engine'))
    assert.equal(outside(v).engines.length, outside(s.view).engines.length)
    assert.deepEqual(outside(v).tanks, outside(s.view).tanks, at(s, 'the storage pods do not move for it'))
    if (++seen > 2) return
  }
  assert.fail('nobody has found an engine')
})

test('the engine that was found takes nobody\'s place, however the ship has grown', () => {
  const s = new Session({ seed: 5, start: 'full', commands: [] }), next = (h: Hex, i: number) => ({ q: h.q + DIRS[i][0], r: h.r + DIRS[i][1] })
  let n = 5, aside = 0
  const dice = (sides: number) => { n = (n * 16807) % 2147483647; return n % sides }
  for (const run of range(1, 400)) {
    const rooms: Hex[] = s.view.hexes.map(({ q, r }) => ({ q, r })), taken = new Set(rooms.map(keyOf))
    for (let i = dice(9); i >= 0; ) { const h = next(rooms[dice(rooms.length)], run % 3 ? dice(6) : 1 + dice(2)); if (!taken.has(keyOf(h))) { rooms.push(h); taken.add(keyOf(h)); i-- } }
    const v = { hexes: rooms as unknown as View['hexes'], extra: null }, out = outside({ ...v, engines: { ...s.view.engines, found: true } }), before = outside({ ...v, engines: { ...s.view.engines, found: false } }), what = `ship ${run}: ${rooms.map(keyOf).join(' ')}`
    assert.ok(out.found, what)
    assert.deepEqual({ ...out, found: null, crossed: null }, { ...before, crossed: null }, `${what}: something else moved`)
    assert.ok(!out.tanks.some((h) => keyOf(h) === keyOf(out.found!)), `${what}: a tank hangs there`)
    for (const [side, i] of [[1, 1], [-1, 2]]) if (out.found.side !== -side) { const key = keyOf(next(out.found, i)); assert.ok(!taken.has(key) && !out.held.has(key), `${what}: ${key} is not free`) }
    if (out.found.side) aside++
  }
  assert.ok(aside > 0 && aside < 200, `${aside} times under one side of a room`)
})

test('the bridge is the tip of the ship, however it has grown: no row reaches further, no room lies under it, and it changes its row only when another one is the tip', () => {
  const s = new Session({ seed: 5, start: 'full', commands: [] }), first: Hex[] = s.view.hexes.map(({ q, r }) => ({ q, r })), end = (list: Hex[], r: number) => Math.max(...list.filter((h) => h.r === r).map(midX))
  let n = 5, moved = 0, even = 0
  const dice = (sides: number) => { n = (n * 16807) % 2147483647; return n % sides }
  for (const run of range(1, 400)) {
    const rooms = [...first], taken = new Set(rooms.map(keyOf))
    let was: Hex | null = null
    for (let i = 0; i < 9; ) {
      const h = rooms[dice(rooms.length)], [q, r] = DIRS[dice(6)], x = { q: h.q + q, r: h.r + r }
      if (i && taken.has(keyOf(x))) continue
      if (i) { rooms.push(x); taken.add(keyOf(x)) }
      i++
      const { bridge } = outside({ hexes: rooms as unknown as View['hexes'], extra: null, engines: { ...s.view.engines, found: false } }), rows = [...new Set(rooms.map((h) => h.r))], mid = rows.reduce((a, b) => a + b, 0) / rows.length, what = `ship ${run}: ${rooms.map(keyOf).join(' ')}, the bridge at ${keyOf(bridge)}`
      const tip = Math.max(...rooms.map(midX)), tips = rows.filter((r) => end(rooms, r) > tip - 0.01)
      assert.ok(midX(bridge) > tip - 0.01 && midX(bridge) === end(rooms, bridge.r), `${what}: another row reaches further`)
      assert.equal(Math.abs(bridge.r - mid), Math.min(...tips.map((r) => Math.abs(r - mid))), `${what}: another row is nearer to the middle`)
      const box = { x: midX(bridge) + 0.87, y: midY(bridge) + 0.2 - 0.86, w: 1.66, h: 1.72 } // where hull.ts draws it, from the wall on
      for (const h of rooms) assert.ok(midX(h) + 0.866 <= box.x + 0.01 || midY(h) + 0.6 < box.y || midY(h) - 0.6 > box.y + box.h, `${what}: it stands in ${keyOf(h)}`)
      if (tips.length > 1) even++
      if (was && was.r !== bridge.r) { moved++; assert.ok(end(rooms, was.r) < tip - 0.01 || Math.abs(was.r - mid) >= Math.abs(bridge.r - mid), `${what}: it left ${was.r} for nothing`) }
      was = bridge
    }
  }
  assert.ok(moved > 100 && moved < 400 && even > 100, `${moved} times it moved, ${even} times two rows were the tip`)
})

test('the frame of a free place runs over no mast, no tank and no engine, unless somebody asks for it', () => {
  for (const { s, v, rim } of runs()) {
    const { crossed, held, masts, tanks, found } = outside(v), quiet = rim.map(keyOf).filter((k) => !crossed.has(k) && !held.has(k))
    for (const [list, sides] of [[masts, [4, 5]], [tanks, [1, 2]], [found && !found.side ? [found] : [], [1, 2]]] as const) for (const h of list) for (const i of sides) assert.ok(!quiet.includes(keyOf({ q: h.q + DIRS[i][0], r: h.r + DIRS[i][1] })), at(s, `the frame below or above ${keyOf(h)}`))
    assert.ok(quiet.length > 0, at(s, 'no frame is left'))
  }
})

test('the ship keeps its place when a panel opens, and moves only for a room that would be covered', () => {
  const rest = { x: 290, y: 110, w: 870, h: 420 }, still: Glide = { k: 1, x: 0, y: 0 }
  for (const { s, v, rim } of runs()) {
    const body = [...v.hexes, ...(v.extra ? [v.extra] : [])], all = reach(body, rim), g = fitInto(all, rest, 138)
    assert.ok(inside(all, g, rest), at(s, 'the ship is bigger than its part of the window'))
    for (const h of [...body, ...rim]) assert.deepEqual(uncover(h, g, still, rest), still, at(s, `${keyOf(h)} moves the ship`))
    const near = { k: 2.5, x: -900, y: -300 }, h = body.at(-1)!, low = { ...rest, h: 300 }, t = uncover(h, g, near, low), y = (g.y + g.size * midY(h)) * t.k + t.y, x = (g.x + g.size * midX(h)) * t.k + t.x
    assert.equal(t.k, near.k)
    assert.ok(x > low.x && x < low.x + low.w && y > low.y && y < low.y + low.h, at(s, `${keyOf(h)} is still covered`))
  }
})

test('the ship breathes: slowly, by a few pixels, and never the same after six seconds', () => {
  const all = range(0, 600).map((i) => breath(i / 5)), ys = all.map((b) => b.y * 16)
  assert.ok(Math.max(...ys) - Math.min(...ys) > 4 && Math.max(...ys) <= 4 && Math.min(...ys) >= -4)
  assert.ok(Math.max(...all.map((b) => Math.abs(b.roll))) * 450 < 2, 'its ends roll by less than two pixels')
  for (let i = 1; i < all.length; i++) assert.ok(Math.abs(ys[i] - ys[i - 1]) < 0.5, 'it never jumps')
  for (const t of range(0, 60)) { assert.ok(Math.abs(wave(t, 0, 0) - wave(t, 5, 0)) < 2.01); assert.ok(Math.abs(glint(t, -4, 4, 1)) < 8) }
})

test('the shader knows every room, its level, and what turns in it', () => {
  const kinds = new Set<number>()
  for (const art of ROOMS.filter((a) => !a.startsWith('engines')) as RoomArt[]) for (const flip of [0, 1]) {
    const x = lively(art, 12.3, 4, flip), level = LEVELS.findIndex((l) => art.endsWith(`_${l}`))
    kinds.add(x.uKind)
    assert.equal(x.uBetter, Math.min(2, Math.max(0, level)), art)
    assert.equal(x.uMove[2] > 0, /^(antenna|telescope)/.test(art), art)
    assert.ok(x.uLine[0] > 240 && x.uLine[0] < 340 && x.uLine[1] > 700 && x.uLine[1] < 760 && x.uLine[2] > 220 && x.uLine[2] < 280, `${art}: where the line in its floor lies`)
    assert.ok(x.uTurn[3] > 0.7 && x.uTurn[3] <= 1 && Math.abs(x.uTurn[2]) < 0.2, art)
  }
  assert.equal(kinds.size, 9)
})

test('a shader that does not get what it asks for says so: a missing number, or one in place of a pair, draws a black picture', () => {
  const says = misfits(HALL, { ...lively('homes_1', 1, 1, 0), uHot: 0 })
  assert.ok(says.includes('uHot needs 2, not 1') && says.includes('uCell needs 2, not 0'), says.join())
  assert.ok(!says.some((x) => /^(uKind|uBetter|uMove|uTurn|uLine|uLean|uPink) /.test(x)), `what lively() gives has the right size: ${says}`)
})

test('a fault in one step of the drawing is told once, and the next frame is drawn all the same', async () => {
  const world = globalThis as unknown as { innerWidth: number; innerHeight: number; game: { step(time: number, ms: number): void; drawn: number } }, said: unknown[] = [], error = console.error
  registerHooks({ resolve: (what, from, next) => (what === 'phaser' ? { url: `data:text/javascript,${encodeURIComponent('export default { Scene: class {}, Scale: {}, Game: class { drawn = 0; constructor() { globalThis.game = this } step(time) { if (time < 3) throw this.fault ??= Error("on purpose"); this.drawn++ } } }')}`, shortCircuit: true } : next(what, from)) }) // Phaser needs a real browser. This one fails in its first frames
  Object.assign(world, { innerWidth: 1440, innerHeight: 810 })
  ;(await import('../src/screen/stage.ts')).startStage(null as unknown as HTMLElement)
  console.error = (e) => { said.push(e) }
  try { for (let i = 0; i < 6; i++) world.game.step(i, 16) } finally { console.error = error }
  assert.equal(world.game.drawn, 3)
  assert.equal(said.length, 1, 'the console says the same thing again and again')
})
