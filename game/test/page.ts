/** What the tests of the page share: whole runs to look at, every part of the page at one moment, and small tools to ask it questions. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CARELESS, PLAN, PLANS, playRun, type Plan } from '../play/player.ts'
import { N, type Module } from '../src/rules/numbers.ts'
import { act, newRun, Refusal, replay, type Run, type Start } from '../src/rules/run.ts'
import { view, type View } from '../src/rules/view.ts'
import { howToPlay } from '../src/screen/howto.ts'
import { ask, classPage, endOfRun, keysPage, menu, rules, settingsPage, title } from '../src/screen/pages.ts'
import { chartMap, colonies, consoleOf, dialOf, earth, goals, hexes, HOLE_SIZE, letters, map, missing, newUi, OPEN, post, SHOTS, stepsOf, strip, sunSize, tipOf, tools, top, tree, views, worldSize, type Step, type Ui } from '../src/screen/panels.ts'
import { Session, type Saved } from '../src/screen/session.ts'
import { chart, system } from '../src/screen/system.ts'
import { lastWord } from '../src/text/words.ts'

export const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
/** A limit has one home, the table in the design. */
export function limit(row: string, nth = 0): number {
  const line = file('../design/interface-rules.md').split('\n').find((l) => l.startsWith(`| ${row} |`)), found = line?.split('|').slice(2).join(' ').match(/\d[\d.]*/g)?.[nth]
  assert.ok(found, `no limit "${row}" in design/interface-rules.md`)
  return Number(found)
}
export const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

