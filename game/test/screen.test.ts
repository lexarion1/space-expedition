import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CARELESS, PLAN, PLANS, playRun, type Plan } from '../play/player.ts'
import { N, type Module } from '../src/rules/numbers.ts'
import { act, newRun, Refusal, replay, type Start } from '../src/rules/run.ts'
import type { View } from '../src/rules/view.ts'
import { OFFERS, TRAITS } from '../src/rules/world.ts'
import { GROUNDS, lookOf } from '../src/screen/art.ts'
import { Guide, tipsForTest } from '../src/screen/guide.ts'
import { howToPlay } from '../src/screen/howto.ts'
import { ask, endOfRun, keysPage, menu, rules, settingsPage, title } from '../src/screen/pages.ts'
import { bottom, hexes, home, leads, map, menuOf, missing, news, now, openStep, stepsOf, strip, tagSize, tipOf, top, where, type Step, type Ui } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { actionOf, ACTIONS, firstKeys, letterOf, load, rebind, settings, TEXT, type Action } from '../src/screen/settings.ts'
import { chart, SHOTS, system } from '../src/screen/system.ts'
import { askWords, cap, children, crews, lastLetter, list, lostNames, lostNow, nextTime, noBirth, remember, shortage, SIDE, SIDES, sight, spoken, stepName, steps, tell, turns, verdict, WRITERS } from '../src/text/words.ts'

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
/** A limit has one home, the table in the design. */
function limit(row: string, nth = 0): number {
  const line = file('../design/interface-rules.md').split('\n').find((l) => l.startsWith(`| ${row} |`)), found = line?.split('|').slice(2).join(' ').match(/\d[\d.]*/g)?.[nth]
  assert.ok(found, `no limit "${row}" in design/interface-rules.md`)
  return Number(found)
}
const place = (q: number, r: number) => ({ x: q * 10, y: r * 10, size: 10 })
const ui = (x: Partial<Ui> = {}): Ui => ({ step: null, menu: null, stay: null, ...x })
const opened = (s: Session) => stepsOf(s).filter((x) => !x.no).map((x) => x.id)
const tips = (html: string) => [...html.matchAll(/data-tip="([^"]*)"/g)].map((m) => m[1])
const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** Everything the page can show at this moment, part by part. */
function draw(s: Session): Record<string, string> {
  const v = s.view, out: Record<string, string> = {
    top: top(s), home: home(v), news: news(s), strip: strip(v, '', false), why: strip(v, 'food runs out next turn', false), under: strip(v, '', true),
    hexes: hexes(s, place, null, null), 'hexes, one open': hexes(s, place, '2,0', '3,0', false), flying: bottom(s, true, ui()), menu: menu(v), ask: ask(v, false) + ask(v, true), title: title(true, v),
  }
  for (const shot of SHOTS) { out[`where, ${shot}`] = where(v, shot); out[`map, ${shot}`] = map(s, chart(system(v, s.passed), shot, { x: 0, y: 40, w: 640, h: 560 }, 16, tagSize)); out[`strip, ${shot}`] = strip(v, '', false, shot) }
  for (const step of opened(s)) { out[`step ${step}`] = now(s, ui({ step })); out[`bottom of ${step}`] = bottom(s, false, ui({ step })) }
  if (opened(s).includes('stay')) for (let stay = 1; stay <= Math.min(5, v.crews - N.mustStay); stay++) out[`leave ${stay}`] = now(s, ui({ step: 'stay', stay }))
  if (!v.stop) { out.flight = now(s, ui()); out.bottom = bottom(s, false, ui()) }
  for (const key of [...v.hexes, ...s.rim()].map((h) => `${h.q},${h.r}`)) { out[`room ${key}`] = now(s, ui({ menu: key })); if (out[`room ${key}`].includes('data-go="change"')) out[`change ${key}`] = now(s, ui({ menu: `${key} change` })) }
  for (const key of ['food', 'energy', 'crews', 'hold']) out[key] = menuOf(s, key).join('')
  if (v.over) out.end = endOfRun(v)
  out.tips = [...new Set(Object.values(out).flatMap(tips))].map((t) => tipOf(s, t)).join('')
  return out
}
const PAGES = () => [howToPlay(), rules('first'), rules('full'), settingsPage(false, false), settingsPage(true, true), keysPage(null), keysPage('next'), title(false, null), title(true, null)]

/** People who play differently: they see letters, prices and empty chairs that others never see. */
const WAYS: Plan[] = [PLAN, PLANS.giver, PLANS.impatient, { ...CARELESS, send: 'never', help: 'never' }]
/** The commands of a whole run. Many tests look at the same runs, so each is played once. */
const played = new Map<string, string[]>()
function play(seed: number, start: Start, plan: Plan = WAYS[seed % WAYS.length]): string[] {
  const key = `${seed} ${start} ${JSON.stringify(plan)}`
  if (!played.has(key)) played.set(key, playRun(newRun(seed, start), plan).commands)
  return played.get(key)!
}
/** The worlds whose runs most tests look at. */
const RUNS = range(1, 24)
/** Every state of some whole runs. */
function* states(seeds: number[], start: Start, every = 1, plan?: Plan) {
  for (const seed of seeds) {
    const commands = play(seed, start, plan), s = new Session({ seed, start })
    yield s
    for (const [i, c] of commands.entries()) {
      assert.ok(s.do(c), `${seed}: ${c}`)
      if (i % every === 0 || s.view.over) yield s
    }
  }
}
const at = (s: Session, what = '') => `${what} on turn ${s.view.turn} of world ${s.view.seed} (${s.view.start})`
/** The run on this page, some commands later. */
const press = (s: Session, ...commands: string[]) => { const t = new Session({ ...s.saved, commands: [...s.saved.commands] }); for (const c of commands) assert.ok(t.do(c), `${at(s, c)}: ${t.note}`); return t }
/** The same moment, with an answer to everything that the ship cannot leave without. So the player only flies on. */
const ready = (s: Session) => { const t = press(s); for (const id of missing(t)) assert.ok((id === 'offer' ? ['offer no', 'offer yes'] : ['route left']).some((c) => t.do(c)), at(s, id)); return t }
/** Looks at everything before it says what is wrong: so a fault is counted, and shown with its first examples. */
const none = (wrong: string[], all: number) => assert.equal(wrong.length, 0, `${wrong.length} of ${all} are wrong:\n${wrong.slice(0, 4).join('\n')}`)

/** Somebody who closes the farms, or the reactors that give them light, and loads only materials: the crews starve one by one, until nobody is left. */
function lostShip(seed: number, start: Start, room: Module = 'farm'): Session {
  let s = new Session({ seed, start })
  for (const h of s.view.hexes) if (h.module === room) s.do(`crew ${h.q},${h.r} off`)
  while (!s.view.over) { s = ready(s); while (s.view.stop?.loads && s.do('load materials')); assert.ok(s.do('end')) }
  return s
}

const BLOCK = /^(p|div|ul|ol|li|table|h1|h2|h3|section|article|details|nav|header|dl)$/, ALONE = /^(input|br|img)$/
/** Tags that close in the wrong order, or a block inside a paragraph: a browser repairs both in its own way, and the page looks wrong. */
function broken(html: string): string | null {
  const open: string[] = []
  for (const [all, end, tag] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/g)) {
    if (end) { const was = open.pop(); if (was !== tag) return `</${tag}> closes <${was}> in …${html.slice(0, 80)}` }
    else if (!ALONE.test(tag)) { if (open.includes('p') && BLOCK.test(tag)) return `<${tag}> in a <p>: ${all}`; if (open.includes('button') && /^(button|p|div|h2|h3)$/.test(tag) && tag !== 'div') return `<${tag}> in a <button>: ${all}`; open.push(tag) }
  }
  return open.length ? `<${open.join('> <')}> stays open` : null
}

