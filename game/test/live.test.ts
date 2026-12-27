/** Somebody plays: the whole page with its clicks and keys, in the small browser of test/dom.ts. What stands on the page is tested in screen.test.ts, and here what happens when it is pressed. */
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { N } from '../src/rules/numbers.ts'
import type { Start } from '../src/rules/run.ts'
import type { View } from '../src/rules/view.ts'
import { OPEN, SHOTS, stepsOf } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { ACTIONS, PACE, settings, turnTime } from '../src/screen/settings.ts'
import { helpsWhen, lastLetter, lastWord } from '../src/text/words.ts'
import { El, Page } from './dom.ts'
import { later, limit, play, range, STARTS, states } from './page.ts'

// every test rolls the same dice, so a fault comes again
let roll = 7
beforeEach(() => { roll = 7 })
afterEach(Page.shut)
Math.random = () => (roll = (roll * 48271) % 2147483647) / 2147483647
const pick = <T>(all: T[]): T => all[Math.floor(Math.random() * all.length)]

/** This run, opened from the address: it is not kept. The player has used the keys before. */
const at = (seed: number, start: Start = 'full', commands: string[] = [], store = new Map([['keys', 'yes']])) => Page.open(store, `?seed=${seed}&start=${start}&do=${commands.join(';')}`)
/** A new run from the first screen, like a player begins it. */
const begin = async (mode: 'guide' | 'first' | 'full', store = new Map<string, string>()) => { const p = await Page.open(store); p.click(`[data-start="${mode}"]`); return p }
const viewOf = (p: Page) => later({ saved: p.saved }).view
const did = (p: Page) => p.saved.commands.join(';')
/** What a player sees, but for the hint next to the mouse. */
const sees = (p: Page) => p.text('#game, #dialog, #coach')
const PANEL: Record<string, string> = { earth: 'earth', goals: 'goals', colonies: 'colonies', map: 'chart', letters: 'letters' }
const panels = (p: Page) => Object.keys(PANEL).filter((x) => p.seen(`#${PANEL[x]}`).length)
const page = (p: Page) => (p.one('dialog')!.open ? p.one('dialog')!.className : '')
const says = (p: Page) => p.text('#says')
const TITLE: Record<string, RegExp> = { 'the offer': /^The offer/, supplies: /^Take supplies/, 'who stays?': /^Who stays here/, 'send help': /^Who gets your container/, 'pick a world': /^Which (sun|world) next/ }
/** Chooses something in the open question that the ship cannot leave without. */
async function answer(p: Page) { p.click(pick(p.buttons().filter((b) => b.closest('#console') && /^(offer|route) /.test(b.getAttribute('data-do') ?? '')))); await p.wait(2000) }

/** The first choice of a run: the left one of the two suns. */
const way = (p: Page) => { if (!p.one('[data-do="route left"]')) p.press('5'); p.click('[data-do="route left"]') }

// ================================================================================================ the bright button
test('the bright button does exactly what its words say, until the end of the run', async () => {
  const seen: Record<string, number> = {}
  for (const [seed, start] of [[4, 'first'], [9, 'full']] as const) {
    const p = await at(seed, start)
    for (let i = 0; ; i++) {
      assert.ok(i < 300, 'the run never ends')
      if (viewOf(p).over) { assert.ok(p.text('#word').length > 40); p.press('f'); assert.equal(page(p), 'end', 'after the last turn the same key leads to the result'); break }
      const line = says(p), was = did(p), v = viewOf(p), press = () => (i % 3 ? p.click('#fly') : p.press('f')), where = `“${line}” on turn ${v.turn} of world ${seed}`, m = line.match(/^(Next|Fly on to|Fly to|Answer the offer|Pick a world):? ?(.*)$/)
      assert.ok(m, where)
      seen[m[1]] = (seen[m[1]] ?? 0) + 1
      press()
      if (m[1] === 'Next') { assert.match(p.text('#t-console'), TITLE[m[2]], where); assert.equal(did(p), was, `${where}: it only opens a question`); if (/supplies/.test(line) && i % 2) p.click('[data-go="pack"]'); continue }
      if (/^(Answer|Pick)/.test(line)) { await p.wait(5000); assert.equal(did(p), was, `${where}: it does not fly, and it does not choose`); assert.match(p.text('#t-console'), TITLE[/^Answer/.test(line) ? 'the offer' : 'pick a world'], where); await answer(p); assert.notEqual(did(p), was); continue }
      await p.wait(60_000)
      const is = viewOf(p), done = p.saved.commands.slice(was ? was.split(';').length : 0)
      assert.ok(done.length && done.every((c) => c === 'end'), `${where}: ${done}`)
      if (is.over) assert.ok(m[2] === 'the edge' || is.over === 'lost', where)
      else if (is.stop) assert.ok(is.stop.world.name === m[2] && /^(You land on|Where next)/.test(p.text('#strip')), `${where}, and it landed on ${is.stop.world.name}: ${p.text('#strip')}`)
      else assert.equal(says(p), `Fly on to ${m[2]}`, `${where}: it stopped on the way`)
    }
    p.close()
  }
  assert.ok(['Next', 'Fly on to', 'Fly to', 'Answer the offer', 'Pick a world'].every((x) => seen[x] > 1), JSON.stringify(seen))
})

test('at a new world its first question opens by itself, and after an answer the next one, but not at once', async () => {
  const p = await at(9, 'full')
  let answers = 0
  for (let i = 0; i < 60 && !viewOf(p).over; i++) {
    const v = viewOf(p)
    if (/^(Answer|Pick)/.test(says(p))) {
      const title = p.text('#t-console')
      p.click(pick(p.buttons().filter((b) => b.closest('#console') && /^(offer|route) /.test(b.getAttribute('data-do') ?? ''))))
      assert.equal(p.text('#t-console'), title, 'what was chosen can be seen for a moment')
      await p.wait(250)
      if (title === 'The offer') { answers++; assert.equal(p.text('#t-console'), title); await p.wait(1000); assert.notEqual(p.text('#t-console'), title, 'then the next question opens') }
      continue
    }
    p.click('#fly')
    await p.wait(60_000)
    const is = viewOf(p)
    if (is.stop && !v.stop) {
      assert.ok(p.text('#t-console').length > 3, `world ${is.stop.number}: a question is open`)
      assert.match(p.text('#strip'), /^You land on /, `world ${is.stop.number}: first you see where you are, and not the map`)
      if (is.stop.offer) assert.equal(p.text('#t-console'), 'The offer') }
  }
  p.close()
  assert.ok(answers > 2, `${answers} answers`)
})

test('"1 turn" ends exactly one turn, and if something has to be answered first, it leads there', async () => {
  const p = await at(6, 'full')
  let turns = 0
  for (let i = 0; i < 40 && !viewOf(p).over; i++) {
    const v = viewOf(p), was = did(p)
    if (p.one('#end')!.disabled) { if (i % 2 && p.text('#t-console')) p.press('Esc'); p.press('e'); assert.equal(p.all('#dial .note .bad').length, 0, 'nobody is told off'); assert.equal(did(p), was, 'the key does nothing that the button does not do'); assert.ok(p.text('#t-console') && /^(Answer|Pick|Next)/.test(says(p)), 'it leads on like the bright button'); while (!/^(Answer|Pick)/.test(says(p))) p.click('#fly'); await answer(p); continue }
    if (i % 2) p.press('e'); else p.click('#end')
    assert.equal(p.saved.commands.length, (was ? was.split(';').length : 0) + 1)
    assert.equal(viewOf(p).turn, v.turn + 1)
    turns++
  }
  p.close()
  assert.ok(turns > 15, `${turns} turns`)
})

test('a flight can be made faster with any key, Esc stops it and opens the menu, and nothing can be pressed on the way', async () => {
  for (const how of ['wait', 'faster', 'stop']) {
    const p = await at(3, 'first', ['load food', 'route left'])
    p.click('#fly')
    if (/^Next/.test(says(p))) for (let i = 0; i < 4 && !/^Fly/.test(says(p)); i++) p.click('#fly')
    if (says(p) !== 'Flying') p.click('#fly')
    assert.equal(says(p), 'Flying')
    assert.deepEqual(p.buttons().filter((b) => b.hasAttribute('data-do')).map((b) => b.getAttribute('data-do')), [], 'nothing can be done while the ship flies')
    const turn = () => p.saved.commands.filter((c) => c === 'end').length, first = turn(), land = later({ saved: { seed: 3, start: 'first', commands: ['load food', 'route left'] } }).view.land - 1
    assert.equal(first, 1)
    if (how === 'wait') { await p.wait(900); assert.equal(turn(), 1, 'every turn can be seen'); await p.wait(200); assert.equal(turn(), 2, 'turn after turn') }
    if (how === 'faster') { p.press('g'); await p.wait(20); assert.ok(turn() === land || !/Flying/.test(says(p)), 'it goes on without a pause'); assert.ok(panels(p).includes('goals'), 'and the key did nothing else') }
    if (how === 'stop') { p.press('Esc'); await p.wait(20); assert.deepEqual([page(p), turn()], ['menu', first]); p.press('Esc'); assert.match(says(p), /^Fly on to/) }
    p.close()
  }
})

// ================================================================================================ what opens stays, and what is picked flies
const round = (p: Page, step: string) => p.one(`#step-${step}`)!
/** A world with a question that has opened by itself, before anything is done there. */
const landing = (seed: number, start: Start, fits: (v: View) => boolean) => { const all = play(seed, start), s = new Session({ seed, start, commands: [] }); for (let i = 0; i < all.length; i++) { s.do(all[i]); if (all[i] === 'end' && s.view.stop?.number && !s.view.stop.last && !s.view.over && fits(s.view)) return all.slice(0, i + 1) } return null }

test('a question that has opened by itself never closes under the mouse. Its round button closes it only if the player has opened it, and × and Esc always do', async () => {
  const p = await at(9, 'full', landing(9, 'full', (v) => !!v.stop!.offer)!), title = () => p.text('#t-console')
  const first = title()
  assert.equal(first, 'The offer')
  p.click('#step-offer')
  assert.equal(title(), first, 'it opened by itself, so the button only shows it')
  await p.wait(2000)
  p.click('#step-load')
  assert.match(title(), TITLE.supplies, 'another one takes its place')
  p.click('#step-stay', 2)
  assert.match(title(), TITLE['who stays?'], 'a double click opens, and does not close again')
  await p.wait(2000)
  p.click('#step-load')
  await p.wait(2000)
  p.click('#step-load')
  assert.equal(title(), '', 'opened by hand, closed by hand')
  p.click('#step-offer')
  p.click('#console .x')
  assert.equal(title(), '')
  p.click('#step-offer')
  p.press('Esc')
  assert.equal(title(), '')
  p.close()
})