// ------------------------------------------------------------------------------------------------ whole runs
export const STARTS: Start[] = ['first', 'full']
/** People who play differently: they see letters, prices and empty chairs that others never see. */
export const WAYS: Plan[] = [PLAN, PLANS.giver, PLANS.impatient, { ...CARELESS, send: 'never', help: 'never' }, PLANS.engineer, PLANS.founder, { ...PLAN, leave: 1, help: 'always' }]
/** The commands of a whole run. Many tests look at the same runs, so each is played once. */
const played = new Map<string, string[]>()
export function play(seed: number, start: Start, plan: Plan = WAYS[seed % WAYS.length]): string[] {
  const key = `${seed} ${start} ${JSON.stringify(plan)}`
  if (!played.has(key)) played.set(key, playRun(newRun(seed, start), plan).commands)
  return played.get(key)!
}
/** Every state of some whole runs, or only some of them: every nth one, the landings, and the end. */
export function* states(seeds: number[], start: Start, every = 1, plan?: Plan) {
  for (const seed of seeds) {
    const commands = play(seed, start, plan), s = new Session({ seed, start, commands: [] })
    yield s
    for (const [i, c] of commands.entries()) {
      assert.ok(s.do(c), `world ${seed}: ${c}: ${s.note}`)
      if (i % every === 0 || s.view.over || (c === 'end' && s.view.stop)) yield s
    }
  }
}
export const at = (s: Pick<Session, 'view' | 'saved'>, what = '') => `${what} on turn ${s.view.turn} of world ${s.view.seed} (${s.view.start}, ${s.saved.commands.length} commands)`
/** The run on this page, some commands later. */
export const press = (s: Session, ...commands: string[]) => { const t = new Session({ ...s.saved, commands: [...s.saved.commands] }); for (const c of commands) assert.ok(t.do(c), `${at(s, c)}: ${t.note}`); return t }
/** The same moment, with an answer to everything that the ship cannot leave without. So the player only flies on. If nothing is open, it is the same run, and no copy of it. */
export const ready = (s: Session) => { if (!missing(s).length) return s; const t = press(s); for (const id of missing(t)) assert.ok((id === 'offer' ? ['offer no', 'offer yes'] : ['route left']).some((c) => t.do(c)), at(s, id)); return t }
/** What the rules make of this moment some commands later. It knows no page, so it is many times faster than a run on the screen: for tests that fly on and look what comes. */
export class Later {
  readonly #run: Run
  readonly saved: Saved
  note = ''
  constructor({ seed, start, commands }: Saved) { this.saved = { seed, start, commands: [...commands] }; this.#run = replay(seed, start, commands) }
  get view(): View { return view(this.#run) }
  do(c: string): boolean {
    try { act(this.#run, c) } catch (e) { if (!(e instanceof Refusal)) throw e; this.note = e.message; return false }
    this.saved.commands.push(c)
    return true
  }
  /** Ends this turn, with an answer to everything that the ship cannot leave without. */
  fly(): this {
    const st = this.view.stop
    if (st?.offer?.asks) assert.ok(this.do('offer no') || this.do('offer yes'), at(this, this.note))
    if (st?.next && st.route === null) assert.ok(this.do('route left'), at(this, this.note))
    assert.ok(this.do('end'), at(this, this.note))
    return this
  }
  /** Flies on until the run is over. */
  end(): View { while (!this.view.over) this.fly(); return this.view }
}
export const later = (s: { saved: Saved }, ...commands: string[]) => { const t = new Later(s.saved); for (const c of commands) assert.ok(t.do(c), `${at(s as Session, c)}: ${t.note}`); return t }
/** Looks at everything before it says what is wrong: so a fault is counted, and shown with its first examples. */
export const none = (wrong: string[], all: number) => assert.equal(wrong.length, 0, `${wrong.length} of ${all} are wrong:\n${wrong.slice(0, 4).join('\n')}`)
/** Somebody who closes the farms, or the reactors that give them light, and loads only materials: the crews starve one by one, until nobody is left. */
export function lostShip(seed: number, start: Start, room: Module = 'farm'): Session {
  let s = new Session({ seed, start, commands: [] })
  for (const h of s.view.hexes) if (h.module === room) s.do(`crew ${h.q},${h.r} off`)
  while (!s.view.over) { s = ready(s); while (s.view.stop?.loads && s.do('load materials')); assert.ok(s.do('end')) }
  return s
}

// ------------------------------------------------------------------------------------------------ the page, part by part
export const place = (q: number, r: number) => ({ x: 600 + q * 60 + r * 30, y: 300 + r * 52, size: 34 })
export const ui = (x: Partial<Ui> = {}): Ui => ({ ...newUi(), ...x })
export const opened = (s: Session): Step[] => stepsOf(s).filter((x) => !x.no).map((x) => x.id)
/** With the panel of Earth closed. */
export const blind = (x: Partial<Ui> = {}): Ui => ({ ...newUi({ ...OPEN, earth: false }), ...x })
/** What stands in the console when a question or a menu is open. */
export const sheet = (s: Session, x: Partial<Ui>): string => { const c = consoleOf(s, ui(x)); return c ? `<h2>${c.title}</h2>${c.art}<div>${c.body}</div>` : '' }
export const chartOf = (s: Session, shot: typeof SHOTS[number], area = { x: 300, y: 90, w: 840, h: 480 }) => chart(system(s.view, s.passed), shot, area, 16, { world: worldSize(s.view), sun: sunSize(s.view), hole: HOLE_SIZE })
/** The keys of all rooms, and of all places where the ship could grow. */
export const places = (s: Session) => [...s.view.hexes, ...s.rim()].map((h) => `${h.q},${h.r}`)
export const tips = (html: string) => [...html.matchAll(/data-tip="([^"]*)"/g)].map((m) => m[1])
/** Everything the page can show at this moment. few: without what looks the same in every place. */
export function draw(s: Session, few = false): Record<string, string> {
  const v = s.view, out: Record<string, string> = {
    top: top(s), earth: earth(v), goals: goals(v), colonies: colonies(s, ui()), letters: letters(s, ui()), 'letters, all open': letters(s, ui({ mail: { people: true, earth: true, ship: true } })), chart: chartMap(s), tools: tools(s, ui(), false), 'tools, hidden': tools(s, ui(), true),
    post: post(s, ui({ post: v.news.map((_, i) => i).slice(-1) })), 'tools, no Earth': tools(s, blind(), false), 'dial, no Earth': dialOf(s, false, blind()), strip: strip(v, s.why, false), under: strip(v, '', true), hexes: hexes(s, place, null, null), 'hexes, one open': hexes(s, place, '2,0', '3,0', false), dial: dialOf(s, false, ui()), flying: dialOf(s, true, ui()),
    tree: tree(s, ''), menu: menu(v), ask: ask(v, false) + ask(v, true), title: title(true, v) + title(false, v), class: classPage(v), word: `<p>${lastWord(v)}</p>`,
  }
  for (const shot of SHOTS) { out[`views, ${shot}`] = views(shot, true); out[`map, ${shot}`] = map(s, chartOf(s, shot)); out[`strip, ${shot}`] = strip(v, '', false, shot) }
  for (const x of v.tree) out[`tree, ${x.key}`] = tree(s, x.key)
  for (const c of v.colonies) out[`colony ${c.id}`] = colonies(s, ui({ colony: c.id }))
  for (const step of opened(s)) { out[`step ${step}`] = sheet(s, { step }); out[`dial of ${step}`] = dialOf(s, false, ui({ step })) }
  if (opened(s).includes('send')) for (const c of v.colonies) out[`send, colony ${c.id}`] = sheet(s, { step: 'send', colony: c.id })
  if (opened(s).includes('stay')) for (let stay = 1; stay <= (few ? Math.min(3, v.crews - N.mustStay) : v.crews - N.mustStay); stay++) out[`leave ${stay}`] = sheet(s, { step: 'stay', stay })
  const all = places(s), rim = all.slice(v.hexes.length)
  for (const key of few ? [...all.slice(0, v.hexes.length), ...rim.slice(0, 1)] : all) { out[`room ${key}`] = sheet(s, { menu: key }); if (out[`room ${key}`].includes('data-go="change"')) out[`change ${key}`] = sheet(s, { menu: `${key} change` }) }
  for (const key of ['food', 'energy', 'crews', 'materials', 'knowledge', 'hold', 'people', 'turn']) out[key] = sheet(s, { menu: key })
  if (v.over) out.end = endOfRun(v)
  out.tips = [...new Set(Object.values(out).flatMap(tips))].map((t) => `<div>${tipOf(s, t)}</div>`).join('')
  return out
}
/** The pages that are the same in every run. */
export const PAGES = (): Record<string, string> => ({ help: howToPlay(), 'rules, first': rules('first'), 'rules, full': rules('full'), settings: settingsPage(false, false), 'settings, other': settingsPage(true, true), keys: keysPage(null), 'keys, waiting': keysPage('next'), 'title, first visit': title(false, null), 'title, later': title(true, null) })

// ------------------------------------------------------------------------------------------------ what stands there
/** A number as the page writes it, with its own minus. */
export const minus = (x: string) => Number(x.replace('−', '-').replace('+', ''))
/** The first number behind these words, 0 if it is not there. */
export const number = (text: string, re: RegExp) => { const m = text.match(re); return m ? minus(m[1]) : 0 }
export const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
/** All that somebody can read or hear there: also the names of buttons without words, and the hints that are plain text. */
export const speech = (html: string) => `${words(html)} | ${[...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]).join(' | ')}`
/** Words that players never read: those of the design, a sun that is called a star, and Earth that is called home. */
export const FORBIDDEN = [
  /\b(hull|hex|hexes|flaws?|flawed|idle|modules?|spare room|traits?|Cradle|Ostara|orders?|loads|claims?|rivals?|focus|sealed|room to live)\b|\d stays? here\b(?!\.)/i,
  /\b(another|around|under|its|their|old|dead|red|blue|yellow|young|new|two) stars?\b(?! engines)|\bstars? (shines?|light|system)\b/i,
  /(?<!\bstays? at )\bhome\b/i,
]
/** Every button of a page: its attributes, its words, and whether it can be pressed. */
export const buttonsOf = (html: string) => [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, tag, inner]) => ({ tag, inner, says: words(inner), off: / disabled/.test(tag), do: /data-do="([^"]*)"/.exec(tag)?.[1] ?? null, go: /data-go="([^"]*)"/.exec(tag)?.[1] ?? null, id: / id="([^"]*)"/.exec(tag)?.[1] ?? null }))
const BLOCK = /^(p|div|ul|ol|li|table|h1|h2|h3|section|article|details|nav|header|footer|dl)$/, ALONE = /^(input|br|img)$/
/** Tags that close in the wrong order, or a block inside a paragraph or a button: a browser repairs both in its own way, and the page looks wrong. */
export function broken(html: string): string | null {
  const open: string[] = [], seen = new Set<string>()
  for (const [all, end, tag, rest, alone] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g)) {
    if (end) { const was = open.pop(); if (was !== tag) return `</${tag}> closes <${was}> in …${html.slice(0, 80)}`; continue }
    const id = / id="([^"]*)"/.exec(rest)?.[1]
    if (id && seen.has(id)) return `two things are called ${id}`
    if (id) seen.add(id)
    if (alone || ALONE.test(tag)) continue
    if (open.includes('p') && BLOCK.test(tag)) return `<${tag}> in a <p>: ${all}`
    if (open.includes('button') && /^(button|h2|h3|ul|ol|table)$/.test(tag)) return `<${tag}> in a <button>: ${all}`
    open.push(tag)
  }
  return open.length ? `<${open.join('> <')}> stays open` : null
}
