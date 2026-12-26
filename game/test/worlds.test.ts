/** The worlds and the people on the page: colonies, suns, asteroids, the black hole, the end of a run, and what everybody writes. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLAN, PLANS, type Plan } from '../play/player.ts'
import { N, type Sun } from '../src/rules/numbers.ts'
import { type Side } from '../src/rules/run.ts'
import { SUNS } from '../src/rules/world.ts'
import { lookOf } from '../src/screen/looks.ts'
import { endOfRun } from '../src/screen/pages.ts'
import { colonies, dialOf, earth, flightOf, letters, map, openColony, readyNow, strip, sunShort, tipOf, tools, top, tree, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { cap, colonyNote, crews, HOLE, lastLetter, lastWord, list, nextTime, remember, SIDES, sight, spoken, SUN, tell, turns, verdict, WRITERS } from '../src/text/words.ts'
import { at, buttonsOf, chartOf, later, lostShip, number, opened, play, press, range, sheet, STARTS, states, tips, ui, WAYS, words } from './page.ts'

// ================================================================================================ your people on other worlds
test('your people on other worlds: one card is open at most, no line moves when the player presses something on it, and the answer stands on the same card', () => {
  let asked = 0, helped = 0, most = 0
  for (const start of STARTS) for (const s of states([4, 6, 13, 20, 34], start, 7)) {
    if (s.view.over || !s.view.colonies.length) continue
    most = Math.max(most, s.view.colonies.length)
    const lines = (x: Session, id: number | null) => [...colonies(x, ui({ colony: id })).matchAll(/id="far-(\d+)" data-colony="\1" aria-expanded="(\w+)"/g)].map((m) => [Number(m[1]), m[2] === 'true'] as const)
    for (const c of s.view.colonies) {
      const html = colonies(s, ui({ colony: c.id })), all = lines(s, c.id)
      assert.equal((html.match(/class="card"/g) ?? []).length, 1, at(s))
      assert.deepEqual([all.length, all.filter(([, open]) => open).map(([id]) => id)], [s.view.colonies.length, [c.id]], at(s, c.name))
      for (const b of buttonsOf(html)) if (b.do && !b.off) {
        const t = press(s, b.do), card = colonies(t, ui({ colony: c.id }))
        assert.deepEqual(lines(t, c.id), all, at(s, `${b.do}: a line has moved`))
        assert.ok(card.slice(card.indexOf('class="card"')).includes('Take it back'), at(s, `${b.do}: it can be taken back right there`))
        assert.equal(openColony(t, ui())?.id, c.id, 'nothing was picked, but there is the last thing that you did')
        if (b.do.startsWith('ask')) asked++; else helped++
      }
    }
    assert.ok(lines(s, null).filter(([, open]) => open).length <= 1 && lines(s, null).some(([, open]) => open) === readyNow(s.view).length > 0, at(s, 'a card opens by itself only if a delivery is ready'))
  }
  assert.ok(asked > 25 && helped > 3 && most > 3, `${asked} asked, ${helped} helped, ${most} colonies at most`)
})

test('a colony is ready in as many turns outside as its line says, and then the page says so everywhere', () => {
  let n = 0, fast = 0
  for (const start of STARTS) for (const s of states(range(1, 9), start, 9, { ...PLAN, ask: 'never', help: 'never' })) for (const c of s.view.over ? [] : s.view.colonies) {
    const wait = number(colonies(s, ui()), new RegExp(`id="far-${c.id}"[^]*?aria-label="Ready in (\\d+) turns?"`)) && c.readyIn!, line = (x: Session) => words(colonies(x, ui()).split(`id="far-${c.id}"`)[1].split('</button>')[0]), u = later(s), from = s.view.outside
    if (c.readyIn === 0) { assert.match(line(s), /Ready: \d steps?|Too late to send/, at(s, c.name)); continue }
    if (!wait || c.state === 'dead') continue
    while (!u.view.over && !u.view.colonies[c.id - 1].ready && !u.view.colonies[c.id - 1].sent) u.fly()
    const is = u.view.colonies[c.id - 1]
    if (!is.ready) continue
    n++
    if (u.view.outside - from > u.view.turn - s.view.turn) fast++
    const passed = is.waits!
    assert.equal(u.view.outside - passed - from, wait, at(s, `${c.name}: ready in ${wait}`))
    const t = new Session(u.saved)
    if (!is.ask.problem) assert.ok(/Ready: \d steps?/.test(line(t)) && tools(t, ui(), false).includes(`<i class="badge">${readyNow(t.view).length}</i>`) && (t.view.stop || flightOf(t)[3].can), at(t, c.name))
  }
  assert.ok(n > 40 && fast > 3, `${n} colonies, ${fast} of them past the black hole`)
})

test('a hurry stays: a colony that has sent too early struggles until the end, its card says so, and nothing can make it strong again', () => {
  let n = 0
  for (const start of STARTS) for (const s of states(range(1, 9), start, 12)) for (const c of s.view.over ? [] : s.view.colonies) if (c.state === 'strong' && c.ask.hurried && !c.ask.problem) {
    const t = press(s, `ask ${c.id}`), html = colonies(t, ui({ colony: c.id })), u = later(t)
    if (t.view.over) continue
    n++
    assert.match(words(html), /struggling for good/, at(t, c.name))
    assert.match(words(html.split(`id="far-${c.id}"`)[1].split('</button>')[0]), /Sent too early/)
    assert.ok(!buttonsOf(html).some((b) => b.do?.startsWith('help')), at(t, 'nobody offers to help them'))
    while (!u.view.over) { u.fly(); assert.equal(u.view.colonies[c.id - 1].state, 'struggling', at(u, c.name)) }
  }
  assert.ok(n > 25, `${n} colonies`)
})

test('"Who stays?" begins with as many crews as a strong colony needs, if the ship has them', () => {
  let strong = 0, few = 0
  for (const start of STARTS) for (const s of states(range(1, 14), start, 1e9)) if (s.view.stop?.number && !s.view.stop.colony) {
    const v = s.view, html = sheet(s, { step: 'stay' }), n = Number(html.match(/<div class="stepper">.*?<b>(\d+)<\/b>/s)?.[1]), state = (k: number) => { const x = s.after(`leave ${k}`); return typeof x === 'string' ? 'no' : x.colonies.find((c) => c.here)!.state }
    if (v.crews <= N.mustStay) continue
    const best = range(1, v.crews - N.mustStay).find((k) => state(k) === 'strong')
    assert.equal(n, best ?? v.crews - N.mustStay, at(s, `${n} crews`))
    if (best) { strong++; assert.match(words(html), /A strong colony/) } else few++
    assert.equal(words(html).includes('Nobody would live'), state(n) === 'dead', at(s))
    assert.ok(buttonsOf(html).some((b) => b.do === `leave ${n}`))
    for (const [id, k] of [['stay-less', n - 1], ['stay-more', n + 1]] as const) { const b = buttonsOf(html).find((x) => x.id === id)!; assert.deepEqual([/data-stay="(-?\d+)"/.exec(b.tag)?.[1], b.off], [`${k}`, k < 1 || k > v.crews - N.mustStay], at(s, id)) }
  }
  assert.ok(strong > 60, `${strong} strong colonies, ${few} worlds where the ship is too small`)
})

// ================================================================================================ suns, the black hole and the two clocks
test('what the page says about a sun is what the rules do there, on its plate, on the card of a world, and in its hint', () => {
  for (const x of SUNS) {
    const n = N.suns[x], short = sunShort(x).join(', '), long = `${SUN[x].good}. ${SUN[x].bad}.`, has = (value: number, re: RegExp) => { for (const text of [short, long]) { const m = text.match(re); assert.ok(m && [String(Math.abs(value)), ['no', 'one', 'two', 'three'][Math.abs(value)]].includes(m[1].toLowerCase()), `${x}: ${value} in “${text}”`) } }
    if (n.loads) has(n.loads, n.loads < 0 ? /(\w+) (?:supply|supplies) less/i : /(\w+) (?:supply|supplies) more/i)
    if (n.farm) has(n.farm, /farms?.*?(\d+)(?: more)? food/i)
    if (n.reactor) has(n.reactor, /reactors?.*?(\d+)(?: more)? energy/i)
    if (n.lab) has(n.lab, /labs?.*?(\d+)(?: more)? knowledge/i)
    if (n.beds) has(n.beds, /homes.*?(\d+)(?: fewer| less)? (?:beds?|crews? less)/i)
    if (n.rays) has(n.rays, /rays.*?(\d+) crews?/i)
    if (n.flight) { has(n.flight, /flight.*?(\d+) turns?/i); assert.ok(short.includes(`flight ${n.flight > 0 ? '+' : '−'}`), short) }
    assert.equal(/dust/i.test(long), !!n.dust)
    assert.equal(/\bcold\b/i.test(long), n.cold === true)
  }
  const seen = new Set<Sun>()
  for (const start of STARTS) for (const s of states(range(1, 20), start, 1e9)) {
    const v = s.view, st = v.stop
    if (!st?.number || !v.sun) continue
    const n = N.suns[v.sun]
    seen.add(v.sun)
    if (!st.world.rock && n.cold !== null) assert.equal(st.world.traits[3], n.cold, at(s, `${SUN[v.sun].name}: the temperature`))
    assert.deepEqual([v.makes.farm, v.makes.reactor, v.makes.lab].map((x, i) => x - later({ saved: { ...s.saved, commands: [] } }).view.makes[(['farm', 'reactor', 'lab'] as const)[i]]), [n.farm, n.reactor, n.lab].map((x, i) => (x ?? 0) + s.saved.commands.filter((c) => c.startsWith('improve ')).map((c) => N.tree.find((y) => c.endsWith(` ${y.key}`))!).filter((y) => y.room === (['farm', 'reactor', 'lab'] as const)[i] && !['harvest-robots', 'self-running-core', 'field-lab', 'seed-boxes'].includes(y.key)).reduce((sum, y) => sum + y.value, 0)), at(s, SUN[v.sun].name))
    if (n.dust && st.next && st.number % 2) assert.ok(st.next.every((w) => w.rock || w.traits.every((x) => x === null) || w.newSun), at(s, 'dust hides the next worlds'))
    if (n.rays) assert.ok(st.rays || st.maps === -1, at(s, 'rays'))
    assert.ok(words(strip(v, '', false, 'sun')).includes(st.next ? 'Where next?' : SUN[v.sun].name.toLowerCase()), at(s))
  }
  assert.deepEqual([...seen].sort(), [...SUNS].sort())
})

test('the black hole: its card, its plate on the map, the line above and its hint name both times, and both clocks run like that', () => {
  let ways = 0, flown = 0, dates = 0
  for (const start of STARTS) for (const s of states(range(1, 14), start, 5)) {
    const v = s.view, next = v.stop?.next?.findIndex((x) => x.hole) ?? -1
    const late = v.outside + 1 !== v.turn, clock = words(top(s)).match(/outside: turn (\d+)/)?.[1], tip = words(tipOf(s, 'turn')).match(/Outside it is turn (\d+)/)?.[1]
    assert.deepEqual([clock, v.over ? clock : tip], late ? [`${v.outside + 1}`, `${v.outside + 1}`] : [undefined, undefined], at(s, 'the second clock stands there only when it differs'))
    if (late) dates++
    if (next < 0) continue
    ways++
    const g = v.stop!.next![next], says = `${turns(g.turns)} for you, ${g.outside} outside`
    assert.equal(g.outside, N.holeTime * g.turns)
    const html = words(map(s, chartOf(s, 'suns')))
    assert.ok(html.includes(`${HOLE.name} ${says}`), at(s, html))
    assert.ok(words(sheet(s, { step: 'next' })).includes(`Past the black hole: ${says}`), at(s))
    assert.match(words(tipOf(s, 'hole')), new RegExp(`${turns(N.holeTime)} pass outside`))
    const u = later(s)
    if (v.stop!.offer?.asks) assert.ok(u.do('offer no') || u.do('offer yes'))
    if (!u.do(`route ${next ? 'right' : 'left'}`)) continue
    u.fly()
    if (u.view.over || u.view.stop) continue
    const t = new Session(u.saved)
    flown++
    assert.equal(t.view.outside - v.outside, N.holeTime, at(t))
    assert.ok(words(strip(t.view, '', true)).endsWith(`outside, ${turns(N.holeTime)} pass in each of yours.`), at(t))
  }
  assert.ok(ways > 25 && flown > 20 && dates > 30, `${ways} ways, ${flown} flown, ${dates} times two clocks`)
})

test('an asteroid: the page says so before you choose it, it shows a landscape, and most of the people that you leave there die', () => {
  let n = 0
  for (const start of STARTS) for (const s of states(range(1, 18), start, 1e9)) {
    const v = s.view, st = v.stop
    for (const [i, w] of (st?.next ?? []).entries()) assert.equal(/An asteroid/.test(words(tipOf(s, `world ${st!.number + 1}-${i}`))), w.rock, at(s, w.name))
    if (st?.next) for (const [i, card] of buttonsOf(sheet(s, { step: 'next' })).filter((b) => b.do?.startsWith('route')).entries()) assert.equal(/An asteroid: it kills most people/.test(card.says), st.next[i].rock, at(s, card.says))
    if (!st?.number) continue
    if (!st.world.rock) continue
    n++
    assert.ok(st.world.traits.every(Boolean) && st.deaths >= 3 && lookOf(v.seed, st.world.name, st.world.traits).ground === 'stone', at(s))
    assert.ok(sheet(s, { step: 'stay' }).includes('data-art="land:rock"') && sheet(s, { step: 'load' }).includes('data-art="land:rock"'), at(s, 'a landscape'))
    if (v.crews > 2) assert.match(words(sheet(s, { step: 'stay', stay: Math.min(3, v.crews - 1) })), /Nobody would live/, at(s))
  }
  assert.ok(n > 5, `${n} asteroids`)
})

// ================================================================================================ the last world, and the end
test('on the last world and after it nobody speaks of a next one', () => {
  const wrong = new Map<string, string>()
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 14), start, 3)) {
    const v = s.view
    if (v.over || (v.stop ? !v.stop.last : v.flight?.world)) continue
    all++
    for (const html of [top(s), strip(v, s.why, false), dialOf(s, false, ui()), earth(v), ...opened(s).map((step) => sheet(s, { step })), ...['hold', 'food', 'energy', 'turn'].map((menu) => sheet(s, { menu })), ...v.colonies.map((c) => colonies(s, ui({ colony: c.id })))]) for (const [x] of html.replace(/<[^>]*>/g, '|').matchAll(/[^.:|]*(next world|you land on turn|when you land|keep it for Earth)[^.:|]*/gi)) if (!wrong.has(x)) wrong.set(x, at(s, `“${x.trim()}”`))
  }
  assert.deepEqual([...wrong.values()], [])
  assert.ok(all > 70, `${all} times`)
})

