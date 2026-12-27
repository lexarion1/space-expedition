import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RoomArt } from '../src/screen/art.ts'
import { DIRS, keyOf } from '../src/screen/shape.ts'
import { away, Crowd, floor, GAP, WAYS, type Room } from '../src/screen/walk.ts'

type Hall = keyof typeof WAYS
const ALL = Object.keys(WAYS) as Hall[]
/** The same dice every time. */
const dice = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
/** Twenty rooms in four rows, every kind at every level among them, and as many people as on a big ship. */
function ship(seed: number, level = 0) {
  const names = ALL.filter((a) => a !== 'site' && a !== 'bare'), rooms: Room[] = [], want = new Map<string, number[]>()
  for (let r = 0; r < 4; r++) for (let q = 0; q < 5; q++) { const h = { q: q - (r >> 1), r }, art = r === 3 && q > 2 ? (q === 3 ? 'site' : 'bare') : names[(q * 7 + r * 5 + level * 4 + seed) % names.length]; rooms.push({ ...h, art, flip: !!((h.q + h.r) & 1) }); want.set(keyOf(h), art === 'bare' ? [] : art.startsWith('homes') ? [4, 5, 3, 1, 7, 0, 6, 2, 5] : [0, 6, 2, 1, 0, 6]) }
  const crowd = new Crowd(dice(seed * 77 + level + 1))
  crowd.settle(rooms, want)
  return { crowd, rooms, want, all: [...want.values()].reduce((n, l) => n + l.length, 0) }
}
const middle = ({ q, r }: Room) => ({ x: 25 * (q + r / 2), y: 25 * (Math.sqrt(3) / 2) * r })

test('two minutes without a turn: everybody is still there, inside of the ship, and nobody stands in anybody else', { timeout: 60_000 }, () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { crowd, rooms, all } = ship(seed, seed % 4), by = new Map(rooms.map((r) => [keyOf(r), r])), gone = new Map<object, number>(), worked = new Set<object>(), went = new Set<object>()
    assert.equal(crowd.all.length, all)
    for (let i = 0; i < 120 * 30; i++) {
      crowd.step(1 / 30)
      const say = `ship ${seed}, second ${(i / 30).toFixed(1)}`
      assert.equal(crowd.all.length, all, `${say}: somebody is gone`)
      for (const p of crowd.all) {
        if (i > 30) assert.equal(p.fade, 1, `${say}: person ${p.who} of ${p.home} cannot be seen`)
        const room = by.get(p.at)!, m = middle(room), x = Math.abs(p.x - m.x), y = Math.abs(p.y - m.y)
        assert.ok(Math.max(x, x / 2 + (y * Math.sqrt(3)) / 2) < 12.6, `${say}: person ${p.who} of ${p.home} left the room ${p.at}`)
        if (Math.max(x, x / 2 + (y * Math.sqrt(3)) / 2) > 11.4) { // in a door, and there is a room behind it
          const turn = Math.round(Math.atan2(p.y - m.y, p.x - m.x) / (Math.PI / 3)), [q, r] = DIRS[(turn + 6) % 6]
          assert.ok(by.has(keyOf({ q: room.q + q, r: room.r + r })), `${say}: person ${p.who} of ${p.home} leaves the ship`)
        }
        gone.set(p, (gone.get(p) ?? 0) + (p.to ? 1 / 30 : 0))
        if (p.work) worked.add(p)
        if (p.at !== p.home) went.add(p)
      }
      if (i % 3 === 0) for (const [n, a] of crowd.all.entries()) for (const b of crowd.all.slice(n + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > GAP - 0.02, `${say}: ${a.who} of ${a.home} and ${b.who} of ${b.home} are ${Math.hypot(a.x - b.x, a.y - b.y).toFixed(2)} metres apart in ${a.at}`)
    }
    const moved = [...gone.values()].filter((s) => s > 5).length
    assert.ok(moved > all * 0.9, `ship ${seed}: only ${moved} of ${all} people walked`)
    assert.ok(worked.size > all * 0.95, `ship ${seed}: only ${worked.size} of ${all} people worked somewhere`)
    assert.ok(went.size > 5, `ship ${seed}: nobody looks into another room`)
  }
})

test('every kind of room at every level has places to work, for one person each, and a way to all of them', () => {
  for (const art of ALL) for (const flip of [false, true]) {
    const { nodes, places, round, doors } = floor(art, flip), seen = new Set([round[0]]), say = `${art}${flip ? ' in the mirror' : ''}`
    for (const n of seen) for (const { to } of nodes[n].next) seen.add(to)
    assert.ok(places.length >= (art === 'bare' ? 3 : 6), `${say}: ${places.length} places`)
    for (const n of [...places, ...round]) assert.ok(seen.has(n), `${say}: no way to ${nodes[n].x}, ${nodes[n].y}`)
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) assert.ok(Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y) >= GAP, `${say}: two people would stand in each other at ${nodes[a].x}, ${nodes[a].y}`)
    assert.ok(doors.filter((d) => d >= 0).length >= 4, `${say}: too many closed doors`)
    for (const d of doors) assert.ok(d < 0 || seen.has(d), `${say}: a door without a way`)
  }
})