test('as soon as a world is picked the bright button flies, whatever nobody has looked at, and its line says what stays unused. Only an offer without an answer comes first', async () => {
  let flown = 0, asked = 0, rocks = 0
  for (const [seed, start] of [[2, 'first'], [9, 'full'], [4, 'first'], [13, 'full'], [7, 'full']] as const) for (const fits of [(v: View) => v.stop!.world.rock || v.stop!.deaths > 3, (v: View) => !!v.stop!.offer && !v.stop!.offer.yes, (v: View) => !v.stop!.offer] as const) {
    const all = landing(seed, start, fits)
    if (!all) continue
    const p = await at(seed, start, all), was = did(p), v = viewOf(p), hard = v.stop!.world.rock || v.stop!.deaths > 3
    p.press('5'); p.click('[data-do^="route"]')
    await p.wait(3000)
    if (v.stop!.offer && (!v.stop!.offer.yes || !v.stop!.offer.no)) {
      assert.match(says(p), /^Answer the offer|^Next: the offer/)
      p.press('f')
      assert.equal(p.text('#t-console'), 'The offer', 'the offer is asked')
      assert.ok(!did(p).endsWith(';end') || did(p) === was, 'and it does not fly')
      p.click('#console [data-do^="offer"]')
      await p.wait(3000)
      asked++
    }
    if (hard) { rocks++; assert.doesNotMatch(p.text('#t-console'), TITLE['who stays?'], 'nobody is asked to stay where so many die'); assert.ok(!round(p, 'stay').disabled || viewOf(p).crews < 2, 'but the button is there') }
    if (/^Answer|^Next: the offer/.test(says(p))) { p.press('f'); await p.wait(500) } // one that you cannot pay for is shown once
    assert.match(says(p), /^Fly to/, `world ${seed}`)
    if (viewOf(p).stop!.loads && !/lost|no crew|ends/.test(p.text('#dial .note'))) assert.match(p.text('#dial .note'), /^Not used: \d+ suppl/, `world ${seed}`)
    const before = did(p)
    p.press('f')
    await p.wait(60_000)
    assert.ok(did(p).startsWith(`${before};end`), `world ${seed}: it flies at the first press`)
    flown++
    p.close()
  }
  assert.ok(flown > 7 && asked > 1 && rocks > 0, `${flown} flown, ${asked} asked, ${rocks} rocks`)
})

test('a crew goes from one room to another with one click, and one “Undo” brings it back', async () => {
  const p = await at(1, 'first', play(1, 'first').slice(0, 30)), room = (key: string) => viewOf(p).hexes.find((h) => `${h.q},${h.r}` === key)!, was = did(p)
  assert.ok(room('3,1').waits && !viewOf(p).idle, 'a room stands still, and nobody is free')
  p.click('[data-hex="3,1"]')
  assert.match(p.text('#console'), /Bring the crew from/)
  p.click(p.seen('#console [data-move]').find((b) => /a lab/.test(b.textContent))!)
  assert.ok(room('3,1').crew, 'the reactor has a crew')
  assert.equal(viewOf(p).hexes.filter((h) => h.waits).map((h) => h.module).join(), 'lab')
  p.click('#undo')
  assert.equal(did(p), was, 'one step back')
  p.click(`[data-hex="${viewOf(p).hexes.filter((h) => h.module === 'lab').map((h) => `${h.q},${h.r}`)[0]}"]`)
  assert.match(p.text('#console'), /Send the crew to/)
  p.click('#console [data-move]')
  assert.ok(room('3,1').crew)
  p.press('u')
  assert.equal(did(p), was)
  p.close()
})

test('a second click on the same place never takes back what the first one did with a crew, and a second Enter does not either', async () => {
  for (const key of [false, true]) {
    const p = await at(1, 'first', play(1, 'first').slice(0, 30)), was = p.saved.commands.length, room = (k: string) => viewOf(p).hexes.find((h) => `${h.q},${h.r}` === k)!, crew = () => p.seen('#console [data-move], #console [data-do^="crew"]')[0]
    p.click('[data-hex="3,1"]')
    const again = () => { if (key) { crew().focus(); p.press('Enter') } else p.click(crew()) }
    again()
    const now = did(p)
    assert.ok(room('3,1').crew && p.saved.commands.length > was, 'the first one brings a crew')
    for (let i = 0; i < 5; i++) { again(); assert.equal(did(p), now, `${key ? 'Enter' : 'click'} ${i + 2} counts for nothing`); await p.wait(300) }
    await p.wait(400)
    again()
    assert.notEqual(did(p), now, 'after a moment the opposite button works')
    p.close()
  }
})

test('the button for crews opens the room that matters most, or shows it first: a farm while food gets less, a reactor while energy does', async () => {
  const seen = { farm: 0, reactor: 0 }
  let choice = 0
  for (const seed of range(1, 12)) for (const off of [['workshop', 'farm', 'reactor'], ['workshop', 'lab', 'farm'], ['workshop', 'lab', 'reactor']]) {
    const s = later({ saved: { seed, start: 'first', commands: ['route left', 'end'] } })
    for (const m of off) { const h = s.view.hexes.find((x) => x.module === m && x.crew); if (h) s.do(`crew ${h.q},${h.r} off`) }
    const v = s.view, wait = v.hexes.filter((h) => h.waits).map((h) => h.module), less = (['food', 'energy'] as const).filter((x) => v.year[x] < 0).sort((a, b) => (v.short[a] ?? 99) - (v.short[b] ?? 99)).map((x) => (x === 'food' ? 'farm' as const : 'reactor' as const)).filter((x) => wait.includes(x))
    if (v.stop || v.over || !less.length) continue
    const p = await at(seed, 'first', s.saved.commands)
    if (seed % 2) p.click('#can-crew'); else p.press('2')
    const kinds = new Set(wait).size, title = p.text('#t-console'), first = p.seen('#console [data-do^="crew"]')[0]?.dataset.do
    if (kinds > 1 && v.idle) { assert.equal(title, 'Crews', `world ${seed}: ${wait} wait, side by side`); const h = v.hexes.find((x) => first === `crew ${x.q},${x.r} on`); assert.equal(h?.module, less[0], `world ${seed}: ${wait} wait, first ${first}`); choice++ }
    else assert.match(title, less[0] === 'farm' ? /^Farm/ : /^Reactor/, `world ${seed}: ${wait} wait`)
    seen[less[0]]++
    p.close()
  }
  assert.ok(seen.farm > 2 && seen.reactor > 2 && choice > 2, `${JSON.stringify(seen)}, ${choice} times a choice`)
})

test('the button for crews opens a room that waits for one, or the people on your ship, and never a new room', async () => {
  let rooms = 0, people = 0
  for (const seed of [1, 4, 6]) for (const n of [7, 9, 20, 30, 45]) {
    const all = play(seed, 'first').slice(0, n), v = later({ saved: { seed, start: 'first', commands: all } }).view
    if (v.stop || v.over) continue
    const p = await at(seed, 'first', all)
    if (p.buttons().includes(p.one('#can-crew')!)) { p.click('#can-crew'); assert.match(p.text('#t-console'), v.hexes.some((h) => h.waits) ? /^(Farm|Reactor|Lab|Workshop)/ : /^(Your people|People|Crews)/i); if (v.hexes.some((h) => h.waits)) rooms++; else people++ }
    p.close()
  }
  assert.ok(rooms && people, `${rooms} rooms, ${people} times the people`)
})

test('“Take it back” stands beside an answer also when more was done after it: it says how many things go with it, and the questions are asked again', async () => {
  const p = await at(9, 'full', landing(9, 'full', (v) => !!v.stop!.offer && !v.stop!.offer.yes && v.stop!.loads > 1)!), was = did(p), back = () => p.seen('#console [data-go="undo"]')
  p.click('[data-do="offer no"]')
  await p.wait(2000)
  p.click('#step-offer')
  assert.equal(back()[0].textContent, 'Take it back')
  p.click('#step-load'); p.click('[data-do="load food"]'); p.click('[data-do="load food"]')
  p.click('#step-offer')
  assert.equal(back()[0].textContent, 'Take it back, and 2 things after it')
  p.click(back()[0])
  assert.equal(did(p), was)
  assert.equal(p.text('#t-console'), 'The offer', 'the question is open again')
  await p.wait(2000)
  p.click('[data-do="offer no"]')
  await p.wait(3000)
  assert.match(`${says(p)} ${p.text('#t-console')}`, /supplies/i, 'and what was seen before is asked once more')
  p.close()
})

test('every turn of a flight can be seen, and no flight takes more than about five seconds', () => {
  const was = settings.pace, whole = (turns: number, past = 0) => turnTime(turns, past) * turns
  settings.pace = PACE.find(([x]) => x === 'Normal')![1]
  assert.equal(turnTime(1), 1000)
  assert.equal(turnTime(4), 1000)
  for (const n of range(1, 12)) assert.ok(whole(n) <= 5010, `${n} turns take ${whole(n)}`)
  for (const n of range(2, 8)) assert.ok(whole(n, n) > 4000 && whole(n, n) < 5000, `past the black hole ${n} turns take ${whole(n, n)}`)
  settings.pace = 0
  assert.deepEqual([turnTime(3), turnTime(3, 3)], [0, 0], 'at once is at once')
  settings.pace = was
})

test('the way past the black hole has the window for itself, two clocks run apart, and a key goes on', async () => {
  const [seed, start, k] = range(1, 60).flatMap((n) => STARTS.map((x) => [n, x] as const)).map(([n, x]) => {
    const s = new Session({ seed: n, start: x, commands: [] }), all = play(n, x)
    for (const [i, c] of all.entries()) { const { stop } = s.view; if (c === 'end' && stop?.next && stop.route !== null && stop.next[stop.route].hole && s.leg() > 1) return [n, x, i] as const; s.do(c) }
    return null
  }).find((x) => x)!
  const p = await at(seed, start, play(seed, start).slice(0, k)), clock = () => [p.text('#clock-ship'), p.text('#clock-out')].map((x) => Number(/\d+/.exec(x)![0]))
  while (!/^Fly/.test(says(p))) if (/^(Answer|Pick)/.test(says(p))) await answer(p); else p.click('#fly')
  const v = viewOf(p), way = v.stop!.next![v.stop!.route!]
  p.click('#fly')
  assert.ok(p.one('#game')!.classList.contains('past'))
  assert.equal(p.one('#clocks')!.hidden, false)
  assert.match(p.text('#strip'), /The black hole/)
  assert.deepEqual(clock(), [v.turn, v.outside + 1])
  await p.wait(4600 / way.turns / 2 + 30)
  assert.deepEqual(clock(), [v.turn, v.outside + 2], 'outside the next turn has begun already')
  await p.wait(4600 / way.turns / 2 + 30)
  assert.deepEqual(clock(), [v.turn + 1, v.outside + 1 + N.holeTime])
  p.press('g')
  await p.wait(30)
  assert.equal(p.one('#clocks')!.hidden, true, 'a key goes on')
  assert.equal(p.one('#game')!.classList.contains('past'), false)
  p.close()
})

