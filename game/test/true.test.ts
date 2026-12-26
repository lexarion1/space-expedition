/** What the page says before the player decides comes true: if it names a turn, a number or a loss, the rules do exactly that when the player flies on. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PLAN, PLANS } from '../play/player.ts'
import { N } from '../src/rules/numbers.ts'
import { type Store } from '../src/rules/run.ts'
import type { View } from '../src/rules/view.ts'
import { TRAITS } from '../src/rules/world.ts'
import { colonies, dialOf, earth, leads, map, strip, sunShort, tipOf, top } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { askWords, cap, children, crews, list, lostNames, lostNow, noBirth, shortage, SIDE, stepName, steps, SUN, tell, turns } from '../src/text/words.ts'
import { at, buttonsOf, chartOf, later, lostShip, minus, none, number, play, press, range, ready, sheet, STARTS, states, ui, WAYS, words } from './page.ts'

// ================================================================================================ what the page says comes true
test('what the page says about the next landing comes true, if the player only flies on', () => {
  let n = 0, hungry = 0, gone = 0, taken = 0, stored = 0
  for (const start of STARTS) for (const run of [states(range(1, 10), start, 9), states(range(1, 5), start, 9, { ...PLANS.giver, ask: 'now' })]) for (const s of run) {
    if (s.view.over) continue
    const t = ready(s), v = t.view, a = v.home.ahead!, page = words(earth(v)), from = v.stop && !v.stop.last ? sheet(t, { step: 'load' }) : ''
    const u = later(t)
    while (!u.view.over && u.view.turn < a.turn) u.fly()
    if (u.view.over === 'lost') continue
    const w = u.view, count = w.home.counts.at(-1)!, names = lostNames(w).slice(N.children - v.home.children), short = w.log.some((l) => l.turn >= v.turn && l.hungry), takes = w.colonies.find((c) => c.sent?.taken && c.sent.turn === a.turn)?.name
    assert.deepEqual([w.turn, count.turn, count.step, v.home.children - w.home.children, w.home.stored], [a.turn, a.turn, a.step, a.lost, a.stored], at(s, 'the count'))
    assert.ok(page.includes(`${w.over ? 'At the edge' : 'When you land'} ${stepName(v.need, count.step)} `), at(s, page))
    assert.match(page, a.lost ? new RegExp(`${a.lost} child(ren)? will be lost`) : /Nobody will be lost/, at(s))
    assert.equal(number(page, /Earth will have (\d+) steps? in store/), a.stored, at(s, page))
    assert.equal(page.match(/Earth will take a delivery from (\w+)/)?.[1], takes, at(s, 'what Earth takes'))
    if (takes) taken++
    if (a.stored) stored++
    if (/Enough food (until|for the flight)/.test(from)) { assert.ok(!short, at(s, 'enough food')); n++ } else if (from) { assert.ok(short, at(s, 'not enough food')); hungry++ }
    assert.deepEqual(lostNow(w), names, at(s, 'who is missing'))
    if (!names.length || w.over) continue
    gone++
    const line = words(strip(w, '', false))
    assert.ok([list(names), `${names.length} more children`].some((x) => line.endsWith(`${x} ${names.length === 1 ? 'is' : 'are'} missing.`)), at(t, line))
    const wrote = () => u.view.news.find((m) => m.type === 'home' && m.sent === a.turn)
    while (!wrote()) { assert.ok(u.view.turn <= a.turn + N.delay, at(t, 'the teacher never writes')); u.fly() }
    const letter = tell(u.view, wrote()!)
    assert.ok(letter.text.includes(list(names)) && letter.gain.startsWith(children(w.home.children)), at(t, `${letter.text} ${letter.gain}`))
  }
  assert.ok(n > 40 && hungry > 5 && gone > 30 && taken > 3 && stored > 3, `${n} times enough food, ${hungry} times not, ${gone} landings with a loss, ${taken} deliveries taken, ${stored} times something in store`)
})

test('what the card of a next world says comes true: its sun, the turn, the supplies, the offer, both clocks, and what waits on Earth', () => {
  const seen: Record<string, number> = {}, add = (x: string, yes: unknown = true) => { if (yes) seen[x] = (seen[x] ?? 0) + 1 }
  for (const start of STARTS) for (const x of states(range(1, 7), start, 1e9)) if (x.view.stop?.next) for (const side of [0, 1] as const) {
    const s = press(x)
    if (s.view.stop!.offer?.asks) assert.ok(s.do('offer no') || s.do('offer yes'), at(s))
    const b = buttonsOf(sheet(s, { step: 'next' })).find((x) => x.do === `route ${side ? 'right' : 'left'}`)!, said = b.says, was = s.view, w = was.stop!.next![side], t = later(s, `route ${side ? 'right' : 'left'}`)
    const offer = words(tipOf(s, `world ${was.stop!.number + 1}-${side}`)), where = at(s, said), plate = words(chartTag(s, side))
    while (!t.view.stop && !t.view.over || t.view.turn === was.turn) t.fly()
    if (t.view.over) continue
    const v = t.view, st = v.stop!, sun = SUN[v.sun!]
    assert.ok(said.startsWith(`${w.name} ${sun.name}`) && st.world.name === w.name, where)
    assert.deepEqual([number(said, /you land on turn (\d+)/i), number(said, /(\d+) turns/)], [v.turn, v.turn - was.turn], where)
    assert.ok(plate.includes(w.name) && plate.includes(turns(v.turn - was.turn)), `${where} and on the map: ${plate}`)
    if (w.newSun) for (const x of sunShort(v.sun!)) assert.ok(said.includes(x), where)
    if (/Past the black hole/.test(said)) { add('hole'); assert.equal(number(said, /for you, (\d+) outside/), v.outside - was.outside, where); assert.ok(v.outside - was.outside > v.turn - was.turn) } else assert.equal(v.outside - was.outside, v.turn - was.turn, where)
    if (w.rock) { add('rock'); assert.match(said, /An asteroid: it kills most people/, where); assert.ok(st.world.rock && st.world.traits.every(Boolean) && plate.includes('asteroid'), where) }
    else { assert.ok(!st.world.rock && !/asteroid/i.test(said + plate), where); assert.equal(said.match(/[✓✕?](?= )/g)!.slice(w.newSun ? 2 : 0).length >= TRAITS.length, true, where) }
    for (const [i, x] of w.traits.entries()) if (x !== null) assert.equal(x, st.world.traits[i], `${where}: ${TRAITS[i]}`)
    if (!w.rock) assert.deepEqual([...b.inner.matchAll(/<b class="\w+" role="img" aria-label="([^"]*)"/g)].map((m) => m[1]).slice(-TRAITS.length), w.traits.map((x, i) => (x === null ? 'not known yet' : !x ? 'good' : TRAITS[i] === 'air' ? 'bad, but your domes keep it out' : 'danger')), `${where}: the signs`)
    if (w.loads === null) { add('unknown'); assert.match(said, /\? supplies/, where) } else { add('loads'); assert.equal(st.allLoads, w.loads, where); assert.equal(number(said, /(\d+) suppl(?:y|ies)(?! more| less)/), w.loads, where) }
    assert.equal(st.offer?.what ?? null, w.offer, where)
    if (w.offer) { add('offer'); assert.ok(offer.length > 20 && /:/.test(said), where) }
    const lost = v.home.counts.at(-1)!
    assert.ok(said.includes(`${stepName(v.need, lost.step)} then: ${lost.lost ? `${children(lost.lost)} lost` : 'nobody is lost'}`), `${where}, and it was “${stepName(v.need, lost.step)}”, ${lost.lost}`)
    add('lost', lost.lost)
    const now = v.colonies.filter((c) => c.ready && !was.colonies.find((x) => x.id === c.id)?.ready && !c.sent).map((c) => c.name)
    const taken = v.colonies.find((c) => c.sent?.taken && c.sent.turn === v.turn)?.name
    if (taken) { add('taken'); assert.ok(said.includes(`, and ${taken} has to send`), where) } else assert.ok(!/has to send/.test(said), where)
    if (now.length) { add('ready'); assert.ok(said.includes(`Ready then: ${list(now)}`) || taken, `${where}, and ready were ${now}`) } else assert.ok(!/Ready then/.test(said) || taken, where)
    if (/Earth looks for such a world/.test(said)) { add('wanted'); assert.ok(st.world.wanted, where) }
  }
  assert.ok(['hole', 'rock', 'unknown', 'loads', 'offer', 'lost', 'ready', 'taken', 'wanted'].every((x) => seen[x] > 3), JSON.stringify(seen))
})
test('the card of a next world never says that a colony is ready then, if Earth takes its delivery on that landing', () => {
  const wrong = new Set<string>()
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 9), start, 1e9)) if (s.view.stop?.next) for (const b of buttonsOf(sheet(s, { step: 'next' }))) {
    const takes = b.says.match(/lost, and (\w+) has to send/)?.[1]
    if (takes) all++
    if (takes && b.says.match(/Ready then: (.*)$/)?.[1].includes(takes)) wrong.add(at(s, b.says))
  }
  none([...wrong], all)
  assert.ok(all > 5, `${all} cards`)
})
/** The plate of a next world on the map of this choice. */
const chartTag = (s: Session, side: 0 | 1) => buttonsOf(map(s, chartOf(s, s.view.stop!.next![0].newSun ? 'suns' : 'sun'))).find((b) => b.do === `route ${side ? 'right' : 'left'}`)?.inner ?? ''

