/** Space: every sun and world has its place, every name can be read, the camera stands still during a flight, and nothing tells more than the player may know. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { N } from '../src/rules/numbers.ts'
import { act, newRun, type Start } from '../src/rules/run.ts'
import { view, type View } from '../src/rules/view.ts'
import { dice } from '../src/rules/world.ts'
import { DARK, landOf, lookOf } from '../src/screen/looks.ts'
import { along, chart, gone, high, mini, overlap, pass, pose, SHOTS, shipAt, shipSpot, stand, system, type Box, type Chart, type Passed, type Plates, type System } from '../src/screen/system.ts'

const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
/** The free part of the window in many shapes: next to panels, low and wide, and the whole of it. */
const BOXES: { name: string; area: Box; rem: number }[] = [
  ['860 × 330', 290, 240, 860, 330, 14.5], ['760 × 640', 330, 90, 760, 640, 16.4], ['a whole 1440 × 810', 0, 60, 1440, 690, 14.5], ['640 × 480', 300, 80, 640, 480, 14.5], ['1100 × 420', 300, 80, 1100, 420, 19.2],
  ['a whole 1920 × 1080', 0, 80, 1920, 920, 19.2], ['1240 × 760', 340, 90, 1240, 760, 19.2], ['1700 × 1150', 440, 120, 1700, 1150, 25.6], ['700 × 420', 280, 70, 700, 420, 14.5],
].map(([name, x, y, w, h, rem]) => ({ name: name as string, area: { x: x as number, y: y as number, w: w as number, h: h as number }, rem: rem as number }))
/** Plates as big as the page may need them. */
const PLATES: Plates = {
  world: (w, shot) => (w.role === 'dark' ? null : w.role === 'next' ? (shot === 'suns' ? { w: 12.5, h: 6.4 } : { w: 11.5, h: 5.1 }) : { w: w.name.length * 0.57 + 2.9, h: 1.75 }),
  sun: (s, shot) => (shot === 'ship' || s.role === 'dark' ? null : s.role === 'here' && shot === 'sun' ? { w: 14, h: 5.1 } : s.role === 'ours' ? { w: 5, h: 1.6 } : null), hole: { w: 15.4, h: 3.3 },
}

interface Moment { v: View; s: System; at: string; seed: number }
/** Every turn of a run that goes all the way, and every moment when a world is chosen. Nobody on this ship is ever hungry, so it always comes to the edge. */
function* moments(seed: number, start: Start = seed % 2 ? 'full' : 'first'): Generator<Moment> {
  const run = newRun(seed, start), passed: (Passed | undefined)[] = [], d = dice(seed, 'test'), now = (what: string): Moment => { const v = view(run); return { v, s: system(v, passed), at: `seed ${seed} ${start}, turn ${v.turn}, ${what}`, seed } }
  yield now('the start')
  for (let i = 0; i < 90 && !run.over; i++) {
    const v = view(run)
    if (v.stop?.offer) act(run, 'offer no')
    if (v.stop?.next) {
      const side = d() < 0.5 ? 0 : 1
      act(run, `route ${side ? 'right' : 'left'}`)
      yield now(`${side ? 'right' : 'left'} is chosen`)
      passed[v.stop.number + 1] = { ...v.stop.next[1 - side], side: (1 - side) as 0 | 1 }
    }
    run.stores.food = run.stores.energy = 60
    act(run, 'end')
    yield now('after the end of a turn')
  }
  assert.equal(run.over, 'time', `seed ${seed}: it never came to the edge`)
}
const RUNS = Array.from({ length: 24 }, (_, i) => 100 + i * 7)
const boxes = (c: Chart) => [...c.worlds.map((w) => ({ what: w.world.name, box: w.tag })), ...c.suns.map((x) => ({ what: x.sun.id, box: x.tag })), { what: 'the black hole', box: c.hole?.tag ?? null }, { what: 'the edge', box: c.edge?.tag ?? null }].filter((x): x is { what: string; box: Box } => !!x.box)
const square = (p: { x: number; y: number; r: number }): Box => ({ x: p.x - p.r * 0.8, y: p.y - p.r * 0.8, w: 1.6 * p.r, h: 1.6 * p.r })

