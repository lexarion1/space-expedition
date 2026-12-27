/** The worlds and the people on the page: colonies, suns, asteroids, the black hole, the end of a run, and what everybody writes. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import { CARELESS, PLAN, PLANS, type Plan } from '../play/player.ts'
import { N, type Sun } from '../src/rules/numbers.ts'
import { act, newRun, Refusal, result, type Run, type Side } from '../src/rules/run.ts'
import { type View } from '../src/rules/view.ts'
import { SUNS, type Offer } from '../src/rules/world.ts'
import { lookOf } from '../src/screen/looks.ts'
import { SEATS } from '../src/screen/art.ts'
import { brightRun, classPage, endOfRun, rules, title } from '../src/screen/pages.ts'
import { colonies, consoleOf, dialOf, earth, flightOf, leads, letters, map, nextStep, openColony, readyNow, stepsOf, strip, sunShort, tipOf, tools, top, tree, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { outside } from '../src/screen/shape.ts'
import { awaySeats, cap, children, colonyNote, crews, HOLE, lastLetter, lastWord, list, lostNames, lostSeats, nextTime, OFFER, people, remember, SIDE, SIDES, sight, speaker, spoken, stepName, story, SUN, sunSight, tell, turns, verdict, WRITERS } from '../src/text/words.ts'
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

test('the last thing that you did can be taken back right where it was done', () => {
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

test('everything that was done on this turn can be taken back beside its answer, and the button says how much goes with it', () => {
  let one = 0, more = 0
  for (const start of STARTS) for (const s of states([1, 5, 9, 13], start, 3)) {
    if (s.view.over) continue
    const all = s.saved.commands, first = all.lastIndexOf('end') + 1, units = Array.from({ length: 40 }, (_, i) => s.done(i + 1)).filter(Boolean)
    if (all.includes('improve big-mirror', first) || all.slice(first).some((c) => c.startsWith('improve'))) continue // what it has shown cannot be forgotten
    assert.equal(units.length, all.length - first, at(s))
    for (const [i, what] of units.entries()) {
      const n = s.back(what)
      assert.ok(n >= 1 && n <= i + 1, at(s, what))
      const t = press(s)
      t.looked.add('offer').add('load').add('stay').add('send').add('next')
      assert.ok(t.undo(n), at(s, what))
      assert.deepEqual(t.saved.commands, all.slice(0, all.length - n), at(s, what))
      if (/^(offer|leave|route)/.test(what)) assert.ok(!t.looked.has(({ offer: 'offer', leave: 'stay', route: 'next' } as const)[what.split(' ')[0] as 'offer']), at(s, `${what} is asked again`))
      if (/^(offer|leave|home)/.test(what)) {
        const html = sheet(s, { step: ({ offer: 'offer', leave: 'stay', home: 'send' } as const)[what.split(' ')[0] as 'offer'] })
        assert.ok(words(html).includes(n === 1 ? 'Take it back' : `Take it back, and ${n - 1} thing${n > 2 ? 's' : ''} after it`), at(s, `${what}: ${n}`))
        if (n > 1) { more++; assert.ok(html.includes(`data-steps="${n}"`)) } else one++
      }
    }
    assert.equal(s.back('offer yes', 'nothing'), units.includes('offer yes') ? units.indexOf('offer yes') + 1 : 0)
  }
  assert.ok(one > 5 && more > 5, `${one} at once, ${more} with more`)
})

test('nobody is asked to stay on an asteroid, or where more than three crews would die, but the button is there', () => {
  let rocks = 0, deadly = 0
  for (const start of STARTS) for (const s of states(range(1, 16), start, 1)) {
    const st = s.view.stop
    if (!st?.number || s.view.over || !(st.world.rock || st.deaths > 3)) continue
    const t = press(s), seen: string[] = []
    for (let step = nextStep(t); step && seen.length < 9; step = leads(t, step)) { seen.push(step); t.looked.add(step) }
    assert.ok(!seen.includes('stay'), at(s, `${seen}`))
    const stay = stepsOf(s).find((x) => x.id === 'stay')!
    assert.equal(!stay.no, st.last || s.view.crews > N.mustStay ? !stay.no : false, at(s))
    if (!stay.no && !st.colony && s.view.crews > N.mustStay) assert.match(words(tipOf(s, 'step-of stay')), /Too many would die here|Done/, at(s))
    if (st.world.rock) rocks++; else deadly++
  }
  assert.ok(rocks > 5 && deadly > 5, `${rocks} rocks, ${deadly} deadly worlds`)
})

test('the sentence about a run fits its stars and its children, never hides a lost child, blames nobody if every side is well, and a lost ship has none', () => {
  const v = new Session({ seed: 1, start: 'first', commands: [] }).view, name = { class: 'the children', worlds: 'the new worlds', ship: 'your own ship' }
  for (const count of range(0, N.children)) for (let i = 0; i < 16; i++) {
    const n = { class: N.stars.class.filter((x) => count >= x).length, worlds: i % 4, ship: i >> 2 }, all = Object.values(n), most = Math.max(...all), least = Math.min(...all), gone = N.children - count, who = (is: (x: Side) => boolean) => list(SIDES.filter(is).map((x) => name[x]))
    const said = verdict({ ...v, over: 'time', sides: { class: { count, stars: n.class }, worlds: { count: 0, stars: n.worlds }, ship: { count: 0, stars: n.ship } } }), at = `${all}, ${count} children: ${said}`, paid = said.match(/, and (.*) paid for it\./)?.[1]
    assert.equal(said.includes(`${children(gone)} ${gone === 1 ? 'is' : 'are'} lost.`), gone > 0, at)
    assert.ok(!gone || !/Nobody paid|children.*all well/.test(said), at)
    if (/children came first/i.test(said)) assert.ok(n.class === most && (n.class === 3 || !gone), at)
    for (const x of SIDES) if (new RegExp(`${name[x]}.* came first`, 'i').test(said)) assert.ok(n[x] === most && most > 1, at)
    if (least > 1) { assert.ok(!paid && !/fared|not enough/.test(said), at); continue }
    if (most === least) { assert.match(said, [/not enough for anybody/, /gave all three the same/][most], at); continue }
    if (paid) assert.equal(paid, who((x) => n[x] === least || (x === 'class' && gone >= N.children / 3 && n.class < most)), at)
    if (most === 1) assert.ok(said.startsWith(`It was not enough. Only ${who((x) => n[x] === 1)} got a star.`), at)
    else if (n.class === 2 && most === 2) assert.ok(said.includes(` Still, ${children(gone)} are lost.`), at)
    else assert.ok(paid && said.startsWith(`${cap(who((x) => n[x] === most))} came first`), at)
  }
  for (const seed of range(1, 6)) {
    const lost = lostShip(seed, seed % 2 ? 'first' : 'full').view, html = endOfRun(lost)
    assert.equal(lost.over, 'lost')
    assert.ok(html.includes(verdict(lost)) && /no side gets a star/.test(verdict(lost)))
    assert.deepEqual([...html.matchAll(/aria-label="(\d) of 3 stars"/g)].map((m) => m[1]), ['0', '0', '0'])
  }
})

test('the end names what every side has, with its stars, a last message and a last letter, and shows the whole ship', () => {
  for (const start of STARTS) for (const seed of range(1, 20)) {
    const v = later({ saved: { seed, start, commands: play(seed, start) } }).view, html = endOfRun(v), all = SIDES.map((x) => v.sides[x])
    assert.equal(v.over, 'time')
    assert.deepEqual([...html.matchAll(/<b>(\d+)<\/b> <span[^>]*aria-label="(\d) of 3 stars"/g)].map((m) => [Number(m[1]), Number(m[2])]), all.map((x) => [x.count, x.stars]), `world ${seed}`)
    for (const x of SIDES) assert.equal(v.sides[x].stars, N.stars[x].filter((n) => v.sides[x].count >= n).length)
    assert.ok(words(html).includes(`${all.reduce((n, x) => n + x.stars, 0)} of 9 stars.`), `world ${seed}`)
    assert.ok(html.includes(lastLetter(v)) && lastWord(v).length > 20 && !html.includes(lastWord(v)), 'the message without a name stands alone, before this page')
    assert.match(speaker(v), /You are at the edge.*voice.*none of your worlds/, 'the player is told where they are, and who speaks')
    assert.ok(!html.includes(speaker(v)))
    const living = v.colonies.filter((c) => c.alive && c.state !== 'dead'), shown = html.match(/<p class="tag">(\w+): (\d+) crews?/)
    if (!living.length) assert.ok(words(html).includes('Nobody lives out there') && !shown, `world ${seed}`)
    else {
      const best = living.find((c) => c.name === shown?.[1] && c.alive === Number(shown[2]))!
      assert.ok(best && living.every((c) => c.state !== 'strong' || (best.state === 'strong' && best.alive >= c.alive)), `world ${seed}: the picture shows the colony that did best, and not ${shown}`)
    }
    assert.equal(html.split('<svg x=').length - 1, v.hexes.length + outside(v).engines.length + 1, `world ${seed}: the whole ship, with its engines and the bridge`)
    const other = html.match(/In a new run Earth needs ([^,]*),/)![1]
    assert.ok(!other.includes(v.need) && other.includes(' or '), other)
  }
  for (const seed of range(1, 3)) assert.equal(lastWord(lostShip(seed, 'first').view), '', 'nobody writes to a ship that is lost')
})

test('the class: everybody is here, away or lost, the page says how many of each, and the first candles stand on desks that you see whole', () => {
  const seen = { all: 0, away: 0, lost: 0 }
  for (const start of STARTS) for (const s of states(range(1, 12), start, 3)) {
    const v = s.view, lost = lostSeats(v), away = awaySeats(v), all = v.home.children, here = all - away.length, says = words(classPage(v)), where = at(s, says)
    assert.deepEqual([lost.length, new Set([...lost, ...away]).size], [N.children - all, lost.length + away.length], where)
    assert.ok(lost.slice(0, 18).every((i) => i < 18) && SEATS.slice(0, 18).every((x) => x.seat.every(([, y]) => y < 0.9)), `${where}: ${lost}`)
    assert.ok(says.startsWith(away.length ? `${here ? children(here) : 'Nobody'} here, ${away.length} ${away.length === 1 ? 'stays' : 'stay'} at home ` : `${children(all)} in the class `), where)
    assert.equal(number(says, /(\d+) stays? at home for now/), away.length, where)
    assert.equal(number(words(earth(v)), /(\d+) stays? at home/), away.length, at(s, 'beside the class, in the panel'))
    assert.doesNotMatch(says + words(earth(v)), /\d away/, where)
    assert.equal(/They come back when it gets better/.test(says), away.length > 0, where)
    assert.ok(says.includes(lost.length ? `Lost for good: ${list(lostNames(v))}.` : 'Nobody is lost.'), where)
    seen.all++; if (away.length) seen.away++; if (lost.length) seen.lost++
  }
  assert.ok(seen.away > 50 && seen.lost > 50 && seen.away < seen.all, JSON.stringify(seen))
})

test('the first screen: "All rules and numbers" are those of the run that the bright button starts', () => {
  const s = new Session({ seed: 5, start: 'full', commands: [] })
  for (const played of [false, true]) for (const run of [null, s.view, { ...s.view, start: 'first' as const }]) {
    const main = title(played, run).match(/<button[^>]*data-(?:start|go)="(\w+)"[^>]*class="main"/)![1]
    assert.equal(brightRun(played, run), main === 'resume' ? run!.start : main === 'full' ? 'full' : 'first', `${played} ${run?.start}: ${main}`)
  }
  assert.notEqual(rules('first'), rules('full'))
})

test('turn by turn: every line shows what the player saw when that turn began, and the last one is the edge', () => {
  let started = 0, hungry = 0
  for (const seed of [...range(1, 12), ...range(301, 304)]) {
    const start = seed % 2 ? 'first' : 'full', commands = seed < 300 ? play(seed, start) : lostShip(seed, start).saved.commands, t = later({ saved: { seed, start, commands: [] } }), seen: (string | number)[][] = []
    const look = () => { const v = t.view; seen.push([v.turn, stepName(v.need, v.home.step), v.home.children, v.crews, v.stores.food, v.stores.energy, v.stores.materials, v.hexes.length]) }
    look()
    for (const c of commands) { t.do(c); if (c === 'end') look() }
    const v = t.view, html = endOfRun(v), rows = [...html.matchAll(/<tr class="[^"]*">(.*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<td>(.*?)<\/td>/g)].map((x) => words(x[1])))
    assert.deepEqual(rows.map((r) => r.slice(0, -1)), seen.map((r) => r.map(String)), `world ${seed}`)
    assert.equal(rows.at(-1)!.at(-1), v.over === 'lost' ? 'Nobody is left aboard' : 'The edge')
    v.log.forEach((l, i) => { assert.equal(/hungry/.test(rows[i].at(-1)!), l.hungry); if (l.bought.length) started++; if (l.hungry) hungry++ })
    assert.ok(!/class="scroll/.test(html) && /<details><summary>Turn by turn<\/summary><p[^>]*>[^<]*when the turn began/.test(html), 'the table has no box of its own that keeps the wheel, and says of which moment it speaks')
  }
  assert.ok(started > 50 && hungry > 4, `${started} ${hungry}`)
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

const ALONE = /One more container, or one other delivery, answer or number of crews, would not have won a star without losing another one\./, ANSWERS = ['offer', 'ask', 'help', 'end'] // before each of these somebody more can stay, and after it perhaps not
/** The same run, but everybody whom it leaves on a world is left there one by one. */
const apart = (commands: string[]) => commands.flatMap((c) => (c.startsWith('leave ') ? Array<string>(Number(c.slice(6))).fill('leave 1') : [c]))
/** The same commands again: with one more before the one with the number at, or without those with the numbers out. What is said to a colony goes to the one with the same name. null: another big decision is refused then. */
function again(end: Run, { at, add, out = [] }: { at: number; add?: string; out?: number[] }, about = ''): Run | null {
  const run = newRun(end.seed, end.start, end.setup), was = newRun(end.seed, end.start, end.setup), id = (name: string) => run.colonies.findIndex((c) => c.name === name) + 1, can = (r: Run, c: string) => { try { act(r, c); return true } catch (e) { if (e instanceof Refusal) return false; throw e } }
  for (const [i, c] of end.commands.entries()) {
    const [verb, n] = c.split(' '), name = ['ask', 'help'].includes(verb) ? was.colonies[Number(n) - 1].name : null, here = !name ? c : id(name) ? c.replace(/\d+/, `${id(name)}`) : null
    act(was, c)
    if (run.over) continue
    if (i === at && add && !can(run, add)) return null
    if (!out.includes(i) && here && !can(run, here) && name !== about && ['end', 'route', 'leave', 'offer', 'home', 'ask', 'help'].includes(verb)) return null
  }
  return run
}
test('the end of a run: the side with the fewest things missing, and one decision of this run that really would have brought what is said, with its price', () => {
  const kinds: Record<string, number> = {}, others: Plan[] = [...WAYS, { ...PLAN, ask: 'never' }, { ...PLANS.miser, offers: 'no' }, { ...PLAN, send: 'never' }, { ...PLANS.founder, help: 'never' }, CARELESS]
  const one = { class: 'child', worlds: 'point', ship: 'crew' }, sum = (x: View['sides']) => SIDES.reduce((n, y) => n + x[y].stars, 0)
  for (const seed of range(20, 239)) {
    const start = seed % 2 ? 'first' : 'full', whole = seed < 232 ? play(seed, start, others[seed % others.length]) : lostShip(seed, start).saved.commands, commands = seed % 3 ? whole : apart(whole), v = later({ saved: { seed, start, commands } }).view, said = nextTime(v), end = words(endOfRun(v)), at = `world ${seed} ${start}: ${said}`, add = (x: string) => { kinds[x] = (kinds[x] ?? 0) + 1 }
    assert.ok(end.includes(v.over === 'lost' ? 'no side gets a star' : `${sum(v.sides)} of 9 stars. ${verdict(v)}`), `world ${seed}: ${end.slice(0, 90)}`)
    if (!said) { assert.ok(!/Next time:|still possible/.test(end) && sum(v.sides) === 9); add('all stars'); continue }
    assert.ok(end.includes(words(said).replace(/\bsealed\b/, 'closed')) && end.includes(v.over === 'lost' ? 'Next time:' : 'What was still possible:'), at)
    assert.doesNotMatch(said, /you did not|you sent no|undefined|NaN/i, 'nobody is blamed')
    const m = (re: RegExp) => said.match(re)?.slice(1)
    if (v.over === 'lost') { assert.equal(Number(m(/^The food ran out on turn (\d+)/)![0]), v.log.findLast((l, i) => l.hungry && !v.log[i - 1]?.hungry)!.turn, at); add('lost'); continue }
    // the side that is nearest: the numbers on the same page say so
    const miss = (x: Side) => (N.stars[x].find((n) => n > v.sides[x].count) ?? Infinity) - v.sides[x].count, least = Math.min(...SIDES.map(miss)), near = SIDES.filter((x) => miss(x) === least), [who, what] = m(/^(.*?) (?:was|were) nearest to the next star: (.*?) (?:was|were) missing\./)!
    assert.equal(who.toLowerCase(), list(near.map((x) => SIDE[x].name.toLowerCase())), at)
    assert.deepEqual([...what.matchAll(/(\d+) (child|point|crew)/g)].map((x) => [Number(x[1]), x[2]]), near.map((x) => [least, one[x]]), at)
    const left = m(/You left (\d+) crews? on worlds(?:: (all|\d+) of them died)?, and the new worlds have (\d+) points?/)
    if (left) { const all = v.colonies.reduce((n, c) => n + c.left, 0), dead = v.colonies.reduce((n, c) => n + Math.max(0, c.left - Math.max(0, c.alive - c.natives)), 0); assert.deepEqual([Number(left[0]), left[1] === 'all' ? all : Number(left[1] ?? 0), Number(left[2])], [all, dead, v.sides.worlds.count], at); add('left') }
    if (commands.length > whole.length) { assert.deepEqual(v.missed, later({ saved: { seed, start, commands: whole } }).view.missed, `${at}: how often they were left in one go changes nothing`); add('one by one') }
    const { missed } = v, alone = ALONE.test(said)
    if (!missed) { assert.ok(alone && !/The decision that mattered most/.test(said), at); add('nothing'); continue }
    // every number that the other decision would have brought, and what it would have cost
    const then = said.slice(said.indexOf('were missing.') + 1), up = SIDES.filter((x) => missed.sides[x].count > v.sides[x].count), down = SIDES.filter((x) => missed.sides[x].count < v.sides[x].count), won = sum(missed.sides) - sum(v.sides), get = { class: /(\d+) child(?:ren)? would sit in the class/, worlds: /the new worlds would have (\d+) points?/, ship: /(\d+) crews? would be aboard/ }
    assert.ok(up.length && SIDES.every((x) => missed.sides[x].stars >= v.sides[x].stars), `${at}: no side loses a star`)
    for (const x of SIDES) assert.equal(Number(then.match(get[x])?.[1] ?? -1), up.includes(x) ? missed.sides[x].count : -1, at)
    assert.equal(then.match(/The price: (.*), and no star less\./)?.[1], down.length ? list(down.map((x) => `${SIDE[x].count(missed.sides[x].count)} instead of ${v.sides[x].count}`)) : undefined, at)
    assert.equal(Number(then.match(/: (\d) stars? more\./)?.[1] ?? 0), won, at)
    assert.equal(alone, !won, at)
    add(missed.what)
    // and it is true: the same commands again, with this one thing changed
    const run = newRun(seed, start), turns: number[] = [], id = (name: string) => v.colonies.findIndex((c) => c.name === name) + 1
    for (const c of commands) { turns.push(run.turn); act(run, c) }
    const last = (turn: number) => commands.findIndex((c, i) => c === 'end' && turns[i] === turn), all = (...verbs: string[]) => commands.flatMap((x, i) => (verbs.some((c) => x.startsWith(c)) && turns[i] === missed.turn ? [i] : [])), k = last(missed.turn), leaves = all('leave'), stayed = leaves.reduce((n, i) => n + Number(commands[i].split(' ')[1]), 0)
    const say = { ask: { at: k, add: `ask ${id(missed.name)}` }, wait: { at: last(missed.until ?? missed.turn), add: missed.until ? `ask ${id(missed.name)}` : undefined, out: all('ask ' + id(missed.name)).slice(0, 1) }, send: { at: k, add: `home ${missed.sealed ? 'container' : 'hold'}` }, help: { at: k, add: `help ${id(missed.to)} ${missed.store ?? 'container'}` }, stay: all(...ANSWERS).reverse().map((at) => ({ at, add: `leave ${missed.n}` })), less: { at: leaves[0], out: leaves, add: stayed > missed.n ? `leave ${stayed - missed.n}` : undefined }, answer: { at: all('offer')[0], out: all('offer'), add: `offer ${missed.answer === 'yes' ? 'no' : 'yes'}` } }[missed.what]
    const ends = [say].flat().flatMap((x) => again(run, x, missed.to || missed.name) ?? []), t = ends.find((x) => isDeepStrictEqual(result(x), missed.sides)) ?? ends[0]
    if (missed.what === 'less') assert.equal(Number(said.match(/If only (\d+) had stayed there/)?.[1] ?? 0), stayed - missed.n, at)
    assert.deepEqual(result(t), missed.sides, at)
    // what the sentence says about a delivery: when you asked, when it would have left, and if it was ready
    if (missed.what === 'ask' || missed.what === 'wait') {
      const mine = v.colonies.find((c) => c.name === missed.name)!, sent = t.colonies.find((c) => c.name === missed.name)!.sent, on = missed.what === 'ask' ? missed.turn : missed.until
      if (on) assert.deepEqual(sent, { ...sent, turn: on, hurried: missed.hurried, taken: false }, at)
      if (/had a delivery ready|when its delivery was ready/.test(said)) assert.equal(sent!.hurried, false, at)
      if (/nobody asked/.test(said)) assert.ok(!mine.sent || mine.sent.taken, at)
      if (missed.what === 'wait') { assert.ok(said.includes(`ou ${mine.hurried ? `hurried ${mine.name}` : `asked ${mine.name} for its delivery`} on turn ${mine.sent!.turn}.`), at); add(on ? 'later' : 'not at all') }
      if (missed.hurried) add('hurry')
    }
    add('played again')
  }
  assert.ok(['ask', 'hurry', 'wait', 'send', 'help', 'stay', 'less', 'answer', 'nothing', 'left', 'lost', 'one by one'].every((x) => kinds[x] > 2) && kinds['played again'] > 20, JSON.stringify(kinds))
})