test('a shortage: the page says on which turn food or energy ends, and how many crews starve, if the player only flies on', () => {
  const wrong: string[] = [], seen = { food: 0, starve: 0, energy: 0, none: 0 }
  let all = 0
  const look = (s: Session) => {
    if (s.view.over) return
    const t = ready(s), v = t.view, said = shortage(v), land = v.home.ahead!.turn, html = dialOf(t, false, ui()), u = later(t), first = (what: 'hungry' | 'dark') => u.view.log.find((l) => l.turn >= v.turn && l[what])?.turn
    const flies = !v.stop || !leads(t, null), note = words(html.match(/<p class="note"[^>]*>(.*?)<\/p>/)![1]), line1 = words(top(t))
    while (!u.view.over && u.view.turn < land) u.fly()
    const w = u.view, line = (what: string, turn: number | undefined, then: string) => (turn ? `${what} ends ${turn === v.turn ? 'this turn' : `on turn ${turn}`}, and ${v.places.at(-1)!.turn === land ? 'you reach the edge' : 'you land'} on turn ${land}: ${then}.` : ''), food = first('hungry'), energy = first('dark')
    const starved = v.crews + w.news.filter((m) => m.type === 'born' && m.arrives > v.turn).length - w.crews, is = [line('Food', food, starved ? (w.over === 'lost' ? 'everybody will starve, and the run is over' : `${crews(starved)} will starve`) : 'hungry, but nobody dies'), line('Energy', energy, 'rooms go dark')].filter(Boolean).join(' ')
    all++
    if (said !== is) wrong.push(`${at(s)}: “${said}”, but it is “${is}”`)
    if (flies && is) { // the plate in the corner says the most urgent part, and the hint on the button says all
      const turn = food ?? energy, when = turn === v.turn ? 'this turn' : `on turn ${turn}`
      if (note !== (food ? `Food ends ${when}: ${starved ? (w.over === 'lost' ? 'everybody' : crews(starved)) + ' will starve' : 'hungry, but nobody dies'}.` : `Energy ends ${when}: rooms go dark.`)) wrong.push(`${at(s)}: next to the button stands “${note}”, but it is “${is}”`)
      assert.ok(html.includes(`data-tip="${is}"`), at(s, 'the hint of the button'))
    } else if (flies) assert.doesNotMatch(note, /ends|starve/, at(s))
    for (const [what, turn] of [['food', food], ['energy', energy]] as const) if (turn === undefined) assert.ok(new RegExp(`${v.stores[what]} [+−±]\\d+ (enough|none at landing|dark at landing)`).test(line1), at(s, `${what}: ${line1}`)); else assert.ok(turn === v.turn ? /too little/.test(line1) : turn === v.turn + 1 ? /ends next turn/.test(line1) : line1.includes(`ends on turn ${turn}`), at(s, `${what} ends on turn ${turn}: ${line1}`))
    for (const [what, x] of Object.entries({ food, starve: starved, energy, none: !is })) if (x) seen[what as 'food']++
  }
  for (const start of STARTS) {
    for (const s of states(range(1, 8), start, 14)) look(s)
    for (const seed of range(1, 3)) { const { commands } = lostShip(seed, start, seed % 2 ? 'farm' : 'reactor').saved; for (let n = 1; n < commands.length; n += 4) look(new Session({ seed, start, commands: commands.slice(0, n) })) }
  }
  none(wrong, all)
  assert.ok(seen.food > 20 && seen.starve > 10 && seen.energy > 4 && seen.none > 100, JSON.stringify(seen))
})