// ================================================================================================ panels
test('every panel closes with its ×, with its round button and with its key, opens again, and is remembered when the page is opened again', async () => {
  const store = new Map<string, string>()
  let p = await begin('first', store)
  way(p)
  assert.deepEqual(panels(p), Object.keys(OPEN).filter((x) => OPEN[x as 'map']), 'what is open at first')
  for (const x of Object.keys(PANEL)) {
    const go = x === 'map' ? 'chart' : x, key = x === 'map' ? null : ACTIONS[x as 'earth'].key, others = panels(p).filter((y) => y !== x), closed = () => assert.deepEqual(panels(p), others, x), open = () => assert.deepEqual([...panels(p)].sort(), [...others, x].sort(), x)
    if (!panels(p).includes(x)) p.click(`:is(#tools, #views) [data-go="${go}"]`)
    open()
    p.click(`#${PANEL[x]} .x`); closed()
    p.click(`:is(#tools, #views) [data-go="${go}"]`); open()
    p.click(`:is(#tools, #views) [data-go="${go}"]`); closed()
    if (!key) continue
    p.press(key); open()
    if (!['letters', 'colonies'].includes(x)) { p.press(key); closed(); p.press(key); open() }
    assert.equal(p.one(`#tools [data-go="${go}"]`)!.getAttribute('aria-pressed'), 'true', x)
  }
  for (const x of ['earth', 'letters']) p.click(`#${PANEL[x]} .x`)
  const left = panels(p)
  p.close()
  p = await Page.open(store)
  p.click('[data-go="resume"]')
  assert.deepEqual(panels(p), left)
  p.close()
  store.set('panels', '{"earth":"x","goals":false')
  p = await Page.open(store)
  p.click('[data-go="resume"]')
  assert.deepEqual(panels(p), Object.keys(OPEN).filter((x) => OPEN[x as 'map']), 'and if what was kept is broken, it begins as the first time')
  p.close()
})

test('hiding all panels leaves only the world and one button, and the same key, Esc or a click anywhere brings back what was open', async () => {
  const p = await at(1, 'full', play(1, 'full').slice(0, 14))
  p.click('#goals .x')
  const was = panels(p), text = sees(p)
  for (const [i, back] of [() => p.press('x'), () => p.press('Esc'), () => p.clickWorld(), () => p.click('#tools [data-go="hide"]')].entries()) {
    if (i % 2) p.press('x'); else p.click('#tools [data-go="hide"]')
    assert.deepEqual(panels(p), [])
    assert.deepEqual(p.buttons().filter((b) => !b.closest('#world')).map((b) => b.getAttribute('data-go')), ['hide'], 'one button is left')
    assert.equal(p.text('#top') + p.text('#dial') + p.text('#console') + p.text('#strip'), '')
    back()
    assert.deepEqual(panels(p), was)
    assert.equal(sees(p), text, 'everything is as it was')
  }
  p.press('x'); p.press('l')
  assert.ok(panels(p).includes('letters') && panels(p).includes('earth'), 'the key of one panel brings all of them back')
  p.close()
})

test('Esc always goes one step back: from the improvements, from a room, from a question, and then to the menu', async () => {
  const p = await at(1, 'full', play(1, 'full').slice(0, 14)), tree = () => p.seen('#tree').length > 0, title = () => p.text('#t-console')
  while (!viewOf(p).stop) { p.click('#fly'); await p.wait(60_000) }
  p.press('2')
  assert.match(title(), TITLE.supplies)
  p.click('#hexes [data-hex="2,0"]')
  const room = title()
  assert.doesNotMatch(room, TITLE.supplies)
  if (p.seen('[data-go="change"]').length) { p.click('[data-go="change"]'); assert.match(title(), /^Change the/); p.press('Esc'); assert.equal(title(), room) }
  p.press('t')
  assert.ok(tree())
  p.press('Esc')
  assert.ok(!tree(), 'the improvements are closed')
  p.click('#hexes [data-hex="2,0"]')
  p.press('Esc')
  if (title()) { p.press('Esc') }
  assert.equal(title(), '', 'no question is open')
  assert.equal(page(p), '')
  p.press('Esc')
  assert.equal(page(p), 'menu')
  p.press('Esc')
  assert.equal(page(p), '')
  p.close()
})

test('what a player opens in a panel closes with the same button: letters, people on another world, a room, a store', async () => {
  const p = await at(1, 'full', play(1, 'full').slice(0, 60)), open = (q: string) => p.one(q)!.getAttribute('aria-expanded') === 'true'
  if (!panels(p).includes('colonies')) p.click('#tools [data-go="colonies"]')
  for (const q of ['#mail-earth', '#mail-people', '#mail-ship']) {
    if (p.one(q)!.disabled) continue
    const was = open(q), letters = () => p.one(q)!.parentElement!.querySelectorAll('li').filter((x) => x.checkVisibility()).length
    p.click(q)
    assert.equal(open(q), !was, q)
    assert.equal(letters() > 0, !was, `${q}: the letters`)
    p.click(q)
    assert.equal(open(q), was, q)
  }
  const id = p.all('#colonies [data-colony]').map((b) => `#${b.id}`)
  assert.ok(id.length > 1, 'people on two worlds')
  for (const q of id) {
    if (open(q)) p.click(q)
    assert.ok(!open(q))
    p.click(q)
    assert.ok(open(q) && id.filter(open).length === 1, `${q}: one card is open`)
  }
  p.click(id.at(-1)!)
  assert.equal(p.all('#colonies .card').length, 0, 'a second click closes the card')
  for (const q of ['#hexes [data-hex="2,0"]', '#top [data-menu="food"]']) {
    p.click(q)
    assert.ok(p.text('#t-console').length > 2, q)
    p.click(q)
    assert.ok(!p.seen('#console .sheet').length || /^(offer|load|stay|send|next)$/.test(p.one('#console .sheet')!.dataset.of!), `${q}: closed`)
  }
  p.close()
})

// ================================================================================================ what a press does
test('a new letter lies there large after the landing, Enter or a click takes it away, F simply goes on, and a click in the column opens any letter again', async () => {
  let shown = 0, passed = 0, again = 0
  for (const [seed, start] of [[4, 'full'], [9, 'full'], [5, 'first']] as const) {
    const p = await at(seed, start)
    for (let i = 0; i < 120 && !viewOf(p).over; i++) {
      const line = says(p), was = did(p)
      p.press('f')
      if (/^(Answer|Pick)/.test(line)) { await p.wait(5000); await answer(p); continue }
      await p.wait(60_000)
      if (did(p) === was || !p.seen('#post').length) continue
      const where = `on turn ${viewOf(p).turn} of world ${seed}`, all = Number(p.text('#post').match(/Next letter: (\d+) more/)?.[1] ?? 0) + 1, text = p.text('#post .text')
      shown++
      assert.ok(text.length > 20, where)
      if (shown % 3 === 0) { const next = says(p), now = did(p); p.press('f'); await p.wait(1000); passed++; assert.equal(p.seen('#post').length, 0, `${where}: the letter goes with the next press`); assert.ok(did(p) !== now || p.seen('#console').length > 0, `${where}: “${next}” did nothing`); continue }
      const now = did(p)
      for (let n = all; n > 0; n--) { assert.ok(p.seen('#post').length, `${where}: ${n} letters are left`); if (shown % 2) p.press('Enter'); else p.click('#post [data-letter]') }
      assert.equal(p.seen('#post').length, 0, `${where}: all are read`)
      assert.equal(did(p), now, `${where}: a letter does nothing to the run`)
      const row = p.seen('#letters [data-letter]')[0]
      if (!row) continue
      again++
      p.click('#letters [data-letter]')
      assert.ok(p.seen('#post').length && row.textContent.includes(p.text('#post .text').slice(0, 30)), `${where}: the letter in the column`)
      p.press('Escape')
      assert.equal(p.seen('#post').length, 0, `${where}: Esc closes it`)
      assert.equal(page(p), '', `${where}: and nothing else`)
    }
    p.close()
  }
  assert.ok(shown > 8 && passed > 2 && again > 4, `${shown} letters, ${passed} times F, ${again} opened again`)
})

test('new letters open with the oldest first. With the keys the ring stands on the letter, then where it was, and one Enter too many never flies', async () => {
  let many = 0, all = 0, sheet = 0
  for (const [seed, start] of [[4, 'full'], [9, 'full'], [5, 'first'], [12, 'first']] as const) {
    const p = await at(seed, start, play(seed, start).slice(0, 60))
    for (let i = 0; i < 90 && !viewOf(p).over; i++) {
      const line = says(p), was = did(p)
      p.press('f')
      if (/^(Answer|Pick)/.test(line)) { await p.wait(5000); await answer(p); continue }
      await p.wait(60_000)
      if (did(p) === was || !p.seen('#post').length) continue
      const where = `on turn ${viewOf(p).turn} of world ${seed}`, ages: number[] = [], now = did(p)
      while (p.seen('#post').length) {
        assert.equal(p.focus.getAttribute('data-letter'), 'next', `${where}: the ring stands on the letter`)
        ages.push(Number(p.text('#post .age').match(/(\d+) turns? ago/)?.[1] ?? 0))
        p.press('Enter')
        assert.ok(ages.length < 20, where)
      }
      assert.deepEqual(ages, [...ages].sort((a, b) => b - a), `${where}: the oldest first`)
      assert.ok(viewOf(p).stop && ui(p) ? p.focus.closest('#console') : p.focus.id === 'fly', `${where}: then it stands on ${p.focus.tag} ${p.focus.id}`)
      const does = p.focus.getAttribute('data-do')
      p.press('Enter')
      if (does) { sheet++; assert.equal(did(p).split(';').length, now.split(';').length + 1, `${where}: a button in the question takes the key at once`) }
      for (let k = 0; k < 2; k++) { await p.wait(250); if (p.focus.id === 'fly') p.press('Enter') }
      assert.equal(did(p).split(';').filter((x) => x === 'end').length, now.split(';').filter((x) => x === 'end').length, `${where}: nothing flies`)
      if (!does) assert.equal(did(p), now, `${where}: and nothing is answered`)
      await p.wait(800)
      all++; if (new Set(ages).size > 1) many++
    }
    p.close()
  }
  assert.ok(all > 8 && many > 2 && sheet > 2, `${all} times letters, ${many} times of different age, ${sheet} times with a question open`)
})
const ui = (p: Page) => p.seen('#console').length > 0

test('one Enter too many after the last letter ends no turn either if nothing has the ring, or if it stands on “1 turn”. A moment later both work', async () => {
  for (const how of ['nothing', '1 turn']) {
    const p = await at(1, 'first', ASKED.slice(0, 20)), turn = () => viewOf(p).turn
    if (how === 'nothing') { p.click('#fly'); p.clickWorld(); await p.wait(60_000); assert.equal(p.focus.tag, 'body') } else p.click('#end')
    assert.ok(p.seen('#post').length, `${how}: a letter has come`)
    while (p.seen('#post').length) { p.press('Enter'); await p.wait(100) }
    const now = turn()
    for (let i = 0; i < 3; i++) { p.press('Enter'); await p.wait(200) }
    assert.equal(turn(), now, `${how}: nothing flies`)
    assert.equal(p.focus.id, how === 'nothing' ? 'fly' : 'end')
    await p.wait(1000)
    p.press('Enter')
    await p.wait(60_000)
    assert.ok(turn() > now, `${how}: now it does`)
    p.close()
  }
})

