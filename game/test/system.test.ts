/** Space: every sun and world has its place, every name can be read, the camera stands still during a flight, and nothing tells more than the player may know. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { N } from '../src/rules/numbers.ts'
import { act, newRun, type Start } from '../src/rules/run.ts'
import { view, type View } from '../src/rules/view.ts'
import { dice } from '../src/rules/world.ts'
import { SEATS } from '../src/screen/art.ts'
import { DEEP, SOFT, soften } from '../src/screen/depth.ts'
import { BELT, boulder, DARK, DAYLIGHT, inside as indoors, landOf, landShot, lookOf, offerShot, ROCKS, skyAt, stones, warmth } from '../src/screen/looks.ts'
import { OFFER } from '../src/text/words.ts'
import { HOLE_LOW, HOLE_SIZE, isLow, SHOTS, sunSize, worldSize } from '../src/screen/panels.ts'
import { along, chart, crossed, gone, high, leash, mini, overlap, pass, passer, pose, project, shipAt, shipSpot, stand, system, through, type Box, type Chart, type Passed, type Plates, type System } from '../src/screen/system.ts'
import { Page } from './dom.ts'
import { later, play } from './page.ts'

const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
/** The free part of the window in many shapes: next to panels, low and wide, and the whole of it. */
const BOXES: { name: string; area: Box; rem: number }[] = [
  ['860 × 330', 290, 240, 860, 330, 14.5], ['760 × 640', 330, 90, 760, 640, 16.4], ['a whole 1440 × 810', 0, 60, 1440, 690, 14.5], ['640 × 480', 300, 80, 640, 480, 14.5], ['1100 × 420', 300, 80, 1100, 420, 19.2],
  ['a whole 1920 × 1080', 0, 80, 1920, 920, 19.2], ['1240 × 760', 340, 90, 1240, 760, 19.2], ['1700 × 1150', 440, 120, 1700, 1150, 25.6], ['700 × 420', 280, 70, 700, 420, 14.5],
].map(([name, x, y, w, h, rem]) => ({ name: name as string, area: { x: x as number, y: y as number, w: w as number, h: h as number }, rem: rem as number }))
/** Plates as big as the page may need them. small: with fewer words, for a crowded map. */
const PLATES: Plates = {
  world: (w, shot) => (w.role === 'dark' ? null : w.role === 'next' ? { ...(shot === 'suns' ? { w: 12.5, h: 6.4 } : { w: 11.5, h: 5.1 }), small: { w: 10.5, h: 3.9 } } : { w: w.name.length * 0.57 + 2.9, h: 1.75 }),
  sun: (s, shot) => (shot === 'ship' || s.role === 'dark' ? null : s.role === 'here' && shot === 'sun' ? { w: 14, h: 5.1 } : s.role === 'ours' ? { w: 5, h: 1.6 } : null), hole: { w: 15.4, h: 3.3, small: { w: 10.9, h: 1.75 } },
}