test('when the page says that nothing alone would have won a star, that is true: one more container or delivery, a delivery on another turn, the other answer, more or fewer crews', () => {
  let none = 0, played = 0
  const plans = [...WAYS, { ...PLAN, ask: 'never' }, CARELESS] as Plan[], runs = [...[...range(300, 370), 372].map((seed) => [seed, seed % 2 ? 'first' : 'full', plans[seed % plans.length]] as const), [217, 'full', PLANS.impatient] as const] // in world 217 more people could stay only before the answer to the offer, and in 372 it helps only if two fewer stay, who were left one by one
  for (const [seed, start, plan] of runs) {
    const commands = seed % 3 ? play(seed, start, plan) : apart(play(seed, start, plan)), end = newRun(seed, start), v = later({ saved: { seed, start, commands } }).view
    if (v.over !== 'time' || !ALONE.test(nextTime(v) ?? '')) continue
    none++
    const all: { at: number; add?: string; out?: number[]; about?: string }[] = []
    let left: number[] = [], here = 0
    for (const [i, c] of commands.entries()) {
      const [verb, a] = c.split(' '), ids = range(1, end.colonies.length), about = end.world.name
      if (ANSWERS.includes(verb) && end.atStop && end.stop) all.push(...range(1, end.crews).map((n) => ({ at: i, add: `leave ${n}`, about })))
      if (c === 'end') all.push(...['home hold', 'home container', ...ids.flatMap((id) => [`ask ${id}`, ...['container', 'food', 'energy', 'materials'].map((x) => `help ${id} ${x}`)])].map((add) => ({ at: i, add })))
      if (verb === 'ask') all.push({ at: i, out: [i] }, ...commands.flatMap((x, k) => (k > i && x === 'end' ? [{ at: k, add: c, out: [i] }] : [])))
      if (verb === 'offer') all.push({ at: i, out: [i], add: a === 'yes' ? 'offer no' : 'offer yes' })
      if (verb === 'leave') { left.push(i); here += Number(a) }
      if (c === 'end') { const out = left; all.push(...range(0, here - 1).map((n) => ({ at: out[0], out, add: n ? `leave ${n}` : undefined, about }))); left = []; here = 0 }
      act(end, c)
    }
    for (const x of all) {
      const t = again(end, x, x.about)
      if (t?.over !== 'time') continue
      played++
      const is = result(t)
      assert.ok(SIDES.some((y) => is[y].stars < v.sides[y].stars) || SIDES.every((y) => is[y].stars === v.sides[y].stars), `world ${seed} ${start}: ${JSON.stringify(x)} wins a star: ${JSON.stringify(is)} and not ${JSON.stringify(v.sides)}`)
    }
  }
  assert.ok(none > 25 && played > 1200, `${none} runs, ${played} other ends`)
})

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