test('L leads to the first new letter, and the ring can be seen there at once', async () => {
  let fresh = 0
  for (const seed of [4, 9]) for (const n of range(8, 30).map((x) => x * 2)) {
    const p = await at(seed, 'full', play(seed, 'full').slice(0, n))
    if (panels(p).includes('letters') && !page(p) && !p.seen('#word').length) {
      p.press('l')
      const first = p.seen('#letters .fresh button')[0] ?? p.buttons().find((b) => b.closest('#letters .in'))
      assert.ok(p.focus === (first ?? p.one('#fly')), `${n} of ${seed}: ${p.focus.tag} ${p.focus.id}`)
      if (p.focus.closest('.fresh')) { fresh++; const id = p.focus.getAttribute('data-letter'); p.press('Enter'); p.press('Enter'); assert.equal(p.focus.getAttribute('data-letter'), id, 'after reading it the ring is back there') }
    }
    p.close()
  }
  assert.ok(fresh > 5, `${fresh} new letters`)
})

test('the improvements open with one that helps now. If none does, nothing is chosen, and with the keys the ring and the words are on one that the next Enter cannot pay for', async () => {
  let some = 0, no = 0, other = 0
  for (const seed of [5, 10, 7, 3]) for (const n of range(3, 20).map((x) => x * 7)) {
    const commands = play(seed, 'first').slice(0, n), s = new Session({ seed, start: 'first', commands }), v = s.view, helps = v.tree.filter((x) => !x.problem && !helpsWhen(v, x).off)
    if (v.over) continue
    const p = await at(seed, 'first', commands), on = () => p.one('#tree .node.on')?.getAttribute('data-node') ?? null
    for (const how of ['t', '#can-learn', '#tools [data-go="tree"]']) {
      if (how === '#can-learn' && !p.buttons().includes(p.one(how)!)) continue
      if (how === 't') p.press('t'); else p.click(how)
      const first = how === 't' ? v.tree.find((x) => x.room === v.tree[0].room && x.problem)! : null, is = helps[0] ?? first
      assert.equal(on(), is?.key ?? null, `${how} after ${n} commands of world ${seed}`)
      if (how === 't') { assert.equal(p.focus.getAttribute('data-node'), is.key, `the ring after ${n} commands of world ${seed}`); assert.ok(p.text('#tree .says').startsWith(is.name), 'and the words below speak about the same one') }
      p.click('#tree .x')
    }
    if (helps.length) some++; else no++
    if (helps[0] && helps[0].key !== v.tree.find((x) => !x.problem)!.key) other++
    p.close()
  }
  assert.ok(some > 5 && no > 5 && other > 1, `${some} times one, ${no} times none, ${other} times another one than the first that can be paid`)
  // here the first one can be paid, and it would do nothing
  const p = await at(1, 'first', [...ASKED, ...'offer no;leave 3;load energy;home container;load materials;load materials;load materials;build 2,-1 lab;load energy;crew 2,0 off;crew 0,0 off;crew 3,0 on;crew 2,1 on;end;improve hot-core;end'.split(';')]), v = viewOf(p), now = did(p)
  assert.ok(!v.tree[0].problem && v.tree.every((x) => x.problem || helpsWhen(v, x).off))
  p.press('t'); p.press('Enter'); p.press('Enter')
  assert.equal(did(p), now, 'nobody buys it by accident')
  p.one(`#tree [data-node="${v.tree[0].key}"]`)!.focus()
  assert.match(p.text('#tree .says'), /It does nothing now/)
  p.press('Enter')
  assert.equal(did(p), `${now};improve ${v.tree[0].key}`, 'whoever goes there and reads it can have it')
  p.close()
})

// ================================================================================================ where the ring of the keys goes
/** On the first landing of this run three supplies are left, and nobody has answered anything. */
const LANDED = 'load food;load materials;load food;route left;build 2,-1 reactor;end;end;end;end;improve double-decks;end'.split(';')
/** A world with an offer that has to be answered, and a way that is picked. */
const ASKED = 'route right;load food;load food;build 2,1 lab;load food;crew 2,-1 off;end;end;crew 2,-1 on;end;end;improve tall-farms;end;end;route left;improve clear-line;leave 3;load energy;load food;home hold;load materials;build 3,1 reactor;load energy;load energy;crew 2,-1 off;end;end;improve second-bench;crew 3,1 off;crew 2,-1 on;end;route left'.split(';')
/** Here a container is on board, and the second colony is struggling. Whoever hurries it hurts it for good. */
const NEEDED = 'route right;load food;load food;load food;crew 2,-1 off;end;end;end;end;improve big-mirror;end;build 2,1 lab;end;route right;leave 2;load food;load food;route left;end;end;crew 2,-1 on;end;end;route left;improve landing-maps;offer yes;leave 1;load food;load food;load energy;end;end;improve clear-line;end;end;ask 1;open energy;end;crew 2,-1 on;end;route right;improve second-bench;offer no'.split(';')
/** Here two things of the same question can be taken back, each with its own link. */
const TWICE = 'route left;load food;load food;build 2,1 farm;load energy;crew 2,-1 off;end;end;end;end;improve tall-farms;crew 2,-1 on;end;crew 2,0 off;end;route left;leave 3;ask 1;home hold;load materials'.split(';')
const ring = (p: Page) => p.focus.id || ['data-do', 'data-node', 'data-go', 'data-colony'].map((a) => p.focus.getAttribute(a)).find(Boolean)

test('quick clicks on + and − at “Who stays” all count, and the second half of a double click from somewhere else does not', async () => {
  const p = await at(5, 'full', LANDED), n = () => Number(p.text('#console .stepper b').match(/\d+/)![0])
  p.click('#step-stay')
  const from = n()
  for (let i = 1; i < 5; i++) p.click('#stay-less', 1, i)
  assert.equal(n(), from - 4)
  for (let i = 1; i < 4; i++) p.click('#stay-more', 1, i)
  assert.equal(n(), from - 1)
  p.click('#stay-less', 1, 2)
  assert.equal(n(), from - 1, 'this double click began on +')
  p.close()
})

test('after the last supply, and after an answer to an offer, the ring goes on to what is still open, and to the bright button only if nothing is', async () => {
  let p = await at(5, 'full', [...LANDED, 'route left'])
  p.press('2')
  while (/^load /.test(ring(p)!)) p.press('Enter')
  assert.ok(!p.buttons().some((b) => /^load /.test(b.getAttribute('data-do') ?? '')), 'nothing more can be taken')
  assert.equal(ring(p), 'step-stay', 'somebody could stay here')
  p.close()
  p = await at(1, 'first', ASKED)
  p.press('1'); p.press('Right')
  assert.match(ring(p)!, /^offer /)
  p.press('Enter')
  assert.equal(ring(p), 'step-load', 'at once')
  await p.wait(2000)
  assert.equal(ring(p), 'step-load', 'and later: two supplies are not used')
  p.close()
  let last = 0
  for (const s of states(range(1, 12), 'first', 1)) { // whoever takes the last supply with everything else done stands on the bright button
    const st = s.view.stop
    if (last > 3 || s.view.over || !st?.number || st.loads !== 1 || st.route === null || st.offer?.asks || !['stay', 'send'].every((id) => { const x = stepsOf(s).find((y) => y.id === id)!; return x.no || ((x.done || x.idle) && !x.more) })) continue
    p = await at(s.view.seed, 'first', s.saved.commands)
    p.press('2')
    for (let i = 0; i < 4 && !(/^load /.test(ring(p) ?? '') && !p.focus.disabled); i++) p.press('Right')
    p.press('Enter')
    assert.equal(viewOf(p).stop!.loads, 0)
    const more = stepsOf(new Session(p.saved)).find((x) => !x.no && (x.more || (!x.done && !x.idle)))
    assert.equal(ring(p), more ? `step-${more.id}` : 'fly', `after ${did(p)}`)
    if (!more) last++
    p.close()
  }
  assert.ok(last > 0, 'nothing is left to do')
})

test('after a container went to a colony the ring stands on its line, and never by itself on what hurts them for good', async () => {
  const p = await at(19, 'first', NEEDED)
  p.press('4')
  p.one('#console [data-do="help 2 container"]')!.focus()
  p.press('Enter')
  assert.ok(did(p).endsWith('help 2 container'))
  assert.equal(ring(p), 'near-2')
  assert.ok(p.seen('#console [data-do="ask 2"].hurry').length, 'they could be hurried now')
  for (let i = 0; i < 3; i++) p.press('Enter')
  assert.ok(did(p).endsWith('help 2 container'), 'three more Enters hurry nobody')
  p.close()
})

test('up and down stay in their column: they never jump to something in the next one that gives things away', async () => {
  const p = await at(19, 'first', NEEDED), own = El.prototype.getBoundingClientRect
  p.press('4')
  // two columns, and in the left one nothing stands lower than the container
  const box = (x: number, y: number) => ({ x, y, width: 200, height: 40, left: x, top: y, right: x + 200, bottom: y + 40 }) as DOMRect
  const left = p.seen('#console .sends > div')[0].querySelectorAll('button'), right = p.buttons().filter((b) => b.closest('#console .card'))
  assert.ok(left.length && right.length > 1)
  El.prototype.getBoundingClientRect = function () { const i = left.indexOf(this), k = right.indexOf(this); return i >= 0 ? box(20, 600 + 50 * i) : k >= 0 ? box(400, 700 + 50 * k) : this.closest('#console') && this.tag === 'button' ? box(5000, 0) : own.call(this) }
  left.at(-1)!.focus()
  p.press('Down'); p.press('Down')
  assert.ok(p.focus === left.at(-1), `the ring went to ${ring(p)}`)
  right[0].focus()
  p.press('Down')
  assert.ok(p.focus === right[1], 'in its own column it goes on')
  El.prototype.getBoundingClientRect = own
  p.close()
})

test('in the improvements down and up go card by card through one kind of room, also where nobody sees it, and to “Learn” only from the last one', async () => {
  let learn = 0
  for (const s of states(range(2, 9), 'first', 7)) {
    const v = s.view, room = v.tree.find((x) => !x.problem && x.level === 'b')?.room
    if (v.over || !room || learn > 3) continue
    const p = await at(v.seed, 'first', s.saved.commands), seen: string[] = [], own = El.prototype.scrollIntoView
    El.prototype.scrollIntoView = function () { seen.push(this.getAttribute('data-node') ?? '') }
    p.press('t')
    assert.equal(seen.at(-1), ring(p), 'the chosen one is in view when the page opens')
    const cards = p.all('#tree [data-node]').map((e) => e.getAttribute('data-node')!).filter((k) => v.tree.find((x) => x.key === k)!.room === room)
    p.one(`#tree [data-node="${cards[0]}"]`)!.focus()
    for (const key of cards.slice(1)) { p.press('Down'); assert.equal(ring(p), key); assert.equal(seen.at(-1), key, 'it comes into view') }
    p.press('Down')
    learn++
    assert.equal(ring(p), `improve ${cards.at(-1)}`, 'and only then the button')
    for (const key of [...cards].reverse()) { p.press('Up'); assert.equal(ring(p), key, 'up goes back the same way') }
    El.prototype.scrollIntoView = own
    p.close()
  }
  assert.ok(learn > 0, `${learn} times something to learn in the last row`)
})