test('every part of the page can be drawn in every state of a run, and is whole', () => {
  let n = 0
  for (const start of ['first', 'full'] as const) for (const s of states(start === 'first' ? [4, 5, 6, 7] : [1, 9, 11, 12, 14], start, 2)) for (const [name, html] of Object.entries(draw(s))) {
    assert.doesNotMatch(html, /undefined|NaN|\[object|>null<|Infinity/, at(s, name))
    assert.equal(broken(html), null, at(s, name))
    n++
  }
  for (const html of PAGES()) { assert.equal(broken(html), null); assert.doesNotMatch(html, /undefined|NaN/) }
  assert.ok(n > 5000, `${n} parts`)
})

test('always the same five questions with the same numbers, and every one that exists here can be opened', () => {
  const flaws = new Set<number>(), gone = new Set<string>()
  for (const s of states(Array.from({ length: 24 }, (_, i) => 100 + i), 'first', 3)) if (s.view.stop) {
    flaws.add(s.view.stop.world.traits.filter(Boolean).length)
    assert.deepEqual(stepsOf(s).map((x) => x.id), ['offer', 'load', 'stay', 'home', 'next'])
    for (const [i, x] of stepsOf(s).entries()) {
      const html = now(s, ui({ step: x.id })), [line, number] = html.match(new RegExp(`<button[^>]*id="step-${x.id}"[^>]*>.*?<kbd>(\\d)</kbd>`))!
      assert.equal(Number(number), i + 1)
      assert.equal(/ disabled/.test(line.slice(0, line.indexOf('>'))), !!x.no, x.id)
      assert.equal(html.includes(`data-for="${x.id}"`), !x.no, x.id)
      if (x.no) gone.add(x.id)
    }
  }
  assert.ok([0, 1, 2, 3, 4].every((n) => flaws.has(n)), `worlds with ${[...flaws].sort()} dangers`)
  assert.deepEqual([...gone].sort(), ['home', 'next', 'offer', 'stay'], 'what Earth and the last world do not have')
})

test('a ✓ on a question means that something was done there', () => {
  for (const s of states([1, 2, 3, 4], 'full')) {
    const st = s.view.stop
    if (!st) continue
    const ticks = [...now(s, ui({ step: 'load' })).matchAll(/id="step-(\w+)" class="done"/g)].map((m) => m[1])
    assert.equal(ticks.includes('offer'), !!st.offer && !st.offer.asks, at(s, 'offer'))
    if (ticks.includes('stay')) assert.ok(st.colony, at(s, 'stay'))
    if (ticks.includes('home')) assert.ok(st.send.given, at(s, 'home'))
    assert.equal(ticks.includes('next'), st.route !== null, at(s, 'next'))
  }
})

test('every button that can be pressed is a command that the rules accept', () => {
  let n = 0
  const kinds = new Set<string>()
  for (const start of ['first', 'full'] as const) for (const s of states(start === 'first' ? [4, 5, 6] : [1, 9, 11, 14], start, 5)) {
    if (s.view.over) continue
    const { seed, commands } = s.saved, tried = new Set<string>()
    for (const html of Object.values(draw(s))) for (const [tag, command] of html.matchAll(/<button[^>]*data-do="([^"]+)"[^>]*>/g)) {
      if (/ disabled/.test(tag) || tried.has(command)) continue
      tried.add(command)
      const run = replay(seed, start, commands)
      try { act(run, command) } catch (e) { assert.ok(e instanceof Refusal); assert.fail(`${at(s, command)}: ${e.message}`) }
      kinds.add(command.split(' ')[0])
      n++
    }
  }
  assert.ok(n > 800, `${n} buttons`)
  assert.deepEqual([...kinds].sort(), ['ask', 'build', 'crew', 'drop', 'focus', 'help', 'home', 'leave', 'load', 'offer', 'open', 'route'], 'every command except the end of a turn has its button')
})

test('what a button says is what happens', () => {
  const seen: Record<string, number> = {}, minus = (x: string) => Number(x.replace('−', '-').replace('+', ''))
  const crewsOf = (v: View) => v.crews, last = (v: View) => v.home.flying.at(-1)!
  for (const start of ['first', 'full'] as const) for (const s of states(start === 'first' ? [1, 2, 3, 5, 6] : [1, 9, 11, 14, 17, 22], start, 2)) {
    const v = s.view, tried = new Set<string>()
    if (v.over) continue
    const parts = v.stop ? opened(s).map((step) => now(s, ui({ step }))) : [now(s, ui())]
    for (const html of parts) for (const [, tag, command, inner] of html.matchAll(/<button([^>]*data-do="([^"]+)"[^>]*)>(.*?)<\/button>/gs)) {
      const [verb, a] = command.split(' '), said = words(inner), where = at(s, `${command} (${said})`)
      if (/ disabled/.test(tag) || tried.has(command) || !['offer', 'home', 'ask', 'help', 'load', 'open', 'leave'].includes(verb)) continue
      tried.add(command)
      const is = press(s, command).view, count = (re: RegExp) => { const m = said.match(re); return m ? minus(m[1]) : 0 }
      seen[verb] = (seen[verb] ?? 0) + 1
      if (verb === 'offer') {
        assert.equal(crewsOf(is) - crewsOf(v), count(/([+−]\d+) crews?/), where)
        assert.equal(is.containers - v.containers, count(/([+−]\d+) containers?/), where)
        assert.equal(is.stop!.loads - v.stop!.loads, count(/([+−]\d+) suppl/), where)
        assert.equal(is.stores.materials - v.stores.materials, count(/([+−]\d+) materials/), where)
        assert.ok(v.stop!.offer!.what === 'garden' ? is.sides.worlds.count >= v.sides.worlds.count : is.sides.worlds.count - v.sides.worlds.count === count(/([+−]\d+) points?/), where)
        assert.equal(is.home.flying.length > v.home.flying.length ? v.stop!.offer!.steps : 0, count(/(\d+) steps? better/), where)
        assert.equal(/can store no more/.test(said), is.home.flying.length > v.home.flying.length && v.stop!.offer!.steps < last(is).steps, where)
        if (/ ✕ less/.test(said)) {
          const better = TRAITS.filter((_, i) => v.stop!.world.traits[i] && !is.stop!.world.traits[i])
          assert.equal(is.stop!.deadly, Math.max(0, v.stop!.deadly - N.offers.garden.flaws), where)
          assert.equal(better.length, v.stop!.deadly - is.stop!.deadly, where)
          assert.ok(html.includes(`It would make the ${list(better)} good.`), where)
        }
      } else if (verb === 'home' || verb === 'ask') {
        const counts = verb === 'ask' ? v.colonies[Number(a) - 1].ask.counts : v.stop!.send.counts
        assert.deepEqual([counts, last(is).arrives], [count(/(\d+) steps?/), count(/on turn (\d+)/)], where)
        assert.equal(/can store no more/.test(said), counts < last(is).steps, where)
        if (verb === 'ask') {
          const was = v.colonies[Number(a) - 1], c = is.colonies[Number(a) - 1]
          assert.equal(/will struggle/.test(said), c.state !== was.state && c.state === 'struggling', where)
          if (/will struggle/.test(said)) assert.equal(v.sides.worlds.count - is.sides.worlds.count, count(/(\d+) points? less/), where)
          assert.equal(/be their end/.test(said), c.state === 'dead', where)
        }
      } else if (verb === 'leave') {
        assert.equal(v.crews - is.crews, count(/Leave (\d+)/), where)
        const facts = words(html.match(/<ul class="facts">.*?<\/ul>/s)?.[0] ?? ''), c = is.colonies.find((x) => x.here)!
        if (v.stop!.colony) continue // people live here already: then the page shows them, until the player thinks of more
        assert.match(facts, c.state === 'strong' ? /A strong colony/ : c.state === 'struggling' ? /A struggling colony/ : /Nobody would live/, where)
        assert.ok(facts.includes(`${is.crews} ${is.crews === 1 ? 'crew' : 'crews'} stay aboard`), `${where}: ${facts}`)
        if (c.readyAt) assert.ok(facts.includes(`At world ${c.readyAt} they can send Earth ${N.sends[c.state === 'struggling' ? 'struggling' : c.wanted ? 'wanted' : 'strong']} step`), `${where}: ${facts}`)
      } else if (verb === 'help') {
        const from = command.split(' ')[2], had = (x: View) => (from === 'container' ? x.containers : x.stores[from as 'food']), c = is.colonies[Number(a) - 1]
        assert.equal(had(is) - had(v), count(/(−\d+)/), where)
        assert.deepEqual([c.state, is.stop!.send.given], ['strong', c.name], where)
      } else assert.equal(is.stores[a as 'food'] - v.stores[a as 'food'], Math.min(count(/(\+\d+)/), v.capacity - v.stored), where)
    }
  }
  for (const verb of ['offer', 'home', 'ask', 'help', 'load', 'open', 'leave']) assert.ok(seen[verb] > 5, `${verb}: ${seen[verb]}`)
})