test('the last thing that you did can be taken back right where it was done, and only as long as it is the last', () => {
  const where: Record<string, Step> = { offer: 'offer', load: 'load', leave: 'stay', home: 'send', ask: 'send', help: 'send' }, seen = new Set<string>()
  for (const start of STARTS) for (const s of states([1, 2, 5, 6, 13], start, 1, start === 'full' ? WAYS[6] : undefined)) {
    const v = s.view, last = s.saved.commands.at(-1) ?? '', [verb, a = ''] = last.split(' '), back = (html: string) => html.includes('data-go="undo">Take it back')
    if (v.over || last === 'improve big-mirror') continue // nobody can forget what it has shown
    assert.equal(!buttonsOf(dialOf(s, false, ui())).find((b) => b.id === 'undo')!.off, verb !== '' && verb !== 'end', at(s, last))
    if (v.stop) for (const id of opened(s)) assert.equal(back(sheet(s, { step: id })), where[verb] === id, at(s, `${last}: ${id}`))
    if (verb === 'build' || verb === 'crew') assert.ok(back(sheet(s, { menu: a })), at(s, last))
    if (verb === 'open' || verb === 'drop') assert.ok(back(sheet(s, { menu: 'hold' })), at(s, last))
    if (verb === 'improve') assert.ok(back(tree(s, a)), at(s, last))
    if (verb === 'ask' || verb === 'help') assert.ok(back(colonies(s, ui({ colony: Number(a) }))), at(s, last))
    seen.add(verb)
    if (v.containers && !seen.has('open')) { const t = press(s, 'open food'); assert.ok(back(sheet(t, { menu: 'hold' })) && !back(sheet(s, { menu: 'hold' })), at(t, 'open')); seen.add('open') }
  }
  for (const verb of [...Object.keys(where), 'build', 'crew', 'open', 'improve']) assert.ok(seen.has(verb), `nobody did "${verb}": ${[...seen]}`)
})