test('after a page is closed the ring stands on the button that opened it', async () => {
  let p = await at(5, 'full', LANDED)
  for (const go of ['menu', 'help']) {
    p.one(`#tools [data-go="${go}"]`)!.focus()
    p.press('Enter')
    assert.ok(page(p), go)
    p.press('Esc')
    assert.equal(page(p), '')
    assert.ok(p.focus.closest('#tools') && p.focus.getAttribute('data-go') === go, `${go}: ${ring(p)}`)
  }
  p.one('#earth [data-go="class"]')!.focus()
  p.press('Enter')
  assert.equal(page(p), 'class')
  p.press('Esc')
  assert.ok(p.focus.closest('#earth') && ring(p) === 'class', `the panel of the class: ${ring(p)}`)
  p.clickWorld(); p.press('h'); p.press('Esc')
  assert.ok(p.focus.closest('#console'), `nothing had the ring: now it stands in the open question, and not on the bright button, but on ${ring(p)}`)
  p.close()
  const q = await at(16, 'first', TWICE), all = () => q.buttons().filter((b) => b.closest('#game'))
  q.press('4')
  const links = q.seen('#console [data-go="undo"]')
  assert.ok(links.length === 2 && q.seen('#views [data-view]').length === 3, 'two links that take back, and three views')
  for (let i = 0; i < all().length; i++) {
    const b = all()[i], what = `${b.id} ${b.textContent}`.trim()
    b.focus()
    q.press('h'); q.press('Esc')
    assert.equal(page(q), '')
    assert.ok(q.focus === all()[i], `${what}: the ring went to ${ring(q)}`)
  }
  q.close()
  // one page leads to the next one
  p = await at(5, 'full', LANDED)
  p.click('#tools [data-go="menu"]')
  for (const go of ['help', 'settings', 'ask']) {
    p.one(`#dialog [data-go="${go}"]`)!.focus()
    p.press('Enter')
    assert.ok(page(p) !== 'menu', go)
    p.press('Esc')
    assert.ok(page(p) === 'menu' && ring(p) === go, `back from ${go}: ${ring(p)}`)
  }
  p.close()
})

test('a panel that was closed again takes no room from the one of the class', async () => {
  const p = await at(19, 'first', NEEDED), left = p.one('#left')!
  Object.assign(left, { scrollHeight: 900, clientHeight: 500 }) // too low for all of them
  p.press('c')
  if (!panels(p).includes('colonies')) p.press('c')
  assert.ok(panels(p).includes('colonies') && left.classes.includes('no-earth'), 'the one that was opened last stays')
  p.press('c')
  assert.ok(!panels(p).includes('colonies'))
  assert.ok(!left.classes.includes('no-earth') && panels(p).includes('earth'), left.className)
  p.close()
})

test('in a low window the help for the keys stays away while a question is open', async () => {
  const p = await at(5, 'full', LANDED, new Map()), own = El.prototype.getBoundingClientRect, low = () => { El.prototype.getBoundingClientRect = function () { return this.id === 'console' ? { x: 0, y: 250, width: 1440, height: 650, left: 0, top: 250, right: 1440, bottom: 900 } as DOMRect : own.call(this) } } // the question leaves only a low strip of the map
  p.press('t'); p.press('Esc'); p.press('2')
  assert.ok(p.seen('#strip .keys').length, 'there is room for it')
  low()
  p.press('3')
  assert.ok(p.seen('#console').length && !p.seen('#strip .keys').length)
  assert.ok(p.text('#strip').length > 10, 'the news stay')
  p.press('Esc')
  assert.ok(!p.seen('#console').length && p.seen('#strip .keys').length, 'without a question it is there again')
  El.prototype.getBoundingClientRect = own
  p.close()
})

test('a letter that was read is not new any more: not in the list, not on the envelope, and not after the page was closed', async () => {
  const store = new Map([['keys', 'yes']])
  let p = await begin('full', store), n = 0
  const badge = () => Number(p.text('#tools [data-go="letters"]').match(/\d+/)?.[0] ?? 0), marked = () => p.all('#letters .fresh').length
  for (let i = 0; i < 140 && n < 5 && !viewOf(p).over; i++) {
    const line = says(p)
    p.click('#fly')
    if (/^(Answer|Pick)/.test(line)) { await p.wait(5000); await answer(p); continue }
    await p.wait(60_000)
    if (!p.seen('#post').length || !p.seen('#letters .group').length) continue
    const was = badge(), rows = marked(), order = () => p.all('#letters [data-mail], #letters [data-letter]').map((e) => e.getAttribute('data-mail') ?? e.getAttribute('data-letter')).join(), list = order()
    let read = 0
    while (p.seen('#post').length) { p.press('Enter'); read++; assert.equal(badge(), was - read); assert.equal(marked(), rows - read) }
    assert.equal(order(), list, 'nothing in the list moves or closes')
    for (let k = 0; k < 9 && p.seen('#letters .fresh button').length; k++) { p.click('#letters .fresh button'); p.press('Esc') } // what the ship says
    assert.equal(marked(), 0)
    assert.equal(badge(), 0)
    assert.ok(!/\bnew\b/.test(p.seen('#letters .age').map((e) => e.textContent).join()), 'the word is gone too')
    p.click('#letters [data-letter]')
    assert.ok(!/\bnew\b/.test(p.text('#post .age')), 'also when it lies there large once more')
    p.press('Esc')
    p.close()
    p = await Page.open(store)
    p.click('[data-go="resume"]')
    assert.equal(badge(), 0, 'after “Go on”')
    assert.equal(marked(), 0)
    n++
  }
  p.close()
  assert.ok(n > 3, `${n} times letters`)
})

test('the line about the last moment to ask leads to the people who can be asked', async () => {
  let n = 0
  for (const s of states(range(1, 6), 'full', 1)) {
    if (!s.why.includes('last moment to ask') || n > 5) continue
    const p = await at(s.view.seed, 'full', s.saved.commands)
    if (!p.seen('#strip [data-can="ask"]').length) { p.close(); continue }
    n++
    p.click('#strip [data-can="ask"]')
    assert.ok(p.seen('#console').length || p.seen('#colonies').length, `on turn ${s.view.turn} of world ${s.view.seed}`)
    assert.ok(p.buttons().some((b) => /^ask \d/.test(b.getAttribute('data-do') ?? '')), `on turn ${s.view.turn} of world ${s.view.seed}: ${p.text('#console')}`)
    p.close()
  }
  assert.ok(n > 2, `${n} alarms`)
})

test('a double click answers once: the second click never reaches the button that comes next', async () => {
  let n = 0
  for (const seed of [9, 11, 14]) {
    const p = await at(seed, 'full')
    for (let i = 0; i < 40 && !viewOf(p).over; i++) {
      const all = p.buttons().filter((b) => /^(offer|route) /.test(b.getAttribute('data-do') ?? '') && b.closest('#console'))
      if (all.length) {
        const was = p.saved.commands.length, open = panels(p).length, b = pick(all), what = b.getAttribute('data-do')!, again = /true/.test(b.getAttribute('aria-pressed') ?? '')
        p.click(b, 2)
        for (const x of p.buttons().filter((y) => y.closest('#console'))) if (x.isConnected && x !== b) p.click(x, 1, 2) // the second half of a double click, on whatever the page has put under the mouse by then
        await p.wait(2000)
        assert.deepEqual(p.saved.commands.slice(was), again ? [] : [what], `world ${seed}`)
        assert.ok(!page(p) && panels(p).length === open, 'and no panel or page has moved')
        n++
      }
      if (/^(Answer|Pick)/.test(says(p))) continue
      const end = did(p), next = /^Next/.test(says(p))
      p.click('#fly', 2)
      if (next) assert.equal(did(p), end, 'the second click on “Next” does not fly')
      await p.wait(60_000)
    }
    p.close()
  }
  assert.ok(n > 15, `${n} double clicks`)
})

test('"Undo" takes back the last thing, and the question where it was done is open again', async () => {
  const seen = new Set<string>(), VERBS = ['offer', 'load', 'leave', 'home', 'route', 'crew', 'build']
  for (const seed of [9, 3, 4, 12, 14, 20]) {
    if (VERBS.every((x) => seen.has(x))) break
    const p = await at(seed, 'full', play(seed, 'full').slice(0, 60))
    for (let i = 0; i < 90 && !viewOf(p).over; i++) {
      if (i % 3 === 0) { const places = p.buttons().filter((b) => b.hasAttribute('data-hex') || b.hasAttribute('data-menu') || b.hasAttribute('data-colony')); p.click(pick(places)) } // a room, a store, or people on another world
      const was = did(p), fresh = p.buttons().filter((b) => b.hasAttribute('data-do') && !b.getAttribute('data-do')!.startsWith('improve') && !seen.has(b.getAttribute('data-do')!.split(' ')[0]))
      if (fresh.length) {
        await p.wait(2000) // the numbers that rise out of a store are gone
        const b = pick(fresh), verb = b.getAttribute('data-do')!.split(' ')[0], text = p.text('#top'), title = b.closest('#console') ? p.text('#t-console') : ''
        p.click(b)
        await p.wait(1000)
        assert.notEqual(did(p), was, verb)
        if (i % 2) p.press('u'); else p.click('#undo')
        assert.equal(did(p), was, `${verb} is taken back`)
        await p.wait(2000)
        assert.equal(p.text('#top'), text)
        if (title && ['offer', 'load', 'leave', 'home', 'route'].includes(verb)) assert.equal(p.text('#t-console'), title, `${verb}: its question`)
        seen.add(verb)
        continue
      }
      if (/^(Answer|Pick)/.test(says(p))) { p.click('#fly'); if (/^(Answer|Pick)/.test(says(p))) await answer(p); continue }
      p.click('#fly')
      await p.wait(60_000)
      if (p.saved.commands.at(-1) === 'end' && !viewOf(p).over) assert.ok(!p.one('#undo') || p.one('#undo')!.disabled, 'a turn cannot be taken back')
    }
    p.close()
  }
  assert.ok(VERBS.every((x) => seen.has(x)), [...seen].join())
})

test('who learns an improvement sees what they have learned: the tree stays open, and when it closes the rooms of that kind change on the ship', async () => {
  let n = 0
  for (const seed of [3, 9, 11]) {
    const p = await at(seed, 'full', play(seed, 'full').slice(0, 40))
    for (let i = 0; i < 40 && !viewOf(p).over && n < 6; i++) {
      p.press('t')
      const b = p.buttons().find((x) => x.getAttribute('data-do')?.startsWith('improve'))
      if (b) {
        const key = b.getAttribute('data-do')!.split(' ')[1], room = N.tree.find((x) => x.key === key)!.room, better = () => p.asked.filter(([x]) => x === 'better').length, was = better()
        p.click(b)
        assert.ok(p.saved.commands.at(-1) === `improve ${key}` && p.text('#tree').includes('You have learned it'), key)
        await p.wait(6000)
        assert.ok(p.seen('#tree').length && p.one(`#tree [data-node="${key}"]`)!.classes.includes('learned'), `${key}: the tree is still open`)
        assert.equal(better(), was, 'nothing changes behind it')
        if (n % 2) p.press('Esc'); else p.click('#tree .x')
        assert.equal(p.seen('#tree').length, 0, key)
        assert.deepEqual(p.asked.filter(([x]) => x === 'better').at(-1), ['better', room])
        assert.equal(better(), was + 1, 'and then the ship shows it, once')
        n++
        continue
      }
      p.press('Esc')
      if (/^(Answer|Pick)/.test(says(p))) { await answer(p); continue }
      p.click('#fly')
      await p.wait(60_000)
    }
    p.close()
  }
  assert.ok(n > 3, `${n} improvements`)
})