test('no name plate covers another one, a sun or a world of the choice, or leaves its place, in every shape of the window', () => {
  let looked = 0
  RUNS.forEach((seed, i) => { let n = i; for (const { v, s, at } of moments(seed)) for (const shot of SHOTS) {
    const p = BOXES[n++ % BOXES.length], c = chart(s, shot, p.area, p.rem, PLATES), all = boxes(c), name = `${at}, ${shot}, ${p.name}`
    looked++
    all.forEach((a, k) => {
      assert.ok(a.box.x >= p.area.x && a.box.x + a.box.w <= p.area.x + p.area.w && a.box.y >= p.area.y && a.box.y + a.box.h <= p.area.y + p.area.h, `${name}: "${a.what}" leaves the map`)
      for (const b of all.slice(k + 1)) assert.ok(overlap(a.box, b.box) < 1, `${name}: "${a.what}" covers "${b.what}"`)
      for (const x of c.suns) if (x.sun.sun || x.sun.role === 'ours') assert.ok(overlap(a.box, square(x)) < 1, `${name}: "${a.what}" covers the sun ${x.sun.id}`)
      for (const w of c.worlds) if (w.world.role === 'next' || w.world.role === 'here') assert.ok(overlap(a.box, square(w)) < 1, `${name}: "${a.what}" covers ${w.world.name}`)
    })
    if (v.stop?.next && shot !== 'ship') assert.equal(c.worlds.filter((w) => w.world.role === 'next' && w.tag).length, 2, `${name}: a world of the choice has no name`)
  } })
  assert.ok(looked > 2000, `${looked} maps`)
})

test('while you choose, everything that counts is in one picture: this sun, both ways, both worlds and their suns, the black hole', () => {
  let choices = 0
  for (const seed of RUNS) for (const { v, s, at } of moments(seed)) if (v.stop?.next) for (const p of [BOXES[choices++ % BOXES.length], BOXES[0]]) {
    const c = chart(s, 'sun', p.area, p.rem, PLATES), two = c.worlds.filter((w) => w.world.role === 'next'), name = `${at}, ${p.name}`, inside = (q: { x: number; y: number }, r = 0) => q.x - r >= p.area.x && q.x + r <= p.area.x + p.area.w && q.y - r >= p.area.y && q.y + r <= p.area.y + p.area.h
    assert.deepEqual(two.map((w) => w.world.name), v.stop.next.map((w) => w.name), name)
    assert.ok(two[0].x < two[1].x, `${name}: the left card is not the world on the left`)
    assert.ok(far(two[0], two[1]) > two[0].r + two[1].r, `${name}: they lie on top of each other`)
    for (const w of two) {
      assert.ok(inside(w, w.r), `${name}: ${w.world.name} is not whole`)
      assert.ok(2 * w.r >= 1.5 * p.rem, `${name}: ${w.world.name} is too small to see: ${w.r}`)
      const sun = c.suns.find((x) => x.sun.id === w.world.star)!
      assert.ok(inside(sun), `${name}: you do not see the sun of ${w.world.name}`)
      assert.ok(far(sun, w) > w.r, `${name}: ${w.world.name} hides its sun`)
      assert.equal(sun.sun.sun, w.world.sun)
    }
    if (v.stop.next[0].newSun) assert.notEqual(two[0].world.star, two[1].world.star, `${name}: two ways out, two suns`)
    if (v.stop.next.some((w) => w.hole)) assert.ok(c.hole && inside(c.hole), `${name}: you do not see the black hole`)
    assert.ok(c.ship && inside({ x: c.ship.x + c.ship.w / 2, y: c.ship.y + c.ship.h / 2 }), `${name}: you do not see your ship`)
  }
  assert.ok(choices > 200, `${choices} choices`)
})

test('the map stands still from the choice until you land, and on every turn the ship is on its way, and nearer', () => {
  let flights = 0
  RUNS.forEach((seed, i) => {
    const p = BOXES[i % BOXES.length]
    let was: { pose: string; left: number } | null = null
    for (const { v, s, at } of moments(seed)) {
      if (s.over) break
      const way = s.ways.find((w) => w.on), here = shipAt(s, v.turn), c = pose(s, 'sun', p.area, p.rem, PLATES), now = JSON.stringify(Object.values(c).map((x) => Math.round(x * 1e6)))
      if (!way) { was = null; assert.ok(s.worlds.some((w) => w.role === 'here' && far(w, here) < 1e-9), `${at}: the ship is not at its world`); continue }
      const left = far(here, way.path.at(-1)!), length = way.path.slice(1).reduce((sum, q, k) => sum + far(q, way.path[k]), 0)
      assert.ok(Math.min(...way.path.map((q) => far(q, here))) < length / 48 + 1e-9, `${at}: the ship has left its way`)
      const spot = shipSpot(s, c, 'sun', p.area, p.rem, v.turn)
      assert.ok(spot.x > p.area.x && spot.x < p.area.x + p.area.w && spot.y > p.area.y - spot.w * 0.3 && spot.y < p.area.y + p.area.h, `${at}, ${p.name}: the ship is not on the map: ${JSON.stringify([spot.x, spot.y, spot.w, p.area])}`)
      if (was && v.flight) {
        flights++
        assert.equal(now, was.pose, `${at}: the camera has moved`)
        assert.ok(left < was.left, `${at}: the ship is not nearer: ${was.left} and then ${left}`)
        assert.ok(gone(s) > 0 && gone(s) < 1, at)
      }
      was = { pose: now, left }
    }
  })
  assert.ok(flights > 150, `${flights} turns in flight`)
})