test('the sentence about a run fits its stars, and a lost ship has none', () => {
  const v = new Session({ seed: 1, start: 'first', commands: [] }).view, name = { class: 'the children', worlds: 'the new worlds', ship: 'your own ship' }
  for (let i = 0; i < 64; i++) {
    const n = { class: i % 4, worlds: (i >> 2) % 4, ship: i >> 4 }, all = Object.values(n), who = (stars: number) => list(SIDES.filter((x) => n[x] === stars).map((x) => name[x])), said = verdict({ ...v, over: 'time', sides: { class: { count: 0, stars: n.class }, worlds: { count: 0, stars: n.worlds }, ship: { count: 0, stars: n.ship } } })
    if (new Set(all).size > 1) assert.equal(said, `${cap(who(Math.max(...all)))} came first, and ${who(Math.min(...all))} paid for it.`)
    else assert.match(said, [/not enough for anybody/, /gave all three the same/, /gave all three the same/, /^Nobody paid/][all[0]], `${all}`)
  }
  for (const seed of range(1, 6)) {
    const lost = lostShip(seed, seed % 2 ? 'first' : 'full').view, html = endOfRun(lost)
    assert.equal(lost.over, 'lost')
    assert.ok(html.includes(verdict(lost)) && /no side gets a star/.test(verdict(lost)))
    assert.deepEqual([...html.matchAll(/aria-label="(\d) of 3 stars"/g)].map((m) => m[1]), ['0', '0', '0'])
  }
})

