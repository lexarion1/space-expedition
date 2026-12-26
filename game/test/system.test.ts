/** The map: every name has its place, the camera stands still during a flight, and nothing on it tells more than the player may know. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARELESS, PLAN, PLANS, playRun, type Plan } from '../play/player.ts'
import { N } from '../src/rules/numbers.ts'
import { newRun, type Start } from '../src/rules/run.ts'
import { lookOf } from '../src/screen/art.ts'
import { map, tagSize } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { along, chart, orbit, overlap, pose, project, SHOTS, shipSpot, system, type Box, type Chart, type Shot } from '../src/screen/system.ts'

const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const fit = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n))
/** The middle of the page, as style.css lays it out, below the two lines of words. */
function middle(w: number, h: number, text: number): { area: Box; rem: number } {
  const rem = fit(Math.min(h / 56.25, w / 88), 14.5, 40) * text, y = 5.65 * rem
  return { rem, area: { x: 0, y, w: w - fit(w * 0.21, 16 * rem, 22 * rem) - fit(w * 0.265, 20.5 * rem, 28 * rem), h: h - 4.4 * rem - y } }
}
const WINDOWS = [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]] as const, TEXTS = [1, 1.15, 1.3]
const PLACES = WINDOWS.flatMap(([w, h]) => TEXTS.map((t) => ({ name: `${w} × ${h}, text ${t}`, ...middle(w, h, t) })))
const drawn = (s: Session, shot: Shot, { area, rem }: { area: Box; rem: number }): Chart => chart(system(s.view, s.passed), shot, shot === 'ship' ? { ...area, h: 4.2 * rem } : area, rem, tagSize)

const RUNS: { seed: number; start: Start; plan: Plan }[] = Array.from({ length: 16 }, (_, i) => ({ seed: 300 + i * 7, start: i % 2 ? 'full' : 'first', plan: [PLAN, PLANS.giver, CARELESS, PLANS.impatient][i % 4] }))
/** Every turn of a run, and every moment when a world is chosen. */
function* moments(r: (typeof RUNS)[number]): Generator<{ s: Session; at: string; command: string }> {
  const s = new Session({ seed: r.seed, start: r.start }), { commands } = playRun(newRun(r.seed, r.start), r.plan)
  yield { s, at: `seed ${r.seed} ${r.start}, turn 1`, command: '' }
  for (const command of commands) { s.do(command); if (command === 'end' || command.startsWith('route')) yield { s, at: `seed ${r.seed} ${r.start}, turn ${s.view.turn} after "${command}"`, command } }
}

test('no name on the map covers another one, or leaves the map, at every size of the window and of the text', () => {
  let looked = 0
  RUNS.forEach((r, i) => { let n = i; for (const { s, at } of moments(r)) for (const shot of SHOTS) {
    const p = PLACES[n++ % PLACES.length], c = drawn(s, shot, p), all = [...c.worlds.flatMap((w) => (w.tag ? [{ what: w.world.name, box: w.tag }] : [])), ...c.orbits.map((o) => ({ what: `turn ${o.turn}`, box: o.tag }))]
    looked++
    for (const [k, a] of all.entries()) {
      assert.ok(a.box.x >= c.area.x - 0.5 && a.box.x + a.box.w <= c.area.x + c.area.w + 0.5 && a.box.y >= c.area.y - 0.5 && a.box.y + a.box.h <= c.area.y + c.area.h + 0.5, `${at}, ${shot}, ${p.name}: "${a.what}" leaves the map`)
      for (const b of all.slice(k + 1)) assert.ok(overlap(a.box, b.box) < 1, `${at}, ${shot}, ${p.name}: "${a.what}" covers "${b.what}"`)
    }
  } })
  assert.ok(looked > 1000, `${looked} maps`)
})