test('all suns and worlds have their place from the first turn. Nothing moves, and no way leads through a sun', () => {
  for (const seed of RUNS) {
    const where = new Map<string, string>()
    for (const { s, at } of moments(seed)) {
      assert.equal(s.suns.length, 7, `${at}: our sun and three pairs`)
      for (const list of [s.suns, s.worlds]) assert.equal(new Set(list.map((x) => x.id)).size, list.length, at)
      for (const x of [...s.suns, ...s.worlds]) {
        const now = `${x.x.toFixed(9)} ${x.y.toFixed(9)}`
        assert.equal(where.get(x.id) ?? now, now, `${at}: ${x.id} has moved`)
        where.set(x.id, now)
      }
      for (const x of s.suns) if (x.sun) assert.equal(s.worlds.filter((w) => w.star === x.id).length, 3, `${at}: ${x.id} has three places for worlds`)
      for (const w of [...s.ways, ...s.trail]) {
        for (const x of s.suns) assert.ok(Math.min(...w.path.map((p) => far(p, x))) > 0.7, `${at}: the way to ${w.to?.name ?? 'the edge'} (${w.to?.id}, ${w.star}, ${w.hole}) goes through ${x.id}: ${Math.min(...w.path.map((p) => far(p, x)))}`)
        if (w.hole) { const near = Math.min(...w.path.map((p) => far(p, s.hole!))); assert.ok(near > 0.5 && near < 1.8, `${at}: it does not fly past the black hole: ${near}`) }
      }
      for (const x of s.suns) if (s.hole) assert.ok(far(x, s.hole) > 1.2, `${at}: the black hole lies in ${x.id}`)
    }
  }
})

test('the line behind the ship goes through every world where you landed', () => {
  for (const seed of RUNS) for (const { v, s, at } of moments(seed)) {
    assert.equal(s.trail.length, v.visited.length - 1, at)
    s.trail.forEach((w, i) => [[i, w.from], [i + 1, w.end]].forEach(([stop, turn]) => {
      const world = s.worlds.find((x) => x.stop === stop && (x.role === 'here' || x.role === 'been'))!
      assert.equal(world.name, v.visited[stop].name, at)
      assert.ok(far(along(w, turn), world) < 1e-9, `${at}: it misses ${world.name}`)
    }))
  }
})

test('space shows only what the player has been told', () => {
  for (const seed of RUNS) {
    const known = new Set<string>(), kinds = new Set<string>()
    let dark = Infinity, hole = false
    for (const { v, s, at } of moments(seed)) {
      for (const w of [...v.visited, ...(v.stop?.next ?? [])]) known.add(w.name)
      for (const x of v.suns) for (const k of x.pair ?? []) kinds.add(k)
      if (v.stop?.next?.some((w) => w.hole)) hole = true
      for (const w of s.worlds) if (w.role === 'dark') { assert.deepEqual([w.name, w.look, w.offer, w.mark, w.rock], ['', DARK, null, null, false], at); assert.ok(w.stop >= v.visited.length || s.suns.find((x) => x.id === w.star)!.role === 'passed', `${at}: ${w.id} is still dark`) } else assert.ok(known.has(w.name), `${at}: nobody has told the player about ${w.name}`)
      for (const x of s.suns) if (x.role === 'dark') assert.equal(x.sun, null, at); else if (x.role !== 'ours') assert.ok(kinds.has(x.sun!), `${at}: nobody has told the player about ${x.sun}`)
      assert.equal(!!s.hole, hole, `${at}: the black hole is on the map ${hole ? 'too late' : 'too early'}`)
      const now = s.suns.filter((x) => x.role === 'dark').length
      assert.ok(now <= dark, `${at}: a sun is dark again`)
      dark = now
    }
    assert.equal(dark, 0, `seed ${seed}: at the end every sun has been near`)
  }
})

