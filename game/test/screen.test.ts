/** The page and the rules agree: every part of the page is whole, every button is a command that the rules accept, and every number is theirs. test/page.ts draws the page without a browser. */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { PLAN, PLANS } from '../play/player.ts'
import { N, type Module } from '../src/rules/numbers.ts'
import { act, BUILDABLE, deadly, Refusal, replay, STORES, type Store } from '../src/rules/run.ts'
import type { View } from '../src/rules/view.ts'
import { OFFERS, TRAITS } from '../src/rules/world.ts'
import { ROOMS, sheet as roomSheet } from '../src/screen/art.ts'
import { howToPlay } from '../src/screen/howto.ts'
import { GROUNDS } from '../src/screen/looks.ts'
import { ask, classPage, endOfRun, keysPage, menu, rules, settingsPage, title } from '../src/screen/pages.ts'
import { colonies, dialOf, earth, flightOf, goals, hexes, leads, letters, map, missing, nextStep, shortOf, SHOTS, stepsOf, tipOf, tools, top, tree, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { actionOf, ACTIONS, firstKeys, letterOf, load, PACE, rebind, settings, TEXT, type Action } from '../src/screen/settings.ts'
import { cap, children, crews, improvementLine, lostNames, shortage, SIDES, stepName, steps, SUN, supplies, turns } from '../src/text/words.ts'
import { cssRules } from './dom.ts'
import { at, broken, buttonsOf, chartOf, draw, file, FORBIDDEN, later, Later, limit, lostShip, minus, none, number, opened, PAGES, place, places, play, press, range, ready, sheet, speech, STARTS, states, tips, ui, words } from './page.ts'

// ================================================================================================ every part of the page
/** All parts of the page at many moments of some runs. To draw them takes the longest, so three tests share them. */
const moments: { where: string; parts: Record<string, string> }[] = []
function drawn() {
  if (!moments.length) for (const [seeds, start] of [[[4, 6, 13], 'first'], [[1, 9, 11, 14, 20], 'full']] as const) for (const s of states([...seeds], start, 13)) moments.push({ where: at(s), parts: draw(s, true) })
  return moments
}
test('every part of the page can be drawn in every state of a run, and is whole', () => {
  let n = 0
  for (const { where, parts } of drawn()) for (const [name, html] of Object.entries(parts)) {
    assert.doesNotMatch(html, /undefined|NaN|\[object|>null<|Infinity/, name + where)
    assert.equal(broken(html), null, name + where)
    n++
  }
  for (const [name, html] of Object.entries(PAGES())) { assert.equal(broken(html), null, name); assert.doesNotMatch(html, /undefined|NaN|\[object/, name) }
  assert.ok(n > 5000, `${n} parts`)
})

test('the page speaks plain words: nothing from the design, a sun is never a star, Earth is never home, and a room is never a module', () => {
  const wrong = new Map<string, string>(), read = new Set<string>()
  const look = (text: string, where: string) => { if (read.has(text)) return; read.add(text); for (const re of FORBIDDEN) { const m = re.exec(text), key = m?.[0].toLowerCase(); if (key && !wrong.has(key)) wrong.set(key, `“${text.slice(Math.max(0, m!.index - 40), m!.index + 50)}” ${where}`) } }
  for (const { where, parts } of drawn()) for (const [name, html] of Object.entries(parts)) look(speech(html), name + where)
  for (const [name, html] of Object.entries(PAGES())) look(speech(html), name)
  for (const m of file('index.html').matchAll(/aria-label="([^"]*)"|<h2[^>]*>([^<]*)</g)) look(m[1] ?? m[2], 'index.html')
  assert.deepEqual([...wrong.values()], [])
})

test('every link of a page has its answer, and every picture is there', () => {
  const main = file('src/screen/main.ts'), go = new Set<string>(), art = new Set<string>(), start = new Set<string>()
  const look = (html: string) => {
    for (const m of html.matchAll(/data-go="([^"]*)"/g)) go.add(m[1])
    for (const m of html.matchAll(/data-start="([^"]*)"/g)) start.add(m[1])
    for (const m of html.matchAll(/data-art="([^"]*)"/g)) art.add(m[1])
  }
  for (const { parts } of drawn()) Object.values(parts).forEach(look)
  Object.values(PAGES()).forEach(look)
  look(file('index.html'))
  for (const x of go) assert.ok(main.includes(`case '${x}'`), `nothing answers data-go="${x}"`)
  assert.deepEqual([...start].sort(), ['first', 'full', 'guide'])
  const there = (name: string) => existsSync(new URL(`../public/art/${name}.webp`, import.meta.url)), shaders = file('src/screen/space-shaders.ts')
  const files = (x: string): string[] => {
    const [kind, name = ''] = x.split(':')
    if (kind === 'ball') return []
    if (kind === 'sun') { assert.ok(shaders.includes(name) && name in N.suns, `nobody draws the sun ${name}`); return [] }
    if (kind === 'room') { assert.ok((ROOMS as readonly string[]).includes(name), `no room looks like ${name}`); return [roomSheet(name as (typeof ROOMS)[number]).key] }
    return kind === 'class' ? ['class_full', 'class_empty', 'class_d'] : kind === 'home' ? ['land_earth', 'land_earth_d'] : name ? [`${kind}_${name}`, `${kind}_${name}_d`] : [kind, `${kind}_d`]
  }
  for (const x of [...art, 'key', 'end', 'home', 'class', ...OFFERS.map((o) => `offer:${o}`), ...GROUNDS.map((g) => `land:${g}`), ...ROOMS.map((r) => `room:${r}`)]) for (const f of files(x)) assert.ok(there(f), `${x} needs ${f}.webp`)
  for (const g of GROUNDS) assert.ok(there(`map_${g}`), g)
  for (const from of ['src/screen/style.css', 'src/screen/art.ts', 'src/screen/howto.ts']) for (const [, f] of file(from).matchAll(/url\(\/?art\/([a-z_]+)\.webp\)/g)) assert.ok(there(f), `${from} needs ${f}.webp`)
  assert.ok(art.size > 60 && go.size > 25, `${art.size} pictures, ${go.size} links`)
})

// ================================================================================================ the ring of five
test('always the same five questions with the same numbers. One that does not exist here is off and says why, and every other one can be opened', () => {
  const flaws = new Set<number>(), gone = new Set<string>()
  for (const s of states(range(100, 115), 'first', 9)) if (s.view.stop) {
    flaws.add(s.view.stop.world.traits.filter(Boolean).length)
    assert.deepEqual(stepsOf(s).map((x) => x.id), ['offer', 'load', 'stay', 'send', 'next'])
    for (const [i, x] of stepsOf(s).entries()) {
      const b = buttonsOf(dialOf(s, false, ui({ step: x.id }))).find((y) => y.id === `step-${x.id}`)!
      assert.equal(Number(b.inner.match(/<kbd>(\d)<\/kbd>/)?.[1]), i + 1, x.id)
      assert.equal(b.off, !!x.no, at(s, x.id))
      assert.equal(!!sheet(s, { step: x.id }), !x.no, at(s, `${x.id}: a question that does not exist opens nothing`))
      if (x.no) { gone.add(x.id); assert.ok(tipOf(s, `step-of ${x.id}`).includes(x.no), at(s, x.id)) }
    }
  }
  assert.ok([0, 1, 2, 3, 4].every((n) => flaws.has(n)), `worlds with ${[...flaws].sort()} dangers`)
  assert.deepEqual([...gone].sort(), ['next', 'offer', 'send', 'stay'], 'what Earth and the last world do not have')
})

test('a ✓ on the ring means that something was done there, and a ● that the ship cannot fly before it', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const s of states(range(1, 6), start, 2)) {
    const v = s.view, st = v.stop
    if (!st) continue
    const all = buttonsOf(dialOf(s, false, ui())).filter((b) => b.id?.startsWith('step-')), has = (sign: string) => all.filter((b) => b.inner.includes(`>${sign}</i>`)).map((b) => b.id!.slice(5)), ticks = has('✓'), must = has('●')
    const here = s.saved.commands.slice(s.saved.commands.lastIndexOf('end') + 1), did = (verb: string) => here.some((c) => c.startsWith(verb))
    assert.equal(ticks.includes('offer'), !!st.offer?.answer, at(s, 'offer'))
    assert.equal(ticks.includes('next'), st.route !== null, at(s, 'next'))
    if (ticks.includes('load')) assert.ok((st.loads < st.allLoads || !st.allLoads) && (!st.loads || v.stored >= v.capacity), at(s, 'load'))
    if (ticks.includes('stay')) assert.ok(st.colony, at(s, 'stay'))
    const more = (all: string[]) => all.some((c) => typeof s.after(c) !== 'string'), left = more(['home hold', 'home container', ...v.colonies.flatMap((c) => [...['container', ...STORES].map((x) => `help ${c.id} ${x}`), ...(c.ask.hurried ? [] : [`ask ${c.id}`])])]), hurry = more(v.colonies.filter((c) => c.ask.hurried).map((c) => `ask ${c.id}`))
    if (ticks.includes('send')) assert.ok(st.send.given.length && !left, at(s, 'send: a ✓, and something is left'))
    else if (st.send.given.length && !left && !hurry) assert.fail(at(s, 'send: nothing is left there, and no ✓'))
    if (st.number && (left || !hurry)) assert.equal(stepsOf(s).find((x) => x.id === 'send')!.idle, !left, at(s, 'send: the bright button passes by only if nothing can be done there'))
    if (did('leave')) assert.ok(ticks.includes('stay'), at(s, 'people were left, and there is no ✓'))
    const needs = [st.offer?.asks && 'offer', st.next && st.route === null && 'next'].filter(Boolean)
    assert.deepEqual(must, needs, at(s, 'what must be done'))
    assert.equal(typeof tryEnd(s) === 'string', must.length > 0, at(s, 'the rules agree'))
    for (const x of [...ticks, ...must.map((y) => `must ${y}`)]) seen[x] = (seen[x] ?? 0) + 1
  }
  assert.ok(['offer', 'load', 'stay', 'send', 'next', 'must offer', 'must next'].every((x) => seen[x] > 20), JSON.stringify(seen))
})
/** Would the rules let the ship fly now? null, or why not. */
function tryEnd(s: Session): string | null { const { seed, start, commands } = s.saved, run = replay(seed, start, commands); try { act(run, 'end'); return null } catch (e) { return (e as Error).message } }

test('in a flight the ring shows five things that you can do, and one is bright only if the rules let you do it', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const s of states(range(1, 8), start, 4)) {
    const v = s.view
    if (v.stop || v.over) continue
    const dial = dialOf(s, false, ui()), side = s.passed[v.visited.length]?.side
    assert.deepEqual([dial.split('class="way on"').length - 1, dial.split('class="way ').length - 1], [v.flight!.of - v.flight!.left, v.flight!.of], at(s, 'the way that is done, and all of it'))
    if (v.flight!.world && side !== undefined) assert.match(words(tipOf(s, `world ${v.visited.length}-${side}`)), /You fly past it\./, at(s))
    const run = () => { const { seed, start, commands } = s.saved; return replay(seed, start, commands) }, can = (...all: string[]) => all.some((c) => { try { act(run(), c); return true } catch { return false } })
    const is: Record<string, boolean> = {
      build: can(...places(s).flatMap((k) => BUILDABLE.filter(() => !v.hexes.some((h) => `${h.q},${h.r}` === k && h.module)).map((m) => `build ${k} ${m}`))), crew: can(...v.hexes.map((h) => `crew ${h.q},${h.r} on`)), open: v.containers > 0,
      ask: v.colonies.some((c) => c.ready && can(`ask ${c.id}`)), learn: can(...N.tree.map((x) => `improve ${x.key}`)),
    }, all = buttonsOf(dialOf(s, false, ui())).filter((b) => b.id?.startsWith('can-'))
    assert.deepEqual(all.map((b) => b.id), ['can-build', 'can-crew', 'can-open', 'can-ask', 'can-learn'])
    for (const [i, x] of flightOf(s).entries()) {
      assert.equal(/class="can"/.test(all[i].tag), is[x.id], at(s, x.id))
      assert.equal(Number(all[i].inner.match(/<kbd>(\d)/)?.[1]), i + 1)
      assert.ok(x.tip.length > 10, at(s, x.id))
      seen[`${x.id} ${is[x.id]}`] = (seen[`${x.id} ${is[x.id]}`] ?? 0) + 1
    }
  }
  assert.ok(Object.keys(seen).length === 10 && Object.values(seen).every((n) => n > 2), JSON.stringify(seen))
})