test('the end names what every side has, with its stars, a last message and a last letter, and a line for every turn', () => {
  for (const start of STARTS) for (const seed of range(1, 20)) {
    const v = later({ saved: { seed, start, commands: play(seed, start) } }).view, html = endOfRun(v), all = SIDES.map((x) => v.sides[x])
    assert.equal(v.over, 'time')
    assert.deepEqual([...html.matchAll(/<b>(\d+)<\/b> <span[^>]*aria-label="(\d) of 3 stars"/g)].map((m) => [Number(m[1]), Number(m[2])]), all.map((x) => [x.count, x.stars]), `world ${seed}`)
    for (const x of SIDES) assert.equal(v.sides[x].stars, N.stars[x].filter((n) => v.sides[x].count >= n).length)
    assert.ok(words(html).includes(`${all.reduce((n, x) => n + x.stars, 0)} of 9 stars.`), `world ${seed}`)
    assert.ok(html.includes(lastLetter(v)) && lastWord(v).length > 20 && !html.includes(lastWord(v)), 'the message without a name stands alone, before this page')
    assert.equal(html.split('<tr').length - 2, v.turn - 1, 'one line for every turn')
    const worth = { 1: 0, 2: 1, a: 2, b: 2 }, there = [...v.hexes.map((h) => h.module!).filter((m) => m in v.levels), 'engines' as const], best = Math.max(...there.map((m) => worth[v.levels[m as keyof typeof v.levels]])), tag = words(html).match(new RegExp(v.tree.filter((x) => there.includes(x.room) && worth[x.level] === best).map((x) => x.name).join('|') || '(Farm|Homes)'))
    assert.ok(tag, `world ${seed}: the picture of the ship shows its best room, of ${JSON.stringify(v.levels)}`)
    const other = html.match(/In a new run Earth needs ([^,]*),/)![1]
    assert.ok(!other.includes(v.need) && other.includes(' or '), other)
  }
  for (const seed of range(1, 3)) assert.equal(lastWord(lostShip(seed, 'first').view), '', 'nobody writes to a ship that is lost')
})