test('what the page says about the next landing comes true, if the player only flies on', () => {
  let n = 0, hungry = 0, gone = 0, taken = 0
  for (const start of ['first', 'full'] as const) for (const s of states(range(1, 12), start, 5)) {
    if (s.view.over) continue
    const t = ready(s), v = t.view, a = v.home.ahead, page = words(home(v)), from = v.stop && !v.stop.last ? now(t, ui({ step: 'load' })) : ''
    while (!t.view.over && t.view.turn < a.turn) assert.ok(t.do('end'))
    if (t.view.over === 'lost') continue
    const w = t.view, count = w.home.counts.at(-1)!, names = lostNames(w).slice(N.children - v.home.children), short = w.log.some((l) => l.turn >= v.turn && l.hungry), takes = w.colonies.find((c) => c.sent?.taken && c.sent.turn === a.turn)?.name
    assert.deepEqual([w.turn, count.turn, count.step, v.home.children - w.home.children], [a.turn, a.turn, a.step, a.lost], at(s, 'the count'))
    assert.ok(page.includes(`${w.over ? 'At the edge' : 'When you land'} ${stepName(v.need, count.step)} `), at(s, page))
    assert.match(page, a.lost ? new RegExp(`${a.lost} child(ren)? will be lost`) : /Nobody will be lost/, at(s))
    assert.equal(page.match(/Earth will take a delivery from (\w+)/)?.[1], takes, at(s, 'what Earth takes'))
    if (takes) taken++
    if (/Enough food until/.test(from)) { assert.ok(!short, at(s, 'enough food')); n++ } else if (from) { assert.ok(short, at(s, 'not enough food')); hungry++ }
    assert.deepEqual(lostNow(w), names, at(s, 'who is missing'))
    if (!names.length || w.over) continue
    gone++
    const line = words(strip(w, '', false))
    assert.ok([list(names), `${names.length} more children`].some((x) => line.endsWith(`${x} ${names.length === 1 ? 'is' : 'are'} missing.`)), at(t, line))
    let u = ready(t)
    while (!u.view.news.some((m) => m.type === 'home' && m.sent === a.turn)) { assert.ok(u.view.turn < a.turn + N.delay && u.do('end'), at(t, 'the teacher never writes')); u = ready(u) }
    const letter = tell(u.view, u.view.news.find((m) => m.type === 'home' && m.sent === a.turn)!)
    assert.ok(letter.text.includes(list(names)) && letter.gain.startsWith(children(w.home.children)), at(t, `${letter.text} ${letter.gain}`))
  }
  assert.ok(n > 60 && hungry > 10 && gone > 100 && taken > 10, `${n} times enough food, ${hungry} times not, ${gone} landings with a loss, ${taken} deliveries taken`)
})

test('a shortage: the line says on which turn food or energy ends, and how many crews starve, if the player only flies on', () => {
  const wrong: string[] = [], seen = { food: 0, starve: 0, energy: 0, none: 0 }
  let all = 0
  const look = (s: Session) => {
    if (s.view.over) return
    const t = ready(s), v = t.view, said = shortage(v), land = v.home.ahead.turn, page = v.stop ? '' : now(s, ui()), first = (what: 'hungry' | 'dark') => t.view.log.find((l) => l.turn >= v.turn && l[what])?.turn
    while (!t.view.over && t.view.turn < land) assert.ok(t.do('end'))
    const line = (what: string, turn: number | undefined, then: string) => (turn ? `${what} ends ${turn === v.turn ? 'this turn' : `on turn ${turn}`}, and ${v.places.at(-1)!.turn === land ? 'you reach the edge' : 'you land'} on turn ${land}: ${then}.` : ''), food = first('hungry'), energy = first('dark')
    const starved = v.crews + t.view.news.filter((m) => m.type === 'born' && m.arrives > v.turn).length - t.view.crews, is = [line('Food', food, starved ? (t.view.over === 'lost' ? 'everybody will starve, and the run is over' : `${crews(starved)} will starve`) : 'hungry, but nobody dies'), line('Energy', energy, 'rooms go dark')].filter(Boolean).join(' ')
    all++
    if (said !== is) wrong.push(`${at(s)}: “${said}”, but it is “${is}”`)
    if (page) assert.ok(page.includes(said), at(s, 'it stands on the page'))
    for (const [what, x] of Object.entries({ food, starve: starved, energy, none: !is })) if (x) seen[what as 'food']++
  }
  for (const start of ['first', 'full'] as const) {
    for (const s of states(RUNS, start, 8)) look(s)
    for (const seed of range(1, 4)) { const { commands } = lostShip(seed, start, seed % 2 ? 'farm' : 'reactor').saved; for (let n = 1; n < commands.length; n += 3) look(new Session({ seed, start, commands: commands.slice(0, n) })) }
  }
  none(wrong, all)
  assert.ok(seen.food > 40 && seen.starve > 20 && seen.energy > 9 && seen.none > 400, JSON.stringify(seen))
})