test('the bright button leads through every question once, and then it flies. Its words name what it does', () => {
  let flights = 0
  const names: Record<Step, string> = { offer: 'the offer', load: 'supplies', stay: 'who stays?', send: 'send help', next: 'pick a world' }
  for (const start of STARTS) for (const s of states(range(7, 13), start, 1e9)) {
    if (!s.view.stop || (s.saved.commands.length && s.saved.commands.at(-1) !== 'end')) continue
    const t = press(s), answers: Record<string, string[]> = { offer: ['offer yes', 'offer no'], next: ['route left'] }, open = opened(t).filter((id) => !stepsOf(t).find((x) => x.id === id)!.done), idle = stepsOf(t).filter((x) => x.idle).map((x) => x.id), shown: Step[] = []
    let step: Step | null = nextStep(t)
    for (let i = 0; ; i++) {
      assert.ok(i < 14, at(t, 'it goes round in circles'))
      if (step) t.looked.add(step)
      if (step && shown.at(-1) !== step) shown.push(step)
      const next = leads(t, step), html = dialOf(t, false, ui({ step })), all = buttonsOf(html), fly = all.filter((b) => b.id === 'fly'), says = words(html.match(/<p id="says">(.*?)<\/p>/)![1]), bright = /class="main/.test(fly[0].tag)
      assert.equal(fly.length, 1)
      assert.equal(all.find((b) => b.id === 'end')!.off, missing(t).length > 0, at(t, 'one turn'))
      if (!next) { const w = t.view.stop!.next?.[t.view.stop!.route!]; assert.equal(says, w ? `Fly to ${w.name}` : 'Fly to the edge', at(t)); assert.ok(bright && !missing(t).length); break }
      if (next !== step) { assert.equal(says, `Next: ${names[next]}`, at(t)); assert.ok(bright); step = next; continue }
      assert.equal(says, step === 'offer' ? 'Answer the offer' : 'Pick a world', at(t, 'the choice is open already'))
      assert.ok(!bright, 'so nothing is brighter than the choice')
      assert.ok(answers[step!].some((c) => t.do(c)), at(t, step!))
      if (step === 'offer') step = nextStep(t)
    }
    const done = stepsOf(t).filter((x) => x.done).map((x) => x.id) // the hungry village is a colony at once, so nobody has to stay there
    assert.deepEqual(open.filter((id) => !shown.includes(id) && !done.includes(id) && !idle.includes(id)), [], at(t, `shown: ${shown}`))
    assert.equal(new Set(shown).size, shown.length, `no question comes twice: ${shown}`)
    flights++
  }
  assert.ok(flights > 60, `${flights} flights`)
})