interface Moment { v: View; s: System; at: string; seed: number }
/** Every turn of a run that goes all the way, and every moment when a world is chosen. Nobody on this ship is ever hungry, so it always comes to the edge. */
function* moments(seed: number, start: Start = seed % 2 ? 'full' : 'first', stay = false): Generator<Moment> {
  const run = newRun(seed, start), passed: (Passed | undefined)[] = [], d = dice(seed, 'test'), now = (what: string): Moment => { const v = view(run); return { v, s: system(v, passed), at: `seed ${seed} ${start}, turn ${v.turn}, ${what}`, seed } }
  yield now('the start')
  for (let i = 0; i < 90 && !run.over; i++) {
    const v = view(run)
    if (v.stop?.offer) act(run, 'offer no')
    if (stay && v.stop?.number) { run.crews = 12; act(run, 'leave 3') }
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
/** What a ball covers. flat: how high it is, as a part of how wide it is: you look at the disc of a young sun from the side. */
const square = (p: { x: number; y: number; r: number }, flat = 1): Box => ({ x: p.x - p.r * 0.8, y: p.y - p.r * 0.8 * flat, w: 1.6 * p.r, h: 1.6 * p.r * flat })
const flatness = (c: Chart, x: Chart['suns'][number]) => (x.sun.sun === 'young' ? Math.max(0.36, Math.sin(c.pose.pitch)) : 1), sunBox = (c: Chart, x: Chart['suns'][number]) => square(x, flatness(c, x))

test('no name plate covers another one, a sun or a world of the choice, or leaves its place, in every shape of the window', () => {
  let looked = 0, edges = 0, goals = 0, named = 0
  RUNS.forEach((seed, i) => { let n = i; for (const { v, s, at } of moments(seed)) for (const shot of SHOTS) {
    const p = BOXES[n++ % BOXES.length], c = chart(s, shot, p.area, p.rem, PLATES), all = boxes(c), name = `${at}, ${shot}, ${p.name}`
    looked++
    all.forEach((a, k) => {
      assert.ok(a.box.x >= p.area.x && a.box.x + a.box.w <= p.area.x + p.area.w && a.box.y >= p.area.y && a.box.y + a.box.h <= p.area.y + p.area.h, `${name}: "${a.what}" leaves the map`)
      for (const b of all.slice(k + 1)) assert.ok(overlap(a.box, b.box) < 1, `${name}: "${a.what}" covers "${b.what}"`)
      for (const x of c.suns) if (x.sun.sun || x.sun.role === 'ours') assert.ok(overlap(a.box, sunBox(c, x)) < 1, `${name}: "${a.what}" covers the sun ${x.sun.id}`)
      for (const w of c.worlds) if (w.world.role === 'next' || w.world.role === 'here') assert.ok(overlap(a.box, square(w)) < 1, `${name}: "${a.what}" covers ${w.world.name}`)
    })
    if (c.hole && shot !== 'ship') for (const a of all) assert.ok(overlap(a.box, square(c.hole)) < 1, `${name}: "${a.what}" lies on the black hole`)
    if (c.edge) {
      edges++
      const { tag, turn } = c.edge, line = s.edge.map((q) => project(q, c.pose)), at = { x: tag.x + tag.w / 2, y: tag.y + tag.h / 2 }, i = line.reduce((best, q, k) => (far(q, at) < far(line[best], at) ? k : best), 0), [q, z] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      for (const x of c.suns) assert.ok(far(x, at) - x.r > 3.3 * p.rem, `${name}: "The edge" looks like the name of ${x.sun.id}`)
      assert.ok(far(line[i], at) < 2 * p.rem, `${name}: "The edge" is not at its line`)
      assert.ok(Math.abs(Math.sin((turn * Math.PI) / 180 - Math.atan2(z.y - q.y, z.x - q.x))) < 0.12, `${name}: "The edge" does not follow its line`)
    }
    if (shot === 'ship' && v.flight?.world && gone(s) > 0.5) { goals++; if (c.worlds.some((w) => w.world.name === v.flight!.world!.name && w.tag)) named++ }
    if (v.stop?.next && shot !== 'ship') assert.equal(c.worlds.filter((w) => w.world.role === 'next' && w.tag).length, 2, `${name}: a world of the choice has no name`)
  } })
  assert.ok(looked > 2000, `${looked} maps`)
  assert.ok(edges > 300, `${edges} maps with the name of the edge`)
  assert.ok(goals > 60 && named > goals * 0.9, `the world where you will land has its name on ${named} of ${goals} pictures`)
})

/** The free part of the window in the three sizes that count, as the page has it, with real plates. */
const WINDOWS: typeof BOXES = ([['1280 × 720', 280, 117, 728, 323, 14.5], ['1440 × 810', 280, 117, 888, 413, 14.5], ['1920 × 1080', 371, 154, 1189, 555, 19.2]] as const).map(([name, x, y, w, h, rem]) => ({ name, area: { x, y, w, h }, rem }))
const edgeOf = (p: { x: number; y: number; r: number; flat?: number }, b: Box) => { const u = Math.max(b.x - p.x, 0, p.x - b.x - b.w), v = Math.max(b.y - p.y, 0, p.y - b.y - b.h), d = Math.hypot(u, v); return d && Math.max(0, d - p.r / Math.hypot(u / d, v / d / (p.flat ?? 1))) }

test('a name belongs to one thing: it stands nearer to its own world or sun than to any other of the choice, and no line goes through a sun, a world or another name', () => {
  let looked = 0, lines = 0, mine = 0, holes = 0, named = 0, tight = 0
  const unclear: string[] = []
  for (const seed of [3, 11, 12, 15, 24, 41, 53, 60]) for (const { v, s, at } of moments(seed, 'full', true)) for (const p of WINDOWS) for (const shot of ['sun', 'suns'] as const) {
    const c = chart(s, shot, p.area, p.rem, { world: worldSize(v), sun: sunSize(v), hole: HOLE_SIZE }), name = `${at}, ${shot}, ${p.name}`, drawn: [{ x: number; y: number }, { x: number; y: number }][] = []
    const things = [...c.worlds.map((w) => ({ ...w, id: w.world.id, star: w.world.star, counts: w.world.role === 'next' || w.world.role === 'here', flat: 1, box: square(w) })), ...c.suns.map((x) => ({ ...x, id: x.sun.id, star: x.sun.id, counts: !!x.sun.sun, flat: flatness(c, x), box: sunBox(c, x) }))]
    looked++
    for (const a of [...things, ...(c.hole ? [{ ...c.hole, r: c.hole.r * 2, id: 'the black hole', star: '', counts: false, flat: 1, box: square(c.hole) }] : [])]) {
      if (!a.tag) continue
      const own = Math.min(...[a, ...things.filter((x) => shot === 'suns' && x.id === a.star)].map((x) => edgeOf(x, a.tag!)))
      const line = leash(a, a.tag, p.rem)
      if (a.star) for (const b of things) if (b.counts && b.id !== a.id && (shot === 'sun' || b.id !== a.star) && edgeOf(b, a.tag) <= own) line ? tight++ : unclear.push(`${name}: the name of ${a.id} looks like the name of ${b.id}`)
      if (!line) continue
      lines++
      assert.ok(far(...line) < 9 * p.rem, `${name}: the line of ${a.id} is very long`)
      for (const b of things) if (b.id !== a.id) { if (b.counts) assert.ok(!through(line, b.box), `${name}: the line of ${a.id} goes through ${b.id}`); if (b.tag) assert.ok(!through(line, b.tag), `${name}: the line of ${a.id} goes through the name of ${b.id}`) }
      for (const other of drawn) assert.ok(!crossed(line, other), `${name}: two lines cross`)
      drawn.push(line)
    }
    if (shot === 'suns') for (const w of c.worlds) if (w.world.mark && w.world.mark !== 'dead') { mine++; assert.ok(w.tag, `${name}: your own people on ${w.world.name} have no name`) }
    if (shot === 'suns' && c.hole) { holes++; if (c.hole.tag) named++ }
    if (c.ship) assert.ok(c.ship.x >= p.area.x - 1e-6 && c.ship.x + c.ship.w <= p.area.x + p.area.w + 1e-6 && c.ship.y >= p.area.y - 1e-6 && c.ship.y + c.ship.h <= p.area.y + p.area.h + 1e-6, `${name}: a panel hides your ship`)
  }
  assert.ok(tight < looked * 0.02 && unclear.length === 0, `${looked} maps. In a small window there is no better place now and then, but not so often: ${tight} times a line has to say what a name belongs to, and it does not here: ${unclear.join('\n')}`)
  assert.ok(looked > 1500 && lines > 200 && mine > 400, `${looked} maps, ${lines} lines, ${mine} names of your people`)
  assert.ok(holes > 100 && named > holes * 0.98, `the black hole has its name on ${named} of ${holes} maps`)
})

/** A map with the plates that the page would take. */
const mapOf = (v: View, s: System, shot: 'sun' | 'suns', area: Box, rem: number) => { const low = isLow(area, rem); return chart(s, shot, area, rem, { world: worldSize(v, low), sun: sunSize(v), hole: low ? HOLE_LOW : HOLE_SIZE }) }
/** What is left for the map with big text in a small window, as the page has it: with the mouse, and with keys, whose help needs more lines. */
const LOW: typeof BOXES = [153, 198].map((y) => ({ name: `a low map from ${y} on`, area: { x: 364, y, w: 562, h: 357 - y }, rem: 18.85 }))
/** The same text in the two larger windows. */
const LARGE: typeof BOXES = ([['1440 × 810, text 1.3', 364, 128, 722, 318, 18.85], ['1920 × 1080, text 1.3', 482, 170, 969, 429, 24.96]] as const).map(([name, x, y, w, h, rem]) => ({ name, area: { x, y, w, h }, rem }))

test('two worlds of the same sun: each plate stands at its own world or has a line to it, both say equally much, and Earth keeps its name', () => {
  let same = 0, choices = 0, earth = 0, large = 0
  for (const seed of [5, 7, 3, 12, 24, 41]) for (const { v, s, at } of moments(seed, 'full', true)) if (v.stop?.next) for (const { area, rem, name } of [...WINDOWS, ...LARGE]) for (const shot of ['sun', 'suns'] as const) {
    const c = mapOf(v, s, shot, area, rem), two = c.worlds.filter((w) => w.world.role === 'next'), what = `${at}, ${shot}, ${name}`
    choices++
    assert.equal(!!two[0].tag!.small, !!two[1].tag!.small, `${what}: one of the two choices says less than the other`)
    if (c.worlds.find((w) => w.world.name === 'Earth')!.tag || shot === 'sun') earth++
    else assert.ok(LARGE.some((p) => p.name === name), `${what}: nobody sees where Earth is`)
    if (two.some((w) => overlap(w.tag!, c.ship!) > (c.ship!.w * c.ship!.h) / 8)) large++
    if (shot === 'sun' || two[0].world.star !== two[1].world.star) continue
    same++
    for (const w of two) {
      const own = edgeOf(w, w.tag!)
      assert.ok(leash(w, w.tag!, rem) || own < rem, `${what}: the plate of ${w.world.name} is ${own} pixels away from it, and no line leads there`)
      if (!leash(w, w.tag!, rem)) for (const x of [...c.worlds.filter((x) => x.world.role !== 'dark'), ...c.suns.filter((x) => x.sun.role !== 'dark')]) if (('world' in x ? x.world.star : x.sun.id) !== w.world.star) assert.ok(edgeOf('sun' in x ? { ...x, flat: flatness(c, x) } : x, w.tag!) >= own - 1, `${what}: the plate of ${w.world.name} looks like the name of ${'world' in x ? x.world.name : x.sun.id}`)
    }
  }
  assert.ok(same > 100 && earth > choices * 0.99, `${same} times two worlds of one sun, and Earth has its name on ${earth} of ${choices} maps`)
  assert.ok(large < choices * 0.01, `the plate of a choice hides your ship on ${large} of ${choices} maps`)
})

test('on a very low map no two systems lie on top of each other, no plate slides behind a panel, and none covers another one', () => {
  let maps = 0
  for (const seed of [11, 7, 5, 12, 24, 41, 4, 13]) for (const { v, s, at } of moments(seed, seed % 2 ? 'first' : 'full', true)) if (v.stop?.next) for (const { area, rem, name } of LOW) for (const shot of ['sun', 'suns'] as const) {
    const c = mapOf(v, s, shot, area, rem), what = `${at}, ${shot}, ${name}`
    maps++
    boxes(c).forEach(({ what: a, box }, i, all) => {
      assert.ok(overlap(box, area) > box.w * box.h - 1, `${what}: the name of ${a} leaves the map`)
      for (const b of all.slice(i + 1)) assert.ok(overlap(box, b.box) < 1, `${what}: the name of ${a} covers the name of ${b.what}`)
    })
    const things = [...c.worlds.filter((w) => w.world.role !== 'dark').map((w) => ({ ...w, id: w.world.name, star: w.world.star, flat: 1 })), ...c.suns.filter((x) => x.sun.role !== 'dark').map((x) => ({ ...x, id: x.sun.id, star: x.sun.id, flat: flatness(c, x) }))]
    things.forEach((a, i) => { for (const b of things.slice(i + 1)) if (a.star !== b.star) assert.ok(Math.hypot((a.x - b.x) / (a.r + b.r), (a.y - b.y) / (a.r * a.flat + b.r * b.flat)) > 0.95, `${what}: ${a.id} lies on ${b.id}, and they belong to two suns`) })
  }
  assert.ok(maps > 100, `${maps} maps`)
})

test('from your ship, a world has a name only if you see the world, close to it, and no line runs over the ship', () => {
  let named = 0, without = 0
  for (const seed of RUNS.slice(0, 12)) for (const { v, s, at } of moments(seed)) for (const { area, rem, name } of WINDOWS) {
    const size = Math.min(area.w / 11, area.h / 6), rooms: Box[] = Array.from({ length: 24 }, (_, i) => ({ x: area.x + area.w * 0.1 + (i % 8) * size * 1.15, y: area.y + area.h * 0.22 + Math.floor(i / 8) * size * 1.1, w: size * 1.1, h: size * 1.05 }))
    const c = chart(s, 'ship', area, rem, { world: worldSize(v), sun: sunSize(v), hole: HOLE_SIZE }, area.x * 2 + area.w, rooms)
    for (const w of c.worlds) {
      if (w.world.id === s.ways.find((x) => x.on)?.to?.id) continue // the big one, where you will land
      if (!w.tag) { without++; continue }
      named++
      assert.ok(!rooms.some((b) => w.x > b.x && w.x < b.x + b.w && w.y > b.y && w.y < b.y + b.h), `${at}, ${name}: the ship covers ${w.world.name}, but not its name`)
      assert.ok(edgeOf(w, w.tag) < 75, `${at}, ${name}: the name of ${w.world.name} is ${edgeOf(w, w.tag)} pixels away`)
      const line = leash(w, w.tag, rem)
      if (line) for (const b of rooms) assert.ok(!through(line, b), `${at}, ${name}: the line of ${w.world.name} runs over the ship`)
    }
  }
  assert.ok(named > 100 && without > 20, `${named} names, ${without} worlds without one`)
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

test('in flight you see your whole ship and the whole world where it will land, beside the panels and in the bare window', () => {
  let turns = 0, rings = 0
  for (const seed of [5, 7, 3, 11, 12, 24, 41, 53]) for (const { v, s, at } of moments(seed)) if (v.flight?.world) for (const { area, rem, name } of [...WINDOWS, ...LOW, { name: 'a bare 1440 × 810', area: { x: 0, y: 0, w: 1440, h: 810 }, rem: 14.5 }]) {
    const c = mapOf(v, s, 'sun', area, rem), goal = c.worlds.find((w) => w.world.name === v.flight!.world!.name)!, wide = goal.r * (goal.world.look.ring ? 1.95 : 1), whole = (b: Box) => overlap(b, area) > b.w * b.h - 0.01
    turns++
    if (goal.world.look.ring) rings++
    assert.ok(whole({ x: goal.x - wide, y: goal.y - goal.r, w: 2 * wide, h: 2 * goal.r }), `${at}, ${name}: ${goal.world.name} is not whole`)
    assert.ok(whole(c.ship!), `${at}, ${name}: your ship is not whole`)
    const { x } = project(shipAt(s, v.turn), c.pose), way = s.ways.find((w) => w.on)!
    if (!LOW.some((p) => p.name === name) && v.turn - way.from > 1.6 && way.end - v.turn > 1.6) assert.ok(Math.abs(c.ship!.x + c.ship!.w / 2 - x) < 0.02 * area.w, `${at}, ${name}: your ship has left its way, or it would hang over the edge`)
  }
  assert.ok(turns > 500 && rings > 50, `${turns} maps, ${rings} with a ring`)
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
      assert.equal(haze > 0, t[0] === true && !w.rock && !hidden && ground !== 'rock', `${name}: the haze`) // closed clouds are never yellow, and a grey moon has no air that could be
      if (hidden) assert.ok(Math.max(...look.tone) - Math.min(...look.tone) < 0.05, `${name}: its closed clouds have a colour`)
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

test('a picture that moves with the eye never tears: no place is seen twice, and the outline of somebody near moves as one piece', () => {
  const h = 72, near = (x: number, y: number) => Math.hypot((x - 60) / 14, (y - 30) / 18) < 1 || (y > 44 && x > 40 && x < 84) || (x === 100 && y > 8) // a head, shoulders, and a thin pole
  const depth = Float32Array.from({ length: SOFT * h }, (_, i) => (near(i % SOFT, Math.floor(i / SOFT)) ? 1 : 0)), soft = soften(depth, SOFT, h), at = (x: number, y: number) => soft[y * SOFT + x]
  for (let y = 0; y < h; y++) for (let x = 0; x < SOFT; x++) {
    if (near(x, y)) assert.ok(at(x, y) > 0.84, `${x}, ${y}: the outline bends`)
    if (x) assert.ok(Math.abs(at(x, y) - at(x - 1, y)) * DEEP * SOFT < 0.5, `${x}, ${y}: it tears`) // how much faster the picture moves here than one pixel further on: from 1 on, two places would lie on top of each other
    if (y) assert.ok(Math.abs(at(x, y) - at(x, y - 1)) * DEEP * SOFT < 0.5, `${x}, ${y}: it tears`)
  }
  assert.ok(at(5, 5) < 0.01 && at(120, 60) < 0.01, 'what is far away stays far away')
})

test('now and then something passes the window: seldom, slowly, never the same twice in a row, and a moon only in front of a sun that is one ball', () => {
  let away = 0, all = 0
  const seen = new Set<string>()
  for (let seed = 1; seed <= 40; seed++) for (const sun of [null, 'yellow', 'red', 'blue', 'two', 'dead', 'young'] as const) {
    let last = '', now = '', since = 0
    for (let sec = 0; sec < 1200; sec += 0.5) {
      const p = passer(seed, seed % 7, sun, sec), kind = p?.kind ?? ''
      assert.deepEqual(p, passer(seed, seed % 7, sun, sec), 'it hangs on the run and the time alone')
      if (p) { assert.ok(p.way >= 0 && p.way < 1); seen.add(p.kind); away++ }
      all++
      if (kind === now) continue
      const took = sec - since
      if (now) assert.ok(took >= 29, `${now} is gone after ${took} s`)
      else assert.ok(took >= (last ? 79 : 21), `nothing passed for only ${took} s`)
      if (kind) { assert.notEqual(kind, last); assert.ok(kind !== 'moon' || !sun || !['two', 'dead', 'young'].includes(sun), `a moon in front of ${sun}`); last = kind }
      now = kind
      since = sec
    }
  }
  assert.equal(seen.size, 3)
  assert.ok(away / all < 0.35, `something passes ${Math.round((100 * away) / all)} % of the time`)
})

test('the same picture of the ground comes back only in a mirror or as another part, and it is red at a red sun', () => {
  let again = 0, red = 0
  for (const seed of RUNS) for (const turn of ['left', 'right'] as const) {
    const run = newRun(seed, 'full'), shown = new Set<string>()
    for (let i = 0; i < 70 && !run.over; i++) { const v = view(run); if (v.stop?.offer && !v.stop.offer.answer) act(run, 'offer no'); if (v.stop?.next) act(run, `route ${turn}`); run.stores.food = run.stores.energy = 60; act(run, 'end') }
    const worlds = view(run).visited
    worlds.slice(1).forEach((w, i) => {
      const look = lookOf(seed, w.name, w.traits), { from = 0, zoom = 1, turn = 0 } = landShot(seed, worlds, i + 1, true) as { from?: number; zoom?: number; turn?: number }, key = [landOf(look), from, zoom, turn].join()
      const before = worlds.slice(1, i + 1).filter((x) => landOf(lookOf(seed, x.name, x.traits)) === landOf(look)).length
      if (before) again++
      if (before < 4) assert.ok(!shown.has(key), `seed ${seed} ${turn}, world ${i + 1}: ${key} again`)
      shown.add(key)
      if (look.warm.join() === warmth('red').join()) { red++; assert.ok(look.day[0] > 1.8 * look.day[2] && look.day[0] > 1.5 * look.day[1], `seed ${seed}: the light on ${w.name} is not red: ${look.day}`) }
    })
  }
  assert.ok(again > 40 && red > 20, `${again} times the same ground, ${red} worlds of a red sun`)
})

test('the light of the candle on one desk never reaches the light on another: the shader looks for one candle only', () => {
  const reach = (s: (typeof SEATS)[number]) => 14 * 0.0062 * s.size // as in CLASSROOM, in heights of the picture
  SEATS.forEach((a, i) => { for (const b of SEATS.slice(i + 1)) assert.ok(Math.hypot((a.candle[0] - b.candle[0]) * 1.34, (a.candle[1] - b.candle[1]) * 1.5) > reach(a) + reach(b), `${a.candle} and ${b.candle}`) })
})

test('the ground of a hot world at a dead sun is dark, but it can be read, and every other one there keeps its light', () => {
  let hot = 0, others = 0
  for (let seed = 1; seed <= 60; seed++) for (const { v, s } of moments(seed)) {
    if (!v.stop?.number || s.worlds.find((w) => w.role === 'here')?.sun !== 'dead') continue
    const { ground } = lookOf(v.seed, v.stop.world.name, v.stop.world.traits), [r, g, b] = (landShot(v.seed, v.visited, v.stop.number, false) as { tone: number[] }).tone, light = 0.3 * r + 0.59 * g + 0.11 * b, what = `seed ${seed}, ${v.stop.world.name}, ${ground}: ${light.toFixed(2)}`
    if (ground === 'scorched') { hot++; assert.ok(light > 0.95 && light < 1.25, what) } else { others++; assert.ok(light > 0.4 && light < 0.6, what) }
  }
  assert.ok(hot > 1 && others > 10, `${hot} hot worlds at a dead sun, and ${others} others`)
})

test('an offer whose words speak of a dome shows a dome with the sky of this world, and a cave has no sky', () => {
  let domes = 0, caves = 0
  for (const seed of RUNS) for (const { v } of moments(seed, 'full')) {
    const what = v.stop?.offer?.what, w = what && v.visited[v.stop!.number]
    if (!what || !w || !indoors(seed, w, what)) continue
    const words = OFFER[what].inside!.join(' '), shot = offerShot(seed, w, what) as { dome?: number[]; sky?: number[]; hill?: number[]; tone: number[]; zoom: number }, look = lookOf(seed, w.name, w.traits)
    if (/dome/.test(words)) {
      domes++
      assert.ok(shot.dome![0] > 0 && shot.hill, `seed ${seed}: ${what} has no dome`)
      assert.equal(Math.max(...shot.sky!) < 0.05, !look.clouds, `seed ${seed}, ${w.name}: only a world without air has a black sky`)
      assert.ok(Object.values(DAYLIGHT).includes(shot.tone), 'under the dome shines the sun of this world')
    } else if (/cave/.test(words)) { caves++; assert.ok(shot.dome ? shot.dome[0] < 0 : shot.zoom < 0.7, `seed ${seed}: you see the sky in the cave of ${what}`) }
  }
  assert.ok(domes > 10 && caves > 5, `${domes} domes, ${caves} caves`)
})

test('no two asteroids are alike', () => {
  const all = Array.from({ length: 60 }, (_, i) => boulder((i * 0.61803) % 1))
  assert.equal(new Set(all.map((b) => b.pits.map((x) => x.toFixed(2)).join())).size, all.length)
  for (const b of all) assert.ok(b.form.every((x) => x >= 1 && x < 1.5) && b.pits.length === 20 && b.pits.every((x) => Math.abs(x) <= 1.0001), JSON.stringify(b))
})

test('the belt around our own sun has no pattern: its stones differ in size, in light and in how they lie, and the gaps between them do too', () => {
  const all = stones(), spread = (list: number[]) => { const mean = list.reduce((a, b) => a + b, 0) / list.length; return Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length) / mean }
  for (const o of all) { const r = Math.hypot(o.x, o.y); assert.ok(r >= BELT[0] && r <= BELT[1] && Math.abs(o.high) < 0.14, 'every stone lies in the belt') }
  assert.equal(new Set(all.map((o) => o.look)).size, ROCKS)
  assert.ok(spread(all.map((o) => o.size)) > 0.5 && spread(all.map((o) => o.tone[0])) > 0.15 && Math.max(...all.map((o) => o.size)) > 5 * Math.min(...all.map((o) => o.size)), 'they are not alike')
  const round = all.map((o) => Math.atan2(o.y, o.x)).sort((a, b) => a - b), gaps = round.slice(1).map((a, i) => a - round[i])
  assert.ok(spread(gaps) > 0.8, `the gaps between them are nearly the same: ${spread(gaps)}`)
  assert.ok(Math.max(...gaps) < 0.1, 'and nowhere is a hole in the belt')
})

test('every sun of a run has a sky of its own: nearly no cloud stands where it stood at another sun', () => {
  const kinds = ['ours', 'yellow', 'red', 'blue', 'two', 'dead', 'young'] as const, fold = (a: number) => Math.abs(((((a + 1) % 2) + 2) % 2) - 1)
  const part = (s: ReturnType<typeof skyAt>, x: number, y: number) => [2 * fold((x * s.turn[0] + y * s.turn[1]) * 0.45 + 0.5 + s.shift[0]), fold((x * s.turn[2] + y * s.turn[3]) * 0.9 + 0.5 + s.shift[1])] // as SKY does it
  for (const seed of RUNS) {
    const skies = kinds.map((_, i) => skyAt(seed, i, i ? kinds[1 + ((seed + i) % 6)] : 'ours'))
    skies.forEach((a, i) => skies.slice(i + 1).forEach((b, j) => {
      let same = 0, all = 0
      for (let x = -0.88; x < 0.9; x += 0.08) for (let y = -0.48; y < 0.5; y += 0.08) { const p = part(a, x, y), q = part(b, x, y); all++; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.12) same++ }
      assert.ok(same / all < 0.25, `seed ${seed}: the suns ${i} and ${i + 1 + j} share ${Math.round((100 * same) / all)}% of their sky`)
    }))
  }
})

test('the shuttle with the people who stay flies down to the world under your ship', async () => {
  const all = play(1, 'full'), p = await Page.open(new Map([['keys', 'yes']]), `?seed=1&start=full&do=${all.slice(0, all.findIndex((c) => c.startsWith('leave '))).join(';')}`)
  try {
    const { name } = later({ saved: p.saved }).view.visited.at(-1)!
    p.press('3')
    p.click('#console [data-do^="leave "]')
    await p.wait(500)
    assert.deepEqual(p.asked.filter(([what]) => what === 'play'), [['play', 'down', name]], 'one shuttle leaves, and it knows its world')
  } finally { Page.shut() }
})