test('every key that is printed on a button does what a click on it does', async () => {
  let n = 0
  for (const length of [20, 46]) {
    const open = () => at(9, 'full', play(9, 'full').slice(0, length)), first = await open(), list: [string, string][] = []
    for (const b of first.buttons()) {
      const key = b.querySelector('kbd')?.textContent.trim()
      if (!key || /^(Esc|L|C)$/.test(key) || (b.id.startsWith('step-') && b.getAttribute('aria-pressed') === 'true')) continue // Esc closes what is open, and with a key you go into what is open already
      list.push([key, b.id ? `#${b.id}` : `:is(#tools, #views, #dial) [data-go="${b.getAttribute('data-go')}"]`])
    }
    first.close()
    assert.equal(new Set(list.map(([k]) => k)).size, list.length, `one key, one button: ${list}`)
    for (const [key, q] of list) {
      const ends: string[] = []
      for (const how of ['key', 'click']) {
        const p = await open()
        if (how === 'key') p.press(key.length === 1 ? key.toLowerCase() : key); else p.click(q)
        await p.wait(60_000)
        const foot = p.text('#tree .says') // without one that helps, the mouse chooses nothing and the ring of the keys stands on the first one
        ends.push(`${page(p)} ${panels(p)} ${did(p)} ${foot ? sees(p).replace(foot, '') : sees(p)}`)
        p.close()
      }
      assert.equal(ends[0], ends[1], `${key} and ${q}`)
      n++
    }
  }
  assert.ok(n > 15, `${n} keys`)
})

test('a whole run can be played with the keys alone, and the key focus is never lost', async () => {
  for (const start of STARTS) {
    const p = await begin(start)
    for (let i = 0; ; i++) {
      assert.ok(i < 300, 'the run never ends')
      const line = says(p), was = did(p)
      if (i === 0) p.press('5')
      if (viewOf(p).over) break
      if (/^(Answer|Pick)/.test(line)) {
        p.press('f')
        assert.ok(p.focus.closest('#console'), `${line}: the key leads into the question, and not to ${p.focus.tag} ${p.focus.id}`)
        for (let k = 0; k < 9 && !(/^(offer|route)/.test(p.focus.getAttribute('data-do') ?? '') && !p.focus.disabled); k++) p.press('Right')
        p.press('Enter')
        await p.wait(1000)
        assert.notEqual(did(p), was, `${line}: Enter chooses`)
      } else { p.press('f'); await p.wait(60_000) }
      assert.ok(p.focus.tag !== 'body' && p.focus.checkVisibility(), `after “${line}” the focus is on ${p.focus.tag} ${p.focus.id}`)
    }
    p.press('Enter')
    assert.equal(page(p), 'end')
    assert.equal(p.focus.getAttribute('data-go'), 'again')
    p.close()
  }
})

test('the keys: left and right stay in their row, the words follow the ring and Enter learns what they say, Space turns a page and never closes it, and the first keys show how to go on', async () => {
  const p = await at(2, 'first', play(2, 'first').slice(0, 74), new Map())
  assert.equal(p.all('#strip .keys').length, 0, 'whoever plays with the mouse reads nothing about keys')
  p.press('t'); p.press('Esc')
  assert.match(p.text('#strip .keys'), /^B ?: your ship\./)
  p.press('t')
  // left and right
  const names = p.seen('#tree [data-node]').map((e) => e.getAttribute('data-node')!), [from, right, below] = names, where: Record<string, number[]> = { [from]: [100, 100], [right]: [900, 100], [below]: [220, 170] }, own = El.prototype.getBoundingClientRect
  El.prototype.getBoundingClientRect = function () { if (!this.closest('#tree') || this.tag !== 'button') return own.call(this); const [x, y] = where[this.getAttribute('data-node') ?? ''] ?? [5000, 5000]; return { x, y, width: 100, height: 60, left: x, top: y, right: x + 100, bottom: y + 60 } as DOMRect }
  const ring = () => p.focus.getAttribute('data-node')
  p.one(`#tree [data-node="${from}"]`)!.focus()
  p.press('Right')
  assert.equal(ring(), right, 'far away in its own row, and not near in the next one')
  p.press('Left')
  assert.equal(ring(), from)
  El.prototype.getBoundingClientRect = own
  // Enter
  const can = viewOf(p).tree.filter((x) => !x.problem)[1], x = viewOf(p).tree.find((y) => y.key === right)! // the first one is marked already
  p.one(`#tree [data-node="${right}"]`)!.focus()
  assert.ok(p.text('#tree .says').startsWith(x.name), 'the words below follow the ring')
  p.one(`#tree [data-node="${can.key}"]`)!.focus()
  assert.ok(p.text('#tree .says').startsWith(can.name) && !did(p).includes(`improve ${can.key}`), 'and nothing is learned by that')
  assert.match(p.text('#tree .learn'), /^Learn ?Enter/, 'the button says which key does it')
  p.press('Enter')
  assert.ok(did(p).endsWith(`improve ${can.key}`), 'Enter learns it')
  assert.equal(ring(), can.key, 'and the ring stays')
  p.press('Enter')
  assert.ok(did(p).endsWith(`improve ${can.key}`) && p.seen('#tree').length, 'and the next one does nothing')
  p.press('Esc')
  // Space
  p.press('h')
  const box = p.one('dialog .page')!, moved: number[] = []
  box.scrollHeight = 3000; box.clientHeight = 600
  box.scrollBy = ((o: { top: number }) => { moved.push(o.top); box.scrollTop += o.top }) as never
  for (let i = 0; i < 9; i++) p.press('Space')
  assert.equal(page(p), 'help', 'the page is still open')
  assert.ok(moved.length === 5 && moved.every((x) => x > 400), `${moved}`)
  p.close()
})

test('after a landing the key focus stands in the open question, and an Enter that came a moment too late answers nothing', async () => {
  let offers = 0
  for (const [seed, start] of [[9, 'full'], [4, 'first'], [13, 'full'], [2, 'first']] as const) for (const fits of [(v: View) => !!v.stop!.offer, (v: View) => !v.stop!.offer]) {
    const all = landing(seed, start, fits)
    if (!all) continue
    const p = await at(seed, start, all.slice(0, -1))
    p.press('f')
    for (let i = 0; i < 100 && (!viewOf(p).stop || says(p) === 'Flying'); i++) await p.wait(20)
    const was = did(p)
    assert.ok(viewOf(p).stop && p.focus.closest('#console'), `the focus is on ${p.focus.tag} ${p.focus.id}`)
    p.press('Enter')
    assert.equal(did(p), was, 'too late to make the flight faster, and too early for an answer')
    await p.wait(3000)
    if (viewOf(p).stop!.offer) { offers++; assert.equal(p.text('#t-console'), 'The offer'); for (let i = 0; i < 4 && !/^offer/.test(p.focus.getAttribute('data-do') ?? ''); i++) p.press('Right'); p.press('Enter'); assert.match(did(p), /;offer (yes|no)$/) }
    p.close()
  }
  assert.ok(offers > 1, `${offers} offers`)
})

test('with everything hidden any key brings all back at once, but the key for the views only changes the view', async () => {
  const p = await at(1, 'full', play(1, 'full').slice(0, 14)), was = panels(p)
  for (const key of ['g', 'f', 'b', 'Esc', 'Left', 'e']) {
    const commands = did(p)
    p.press('x')
    assert.ok(!panels(p).length)
    p.press('m'); p.press('m'); p.press('m')
    assert.ok(!panels(p).length, 'the view changes, and nothing covers it')
    p.press(key)
    assert.deepEqual(panels(p), was, key)
    assert.equal(did(p), commands, `${key} did nothing else`)
  }
  p.close()
})

// ================================================================================================ saving and coming back
test('whoever closes the page and opens it again goes on exactly where they were, after everything that they did', async () => {
  const store = new Map<string, string>()
  let p = await begin('full', store), n = 0
  for (let i = 0; i < 99 && n < 28; i++) {
    if (viewOf(p).over) { p.close(); p = await begin('full', store) } // a player who picks anything may lose the ship
    const all = p.buttons().filter((b) => b.hasAttribute('data-do') && b.closest('#console'))
    if (all.length && i % 3) { p.click(pick(all)); await p.wait(1000) } else if (/^(Answer|Pick)/.test(says(p))) await answer(p); else { p.click('#fly'); await p.wait(60_000) }
    await p.wait(2000) // the numbers that rise out of a store are gone
    if (!p.saved.commands.length || viewOf(p).over) continue
    const was = [did(p), p.saved.seed, p.saved.start, p.text('#t-console'), p.text('#top'), p.text('#earth'), p.text('#goals'), says(p), p.text('#strip')]
    p.close()
    p = await Page.open(store)
    assert.equal(page(p), 'title', 'the first screen')
    assert.equal(p.focus.getAttribute('data-go'), 'resume', '“Go on” has the focus')
    assert.ok(p.text('#dialog').includes(`turn ${viewOf2(store).turn}`))
    if (i % 2) p.press('Enter'); else p.click('[data-go="resume"]')
    assert.deepEqual([did(p), p.saved.seed, p.saved.start, p.text('#t-console'), p.text('#top'), p.text('#earth'), p.text('#goals'), says(p), p.text('#strip')], was, `after ${p.saved.commands.at(-1)}`)
    n++
  }
  p.close()
  assert.ok(n > 25, `${n} times`)
})
const viewOf2 = (store: Map<string, string>) => later({ saved: JSON.parse(store.get('run')!).run }).view

test('a run that was kept with other rules, or that is broken, is not offered, and a run from the address never takes the place of your own', async () => {
  const store = new Map<string, string>(), own = await begin('first', store)
  way(own)
  own.close()
  const kept = store.get('run')!
  for (const bad of ['nonsense', '7', '[]', '{"run":{"seed":4,"start":"first","commands":["fly to the moon"]},"check":""}', JSON.stringify({ ...JSON.parse(kept), check: '1 24 10 99 99 99 0 0' })]) {
    const p = await Page.open(new Map([['run', bad]]))
    assert.equal(p.all('[data-go="resume"]').length, 0, bad)
    p.click('[data-start="first"]')
    assert.equal(viewOf(p).turn, 1)
    p.close()
  }
  const p = await Page.open(store, '?seed=101&start=full&do=route left;end')
  assert.deepEqual([p.saved.seed, p.saved.start, did(p), page(p)], [101, 'full', 'route left;end', ''])
  p.click('#fly')
  await p.wait(60_000)
  assert.equal(store.get('run'), kept)
  // from the end of that run back to your own: from then on it is kept again
  for (let i = 0; i < 200 && page(p) !== 'end'; i++) { if (/^(Answer|Pick)/.test(says(p))) await answer(p); else { p.click(p.seen('#word').length ? '#on' : '#fly'); await p.wait(60_000) } }
  assert.equal(store.get('run'), kept)
  p.click('dialog [data-go="title"]')
  p.click('[data-go="resume"]')
  assert.equal(p.saved.seed, JSON.parse(kept).run.seed)
  p.click('#fly')
  await p.wait(60_000)
  assert.ok(p.saved.commands.length > JSON.parse(kept).run.commands.length)
  assert.deepEqual(JSON.parse(store.get('run')!).run.commands, p.saved.commands, 'your own run is kept again')
  p.close()
})

