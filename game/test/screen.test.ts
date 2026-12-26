import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PLAN, playRun, type Plan } from '../play/player.ts'
import { act, newRun, Refusal, replay, type Start } from '../src/rules/run.ts'
import { nothingLeft } from '../src/rules/view.ts'
import { COLOR, FILL, INK } from '../src/screen/colors.ts'
import { Guide, tipsForTest } from '../src/screen/guide.ts'
import { howToPlay } from '../src/screen/howto.ts'
import { ask, endOfRun, keysPage, menu, rules, settingsPage, title } from '../src/screen/pages.ts'
import { bottom, hexes, hexMenu, holdMenu, missing, news, now, orders, stepsOf, strip, sumMenu, tipOf, top } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { actionOf, ACTIONS, firstKeys, letterOf, load, rebind, settings, TEXT, type Action } from '../src/screen/settings.ts'
import { MODULE, nextTime, sight } from '../src/text/words.ts'

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
/** A limit has one home, the table in the design. */
function limit(row: string, nth = 0): number {
  const line = file('../design/interface-rules.md').split('\n').find((l) => l.startsWith(`| ${row} |`)), found = line?.split('|')[2].match(/\d[\d.]*/g)?.[nth]
  assert.ok(found, `no limit "${row}" in design/interface-rules.md`)
  return Number(found)
}
const place = (q: number, r: number) => ({ x: q * 10, y: r * 10, size: 10 })

/** Everything the page can show at this moment, part by part. */
function draw(s: Session): Record<string, string> {
  const v = s.view, keys = [...v.hexes, ...s.rim()].map((h) => `${h.q},${h.r}`), steps = stepsOf(s).filter((x) => !x.no).map((x) => x.id), out: Record<string, string> = {
    top: top(v), orders: orders(s), news: news(s), strip: strip(v, 'news came', false), hexes: hexes(s, place, () => place(1, 1), null, null), bottom: [null, ...steps].map((x) => bottom(s, false, x)).join(''), flying: bottom(s, true), under: now(s, null, true),
    food: sumMenu(v, 'food'), energy: sumMenu(v, 'energy'), crews: sumMenu(v, 'crews'), hold: holdMenu(s), menu: menu(v), ask: ask(v, false) + ask(v, true), title: title(true, v),
  }
  for (const o of v.orders) out[`more ${o.kind}`] = orders(s, o.kind)
  for (const x of steps) out[`step ${x}`] = now(s, x)
  if (!v.stop) out.flight = now(s, null)
  for (const k of keys) out[`hex ${k}`] = hexMenu(s, k)
  out.tips = ['food', 'energy', 'crews', 'materials', 'hold', 'score', ...keys, ...v.orders.map((o) => `why ${o.kind}`), ...Object.keys(MODULE).map((m) => `note ${m}`)].map((k) => tipOf(s, k)).join('')
  if (v.over) out.end = endOfRun(v)
  return out
}
/** Somebody who never sends a claim: then orders pass by, and most are lost. */
const SILENT: Partial<Plan> = { want: { colony: 4, build: 4, grow: 4, heavy: 4 }, offers: 'wise' }
/** Worlds with every ship and every order: 1 has the known ship and a heavy world, 9 the long one, 11 the full one, 12 a heavy world that comes later. */
const MIXED = { first: [4, 5, 6], full: [1, 9, 11, 12] }
/** Every state of some whole runs. */
function* states(seeds: number[], start: Start, every = 1, plan: Partial<Plan> = {}) {
  for (const seed of seeds) {
    const { commands } = playRun(newRun(seed, start), { ...PLAN, offers: seed % 2 ? 'always' : 'wise', ...plan }), s = new Session({ seed, start })
    yield s
    for (const [i, c] of commands.entries()) {
      assert.ok(s.do(c), `${seed}: ${c}`)
      if (i % every === 0 || s.view.over) yield s
    }
  }
}