test('what it costs to ask a colony, and what comes too late for the landing, come true', () => {
  const wrong: string[] = [], seen = { ready: 0, points: 0, end: 0, late: 0, gift: 0 }
  let all = 0
  for (const start of STARTS) for (const s of states(range(5, 16), start, 8)) for (const c of s.view.over ? [] : s.view.colonies) if (!c.ask.problem) {
    const v = s.view, said = askWords(v, c), w = later(s, `ask ${c.id}`).view, is = w.colonies[c.id - 1], flying = w.home.flying.at(-1)!, late = (v.home.ahead?.lost ?? 0) > 0 && w.home.ahead!.lost === v.home.ahead!.lost && flying.arrives > v.land
    let gift: number | undefined
    if (c.state === 'strong' && is.state === 'struggling') { // so they send no gift. Would they have sent one without the hurry?
      const u = later(s)
      while (!u.view.over && u.view.outside < v.outside + N.thanksAfter) u.fly()
      gift = u.view.news.find((m) => m.type === 'thanks' && m.name === c.name && m.arrives > v.turn)?.arrives
      const taken = u.view.colonies[c.id - 1].sent, blind = c.thanksAt && (v.stop?.route === null || (c.thanksAt > v.land && (u.view.outside - u.view.turn > v.outside - v.turn || (taken?.taken && taken.turn > v.land) || u.view.over)))
      if (blind) gift = c.thanksAt! // nobody can know yet what happens after the next landing: a way past the black hole, a delivery that Earth takes, or the end
    }
    const cost = is.state === c.state ? 'It does not hurt them.' : is.state === 'dead' ? 'They are not ready. It would be their end.' : `They are not ready, and they will struggle for good: ${SIDE.worlds.count(v.sides.worlds.count - w.sides.worlds.count)} less.${gift && c.thanksAt ? ` Their gift on turn ${gift} will not come.` : ''}`
    if (gift && !c.thanksAt && v.stop?.route !== null) wrong.push(`${at(s, c.name)}: nobody says that the gift of turn ${gift} will not come`)
    const says = `${said.gain}. ${said.cost}`, truth = `${c.ask.counts === flying.steps ? steps(flying.steps) : c.ask.counts ? `only ${steps(c.ask.counts)}` : 'nothing'} better on Earth on turn ${flying.arrives}${c.ask.counts < flying.steps ? ', because it can store no more' : ''}. ${cost}${late ? ' It comes too late for your next landing.' : ''}`
    all++
    if (says !== truth) wrong.push(`${at(s, c.name)}: “${says}”, but it is “${truth}”`)
    for (const html of [colonies(s, ui({ colony: c.id })), sheet(s, v.stop?.number ? { step: 'send', colony: c.id } : { menu: 'people', colony: c.id })]) assert.ok(html.includes(said.cost), at(s, `${c.name}: the price stands on the button`))
    if (is.state === c.state) seen.ready++
    if (is.state === 'dead') seen.end++
    if (is.state !== c.state && is.state === 'struggling') seen.points++
    if (gift) seen.gift++
    if (late) seen.late++
  }
  none(wrong, all)
  assert.ok(Object.values(seen).every((n) => n > 0), JSON.stringify(seen))
})