test('what it costs to ask a colony, and what comes too late for the landing, come true', () => {
  const wrong: string[] = [], seen = { ready: 0, points: 0, end: 0, late: 0, gift: 0 }
  let all = 0
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start, 5)) for (const c of s.view.over ? [] : s.view.colonies) if (!c.ask.problem) {
    const v = s.view, said = askWords(v, c), t = press(s, `ask ${c.id}`), w = t.view, is = w.colonies[c.id - 1], flying = w.home.flying.at(-1)!, late = v.home.ahead.lost > 0 && w.home.ahead.lost === v.home.ahead.lost
    let gift: number | undefined
    if (c.state === 'strong' && is.state === 'struggling') { // so they send no gift. Would they have sent one without the hurry?
      let u = press(s)
      while (!u.view.over && u.view.turn < c.turn + N.thanksAfter) { u = ready(u); assert.ok(u.do('end')) }
      gift = u.view.news.find((m) => m.type === 'thanks' && m.name === c.name && m.arrives > v.turn)?.arrives
    }
    const cost = is.state === c.state ? 'It does not hurt them.' : is.state === 'dead' ? 'They are not ready. It would be their end.' : `They are not ready, and will struggle: ${SIDE.worlds.count(v.sides.worlds.count - w.sides.worlds.count)} less.${gift ? ` Their gift on turn ${gift} will not come.` : ''}`
    const says = `${said.gain}. ${said.cost}`, truth = `${c.ask.counts === flying.steps ? steps(flying.steps) : c.ask.counts ? `only ${steps(c.ask.counts)}` : 'nothing'} better on Earth on turn ${flying.arrives}${c.ask.counts < flying.steps ? ', because it can store no more' : ''}. ${cost}${late ? ' It comes too late for your next landing.' : ''}`
    all++
    if (says !== truth) wrong.push(`${at(s, c.name)}: “${says}”, but it is “${truth}”`)
    assert.ok(now(s, ui({ step: 'home' })).includes(said.cost), at(s, `${c.name}: the price stands on the button`))
    if (is.state === c.state) seen.ready++
    if (is.state === 'dead') seen.end++
    if (is.state !== c.state && is.state === 'struggling') seen.points++
    if (gift) seen.gift++
    if (late) seen.late++
  }
  none(wrong, all)
  assert.ok(Object.values(seen).every((n) => n > 5), JSON.stringify(seen))
})

test('when the next crew grows up, and if the homes are full then, comes true', () => {
  const wrong: string[] = [], seen = { room: 0, full: 0, nobody: 0 }
  let all = 0
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start, 5)) {
    if (s.view.over) continue
    const t = ready(s), v = t.view, land = v.home.ahead.turn, said = words(menuOf(t, 'crews')[1]).match(/The next one grows up on turn (\d+)(, and then the homes are full)?\./), turn = said ? Number(said[1]) : null, born = () => t.view.news.find((m) => m.type === 'born' && m.arrives > v.turn)?.arrives ?? null
    while (!t.view.over && t.view.turn < Math.min(land, turn ?? land)) assert.ok(t.do('end'))
    all++
    if (born() !== (turn !== null && turn <= land ? turn : null)) wrong.push(`${at(s)}: “${said?.[0] ?? noBirth(v)}”, but a crew grew up on turn ${born()}`)
    else if (born() && !!said![2] !== t.view.crews >= t.view.beds) wrong.push(`${at(s)}: “${said![0]}” Then there are ${t.view.crews} crews and ${t.view.beds} beds`)
    if (!said) seen.nobody++
    else if (born()) seen[t.view.crews >= t.view.beds ? 'full' : 'room']++
  }
  none(wrong, all)
  assert.ok(seen.room > 200 && seen.full > 20 && seen.nobody > 20, JSON.stringify(seen))
})

test('the reason why no new crew grows up is true', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start, 2)) {
    const v = s.view, said = noBirth(v), line = words(top(s))
    if (v.over || !said) continue
    all++
    const is = [v.year.hungry && 'hungry', v.crews >= v.beds && 'full', v.year.dark.some((h) => h.module === 'homes') && 'dark'].filter(Boolean)
    const why = said.match(/hungry|full|dark/)?.[0], short = line.match(/homes full|no births/)?.[0]
    if ((why && !is.includes(why)) || (short === 'homes full' && !is.includes('full'))) wrong.push(`${at(s)}: “${said}”, and in the top line “${short}”, with ${v.crews} crews, ${v.beds} beds, ${v.year.birthIn ? `a birth in ${turns(v.year.birthIn)}` : 'no birth'}, and the edge on turn ${v.places.at(-1)!.turn}`)
  }
  none(wrong, all)
  assert.ok(all > 50, `${all} times no birth`)
})

test('the advice in "Take supplies" asks for no more than this world has and than fits, and it is enough', () => {
  const wrong: string[] = [], seen = { one: 0, both: 0, all: 0 }
  let n = 0
  const advice = (s: Session) => words(now(s, ui({ step: 'load' })).match(/<ul class="until">.*?<\/ul>/s)![0])
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start)) if (s.view.stop && Math.min(s.view.low.food, s.view.low.energy) < 0) {
    const said = advice(s), asks = [...said.matchAll(/(Food|Energy) [^✓✕]*?: take (\d+) more/g)].map((m) => [m[1].toLowerCase(), Number(m[2])] as const), t = press(s), have = (x: string) => t.view.stores[x as 'food']
    n++
    if (/take all that you can get/.test(said)) seen.all++
    if (!asks.length) continue
    seen[asks.length > 1 ? 'both' : 'one']++
    if (!asks.every(([x, k]) => { const had = have(x); for (let i = 0; i < k; i += N.load) t.do(`load ${x}`); return have(x) === had + k })) wrong.push(`${at(s)}: “${said}”, but there are ${s.view.stop.loads * N.load}, and room for ${s.view.capacity - s.view.stored}`)
    else if (asks.some(([x]) => !advice(t).includes(`Enough ${x}`))) wrong.push(`${at(s)}: “${said}”, and after that “${advice(t)}”`)
  }
  none(wrong, n)
  assert.ok(seen.one > 100 && seen.both > 5 && seen.all > 5, JSON.stringify(seen))
})

test('every link of a page has its answer, and every picture is there', () => {
  const main = file('src/screen/main.ts'), go = new Set<string>(), art = new Set<string>(), start = new Set<string>()
  const read = (html: string) => {
    for (const m of html.matchAll(/data-go="([^"]*)"/g)) go.add(m[1])
    for (const m of html.matchAll(/data-start="([^"]*)"/g)) start.add(m[1])
    for (const m of html.matchAll(/data-art="([^"]*)" data-state='([^']*)'/g)) { const state = JSON.parse(m[2]); art.add(m[1] === 'planet' ? `planet:${state.look.ground}` : m[1]) }
  }
  for (const s of states([1, 2, 3, 9, 11, 14], 'full', 3)) Object.values(draw(s)).forEach(read)
  PAGES().forEach(read)
  for (const x of go) assert.ok(main.includes(`case '${x}'`), `nothing answers data-go="${x}"`)
  assert.deepEqual([...start].sort(), ['first', 'full', 'guide'])
  const there = (name: string) => existsSync(new URL(`../public/art/${name}.webp`, import.meta.url))
  const files = (x: string) => { const [kind, name] = x.split(':'); return kind === 'planet' ? [`map_${name}`] : kind === 'room' ? ['rooms', 'rooms_d'] : kind === 'class' ? ['class_full', 'class_empty', 'class_d'] : name ? [`${kind}_${name}`, `${kind}_${name}_d`] : [kind, `${kind}_d`] }
  for (const x of art) for (const f of files(x)) assert.ok(there(f), `${x} needs ${f}.webp`)
  for (const g of GROUNDS) for (const f of [`map_${g}`, `land_${g}`, `land_${g}_d`]) assert.ok(there(f), f)
  for (const o of OFFERS) for (const f of [`offer_${o}`, `offer_${o}_d`]) assert.ok(there(f), f)
  for (const [, f] of [...file('src/screen/style.css').matchAll(/url\(\/art\/([a-z_]+)\.webp\)/g), ...howToPlay().matchAll(/url\(art\/([a-z_]+)\.webp\)/g)]) assert.ok(there(f), f)
  assert.ok(art.size > 15 && go.size > 15, `${art.size} pictures, ${go.size} links`)
})