test('while you choose, both worlds are there with their names, and each is a button that the game accepts', () => {
  let choices = 0
  for (const r of RUNS) for (const { s, at } of moments(r)) {
    const next = s.view.stop?.next
    if (!next) continue
    choices++
    for (const shot of ['flight', 'all'] as const) for (const p of [PLACES[choices % PLACES.length], PLACES[0]]) {
      const c = drawn(s, shot, p), two = c.worlds.filter((w) => w.world.role === 'next'), html = map(s, c), name = `${at}, ${shot}, ${p.name}`
      assert.deepEqual(two.map((w) => w.world.name), next.worlds.map((w) => w.name), name)
      for (const w of two) {
        assert.ok(w.tag, `${name}: ${w.world.name} has no name`)
        assert.ok(w.x - w.r >= c.area.x && w.x + w.r <= c.area.x + c.area.w && w.y - w.r >= c.area.y && w.y + w.r <= c.area.y + c.area.h, `${name}: ${w.world.name} is not whole`)
        assert.ok(2 * (w.r + 0.3 * c.rem) >= (c.rem < 19 ? 29 : 38), `${name}: ${w.world.name} is too small to click`)
      }
      assert.ok(two[0].x < two[1].x, `${name}: the left card is the world on the left`)
      assert.ok(Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) > two[0].r + two[1].r, `${name}: they lie on top of each other`)
      for (const side of ['left', 'right']) { assert.ok(html.includes(`data-do="route ${side}"`), `${name}: no button for ${side}`); assert.equal(typeof s.after(`route ${side}`), s.view.stop!.route === (side === 'left' ? 0 : 1) ? typeof s.after(`route ${side}`) : 'object', `${name}: ${side} is refused`) }
      assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, s.view.stop!.route === null ? 0 : 1, name)
    }
  }
  assert.ok(choices > 100, `${choices} choices`)
})

test('the map stands still from the choice until you land, and the ship comes nearer with every turn', () => {
  let flights = 0
  RUNS.forEach((r, i) => {
    const p = PLACES[i % PLACES.length]
    let was: { turn: number; pose: string; left: number } | null = null
    for (const { s, at } of moments(r)) {
      const v = s.view, sys = system(v, s.passed), c = pose(sys, 'flight', p.area, p.rem), way = sys.ways.find((w) => w.on)
      if (v.stop && !v.stop.next && v.over) break
      const now = JSON.stringify(Object.values(c).map((x) => Math.round(x * 1e6))), to = way && project({ x: orbit(way.end.turn) * Math.cos(way.end.angle), y: orbit(way.end.turn) * Math.sin(way.end.angle) }, c)
      const ship = shipSpot(sys, c, 'flight', p.rem, sys.turn), left = to ? Math.hypot(ship.x - to.x, ship.y - to.y) : 0
      assert.ok(ship.x - ship.w / 2 > -ship.w * 0.4 && ship.x + ship.w / 2 < p.area.w + ship.w * 0.4 && ship.y > p.area.y - ship.w * 0.3 && ship.y < p.area.y + p.area.h, `${at}: the ship is not on the map`)
      if (v.flight && was) {
        flights++
        assert.equal(now, was.pose, `${at}: the camera has moved`)
        if (v.turn > was.turn && was.left) assert.ok(left < was.left, `${at}: the ship is not nearer: ${was.left} and then ${left}`)
      }
      was = v.stop && (v.stop.next ? v.stop.route === null : false) ? null : { turn: v.turn, pose: now, left }
    }
  })
  assert.ok(flights > 300, `${flights} turns in flight`)
})

test('the system shows all worlds of the run from the first turn, and names only those that the player has seen', () => {
  for (const r of RUNS) {
    const known = new Set<string>()
    let dark = Infinity
    for (const { s, at } of moments(r)) {
      const v = s.view, sys = system(v, s.passed), names = sys.worlds.filter((w) => w.role !== 'dark')
      for (const w of [...v.visited, ...(v.stop?.next?.worlds ?? [])]) known.add(w.name)
      assert.equal(sys.worlds.length, 1 + 2 * N.worlds, `${at}: Earth, and two worlds on every orbit`)
      assert.equal(new Set(sys.worlds.map((w) => w.id)).size, sys.worlds.length, at)
      for (const w of names) assert.ok(known.has(w.name), `${at}: nobody has told the player about ${w.name}`)
      for (const w of sys.worlds) if (w.role === 'dark') { assert.equal(w.name + w.offer + w.mark, 'nullnull', at); assert.ok(w.stop > v.visited.length - 1, at) }
      const now = sys.worlds.filter((w) => w.role === 'dark').length
      assert.ok(now <= dark, `${at}: a world is dark again`)
      dark = now
      for (const shot of SHOTS) for (const x of words(map(s, drawn(s, shot, PLACES[0]))).match(/[A-Z][a-z]+/g) ?? []) assert.ok([...known, ...['The', 'the'], ...v.visited.map((w) => w.name)].some((k) => k.split(' ').includes(x)) || /^(The|Mine|Sleepers)$/.test(x), `${at}: "${x}" on the map`)
    }
    assert.equal(dark, 0, `seed ${r.seed}: at the end every world has been near`)
  }
})