const BLOCK = /^(p|div|ul|ol|li|table|h1|h2|h3|section|article|details|nav|header|dl)$/, ALONE = /^(path|circle|polygon|input|br|img|meter)$/
/** Tags that close in the wrong order, or a block inside a paragraph: a browser repairs both in its own way, and the page looks wrong. */
function broken(html: string): string | null {
  const open: string[] = []
  for (const [all, end, tag] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/g)) {
    if (end) { const was = open.pop(); if (was !== tag && !(ALONE.test(tag))) return `</${tag}> closes <${was}> in …${html.slice(0, 80)}` }
    else if (!ALONE.test(tag) && !all.endsWith('/>')) { if (open.includes('p') && BLOCK.test(tag)) return `<${tag}> in a <p>: ${all}`; open.push(tag) }
    else if (tag === 'meter') open.push(tag)
  }
  return open.length ? `<${open.join('> <')}> stays open` : null
}

test('every part of the page can be drawn in every state of a run, and is whole', () => {
  let n = 0
  for (const start of ['first', 'full'] as const) for (const plan of [{}, SILENT]) for (const s of states(MIXED[start], start, 1, plan)) for (const [name, html] of Object.entries(draw(s))) {
    const at = `${name} on turn ${s.view.turn} of world ${s.view.seed}`
    assert.doesNotMatch(html, /undefined|NaN|\[object|>null</, at)
    assert.equal(broken(html), null, at)
    n++
  }
  for (const html of [howToPlay(), rules('first'), rules('full'), settingsPage(false, false), keysPage(null), keysPage('next'), title(false, null)]) { assert.equal(broken(html), null); assert.doesNotMatch(html, /undefined|NaN/) }
  assert.ok(n > 4000, `${n} parts`)
})

test('always the same six steps with the same numbers. Every one that exists here can be opened, on kind worlds and on deadly ones', () => {
  const flaws = new Set<number>(), gone = new Set<string>()
  for (const s of states(Array.from({ length: 40 }, (_, i) => 100 + i), 'first')) if (s.view.stop) {
    flaws.add(s.view.stop.flaws)
    assert.deepEqual(stepsOf(s).map((x) => x.id), ['offer', 'load', 'bonus', 'build', 'settle', 'world'])
    for (const [i, x] of stepsOf(s).entries()) {
      const html = now(s, x.id), [line, number] = html.match(new RegExp(`<button[^>]*id="step-${x.id}"[^>]*><kbd>(\\d)</kbd>`))!
      assert.equal(Number(number), i + 1)
      assert.equal(/ disabled/.test(line), !!x.no, x.id)
      assert.equal(html.includes(`data-for="${x.id}"`), !x.no, x.id)
      if (x.no) gone.add(x.id)
    }
  }
  assert.ok([0, 1, 2, 3, 4].every((n) => flaws.has(n)), `worlds with ${[...flaws].sort()} flaws`)
  assert.deepEqual([...gone].sort(), ['offer', 'settle', 'world'])
})

test('a number in the top line never moves its neighbours, and an open menu never covers the steps', () => {
  for (const s of states([1, 2], 'first')) {
    assert.match(top(s.view), /<i class="you">[^<]*<\/i><i>:<\/i><i class="ostara">/, 'three parts, and each has its own width')
    if (s.view.stop) for (const x of stepsOf(s)) assert.ok(now(s, null, true).includes(`id="step-${x.id}"`))
  }
})

test('a line of a flight that is done stays where it was', () => {
  let n = 0, turn = 0, before: string[] = []
  const names = (html: string) => [...(html.match(/<ul class="can">[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/“([^”]+)” ★|(can build again|: ready on turn)|(container)|(crew)/g)].map((m) => m[1] ?? (m[2] ? 'build' : m[3] ?? m[4]))
  for (const s of states([1, 2, 3, 4, 5, 6], 'first')) {
    const list = s.view.stop || s.view.over ? [] : names(now(s, null))
    if (s.view.turn === turn && before.length) { n++; for (const [i, x] of before.entries()) assert.equal(list[i], x, `${s.saved.commands.at(-1)} on turn ${turn} of world ${s.view.seed}: ${before} became ${list}`) }
    turn = s.view.turn
    before = list
  }
  assert.ok(n > 20, `${n} actions in a flight`)
})

test('every button that can be pressed is a command that the rules accept', () => {
  let n = 0
  for (const start of ['first', 'full'] as const) for (const s of states(MIXED[start], start, 6)) {
    if (s.view.over) continue
    const { seed, start, commands } = s.saved, tried = new Set<string>()
    for (const html of Object.values(draw(s))) for (const [tag, command] of html.matchAll(/<button[^>]*data-do="([^"]+)"[^>]*>/g)) {
      if (/ disabled/.test(tag) || tried.has(command)) continue
      tried.add(command)
      const run = replay(seed, start, commands)
      try { act(run, command) } catch (e) { assert.ok(e instanceof Refusal); assert.fail(`${command} on turn ${s.view.turn} of world ${seed}: ${e.message}`) }
      n++
    }
  }
  assert.ok(n > 500, `${n} buttons`)
})

interface Promised { command: string; kind: 'colony' | 'heavy'; stars: number }
/** The commands of step 5 that can be pressed and show stars, with these stars. */
function promises(s: Session): Promised[] {
  const html = now(s, 'settle'), step = html.slice(html.indexOf('id="step-settle"')), count = (x: string) => (x.match(/★/g) ?? []).length
  const says = step.match(/3 crews (?:here|would also) count for “Found a colony” as (<span class="stars".*?<\/span>)/)
  return [...step.matchAll(/<button[^>]*data-do="(leave \d+)"[^>]*>(.*?)<\/button>/gs)].flatMap(([tag, command, words]): Promised[] => / disabled/.test(tag.slice(0, tag.indexOf('>'))) ? []
    : count(words) ? [{ command, kind: 'heavy', stars: count(words) }] : says && command === 'leave 3' ? [{ command, kind: 'colony', stars: count(says[1]) }] : [])
}
test('step 5 never shows stars that people left here would not bring, and a claim that cannot be sent or cannot win is said before', () => {
  const seen = { colony: 0, heavy: 0, claimed: 0 }
  for (const plan of [{}, SILENT]) for (const s of states([1, 7, 12, 18, 31, 100, 111, 151], 'full', 1, plan)) {
    const v = s.view
    if (!v.stop || v.stop.number < 2) continue
    const press = (...commands: string[]) => { const t = new Session({ ...s.saved, commands: [...s.saved.commands] }); for (const c of commands) assert.ok(t.do(c), `${s.saved.seed} turn ${v.turn}: ${c}`); return t }
    for (const { command, kind, stars } of promises(s)) {
      const t = press(command), o = t.view.orders.find((x) => x.kind === kind)!, at = `${s.saved.seed} turn ${v.turn} ${command} for ${kind}`
      assert.ok(o.now >= stars, `${at}: ${stars} stars were shown, ${o.now} came`)
      assert.equal(o.problem, null, at)
      if (o.hopeless) assert.match(now(s, 'settle'), /cannot win/, at)
      seen[kind] += 1
      // the claim takes the colony: from then on nothing here may be offered for the other order
      assert.ok(t.do(`claim ${kind}`), at)
      for (const more of promises(t)) {
        const twice = new Session({ ...t.saved, commands: [...t.saved.commands] }); assert.ok(twice.do(more.command), at)
        assert.ok(twice.view.orders.find((x) => x.kind === more.kind)!.now >= more.stars, `${at}, then ${more.command} for ${more.kind}: stars were shown that did not come`)
      }
      if (t.view.stop!.used) { seen.claimed += 1; assert.doesNotMatch(now(t, 'settle').split('id="step-settle"')[1], /<button[^>]*data-do="leave \d+"(?![^>]* disabled)/, `${at}: more people here would bring nothing`) }
    }
  }
  assert.ok(seen.colony > 40 && seen.heavy > 40 && seen.claimed > 80, JSON.stringify(seen))
})

test('an order asks "Claim now or wait?" as long as you can still send, and says "too late" after that', () => {
  const seen = { asks: 0, late: 0, alone: 0 }
  for (const plan of [{}, SILENT]) for (const s of states([1, 2, 3, 145], 'first', 1, plan)) { // on world 145 nobody claims "Grow"
    const cards = orders(s).split('<article').slice(1)
    for (const [i, o] of s.view.orders.entries()) {
      if (o.mine || o.result) { assert.doesNotMatch(cards[i], /data-more/, `${s.saved.seed} ${o.kind}: nothing to ask any more`); continue }
      const gone = s.view.turn > o.lastToSend
      assert.equal(/would come too late/.test(cards[i]), gone, `${s.saved.seed} turn ${s.view.turn} ${o.kind}`)
      assert.equal(/data-more/.test(cards[i]), !gone, `${s.saved.seed} turn ${s.view.turn} ${o.kind}`)
      seen[!gone ? 'asks' : o.first ? 'late' : 'alone'] += 1
    }
  }
  assert.ok(seen.asks > 100 && seen.late > 5 && seen.alone, JSON.stringify(seen))
})

test('the button in the corner is always the next thing to do: the offer, then the bonus, then the world, then the flight', () => {
  const names = { offer: 'answer the offer', bonus: 'pick a bonus', world: 'pick the next world' } as Record<string, string>, above = { offer: 'Answer the offer above', bonus: 'Pick a bonus above', world: 'Pick a world above' } as Record<string, string>
  let jumps = 0
  for (const s of states([7, 8, 9], 'first')) {
    const v = s.view, todo = missing(v), html = bottom(s, false), [fly, ...more] = html.match(/<button[^>]*id="fly"[^>]*>/g)!, jump = html.match(/<button[^>]*data-go="finish"[^>]*>/)?.[0]
    assert.equal(more.length, 0)
    assert.match(fly, /class="main[^>]*data-go="next"/, 'it is bright, and nothing takes its place')
    assert.deepEqual(todo, ['offer', 'bonus', 'world'].filter((x) => todo.includes(x as never)))
    if (todo.length) {
      const open = bottom(s, false, todo[0])
      assert.ok(html.includes(`Next: ${names[todo[0]]}`), html)
      assert.ok(open.includes(above[todo[0]]), open)
      assert.doesNotMatch(open, /class="main/, 'the choice is open already, so nothing is brighter')
    }
    assert.equal(!!jump, nothingLeft(v))
    if (jump) { jumps++; assert.doesNotMatch(jump, /main|id=/, 'the jump is never bright') }
  }
  assert.ok(jumps > 5, `${jumps} times`)
})

test('an order that Ostara was first for is said above that button too, with what is missing and until when', () => {
  let said = 0
  for (const s of states([1, 2, 3, 4], 'first', 1, SILENT)) {
    const list = s.view.orders.filter((o) => o.first?.who === 'ostara' && !o.mine && !o.result && o.now < 2 && o.lastToSend >= s.view.turn), note = bottom(s, false).match(/<p class="note[^>]*>([^<]*)/)![1]
    if (s.view.over || nothingLeft(s.view)) continue
    assert.equal(/Ostara was first/.test(note), list.length > 0, note)
    if (list.length) { said++; assert.match(note, /To win it you need ★★☆: .+, by turn \d+\./) }
  }
  assert.ok(said > 20, `${said} times`)
})

test('a world that is picked twice is one step back, and the other world is a new one', () => {
  const s = new Session({ seed: 7, start: 'first' }), moves = () => s.saved.commands.join()
  for (const c of ['focus grow', 'route left', 'route left']) assert.ok(s.do(c))
  assert.equal(moves(), 'focus grow,route left')
  assert.ok(s.do('route right') && s.undo())
  assert.equal(moves(), 'focus grow,route left')
  assert.ok(s.undo())
  assert.equal(s.view.stop?.route, null)
})

test('the last weighty action can be taken back right where it was done, and only as long as it is the last', () => {
  for (const s of states([9, 10, 11, 12], 'first')) {
    const last = s.saved.commands.at(-1) ?? '', back = (html: string) => html.includes('Take it back')
    if (s.view.over) continue
    assert.equal(back(orders(s)), /^claim /.test(last), last)
    if (s.view.stop) assert.equal(back(now(s, 'build')), /^build /.test(last), last)
    if (s.view.stop?.offer) assert.equal(back(now(s, 'offer')), /^offer /.test(last), last)
    if (s.view.stop && s.view.stop.number > 1) assert.equal(back(now(s, 'settle')), /^leave /.test(last), last)
    if (!s.view.stop && /^(build|open|end)/.test(last)) assert.equal(back(now(s, null)), last !== 'end', last)
  }
})

test('the end of a run: the parts of both scores make the scores, and the advice names only what happened', () => {
  let advice = 0
  for (let seed = 20; seed < 80; seed++) {
    const run = playRun(newRun(seed, seed % 2 ? 'first' : 'full'), { ...PLAN, offers: (['always', 'never', 'wise'] as const)[seed % 3] }), s = new Session({ seed, start: run.start, commands: run.commands }), v = s.view
    for (const [who, name] of [['you', 'Your'], ['ostara', 'Ostara’s']] as const) {
      const line = endOfRun(v).match(new RegExp(`${name} containers: ([^<]*)\\.`))?.[1] ?? '', sum = [...line.matchAll(/([+−])(\d+)/g)].reduce((n, [, sign, x]) => n + (sign === '+' ? 1 : -1) * Number(x), 0)
      assert.equal(sum, v.score[who], `world ${seed}, ${name}: ${line}`)
    }
    const said = nextTime(v)
    if (said) advice++
    const had = said?.match(/(?:You had|you had) (\d+) (crews|rooms)/), on = said?.match(/(?:on|On) turn (\d+)/)
    if (had && on) {
      const what = had[2] === 'rooms' ? 'hull' : 'crews', turn = Number(on[1]) - (what === 'crews' ? 1 : 0), at = v.log.find((l) => l.turn === turn)
      assert.ok(at && at[what] >= Number(had[1]), `world ${seed}: ${said}`)
    }
  }
  assert.ok(advice > 20, `advice after ${advice} of 60 runs`)
})

test('the page speaks plain words: nothing from the design, and nothing that players have read wrong', () => {
  const bad = /\b(hull|hex|hexes|flaws?|flawed|idle|modules?|spare room|traits?)\b|order is closed|ship is free|\d stays? here\b(?!\.)/i
  const words = (html: string) => `${html.replace(/<[^>]*>/g, ' ')} ${[...html.matchAll(/(?:data-tip|aria-label)="([^"]*)"/g)].map((m) => m[1]).filter((x) => !/^note /.test(x)).join(' ')}`
  for (const plan of [{}, SILENT]) for (const start of ['first', 'full'] as const) for (const s of states(MIXED[start], start, 3, plan)) for (const [name, html] of Object.entries(draw(s))) assert.doesNotMatch(words(html), bad, `${name} on turn ${s.view.turn} of world ${s.view.seed}`)
  for (const html of [howToPlay(), rules('first'), rules('full'), settingsPage(false, false), keysPage(null), title(false, null)]) assert.doesNotMatch(words(html), bad)
  const s = new Session({ seed: 1, start: 'first' })
  for (const t of [...tipsForTest.FIRST, ...tipsForTest.LATER]) if (t.id !== 'settle') assert.doesNotMatch(words(t.text({ s, v: s.view, menu: null })), bad, t.id)
})

test('no world has a sentence that an earlier one in the same run had, and the window shows the same as long as you are there', () => {
  let n = 0
  for (let seed = 1; seed <= 150; seed++) {
    const s = new Session({ seed, start: 'first' }), seen = new Map<string, number>() // the sentence, and the stop where it stood
    let stop = 0, text = ''
    for (const c of playRun(newRun(seed, 'first'), PLAN).commands) {
      if (s.view.stop) {
        const at = s.view.stop.number, here = sight(s.view)
        if (at === stop) assert.equal(here, text)
        else for (const x of here.split(/(?<=\.) /)) { assert.ok(!seen.has(x), `world ${seed}: “${x}” at stops ${seen.get(x)} and ${at}`); seen.set(x, at); n++ }
        stop = at
        text = here
      }
      s.do(c)
    }
  }
  assert.ok(n > 1000, `${n} sentences`)
})

test('the guide points only at things that are on the page', () => {
  const page = file('index.html'), ids = new Set([...page.matchAll(/id="([^"]+)"/g)].map((m) => m[1])), missed = new Set<string>()
  for (const s of states([1, 2], 'first')) for (const html of Object.values(draw(s))) for (const m of html.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1])
  const s = new Session({ seed: 1, start: 'first' }), c = { s, v: s.view, menu: null }
  for (const t of [...tipsForTest.FIRST, ...tipsForTest.LATER]) for (const q of t.at(c)) for (const m of q.matchAll(/#([a-z-]+)/g)) if (!ids.has(m[1])) missed.add(`${t.id}: ${q}`)
  assert.deepEqual([...missed], [])
  assert.equal(new Guide(true).tip(c)?.id, 'ship')
})

test('settings: what was kept comes back, and anything broken does not', () => {
  load(JSON.stringify({ text: 1.15, pace: 0, calm: true, keys: { ...Object.fromEntries(Object.entries(ACTIONS).map(([a, x]) => [a, x.key])), next: 'g' } }))
  assert.deepEqual([settings.text, settings.pace, settings.calm, settings.keys.next], [1.15, 0, true, 'g'])
  for (const bad of [null, '', 'nonsense', '7', 'null', '[]', '{"text":9,"pace":"x","calm":"yes","keys":{"next":"f","end":"f"}}']) {
    load(bad)
    assert.deepEqual([settings.text, settings.pace, settings.calm, settings.keys.next], [1, 330, null, 'f'], String(bad))
  }
})

test('keys: no action is ever without a key, and another keyboard layout works by the place of the key', () => {
  firstKeys()
  assert.ok(rebind('next', 'e'))
  assert.deepEqual([actionOf('e'), actionOf('f')], ['next', 'end'], 'the two change places')
  assert.equal(rebind('undo', 'escape'), false)
  assert.equal(rebind('undo', '1'), false, 'numbers open the steps')
  assert.equal(new Set(Object.values(settings.keys)).size, Object.keys(ACTIONS).length)
  firstKeys()
  assert.equal(letterOf({ key: 'а', code: 'KeyF' }), 'f') // a Russian letter
  assert.equal(letterOf({ key: '&', code: 'Digit1' }), '1') // a French number row
  assert.equal(letterOf({ key: 'z', code: 'KeyY' }), 'z') // a German Z is a Z
  for (const a of Object.keys(ACTIONS) as Action[]) assert.equal(actionOf(settings.keys[a]), a)
})

test('menus: never deeper than the limit, one first choice on every page, and always a way back', () => {
  const s = new Session({ seed: 1, start: 'first' }), v = s.view, over = playRun(newRun(1, 'first'), PLAN)
  const PAGES: Record<string, string> = { title: title(true, v), menu: menu(v), ask: ask(v, true), help: howToPlay(), rules: rules('first'), settings: settingsPage(false, false), keys: keysPage(null), end: endOfRun(new Session({ seed: 1, start: 'first', commands: over.commands }).view) }
  const deep = (page: string, under: string[] = []): number => {
    assert.ok(!under.includes(page), `${page} leads back to itself`)
    const next = [...PAGES[page].matchAll(/data-go="(\w+)"/g)].map((m) => m[1]).filter((x) => x in PAGES && x !== 'title') // the first screen lies on nothing
    return 1 + Math.max(0, ...next.map((x) => deep(x, [...under, page])))
  }
  for (const page of ['title', 'menu', 'end']) assert.ok(deep(page) <= limit('Pages on top of each other'), page)
  for (const [page, html] of Object.entries(PAGES)) {
    assert.equal((html.match(/autofocus/g) ?? []).length, 1, page)
    assert.match(html, /<button[^>]*class="main"[^>]*autofocus/, `${page}: the bright button has the focus`)
    if (!['title', 'end'].includes(page)) assert.match(html, /data-go="back"/, page)
  }
})

test('words can be read: enough contrast, nothing smaller than the small size, and everything fits into the smallest window', () => {
  const css = file('src/screen/style.css').replace(/\/\*[\s\S]*?\*\//g, ''), color = Object.fromEntries([...css.matchAll(/--([a-z]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  for (const back of ['back', 'panel', 'raised']) {
    for (const words of ['text', 'soft', 'warm', 'good', 'bad', 'rival', 'world']) assert.ok(contrast(color[words], color[back]) >= limit('Contrast of words'), `${words} on ${back}: ${contrast(color[words], color[back]).toFixed(1)}`)
    assert.ok(contrast(color.off, color[back]) >= 3, `a button that cannot be pressed, on ${back}`)
  }
  for (const [, rule, , words] of css.matchAll(/([^{}]*)\{([^{}]*?[;{ ]|)color: (#[0-9a-f]{6})/g)) if (!/#coach|\.icon|button\.main|#fly\.busy|button:disabled/.test(rule)) for (const back of ['back', 'panel', 'raised']) assert.ok(contrast(words, color[back]) >= limit('Contrast of words'), `${rule.trim()} on ${back}: ${contrast(words, color[back]).toFixed(1)}`)
  // in the drawing a room is a little of its colour over the dark
  const mix = (room: number, much: number) => `#${[16, 8, 0].map((bit, i) => Math.round(((room >> bit) & 255) * much + parseInt(color.back.slice(1 + 2 * i, 3 + 2 * i), 16) * (1 - much)).toString(16).padStart(2, '0')).join('')}`
  for (const [room, c] of Object.entries(COLOR)) if (room !== 'hull') {
    if (room !== 'empty') assert.ok(contrast(INK.name, mix(c, FILL.on)) >= limit('Contrast of words'), `the name of ${room}`)
    assert.ok(contrast(INK.low, mix(c, room === 'empty' ? 0.9 : FILL.on)) >= limit('Contrast of words'), `the second line of ${room}: ${contrast(INK.low, mix(c, room === 'empty' ? 0.9 : FILL.on)).toFixed(1)}`)
    assert.ok(contrast(INK.warn, mix(c, FILL.off)) >= limit('Contrast of words'), `a warning in ${room}`)
  }
  for (const ink of Object.values(INK)) assert.ok(contrast(ink, color.back) >= limit('Contrast of words'), `${ink} next to the ship`)
  const small = Number(css.match(/--small: ([\d.]+)rem/)![1]), [least, high, wide, most] = css.match(/clamp\(([\d.]+)px, min\(100vh \/ ([\d.]+), 100vw \/ ([\d.]+)\), ([\d.]+)px\)/)!.slice(1).map(Number)
  const rem = (width: number, height: number) => Math.min(most, Math.max(least, Math.min(height / high, width / wide)))
  assert.ok(small * rem(1920, 1080) >= limit('Smallest words'))
  assert.match(css, /#orders, #news, #now, #menu \{[^}]*grid-auto-rows: max-content/, 'a part that is too long scrolls. Without this line the list of steps would be cut off')
  const largest = Math.max(...TEXT.map(([, n]) => n)), width = limit('Smallest window'), height = limit('Smallest window', 1), game = css.match(/#game \{[^}]*\}/)![0]
  assert.equal(largest * 100, limit('Largest text'))
  for (const [side, most] of [['min-width', width], ['min-height', height]] as const) assert.ok(Number(game.match(new RegExp(`${side}: ([\\d.]+)rem`))![1]) * rem(width, height) * largest <= most, `the page would scroll in the smallest window with the largest text: ${side}`)
  for (const [rule, size] of css.matchAll(/[^{}]*\{[^{}]*?(?:font-size:|font: (?:\d+ )?)\s*([\d.]+)rem[^{}]*\}/g)) assert.ok(Number(size) >= small || /^\s*kbd/.test(rule.split('{')[0]), rule.trim().slice(0, 90))
})