test('before a run is given up the page asks, and “No” keeps it', async () => {
  const store = new Map<string, string>(), p = await begin('full', store)
  way(p)
  const was = did(p), seed = p.saved.seed
  p.press('Esc') // the question
  for (const way of [['Esc', '[data-go="ask"]'], ['Esc', '[data-go="title"]', '[data-start="full"]'], ['Esc', '[data-go="title"]', '[data-start="first"]'], ['Esc', '[data-go="title"]', '[data-start="guide"]']]) {
    for (const x of way) if (x === 'Esc') p.press('Esc'); else p.click(x)
    assert.equal(page(p), 'ask', way.join())
    assert.equal(p.focus.getAttribute('data-go'), 'back', 'the safe answer has the focus')
    p.press('Enter')
    for (let i = 0; i < 3 && page(p); i++) p.press('Esc')
    assert.deepEqual([did(p), p.saved.seed, page(p)], [was, seed, ''], way.join())
  }
  p.press('Esc'); p.click('[data-go="ask"]'); p.click('[data-go="yes"]')
  assert.deepEqual([did(p), p.saved.seed, page(p)], ['', seed, ''], 'the same worlds again')
  p.close()
})

test('the first visit offers a guide, a later one a new run, and Enter is enough', async () => {
  const store = new Map<string, string>()
  let p = await Page.open(store)
  assert.deepEqual([page(p), p.focus.getAttribute('data-start')], ['title', 'guide'])
  p.press('Esc')
  assert.equal(page(p), 'title', 'under the first screen lies nothing')
  p.press('Enter')
  assert.deepEqual([page(p), p.saved.start], ['', 'first'])
  assert.ok(p.text('#coach').length > 20, 'the guide speaks')
  p.close()
  store.set('played', 'yes')
  store.delete('run')
  p = await Page.open(store)
  assert.equal(p.focus.getAttribute('data-start'), 'full')
  p.press('Enter')
  assert.deepEqual([page(p), p.saved.start, p.text('#coach')], ['', 'full', ''])
  p.close()
})

// ================================================================================================ the end
test('the end: first the whole way with the last message, then the result, and from there you can look back, but nothing can be done any more', async () => {
  for (const [seed, start] of [[4, 'first'], [9, 'full']] as const) {
    const all = play(seed, start), store = new Map([['last', 'x y']]), p = await Page.open(store, `?seed=${seed}&start=${start}&do=${all.slice(0, all.lastIndexOf('end')).join(';')}`)
    p.click('#end')
    const v = viewOf(p), quiet = () => { for (const b of p.buttons()) assert.ok(!b.hasAttribute('data-do'), `${b.getAttribute('data-do')} can still be pressed`) }
    assert.equal(v.over, 'time')
    assert.equal(page(p), '', 'no page lies over the way')
    assert.ok(p.text('#word').includes(lastWord(v)) && p.seen('#map').length, p.text('#word'))
    assert.equal(p.focus.getAttribute('data-go'), 'result', 'Enter leads on')
    quiet()
    p.press('Enter')
    assert.equal(page(p), 'end')
    assert.ok(p.text('#dialog').includes(lastLetter(v)) && p.text('#dialog').includes(`${v.sides.class.stars + v.sides.worlds.stars + v.sides.ship.stars} of 9 stars`))
    p.press('Esc')
    assert.equal(page(p), 'end', 'the result lies on nothing')
    p.press('m')
    assert.equal(page(p), '', 'the key of the map looks back')
    quiet()
    for (const key of ['t', 'b', 'r', 'g', 'c', 'l', 'u', 'e', '1', '2', '5']) { p.press(key); quiet(); assert.equal(p.saved.commands.length, all.length, key); if (page(p) === 'end') p.press('m') }
    for (let i = 0; i < 4 && page(p) !== 'end'; i++) p.press('Esc')
    assert.equal(page(p), 'end', 'and Esc leads back to the result')
    p.click('[data-go="copy"]')
    const { packs, ...copied } = JSON.parse(p.copied)
    assert.deepEqual(copied, { seed, start, commands: all })
    assert.ok(Array.isArray(packs))
    p.click('[data-go="same"]')
    assert.deepEqual([p.saved.seed, p.saved.start, did(p), page(p)], [seed, start, '', ''], 'the same worlds again')
    p.close()
  }
})

test('in the next run nobody says the same again, also on the same worlds', async () => {
  /** What the ship sees on its first two worlds, always the left ones. */
  const land = async (p: Page) => {
    const seen: string[] = []
    for (let i = 0, world = 0; i < 60 && world < 2; i++) {
      const pick = p.buttons().filter((b) => b.closest('#console') && /^(offer|route left)/.test(b.getAttribute('data-do') ?? '')).at(-1)
      if (/^(Answer|Pick)/.test(says(p)) && pick) { p.click(pick); await p.wait(1000) } else { p.click('#fly'); await p.wait(60_000) }
      const at = viewOf(p).stop?.number ?? 0
      if (at > world) { world = at; p.press('2'); seen.push(p.text('#strip').replace(/ On Earth .* missing\./, '')) }
    }
    return [...new Set(seen.filter((x) => /^You land on \S+\. ./.test(x)))]
  }
  let heard = 0
  for (const seed of [3, 9, 11]) {
    const p = await at(seed, 'first'), was = await land(p)
    heard += was.length
    while (page(p) !== 'menu') p.press('Esc')
    p.click('[data-go="ask"]'); p.click('[data-go="yes"]')
    assert.deepEqual([did(p), p.saved.seed], ['', seed])
    for (const x of await land(p)) assert.ok(!was.includes(x), `world ${seed}: ${x}`)
    p.close()
  }
  assert.ok(heard > 1, `${heard} sentences about worlds`)
})

test('a new run after the end has another need and another ship, and N starts it', async () => {
  for (const seed of range(1, 6)) {
    const all = play(seed, 'full'), p = await Page.open(new Map(), `?seed=${seed}&start=full&do=${all.join(';')}`), was = viewOf(p)
    assert.equal(page(p), 'end', 'a run that is over opens with its result')
    p.press('n')
    const is = viewOf(p)
    assert.deepEqual([page(p), is.turn, is.start], ['', 1, 'full'])
    assert.ok(is.home.need !== was.home.need && is.ship !== was.ship && p.saved.seed !== seed, `${was.home.need} ${was.ship}, and then ${is.home.need} ${is.ship}`)
    p.close()
  }
})

test('“New run” on the first screen never brings the usual ship together with hunger, and it knows the last run also after the page was closed', async () => {
  const usual = (p: Page) => viewOf(p).need === 'food' && viewOf(p).ship === 'known', full = async (store: Map<string, string>) => { const p = await Page.open(store); p.click('[data-start="full"]'); return p }
  for (const last of [null, 'food known', 'nonsense', '7', '{}', '[{"need":"food"}]']) for (let i = 0; i < 3; i++) { // nothing, what an older version has kept, or something broken
    const p = await full(new Map([['played', 'yes'], ...(last === null ? [] : [['last', last] as const])]))
    assert.ok(!usual(p) && viewOf(p).start === 'full', `${last}: ${viewOf(p).need} ${viewOf(p).ship}`)
    p.close()
  }
  const store = new Map([['played', 'yes']])
  /** Go on with a run whose last turn is still open, end it, and read the last message and the last letter. said: what the run before has said. */
  const end = async (seed: number) => {
    const all = play(seed, 'full'), commands = all.slice(0, all.lastIndexOf('end')), saved = { seed, start: 'full' as const, commands }
    store.set('run', JSON.stringify({ run: saved, check: checkOf(later({ saved }).view), step: null, since: 0, looked: [], said: JSON.parse(store.get('said') ?? '[]'), guide: null }))
    const p = await Page.open(store)
    p.click('[data-go="resume"]')
    p.click('#end')
    const v = viewOf(p), word = p.text('#word p')
    assert.equal(v.over, 'time', `world ${seed}`)
    p.click('#on')
    const letter = p.text('.last p')
    p.close() // and only later the player comes back
    return { v, told: [word, letter] }
  }
  for (const [i, seed] of [3, 9, 11, 14].entries()) {
    let p = await full(store)
    const was = viewOf(p)
    if (i % 2) { p.close(); p = await full(store) } else { while (page(p) !== 'menu') p.press('Esc'); p.click('[data-go="title"]'); p.click('[data-start="full"]') }
    assert.ok(viewOf(p).need !== was.need && viewOf(p).ship !== was.ship && !usual(p), `${was.need} ${was.ship}, and then ${viewOf(p).need} ${viewOf(p).ship}`)
    p.close()
    const { v, told } = await end(seed)
    p = await full(store)
    assert.ok(viewOf(p).need !== v.need && viewOf(p).ship !== v.ship, `after world ${seed}`)
    p.close()
    const again = (await end(seed)).told
    for (const [k, x] of told.entries()) assert.ok(x.length > 20 && x !== again[k], `after world ${seed} the same end is told in other words: ${x}`)
  }
})
/** What the page writes down of a run, so that it can see later if the rules are still the same. */
const checkOf = (v: ReturnType<typeof viewOf>) => [v.turn, v.home.children, v.crews, v.stores.food, v.stores.energy, v.stores.materials, v.knowledge.have, v.colonies.length].join(' ')

// ================================================================================================ pages and settings
test('there are never more pages on top of each other than the limit, something can always be pressed, and Esc always leads back to the game', async () => {
  const p = await at(9, 'full', play(9, 'full').slice(0, 30)), seen = new Set<string>()
  for (let i = 0; i < 250; i++) {
    while (!page(p)) if (i % 5) p.press(pick(['Esc', 'h'])); else p.click('.see')
    seen.add(page(p))
    const all = p.buttons().filter((b) => !/^(yes|title|copy|resume)$/.test(b.getAttribute('data-go') ?? '') && !b.hasAttribute('data-start') && !/^full/.test(b.getAttribute('data-set') ?? ''))
    assert.ok(all.length > 0 && p.one('dialog')!.contains(p.focus), page(p))
    if (i % 9) { p.click(pick(all)); continue }
    for (let n = 0; page(p); n++) { assert.ok(n < limit('Pages on top of each other') + 1, `${page(p)} is still there after ${n} times Esc`); p.press('Esc') } // one more, because Esc first ends the wait for a new key
  }
  while (page(p) !== 'menu') p.press('Esc')
  p.click('[data-go="settings"]'); p.click('[data-go="keys"]')
  for (const x of ['settings', 'menu', '']) { p.press('Esc'); assert.equal(page(p), x, 'Esc goes one page back') }
  p.close()
  for (const x of ['menu', 'help', 'rules', 'settings', 'keys', 'class', 'ask']) assert.ok(seen.has(x), `${x}: ${[...seen]}`)
})

