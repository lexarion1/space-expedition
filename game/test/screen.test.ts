/** The page and the rules agree: every part of the page is whole, every button is a command that the rules accept, and every number is theirs. test/page.ts draws the page without a browser. */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { PLAN, PLANS } from '../play/player.ts'
import { N, type Module } from '../src/rules/numbers.ts'
import { act, BUILDABLE, deadly, Refusal, replay, STORES, type Store } from '../src/rules/run.ts'
import type { View } from '../src/rules/view.ts'
import { OFFERS, TRAITS } from '../src/rules/world.ts'
import { ROOMS, SEATS, sheet as roomSheet } from '../src/screen/art.ts'
import { howToPlay } from '../src/screen/howto.ts'
import { GROUNDS } from '../src/screen/looks.ts'
import { ask, classPage, endOfRun, keysPage, menu, rules, settingsPage, title } from '../src/screen/pages.ts'
import { classNear, colonies, crewsAt, dialOf, earth, earthNeeds, emptyRooms, firstWorth, flightOf, goals, hexes, leads, letters, loadHelps, map, missing, nextStep, post, posted, saves, shortOf, SHOTS, stepsOf, strip, tipOf, tools, top, tree, worth, type Step } from '../src/screen/panels.ts'
import { Session } from '../src/screen/session.ts'
import { actionOf, ACTIONS, firstKeys, letterOf, load, PACE, rebind, settings, TEXT, type Action } from '../src/screen/settings.ts'
import { cap, children, crews, helpsWhen, improvementLine, lostAt, lostNames, offerNow, shortage, SIDES, stepName, steps, SUN, supplies, tell, turns } from '../src/text/words.ts'
import { cssRules } from './dom.ts'
import { at, blind, broken, buttonsOf, chartOf, draw, file, FORBIDDEN, later, Later, limit, lostShip, minus, none, number, opened, PAGES, place, places, play, press, range, ready, sheet, speech, STARTS, states, tips, ui, words } from './page.ts'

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
    const more = (all: string[]) => all.some((c) => typeof s.after(c) !== 'string'), left = more([...(earthNeeds(v) ? ['home hold', 'home container'] : []), ...v.colonies.flatMap((c) => [...['container', ...STORES].map((x) => `help ${c.id} ${x}`), ...(c.ask.hurried ? [] : [`ask ${c.id}`])])]), hurry = more(v.colonies.filter((c) => c.ask.hurried).map((c) => `ask ${c.id}`))
    const boxes = more([...(earthNeeds(v) ? ['home hold', 'home container'] : []), ...v.colonies.flatMap((c) => ['container', ...STORES].map((x) => `help ${c.id} ${x}`))]), plus = has('+').includes('send')
    assert.equal(ticks.includes('send'), st.send.given.length > 0 && !boxes, at(s, 'send: a ✓ as soon as nothing more can leave from here'))
    if (plus) assert.ok(ticks.includes('send') && (left || hurry), at(s, 'send: a + says that more help is possible'))
    else if (ticks.includes('send')) assert.ok(!left, at(s, 'send: something is left, and no + says it'))
    if (plus) assert.match(words(tipOf(s, 'step-of send')), /can send something now|could still send help/, at(s))
    if (plus) seen['send +'] = (seen['send +'] ?? 0) + 1
    if (st.number && (left || !hurry)) assert.equal(stepsOf(s).find((x) => x.id === 'send')!.idle, !left, at(s, 'send: the bright button passes by only if nothing can be done there'))
    if (did('leave')) assert.ok(ticks.includes('stay'), at(s, 'people were left, and there is no ✓'))
    const needs = [st.offer?.asks && 'offer', st.next && st.route === null && 'next'].filter(Boolean)
    assert.deepEqual(must, needs, at(s, 'what must be done'))
    assert.equal(typeof tryEnd(s) === 'string', must.length > 0, at(s, 'the rules agree'))
    for (const x of [...ticks, ...must.map((y) => `must ${y}`)]) seen[x] = (seen[x] ?? 0) + 1
  }
  assert.ok(['offer', 'load', 'stay', 'send', 'next', 'must offer', 'must next'].every((x) => seen[x] > 20) && seen['send +'] > 5, JSON.stringify(seen))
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
      ask: v.colonies.some((c) => (c.ready || s.why.includes(`last moment to ask ${c.name}`)) && can(`ask ${c.id}`)), learn: can(...N.tree.filter((x) => !helpsWhen(v, x).off).map((x) => `improve ${x.key}`)),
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
    const done = stepsOf(t).filter((x) => x.done || x.idle).map((x) => x.id) // the hungry village is a colony at once, so nobody has to stay there
    assert.deepEqual(open.filter((id) => !shown.includes(id) && !done.includes(id) && !idle.includes(id)), [], at(t, `shown: ${shown}`))
    assert.equal(new Set(shown).size, shown.length, `no question comes twice: ${shown}`)
    flights++
  }
  assert.ok(flights > 60, `${flights} flights`)
})