test('the bright button leads to "Send" when a child will be lost and something there could still help', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 10), start, 8)) {
    const { commands } = s.saved
    if (!s.view.stop?.number || commands.slice(commands.lastIndexOf('end')).some((c) => /^(home|ask|help)/.test(c))) continue // whoever has done something there has seen it
    const t = ready(s), lost = (x: View | string) => (typeof x === 'string' ? 99 : x.home.ahead!.lost), helps = ['home hold', 'home container', ...t.view.colonies.map((c) => `ask ${c.id}`)].filter((c) => lost(t.after(c)) < t.view.home.ahead!.lost)
    if (!helps.length) continue
    all++
    let step: Step | null = t.view.stop!.last ? nextStep(t) : 'next'
    for (let i = 0; i < 9 && step && step !== 'send'; i++) { t.looked.add(step); step = leads(t, step) } // follow the button, until it flies
    if (!step) wrong.push(`${at(s)}: ${t.view.home.ahead!.lost} will be lost, and “${helps.join('” or “')}” would help, but it leads past “Send”`)
  }
  none(wrong, all)
  assert.ok(all > 30, `${all} times`)
})

test('what stands next to the bright button before a flight is what you would really leave behind', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const plan of [undefined, { ...PLAN, ask: 'never' as const }]) for (const s of states(range(1, 5), start, 3, plan)) {
    const v = s.view, st = v.stop
    if (!st || missing(s).length) continue
    for (const x of ['offer', 'load', 'stay', 'send', 'next']) s.looked.add(x)
    const html = dialOf(s, false, ui()), note = words(html.match(/<p class="note"[^>]*>(.*?)<\/p>/)![1]), left = note.match(/^Not used: (.*)\.$/)?.[1].split(', ') ?? []
    if (!/Fly to/.test(html)) continue
    s.looked.clear()
    const can = (...all: string[]) => all.some((c) => typeof s.after(c) !== 'string')
    if (shortage(v)) { assert.match(note, /^(Food|Energy) ends/, at(s)); continue }
    assert.equal(left.includes(supplies(st.loads)), can('load food'), at(s, `supplies: ${note}`))
    assert.equal(left.includes('your container'), can('home hold', 'home container', ...v.colonies.flatMap((c) => ['container', ...STORES].map((x) => `help ${c.id} ${x}`))), at(s, `container: ${note}`))
    assert.equal(left.includes('a delivery that is ready'), v.colonies.some((c) => c.ready && !c.ask.problem), at(s, `delivery: ${note}`))
    for (const x of left.length ? left : ['nothing']) seen[x.replace(/\d+/, 'n').replace('supply', 'supplies')] = (seen[x.replace(/\d+/, 'n').replace('supply', 'supplies')] ?? 0) + 1
  }
  assert.ok(['n supplies', 'your container', 'a delivery that is ready', 'nothing'].every((x) => seen[x] > 3), JSON.stringify(seen))
})

// ================================================================================================ the page and the rules
/** Every command that somebody could think of now, whether it makes sense or not. */
function thinkable(s: Session): string[] {
  const v = s.view, all = places(s)
  return [
    ...all.flatMap((k) => [...[...BUILDABLE, 'hull'].map((m) => `build ${k} ${m}`), `crew ${k} on`, `crew ${k} off`]), ...STORES.flatMap((x) => [`load ${x}`, `open ${x}`, `drop ${x} ${Math.min(N.load, v.stores[x])}`]),
    ...range(1, v.crews).map((n) => `leave ${n}`), 'home hold', 'home container', ...v.colonies.flatMap((c) => [`ask ${c.id}`, ...[...STORES, 'container'].map((x) => `help ${c.id} ${x}`)]), ...N.tree.map((x) => `improve ${x.key}`), 'offer yes', 'offer no', 'route left', 'route right',
  ]
}
/** Why the page says that this button is off, in the words that a player finds next to it. */
const REASON: Record<string, (s: Session, no: string, near: string) => boolean> = {
  build: (s, no, near) => (/busy|one thing at a time/.test(no) ? /One room at a time/.test(near) && near.includes(`until turn ${(s.view.extra ?? s.view.hexes.find((h) => h.job)!.job!).done}`) : /^That costs/.test(no) && near.includes(`You have ${s.view.stores.materials} material`)),
  crew: (_, no, near) => /Every crew has work/.test(no) && near.includes(no),
  load: (_, no, near) => /storage is full/.test(no) ? /The storage is full/.test(near) : /Nothing is left/.test(near),
  drop: (_, no, near) => /Say how much/.test(no) && /−0/.test(near),
  open: (_, no, near) => /storage is full/.test(no) && /\b0 places free/.test(near),
  leave: (s, _, near) => near.includes(`At least ${N.mustStay} crew must stay aboard`) && s.view.crews <= N.mustStay,
  home: (s, no, near) => near.includes(s.view.stop!.send.left ? no : 'All that may leave is on its way'),
  ask: () => false, // it is never off: it is there or not
  help: (_, no, near) => /^This takes/.test(no) && near.includes('with a container of this world') && near.includes(`−${N.container}`),
  improve: (s, no, near) => (/knowledge/.test(no) && /knowledge missing/.test(near)) || (near.includes(no) && s.view.tree.some((x) => x.problem === no)),
  offer: (_, no, near) => near.includes(no) || /^You have answered/.test(no),
  route: () => false,
}
test('every button that can be pressed is a command that the rules accept, every command that they accept has its button, and a button that is off says why', () => {
  const seen: Record<string, number> = {}, wrong: string[] = []
  let all = 0
  for (const start of STARTS) for (const s of states(start === 'first' ? [4, 5, 6, 13] : [1, 9, 20, 34], start, 16)) {
    if (s.view.over) continue
    const { seed, commands } = s.saved, on = new Set<string>(), off = new Map<string, string>()
    for (const html of Object.values(draw(s))) for (const b of buttonsOf(html)) if (b.do) { if (b.off) off.set(b.do, `${speech(html)} ${tips(b.tag).map((t) => words(tipOf(s, t))).join(' ')}`); else on.add(b.do) }
    let run = replay(seed, start, commands)
    for (const c of new Set([...thinkable(s), ...on, ...off.keys()])) {
      let no = ''
      try { act(run, c); run = replay(seed, start, commands) } catch (e) { assert.ok(e instanceof Refusal, c); no = e.message }
      const [verb] = c.split(' '), key = `${verb} ${no ? 'off' : 'on'}`
      all++
      if (!no && !on.has(c)) wrong.push(`${at(s, c)}: the rules accept it, and there is no button for it`)
      else if (no && on.has(c)) wrong.push(`${at(s, c)}: the button can be pressed, but “${no}”`)
      else if (no && off.has(c) && !REASON[verb](s, no, off.get(c)!)) wrong.push(`${at(s, c)}: nothing next to it says “${no}”`)
      if (!no || off.has(c)) seen[key] = (seen[key] ?? 0) + 1
    }
  }
  none(wrong, all)
  for (const x of ['build', 'crew', 'load', 'drop', 'open', 'leave', 'home', 'ask', 'help', 'improve', 'offer', 'route']) assert.ok(seen[`${x} on`] > 1, `${x}: ${JSON.stringify(seen)}`)
  for (const x of ['build', 'crew', 'load', 'home', 'improve', 'offer', 'help']) assert.ok(seen[`${x} off`] > 1, `${x}: ${JSON.stringify(seen)}`)
})