test('the edge: in every run it comes between the first and the last turn that the card of the world names, and from the choice of the last world on the way names the turn', () => {
  let sure = 0, open = 0, changed = 0
  for (const start of STARTS) for (const seed of range(1, 40)) {
    const s = later({ saved: { seed, start, commands: [] } }), said: { edge: [number, number]; engines: number; text: string }[] = []
    for (const c of play(seed, start)) {
      const v = s.view, st = v.stop, picked = st?.next && st.route !== null ? st.next[st.route] : null, text = at(s, 'the edge'), turn = v.places.at(-1)!.turn, last = st?.number === N.worlds - 1
      if (picked && c === 'end') said.push({ edge: picked.edge, engines: v.engines.turns, text }) // until you fly you may still pick the other one
      if (last) for (const x of st!.next!) assert.equal(x.edge[0], x.edge[1], `${text}: each card of the last world names one turn`)
      if (last && picked) assert.equal(turn, picked.edge[0], text)
      if (st ? st.last || (last && picked) : !v.flight!.world || v.flight!.world.name === v.places.find((x) => x.number === N.worlds)?.name) { assert.ok(turn, `${text}: the way names the edge as soon as it is sure`); if (!last) said.push({ edge: [turn, turn], engines: v.engines.turns, text }); sure++ } else open++
      s.do(c)
    }
    const v = s.view
    if (v.over === 'time') for (const x of said) if (x.engines === v.engines.turns) assert.ok(x.edge[0] <= v.turn && v.turn <= x.edge[1], `${x.text}: between ${x.edge}, and it came on turn ${v.turn}`); else { changed++; assert.ok(x.edge[1] >= v.turn, `${x.text}: better engines only make it sooner`) }
  }
  assert.ok(sure > 300 && open > 1000 && changed > 20, `${sure} times sure, ${open} times not, ${changed} times with other engines`)
})

