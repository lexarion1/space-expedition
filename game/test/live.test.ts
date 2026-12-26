/** Somebody plays: the whole page with its clicks and keys, in the small browser of test/dom.ts. What stands on the page is tested in screen.test.ts, and here what happens when it is pressed. */
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { N } from '../src/rules/numbers.ts'
import type { Start } from '../src/rules/run.ts'
import { OPEN, SHOTS } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { ACTIONS } from '../src/screen/settings.ts'
import { lastLetter, lastWord, SUN } from '../src/text/words.ts'
import { Page, type El } from './dom.ts'
import { later, limit, play, range, STARTS } from './page.ts'

// every test rolls the same dice, so a fault comes again
let roll = 7
beforeEach(() => { roll = 7 })
afterEach(Page.shut)
Math.random = () => (roll = (roll * 48271) % 2147483647) / 2147483647
const pick = <T>(all: T[]): T => all[Math.floor(Math.random() * all.length)]

/** This run, opened from the address: it is not kept. */
const at = (seed: number, start: Start = 'full', commands: string[] = []) => Page.open(new Map(), `?seed=${seed}&start=${start}&do=${commands.join(';')}`)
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
    if (how === 'wait') { await p.wait(340); assert.equal(turn(), 2, 'turn after turn') }
    if (how === 'faster') { p.press('g'); await p.wait(20); assert.ok(turn() === land || !/Flying/.test(says(p)), 'it goes on without a pause'); assert.ok(panels(p).includes('goals'), 'and the key did nothing else') }
    if (how === 'stop') { p.press('Esc'); await p.wait(20); assert.deepEqual([page(p), turn()], ['menu', first]); p.press('Esc'); assert.match(says(p), /^Fly on to/) }
    p.close()
  }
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

test('who learns an improvement sees the ship: the tree closes, and the rooms of that kind are shown', async () => {
  let n = 0
  for (const seed of [3, 9, 11]) {
    const p = await at(seed, 'full', play(seed, 'full').slice(0, 40))
    for (let i = 0; i < 40 && !viewOf(p).over && n < 6; i++) {
      p.press('t')
      const b = p.buttons().find((x) => x.getAttribute('data-do')?.startsWith('improve'))
      if (b) {
        const key = b.getAttribute('data-do')!.split(' ')[1], room = N.tree.find((x) => x.key === key)!.room
        p.click(b)
        assert.ok(p.saved.commands.at(-1) === `improve ${key}` && p.text('#tree').includes('You have learned it'), key)
        await p.wait(1000)
        if (room !== 'engines' && !viewOf(p).hexes.some((h) => h.module === room)) { p.press('Esc'); continue }
        assert.equal(p.seen('#tree').length, 0, `${key}: the tree has closed`)
        assert.deepEqual(p.asked.filter(([x]) => x === 'better').at(-1), ['better', room])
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
        ends.push(`${page(p)} ${panels(p)} ${did(p)} ${sees(p)}`)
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
    return [...new Set(seen.filter((x) => /^You land on \S+\. ./.test(x) && !Object.values(SUN).some((y) => x.includes(y.sight))))] // the words about a new sun are always the same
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