test('while the ship flies, and after the end, no button changes anything', () => {
  for (const s of states(range(1, 4), 'full', 5)) {
    for (const b of buttonsOf(dialOf(s, true, ui()))) assert.ok(b.off || b.id === 'fly' || b.id?.startsWith('step-') || b.id?.startsWith('can-'), at(s, b.says))
    if (!s.view.over) continue
    const parts = [hexes(s, place, null, null), dialOf(s, false, ui()), earth(s.view), goals(s.view), letters(s, ui()), colonies(s, ui({ colony: 1 })), ...SHOTS.map((x) => map(s, chartOf(s, x)))]
    for (const html of parts) for (const b of buttonsOf(html)) assert.ok(b.off || !b.do, at(s, `${b.do}: ${b.says}`))
    assert.equal(sheet(s, { step: 'load' }) + sheet(s, { menu: 'food' }) + sheet(s, { menu: '0,0' }), '', at(s, 'nothing opens any more'))
    assert.ok([...top(s).matchAll(/<div class="wing" inert>/g)].length === 2)
  }
})

test('what a button says is what happens', () => {
  const seen: Record<string, number> = {}, last = (v: View) => v.home.flying.at(-1)!
  for (const start of STARTS) for (const s of states(start === 'first' ? [1, 2, 3, 6, 13] : [1, 9, 11, 14, 17, 20], start, 6)) {
    const v = s.view, tried = new Set<string>()
    if (v.over) continue
    const parts = [...opened(s).map((step) => sheet(s, { step })), ...v.colonies.map((c) => sheet(s, v.stop ? { step: 'send', colony: c.id } : { menu: 'people', colony: c.id })), sheet(s, { menu: 'hold' }), ...v.hexes.map((h) => sheet(s, { menu: `${h.q},${h.r}` })), ...v.tree.filter((x) => !x.problem).map((x) => tree(s, x.key))]
    for (const html of parts) for (const { do: command, off, says: said, tag } of buttonsOf(html)) {
      if (!command || off || tried.has(command)) continue
      tried.add(command)
      const [verb, a, b] = command.split(' '), where = at(s, `${command} (${said})`), t = later(s, command), is = t.view, count = (re: RegExp) => number(said, re)
      seen[verb] = (seen[verb] ?? 0) + 1
      if (verb === 'offer') {
        const o = v.stop!.offer!
        assert.equal(is.crews - v.crews, count(/([+−]\d+) crews?/), where)
        assert.equal(is.containers - v.containers, count(/([+−]\d+) containers?/), where)
        assert.equal(is.stop!.loads - v.stop!.loads, count(/([+−]\d+) suppl/), where)
        assert.equal(is.stores.materials - v.stores.materials, count(/([+−]\d+) materials/), where)
        assert.equal(is.stores.energy - v.stores.energy, Math.min(count(/([+−]\d+) energy/), v.capacity - v.stored), where)
        assert.equal(is.knowledge.have - v.knowledge.have, count(/([+−]\d+) knowledge/), where)
        assert.equal(is.engines.turns - v.engines.turns, count(/every flight (\d+) turns? shorter/), where)
        assert.ok(o.what === 'garden' ? is.sides.worlds.count >= v.sides.worlds.count : is.sides.worlds.count - v.sides.worlds.count === count(/([+−]\d+) points?/), where)
        assert.equal(is.home.flying.length > v.home.flying.length ? o.steps : 0, count(/(\d+) steps? better/), where)
        assert.equal(/can store no more/.test(said), is.home.flying.length > v.home.flying.length && o.steps < last(is).steps, where)
        if (/✕ less/.test(said)) {
          const better = TRAITS.filter((_, i) => v.stop!.world.traits[i] && !is.stop!.world.traits[i])
          assert.ok(better.length > 0 && better.length <= N.offers.garden.flaws && deadly(is.stop!.world.traits).length === deadly(v.stop!.world.traits).length - better.length, where)
          assert.ok(better.every((x) => words(html).includes(x)), `${where}: ${better} in ${words(html)}`)
        }
      } else if (verb === 'home' || verb === 'ask') {
        const counts = verb === 'ask' ? v.colonies[Number(a) - 1].ask.counts : v.stop!.send.counts
        assert.equal(counts, count(/(\d+) steps?/), where)
        if (verb === 'ask' || !v.stop!.next?.some((x) => x.hole)) assert.equal(last(is).arrives, count(/on turn (\d+)/), where) // before a black hole: see the next test
        assert.equal(/can store no more/.test(said), counts < last(is).steps, where)
        if (verb === 'ask') {
          const was = v.colonies[Number(a) - 1], c = is.colonies[Number(a) - 1]
          assert.equal(/^Hurry them/.test(said), !was.ready, where)
          assert.equal(/will struggle for good/.test(said), c.state !== was.state && c.state === 'struggling', where)
          if (/will struggle/.test(said)) assert.equal(v.sides.worlds.count - is.sides.worlds.count, count(/(\d+) points? less/), where)
          assert.equal(/be their end/.test(said), c.state === 'dead', where)
        }
      } else if (verb === 'leave') {
        assert.equal(v.crews - is.crews, count(/Leave (\d+)/), where)
        const facts = words(html.match(/<ul class="facts">.*?<\/ul>/s)?.[0] ?? ''), c = is.colonies.find((x) => x.here)!
        if (v.stop!.colony) continue // people live here already: then the page shows them, until the player thinks of more
        assert.match(facts, c.state === 'strong' ? /A strong colony/ : c.state === 'struggling' ? /A struggling colony/ : /Nobody would live/, where)
        assert.equal(number(facts, /([+−]\d+) points?/), is.sides.worlds.count - v.sides.worlds.count, `${where}: ${facts}`)
        assert.ok(facts.includes(`${crews(is.crews)} ${is.crews === 1 ? 'stays' : 'stay'} aboard`), `${where}: ${facts}`)
        if (/not ready before you reach the edge/.test(facts)) assert.ok(later(t).end().colonies.find((x) => x.id === c.id)!.readyIn, `${where}: ${facts}`)
        else if (c.readyIn) assert.ok(facts.includes(`In ${turns(c.readyIn)} they can send Earth ${steps(c.ask.steps)}`), `${where}: ${facts}`)
      } else if (verb === 'help') {
        const had = (x: View) => (b === 'container' ? x.containers : x.stores[b as Store]), c = is.colonies[Number(a) - 1]
        assert.equal(had(is) - had(v), count(/(−\d+)/), where)
        assert.deepEqual([c.state, is.stop!.send.given.at(-1)], ['strong', c.name], where)
        assert.equal(is.sides.worlds.count - v.sides.worlds.count, number(words(html), /with a container of this world: (\+\d+) point/), where)
      } else if (verb === 'load' || verb === 'open') assert.equal(is.stores[a as Store] - v.stores[a as Store], count(/(\+\d+)/), where)
      else if (verb === 'drop') assert.equal(is.stores[a as Store] - v.stores[a as Store], count(/(−\d+)/), where)
      else if (verb === 'improve') {
        const x = v.tree.find((y) => y.key === a)!
        assert.deepEqual([v.knowledge.have - is.knowledge.have, is.levels[x.room]], [count(/for (\d+) knowledge/), x.level], where)
      } else if (verb === 'crew') {
        const m = said.match(/([+−]\d+) (food|energy|knowledge) a turn(?!,? from now)/), now = /at once|At once/.test(said), of = (x: View) => (m?.[2] === 'knowledge' ? x.knowledge.each : x.year[m?.[2] as 'food'])
        if (now && m && v.levels.homes !== 'b' && !v.year.dark.length && !is.year.dark.length) assert.equal(of(is) - of(v), minus(m[1]), where)
        if (/makes nothing/.test(said)) assert.deepEqual([is.year.made, is.knowledge.each], [v.year.made, v.knowledge.each], where)
        assert.equal(is.idle - v.idle, b === 'off' ? 1 : -1, where)
      } else if (verb === 'route') {
        const i = a === 'right' ? 1 : 0, w = v.stop!.next![i]
        assert.ok(said.startsWith(w.name) && is.stop!.route === i, where)
        assert.equal(/aria-pressed="true"/.test(tag), v.stop!.route === i, where)
      } else if (verb === 'build') {
        const o = s.options(...(a.split(',').map(Number) as [number, number])).find((x) => x.what === b)!, job = is.extra ?? is.hexes.find((h) => h.job)!.job!
        assert.deepEqual([v.stores.materials - is.stores.materials, job.what, job.done], [Number(said.match(/(\d+)$/)![1]), b, v.turn + o.turns], where)
      } else assert.fail(`nobody checks ${where}`)
    }
  }
  for (const verb of ['offer', 'home', 'ask', 'help', 'load', 'open', 'leave', 'drop', 'improve', 'crew', 'route', 'build']) assert.ok(seen[verb] > 5, `${verb}: ${JSON.stringify(seen)}`)
})