test('after the end you can look back: every world where you landed, what became of it, and what you flew past', () => {
  let left = 0, past = 0, named = 0
  for (const start of STARTS) for (const seed of range(1, 24)) {
    const s = new Session({ seed, start, commands: play(seed, start) }), v = s.view, where = `world ${seed} ${start}`, html = map(s, chartOf(s, 'suns')), names = words(html), keys = tips(html)
    assert.ok(v.over, where)
    v.visited.forEach((w, i) => {
      const c = v.colonies.find((x) => x.stop === i), tip = words(tipOf(s, `place ${i}`))
      assert.ok(keys.includes(`place ${i}`), `${where}: ${w.name} is not on the map`)
      assert.ok(tip.startsWith(`${i ? w.name : 'Earth'}, turn ${v.places[i].turn}`), `${where}: ${tip}`)
      if (!i) return
      if (names.includes(w.name)) named++
      assert.ok(!c ? /You have no colony there/.test(tip) : c.state === 'dead' ? /Nobody lives there any more/.test(tip) : tip.includes(crews(c.alive)) && tip.includes(colonyNote(c).text), `${where}: ${tip}`)
      if (c) left++
    })
    assert.equal(s.passed.filter(Boolean).length, N.worlds)
    const route: number[] = []
    s.saved.commands.forEach((c, i, all) => { if (c === 'end') { const k = all.slice(0, i).lastIndexOf('end'), way = all.slice(k + 1, i).filter((x) => x.startsWith('route')).at(-1); if (way) route.push(way.endsWith('right') ? 1 : 0) } })
    if (route.length === N.worlds) assert.deepEqual(s.passed.filter(Boolean).map((w) => w!.side), route.map((x) => 1 - x), `${where}: the side of the way that was not taken`)
    for (const [i, w] of s.passed.entries()) if (w) { past++; assert.ok(!v.visited.some((x) => x.name === w.name) && words(tipOf(s, `world ${i}-${w.side}`)) === `${w.name} You flew past it. Nobody of yours has been there.` && keys.includes(`world ${i}-${w.side}`), `${where}: ${w.name}: ${words(tipOf(s, `world ${i}-${w.side}`))}`) }
    assert.deepEqual(buttonsOf(dialOf(s, false, ui())).filter((b) => !b.off).map((b) => b.go), ['result'], where)
    assert.equal(words(dialOf(s, false, ui()).match(/<p id="says">.*?<\/p>/)![0]), 'To the result')
    assert.ok(endOfRun(v).includes('data-go="look"'), where)
    assert.match(strip(v, '', false, 'suns'), /This is how far you came/)
  }
  assert.ok(left > 80 && past > 250 && named > 270, `${left} colonies, ${past} worlds passed, ${named} of 288 names stand on the map: only two that would lie on each other lose one`)
})