test('every offer is told in three ways: with the same people and the same choice, short enough, and never twice in the same way', () => {
  const O = N.offers, facts: Record<Offer, RegExp[]> = {
    wreck: [new RegExp(`${people(O.wreck.crews)} (hungry )?people`), new RegExp(`${O.wreck.containers} closed containers`), /Earth/, /sinking/, /one half|only one|not both/], sleepers: [new RegExp(`${people(O.sleepers.crews)} people`), /wake/i, /Earth/], mine: [/One crew|\d+/, /traders/i, /for good|not only for a while/, /Earth/],
    station: [/books/, /store/, /falls|falling|comes down/, /Earth/], engine: [/engine/, /energy/, /build it in|fix it/], freighter: [/Earth/, /half/, /no hurry|not soon|slow/],
    valley: [/days/, /children/, /nobody (would )?carr/, /box for Earth/], village: [new RegExp(`${people(O.village.alive)} people|${people(O.village.alive)} of them`), new RegExp(people(O.village.crews)), /share/, /walk on|go deeper/], settlers: [new RegExp(`${people(O.settlers.crews)} people`), new RegExp(people(O.settlers.alive)), /supplies/, /walk on/], garden: [/garden|well/, /finish|go on/i],
  }
  const all = Object.entries(OFFER) as [Offer, (typeof OFFER)[Offer]][]
  assert.equal(new Set(all.flatMap(([, x]) => [...x.stories, ...(x.inside ?? [])])).size, 3 * (all.length + 6))
  for (const [what, { stories, inside }] of all) for (const text of [...stories, ...(inside ?? [])]) {
    for (const x of facts[what]) assert.match(text, x, `${what}: ${text}`)
    assert.ok(text.length > 90 && text.length < 296, `${what}: ${text.length} letters`)
    assert.ok(!/undefined|NaN|\b(flaws?|idle|loads?|orders?|claims?|rivals?|traits?|sealed|modules?|hex|stars?|home)\b/i.test(text), text)
  }
  const told: Partial<Record<Offer, Set<string>>> = {}
  let was: string[] = []
  for (const seed of range(1, 60)) {
    remember(was)
    const s = later({ saved: { seed, start: 'full', commands: [] } }), now = new Set<string>()
    for (const c of play(seed, 'full')) {
      const what = s.view.stop?.offer?.what
      if (what) { const text = story(s.view); assert.equal(story(s.view), text); assert.ok([...OFFER[what].stories, ...(OFFER[what].inside ?? [])].includes(text) && !was.includes([...spoken()].filter((x) => x.startsWith(`story ${what}`)).join()), at(s, text)); now.add(text); (told[what] ??= new Set()).add(text) }
      s.do(c)
    }
    was = spoken()
  }
  remember([])
  for (const [what, x] of all) { const n = [x.stories, x.inside ?? []].map((y) => y.filter((t) => told[what]!.has(t)).length); assert.ok(n[0] + n[1] > 2 && (!x.inside || n[1]), `${what} is told in ${n} ways`) }
})