test('a container for Earth arrives on the turn that its button says, also past the black hole', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 10), start, 4)) if (s.view.stop?.next?.some((x) => x.hole)) for (const b of buttonsOf(sheet(s, { step: 'send' }))) if (b.do?.startsWith('home') && !b.off) {
    const is = later(s, b.do).view.home.flying.at(-1)!.arrives
    all++
    if (is !== number(b.says, /on turn (\d+)/)) wrong.push(`${at(s, b.do)}: “${b.says}”, but it arrives on turn ${is}`)
  }
  none(wrong, all)
  assert.ok(all > 9, `${all} buttons`)
})

// ================================================================================================ the tree of improvements
test('the tree shows every improvement once, with the state and the price that the rules give it, and what it says is what it does', () => {
  const seen: Record<string, number> = {}, did = new Set<string>()
  for (const [start, plan] of [['first', PLANS.engineer], ['full', PLANS.engineer], ['full', undefined]] as const) for (const s of states([5, 11, 12], start, 8, plan)) {
    if (s.view.over) continue
    const from = later({ saved: { ...s.saved, commands: [] } }).view.tree.filter((x) => x.state === 'learned').map((x) => x.key), has = (key: string) => from.includes(key) || s.saved.commands.includes(`improve ${key}`) // a later ship has learned something before the launch
    const v = s.view, html = tree(s, ''), nodes = buttonsOf(html).filter((b) => b.tag.includes('data-node='))
    assert.deepEqual(nodes.map((b) => b.tag.match(/data-node="([^"]*)"/)![1]).sort(), N.tree.map((x) => x.key).sort())
    assert.ok(words(html).startsWith(`Knowledge ${v.knowledge.have} knowledge`) || words(html).startsWith(`${v.knowledge.have} knowledge`), words(html).slice(0, 60))
    for (const x of N.tree) {
      const b = nodes.find((y) => y.tag.includes(`data-node="${x.key}"`))!, learned = has(x.key), first = N.tree.find((y) => y.room === x.room && y.level === 2)!.key, other = N.tree.find((y) => y.room === x.room && y.level !== 2 && x.level !== 2 && y !== x)?.key
      const state = learned ? 'learned' : other && has(other) ? 'closed' : x.level !== 2 && !has(first) ? 'later' : 'open', can = new Later(s.saved).do(`improve ${x.key}`)
      assert.ok(b.tag.includes(`class="node ${state} ${can ? 'can' : ''} `), at(s, `${x.key} is ${state}: ${b.tag}`))
      assert.ok(b.says.startsWith(`${x.name} `) && b.says.includes(shortOf(v.tree.find((y) => y.key === x.key)!)) && b.says.endsWith(state === 'learned' ? '✓ learned' : state === 'closed' ? 'closed' : ` ${x.price}`), at(s, b.says))
      seen[can ? 'can' : state] = (seen[can ? 'can' : state] ?? 0) + 1
      const one = tree(s, x.key), foot = words(one.slice(one.indexOf('<footer'))), learn = buttonsOf(one).find((y) => y.do === `improve ${x.key}`), miss = x.price - v.knowledge.have
      assert.ok(foot.startsWith(x.name) && foot.includes(improvementLine(v.tree.find((y) => y.key === x.key)!)), at(s, foot))
      if (state === 'open') { assert.ok(learn && learn.off === !can && learn.says === (can ? `Learn for ${x.price} knowledge` : `Learn ${miss} knowledge missing${v.knowledge.each ? `, about ${turns(Math.ceil(miss / v.knowledge.each))}` : ''}`), at(s, `${x.key}: ${learn?.says}`)); assert.equal(/the other one is closed/.test(foot), x.level !== 2) }
      else assert.ok(!learn, at(s, x.key))
      if (state === 'later') assert.match(foot, new RegExp(N.tree.find((y) => y.key === first)!.name, 'i'), at(s, foot))
      if (!can || did.has(x.key)) continue
      did.add(x.key)
      const is = press(s, `improve ${x.key}`).view, k = x.room as Module, says = Number(b.says.match(/\+?(\d+)/)?.[1]), farms = (y: View) => y.hexes.filter((h) => h.module === k && h.waits).length
      if (['double-decks', 'tall-farms', 'night-harvest', 'hot-core', 'twin-core', 'big-tools', 'second-bench'].includes(x.key)) assert.equal(is.makes[k] - v.makes[k], says, at(s, b.says))
      else if (x.key === 'big-mirror') assert.equal(is.makes.telescope, says)
      else if (/engines$/.test(x.key) && x.key !== 'cold-engines') assert.equal(is.engines.turns - v.engines.turns, says)
      else if (x.key === 'cold-engines') assert.equal(is.year.used.engines, 0)
      else if (/no crew needed/.test(b.says)) assert.equal(farms(is), 0)
      else if (x.key === 'container-press' && v.stop?.number) { if (is.hexes.some((h) => h.module === 'workshop' && h.works)) assert.equal(is.stop!.send.of, says) }
      else if (x.key === 'clear-line') for (const [i, c] of is.colonies.entries()) assert.equal(Math.max(0, (v.colonies[i].readyIn ?? 0) - says), c.readyIn ?? 0)
      const t = press(s, `improve ${x.key}`)
      assert.ok(tree(t, x.key).includes('You have learned it') && (x.key === 'big-mirror' || tree(t, x.key).includes('Take it back')), `${x.key} can be taken back there`) // but nobody can forget what the big mirror has shown
    }
    assert.equal(tools(s, ui(), false).match(/data-go="tree".*?<\/button>/s)![0].match(/badge">(\d+)/)?.[1] ?? '0', `${v.tree.filter((x) => !x.problem).length}`, at(s, 'the number on the round button'))
  }
  assert.ok(['learned', 'can', 'open', 'later', 'closed'].every((x) => seen[x] > 20) && did.size > 14, `${JSON.stringify(seen)}, tried: ${[...did]}`)
})

// ================================================================================================ the numbers that are always there
test('the numbers at the top, the class and the goals are those of the rules', () => {
  for (const start of STARTS) for (const s of states(range(1, 7), start, 4)) {
    const v = s.view, line = top(s), cell = (id: string) => words(line.match(new RegExp(`id="store-${id}".*?</button>`, 's'))![0]), sum = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '±0')
    for (const x of ['food', 'energy'] as const) assert.ok(cell(x).includes(`${v.stores[x]} ${sum(v.year[x])}`) || v.over, at(s, `${x}: ${cell(x)}`))
    assert.ok(cell('materials').includes(` ${v.stores.materials} `) && cell('crews').includes(` ${v.crews} /${v.beds} `) && cell('hold').includes(` ${v.stored} /${v.capacity} `) && cell('knowledge').includes(` ${v.knowledge.have} `), at(s, words(line)))
    assert.ok(words(line).includes(`Turn ${v.turn} ${v.over ? 'The end' : v.stop ? (v.stop.number ? `World ${v.stop.number} of ${N.worlds}` : 'Earth') : `${v.flight!.world?.name ?? 'The edge'} in ${turns(v.flight!.left)}`}`), at(s, words(line)))
    const learn = v.tree.filter((x) => !x.problem).length
    if (!v.over) assert.equal(/learn now/.test(cell('knowledge')), learn > 0, at(s, cell('knowledge')))
    const page = earth(v), html = goals(v)
    assert.ok(words(page).startsWith(`${v.home.children} ${v.home.children === 1 ? 'child' : 'children'}`), at(s, words(page)))
    assert.ok(page.includes(`<small>${v.over ? 'At the end' : 'Now'}</small><b>${stepName(v.need, v.home.step)}</b>`), at(s, 'how it is on Earth now'))
    assert.equal([...page.matchAll(/<li class="([^"]*)" data-tip="step (\d)"/g)].filter((m) => / now /.test(` ${m[1]} `)).map((m) => m[2]).join(), `${v.home.step}`, at(s, 'the scale'))
    const marks = [...page.matchAll(/data-tip="step (\d)"><i[^>]*>(.*?)<\/i>/g)].filter((m) => m[2] === '▼').map((m) => Number(m[1])), will = v.over ? [] : (v.home.ahead ? [v.home.ahead] : v.stop!.next!.map((x) => x.home)).map((x) => x.step)
    assert.deepEqual(marks, [...new Set(will)].filter((x) => x !== v.home.step).sort(), at(s, 'how it will be when you land'))
    if (!v.over) for (const f of v.home.flying.slice(0, 2)) assert.ok(words(page).includes(`Turn ${f.arrives}: ${steps(f.steps)} better${f.of ? `, from ${f.of}` : ''}`), at(s, 'what is on its way'))
    if (!v.over && v.home.step < N.lost.length - 1) assert.ok(words(page).includes(`${v.home.next} ${v.home.next === 1 ? 'turn' : 'turns'} until worse`), at(s, words(page)))
    for (const x of SIDES) { const row = html.match(new RegExp(`id="side-${x}".*?</b>.*?</span>`, 's'))![0]; assert.ok(row.includes(`<b>${v.sides[x].count}</b>`) && row.includes(`aria-label="${v.sides[x].stars} of 3 stars"`), at(s, `${x}: ${row}`)); assert.equal(html.split(`id="side-${x}"`)[1].split('class="goal"')[0].split('class="won"').length - 1, v.sides[x].stars, at(s, `${x}: the marks that are won`)); assert.equal(html.split(`id="side-${x}"`)[1].split('class="goal"')[0].split('<i class="on"').length - 1, Math.min(v.sides[x].count, html.split(`id="side-${x}"`)[1].split('class="goal"')[0].match(/<i class="(on|)"/g)!.length), at(s, `${x}: the blocks`)) }
    for (const x of SIDES) for (const n of N.stars[x]) assert.ok(html.includes(`★<u>${n}</u>`) && words(tipOf(s, `side ${x}`)).includes(` ${n}`), `${x}: ${n}`)
  }
})

test('what a new room costs is always on the page, and every place for one is there while nobody builds', () => {
  let poor = 0, rich = 0, busy = 0
  for (const start of STARTS) for (const s of states(range(1, 7), start, 3)) {
    const v = s.view, line = words(top(s)), html = hexes(s, place, null, null), job = v.extra ?? v.hexes.find((h) => h.job)?.job
    if (v.over) continue
    const costs = (list: { q: number; r: number }[]) => list.flatMap((h) => s.options(h.q, h.r).filter((o) => o.what !== 'hull').map((o) => o.cost)), empty = v.hexes.filter((h) => !h.module && !h.job), all = costs([...empty, ...s.rim()])
    if (job) assert.ok(line.includes(`busy: turn ${job.done}`), at(s, line))
    else if (all.length) assert.ok(line.includes(`${empty.length ? 'fill a' : 'new'} room: ${Math.min(...costs(empty.length ? empty : s.rim()))}`), at(s, line))
    const free = [...html.matchAll(/class="hex rim ([a-z]*)/g)]
    if (job) { busy++; assert.ok(free.every((x) => x[1] === 'poor'), at(s, 'nobody can build now')); assert.match(tipOf(s, 'materials'), new RegExp(`busy until turn ${job.done}`)); assert.equal(flightOf(s)[0].can, false) }
    else {
      assert.ok(free.length > 0 || v.hexes.length >= N.maxHull, at(s, 'hexes'))
      if (s.can.build) rich++; else { poor++; assert.ok(free.every((x) => x[1] === 'poor'), at(s)); if (!v.stop) assert.ok(flightOf(s)[0].tip.includes(`You have ${v.stores.materials} materials`) || v.stores.materials === 1, at(s, flightOf(s)[0].tip)) }
      const outside = s.rim()[0]
      if (outside && s.room.outside) assert.match(words(tipOf(s, `${outside.q},${outside.r}`)), new RegExp(`\\b${s.room.outside}\\b`), at(s))
      if (empty.length) assert.ok(s.room.inside! <= s.room.outside!)
    }
    // the same prices on the cards, and each says what the room makes today
    for (const h of [...empty.slice(0, 1), ...s.rim().slice(0, 1)]) for (const o of s.options(h.q, h.r)) {
      const b = buttonsOf(sheet(s, { menu: `${h.q},${h.r}` })).find((x) => x.do === `build ${h.q},${h.r} ${o.what}`)
      if (job) continue
      assert.ok(b && b.off === !!o.problem && b.says.endsWith(` ${o.cost}`), at(s, `${o.what}: ${b?.says}`))
      const beds = b.says.match(/([+−]?)(\d+) beds?/), tip = words(tipOf(s, `price ${h.q},${h.r} ${o.what}`)), price = tip.match(/The price: (.*?)\. Ready/)
      if (o.beds || beds) assert.equal(beds ? minus(beds[1] + beds[2]) : null, o.beds, at(s, `${o.what}: ${b.says}`))
      if (price) assert.equal([...price[1].matchAll(/(−?\d+) (?:for|with)/g)].reduce((n, m) => n + minus(m[1]), 0), o.cost, at(s, tip))
    }
  }
  assert.ok(poor > 20 && rich > 20 && busy > 20, `${poor} poor, ${rich} rich, ${busy} busy`)
})

test('every room of the ship is a button with its name, its crew and what is wrong with it', () => {
  const seen = { dark: 0, 'no crew': 0, 'with a crew': 0, empty: 0, building: 0 }
  const look = (s: Session) => {
    if (s.view.over) return
    const all = [...hexes(s, place, null, null).matchAll(/<button([^>]*)>(.*?)<\/button>/gs)].map((m) => ({ key: m[1].match(/data-hex="([^"]*)"/)![1], name: m[1].match(/aria-label="([^"]*)"/)![1], tab: /tabindex="0"/.test(m[1]), says: words(m[2]) }))
    assert.equal(all.filter((x) => x.tab).length, 1, 'the Tab key stops here once, and the arrows do the rest')
    assert.equal(new Set(all.map((x) => x.key)).size, all.length)
    for (const h of s.view.hexes) {
      const b = all.find((x) => x.key === `${h.q},${h.r}`)!
      const is = h.job ? 'building' : !h.module ? 'empty' : h.dark ? 'dark' : h.waits ? 'no crew' : h.crew ? 'with a crew' : null
      if (is) { seen[is]++; assert.ok(is === 'empty' ? /^Empty room/.test(b.name) : is === 'building' ? b.name.endsWith(`ready on turn ${h.job!.done}`) : b.name.includes(is), at(s, `${b.name}, and it is ${is}`)) }
      if (is === 'dark' || is === 'no crew') { assert.ok(b.says.includes(is), at(s, b.says)); assert.match(words(tipOf(s, b.key)), is === 'dark' ? /dark|light|energy/i : /no crew/, at(s, words(tipOf(s, b.key)))) }
    }
  }
  for (const start of STARTS) { for (const s of states(range(1, 6), start, 5)) look(s); for (const seed of [1, 2]) { const { commands } = lostShip(seed, start, 'reactor').saved; for (let i = 1; i < commands.length; i += 4) look(new Session({ seed, start, commands: commands.slice(0, i) })) } }
  assert.ok(Object.values(seen).every((n) => n > 9), JSON.stringify(seen))
})

// ================================================================================================ settings, keys, menus, and what can be read
test('the pages around the game say what is true: the first screen, "How to play", and the class', () => {
  const s = new Session({ seed: 9, start: 'full', commands: play(9, 'full').slice(0, 40) }), v = s.view, how = words(howToPlay()), first = title(true, v), line = (html: string) => [...html.matchAll(/<button[^>]*?data-(?:go|start)="(\w+)"[^>]*>/g)].map((m) => m[1])
  assert.ok(words(first).includes(`turn ${v.turn}, ${children(v.home.children)} in the class`))
  assert.deepEqual([line(title(false, null)).slice(0, 3), line(title(true, null)).slice(0, 3), line(first).slice(0, 2)], [['guide', 'first', 'full'], ['full', 'first', 'guide'], ['resume', 'full']], 'what most players want stands first')
  assert.match(words(first), /Three suns, two worlds at each/)
  assert.equal(N.worlds, 3 * 2)
  for (const x of [`Every ${turns(N.worseEvery)} it gets 1 step worse`, `If ${crews(2)} live, the colony is strong. After ${turns(N.readyAfter)} it can send Earth ${steps(N.sends.strong)}, once`, `for each of your turns, ${N.holeTime} pass on Earth`, ...SIDES.map((x) => `★ at ${N.stars[x].join(', ')}`), ...Object.values(SUN).map((x) => x.name)]) assert.ok(how.includes(x), x)
  for (const start of STARTS) for (const seed of [2, 5, 9]) {
    const e = new Session({ seed, start, commands: play(seed, start) }).view, html = words(classPage(e)), gone = lostNames(e)
    assert.ok(html.startsWith(`${cap(children(e.home.children))} in the class`) && gone.length === N.children - e.home.children && (gone.length ? gone.every((x) => html.includes(x)) : /Nobody is lost/.test(html)) && html.includes(`“${stepName(e.need, e.home.step)}”`), html)
  }
})

test('settings: what was kept comes back, and anything broken does not', () => {
  load(JSON.stringify({ text: 1.15, pace: 0, calm: true, names: true, keys: { ...Object.fromEntries(Object.entries(ACTIONS).map(([a, x]) => [a, x.key])), next: 'j' } }))
  assert.deepEqual([settings.text, settings.pace, settings.calm, settings.names, settings.keys.next], [1.15, 0, true, true, 'j'])
  for (const bad of [null, '', 'nonsense', '7', 'null', '[]', '{"text":9,"pace":"x","calm":"yes","keys":{"next":"f","end":"f"}}', '{"keys":{"next":"escape"}}', '{"keys":{"next":"1"}}']) {
    load(bad)
    assert.deepEqual([settings.text, settings.calm, settings.keys.next, settings.keys.end], [1, null, 'f', 'e'], String(bad))
    assert.ok(PACE.some(([, ms]) => ms === settings.pace), String(bad))
  }
})

test('keys: no action is ever without a key, no two share one, and another keyboard layout works by the place of the key', () => {
  firstKeys()
  assert.ok(rebind('next', 'e'))
  assert.deepEqual([actionOf('e'), actionOf('f')], ['next', 'end'], 'the two change places')
  for (const bad of ['escape', '1', 'enter', ' ', 'arrowup']) assert.equal(rebind('undo', bad), false, `“${bad}” has work already`)
  assert.equal(new Set(Object.values(settings.keys)).size, Object.keys(ACTIONS).length)
  firstKeys()
  assert.equal(letterOf({ key: 'а', code: 'KeyF' }), 'f') // a Russian letter
  assert.equal(letterOf({ key: '&', code: 'Digit1' }), '1') // a French number row
  assert.equal(letterOf({ key: 'z', code: 'KeyY' }), 'z') // a German Z is a Z
  for (const a of Object.keys(ACTIONS) as Action[]) assert.equal(actionOf(settings.keys[a]), a)
  const table = words(keysPage(null))
  for (const a of Object.keys(ACTIONS) as Action[]) assert.ok(table.includes(`${ACTIONS[a].what} ${settings.keys[a].toUpperCase()}`), `the page of the keys does not name ${a}`)
})

test('menus: never deeper than the limit, one first choice on every page, and always a way back', () => {
  const s = new Session({ seed: 1, start: 'first', commands: [] }), v = s.view
  const pages: Record<string, string> = { title: title(true, v), menu: menu(v), ask: ask(v, true), help: howToPlay(), rules: rules('first'), settings: settingsPage(false, false), keys: keysPage(null), class: classPage(v), end: endOfRun(later({ saved: { seed: 1, start: 'first', commands: play(1, 'first') } }).view) }
  const deep = (page: string, under: string[] = []): number => {
    assert.ok(!under.includes(page), `${page} leads back to itself`)
    const next = [...pages[page].matchAll(/data-go="(\w+)"/g)].map((m) => m[1]).filter((x) => x in pages && x !== 'title') // the first screen lies on nothing
    return 1 + Math.max(0, ...next.map((x) => deep(x, [...under, page])))
  }
  for (const page of ['title', 'menu', 'end', 'class']) assert.ok(deep(page) <= limit('Pages on top of each other'), page)
  for (const [page, html] of Object.entries(pages)) {
    assert.equal((html.match(/autofocus/g) ?? []).length, 1, page)
    assert.match(html, /<button[^>]*class="main"[^>]*autofocus/, `${page}: the bright button has the focus`)
    if (!['title', 'end'].includes(page)) assert.match(html, /data-go="back"/, page)
  }
  for (const [played, run, first] of [[false, null, 'guide'], [true, null, 'full'], [true, v, 'resume'], [false, v, 'resume']] as const) assert.match(title(played, run), new RegExp(`data-(?:start|go)="${first}"[^>]*class="main" autofocus`), 'the first screen offers first what most players want')
  assert.match(ask(v, false), /class="main" data-go="back" autofocus>No, keep it/, 'the safe answer has the focus')
})

test('words can be read: enough contrast, nothing smaller than the small size, and everything fits into the smallest window', () => {
  const css = file('src/screen/style.css').replace(/\/\*[\s\S]*?\*\//g, ''), root = css.match(/:root \{[^}]*\}/)![0]
  const color = (x: string): number[] => { const h = x.match(/^#([0-9a-f]{6})$/); if (h) return [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)); const n = x.match(/[\d.]+/g)!.map(Number); return n }
  const named = Object.fromEntries([...root.matchAll(/--([a-z]+): (#[0-9a-f]{6}|rgb\([^)]*\))/g)].map((m) => [m[1], color(m[2])]))
  const light = (rgb: number[]) => rgb.slice(0, 3).map((n) => n / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a: number[], b: number[]) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }, over = ([r, g, b, a = 1]: number[], under: number[]) => [r, g, b].map((n, i) => n * a + under[i] * (1 - a))
  const most = limit('Contrast of words'), low = limit('Contrast of words', 2)
  // a panel lets a little of the world shine through. The worst that can lie behind it is the bright face of a sun
  const SUNLIGHT = [255, 236, 196], backs: Record<string, number[]> = { back: named.back, full: over(named.full, SUNLIGHT), ground: over(named.ground, SUNLIGHT), key: over(named.key, over(named.full, named.back)), deep: over(named.deep, over(named.ground, SUNLIGHT)) }
  for (const [back, under] of Object.entries(backs)) {
    for (const x of ['text', 'soft', 'gold', 'good', 'bad', 'world']) assert.ok(contrast(named[x], under) >= most, `${x} on ${back}: ${contrast(named[x], under).toFixed(1)}`)
    assert.ok(contrast(named.off, under) >= low, `a button that cannot be pressed, on ${back}: ${contrast(named.off, under).toFixed(1)}`)
  }
  const small = Number(root.match(/--small: ([\d.]+)rem/)![1]), [least, high, wide, big] = css.match(/clamp\(([\d.]+)px, min\(100vh \/ ([\d.]+), 100vw \/ ([\d.]+)\), ([\d.]+)px\)/)!.slice(1).map(Number)
  const rem = (width: number, height: number) => Math.min(big, Math.max(least, Math.min(height / high, width / wide)))
  assert.ok(small * rem(1920, 1080) >= limit('Smallest words'), `${small * rem(1920, 1080)} px`)
  assert.equal(Math.max(...TEXT.map(([, n]) => n)) * 100, limit('Largest text'))
  assert.ok(rem(limit('Smallest window'), limit('Smallest window', 1)) >= least)
  const thin: string[] = []
  for (const { selector, body } of cssRules()) if (selector.split(',').some((x) => /(^|[\s>])(button|\.x|\.round|\.hex)(\.[a-z]+)*$/.test(x.trim()))) for (const [, side, n] of body.matchAll(/(?:^|[;{ ])(?:min-)?(width|height): ([\d.]+)rem/g)) { if (Number(n) * rem(limit('Smallest window'), limit('Smallest window', 1)) < limit('Smallest thing to click')) thin.push(`${selector}: ${side} ${n}`) } // only what has a size of its own. What grows with its words can be measured only in a real browser
  assert.deepEqual(thin, [], 'too small to click')
  const tiny: string[] = []
  for (const { selector, body } of cssRules()) { const size = body.match(/font(?:-size)?:[^;]*?([\d.]+)rem/)?.[1]; if (size && Number(size) < small && !/kbd|\.icon|\.badge|\.mark|\.tick/.test(selector)) tiny.push(`${selector}: ${size}`) } // a letter on a key, a number on a round button, and one sign are no words
  assert.deepEqual(tiny, [])
})