test('the end of a run: the advice names only what happened', () => {
  const kinds = new Set<string>(), others: Plan[] = [...WAYS, { ...PLAN, ask: 'never' }, { ...PLANS.miser, offers: 'no' }]
  let advice = 0
  for (const seed of range(20, 199)) {
    const start = seed % 2 ? 'first' : 'full', commands = seed < 195 ? play(seed, start, others[seed % others.length]) : lostShip(seed, start).saved.commands, v = later({ saved: { seed, start, commands } }).view, said = nextTime(v), end = words(endOfRun(v))
    const of = (side: Side) => v.sides[side].count, more = (side: Side) => (N.stars[side].find((x) => x > of(side)) ?? 99) - of(side)
    assert.ok(end.includes(v.over === 'lost' ? 'no side gets a star' : `${v.sides.class.stars + v.sides.worlds.stars + v.sides.ship.stars} of 9 stars. ${verdict(v)}`), `world ${seed}: ${end.slice(0, 90)}`)
    if (!said) { assert.ok(!/Next time:/.test(end)); continue }
    advice++
    assert.ok(end.includes(words(said).replace(/\bsealed\b/, 'closed')), `world ${seed}: ${said}`)
    const m = (re: RegExp) => said.match(re)?.slice(1), check = (kind: string, ok: unknown) => { kinds.add(kind); assert.ok(ok, `world ${seed}: ${said}`) }, hungry = v.log.find((l) => l.hungry)?.turn
    let x: string[] | undefined
    if ((x = m(/^The food ran out on turn (\d+)/))) check('lost', v.over === 'lost' && hungry === Number(x[0]))
    else if ((x = m(/^(\w+) had a delivery ready for Earth for the last (\d+) turns?, and you did not ask/))) check('ready', v.colonies.some((c) => c.name === x![0] && c.ready && c.waits === Number(x![1]) && !c.sent && c.state !== 'dead'))
    else if ((x = m(/^You still have (\d+) containers?, and you sent none from (\w+)\. One more for Earth/))) {
      const t = later({ saved: { seed, start, commands: [] } }), leave = commands.findIndex((c) => (t.view.stop?.last && c === 'end') || !t.do(c)) // back to the last world, and then the same again with one container more for Earth
      check('containers', v.containers === Number(x[0]) && t.view.stop!.world.name === x[1] && ['home container', ...commands.slice(leave)].every((c) => t.do(c)) && t.view.home.children === v.home.children + 1)
    }
    else if ((x = m(/^You sent no container from (.+?)\. One can leave from each world, sealed or with (\d+) (\w+), and each makes it (\d+) steps? better/))) check('unused', x[0] === list(v.visited.slice(1).filter((w) => !w.given.length).map((w) => w.name)) && of('class') < N.children && String(x.slice(1)) === String([N.container, N.needs[v.need].store, N.containerSteps]))
    else if ((x = m(/^(\w+) was struggling/))) check('weak', v.colonies.some((c) => c.name === x![0] && c.state === 'struggling' && !c.hurried) && more('worlds') === 1)
    else if ((x = m(/^(\w+) struggles because its delivery left before it was ready/))) check('hurt', v.colonies.some((c) => c.name === x![0] && c.state === 'struggling' && c.hurried) && more('worlds') === 1)
    else if (/^One crew more/.test(said)) check('crew', more('ship') === 1)
    else if ((x = m(/^People were hungry on turn (\d+)/))) check('hungry', hungry === Number(x[0]))
    else if ((x = m(/^The first chair was empty on turn (\d+), when it was “([^”]+)” on Earth\./))) check('chair', String(v.home.counts.filter((c) => c.lost).map((c) => [c.turn, N.needs[v.need].words[c.step]])[0]) === String(x))
    else if (/^One strong colony more/.test(said)) check('colony', more('worlds') <= 2)
    else if ((x = m(/^You still had (\d+) knowledge at the end\. (.+) would have cost (\d+)\./))) check('knowledge', v.knowledge.have === Number(x[0]) && v.tree.some((y) => y.name === x![1] && y.price === Number(x![2]) && y.price <= v.knowledge.have && y.state === 'open'))
    else assert.fail(`nobody checks “${said}”`)
  }
  assert.ok(advice > 140, `advice after ${advice} of 180 runs`)
  assert.ok(kinds.size > 6 && ['lost', 'unused', 'chair'].every((k) => kinds.has(k)), [...kinds].join())
})