test('when a child will be lost and something there could still help, the bright button leads to "Send". Once a world is picked it flies, but its line says it', () => {
  const wrong: string[] = []
  let all = 0
  for (const start of STARTS) for (const s of states(range(1, 10), start, 8)) {
    const { commands } = s.saved
    if (!s.view.stop?.number || commands.slice(commands.lastIndexOf('end')).some((c) => /^(home|ask|help)/.test(c))) continue // whoever has done something there has seen it
    let t = press(ready(s))
    const v = t.view, lost = (x: View | string) => (typeof x === 'string' ? 99 : x.home.ahead!.lost), helps = ['home hold', 'home container', ...t.view.colonies.map((c) => `ask ${c.id}`)].filter((c) => lost(t.after(c)) < v.home.ahead!.lost)
    if (!helps.length) continue
    all++
    if (!t.view.stop!.last) {
      t.looked.add('offer') // one that you cannot pay for is shown once, also then
      assert.equal(leads(t, null), null, at(s, 'a world is picked, so it flies'))
      if (t.view.short.food === null && t.view.short.energy === null) assert.match(words(dialOf(t, false, ui())), new RegExp(`${t.view.home.ahead!.lost} child(ren)? will be lost. You could still send help.`), at(s))
      const all = t.saved.commands, from = all.lastIndexOf('end')
      t = new Session({ ...t.saved, commands: all.filter((c, i) => i < from || !c.startsWith('route')) }) // the same, before a world is picked
    }
    let step: Step | null = nextStep(t)
    for (let i = 0; i < 9 && step && !['send', 'next'].includes(step); i++) { t.looked.add(step); step = leads(t, step) } // follow the button, until it leads to the map
    if (step !== 'send') wrong.push(`${at(s)}: ${v.home.ahead!.lost} will be lost, and “${helps.join('” or “')}” would help, but it leads past “Send”`)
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
    const html = dialOf(s, false, ui()), note = words(html.match(/<p class="note"[^>]*>(.*?)<\/p>/)![1]).replace(st.last ? `The edge: turn ${v.land}. ` : '-', ''), left = note.match(/^Not used: ([^.]*)\./)?.[1].split(', ') ?? []
    if (!/Fly to/.test(html)) continue
    s.looked.clear()
    const can = (...all: string[]) => all.some((c) => typeof s.after(c) !== 'string')
    if (shortage(v)) { assert.match(note, /^(Food|Energy) ends/, at(s)); continue }
    if (/will be lost/.test(note)) { assert.ok(saves(s) && v.home.ahead!.lost, at(s, note)); seen.lost = (seen.lost ?? 0) + 1; continue }
    if (/no crew/.test(note)) { assert.ok(v.idle && v.hexes.some((h) => h.waits), at(s, note)); continue }
    assert.equal(/Nobody stays here/.test(note), !st.colony && st.number > 0 && !st.world.rock && st.deaths <= 3 && can('leave 1'), at(s, `people: ${note}`))
    assert.equal(left.includes(supplies(st.loads)), can('load food') && loadHelps(s), at(s, `supplies: ${note}`))
    assert.equal(left.includes('your container'), can(...(earthNeeds(v) ? ['home hold', 'home container'] : []), ...v.colonies.flatMap((c) => ['container', ...STORES].map((x) => `help ${c.id} ${x}`))), at(s, `container: ${note}`))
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
  improve: (s, no, near) => (/knowledge/.test(no) && /\d+ more needed/.test(near)) || (near.includes(no) && s.view.tree.some((x) => x.problem === no)),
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
  for (const x of ['build', 'load', 'home', 'improve', 'offer', 'help']) assert.ok(seen[`${x} off`] > 1, `${x}: ${JSON.stringify(seen)}`)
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
        if (/too late for Earth/.test(facts)) { assert.ok(c.late, `${where}: ${facts}`); if (c.state === 'strong') assert.ok(facts.includes(`If you hurry them: ${steps(c.ask.steps)}, −${N.points[0] - N.points[1]} point`), `${where}: ${facts}`) }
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
test('the numbers under an offer stay short, and what the books of the station pay for is true', () => {
  const seen = new Set<string>()
  for (const start of STARTS) for (const s of states(range(1, 24), start, 0)) {
    const v = s.view, o = v.stop?.offer
    if (!o || o.answer) continue
    const line = offerNow(v)
    seen.add(o.what)
    assert.ok(line.length <= 240, `${line.length} letters: ${line}`)
    const said = line.match(/With the books you have (\d+), and you can pay for (?:any one of (\d+)|(.+?))(?: improvements)?\. /)
    if (o.what !== 'station' || !said) continue
    const after = press(s, 'offer yes').view
    const now = worth(after).length, before = worth(v).length // only what helps now, as on the button of the tree
    assert.equal(after.knowledge.have, Number(said[1]), line)
    assert.equal(now - before, said[2] ? Number(said[2]) : said[3].split(/, | or /).length, line)
  }
  assert.ok(seen.size >= 8 && seen.has('station'), [...seen].join())
})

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
      if (state === 'open') { assert.ok(learn && learn.off === !can && learn.says === (can ? `Learn for ${x.price} knowledge` : `${miss} more needed ${v.knowledge.each ? `about ${turns(Math.ceil(miss / v.knowledge.each))}, then you can learn it` : 'and no lab makes any now'}`), at(s, `${x.key}: ${learn?.says}`)); assert.equal(/the other one is closed/.test(foot), x.level !== 2) }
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
    assert.equal(tools(s, ui(), false).match(/data-go="tree".*?<\/button>/s)![0].match(/badge">(\d+)/)?.[1] ?? '0', `${worth(v).length}`, at(s, 'the number on the round button'))
  }
  assert.ok(['learned', 'can', 'open', 'later', 'closed'].every((x) => seen[x] > 20) && did.size > 14, `${JSON.stringify(seen)}, tried: ${[...did]}`)
})

// ================================================================================================ what a number, a letter and the last world say
test('on the last world the page says from the landing on when the edge comes, and so do the cards of the choice before it', () => {
  let last = 0, cards = 0
  for (const start of STARTS) for (const s of states(range(1, 7), start, 2)) {
    const v = s.view, st = v.stop
    if (st?.last) {
      last++
      for (const x of [ui(), blind()]) assert.ok(words(dialOf(s, false, x)).includes(`The edge: turn ${v.land}.`), at(s, 'the plate'))
      assert.match(words(top(s)), new RegExp(`Last world: ${N.worlds} of ${N.worlds}`))
      assert.equal(later(ready(s)).end().turn, v.land, at(s, 'the edge'))
      const menu = sheet(s, { menu: `${s.rim()[0].q},${s.rim()[0].r}` })
      if (s.options(s.rim()[0].q, s.rim()[0].r).every((x) => x.what === 'hull' || v.turn + x.turns >= v.land)) assert.match(words(menu), new RegExp(`(It is|They are) not ready before the edge on turn ${v.land}|One room at a time`), at(s, words(menu)))
      if (/what you take helps only until/i.test(sheet(s, { step: 'load' }))) assert.ok(words(sheet(s, { step: 'load' })).includes(`until turn ${v.land}`), at(s))
    } else assert.doesNotMatch(words(dialOf(s, false, blind())), /The edge: turn/, at(s))
    if (st?.next && st.number === N.worlds - 1) for (const [i, w] of st.next.entries()) {
      const said = number(words(sheet(s, { step: 'next' })).split('The edge then: turn ')[i + 1], /^(\d+)/), u = later(s, ...(st.offer?.asks ? ['offer no'] : []), `route ${i ? 'right' : 'left'}`)
      while (!u.view.over && !u.view.stop?.last) u.fly()
      if (u.view.over) continue
      cards++
      assert.equal(u.view.land, said, at(s, `the edge after ${w.name}`))
    }
  }
  assert.ok(last > 40 && cards > 20, `${last} moments on a last world, ${cards} cards`)
})

test('the card of an improvement says honestly when it helps: its numbers are those of the rules, and what does nothing before the edge really changes nothing', () => {
  const seen: Record<string, number> = {}, add = (x: string) => { seen[x] = (seen[x] ?? 0) + 1 }, price = (key: string) => N.tree.find((x) => x.key === key)!.value
  const sum = (v: View) => [v.home.children, v.crews, ...SIDES.map((x) => v.sides[x].count)].join(' ')
  for (const start of STARTS) for (const plan of [undefined, PLANS.engineer]) for (const s of states(range(1, 9), start, 5, plan)) {
    const v = s.view, html = tree(s, '')
    if (v.over) continue
    for (const x of v.tree) {
      const { text, off } = helpsWhen(v, x), card = html.split(`data-node="${x.key}"`)[1].split('</button>')[0]
      if (x.state === 'learned' || x.state === 'closed') { assert.ok(!card.includes('class="when'), at(s, x.key)); continue }
      assert.ok(text.length > 3 && text.length <= 44, at(s, `${x.key}: ${text}`))
      assert.ok(words(card).includes(words(text)) && card.includes('class="when off"') === off, at(s, `${x.key}: ${words(card)}`))
      if (x.key === 'nursery' && /instead/.test(text)) { assert.match(text, new RegExp(`every ${turns(N.birth)}`)); assert.match(shortOf(x), new RegExp(`${price('nursery')} turns`)); add('nursery') }
      if (/engines$/.test(x.key) && /under/.test(text)) { assert.match(text, new RegExp(`under ${N.flight.min}\\b`)); add('engines') }
      if (x.problem) continue
      const is = press(s, `improve ${x.key}`), more = number(text, /^\+(\d+) \w+ a turn now/), makes = (y: View) => (/knowledge/.test(text) ? y.knowledge.each : /food/.test(text) ? y.year.made.food : y.year.made.energy - y.year.used.engines)
      if (more) { assert.equal(makes(is.view) - makes(v), more, at(s, `${x.key}: ${text}`)); add('more') }
      if (/^saves/.test(text)) { assert.equal(is.view.year.food - v.year.food, number(text, /(\d+)/), at(s, `${x.key}: ${text}`)); add('saves') }
      if (/less in all$/.test(text)) { assert.equal(is.view.makes.workshop, number(text, /(\d+)/), at(s, text)); add('workshop') }
      if (x.key === 'big-mirror' && v.stop?.next) { const sees = (y: View) => y.stop!.next!.reduce((n, w) => n + w.traits.filter((z) => z !== null).length, 0); assert.equal(sees(is.view) > sees(v) || v.stop.next.every((w) => w.traits.every((z) => z !== null)), !off || v.stop.next.every((w) => w.traits.every((z) => z !== null)), at(s, text)); add(off ? 'mirror off' : 'mirror') }
      if (off && !v.stop?.next && !v.flight?.world && !v.stop?.offer?.asks) { // an open offer can still bring crews
        assert.equal(sum(later(ready(is)).end()), sum(later(ready(s)).end()), at(s, `${x.key}: “${text}”, but it changes how the run ends`))
        add('off')
      }
    }
  }
  assert.ok(['nursery', 'engines', 'more', 'workshop', 'mirror', 'off'].every((x) => seen[x] > 3), JSON.stringify(seen))
})

test('with the panel of Earth closed, the plate says first what the flight costs there, and the round button carries the number', () => {
  let some = 0, none = 0
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const s of states(range(1, 8), start, 3)) {
    const v = s.view, lost = v.over ? 0 : Math.max(...(v.home.ahead ? [v.home.ahead] : v.stop!.next!.map((x) => x.home)).map((x) => x.lost)), note = words(dialOf(s, false, blind()).match(/<p class="note"[^>]*>(.*?)<\/p>/)![1]), badge = (x: ReturnType<typeof ui>) => tools(s, x, false).match(/data-go="earth".*?<\/button>/s)![0].match(/badge red">(−\d+)/)?.[1] ?? ''
    if (v.home.ahead && !v.over) assert.equal(lostAt(v, v.home.ahead.step), v.home.ahead.lost, at(s, 'what this step costs'))
    const when = (v.stop ? v.stop.last : !v.flight?.world) ? 'At the edge' : v.flight ? 'When you land' : missing(s).length ? 'At your next landing' : 'If you fly now'
    if (lost) { some++; assert.match(note, new RegExp(`^${when}: (up to )?${children(lost)} lost\\.`), at(s, note)); seen[when] = (seen[when] ?? 0) + 1; assert.ok(tools(s, blind(), false).includes(`lost ${when.toLowerCase()}.`), at(s, 'the hint of the round button')) } else { none++; assert.doesNotMatch(note, /lost/, at(s)) }
    assert.equal(badge(blind()), lost ? `−${lost}` : '', at(s, 'the button of Earth'))
    assert.equal(badge(ui()), '', at(s, 'the open panel says it already'))
    assert.doesNotMatch(words(dialOf(s, false, ui())), /children? lost/, at(s))
  }
  assert.ok(some > 60 && none > 60 && Object.values(seen).length === 4 && Object.values(seen).every((n) => n > 2), `${some} with a loss, ${none} without, ${JSON.stringify(seen)}`)
})

test('while it is the last moment to ask, the line at the top is a button for it, and on the way the button Ask is lit and has a mark', () => {
  let way = 0, all = 0, quiet = 0
  for (const s of states(range(1, 12), 'full', 1)) {
    const v = s.view, call = /last moment to ask (\w+)/.exec(s.why), line = strip(v, s.why, false), ask = v.flight ? flightOf(s)[3] : null, dial = dialOf(s, false, ui())
    if (!call) { quiet++; assert.ok(!line.includes('data-can="ask"') && !ask?.now && !dial.includes('class="tick last"'), at(s)); continue }
    all++
    assert.match(line, /<button type="button" class="call" data-can="ask">/, at(s))
    if (!ask) continue
    way++
    assert.ok(ask.can && ask.now && dial.includes('class="tick last"'), at(s, 'Ask'))
    const c = v.colonies.find((x) => x.name === call[1])!
    assert.ok(typeof s.after(`ask ${c.id}`) !== 'string', at(s, c.name))
  }
  assert.ok(way > 3 && all >= way && quiet > 100, `${all} alarms, ${way} of them on the way`)
})

test('a number that looks harmless says why it ends, and that comes true. What is dark or full on the turn of the landing is foretold', () => {
  const seen = { crew: 0, room: 0, dark: 0, full: 0 }, calm = (v: View) => (['food', 'energy'] as const).some((x) => v.short[x] !== null && v.year[x] >= 0)
  for (const start of STARTS) for (const s of states(range(1, 30), start, 2)) {
    if (s.view.over || (s.view.seed > 7 && !calm(s.view))) continue
    const t = ready(s), v = t.view, food = words(tipOf(t, 'food')), energy = words(tipOf(t, 'energy')), hold = words(tipOf(t, 'hold'))
    const eat = number(food, /One more crew has to eat from turn (\d+) on/), job = number(energy, /The new room uses some from turn (\d+) on/), dark = number(energy, /If you load none there, (\d+|a) rooms? goe?s? dark/), u = later(t)
    if (v.short.food !== null && v.short.food > v.turn && v.year.food >= 0) assert.match(food, /One more crew has to eat|Farms go dark before that/, at(s, food))
    if (/full when you land/.test(hold) || /full at landing/.test(words(top(t)))) {
      while (!u.view.over && u.view.turn < v.land) u.fly()
      if (u.view.stop) { seen.full++; assert.ok(u.view.stored >= u.view.capacity, at(s, hold)); for (const x of STORES) assert.equal(u.view.stores[x], number(hold, new RegExp(`it is (?:still )?full when you land, with [^:]*?(\\d+) ${x}`)), at(s, hold)) }
    }
    else if (eat) { while (!u.view.over && u.view.turn < eat) u.fly(); seen.crew++; assert.ok(u.view.over || u.view.crews > v.crews, at(s, food)) }
    else if (job) { seen.room++; assert.equal(job, (v.extra ?? v.hexes.find((h) => h.job)!.job!).done, at(s)) }
    else if (dark) { while (!u.view.over && u.view.turn < v.land) u.fly(); if (u.view.stop) { seen.dark++; assert.equal(u.view.year.dark.length, dark, at(s, energy)) } }
  }
  assert.ok(seen.crew > 1 && seen.dark > 9 && seen.full > 9, JSON.stringify(seen))
})

test('the storage is full at landing only if that is so: an offer that you have not answered is not counted, whatever a no would bring', () => {
  const guided = ['build 2,1 farm', 'route left', 'load energy', 'load materials', 'load materials', 'end', 'end', 'end', 'end', 'improve tall-farms', 'end', 'leave 2', 'load energy', 'load energy', 'load materials', 'build -1,1 reactor', 'route left', 'end', 'end', 'end', 'offer yes', 'load energy', 'load materials', 'load materials', 'load materials', 'home hold', 'build 3,-2 farm', 'improve clear-line', 'route left', 'end', 'end', 'end', 'end', 'improve hot-core', 'end'] // to Calder, with an old engine that brings energy if you say no
  const s = new Session({ seed: 8687651075, start: 'first', commands: guided }), says = (x: Session) => /full at landing/.test(words(top(x))), filled = (x: { saved: Session['saved'] }) => { const u = later(x).fly(); while (!u.view.stop) u.fly(); return u.view.stored >= u.view.capacity }
  assert.deepEqual([s.view.stop!.offer!.asks, says(s), /full when you land/.test(sheet(s, { step: 'load' }) + tipOf(s, 'hold'))], [true, false, false])
  for (const way of ['route left', 'route right']) { const t = press(s, 'offer no', way); assert.deepEqual([says(t), filled(t)], [true, true], way) }
  let open = 0
  for (const start of STARTS) for (const s of states(range(1, 40), start, 1e9)) if (s.view.stop?.offer?.asks && s.view.stop.next && says(s)) { const t = later(s); if (!t.do('offer no')) continue; open++; assert.ok(filled(t), at(s)) }
  assert.ok(open > 5, `${open} times it is full with an open offer`)
})

test('what is worth learning does something now: only that is gold, is counted on the button, and is shown first', () => {
  let useful = 0, useless = 0
  for (const start of STARTS) for (const plan of [undefined, PLANS.engineer]) for (const s of states(range(1, 6), start, 5, plan)) {
    const v = s.view, can = v.tree.filter((x) => !x.problem), good = can.filter((x) => !helpsWhen(v, x).off), html = tree(s, '')
    if (v.over) continue
    assert.equal(firstWorth(v), good[0]?.key ?? null, at(s))
    assert.equal(tools(s, ui(), false).match(/data-go="tree".*?<\/button>/s)![0].match(/badge">(\d+)/)?.[1] ?? '0', `${good.length}`, at(s, 'the number on the button'))
    for (const x of v.tree) {
      const pale = can.includes(x) && !good.includes(x), cls = html.match(new RegExp(`class="node ([^"]*)" data-node="${x.key}"`))![1].split(' ')
      assert.equal(cls.includes('pale'), pale, at(s, x.key))
      if (!can.includes(x)) continue
      assert.equal(/class="main learn"/.test(tree(s, x.key)), !pale, at(s, `the button for ${x.key}`))
      if (pale) useless++; else useful++
    }
  }
  assert.ok(useful > 30 && useless > 30, `${useful} are worth it, ${useless} are not`)
})

test('the line about supplies names what is really needed: with exactly that you land without hunger and in the light, with one less you do not, and "Pack for me" takes as much', () => {
  let n = 0, whole = 0, more = 0, full = 0, soon = 0
  for (const start of STARTS) for (const s of states(range(1, 20), start, 1e9)) {
    const v = s.view, st = v.stop
    if (v.over || !st?.loads || v.stored >= v.capacity) continue
    const html = sheet(s, { step: 'load' }), said = words(html), take = (x: 'food' | 'energy') => number(said, new RegExp(`(?:${cap(x)}|Enough ${x})[^:✕✓!]*: take (\\d+) more`)), all = { food: take('food'), energy: take('energy') }
    if (/It is full when you land, too/.test(said)) { assert.ok(v.stored >= v.capacity, at(s)); full++ }
    if (/But it will be full when you land/.test(said)) { assert.ok(v.stored < v.capacity, at(s)); soon++ }
    if (!all.food && !all.energy) continue
    n++
    const with_ = (less: string) => { let t = press(s); for (const x of ['food', 'energy'] as const) for (let left = all[x] - (x === less ? N.load : 0); left > 0; left -= N.load) t = press(t, `load ${x}`); return t }, bad = (t: Session, x: 'food' | 'energy') => t.view.low[x] < 0 || t.dry[x], exact = with_('')
    for (const x of ['food', 'energy'] as const) if (all[x]) {
      const part = /take all that you can get/.test(said) // of the other one there is not enough here, and then both can end
      if (!part) assert.ok(!bad(exact, x), at(s, `${all[x]} ${x} are not enough: ${said}`))
      if (!part) assert.ok(bad(with_(x), x), at(s, `${all[x]} ${x} are more than needed`))
      if (!part) whole++
      assert.ok(number(words(html.match(/class="pack".*?<\/button>/s)![0]), new RegExp(`\\+(\\d+) ${x}`)) >= all[x], at(s, `“Pack for me” takes less ${x}`))
      if (/but not for the turn when you land: take/.test(said)) more++
    }
  }
  assert.ok(n > 40 && whole > 30 && more > 5 && soon > 5, `${n} times, ${whole} of them enough, ${more} for the turn of the landing, full: ${full}, only then: ${soon}`)
})

test('the hint of "Stay" gives the true reason why nobody is asked, and promises nothing that the rules refuse', () => {
  const seen: Record<string, number> = {}
  for (const start of STARTS) for (const s of states(range(1, 30), start, 3)) {
    const stay = stepsOf(s).find((x) => x.id === 'stay')
    if (!stay?.idle || stay.done || s.view.over) continue
    const hint = words(tipOf(s, 'step-of stay')), can = typeof s.after('leave 1') !== 'string', why = /have sent something/.test(hint) ? 'sent' : /must stay aboard/.test(hint) ? 'last' : /Too many would die/.test(hint) ? 'deadly' : hint
    assert.equal(/You can leave people all the same/.test(hint), can, at(s, hint))
    seen[why] = (seen[why] ?? 0) + 1
  }
  assert.ok(Object.keys(seen).every((x) => ['sent', 'last', 'deadly'].includes(x)) && seen.sent > 0 && seen.deadly > 5, JSON.stringify(seen))
})

test('"Crews" shows all rooms that wait side by side, and first the one that matters most. A crew that starts next turn says so on its room, and nothing is yellow if no room is free', () => {
  let many = 0, one = 0, soon = 0, quiet = 0
  for (const start of STARTS) for (const s of states(range(1, 20), start, 2)) {
    const v = s.view, all = emptyRooms(s), kinds = new Set(v.hexes.filter((h) => h.waits).map((h) => h.module)), at_ = crewsAt(s)
    if (v.over) continue
    assert.equal(all.length, kinds.size, at(s))
    if (s.can.staff && all.length > 1) {
      many++
      const html = sheet(s, { menu: at_ })
      assert.deepEqual(buttonsOf(html).filter((b) => b.do?.startsWith('crew ')).map((b) => b.do), all.map((h) => `crew ${h.q},${h.r} on`), at(s))
      for (const h of all) assert.ok(typeof s.after(`crew ${h.q},${h.r} on`) !== 'string', at(s, h.module!))
      const [food, energy] = [v.short.food, v.short.energy]
      if (food !== null && kinds.has('farm') && (energy === null || food < energy)) assert.equal(all[0].module, 'farm', at(s, 'food ends'))
      if (energy !== null && kinds.has('reactor') && (food === null || energy < food)) assert.equal(all[0].module, 'reactor', at(s, 'energy ends'))
    } else { one++; assert.equal(at_, all.length ? `${all[0].q},${all[0].r}` : 'crews', at(s)) }
    const page = hexes(s, place, null, null)
    for (const h of v.hexes.filter((x) => x.crew && !x.works && !x.job && x.module)) { soon++; assert.match(words(page.match(new RegExp(`data-hex="${h.q},${h.r}".*?</button>`, 's'))![0]), new RegExp(`from turn ${v.turn + 1}`), at(s, h.module!)) }
    if (v.idle && !kinds.size && v.year.birthIn !== null) { quiet++; assert.doesNotMatch(top(s).match(/<button[^>]*id="store-crews"/)![0], /warn|bad|can/, at(s)); assert.doesNotMatch(words(dialOf(s, false, ui())), /no crew/, at(s)) }
  }
  assert.ok(many > 5 && one > 100 && soon > 10 && quiet > 10, `${many} choices, ${one} others, ${soon} start later, ${quiet} without a room`)
})

test('the last moment to ask names its price: in the line at the top, in the hint of "Ask", and under the bright button', () => {
  let hurt = 0, end = 0, free = 0
  for (const s of states(range(1, 30), 'full', 1)) {
    const v = s.view, names = /last moment to ask ([^:]*):/.exec(s.why)?.[1].split(' or ')
    if (!names || v.over) continue
    const line = words(strip(v, s.why, false)), plate = words(dialOf(s, false, ui()).match(/<p class="note"[^>]*>(.*?)<\/p>/)![1]), all = v.colonies.filter((c) => names.includes(c.name)), after = all.map((c) => later(s, `ask ${c.id}`).view.colonies[c.id - 1])
    for (const [i, c] of all.entries()) {
      const dead = after[i].state === 'dead', weak = c.state === 'strong' && after[i].state === 'struggling'
      assert.equal(new RegExp(`it would be the end of [^.]*${c.name}`).test(line), dead, at(s, line))
      if (weak) assert.match(line, new RegExp(`${c.name}[^,.]* will struggle for good`), at(s, line))
      if (dead) end++; else if (weak) hurt++; else free++
    }
    if (v.flight && /Only now: ask/.test(plate)) assert.equal(/ But /.test(plate), all.some((c) => c.ask.hurried), at(s, plate))
    if (v.flight) assert.ok(flightOf(s)[3].tip.startsWith(line), at(s, 'the hint'))
  }
  assert.ok(hurt > 3 && end > 0, `${hurt} hurt, ${end} end, ${free} for nothing`)
})

test('what is new is on top of the letters, and nothing says "click" to somebody who plays with the keys', () => {
  let news = 0
  for (const start of STARTS) for (const s of states(range(1, 6), start, 5)) {
    const all = [...letters(s, ui()).matchAll(/data-mail="(\w+)".*?<\/button>/gs)].map((m) => /class="new"/.test(m[0]))
    assert.equal(all.length, 3)
    assert.ok(!all.some((x, i) => x && i > 0 && !all[i - 1]), at(s, `${all}`))
    if (all.includes(true)) news++
  }
  assert.ok(news > 20, `${news} with news`)
  assert.doesNotMatch(file('src/screen/panels.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /\bclick/i)
})

test('a sheet at the bottom has no fixed height: it grows upward with its words, and scrolls only if the window ends', () => {
  const css = file('src/screen/style.css'), rule = (name: string) => css.match(new RegExp(`^${name.replace(/[#>.]/g, '\\$&')} \\{([^}]*)\\}`, 'm'))![1]
  assert.match(rule('#console'), /bottom: /)
  assert.doesNotMatch(rule('#console'), /(^|[ ;])(height|top):/)
  assert.match(rule('#console > .in'), /min-height: var\(--low\); max-height: calc\(100vh/)
  assert.match(file('index.html'), /id="console".*<div class="in" data-scroll>/)
})

test('the bright button never leads to a question where nothing can be done, and nobody is told that a container may leave if none can', () => {
  let n = 0
  for (const start of STARTS) for (const s of states(range(1, 40), start, 2)) {
    const v = s.view, can = (...all: string[]) => all.some((c) => typeof s.after(c) !== 'string')
    if (!v.stop) continue
    const to = leads(s, null), box = can('home hold', 'home container', ...v.colonies.flatMap((c) => ['container', ...STORES].map((x) => `help ${c.id} ${x}`)))
    if (to === 'send') { n++; assert.ok(box || can(...v.colonies.map((c) => `ask ${c.id}`)), at(s, 'send')) }
    if (to === 'load') assert.ok(can(...STORES.map((x) => `load ${x}`)), at(s, 'load'))
    if (to === 'stay') assert.ok(can('leave 1'), at(s, 'stay'))
    if (/may leave from here/.test(words(dialOf(s, false, ui())))) assert.ok(box, at(s, 'a container'))
  }
  assert.ok(n > 8, `${n} times`) // seldom: as soon as a world is picked, the button flies
})

test('a new letter of a person lies there large and whole, and every letter in the column can be opened', () => {
  let n = 0, sad = 0
  for (const start of STARTS) for (const s of states(range(1, 8), start, 6)) {
    const v = s.view, all = posted(s), column = letters(s, ui({ mail: { people: true, earth: true, ship: true } })), of = (id: number) => tell(v, v.news[v.news.length - 1 - id])
    if (v.over) { assert.equal(all.length, 0); continue }
    assert.deepEqual([...all].sort(), v.news.flatMap((m, i) => (m.arrives > s.since && tell(v, m).who !== 'ship' ? [v.news.length - 1 - i] : [])).sort(), at(s, 'what is new'))
    if (all.length > 1 && all.some((x) => of(x).gain && !of(x).glad)) { sad++; assert.ok(of(all[0]).gain && !of(all[0]).glad, at(s, 'bad news first')) }
    for (const m of column.matchAll(/data-letter="(\d+)".*?<\/button>/gs)) { const t = of(Number(m[1])); n++; for (const html of [m[0], post(s, ui({ post: [Number(m[1])] }))]) assert.ok(words(html).includes(words(t.text)) && words(html).includes(words(t.from)), at(s, t.text)) }
    if (all.length > 1) assert.ok(words(post(s, ui({ post: all }))).includes(`Next letter: ${all.length - 1} more`), at(s))
  }
  assert.equal(post(play1(), ui()), '')
  assert.ok(n > 1000 && sad > 0, `${n} letters, ${sad} times bad news with others`)
})
const play1 = () => new Session({ seed: 1, start: 'full', commands: [] })

test('when a child is missing, the small picture of the class shows an empty chair, and always the faces of others', () => {
  let n = 0
  for (const start of STARTS) for (const s of states(range(1, 10), start, 5)) {
    const v = s.view, p = classNear(v), w = 0.955 * p.zoom, h = w * 0.85, left = 0.0225 + (0.955 - w) * p.x, top = 0.0225 + (0.955 - h) * (1 - p.y), inside = ([a, b]: readonly [number, number]) => a > left && a < left + w && b > top && b < top + h
    const faces = SEATS.filter((x, i) => !p.lost.includes(i) && !p.away.includes(i) && inside(x.child[3])).length
    assert.ok(faces > 0 || v.home.children - p.away.length < 9, at(s, `${v.home.children} children, ${p.away.length} away, and nobody is in the picture`))
    if (p.lost.length) { n++; assert.ok(p.lost.some((i) => inside(SEATS[i].candle)), at(s, 'no empty chair is in the picture')) }
  }
  assert.ok(n > 40, `${n} pictures`)
})

test('the cards of the building panel always stand in the same places', () => {
  let n = 0
  for (const start of STARTS) for (const s of states(range(1, 8), start, 6)) {
    if (s.view.over) continue
    for (const [h, more] of [...s.view.hexes.filter((x) => !x.module && !x.job).slice(0, 1).map((x) => [x, []] as const), ...s.rim().slice(0, 1).map((x) => [x, ['hull']] as const)]) {
      const html = sheet(s, { menu: `${h.q},${h.r}` })
      if (!html.includes('class="options')) continue
      n++
      assert.deepEqual([...html.matchAll(/data-art="room:([a-z]+)/g)].map((m) => (m[1] === 'bare' ? 'hull' : m[1])).slice(-BUILDABLE.length - more.length), [...BUILDABLE, ...more], at(s, `${h.q},${h.r}`))
    }
  }
  assert.ok(n > 100, `${n} panels`)
})

test('the words around people are right: how many come and die, who is safe, and nobody is promised too much', () => {
  const wrong = new Map<string, string>()
  let small = 0
  const NEVER = [/\b1 (crews|children|turns|supplies|steps)\b/, /\b([2-9]|\d\d+) (crew|child|turn|step)\b(?! (home|of|for))/, /\bcrews (comes|stays|dies|goes)\b/, /\b1 crew (come|stay|die|go)\b/, /as bad as it can get/i, /as agreed/i, /each homes/i, /nobody dies(?! (on your ship|here))/i]
  for (const { where, parts } of drawn()) for (const [name, html] of Object.entries(parts)) if (!name.startsWith('hexes')) {
    for (const re of NEVER) { const m = re.exec(words(html)); if (m && !wrong.has(m[0])) wrong.set(m[0], `“${words(html).slice(Math.max(0, m.index - 40), m.index + 50)}” ${name}${where}`) }
    for (const m of html.matchAll(/<(\w+)[^>]*class="[^"]*\bbad\b[^"]*"[^>]*>([^<]*)/g)) assert.doesNotMatch(m[2], /nobody (will be|is) lost/i, `${name}${where}: good news in red`)
  }
  assert.deepEqual([...wrong.values()], [])
  for (const s of states(range(1, 40), 'full', 1e9)) for (const c of s.view.colonies) if (c.state === 'strong' && c.alive < 2) { small++; assert.ok(words(colonies(s, ui({ colony: c.id }))).includes('small, but safe'), at(s, c.name)) }
  assert.ok(small > 2, `${small} small colonies`)
})

// ================================================================================================ the numbers that are always there
test('the numbers at the top, the class and the goals are those of the rules', () => {
  for (const start of STARTS) for (const s of states(range(1, 7), start, 4)) {
    const v = s.view, line = top(s), cell = (id: string) => words(line.match(new RegExp(`id="store-${id}".*?</button>`, 's'))![0]), sum = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '±0')
    for (const x of ['food', 'energy'] as const) assert.ok(cell(x).includes(`${v.stores[x]} ${sum(v.year[x])}`) || v.over, at(s, `${x}: ${cell(x)}`))
    assert.ok(cell('materials').includes(` ${v.stores.materials} `) && cell('crews').includes(` ${v.crews} /${v.beds} `) && cell('hold').includes(` ${v.stored} /${v.capacity} `) && cell('knowledge').includes(` ${v.knowledge.have} `), at(s, words(line)))
    assert.ok(words(line).includes(`Turn ${v.turn} ${v.over ? 'The end' : v.stop ? (v.stop.last ? `Last world: ${N.worlds} of ${N.worlds}` : v.stop.number ? `World ${v.stop.number} of ${N.worlds}` : 'Earth') : `${v.flight!.world?.name ?? 'The edge'} in ${turns(v.flight!.left)}`}`), at(s, words(line)))
    const learn = worth(v).length
    assert.ok(learn <= v.tree.filter((x) => !x.problem).length, at(s, 'nobody can pay for it'))
    if (!v.over) assert.equal(/learn now/.test(cell('knowledge')), learn > 0, at(s, cell('knowledge')))
    const page = earth(v), html = goals(v)
    assert.ok(words(page).startsWith(`${v.home.children} ${v.home.children === 1 ? 'child' : 'children'}`), at(s, words(page)))
    assert.ok(page.includes(`<small>${v.over ? 'At the end' : 'Now'}</small><b>${stepName(v.need, v.home.step)}</b>`), at(s, 'how it is on Earth now'))
    assert.equal([...page.matchAll(/<li class="([^"]*)" data-tip="step (\d)"/g)].filter((m) => / now /.test(` ${m[1]} `)).map((m) => m[2]).join(), `${v.home.step}`, at(s, 'the scale'))
    const marks = [...page.matchAll(/data-tip="step (\d)"><i[^>]*>(.*?)<\/i>/g)].filter((m) => m[2] === '▼').map((m) => Number(m[1])), will = v.over ? [] : (v.home.ahead ? [v.home.ahead] : v.stop!.next!.map((x) => x.home)).map((x) => x.step)
    assert.deepEqual(marks, [...new Set(will)].filter((x) => x !== v.home.step).sort(), at(s, 'how it will be when you land'))
    if (!v.over) for (const f of v.home.flying.slice(0, 2)) assert.ok(words(page).includes(`Turn ${f.arrives}: ${steps(f.steps)} ${f.of ? `from ${f.of}` : 'better'}`) || v.home.flying.length > 2, at(s, 'what is on its way'))
    if (!v.over && v.home.flying.length > 2) assert.ok(words(page).includes(`and ${v.home.flying.length - 1} more until turn ${v.home.flying.at(-1)!.arrives}`), at(s, 'all that is on its way'))
    if (!v.over && v.home.step < N.lost.length - 1) assert.ok(words(page).includes(`${v.home.next} ${v.home.next === 1 ? 'turn' : 'turns'} ${v.flight?.hole ? `outside until worse, ${Math.ceil(v.home.next / N.holeTime)} for you` : 'until worse'}`), at(s, words(page)))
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
    else if (all.length) assert.ok(line.includes(`room costs ${Math.min(...costs(empty.length ? empty : s.rim()))}`), at(s, line))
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
  for (const x of [`Every ${turns(N.worseEvery)} it gets 1 step worse`, `If ${crews(2)} live, the colony is strong. After ${turns(N.readyAfter)} a colony can send Earth ${N.sends.struggling} to ${steps(N.sends.wanted)}, once`, `for each of your turns, ${N.holeTime} pass on Earth`, ...SIDES.map((x) => `★ at ${N.stars[x].join(', ')}`), ...Object.values(SUN).map((x) => x.name)]) assert.ok(how.includes(x), x)
  for (const start of STARTS) for (const seed of [2, 5, 9]) {
    const e = new Session({ seed, start, commands: play(seed, start) }).view, html = words(classPage(e)), gone = lostNames(e)
    assert.ok(html.includes(`${cap(children(e.home.children))} in the class`) && gone.length === N.children - e.home.children && (gone.length ? gone.every((x) => html.includes(x)) : /Nobody is lost/.test(html)) && html.includes(`“${stepName(e.need, e.home.step)}”`), html)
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

test('the panel of Earth in a low window: what is lost stands there whole, and what Earth takes for it is a hint. "step 3" never breaks apart', () => {
  let more = 0
  for (const start of STARTS) for (const s of states(range(1, 12), start, 4)) {
    const v = s.view, html = earth(v), lines = [...html.matchAll(/<p class="fate [^"]*" (?:data-tip="([^"]*)")?>(.*?)<\/p>/g)]
    assert.equal(lines.length > 0, !v.over, at(s))
    for (const [, tip, line] of lines) {
      const short = words(line.replace(/<span class="more">.*?<\/span>/g, '')) // what the low window leaves
      assert.ok(/(will be lost|lost)\s?\.$/.test(short) && short.length <= 38, at(s, short))
      if (/Earth (will take|takes)/.test(words(line))) { more++; assert.ok(tip && /Earth (will take|takes)/.test(tip) && !/Earth/.test(short), at(s, words(line))) }
    }
    assert.doesNotMatch(html.replace(/<[^>]*>/g, '|'), /step \d/, at(s, 'a place where the line can break'))
  }
  assert.ok(more > 5, `${more} deliveries that Earth takes`)
  assert.ok(cssRules().some(({ selector, body }) => /#left\.flat #earth/.test(selector) && selector.includes('.fate .more') && /display: none/.test(body)), 'the low window hides the rest')
})

test('style.css: no "font" with "inherit" in it, because a browser drops that and the build then drops more, and the band behind the words of a card reaches its last line. What Earth is on the next landing is cut only in a panel too low for two lines', () => {
  for (const { selector, body } of cssRules()) assert.doesNotMatch(body, /(^|[;{\s])font:[^;]*\S\s+inherit/, selector)
  const bands = cssRules().filter(({ selector, body }) => selector.includes('.kinds .node') && selector.includes('.name') && /background/.test(body) && !selector.includes('.kinds .node >'))
  assert.ok(bands.length >= 2, 'the band of a chosen card, and of one under the mouse')
  for (const { selector } of bands) assert.ok(selector.includes('.when'), selector)
  for (const { selector, body } of cssRules()) if (selector.includes('.need')) assert.doesNotMatch(body, /nowrap|ellipsis/, selector) // the rules inside of @container are not in this list
  assert.match(file('src/screen/style.css'), /#left\.flat #earth \{ container: earth \/ size; \}.*@container earth \(max-height: [\d.]+rem\) \{ #left:not\(\.stairs\) \.need p:nth-child\(2\) \{ white-space: nowrap;/)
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