test('the sum behind food and energy adds up to the number in the top bar, and the store changes by it', () => {
  let n = 0, lost = 0, more = 0
  for (const start of STARTS) for (const x of states(range(1, 7), start, 6)) {
    if (x.view.over) continue
    const s = ready(x), v = s.view, t = later(s).fly().view
    for (const x of ['food', 'energy'] as const) {
      const html = sheet(s, { menu: x }), row = [...html.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => [m[1], minus(m[2].replace('±', ''))] as const), all = row.at(-1)!, full = number(words(html), /so (\d+) of it is lost/), where = at(s, `${x}: ${words(html)}`)
      assert.ok(row.length >= 3 && all[0] === 'This turn', where)
      assert.equal(row.slice(0, -1).reduce((sum, r) => sum + r[1], 0), all[1], where)
      assert.equal(all[1], v.year[x], where)
      const [, count, each] = row[0][0].match(/^(\d+) \w+ at work, (\d+) each/)!
      assert.equal(Number(count) * Number(each), row[0][1], where)
      if (t.over || t.stop) continue
      assert.equal(t.stores[x], Math.max(0, v.stores[x] + all[1] - full), `${where}, and then there were ${t.stores[x]}`)
      n++
      if (full) lost++
      const next = words(html).match(/From the next turn on (?:one|\d+) more \w+ works?: ([+−]\d+)/)
      if (next) { more++; const u = later({ saved: { ...s.saved, commands: [...s.saved.commands, 'end'] } }).view; assert.ok(u.year.made[x] >= v.year.made[x] + minus(next[1]) || u.hexes.some((h) => h.dark || h.job), `${where}, and then ${u.year.made[x]}`) }
    }
  }
  assert.ok(n > 100 && lost > 3 && more > 5, `${n} sums, ${lost} times something is lost, ${more} times more comes`)
})