// ================================================================================================ what people say
test('no world has a sentence that an earlier one in the same run had, and nobody writes the same letter twice', () => {
  let n = 0, all = 0
  for (const seed of range(1, 80)) {
    const start = seed % 2 ? 'first' : 'full', s = later({ saved: { seed, start, commands: [] } }), seen = new Map<string, number>() // the sentence, and the stop where it stood
    let stop = -1, text = ''
    for (const c of play(seed, start)) {
      const v = s.view
      if (v.stop) {
        const here = v.stop.number, line = sight(v)
        if (here === stop) assert.ok(line === text || (v.stop.offer?.what === 'garden' && s.saved.commands.at(-1) === 'offer yes' && /^The old garden grows again/.test(line)), `world ${seed}: “${text}” became “${line}”`) // it shows the same as long as you are there, but for a garden that you repair
        else for (const x of line.split(/(?<=\.) /)) { assert.ok(!seen.has(x), `world ${seed}: “${x}” at stops ${seen.get(x)} and ${here}`); seen.set(x, here); n++ }
        stop = here
        text = line
      }
      s.do(c)
    }
    const mail = s.view.news.map((m) => tell(s.view, m)).filter((t) => t.who !== 'ship').map((t) => t.text)
    assert.equal(new Set(mail).size, mail.length, `world ${seed}: ${mail.sort().join(' | ')}`)
    all += mail.length
  }
  assert.ok(n > 700 && all > 300, `${n} sentences, ${all} letters`)
})

test('in the next run other people write and other sentences come, and the same commands still give the same run', () => {
  /** Everything that a player reads in one run from people and about worlds, without the facts in it. */
  const read = (seed: number) => {
    const s = later({ saved: { seed, start: 'full', commands: [] } }), who = new Set<string>(), said = new Set<string>(), mail = new Map<string, string>()
    for (const c of play(seed, 'full')) {
      s.do(c)
      const v = s.view
      if (v.stop?.number) for (const x of sight(v).split(/(?<=\.) /)) said.add(x)
      if (c === 'end') for (const [i, m] of [...v.news].reverse().entries()) {
        const t = tell(v, m)
        if (t.who !== 'ship') assert.equal(mail.get(`${i}`) ?? t.text, t.text, at(s, 'a letter changes')) // what the ship says about a room is how it is now
        mail.set(`${i}`, t.text)
        if (typeof t.face === 'number') { who.add(WRITERS[t.face].name); for (const x of Object.values(WRITERS[t.face])) if (t.text.includes(x)) said.add(x) }
        else if (t.face) said.add(t.text.replace(/^[^.]* (is|are) here\. /, ''))
      }
    }
    said.add(lastLetter(s.view))
    return { who, said, s }
  }
  const both = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length
  let all = 0, again = 0, without = 0
  for (const seed of range(1, 14)) {
    remember([])
    const a = read(seed), heard = spoken(), plain = read(seed + 1000)
    remember(heard)
    const b = read(seed + 1000)
    assert.equal(both(a.who, b.who), 0, `after world ${seed} somebody writes again: ${[...a.who]} and ${[...b.who]}`)
    assert.deepEqual(b.s.view, plain.s.view, 'only words are different')
    all += b.said.size
    again += both(a.said, b.said)
    without += both(a.said, plain.said)
  }
  remember([])
  assert.ok(again < all / 25 && without > all / 10, `${again} of ${all} sentences come again, and ${without} if nobody remembers`)
})