test('in the next run other people write and other sentences come, and the same commands still give the same run', () => {
  /** Everything that a player reads in one run from people and about worlds, without the facts in it. */
  const read = (seed: number) => {
    const s = later({ saved: { seed, start: 'full', commands: [] } }), who = new Set<string>(), said = new Set<string>(), own = new Set<string>(), mail = new Map<string, string>() // own: how a sun, an offer, the last letter and the last word were told
    for (const c of play(seed, 'full')) {
      s.do(c)
      const v = s.view
      if (v.stop?.number) { for (const x of sight(v).split(/(?<=\.) /)) said.add(x); for (const x of [sunSight(v), v.stop.offer ? story(v) : ''].filter(Boolean)) { said.add(x); own.add(x) } }
      if (c === 'end') for (const [i, m] of [...v.news].reverse().entries()) {
        const t = tell(v, m)
        if (t.who !== 'ship') assert.equal(mail.get(`${i}`) ?? t.text, t.text, at(s, 'a letter changes')) // what the ship says about a room is how it is now
        mail.set(`${i}`, t.text)
        if (typeof t.face === 'number') { who.add(WRITERS[t.face].name); for (const x of Object.values(WRITERS[t.face])) if (t.text.includes(x)) said.add(x) }
        else if (t.face) said.add(t.text.replace(/^[^.]* (is|are) here\. /, ''))
      }
    }
    for (const x of [lastLetter(s.view), lastWord(s.view)].filter(Boolean)) { said.add(x); own.add(x) }
    return { who, said, s, own }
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
    assert.equal(both(a.own, b.own), 0, `after world ${seed} it is told in the same words: ${[...a.own].filter((x) => b.own.has(x))}`)
    all += b.said.size
    again += both(a.said, b.said)
    without += both(a.said, plain.said)
  }
  remember([])
  assert.ok(again < all / 25 && without > all / 10, `${again} of ${all} sentences come again, and ${without} if nobody remembers`)
})