test('what stands under "Coming up" happens on that turn, if the player only flies on', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const s of states(range(1, 10), start, 9)) {
    if (s.view.over || !s.view.flight) continue
    const list = [...sheet(s, { menu: 'turn' }).matchAll(/<li><b>(\d+)<\/b> (.*?)<\/li>/g)].map((m) => [Number(m[1]), m[2]] as const), t = later(s)
    assert.deepEqual(list.map((x) => x[0]), list.map((x) => x[0]).sort((a, b) => a - b), at(s, 'in the order of time'))
    let was = s.view
    while (!t.view.over && t.view.turn < s.view.land) {
      const v = t.fly().view, here = list.filter((x) => x[0] === v.turn).map((x) => x[1]), where = at(s, `${here} (turn ${v.turn})`), say = (k: string, ok: boolean) => { seen[k] = (seen[k] ?? 0) + 1; assert.ok(ok, where) }, busy = (x: View) => x.hexes.some((h) => h.job) || !!x.extra
      if (busy(was) && !busy(v)) say('room', here.some((x) => /ready$/.test(x)))
      if (v.stop) say('landing', here.includes(`you reach ${v.stop.world.name}`))
      if (v.over === 'time') say('edge', here.some((x) => /the edge/.test(x)))
      if (v.containers > was.containers) say('gift', here.some((x) => /^a gift from/.test(x)))
      if (!v.over && !v.stop) { const came = was.home.flying.length - v.home.flying.length; if (came > 0) say('Earth', here.filter((x) => /reaches Earth/.test(x)).length === came) }
      if (here.some((x) => /ready$/.test(x))) assert.ok(!busy(v), where)
      was = v
    }
  }
  assert.ok(['room', 'landing', 'edge', 'gift', 'Earth'].every((x) => seen[x] > 1), JSON.stringify(seen))
})

test('when the next crew grows up, and if the homes are full then, comes true', () => {
  const wrong: string[] = [], packed: string[] = [], seen = { room: 0, full: 0, nobody: 0 }
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 9), start, 11)) {
    if (s.view.over) continue
    const t = ready(s), v = t.view, land = v.home.ahead!.turn, said = words(sheet(t, { menu: 'crews' })).match(/The next one grows up on turn (\d+)(, and then the homes are full)?\./), turn = said ? Number(said[1]) : null, u = later(t), born = () => u.view.news.find((m) => m.type === 'born' && m.arrives > v.turn)?.arrives ?? null
    if (turn) assert.ok(words(top(t)).includes(`+1 on turn ${turn}`) || v.idle, at(s, 'the top line says the same'))
    while (!u.view.over && u.view.turn < Math.min(land, turn ?? land)) u.fly()
    all++
    if (born() !== (turn !== null && turn <= land ? turn : null)) wrong.push(`${at(s)}: “${said?.[0] ?? noBirth(v)}”, but a crew grew up on turn ${born()}`)
    if (!said) seen.nobody++
    else if (born()) {
      seen[u.view.crews >= u.view.beds ? 'full' : 'room']++
      if (!v.starve && !u.view.over && !!said[2] !== u.view.crews >= u.view.beds) packed.push(`${at(s)}: “${said[0]}” Then there are ${u.view.crews} crews and ${u.view.beds} beds`)
    }
  }
  none(wrong, all)
  none(packed, all) // the sun of the next world may change the beds
  assert.ok(seen.room > 60 && seen.full > 4 && seen.nobody > 20, JSON.stringify(seen))
})