test('the words and the picture of a world agree: hot, cold or mild, bad air, an asteroid, and no night between two suns', () => {
  const HOT = /noon the stones|air over a fire|melted prints/, COLD = /nine days|falls down as snow|freeze shut|Under the ice/, MILD = /rains every evening|full of sky|open a window|Something like grass/
  const seen = { hot: 0, cold: 0, rock: 0, two: 0 }
  for (const seed of range(1, 60)) for (const s of [later({ saved: { seed, start: 'full', commands: [] } })]) for (const c of play(seed, 'full', PLAN)) {
    const v = s.view, st = v.stop
    if (st?.number && s.saved.commands.at(-1) === 'end') {
      const line = sight(v), { ground, fog } = lookOf(seed, st.world.name, st.world.traits)
      if (st.world.rock) { seen.rock++; assert.equal(ground, 'stone'); assert.doesNotMatch(line, new RegExp(`${HOT.source}|${COLD.source}|${MILD.source}`), line) }
      else if (['scorched', 'desert'].includes(ground) && st.world.traits[3]) { seen.hot++; assert.doesNotMatch(line, COLD, `${ground}: ${line}`); assert.doesNotMatch(line, MILD, line) }
      else if (['ice', 'taiga'].includes(ground) && st.world.traits[3]) { seen.cold++; assert.doesNotMatch(line, HOT, `${ground}: ${line}`); assert.doesNotMatch(line, MILD, line) }
      else if (!st.world.traits[3]) assert.doesNotMatch(line, new RegExp(`${HOT.source}|${COLD.source}`), `${ground}: ${line}`)
      if (v.sun === 'two') { seen.two++; assert.doesNotMatch(line, /night/i) }
      if (!st.world.rock) assert.equal(fog[3] > 0, st.world.traits[0], 'bad air can be seen')
    }
    s.do(c)
  }
  assert.ok(Object.values(seen).every((n) => n > 14), JSON.stringify(seen))
})

test('every letter has a name, stands in one of three groups, and is new only once', () => {
  let fresh = 0, all = 0
  for (const start of STARTS) for (const s of states(range(1, 8), start, 6)) {
    const v = s.view, html = letters(s, ui({ mail: { people: true, earth: true, ship: true } })), shut = letters(s, ui({ mail: { people: false, earth: false, ship: false } })), now = v.news.filter((m) => m.arrives > s.since), text = words(html)
    for (const m of v.news.slice(0, 40)) { const t = tell(v, m); if (t.who !== 'ship') assert.equal(t.age, v.outside - m.out, at(s, 'how old it is')); all++; assert.ok(text.includes(words(t.text)) && t.from.length > 3, at(s, t.text)) }
    const ages = (g: string) => [...html.split(`data-mail="${g}"`)[1].split('</section>')[0].matchAll(/<p class="head">.*?(?:(\d+|one) turns? ago|this turn)/g)].map((m) => (m[1] ? Number(m[1]) || 1 : 0))
    for (const [g, who] of [['people', 'world'], ['earth', 'earth']]) { const real = v.news.filter((m) => (tell(v, m).who === 'world' ? 'world' : tell(v, m).who === 'ship' ? 'ship' : 'earth') === who).map((m) => v.outside - m.out); assert.deepEqual(ages(g), real, at(s, `how old the letters are: ${g}`)) }
    assert.equal([...html.matchAll(/class="new">(\d+) new/g)].reduce((n, m) => n + Number(m[1]), 0), new Set(now.map((m, i) => { const t = tell(v, m); return t.who === 'ship' && !t.face ? t.text : `${i}` })).size, at(s, 'how many are new'))
    assert.equal(tools(s, ui(), false).match(/data-go="letters".*?<\/button>/s)![0].match(/badge">(\d+)/)?.[1] ?? '0', `${now.length}`, at(s))
    assert.ok(!/class="mail"/.test(shut) && (shut.match(/data-mail="/g) ?? []).length === 3)
    fresh += now.length
    if (v.delay && !v.over) assert.match(text, new RegExp(`A letter from Earth needs ${turns(v.delay)}`))
  }
  assert.ok(fresh > 150 && all > 2000, `${fresh} new, ${all} letters`)
})