test('the line behind the ship goes through every world where you landed, and never back', () => {
  for (const r of RUNS) for (const { s, at } of moments(r)) {
    const v = s.view, sys = system(v, s.passed)
    assert.equal(sys.trail.length, v.visited.length - 1, at)
    sys.trail.forEach((w, i) => {
      for (const [stop, turn] of [[i, w.from.turn], [i + 1, w.end.turn]]) {
        const world = sys.worlds.find((x) => x.stop === stop && x.role !== 'passed')!, p = along(w, turn)
        assert.equal(world.name, v.visited[stop].name, at)
        assert.ok(Math.hypot(p.x - world.x, p.y - world.y) < 1e-9, `${at}: it misses ${world.name}`)
      }
      assert.ok(w.end.angle > w.from.angle && w.end.turn > w.from.turn, `${at}: leg ${i} goes back`)
    })
  }
})

test('a wider orbit is a later turn, both worlds of a flight lie on the same one, and a run looks the same each time', () => {
  for (const r of RUNS.slice(0, 6)) {
    const s = new Session({ seed: r.seed, start: r.start }), a = system(s.view, []), b = system(new Session({ seed: r.seed, start: r.start }).view, [])
    assert.deepEqual(a, b)
    a.orbits.forEach((o, i) => { if (i) assert.ok(o.r > a.orbits[i - 1].r && o.turn > a.orbits[i - 1].turn); assert.equal(o.r, orbit(o.turn)) })
    for (const w of a.worlds) assert.ok(Math.abs(Math.hypot(w.x, w.y) - orbit(s.view.places[w.stop].turn)) < 1e-9, `${w.id} lies on its orbit`)
    assert.equal(a.orbits.length, N.worlds + 2)
  }
})

test('the two worlds of a choice never look the same, also when nobody knows anything about them', () => {
  for (let seed = 1; seed <= 400; seed++) for (const [a, b] of newRun(seed, seed % 2 ? 'full' : 'first').setup.worlds.slice(1)) {
    const [p, q] = [a, b].map((w) => lookOf(seed, w.name, [null, null, null, null, null]).tone)
    assert.ok(Math.max(...p.map((x, i) => Math.abs(x - q[i]))) > 0.15, `seed ${seed}: ${a.name} and ${b.name} have the same clouds`)
  }
})

test('the worlds do not move when you choose, fly, or take something back', () => {
  for (const r of RUNS.slice(0, 8)) {
    const where = new Map<string, string>()
    for (const { s, at } of moments(r)) for (const w of system(s.view, s.passed).worlds) {
      const now = `${w.x.toFixed(9)} ${w.y.toFixed(9)}`
      if (where.has(w.id)) assert.equal(now, where.get(w.id), `${at}: ${w.id}`)
      where.set(w.id, now)
    }
  }
  const s = new Session({ seed: 12, start: 'first' }), first = s.view.stop!.next!.worlds.map((w) => w.name)
  const two = () => system(s.view, s.passed).worlds.filter((w) => w.stop === 1).map((w) => [w.name, w.role, w.on])
  for (const c of ['load food', 'load food', 'load food', 'route left']) assert.ok(s.do(c), c)
  assert.deepEqual(two(), [[first[0], 'next', true], [first[1], 'next', false]])
  assert.ok(s.undo())
  assert.deepEqual(two(), [[first[0], 'next', false], [first[1], 'next', false]])
  assert.ok(s.do('route right') && s.do('end'))
  assert.deepEqual(two(), [[first[1], 'next', true], [first[0], 'passed', false]], 'the world that you did not choose stays on the map')
  const again = new Session({ seed: 12, start: 'first', commands: ['load food', 'load food', 'load food', 'route left', 'route right', 'end'] })
  assert.deepEqual(again.passed, s.passed, 'a run that is opened again knows it too')
})