test('with a sleeping hall the button of a room counts that a crew without work eats nothing', () => {
  const wrong: string[] = []
  let all = 0
  for (const s of states(range(12, 24), 'full', 6, PLANS.engineer)) if (s.view.levels.homes === 'b' && !s.view.over && !s.view.year.dark.length) for (const h of s.view.hexes) {
    const b = buttonsOf(sheet(s, { menu: `${h.q},${h.r}` })).find((x) => x.do?.startsWith('crew') && !x.off)
    if (!b || (/ on$/.test(b.do!) && h.module === 'farm')) continue // what a farm makes for a new crew comes one turn later
    const is = later(s, b.do!).view, said = [...b.says.matchAll(/([+−]\d+) food/g)].reduce((sum, m) => sum + minus(m[1]), 0)
    if (is.year.dark.length) continue
    all++
    if (is.year.food - s.view.year.food !== said) wrong.push(`${at(s, b.do!)}: “${b.says}”, but the food of this turn changes by ${is.year.food - s.view.year.food}`)
  }
  none(wrong, all)
  assert.ok(all > 5, `${all} buttons`)
})

test('the reason why no new crew grows up is true', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 10), start, 6)) {
    const v = s.view, said = noBirth(v), line = words(top(s))
    if (v.over || !said) continue
    all++
    const is = [v.year.hungry && 'hungry', v.crews >= v.beds && 'full', v.year.dark.some((h) => h.module === 'homes') && 'dark'].filter(Boolean)
    const why = said.match(/hungry|full|dark/)?.[0], short = line.match(/homes are full|no births/)?.[0]
    if ((why && !is.includes(why)) || (short === 'homes are full' && !is.includes('full'))) wrong.push(`${at(s)}: “${said}”, and in the top line “${short}”, with ${v.crews} crews, ${v.beds} beds, ${v.year.birthIn ? `a birth in ${turns(v.year.birthIn)}` : 'no birth'}`)
  }
  none(wrong, all)
  assert.ok(all > 30, `${all} times no birth`)
})

test('the advice in "Take supplies" asks for no more than this world has and than fits, and it is enough', () => {
  const wrong: string[] = [], seen = { one: 0, both: 0, all: 0 }
  let n = 0
  const advice = (s: Session) => words(sheet(s, { step: 'load' }).match(/<ul class="until">.*?<\/ul>/s)![0])
  const look = (s: Session) => {
    if (!s.view.stop || Math.min(s.view.low.food, s.view.low.energy) >= 0) return
    const said = advice(s), asks = [...said.matchAll(/(Food|Energy) [^✓✕]*?: take (\d+) more/g)].map((m) => [m[1].toLowerCase(), Number(m[2])] as const), t = press(s), have = (x: string) => t.view.stores[x as Store]
    n++
    if (/take all that you can get/.test(said)) seen.all++
    if (!asks.length) return
    seen[asks.length > 1 ? 'both' : 'one']++
    if (!asks.every(([x, k]) => { const had = have(x); for (let i = 0; i < k; i += N.load) t.do(`load ${x}`); return have(x) === had + k })) wrong.push(`${at(s)}: “${said}”, but there are ${s.view.stop.loads * N.load}, and room for ${s.view.capacity - s.view.stored}`)
    else if (asks.some(([x]) => !advice(t).includes(`Enough ${x}`))) wrong.push(`${at(s)}: “${said}”, and after that “${advice(t)}”`)
  }
  for (const start of STARTS) {
    for (const s of states(range(1, 9), start, 3)) look(s)
    for (const seed of range(1, 5)) { const { commands } = lostShip(seed, start, seed % 2 ? 'farm' : 'reactor').saved; for (let i = 1; i < commands.length; i += 2) look(new Session({ seed, start, commands: commands.slice(0, i) })) }
  }
  none(wrong, n)
  assert.ok(seen.one > 30 && seen.both > 2 && seen.all > 2, JSON.stringify(seen))
})