test('a line of a flight that is done stays where it was', () => {
  let n = 0, turn = 0, before: string[] = []
  const names = (html: string) => [...(html.match(/<ul class="can">[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/<li class="[^"]*">([\s\S]*?)<\/li>/g)].map(([, x]) => (/container/.test(x) ? 'open' : /has (no|a) crew/.test(x) ? 'staff' : 'build'))
  for (const s of states(Array.from({ length: 16 }, (_, i) => i + 1), 'first')) {
    const list = s.view.stop || s.view.over ? [] : names(now(s, ui()))
    if (s.view.turn === turn && before.length) { n++; for (const [i, x] of before.entries()) assert.equal(list[i], x, `${at(s, s.saved.commands.at(-1))}: ${before} became ${list}`) }
    turn = s.view.turn
    before = list
  }
  assert.ok(n > 20, `${n} actions in a flight`)
})

test('the button in the corner leads through every question once, and then it flies', () => {
  let flights = 0
  for (const s of states([7, 8, 9, 10], 'first', 1)) {
    if (!s.view.stop || s.saved.commands.at(-1) !== 'end') continue
    const t = press(s), answers: Record<string, string[]> = { offer: ['offer yes', 'offer no'], next: ['route left'] }, open = opened(t).filter((id) => !stepsOf(t).find((x) => x.id === id)!.done), shown: Step[] = []
    let step = openStep(t, null)
    for (let i = 0; ; i++) {
      assert.ok(i < 14, at(t, 'it goes round in circles'))
      t.looked.add(step!)
      if (shown.at(-1) !== step) shown.push(step!)
      const next = leads(t, step), html = bottom(t, false, ui({ step })), fly = html.match(/<button[^>]*id="fly"[^>]*>/g)!, one = html.match(/<button[^>]*data-go="end"[^>]*>/)![0]
      assert.equal(fly.length, 1)
      assert.equal(/ disabled/.test(one), missing(t).length > 0, at(t, 'one turn'))
      if (!next) { assert.match(html, t.view.stop!.next ? /Fly to \w+ / : /Fly to the edge/, at(t)); assert.match(fly[0], /class="main ?"/); break }
      if (next !== step) { assert.match(html, /Next: /); assert.match(fly[0], /class="main step"/); step = next; continue }
      assert.match(html, /Answer the offer|Pick a world/, 'the choice is open already')
      assert.doesNotMatch(fly[0], /class="main/, 'so nothing is brighter')
      assert.ok(answers[step!].some((c) => t.do(c)), at(t, step!))
      step = openStep(t, ['offer'].includes(step!) ? null : step)
    }
    const done = stepsOf(t).filter((x) => x.done).map((x) => x.id) // the hungry village is a colony at once, so nobody has to stay there
    assert.deepEqual(open.filter((id) => !shown.includes(id) && !done.includes(id)), [], at(t, `shown: ${shown}`))
    assert.equal(new Set(shown).size, shown.length, `no question comes twice: ${shown}`)
    flights++
  }
  assert.ok(flights > 20, `${flights} flights`)
})

test('the bright button leads to "Send" when a child will be lost and something there could still help', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start, 4)) {
    const { commands } = s.saved
    if (!s.view.stop?.number || commands.slice(commands.lastIndexOf('end')).some((c) => /^(home|ask|help)/.test(c))) continue // whoever has done something there has seen it
    const t = ready(s), lost = (x: View | string) => (typeof x === 'string' ? 99 : x.home.ahead.lost), helps = ['home hold', 'home container', ...t.view.colonies.map((c) => `ask ${c.id}`)].filter((c) => lost(t.after(c)) < t.view.home.ahead.lost)
    if (!helps.length) continue
    all++
    let step: Step | null = t.view.stop!.last ? openStep(t, null) : 'next'
    while (step && step !== 'home') { t.looked.add(step); step = leads(t, step) } // follow the button, until it flies
    if (!step) wrong.push(`${at(s)}: ${t.view.home.ahead.lost} will be lost, and “${helps.join('” or “')}” would help, but it leads past “Send”`)
  }
  none(wrong, all)
  assert.ok(all > 200, `${all} times`)
})

test('your people on other worlds: one card is open at most, and no card moves when the player presses something on it', () => {
  const wrong: string[] = [], cards = (s: Session) => [...now(s, ui({ step: 'home' })).matchAll(/<(?:details|div) class="colony \w+" id="colony-(\d+)"([^>]*)>/g)].map((m) => ({ id: m[1], open: / open/.test(m[2]) }))
  let all = 0
  for (const start of ['first', 'full'] as const) for (const plan of [PLANS.giver, PLANS.impatient]) for (const seed of range(1, 12)) {
    const s = new Session({ seed, start })
    for (const c of play(seed, start, plan)) {
      const id = c.match(/^(?:ask|help) (\d+)/)?.[1], before = id ? cards(s).map((x) => x.id) : []
      assert.ok(s.do(c))
      if (!id) continue
      const list = cards(s), after = list.map((x) => x.id)
      all++
      assert.ok(list.filter((x) => x.open).length <= 1, at(s, 'two cards are open'))
      assert.deepEqual(after.filter((x) => before.includes(x)), before.filter((x) => after.includes(x)), at(s, `${c}: the order changes`))
      if (after.indexOf(id) !== before.indexOf(id)) wrong.push(`${at(s, c)}: the cards were ${before.join(', ')}, and then ${after.join(', ')}`)
    }
  }
  none(wrong, all)
  assert.ok(all > 150, `${all} times`)
})

test('why a flight stopped stands over the ship in the same words, and it is true', () => {
  const seen: Record<string, number> = {}
  for (const start of ['first', 'full'] as const) for (const [seed, commands] of [...[PLANS.captain, WAYS[3]].flatMap((plan) => range(1, 16).map((seed) => [seed, play(seed, start, plan)] as const)), ...range(1, 4).map((seed) => [seed, lostShip(seed, start, seed % 2 ? 'farm' : 'reactor').saved.commands] as const)]) {
    const s = new Session({ seed, start })
    for (const c of commands) {
      if (c !== 'end') { s.do(c); continue }
      const was = s.view, why = s.step(was.turn), v = s.view
      if (!why) continue
      const log = (turn: number) => { let t = ready(s); while (t.view.turn <= turn) { t = ready(t); assert.ok(t.do('end')) } return t.view.log.find((l) => l.turn === turn)! }, short = (turn: number) => (why.includes('food') ? log(turn).hungry : log(turn).dark > 0)
      if (!v.stop && !v.over) assert.ok(why === s.why && words(strip(v, why, false)).endsWith(`${cap(why)}.`), at(s, why))
      for (const one of why.split(/, and (?=this is the last moment)/)) {
        const m = one.match(/^you reach (.+)$/) ?? one.match(/^this is the last moment to ask (.*): it saves (\d+) child(?:ren)?$/), kind = m ? one.split(m[1])[0] : one
        seen[kind] = (seen[kind] ?? 0) + 1
        if (kind === 'the run is over') assert.ok(v.over)
        else if (kind === 'you reach ') assert.ok(v.stop?.world.name === m![1] && words(strip(v, why, false)).startsWith(`You land on ${m![1]}.`), at(s, why))
        else if (kind === 'a crew has starved') assert.ok(was.crews === v.crews + 1 && v.log.find((l) => l.turn === was.turn)!.hungry, at(s, why))
        else if (/for this turn$/.test(kind)) assert.ok(short(v.turn), at(s, why))
        else if (/runs out next turn$/.test(kind)) assert.ok(!short(v.turn) && short(v.turn + 1), at(s, why))
        else if (kind === 'the teacher has written') assert.ok(v.news.some((x) => x.type === 'home' && x.arrives === v.turn), at(s, why))
        else if (kind === 'your people can build again') assert.ok(v.news.some((x) => x.type === 'ready' && x.arrives === v.turn) && [...v.hexes, ...s.rim()].some((h) => s.options(h.q, h.r).some((o) => o.what !== 'hull' && typeof s.after(`build ${h.q},${h.r} ${o.what}`) !== 'string')), at(s, why))
        else if (kind === 'a crew is free, and a room waits for it') assert.ok(v.hexes.some((h) => !h.crew && typeof s.after(`crew ${h.q},${h.r} on`) !== 'string'), at(s, why))
        else {
          assert.ok(m, `nobody checks “${why}”`)
          const left = (...first: string[]) => { const t = press(s); for (const x of first) t.do(x); while (t.view.turn < v.home.ahead.turn) assert.ok(t.do('end')); return t.view.home.children }, nothing = left()
          for (const c of v.colonies.filter((x) => m![1].split(' or ').includes(x.name))) assert.deepEqual([left(`ask ${c.id}`) - nothing, left('end', `ask ${c.id}`) - nothing], [Number(m![2]), 0], at(s, `${why}: now, and one turn later`))
        }
      }
    }
  }
  assert.ok(Object.keys(seen).length >= 10, JSON.stringify(seen))
})

test('on the last world and after it nobody speaks of a next one', () => {
  const wrong = new Map<string, string>()
  let all = 0
  for (const start of ['first', 'full'] as const) for (const s of states(RUNS, start, 2)) {
    const v = s.view
    if (v.over || (v.stop ? !v.stop.last : v.flight?.world)) continue
    all++
    for (const html of [...(v.stop ? opened(s).map((step) => now(s, ui({ step }))) : [now(s, ui())]), menuOf(s, 'hold')[1]]) for (const [x] of html.replace(/<[^>]*>/g, '|').matchAll(/[^.:|]*(next world|keep it for Earth)[^.:|]*/g)) if (!wrong.has(x)) wrong.set(x, `“${x.trim()}”${at(s)}`)
  }
  assert.deepEqual([...wrong.values()], [])
  assert.ok(all > 200, `${all} times`)
})

test('the last weighty action can be taken back right where it was done, and only as long as it is the last', () => {
  const where: Record<string, Step> = { offer: 'offer', load: 'load', leave: 'stay', home: 'home', ask: 'home', help: 'home', focus: 'next' }, seen = new Set<string>()
  for (const s of states([1, 2, 3, 5, 9, 10, 11, 12], 'full')) {
    const v = s.view, last = s.saved.commands.at(-1) ?? '', [verb, a = ''] = last.split(' '), back = (html: string) => html.includes('Take it back')
    if (v.over) continue
    if (v.stop) for (const id of opened(s)) assert.equal(back(now(s, ui({ step: id }))), where[verb] === id && last !== 'focus scout', `${at(s, last)}: ${id}`)
    else if (['build', 'open', 'ask', 'help', 'end'].includes(verb)) assert.equal(back(now(s, ui())), verb !== 'end', at(s, last))
    if (verb === 'build') assert.ok(back(now(s, ui({ menu: a }))), at(s, last))
    if (verb === 'open' || verb === 'drop') assert.ok(back(menuOf(s, 'hold').join('')), at(s, last))
    seen.add(verb)
  }
  for (const verb of Object.keys(where)) assert.ok(seen.has(verb), `nobody did "${verb}"`)
})

test('the sentence about a run fits its stars, and a lost ship has none', () => {
  const v = new Session({ seed: 1, start: 'first' }).view, name = { class: 'the children', worlds: 'the new worlds', ship: 'your own ship' }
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

test('after the end you can look back: every world where you landed, what became of it, and what you flew past', () => {
  let left = 0, past = 0
  for (const start of ['first', 'full'] as const) for (let seed = 1; seed <= 40; seed++) {
    const s = new Session({ seed, start, commands: playRun(newRun(seed, start), seed % 3 ? PLAN : CARELESS).commands }), v = s.view, at = `seed ${seed} ${start}`
    assert.ok(v.over, at)
    const page = words(now(s, ui())), corner = bottom(s, false, ui())
    v.visited.forEach((w, i) => {
      const c = v.colonies.find((x) => x.stop === i)
      assert.equal(page.split(`${v.places[i].turn} ${w.name}: `).length, 2, `${at}: ${w.name}`)
      if (i) assert.ok(page.includes(`${w.name}: ${!c ? 'nobody stayed' : c.state}`) || (c?.state === 'dead' && page.includes(`${w.name}: nobody lives there`)), `${at}: ${w.name}, ${page}`)
      if (c) left++
    })
    for (const w of s.passed) if (w) { past++; assert.ok(!v.visited.some((x) => x.name === w.name) && page.includes(w.name), `${at}: ${w.name} is missing`) }
    assert.deepEqual([...corner.matchAll(/data-(?:go|do)="([^"]*)"/g)].map((m) => m[1]), ['result'], at)
    assert.ok(!/data-(do|menu|hex)=/.test(now(s, ui()) + hexes(s, place, null, null)) && top(s).includes('inert'), `${at}: nothing can be done any more`)
    assert.ok(endOfRun(v).includes('data-go="look"'), at)
  }
  assert.ok(left > 100 && past > 300, `${left} colonies, ${past} worlds passed`)
})

test('the end of a run: the advice names only what happened', () => {
  const kinds = new Set<string>(), others: Plan[] = [...WAYS, { ...PLAN, ask: 'never' }, { ...PLANS.miser, offers: 'no' }]
  let advice = 0
  for (let seed = 20; seed < 140; seed++) {
    const start = seed % 2 ? 'first' : 'full', commands = seed < 136 ? play(seed, start, others[seed % others.length]) : lostShip(seed, start).saved.commands, v = new Session({ seed, start, commands }).view, said = nextTime(v), end = words(endOfRun(v))
    const of = (side: 'class' | 'worlds' | 'ship') => v.sides[side].count, more = (side: 'class' | 'worlds' | 'ship') => (N.stars[side].find((x) => x > of(side)) ?? 99) - of(side)
    assert.ok(end.includes(v.over === 'lost' ? 'no side gets a star' : `${v.sides.class.stars + v.sides.worlds.stars + v.sides.ship.stars} of 9 stars. ${verdict(v)}`), `world ${seed}: ${end.slice(0, 90)}`)
    if (!said) continue
    advice++
    assert.ok(end.includes(words(said)))
    const m = (re: RegExp) => said.match(re)?.slice(1), check = (kind: string, ok: unknown) => { kinds.add(kind); assert.ok(ok, `world ${seed}: ${said}`) }
    let x: string[] | undefined
    if ((x = m(/^The food ran out on turn (\d+)/))) check('lost', v.over === 'lost' && v.log.find((l) => l.hungry)?.turn === Number(x[0]))
    else if ((x = m(/^(\w+) had a delivery ready for Earth from world (\d) on, and you did not ask/))) check('ready', v.colonies.some((c) => c.name === x![0] && c.readyAt === Number(x![1]) && !c.sent && c.state !== 'dead'))
    else if ((x = m(/^You still have (\d+) containers?, and you sent none from (\w+)\. One more for Earth/))) {
      const t = new Session({ seed, start }), leave = commands.findIndex((c) => (t.view.stop?.last && c === 'end') || !t.do(c)) // back to the last world, and then the same again with one container more for Earth
      check('containers', v.containers === Number(x[0]) && t.view.stop!.world.name === x[1] && ['home container', ...commands.slice(leave)].every((c) => t.do(c)) && t.view.home.children === v.home.children + 1)
    }
    else if ((x = m(/^You sent no container from (.+?)\. One can leave from each world, sealed or with (\d+) (\w+), and each makes it (\d+) steps? better/))) check('unused', x[0] === list(v.visited.slice(1).filter((w) => !w.given).map((w) => w.name)) && of('class') < N.children && String(x.slice(1)) === String([N.container, N.needs[v.need].store, N.containerSteps]))
    else if ((x = m(/^(\w+) was struggling/))) check('weak', v.colonies.some((c) => c.name === x![0] && c.state === 'struggling') && more('worlds') === 1)
    else if (/^One crew more/.test(said)) check('crew', more('ship') === 1)
    else if ((x = m(/^People were hungry on turn (\d+)/))) check('hungry', v.log.find((l) => l.hungry)?.turn === Number(x[0]))
    else if ((x = m(/^The first chair was empty on turn (\d+), when it was “(\w+)” on Earth\./))) check('chair', String(v.home.counts.filter((c) => c.lost).map((c) => [c.turn, N.needs[v.need].words[c.step]])[0]) === String(x))
    else if (/^One strong colony more/.test(said)) check('colony', more('worlds') <= 2)
    else assert.match(said, /^Keep at least one crew aboard/)
  }
  assert.ok(advice > 100, `advice after ${advice} of 120 runs`)
  assert.ok(kinds.size > 6 && ['unused', 'containers', 'chair'].every((k) => kinds.has(k)), [...kinds].join())
})

test('the page speaks plain words: nothing from the design, and nothing that players have read wrong', () => {
  const bad = /\b(hull|hex|hexes|flaws?|flawed|idle|modules?|spare room|traits?|Cradle|Ostara|orders?|loads|claims?|rivals?)\b|\d stays? here\b(?!\.)/i
  const all = (html: string) => `${words(html)} ${[...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]).join(' ')}`
  for (const start of ['first', 'full'] as const) for (const s of states([1, 4, 9, 11, 14], start, 6)) for (const [name, html] of Object.entries(draw(s))) assert.doesNotMatch(all(html), bad, at(s, name))
  for (const html of PAGES()) assert.doesNotMatch(all(html), bad)
  const s = new Session({ seed: 1, start: 'first' })
  for (const t of tipsForTest.FIRST) assert.doesNotMatch(words(t.text({ s, v: s.view, menu: null, step: null })), bad, t.id)
})

test('no world has a sentence that an earlier one in the same run had, and nobody writes the same letter twice', () => {
  let n = 0, letters = 0
  for (let seed = 1; seed <= 90; seed++) {
    const s = new Session({ seed, start: seed % 2 ? 'first' : 'full' }), seen = new Map<string, number>() // the sentence, and the stop where it stood
    let stop = -1, text = ''
    for (const c of play(seed, s.saved.start)) {
      if (s.view.stop) {
        const here = s.view.stop.number, line = sight(s.view)
        if (here === stop) assert.ok(line === text || (s.view.stop.offer?.what === 'garden' && s.saved.commands.at(-1) === 'offer yes' && /^The old garden grows again/.test(line)), `world ${seed}: “${text}” became “${line}”`) // it shows the same as long as you are there, but for a garden that you repair
        else for (const x of line.split(/(?<=\.) /)) { assert.ok(!seen.has(x), `world ${seed}: “${x}” at stops ${seen.get(x)} and ${here}`); seen.set(x, here); n++ }
        stop = here
        text = line
      }
      s.do(c)
    }
    const mail = s.view.news.map((m) => tell(s.view, m)).filter((t) => t.who !== 'ship').map((t) => t.text)
    assert.equal(new Set(mail).size, mail.length, `world ${seed}: ${mail.sort().join(' | ')}`)
    letters += mail.length
  }
  assert.ok(n > 700 && letters > 300, `${n} sentences, ${letters} letters`)
})

test('in the next run other people write and other sentences come, and the same commands still give the same run', () => {
  /** Everything that a player reads in one run from people and about worlds, without the facts in it. */
  const read = (seed: number) => {
    const s = new Session({ seed, start: 'full' }), who = new Set<string>(), said = new Set<string>(), letters = new Map<string, string>()
    for (const c of play(seed, 'full')) {
      s.do(c)
      const v = s.view
      if (v.stop?.number) for (const x of sight(v).split(/(?<=\.) /)) said.add(x)
      for (const [i, m] of [...v.news].reverse().entries()) {
        const t = tell(v, m)
        assert.equal(letters.get(`${i}`) ?? t.text, t.text, at(s, 'a letter changes'))
        letters.set(`${i}`, t.text)
        if (typeof t.face === 'number') { who.add(WRITERS[t.face].name); for (const x of Object.values(WRITERS[t.face])) if (t.text.includes(x)) said.add(x) }
        else if (t.face) said.add(t.text.replace(/^[^.]* (is|are) here\. /, ''))
      }
    }
    said.add(lastLetter(s.view))
    return { who, said, s }
  }
  const both = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length
  let all = 0, again = 0, without = 0
  for (const seed of range(1, 18)) {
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
  assert.ok(again < all / 50 && without > all / 10, `${again} of ${all} sentences come again, and ${without} if nobody remembers`)
})

test('the words and the picture of a world agree: hot, cold or mild', () => {
  const HOT = /noon the stones|air over a fire|melted prints/, COLD = /nine days|falls down as snow|freeze shut|Under the ice/, MILD = /rains every evening|full of sky|open a window|Something like grass/
  let hot = 0, cold = 0
  for (let seed = 1; seed <= 60; seed++) {
    const s = new Session({ seed, start: 'full' })
    for (const c of play(seed, 'full', PLAN)) {
      const st = s.view.stop
      if (st?.number) {
        const line = sight(s.view), { ground, fog } = lookOf(seed, st.world.name, st.world.traits)
        if (['scorched', 'desert'].includes(ground) && st.world.traits[3]) { hot++; assert.doesNotMatch(line, COLD, `${ground}: ${line}`); assert.doesNotMatch(line, MILD) }
        else if (['ice', 'taiga'].includes(ground)) { cold++; assert.doesNotMatch(line, HOT, `${ground}: ${line}`); assert.doesNotMatch(line, MILD) }
        else assert.doesNotMatch(line, new RegExp(`${HOT.source}|${COLD.source}`), `${ground}: ${line}`)
        assert.equal(fog[3] > 0, st.world.traits[0], 'bad air can be seen')
      }
      s.do(c)
    }
  }
  assert.ok(hot > 40 && cold > 40, `${hot} hot, ${cold} cold`)
})

test('what a new room costs is always on the page, and every place for one is there while nobody builds', () => {
  let poor = 0, rich = 0, busy = 0
  for (const start of ['first', 'full'] as const) for (const s of states(range(1, 10), start, 2)) {
    const v = s.view, d = { top: top(s), hexes: hexes(s, place, null, null), flight: v.stop || v.over ? '' : now(s, ui()) }, job = v.extra ?? v.hexes.find((h) => h.job)
    if (v.over) continue
    const costs = [...v.hexes.filter((h) => !h.module && !h.job), ...s.rim()].map((h) => s.options(h.q, h.r).filter((o) => o.what !== 'hull').map((o) => o.cost)), empty = v.hexes.some((h) => !h.module && !h.job)
    if (costs.flat().length) assert.ok(words(d.top).includes(`a room: ${Math.min(...costs.flat())}`), at(s, 'top'))
    const places = [...d.hexes.matchAll(/class="hex rim ([a-z]*)/g)]
    if (job) { busy++; assert.equal(places.length, 0, at(s, 'nobody can build now')); assert.match(tipOf(s, 'materials'), /busy until turn \d+/) }
    else {
      assert.ok(places.length > 0 || v.hexes.length >= N.maxHull, at(s, 'hexes'))
      if (s.can.build) rich++
      else { poor++; assert.ok(places.every((p) => p[1] === 'poor')); if (!v.stop) assert.match(words(d.flight), /A new room with something in it costs \d+ materials, and you have \d+/) }
      const outside = s.rim()[0]
      if (outside && s.room.outside) assert.ok(words(tipOf(s, `${outside.q},${outside.r}`)).includes(`with something in it ${s.room.outside}. You have`))
      if (empty) assert.ok(s.room.inside! <= s.room.outside!)
    }
  }
  assert.ok(poor > 20 && rich > 20 && busy > 20, `${poor} poor, ${rich} rich, ${busy} busy`)
})

test('the guide points only at things that are on the page', () => {
  const page = file('index.html'), ids = new Set([...page.matchAll(/id="([^"]+)"/g)].map((m) => m[1])), missed = new Set<string>()
  for (const s of states([1, 2], 'first', 3)) for (const html of Object.values(draw(s))) for (const m of html.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1])
  const s = new Session({ seed: 1, start: 'first' }), c = { s, v: s.view, menu: null, step: null }
  for (const t of [...tipsForTest.FIRST, ...tipsForTest.LATER]) for (const q of t.at(c)) for (const m of q.matchAll(/#([a-z-]+)(?!\w*undefined)/g)) if (!ids.has(m[1]) && !m[1].startsWith('colony-')) missed.add(`${t.id}: ${q}`)
  assert.deepEqual([...missed], [])
  assert.equal(new Guide(true).tip(c)?.id, 'class')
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
  assert.equal(rebind('undo', '1'), false, 'numbers open the questions')
  assert.equal(new Set(Object.values(settings.keys)).size, Object.keys(ACTIONS).length)
  firstKeys()
  assert.equal(letterOf({ key: 'а', code: 'KeyF' }), 'f') // a Russian letter
  assert.equal(letterOf({ key: '&', code: 'Digit1' }), '1') // a French number row
  assert.equal(letterOf({ key: 'z', code: 'KeyY' }), 'z') // a German Z is a Z
  for (const a of Object.keys(ACTIONS) as Action[]) assert.equal(actionOf(settings.keys[a]), a)
})

test('menus: never deeper than the limit, one first choice on every page, and always a way back', () => {
  const s = new Session({ seed: 1, start: 'first' }), v = s.view
  const PAGES: Record<string, string> = { title: title(true, v), menu: menu(v), ask: ask(v, true), help: howToPlay(), rules: rules('first'), settings: settingsPage(false, false), keys: keysPage(null), end: endOfRun(new Session({ seed: 1, start: 'first', commands: play(1, 'first') }).view) }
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
  const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const light = (rgb: number[]) => rgb.map((n) => n / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a: number[], b: number[]) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const BACKS = ['back', 'panel', 'deep', 'raised'], most = limit('Contrast of words'), low = limit('Contrast of words', 2)
  for (const back of BACKS) {
    for (const x of ['text', 'soft', 'warm', 'good', 'bad', 'world']) assert.ok(contrast(parts(color[x]), parts(color[back])) >= most, `${x} on ${back}: ${contrast(parts(color[x]), parts(color[back])).toFixed(1)}`)
    assert.ok(contrast(parts(color.off), parts(color[back])) >= low, `a button that cannot be pressed, on ${back}`)
  }
  for (const [, rule, , x] of css.matchAll(/([^{}]*)\{([^{}]*?[;{ ]|)color: (#[0-9a-f]{6})/g)) if (!/#coach|\.icon|button\.main|#fly\.busy|button:disabled|\.stars i/.test(rule)) for (const back of BACKS) assert.ok(contrast(parts(x), parts(color[back])) >= most, `${rule.trim()} on ${back}: ${contrast(parts(x), parts(color[back])).toFixed(1)}`)
  // the names of rooms and other labels lie on a dark plate over a picture. The worst picture is a white one
  for (const plate of ['.lab', '.tag', '.five li']) {
    const [r, g, b, a] = css.match(new RegExp(`${plate.replace('.', '\\.')} \\{[^}]*background: rgb\\((\\d+) (\\d+) (\\d+) / (\\.\\d+)\\)`))!.slice(1).map(Number)
    assert.ok(contrast(parts(color.text), [r, g, b].map((n) => n * a + 255 * (1 - a))) >= most, `${plate} on a white picture`)
  }
  const small = Number(css.match(/--small: ([\d.]+)rem/)![1]), [least, high, wide, big] = css.match(/clamp\(([\d.]+)px, min\(100vh \/ ([\d.]+), 100vw \/ ([\d.]+)\), ([\d.]+)px\)/)!.slice(1).map(Number)
  const rem = (width: number, height: number) => Math.min(big, Math.max(least, Math.min(height / high, width / wide)))
  assert.ok(small * rem(1920, 1080) >= limit('Smallest words'))
  assert.match(css, /#body \{[^}]*overflow: auto[^}]*grid-auto-rows: max-content/, 'a part that is too long scrolls. Without this line it would be cut off')
  const largest = Math.max(...TEXT.map(([, n]) => n)), width = limit('Smallest window'), height = limit('Smallest window', 1), game = css.match(/#game \{[^}]*\}/)![0]
  assert.equal(largest * 100, limit('Largest text'))
  for (const [side, room] of [['min-width', width], ['min-height', height]] as const) assert.ok(Number(game.match(new RegExp(`${side}: ([\\d.]+)rem`))![1]) * rem(width, height) * largest <= room, `the page would scroll in the smallest window with the largest text: ${side}`)
  for (const [rule, size] of css.matchAll(/[^{}]*\{[^{}]*?(?:font-size:|font: (?:\d+ )?)\s*([\d.]+)rem[^{}]*\}/g)) assert.ok(Number(size) >= small || /kbd/.test(rule.split('{')[0]), rule.trim().slice(0, 90))
})