test('the words and the picture of a world agree: hot, cold or mild, bad air, an asteroid, and no night between two suns', () => {
  const HOT = /noon the stones|air over a fire|melted prints/, COLD = /nine days|falls down as snow|freeze shut|Under the ice/, MILD = /rains every evening|full of sky|open a window|Something like grass/
  const SEEN: [RegExp, string[]][] = [[/\bsea\b/, ['ocean']], [/\blakes?\b/, ['green', 'steppe', 'desert', 'taiga']], [/(?<!Old )\bice\b/, ['ice', 'taiga', 'stone']], [/\bsnow\b/, ['ice', 'taiga', 'steppe']], [/\bgrass\b/, ['green', 'steppe']], [/\bmatches\b|yellow/i, ['green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched']], [/\bsand\b/, ['desert']], [/\briver runs\b|It rains/, ['green', 'ocean']]]
  const seen = { hot: 0, cold: 0, rock: 0, two: 0 }, shown = new Set<RegExp>()
  for (const seed of range(1, 60)) for (const s of [later({ saved: { seed, start: 'full', commands: [] } })]) for (const c of play(seed, 'full', PLAN)) {
    const v = s.view, st = v.stop
    if (st?.number && s.saved.commands.at(-1) === 'end') {
      const line = sight(v), { ground, fog } = lookOf(seed, st.world.name, st.world.traits)
      if (st.world.rock) { seen.rock++; assert.equal(ground, 'stone'); assert.doesNotMatch(line, new RegExp(`${HOT.source}|${COLD.source}|${MILD.source}`), line) }
      else if (['scorched', 'desert'].includes(ground) && st.world.traits[3]) { seen.hot++; assert.doesNotMatch(line, COLD, `${ground}: ${line}`); assert.doesNotMatch(line, MILD, line) }
      else if (['ice', 'taiga'].includes(ground) && st.world.traits[3]) { seen.cold++; assert.doesNotMatch(line, HOT, `${ground}: ${line}`); assert.doesNotMatch(line, MILD, line) }
      else if (!st.world.traits[3]) assert.doesNotMatch(line, new RegExp(`${HOT.source}|${COLD.source}`), `${ground}: ${line}`)
      if (v.sun === 'two') { seen.two++; assert.doesNotMatch(line, /night/i) }
      if (!st.world.rock && ground !== 'rock') assert.equal(fog[3] > 0, st.world.traits[0], 'bad air can be seen')
      if (ground === 'rock') assert.ok(st.world.traits[0] ? !fog[3] : fog[2] > fog[0], 'a grey moon has no yellow fog: its sky is black, or blue if there is air')
      for (const [words, where] of SEEN) if (words.test(line)) { shown.add(words); assert.ok(where.includes(ground), `${ground}: ${line}`) }
    }
    s.do(c)
  }
  assert.ok(Object.values(seen).every((n) => n > 14), JSON.stringify(seen))
  assert.equal(shown.size, SEEN.length)
})