test('why a flight stopped stands over the ship in the same words, and it is true', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const [seed, commands] of [...[PLANS.captain, WAYS[3], { ...PLAN, ask: 'never' as const }].flatMap((plan) => range(1, 6).map((seed) => [seed, play(seed, start, plan)] as const)), ...range(1, 4).map((seed) => [seed, lostShip(seed, start, seed % 2 ? 'farm' : 'reactor').saved.commands] as const)]) {
    const s = new Session({ seed, start, commands: [] })
    for (const c of commands) {
      if (c !== 'end') { s.do(c); continue }
      const was = s.view, why = s.step(was.turn), v = s.view
      if (!why) continue
      const log = (turn: number) => { const t = later(s); while (t.view.turn <= turn && !t.view.over) t.fly(); return t.view.log.find((l) => l.turn === turn)! }, short = (turn: number) => (why.includes('food') ? log(turn).hungry : log(turn).dark > 0)
      if (!v.stop && !v.over) assert.ok(why === s.why && words(strip(v, why, false)).endsWith(`${cap(why)}.`), at(s, why))
      for (const one of why.split(/, and (?=this is the last moment)/)) {
        const m = one.match(/^you reach (.+)$/) ?? one.match(/^this is the last moment to ask (.*): it saves (\d+) child(?:ren)?$/) ?? one.match(/^(.+) (?:has|have) a delivery ready for Earth$/), kind = m ? one.replace(m[1], 'X').replace(/\d+ child(ren)?/, 'N') : one
        seen[kind] = (seen[kind] ?? 0) + 1
        if (kind === 'the run is over') assert.ok(v.over)
        else if (kind === 'you reach X') assert.ok(v.stop?.world.name === m![1] && words(strip(v, why, false)).startsWith(`You land on ${m![1]}.`), at(s, why))
        else if (kind === 'a crew has starved') assert.ok(was.crews >= v.crews && v.log.find((l) => l.turn === was.turn)!.hungry, at(s, why))
        else if (/for this turn$/.test(kind)) assert.ok(short(v.turn), at(s, why))
        else if (/runs out next turn$/.test(kind)) assert.ok(!short(v.turn) && short(v.turn + 1), at(s, why))
        else if (kind === 'the teacher has written') assert.ok(v.news.some((x) => x.type === 'home' && x.arrives === v.turn), at(s, why))
        else if (/a delivery ready for Earth$/.test(kind)) for (const name of m![1].split(' and ')) { const c = v.colonies.find((x) => x.name === name)!, t = later(s, `ask ${c.id}`); assert.ok(c.ready && t.view.colonies[c.id - 1].state === c.state && !was.colonies[c.id - 1].ready, at(s, why)) }
        else if (kind === 'you have enough knowledge for an improvement') assert.ok(N.tree.some((x) => later(s).do(`improve ${x.key}`)) && was.tree.some((x, i) => x.problem && !v.tree[i].problem), at(s, why))
        else if (kind === 'your people can build again') assert.ok(v.news.some((x) => x.type === 'ready' && x.arrives === v.turn) && [...v.hexes, ...s.rim()].some((h) => s.options(h.q, h.r).some((o) => o.what !== 'hull' && typeof s.after(`build ${h.q},${h.r} ${o.what}`) !== 'string')), at(s, why))
        else if (kind === 'a crew is free, and a room waits for it') assert.ok(v.hexes.some((h) => !h.crew && typeof s.after(`crew ${h.q},${h.r} on`) !== 'string'), at(s, why))
        else {
          assert.ok(m, `nobody checks “${why}”`)
          const left = (...first: string[]) => { const t = later(s); for (const x of first) t.do(x); while (t.view.turn < v.land && !t.view.over) t.fly(); return t.view.home.children }, nothing = left()
          if (later(s).end().over === 'lost') continue // then nobody counts the children any more
          for (const c of v.colonies.filter((x) => m![1].split(' or ').includes(x.name))) assert.deepEqual([left(`ask ${c.id}`) - nothing, left('end', `ask ${c.id}`) - nothing], [Number(m![2]), 0], at(s, `${why}: now, and one turn later`))
        }
      }
    }
  }
  assert.ok(Object.keys(seen).length >= 13, JSON.stringify(seen, null, 1))
})