test('settings work at once, and are there the next time', async () => {
  const store = new Map<string, string>()
  let p = await begin('first', store)
  p.press('Esc'); p.press('Esc'); p.click('[data-go="settings"]')
  p.click('[data-set="text 1.3"]'); p.click('[data-set="calm true"]'); p.click('[data-set="pace 0"]')
  const is = () => [String(p.one('body')!.parentElement!.style['--text-size']), p.one('body')!.parentElement!.classes.includes('calm')]
  assert.deepEqual(is(), ['1.3', true])
  assert.equal(p.one('[data-set="text 1.3"]')!.getAttribute('aria-checked'), 'true')
  p.click('[data-go="keys"]'); p.click('[data-key="next"]'); p.press('j')
  assert.ok(/The next step.*J/i.test(p.text('#dialog')) || p.one('[data-key="next"]')!.textContent.includes('J'))
  p.close()
  p = await Page.open(store)
  assert.deepEqual(is(), ['1.3', true])
  p.click('[data-start="first"]')
  way(p)
  assert.ok(p.one('#fly')!.textContent.includes('J'), 'the new letter is printed on the button')
  for (let i = 0; i < 6 && !p.saved.commands.includes('end'); i++) p.press('j')
  assert.ok(p.saved.commands.includes('end'), 'the new key works, and without a pause the flight is over at once')
  p.close()
  store.set('settings', '{"text":77,')
  p = await Page.open(store)
  assert.equal(is()[0], '1', 'and if what was kept is broken, it begins with the first ones')
  p.close()
})

test('a hint comes when the mouse rests on something or the keys reach it, says what it is, and goes away with the next press', async () => {
  const p = await at(1, 'full', play(1, 'full').slice(0, 14)), tip = () => p.text('#tip')
  for (const q of ['#store-food', '#store-crews', '#side-class', '#tools [data-go="tree"]', '#fly', '#hexes [data-hex="2,0"]']) {
    const e = p.one(q)!
    if (!e.closest('[data-tip]')) continue
    p.point(e)
    assert.equal(tip(), '', `${q}: not at once`)
    await p.wait(500)
    assert.ok(tip().length > 8, `${q}: ${tip()}`)
    p.press('Esc'); if (page(p)) p.press('Esc')
    assert.equal(tip(), '', `${q}: it is gone`)
  }
  p.press('b') // the ship: now the arrow keys go from room to room
  if (p.text('#t-console')) p.press('Esc')
  let seen = 0
  for (const key of ['Right', 'Down', 'Left', 'Left', 'Up', 'Right']) { p.press(key); await p.wait(500); if (tip().length > 8) seen++ }
  assert.ok(seen > 2, `the keys bring hints too: ${seen}`)
  p.close()
})

test('with the keys a hint stands in one quiet place: over no panel, no price and no store, and it never says what the page says already', async () => {
  const p = await at(5, 'full', ['route left', 'load food', 'end', 'end']), own = El.prototype.getBoundingClientRect, tip = p.one('#tip')!
  El.prototype.getBoundingClientRect = function () { return this === tip ? { x: 0, y: 0, width: 300, height: 130, left: 0, top: 0, right: 300, bottom: 130 } as DOMRect : own.call(this) }
  const where = new Set<string>(), over = () => { const [x, y] = [tip.style.left, tip.style.top].map((z) => parseFloat(String(z))); return ['#top', '#console', '#earth', '#goals', '#chart', '#letters', '#dial', '#tools', '#views'].filter((q) => p.seen(q).some((e) => { const b = own.call(e); return b.left < x + 300 && b.right > x && b.top < y + 130 && b.bottom > y })) }
  const reach = async (e: El) => { p.press('Tab'); e.focus(); await p.wait(500) }
  p.press('b')
  for (const q of ['#store-food', '#store-energy', '#store-materials', '#store-crews', '#store-hold']) { await reach(p.one(q)!); assert.ok(p.text('#tip').length > 20, q); assert.deepEqual(over(), [], q); where.add(`${tip.style.left} ${tip.style.top}`) }
  assert.equal(where.size, 1, `one place for all: ${[...where]}`)
  p.click(p.seen('#hexes .rim')[0])
  for (const e of p.seen('#console [data-do^="build"]').filter((b) => !b.disabled)) { await reach(e); assert.match(p.text('#tip'), /The price/); assert.deepEqual(over(), []) }
  assert.match(p.text('#t-console'), /ship bigger/)
  await reach(p.one('#store-food')!)
  assert.match(p.text('#tip'), /Choose it for more\.$/, 'and it tells nobody with keys to click')
  p.press('t')
  await reach(p.seen('#tree [data-node]')[3])
  assert.equal(p.text('#tip'), '', 'the words below the improvements say it')
  p.press('Esc')
  p.point(p.one('#store-food')!)
  await p.wait(500)
  assert.match(p.text('#tip'), /Choose it for more\.$/, 'with the mouse it is the same')
  El.prototype.getBoundingClientRect = own
  p.close()
  const q = await at(5, 'full', LANDED)
  if (!q.seen('#letters [data-letter]').length) q.click('#letters [data-mail="ship"]')
  q.press('Tab'); q.seen('#letters [data-letter]')[0].focus(); await q.wait(500)
  assert.equal(q.text('#tip'), '', 'the whole letter comes with Enter')
  q.point(q.seen('#letters [data-letter]')[0]); await q.wait(500)
  assert.match(q.text('#tip'), /read it large/, 'with the mouse the hint says how')
  q.close()
})

test('up and down go to the next line of a page, whatever stands nearer to the left or right', async () => {
  const p = await Page.open(), own = El.prototype.getBoundingClientRect
  p.click('[data-go="settings"]')
  // every line is 60 high, and its buttons stand at the right. The buttons at the foot stand at the left
  El.prototype.getBoundingClientRect = function () {
    const set = this.closest('.set'), foot = this.closest('.buttons'), row = set ? set.parentElement!.querySelectorAll('.set').indexOf(set) : 6, i = this.parentElement?.children.indexOf(this) ?? 0
    if (this.tag !== 'button' || !(set || foot)) return own.call(this)
    const x = set ? 1000 - 90 * (this.parentElement!.children.length - i) : 300 + 150 * i, y = 100 + 60 * row
    return { x, y, width: 80, height: 40, left: x, top: y, right: x + 80, bottom: y + 40 } as DOMRect
  }
  const line = () => p.focus.getAttribute('data-set')?.split(' ')[0] ?? p.focus.getAttribute('data-go'), way: (string | null)[] = []
  p.one('.settings [data-go="back"]')!.focus()
  for (let i = 0; i < 5; i++) { p.press('Up'); way.push(line()) }
  assert.deepEqual(way, ['full', 'names', 'calm', 'pace', 'text'])
  for (let i = 0; i < 5; i++) p.press('Down')
  assert.ok(['back', 'keys'].includes(line()!), 'and back again')
  El.prototype.getBoundingClientRect = own
  p.close()
})

test('names on the rooms can be switched on with a key or in the settings, and stay on', async () => {
  const store = new Map<string, string>(), on = (p: Page) => p.one('#game')!.classes.includes('names')
  let p = await begin('first', store)
  assert.ok(!on(p))
  p.press(ACTIONS.names.key)
  assert.ok(on(p))
  p.close()
  p = await Page.open(store)
  assert.ok(on(p), 'also the next time')
  p.click('[data-go="settings"]'); p.click('[data-set="names false"]')
  assert.ok(!on(p))
  p.close()
})

test('the views: M goes from the ship to this sun and to all suns, a click on the small map too, and a new question chooses its own', async () => {
  const p = await at(9, 'full', play(9, 'full').slice(0, 30)), view = () => p.all('[data-view][aria-pressed="true"]').map((b) => b.getAttribute('data-view')).join()
  while (viewOf(p).stop) { if (/^(Answer|Pick)/.test(says(p))) await answer(p); else { p.click('#fly'); await p.wait(400); p.press('Esc'); await p.wait(400); if (page(p)) p.press('Esc') } }
  p.press('b')
  if (p.text('#t-console')) p.press('Esc')
  for (const [i, x] of [...SHOTS, SHOTS[0]].entries()) { assert.equal(view(), x); if (i % 2) p.press('m'); else p.click('#chart .mini') }
  for (const x of SHOTS) { p.click(`#views [data-view="${x}"]`); assert.equal(view(), x) }
  p.click('#views [data-view="ship"]')
  for (const [by, x] of [[-120, 'ship'], [120, 'sun'], [120, 'suns'], [120, 'suns'], [-120, 'sun'], [-120, 'ship']] as const) { await p.wait(600); p.wheel(by); assert.equal(view(), x, `the wheel goes ${by > 0 ? 'away' : 'nearer'}`) }
  p.close()
  // three turns or more without a stop are shown on the map: of all suns if the way leads to another one. One or two are seen from the ship
  const seen: Record<string, number> = {}
  for (const [to, seed, start, k] of [...flights('suns', 2), ...flights('sun', 2), ...flights('ship', 2)]) {
    const f = await at(seed, start, play(seed, start).slice(0, k))
    while (!/^Fly/.test(says(f))) if (/^(Answer|Pick)/.test(says(f))) await answer(f); else f.click('#fly')
    f.press('b')
    const was = viewOf(f)
    f.click('#fly')
    const is = view2(f), way = was.stop ? was.stop.next?.[was.stop.route!] : was.flight?.world, where = `world ${seed} ${start}, from turn ${was.turn}`
    await f.wait(60_000)
    const turns = viewOf(f).turn - was.turn
    assert.equal(is, turns > 2 ? (way?.newSun ? 'suns' : 'sun') : 'ship', `${where}: ${turns} turns`)
    assert.equal(is, to, where)
    seen[is] = (seen[is] ?? 0) + 1
    f.close()
  }
  assert.ok(['ship', 'sun', 'suns'].every((x) => seen[x]), JSON.stringify(seen))
  const q = await at(9, 'full')
  if (!/^Which/.test(q.text('#t-console'))) q.press('5')
  assert.equal(view2(q), 'suns', 'where next? From Earth two suns lie ahead')
  q.press('2')
  assert.equal(view2(q), 'ship')
  q.close()
})
/** Flights of the simulated player that are shown so: each one from another run, and k is its first `end`. A change of the numbers moves them, so nobody writes them down. */
function flights(to: 'ship' | 'sun' | 'suns', many: number): [typeof to, number, Start, number][] {
  const out: [typeof to, number, Start, number][] = []
  for (const seed of range(1, 40)) for (const start of STARTS) {
    if (out.length === many) return out
    const all = play(seed, start), s = new Session({ seed, start, commands: [] })
    for (const [k, c] of all.entries()) {
      const { stop } = s.view, next = c === 'end' && stop?.next && stop.route !== null ? stop.next[stop.route] : null
      if (next && (s.leg() < 3 ? 'ship' : next.newSun ? 'suns' : 'sun') === to) { out.push([to, seed, start, k]); break }
      s.do(c)
    }
  }
  assert.fail(`no flight is shown like this: ${to}`)
}
const view2 = (p: Page) => p.all('[data-view][aria-pressed="true"]').map((b: El) => b.getAttribute('data-view')).join()