test('the picture of an offer fits the world: in the open only where people can breathe and the ground is the same, else under a dome or in a cave, and the words say so', () => {
  const seen = new Map<string, Set<boolean>>(), OPEN = { valley: ['green'], garden: ['green', 'steppe', 'desert'], village: ['steppe', 'desert'], wreck: ['steppe'], mine: ['green', 'steppe', 'desert', 'scorched'], settlers: ['steppe', 'desert', 'scorched', 'ocean'] } as Record<string, string[]>
  for (const s of states(range(1, 70), 'full', 1)) {
    const v = s.view, st = v.stop, seed = v.seed
    if (st?.offer) {
      const what = st.offer.what, w = v.visited[st.number], { art, body } = consoleOf(s, ui({ step: 'offer' }))!, state = JSON.parse(art.match(/data-state='(.*?)'/)![1]), indoors = /dome|cave|tunnel with lamps and air|still has air/.test(story(v)), ground = lookOf(seed, w.name, w.traits).ground
      assert.ok(body.includes(story(v)) && art.includes(`offer:${what}`), at(s))
      assert.equal(indoors, !!state.zoom, at(s, `${what} on ${ground}: the words and the picture`))
      if (OPEN[what]) { if (w.traits[0] || !OPEN[what].includes(ground)) assert.ok(indoors, at(s, `${what} on ${ground}`)); (seen.get(what) ?? seen.set(what, new Set()).get(what)!).add(indoors) }
      else assert.ok(!indoors)
      if (v.sun === 'dead' && !indoors && what !== 'sleepers' && what !== 'station') assert.ok(state.tone[0] < 0.8, at(s, 'at a dead sun it is dark'))
    }
  }
  assert.ok(Object.keys(OPEN).every((x) => seen.get(x)?.has(true)), JSON.stringify([...seen.keys()]))
})