test('whoever works stands still at one place, looks at it, and is alone there', () => {
  const { crowd } = ship(3)
  for (let i = 0; i < 60 * 30; i++) {
    const was = crowd.all.map((p) => ({ x: p.x, y: p.y, work: p.work }))
    crowd.step(1 / 30)
    const taken = new Set<string>()
    for (const [n, p] of crowd.all.entries()) {
      if (!p.work) continue
      if (was[n].work) assert.deepEqual([p.x, p.y], [was[n].x, was[n].y])
      const key = `${p.at} ${p.node}`
      assert.ok(!taken.has(key), `two people at place ${key}`)
      taken.add(key)
    }
  }
})

test('when a room changes, its people come back into the new one, and whoever belongs to no room any more goes away', () => {
  const { crowd, rooms, want, all } = ship(5)
  for (let i = 0; i < 900; i++) crowd.step(1 / 30)
  const [first, second] = [...want.keys()], key = keyOf(rooms[7])
  want.set(first, [])
  const next = rooms.filter((r) => keyOf(r) !== second).map((r) => (keyOf(r) === key ? { ...r, art: 'reactor_b' as RoomArt as Hall } : r)), left = [...want].reduce((n, [k, l]) => n + (k === second ? 0 : l.length), 0)
  assert.ok(left < all)
  crowd.settle(next, want)
  for (let i = 0; i < 60; i++) crowd.step(1 / 30)
  assert.equal(crowd.all.length, left)
  assert.ok(crowd.all.every((p) => p.fade === 1 && p.home !== first && p.home !== second && p.at !== second))
  for (const p of crowd.all) if (p.at === key && !p.to) { const m = middle(rooms[7]), f = floor('reactor_b', rooms[7].flip); assert.ok(f.nodes.some((n) => away(n, n, { x: p.x - m.x, y: p.y - m.y }, { x: p.x - m.x, y: p.y - m.y }) < 0.5), 'somebody still stands where the old room had a way') }
})

test('whatever is built, changed or taken away, and whenever: nobody is in a room that is gone or on the way to one', () => {
  let lost = 0
  for (let seed = 1; seed <= 12; seed++) {
    let { crowd, rooms, want } = ship(seed, seed % 4)
    const d = dice(seed * 31), any = <T>(list: readonly T[]) => list[Math.floor(d() * list.length)], away: Room[] = []
    for (let i = 0; i < 60; i++) {
      for (let k = d() * 150; k > 0; k--) crowd.step(1 / 30)
      const heads = new Set(crowd.all.filter((p) => p.door >= 0 && p.way.length).map((p) => keyOf({ q: Number(p.at.split(',')[0]) + DIRS[p.door][0], r: Number(p.at.split(',')[1]) + DIRS[p.door][1] }))), wish = d(), room = any(rooms)
      if (i % 20 === 19) { const next = ship(seed + i, i % 3); rooms = next.rooms.slice(d() * 6); want = next.want; away.length = 0 } // another run
      else if (wish < 0.45 && rooms.length > 6) { rooms = rooms.filter((r) => r !== room); away.push(room); lost += +heads.has(keyOf(room)) } // built outside, and taken back
      else if (wish < 0.8 && away.length) rooms = [...rooms, ...away.splice(Math.floor(d() * away.length), 1)]
      else rooms = rooms.map((r) => (r === room ? { ...r, art: any(ALL) } : r))
      crowd.settle(rooms, want)
      const there = new Set(rooms.map(keyOf)), say = `ship ${seed}, change ${i}`
      for (const p of crowd.all) {
        assert.ok(there.has(p.at), `${say}: person ${p.who} of ${p.home} stands in ${p.at}, which is gone`)
        if (p.gone) continue
        assert.ok(there.has(p.home), `${say}: person ${p.who} belongs to ${p.home}, which is gone`)
        if (p.door >= 0) { const [q, r] = p.at.split(',').map(Number), to = keyOf({ q: q + DIRS[p.door][0], r: r + DIRS[p.door][1] }); assert.ok(there.has(to), `${say}: person ${p.who} of ${p.home} walks from ${p.at} to ${to}, which is gone`) }
      }
    }
  }
  assert.ok(lost > 20, `only ${lost} times somebody was on the way to a room that was taken away`)
})

test('beside whole houses people are a quarter smaller, and nobody jumps to another size in a door', () => {
  const houses = ['homes_2', 'homes_a']
  let small = 0, between = 0
  for (let seed = 1; seed <= 6; seed++) {
    const { crowd, rooms } = ship(seed, seed % 4), art = new Map(rooms.map((r) => [keyOf(r), r.art])), was = new Map(crowd.all.map((p) => [p, p.tall]))
    for (const p of crowd.all) { assert.equal(p.tall, houses.includes(art.get(p.at)!) ? 0.75 : 1, `ship ${seed}: ${p.who} in ${art.get(p.at)}`); if (p.tall < 1) small++ }
    for (let i = 0; i < 60 * 30; i++) { crowd.step(1 / 30); for (const p of crowd.all) { assert.ok(Math.abs(p.tall - was.get(p)!) < 0.02, `ship ${seed}: ${p.who} jumps from ${was.get(p)} to ${p.tall}`); if (p.tall > 0.8 && p.tall < 0.95) between++; was.set(p, p.tall) } }
  }
  assert.ok(small > 5 && between > 5, `${small} people beside houses, ${between} pictures of somebody between two sizes`)
})