const TRAITS = Array.from({ length: 243 }, (_, i) => Array.from({ length: 5 }, (_, k) => [null, true, false][Math.floor(i / 3 ** k) % 3])) // everything that somebody may know about a world
test('the ground of a world is the true one or it is hidden, and nobody can read an unknown trait from the picture', () => {
  for (let seed = 1; seed <= 24; seed++) for (const two of newRun(seed, 'full').setup.systems) for (const x of two) for (const w of x.worlds) {
    const looks = new Map(TRAITS.map((t) => [String(t), lookOf(seed, w.name, t)])), whole = TRAITS.filter((t) => !t.includes(null))
    for (const t of TRAITS) {
      const look = looks.get(String(t))!, could = new Set(whole.filter((all) => t.every((k, i) => k === null || k === all[i])).map((all) => looks.get(String(all))!.ground)), name = `seed ${seed}, ${w.name} with ${t}`
      if (look.hidden) assert.ok(could.size > 1 && look.clouds === 1, `${name}: it hides what everybody knows`)
      else assert.deepEqual([...could], [look.ground], `${name}: it shows a ground that may be wrong`)
      const { ground, hidden, clouds, haze, fog, ...rest } = look, { ground: _g, hidden: _h, clouds: _c, haze: _z, fog: _f, ...same } = looks.get('false,false,false,false,false')!
      assert.deepEqual(rest, same, `${name}: ring, size or tilt tell something`)
      assert.equal(haze > 0, t[0] === true && !w.rock, `${name}: the haze`)
      if (t.includes(null) && !hidden) assert.equal(clouds, looks.get(String(t.map((k) => k ?? false)))!.clouds, `${name}: the clouds tell something`)
    }
    if (w.rock) for (const look of looks.values()) assert.deepEqual([look.ground, look.hidden, landOf(look)], ['stone', false, 'rock'])
    else if (N.suns[x.sun].cold) for (const look of looks.values()) assert.ok(['ice', 'taiga'].includes(look.ground), `seed ${seed}: ${w.name} is warm at a red sun`)
  }
})

test('the two worlds of a choice never look the same, whatever anybody knows about them', () => {
  for (let seed = 1; seed <= 300; seed++) for (const [a, b] of newRun(seed, seed % 2 ? 'full' : 'first').setup.systems.flatMap((two) => [[two[0].worlds[0], two[1].worlds[0]], ...two.map((x) => [x.worlds[1], x.worlds[2]])])) {
    const d = dice(seed, a.name), some = () => Array.from({ length: 5 }, () => [null, true, false][Math.floor(d() * 3)])
    for (const [s, t] of [[a.flaws, b.flaws], [some(), some()], [[null, null, null, null, null], [null, null, null, null, null]]]) {
      const [p, q] = [lookOf(seed, a.name, s), lookOf(seed, b.name, t)], name = `seed ${seed}: ${a.name} and ${b.name}`
      if (a.rock && b.rock) { assert.notEqual(p.spin, q.spin); continue }
      if (!p.hidden && !q.hidden) assert.notEqual(p.ground, q.ground, `${name} have the same ground`)
      assert.ok(Math.max(...p.tone.map((x, i) => Math.abs(x - q.tone[i]))) > 0.12, `${name} have the same clouds`)
    }
  }
})

test('from your ship you see the sun of this place in the free part of the window, and never behind the middle of the ship', () => {
  for (const seed of RUNS.slice(0, 8)) for (const { v, s, at } of moments(seed)) for (const { area, rem, name } of BOXES) {
    const sun = stand(s, s.star, area, rem, gone(s))!, h = high(area), inside = (p: { x: number; y: number }) => p.x > area.x && p.x < area.x + area.w && p.y > area.y && p.y < area.y + area.h
    assert.ok(inside(sun), `${at}, ${name}`)
    if (v.stop) assert.deepEqual([sun.x, sun.y], [h.x, h.y], at)
    if (v.stop) assert.ok(h.x - sun.size > area.x + area.w * 0.6 && h.y < area.y + area.h * 0.3, `${at}, ${name}`)
    if (v.flight?.hole) { const q = pass(area, gone(s)); assert.ok(q.size > area.h * 0.1 && inside(q), `${at}, ${name}: the black hole is not there`) }
  }
})

test('the small map holds everything, lying and standing, and a run looks the same each time', () => {
  for (const seed of RUNS.slice(0, 8)) {
    const again = moments(seed)
    for (const { s, at } of moments(seed)) {
      assert.deepEqual(again.next().value.s, s, at)
      for (const [w, h] of [[230, 130], [120, 260]]) {
        const m = mini(s, w, h)
        for (const p of [...m.suns, ...m.flown, ...m.edge, m.ship, ...m.ways.flatMap((x) => [x.from, x.to])]) assert.ok(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h, `${at}: ${JSON.stringify(p)} is not in ${w} × ${h}`)
        assert.equal(m.suns.length, 7)
        assert.ok(far(m.flown.at(-1)!, m.ship) < w * 0.02, `${at}: the line does not end at the ship`)
      }
    }
  }
})