test('in one picture everybody wears the same: suits where the air is bad, and nobody without a helmet stands behind them', () => {
  const seen = { suits: 0, coats: 0 }
  for (const s of states(range(1, 24), 'full', 5)) {
    const st = s.view.stop
    if (!st?.number) continue
    const { art } = consoleOf(s, ui({ step: 'stay' }))!, state = JSON.parse(art.match(/data-state='(.*?)'/)![1]), bad = s.view.visited[st.number].traits[0], rows = [...art.matchAll(/class="person[^"]*"[^>]*background-position:[\d.]+% (\d+)%/g)].map((m) => m[1])
    if (rows.length) { assert.deepEqual([...new Set(rows)], [bad ? '100' : '0'], at(s)); assert.equal(Number(art.match(/--n:(\d+)/)![1]), rows.length, at(s)); seen[bad ? 'suits' : 'coats']++ }
    if (rows.length || bad) assert.ok(state.from > 0.5, at(s, 'the landing party can be seen'))
    if (bad) assert.ok(JSON.parse(consoleOf(s, ui({ step: 'load' }))!.art.match(/data-state='(.*?)'/)![1]).from > 0.5, at(s))
  }
  assert.ok(seen.suits > 9 && seen.coats > 9, JSON.stringify(seen))
})

test('every letter has a name, stands in one of three groups, and is new only once', () => {
  let fresh = 0, all = 0
  for (const start of STARTS) for (const s of states(range(1, 8), start, 6)) {
    const v = s.view, html = letters(s, ui({ mail: { people: true, earth: true, ship: true } })), shut = letters(s, ui({ mail: { people: false, earth: false, ship: false } })), now = v.news.filter((m) => m.arrives > s.since), text = words(html)
    for (const m of v.news.slice(0, 40)) { const t = tell(v, m); if (t.who !== 'ship') assert.equal(t.age, v.outside - m.out, at(s, 'how old it is')); all++; assert.ok(text.includes(words(t.text)) && t.from.length > 3, at(s, t.text)) }
    const ages = (g: string) => [...html.split(`data-mail="${g}"`)[1].split('</section>')[0].matchAll(/class="head">.*?(?:(\d+|one) turns? ago|this turn)/g)].map((m) => (m[1] ? Number(m[1]) || 1 : 0))
    for (const [g, who] of [['people', 'world'], ['earth', 'earth']]) { const real = v.news.filter((m) => (tell(v, m).who === 'world' ? 'world' : tell(v, m).who === 'ship' ? 'ship' : 'earth') === who).map((m) => v.outside - m.out); assert.deepEqual(ages(g), real, at(s, `how old the letters are: ${g}`)) }
    assert.equal([...html.matchAll(/class="new">(\d+) new/g)].reduce((n, m) => n + Number(m[1]), 0), new Set(now.map((m, i) => { const t = tell(v, m); return t.who === 'ship' && !t.face ? t.text : `${i}` })).size, at(s, 'how many are new'))
    assert.equal(tools(s, ui(), false).match(/data-go="letters".*?<\/button>/s)![0].match(/badge">(\d+)/)?.[1] ?? '0', `${now.length}`, at(s))
    assert.ok(!/class="mail"/.test(shut) && (shut.match(/data-mail="/g) ?? []).length === 3)
    fresh += now.length
    if (v.delay && !v.over) assert.match(text, new RegExp(`A letter from Earth needs ${turns(v.delay)}`))
  }
  assert.ok(fresh > 150 && all > 2000, `${fresh} new, ${all} letters`)
})

