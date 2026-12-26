/** Joins the page, the pictures, the session and the guide. */
import type { Kind } from '../rules/numbers.ts'
import type { Start } from '../rules/run.ts'
import type { View } from '../rules/view.ts'
import { makeSetup } from '../rules/world.ts'
import { lastWord, remember, spoken } from '../text/words.ts'
import { Guide, GUIDED, HIDDEN } from './guide.ts'
import { howToPlay } from './howto.ts'
import { frame, type FrameKind, type Hole } from './hud.ts'
import { landOf, lookOf } from './looks.ts'
import { ask, classPage, endOfRun, keysPage, menu, rules, settingsPage, title } from './pages.ts'
import { chartMap, classState, colonies, consoleOf, dialOf, earth, flightOf, freeToGrow, goals, hexes, HOLE_LOW, HOLE_SIZE, isLow, kindOf, leads, letters, map, missing, newUi, nextStep, OPEN, PANELS, picture, readyNow, SHOTS, sign, stepsOf, strip, sunSize, tipOf, tools, top, tree, views, worldSize, type Group, type PanelId, type Step, type Ui } from './panels.ts'
import { Session, type Saved } from './session.ts'
import { actionOf, firstKeys, letterOf, load, rebind, settings, type Action } from './settings.ts'
import { startStage } from './stage.ts'
import { chart, system, type Box, type Chart, type Shot } from './system.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const of = (id: string) => document.querySelector<HTMLElement>(`#${id} > .in`)!
const game = $('game'), world = $('world'), dialog = $<HTMLDialogElement>('dialog'), coach = $('coach'), spot = $('spot'), tip = $('tip'), cover = $('cover')
const parts = { top: of('top'), strip: $('strip'), tools: $('tools'), earth: of('earth'), goals: of('goals'), colonies: of('colonies'), views: $('views'), chart: of('chart'), letters: of('letters'), console: of('console'), dial: $('dial'), tree: of('tree'), word: of('word'), map: $('map'), hexes: $('hexes') }
const PANEL: Record<PanelId, HTMLElement> = { earth: $('earth'), goals: $('goals'), colonies: $('colonies'), map: $('chart'), letters: $('letters') }
const stage = startStage($('canvas'))
const BEAT = 450 // milliseconds in which an answer can be seen, before the next question takes its place. A double click ends in it

let start: Start = 'first', session = new Session({ seed: anySeed(), start, commands: [] }), begun = false, guide = new Guide(false)
let ui: Ui = newUi(), hidden = false // hidden: only the world, and one button that brings the panels back
const room = () => (/^-?\d+,/.test(ui.menu ?? '') ? ui.menu!.split(' ')[0] : null) // the room that is open
let beat = 0
let pressed = '' // what the last click was on
let flying = false, hurry = false, halt = false, wake = () => {}
let wish: { shot: Shot; of: string } | null = null // what the player wants to look at, until something else happens
let far = false, opening = false // this flight is shown on the map. A run begins with a look at everything
let rem = 16
let cursor: string | null = null, byKey = false, waiting: Action | null = null
let latest: PanelId | null = null // the panel that was opened last
let looking: 'word' | 'back' | null = null // the run is over, and the player reads the last message under the whole way, or looks back at it once more
let asked = 'same' // what starts if the player says yes: the same worlds again, or one of the ways to play

function anySeed() { return 1 + Math.floor(Math.random() * 999_999) }
const memory = {
  read(key: string) { try { return localStorage.getItem(key) } catch { return null } },
  write(key: string, text: string | null) { try { if (text === null) localStorage.removeItem(key); else localStorage.setItem(key, text) } catch { /* a private window forgets it */ } },
}
const played = () => memory.read('played') === 'yes'
Object.assign(window, { run: () => session.saved }) // for playtests and for reports of faults: every run can be played again from this

/** ?seed=101&start=full opens one run directly, for a test or to show somebody the same worlds. do=end;end opens it in the middle. */
function fromAddress(): Saved | null {
  const p = new URLSearchParams(location.search), seed = Number(p.get('seed'))
  return Number.isInteger(seed) && seed > 0 ? { seed, start: p.get('start') === 'full' ? 'full' : 'first', commands: p.get('do')?.split(';').filter(Boolean) ?? [] } : null
}

// ------------------------------------------------------------------------------------------------ the run is kept after every action
/** check: what the run was like when it was kept. With other rules the same commands lead somewhere else, and then it is not offered. */
interface Kept { run: Saved; check: string; step: Step | null; since: number; looked: string[]; said: string[]; guide: unknown }
const checkOf = (v: View) => [v.turn, v.home.children, v.crews, v.stores.food, v.stores.energy, v.stores.materials, v.knowledge.have, v.colonies.length].join(' ')
let onlyLook = false // a run from the address is not kept: it would take the place of the player's own
function keepRun() {
  if (!begun || onlyLook) return
  const v = session.view
  memory.write('run', v.over || !session.saved.commands.length ? null : JSON.stringify({ run: session.saved, check: checkOf(v), step: ui.step, since: session.since, looked: [...session.looked], said: said(), guide: guide.saved } satisfies Kept))
}
const said = (): string[] => { try { const x = JSON.parse(memory.read('said') ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
/** The run that was kept, if it still plays to the same end with the rules of today. */
function kept(): { session: Session; kept: Kept } | null {
  try {
    const x = JSON.parse(memory.read('run') ?? 'null') as Kept | null
    if (!x) return null
    const s = new Session(x.run)
    if (!s.view.over && checkOf(s.view) === x.check) return { session: s, kept: x }
  } catch { /* another version of the rules, or not ours */ }
  memory.write('run', null)
  return null
}

/** A new run never has the need or the ship of the run before it. */
function newSeed(): number {
  const last = memory.read('last')?.split(' ') ?? []
  for (let i = 0; ; i++) { const seed = anySeed(), { need, ship } = makeSetup(seed, 'full'); if (i > 200 || (need !== last[0] && ship !== last[1])) return seed }
}
/** Start a run: 'same' for the same worlds again, or a way to play. */
function play(mode: string) {
  onlyLook = false
  if (mode === 'same') begin({ seed: session.saved.seed, start })
  else begin({ seed: mode === 'guide' ? GUIDED : mode === 'full' ? newSeed() : anySeed(), start: mode === 'full' ? 'full' : 'first' }, mode === 'guide')
}
function begin(saved: Saved | { seed: number; start: Start }, guided = false, back: Kept | null = null) {
  settle()
  if (begun) memory.write('said', JSON.stringify(spoken())) // other people write in the next run, and nobody says the same again
  try { remember(back?.said ?? said()) } catch { remember([]) }
  start = saved.start
  session = new Session({ commands: [], ...saved })
  if (Number.isInteger(back?.since)) session.since = back!.since // the same letters are new
  if (Array.isArray(back?.looked)) session.looked = new Set(back!.looked)
  guide = new Guide(guided || !!back?.guide, back?.guide)
  memory.write('last', `${session.view.need} ${session.view.ship}`)
  ui = { ...newUi(ui.open), step: back?.step ?? (guided ? null : nextStep(session)) } // the guide begins with the ship, and opens every question itself
  cursor = wish = looking = null
  hidden = false
  begun = true
  opening = !session.saved.commands.length
  shut()
  for (const p of document.querySelectorAll('[data-scroll]')) p.scrollTop = 0
  ready()
}
/** The first screen offers the run that was kept. */
function goOn() {
  if (begun && !session.view.over) return shut()
  const x = kept()
  if (x) begin(x.session.saved, false, x.kept)
  else paint()
}
/** Ask for the pictures that this run may show soon, so that nobody has to wait for them. */
function ready() {
  const v = session.view, near = [...(v.stop?.next ?? []), ...(v.flight?.world ? [v.flight.world] : [])], grounds = new Set(near.map((w) => landOf(lookOf(v.seed, w.name, w.traits))))
  const offers = [v.stop?.offer?.what, ...near.map((w) => w.offer)].filter(Boolean)
  stage.prepare(['class_full', 'class_empty', 'class_d', 'end', 'end_d', ...[...grounds].flatMap((g) => [`map_${g}`, `land_${g}`, `land_${g}_d`]), ...offers.flatMap((o) => [`offer_${o}`, `offer_${o}_d`])])
}

// ------------------------------------------------------------------------------------------------ the page
const KEYS = ['id', 'data-do', 'data-go', 'data-hex', 'data-menu', 'data-node', 'data-mail'], written = new WeakMap<HTMLElement, string>()
let putting = false // the focus goes back to where it was: that is no reason for a hint
/** Put new HTML into a part, if it is new. The key focus and what is scrolled stay as they were. If the button is used up, the focus goes to the next useful one of the same card. */
function put(part: HTMLElement, html: string) {
  if (written.get(part) === html) return
  written.set(part, html)
  const old = document.activeElement, inside = old && part.contains(old) && old !== part, at = part.scrollTop
  const key = inside ? KEYS.map((a) => [a, old.getAttribute(a)]).find(([, x]) => x !== null) : null, card = inside ? [...part.querySelectorAll('.card, .cols > div, .sheet')].filter((c) => c.contains(old)).map((c) => `${c.className} ${c.parentElement!.className} ${[...c.parentElement!.children].indexOf(c)}`).at(-1) : null
  part.innerHTML = html
  part.scrollTop = at
  putting = true
  if (key) part.querySelector<HTMLElement>(`[${key[0]}="${key[1]}"]:not([disabled])`)?.focus({ preventScroll: true })
  if (inside && document.activeElement === document.body && byKey) {
    const same = [...part.querySelectorAll('.card, .cols > div, .sheet')].find((c) => `${c.className} ${c.parentElement!.className} ${[...c.parentElement!.children].indexOf(c)}` === card)
    enter(same && buttons(same).some(useful) ? same : part)
  }
  putting = false
}
const buttons = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('button:not([disabled]), summary')].filter((b) => b.checkVisibility({ visibilityProperty: true }) && b.tabIndex >= 0)
const useful = (b: HTMLElement) => !b.matches('.x, .link')
/** Put the key focus on the first thing in a part that can be chosen. */
function enter(part: Element | null) {
  if (wants?.isConnected && !coach.hidden && wants.checkVisibility() && (coach.contains(wants) || part?.contains(wants))) return wants.focus({ preventScroll: true }) // the guide comes first
  const list = part ? buttons(part) : []
  ;(list.find((b) => b.matches('[aria-pressed=true], .ready')) ?? list.find(useful) ?? $('fly')).focus({ preventScroll: true }) // never on "Take it back": a second Enter would undo the first
}
const say = (e: HTMLElement, text: string) => { if (e.innerHTML !== text) e.innerHTML = text }

/** What fills the window: a map when you choose a world and while turns pass, and else your ship. */
const now = () => `${flying} ${ui.step} ${ui.menu} ${session.view.stop?.number}`
function shot(): Shot {
  const v = session.view, next = v.stop?.next
  if (wish && wish.of !== now()) wish = null
  return wish?.shot ?? (looking ? 'suns' : flying ? (far ? (v.flight?.world?.newSun ? 'suns' : 'sun') : 'ship') : ui.step === 'next' && !ui.menu && next ? (next[0].newSun ? 'suns' : 'sun') : 'ship')
}
function lookAt(x: Shot) {
  if (flying) return
  wish = { shot: x, of: now() }
  ui.tree = null
  hideTip()
  render()
}

/** The biggest part of the window that no open panel covers. Your ship and the maps are wide, so width counts less than height. */
function free(): Box {
  const W = innerWidth, H = innerHeight, all: Box[] = []
  for (const e of [$('top'), parts.tools, parts.views, ...Object.values(PANEL), $('console'), parts.dial, $('word')]) {
    if (!e.checkVisibility()) continue
    const b = e.getBoundingClientRect(), top = e.id === 'top', pad = 0.4 * rem
    all.push(top ? { x: b.x, y: 0, w: b.width, h: Math.max(b.height + 2.4 * rem, shot() === 'ship' ? 0 : parts.strip.getBoundingClientRect().bottom) } : { x: b.x - pad, y: b.y - pad, w: b.width + 2 * pad, h: b.height + 2 * pad })
  }
  const left = [0, ...all.map((b) => b.x + b.w)], up = [0, ...all.map((b) => b.y + b.h)], right = [W, ...all.map((b) => b.x)], down = [H, ...all.map((b) => b.y)]
  let best: Box = { x: 0, y: 0, w: W, h: H }, most = -1
  for (const x of left) for (const y of up) for (const r of right) for (const d of down) {
    const w = r - x, h = d - y
    if (w < 8 * rem || h < 6 * rem) continue
    const score = Math.min(w / 1.75, h) + 0.0001 * w * h / rem
    if (score > most && !all.some((b) => b.x < r - 1 && b.x + b.w > x + 1 && b.y < d - 1 && b.y + b.h > y + 1)) { most = score; best = { x, y, w, h } }
  }
  return best
}
/** Where everything on the map is. */
function plan(area: Box): Chart {
  const v = session.view
  const low = isLow(area, rem), c = chart(system(v, session.passed), shot(), area, rem, { world: worldSize(v, low), sun: sunSize(v), hole: low ? HOLE_LOW : HOLE_SIZE })
  if (c.shot !== 'ship') return c
  const rooms = [...v.hexes, ...session.rim()].map((h) => stage.place(h.q, h.r)), on = (b: Box) => rooms.some((p) => covers({ left: p.x - p.size * 0.8, right: p.x + p.size * 0.8, top: p.y - p.size * 0.7, bottom: p.y + p.size * 0.7 }, b.x, b.y, b.w, b.h) > 0)
  const line = parts.strip.getBoundingClientRect()
  return { ...c, worlds: c.worlds.map((w) => (w.tag && (on(w.tag) || covers(line, w.tag.x, w.tag.y, w.tag.w, w.tag.h) > 0) ? { ...w, tag: null } : w)) } // a world behind your ship, or behind the line at the top, keeps its name for itself
}

/** Draw the frame of every panel for its real size. A window in it is a hole, so that nothing of the panel lies before the deep picture. */
function dress(root: ParentNode = document) {
  for (const f of root.querySelectorAll<SVGElement>('svg.frame')) {
    const p = f.parentElement!
    if (!p.checkVisibility()) continue
    const b = p.getBoundingClientRect(), kind = f.dataset.frame as FrameKind, cut = p.querySelector('[data-scroll], .scroll')?.getBoundingClientRect(), name = kind === 'top' ? $('turn') : p.querySelector<HTMLElement>(':scope > h2')
    const holes = [...p.querySelectorAll<HTMLElement>('[data-window]')].filter((w) => w.checkVisibility({ visibilityProperty: true })).map((w): Hole => {
      const r = w.getBoundingClientRect(), in_ = cut && w.closest('[data-scroll], .scroll') ? cut : b, y = Math.max(r.top, in_.top), h = Math.min(r.bottom, in_.bottom) - y
      return { x: r.left - b.left, y: y - b.top, w: r.width, h: Math.max(0, h) }
    }).filter((h) => h.h > 1)
    const key = [kind, b.width, b.height, rem, name?.offsetWidth, holes.map((h) => `${h.x},${h.y},${h.w},${h.h}`)].join('|')
    if (f.dataset.key === key) continue
    f.dataset.key = key
    f.innerHTML = frame(kind, b.width, b.height, rem, name?.offsetWidth ?? 0, holes)
  }
}
/** A column may be too low for all of its panels: then they show less, step by step, and the numbers go last. The panel that was opened last always stays. */
function squeeze() {
  for (const [id, steps] of [['left', ['s1', 's2', 's3', 's4', ...['no-goals', 'no-colonies', 'no-earth'].filter((x) => x !== `no-${latest}`).slice(0, 2), 's5']], ['right', [latest === 'map' ? 'no-letters' : 'no-map']]] as const) {
    const column = $(id)
    column.className = ''
    for (const s of steps) { if (column.scrollHeight <= column.clientHeight + 2) break; column.classList.add(s) }
  }
}
/** The lower edge of a list fades as long as something follows below it, and the arrow keys can move it. */
function fade() {
  for (const e of document.querySelectorAll<HTMLElement>('[data-scroll]')) {
    const long = e.scrollHeight > e.clientHeight + 2
    e.classList.toggle('more', long && e.scrollTop + e.clientHeight < e.scrollHeight - 6)
    e.tabIndex = long ? 0 : -1
  }
}
function render() {
  const v = session.view, note = flying || pages.length ? null : guide.tip(state())
  if (note?.step && v.stop && note.id !== coach.dataset.note) { ui.step = note.step; ui.menu = ui.tree = null }
  if (note?.open && note.id !== coach.dataset.note) { hidden = false; for (const p of note.open) ui.open[p] = true }
  if (!v.stop || flying) ui.step = null
  if (ui.step && !ui.menu && begun && !pages.length) session.looked.add(ui.step)
  const is = shot(), sheet = flying || looking ? null : consoleOf(session, ui), grow = freeToGrow(session) && !flying && !hidden && !note?.hide?.includes('rim'), only = !!looking
  game.dataset.shot = is
  game.classList.toggle('bare', hidden || only)
  game.classList.toggle('clean', hidden) // not even the names stay
  game.classList.toggle('grown', ui.tree !== null)
  game.classList.toggle('flying', flying)
  game.classList.toggle('names', settings.names)
  put(parts.tools, looking ? '' : tools(session, ui, hidden))
  for (const p of PANELS) PANEL[p].hidden = !ui.open[p]
  put(parts.top, top(session))
  if (ui.open.earth) put(parts.earth, earth(v))
  if (ui.open.goals) put(parts.goals, goals(v))
  if (ui.open.colonies) put(parts.colonies, colonies(session, ui))
  put(parts.views, views(is, ui.open.map))
  if (ui.open.map) put(parts.chart, chartMap(session))
  if (ui.open.letters) put(parts.letters, letters(session, ui))
  $('console').hidden = !sheet
  if (sheet) {
    say($('t-console'), sheet.title)
    $('console').dataset.for = kindOf(sheet.key, sheet.body)
    put(parts.console, `${sheet.art}<div class="sheet" data-of="${sheet.key}">${sheet.body}</div>`)
  }
  put(parts.dial, dialOf(session, flying, ui))
  $('tree').hidden = ui.tree === null
  if (ui.tree !== null) put(parts.tree, tree(session, ui.tree))
  $('word').hidden = !looking
  if (looking) put(parts.word, `<p>${lastWord(v) || 'The last crew has starved. Your ship flies on, with nobody aboard.'}</p><button type="button" class="main" id="on" data-go="result">${looking === 'word' ? 'What became of them' : 'Back to the result'}</button>`)
  put(parts.strip, strip(v, session.why, flying, is))

  squeeze()
  const area = free()
  stage.fast = flying && !v.over
  stage.frame(area)
  stage.show(v, session.rim(), !grow || session.room.outside === null ? 'none' : session.can.build ? 'bright' : 'pale')
  const c = plan(area)
  stage.look(c, opening)
  opening = opening && !begun
  put(parts.map, map(session, c))
  put(parts.hexes, hexes(session, (q, r) => stage.place(q, r), room(), cursor, grow))
  dress()
  fade()
  showCoach()
  stage.windows()
  if (tipOn && !tipOn.isConnected) hideTip()
  if (v.over && begun && !flying && !pages.length && !looking) { memory.write('played', 'yes'); push('end') }
}

// ------------------------------------------------------------------------------------------------ what changed: the bigger the event, the more it shows
const calm = () => settings.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches
const bump = (e: Element | null, size: number) => { if (e && !calm()) e.animate([{ transform: 'scale(1)' }, { transform: `scale(${1 + size})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }) }
const glow = (e: Element | null, ms = 900) => { if (e && !calm()) e.animate([{ filter: 'drop-shadow(0 0 .8rem #ffd98a) brightness(1.25)' }, { filter: 'none' }], { duration: ms, easing: 'ease-out' }) }
/** A panel opens with a short, quick movement. */
const slide = (e: HTMLElement, x: number, y: number) => { if (!calm() && !e.hidden) e.animate([{ transform: `translate(${x}rem, ${y}rem)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2, .8, .3, 1)' }) }
/** A number that rises out of a store and fades. */
function rise(id: string, n: number) {
  const store = $(id)
  if (!n || !store) return
  const e = document.createElement('i')
  e.className = `rise ${n < 0 ? 'less' : ''}`
  e.textContent = sign(n)
  e.setAttribute('aria-hidden', 'true')
  store.querySelector('.rise')?.remove()
  store.append(e)
  if (!calm()) e.animate([{ transform: 'translateY(-.9rem)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1, offset: 0.75 }, { transform: 'translateY(.4rem)', opacity: 0 }], { duration: 1500, fill: 'forwards' })
  setTimeout(() => e.remove(), 1500)
}
function react(was: View, is: View) {
  for (const s of ['food', 'energy', 'materials'] as const) rise(`store-${s}`, is.stores[s] - was.stores[s])
  rise('store-crews', is.crews - was.crews)
  rise('store-hold', is.containers - was.containers)
  rise('store-knowledge', is.knowledge.have - was.knowledge.have)
  for (const x of ['class', 'worlds', 'ship'] as const) {
    if (is.sides[x].stars !== was.sides[x].stars) { bump($(`side-${x}`), 0.08); glow($(`side-${x}`), 1500) }
    else if (is.sides[x].count !== was.sides[x].count) bump($(`side-${x}`), 0.03)
  }
  const left = (v: View) => v.colonies.reduce((n, c) => n + c.left, 0), ahead = (v: View) => v.home.ahead?.step ?? v.stop?.next?.map((x) => x.home.step).join()
  if (is.home.children < was.home.children) bump(parts.earth.querySelector('.tag'), 0.3)
  if (is.home.step !== was.home.step || ahead(is) !== ahead(was)) glow(parts.earth.querySelector('.need'), 1200)
  if (is.turn === was.turn) {
    const said = is.colonies.find((c, i) => c.sent !== was.colonies[i]?.sent && session.last === `ask ${c.id}`), to = is.stop?.send.given.length !== was.stop?.send.given.length ? is.stop?.send.given.at(-1) : undefined
    if (to) stage.play('home', to)
    else if (said) stage.signal(said.name, true)
    else if (is.home.flying.length > was.home.flying.length) stage.play('home')
  } else light(is)
  if (left(is) > left(was)) stage.play('down')
}
/** Every letter that has just arrived was light a moment ago: from Earth, or from a world where somebody writes. */
const HOME = ['home', 'fed', 'taken', 'faster']
function light(v: View) {
  const from = new Set(v.news.filter((m) => m.arrives === v.turn && m.sent < m.arrives).map((m) => (HOME.includes(m.type) ? 'Earth' : 'name' in m && m.name ? m.name : '')))
  ;[...from].filter(Boolean).forEach((name, i) => stage.signal(name, false, i * 0.25))
}
/** Do something, show it, keep it, and let the numbers answer. */
function change(what: () => boolean | void): boolean {
  const was = session.view, done = what() !== false
  render()
  if (done) keepRun()
  if (done && !pages.length) react(was, session.view)
  if (session.note) bump(parts.dial.querySelector('.note'), 0.03)
  return done
}

// ------------------------------------------------------------------------------------------------ the guide
const state = () => ({ s: session, v: session.view, menu: ui.menu, step: ui.step, tree: ui.tree })
const shown = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].find((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0)
let came = 0 // when the note came
let wants: HTMLElement | null = null // the button of the note that stands there, or what the note wants the player to press
function showCoach() {
  const c = state(), note = flying || pages.length || looking ? null : guide.tip(c)
  for (const h of HIDDEN) game.classList.toggle(`no-${h}`, !!note?.hide?.includes(h))
  const target = note?.at(c).map(shown).find(Boolean), early = !!note && !target && game.classList.contains('moving') // the ship still comes into the picture: the note about it waits, and so does the key
  game.classList.toggle('waits', early)
  if (!note || early) { coach.hidden = spot.hidden = true; wants = null; return }
  guide.show(note, c)
  const html = `<svg class="frame" data-frame="tip" aria-hidden="true"></svg><p>${note.text(c)}</p><div class="row">${note.next ? `<button type="button" class="main" data-go="tip">${note.next}</button>` : '<span class="why">Your turn.</span>'}<button type="button" class="link" data-go="noguide">Leave the guide</button><small>${guide.progress}</small></div>`
  const fresh = coach.dataset.note !== note.id || coach.hidden
  const did = `${session.saved.commands.length} ${ui.step} ${ui.menu} ${ui.stay}`
  if (fresh) { came = performance.now(); target?.scrollIntoView({ block: 'nearest' }) } // a letter can stand far down in its list
  if (performance.now() - came < BEAT + 100) spot.dataset.did = did // one step of the player can draw the page twice
  spot.classList.toggle('open', spot.dataset.did !== did) // the rest of the page is dark only until the player does something
  if (fresh) { coach.dataset.note = note.id; spot.innerHTML = '<i></i>' }
  put(coach, html)
  coach.hidden = false
  spot.hidden = !target
  placeCoach(target ?? null)
  dress(coach.parentElement!)
  wants = coach.querySelector<HTMLElement>('.main') ?? (target?.matches('button') ? target : (target && buttons(target).find(useful)) ?? null)
  if (!fresh || !byKey) return
  putting = true
  wants?.focus({ preventScroll: true })
  putting = false
}
const covers = (a: { left: number; right: number; top: number; bottom: number }, x: number, y: number, w: number, h: number) => Math.max(0, Math.min(a.right, x + w) - Math.max(a.left, x)) * Math.max(0, Math.min(a.bottom, y + h) - Math.max(a.top, y))
/** Where a thing really shows: a long list cuts off what stands below its edge. */
function inList(e: HTMLElement): DOMRect {
  const a = e.getBoundingClientRect(), b = e.parentElement?.closest('[data-scroll]')?.getBoundingClientRect()
  if (!b) return a
  const top = Math.max(a.top, b.top), bottom = Math.min(a.bottom, b.bottom)
  return bottom > top ? new DOMRect(a.x, top, a.width, bottom - top) : a
}
/** The light lies on the target. The words stand right next to it, never on it, and where they hide as little as possible of what else can be used. */
function placeCoach(target: HTMLElement | null) {
  const w = coach.offsetWidth, h = coach.offsetHeight, gap = rem, W = innerWidth, H = innerHeight, t = target ? inList(target) : new DOMRect(W / 2, H * 0.45, 0, 0), pad = 0.35 * rem
  const panel = target?.closest('.panel, #dial')?.getBoundingClientRect() ?? t
  Object.assign(spot.style, { left: `${t.left - pad}px`, top: `${t.top - pad}px`, width: `${t.width + 2 * pad}px`, height: `${t.height + 2 * pad}px`, borderRadius: target && getComputedStyle(target).borderRadius === '50%' ? '50%' : '' })
  const others = [...document.querySelectorAll<HTMLElement>('#top, #strip, #tools button, #dial, #dial button, #console, .panel, .x, .world, #map .at:not(.dark), #map .tag')].filter((e) => e.checkVisibility() && !target?.contains(e)).map((e) => ({ box: e.getBoundingClientRect(), weight: e.id === 'fly' || e.matches('.x, #tools button') ? 9 : e.id === 'top' || e.closest('.spot') ? 4 : 1 }))
  const fit = (n: number, size: number, most: number) => Math.max(gap / 2, Math.min(n, most - size - gap / 2)), mx = (t.left + t.right - w) / 2, my = (t.top + t.bottom - h) / 2
  const first = [[t.right + gap, my], [t.left - gap - w, my], [mx, t.top - gap - h], [mx, t.bottom + gap], [t.right + gap, t.top], [t.left - gap - w, t.top], [t.right + gap, t.bottom - h], [t.left - gap - w, t.bottom - h], [t.left, t.top - gap - h], [t.left, t.bottom + gap], [t.right - w, t.top - gap - h], [t.right - w, t.bottom + gap], [mx, panel.top - gap - h], [panel.left - gap - w, my]].map(([x, y], i) => ({ x, y, far: i * 40 }))
  const beside = first.flatMap(({ x, y, far }) => others.filter((r) => r.weight === 9 && covers(r.box, x, y, w, h)).flatMap(({ box: b }) => [b.right + gap / 2, b.left - gap / 2 - w].map((to) => ({ x: to, y, far: far + Math.abs(to - x) * 15 })))) // a little to the side, if it would lie on a button
  const spots = [...first, ...beside].map(({ x, y, far }) => {
    const at = [fit(x, w, W), fit(y, h, H)] as const
    return { at, cost: 40 * covers(t, ...at, w, h) + others.reduce((n, r) => n + r.weight * covers(r.box, ...at, w, h), 0) + far + Math.hypot(at[0] - x, at[1] - y) * 60 }
  }).sort((a, b) => a.cost - b.cost)
  Object.assign(coach.style, { left: `${spots[0].at[0]}px`, top: `${spots[0].at[1]}px` })
}

// ------------------------------------------------------------------------------------------------ hints: what a thing is, when the mouse moves onto it or the key focus reaches it
let tipOn: HTMLElement | null = null, tipTimer = 0
const mouse = { x: -1, y: -1 }
function hideTip() { clearTimeout(tipTimer); tipOn = null; tip.hidden = true }
function hint(e: HTMLElement | null, wait: number) {
  if (e === tipOn) return
  const warm = !tip.hidden // somebody who reads hints gets the next one at once
  hideTip()
  if (!e || flying || (hidden && !parts.tools.contains(e))) return
  tipOn = e
  tipTimer = window.setTimeout(() => {
    const text = tipOf(session, e.dataset.tip!)
    if (!text) return
    tip.innerHTML = `<svg class="frame" data-frame="tip" aria-hidden="true"></svg>${text}`
    tip.hidden = false
    placeTip(e)
    dress(tip.parentElement!)
  }, warm ? 0 : wait)
}
/** A hint lies next to its thing: at the nearest place where it covers nothing that can be chosen, and as few words as possible. */
function placeTip(e: HTMLElement) {
  const t = e.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 0.6 * rem, over = [...document.querySelectorAll<HTMLElement>('#game button, #game p, #game li, #coach')].filter((b) => b.checkVisibility({ visibilityProperty: true }) && !b.contains(e) && !e.contains(b)).map((b) => b.getBoundingClientRect())
  const fit = (n: number, size: number, most: number) => Math.max(8, Math.min(n, most - size - 8)), middle = (t.left + t.right - w) / 2, level = (t.top + t.bottom - h) / 2
  const [best] = [middle, t.right + gap, t.left - w - gap, t.left, t.right - w].flatMap((x) => [t.bottom + gap, t.top - h - gap, level, t.top, t.bottom - h].map((y) => {
    const at = [fit(x, w, innerWidth), fit(y, h, innerHeight)] as const
    return { at, cost: 9 * covers(t, ...at, w, h) + over.reduce((n, r) => n + covers(r, ...at, w, h), 0) + 6 * Math.hypot(at[0] - middle, at[1] - t.bottom - gap) }
  })).sort((p, q) => p.cost - q.cost)
  Object.assign(tip.style, { left: `${best.at[0]}px`, top: `${best.at[1]}px` })
}
document.addEventListener('pointermove', (e) => {
  if (e.clientX === mouse.x && e.clientY === mouse.y) return // the page has moved, and not the mouse
  Object.assign(mouse, { x: e.clientX, y: e.clientY })
  if (drag) return pull(e)
  const at = e.target as Element
  hint(at.closest<HTMLElement>('[data-tip]'), 450)
  stage.point(at.closest<HTMLElement>('[data-hex]')?.dataset.hex ?? room())
  const to = at.closest<HTMLElement>('[data-do^=route]')?.dataset.do // the same world lights up on the map and on its card
  for (const e of document.querySelectorAll<HTMLElement>('[data-do^=route]')) e.classList.toggle('aim', e.dataset.do === to)
})
document.addEventListener('focusin', (e) => {
  const at = e.target as HTMLElement
  if (at.dataset.hex) cursor = at.dataset.hex
  if (byKey && !putting) hint(at.closest<HTMLElement>('[data-tip]'), 450)
  if (byKey) stage.point(at.dataset.hex ?? room())
})

// ------------------------------------------------------------------------------------------------ pages over the game, one on top of the other
const PAGES = {
  title: () => title(played(), begun && !session.view.over ? session.view : kept()?.session.view ?? null), menu: () => menu(session.view), ask: () => ask(session.view, asked !== 'same'),
  help: () => howToPlay(), rules: () => rules(session.saved.start), settings: () => settingsPage(calm(), !!document.fullscreenElement), keys: () => keysPage(waiting), end: () => endOfRun(session.view), class: () => classPage(session.view),
}
type Page = keyof typeof PAGES
const pages: Page[] = []
let before: string | null = null // what had the key focus under the first page

/** Draw the top page, and give the focus to the button that most players want. */
function paint(focus = '[autofocus]') {
  const page = pages.at(-1)!, at = dialog.className === page ? dialog.querySelector('.page')?.scrollTop ?? 0 : 0
  dialog.className = page
  dialog.innerHTML = `<svg class="frame" data-frame="page" aria-hidden="true"></svg><div class="page" data-scroll>${PAGES[page]()}</div>`
  if (!dialog.open) dialog.showModal()
  const box = dialog.querySelector<HTMLElement>('.page')!
  box.scrollTop = at
  dress(dialog)
  fade()
  box.addEventListener('scroll', () => { fade(); dress(dialog) }, { passive: true })
  ;(dialog.querySelector<HTMLElement>(focus) ?? box).focus({ preventScroll: true })
  stage.windows()
}
function push(page: Page) {
  if (!pages.length) before = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[id]')?.id ?? null
  hideTip()
  pages.push(page)
  first()
  render()
  paint()
}
/** Close every page, and go back to the game. */
function shut() {
  pages.length = 0
  waiting = null
  dialog.close()
  dialog.innerHTML = ''
  first()
  render()
  if (byKey && !pages.length) (before && $(before)?.checkVisibility() ? $(before) : $('fly')).focus({ preventScroll: true })
}
/** Every page has a way back, but the first screen and the end of a run lie on nothing. */
function back() {
  if (waiting) { waiting = null; return paint() }
  if (pages.length > 1) { pages.pop(); first(); return paint() }
  if (pages[0] === 'title' ? begun && !session.view.over : pages[0] !== 'end') shut()
}
/** The first screen, the end of a run and the class lie on one big picture, and the game is not there. */
function first() {
  const top = pages.includes('class') ? 'class' : pages[0] === 'title' ? 'key' : pages[0] === 'end' ? 'end' : ''
  if (cover.dataset.on === top) return
  cover.dataset.on = top
  cover.hidden = !top
  cover.innerHTML = top ? picture('cover', top, top === 'end' ? { light: 0.5, y: 0.5 } : top === 'class' ? classState(session.view) : {}) : ''
  stage.bare = !!top
  game.classList.toggle('away', !!top)
  fit()
}

// ------------------------------------------------------------------------------------------------ actions
/** Turn after turn, so that the way can be seen. A click or a key makes it faster, and Esc stops it. */
async function fly() {
  if (flying || pages.length) return
  const was = session.view, from = was.turn
  settle()
  ui.step = ui.menu = ui.stay = ui.tree = ui.colony = null
  hideTip()
  stage.point(null)
  far = shot() !== 'ship' || session.leg() > 2 // for one or two turns the camera stays with the ship
  flying = true
  hurry = halt = false
  render() // the ship leaves, before the first turn has passed
  for (;;) {
    const stopped = session.step(from)
    if (stopped === false) break
    if (stopped || halt) break
    render()
    light(session.view)
    if (!hurry && settings.pace) await new Promise<void>((ok) => { wake = ok; setTimeout(ok, settings.pace) })
    if (halt) break // Esc stops here, and not one turn later
  }
  flying = false
  land(was, session.view)
  if (session.view.over) { looking = 'word'; hidden = false; memory.write('played', 'yes') } // first the whole way and the last message, and then the result
  render()
  keepRun()
  if (looking) return void $('on')?.focus({ preventScroll: true })
  if (!pages.length) react(was, session.view)
  if (halt) push('menu')
  else if (byKey && !pages.length && !(wants && coach.contains(document.activeElement))) {
    putting = true // the player has not gone there: no hint over the news
    ;(session.view.stop && ui.step ? $(`step-${ui.step}`) : $('fly'))?.focus({ preventScroll: true })
    putting = false
  }
}
/** After turns have passed: the first question of a new world opens by itself, and what is new in the letters can be seen. */
function land(was: View, is: View) {
  parts.letters.scrollTop = 0
  ui.mail = {}
  ui.colony = null
  if (is.stop && is.stop.number !== was.stop?.number) { ui.step = nextStep(session); ui.menu = ui.stay = null; ready() }
}

/** Stop waiting for the next step to take its place. */
function settle() { clearTimeout(beat); beat = 0; parts.console.classList.remove('picked') }
function openAt(id: Step, focus: 'ring' | 'body' | null) {
  settle()
  const was = $('console').hidden
  hidden = false
  ui.menu = ui.tree = null
  ui.step = id
  session.note = ''
  render()
  keepRun() // also what you have looked at comes back
  if (was) slide($('console'), 0, 1.5)
  if (focus === 'ring') $(`step-${id}`)?.focus({ preventScroll: true })
  if (focus === 'body') enter(parts.console)
}
/** What lies in the console over the question: a room, a free place, a store. */
function openMenu(key: string | null) {
  settle()
  const was = $('console').hidden
  if (key) hidden = false
  ui.menu = key
  ui.tree = null
  session.note = ''
  render()
  if (was) slide($('console'), 0, 1.5)
  stage.point(room())
  if (key && byKey) enter(parts.console)
}
/** An answer with one click: show it for a moment, then open what comes next. */
function advance() {
  settle()
  parts.console.classList.add('picked')
  beat = window.setTimeout(() => {
    const key = byKey
    ui.step = nextStep(session)
    render()
    keepRun()
    if (key) enter(parts.console)
  }, BEAT)
}
/** Open or close a panel. go: the first press goes there, and only the second one closes it. */
function toggle(id: PanelId, go = false) {
  const e = PANEL[id], there = e.contains(document.activeElement), was = !hidden && ui.tree === null && ui.open[id] && !e.parentElement!.classList.contains(`no-${id}`)
  hidden = false
  ui.tree = null
  ui.open[id] = go && byKey && was && !there ? true : !was
  if (ui.open[id]) latest = id
  memory.write('panels', JSON.stringify(ui.open))
  render()
  if (!was) slide(e, ['map', 'letters'].includes(id) ? 1.5 : -1.5, 0)
  if (go && byKey && ui.open[id]) (parts[id as 'letters' | 'colonies'].tabIndex === 0 ? parts[id as 'letters'] : buttons(e).find(useful) ?? $('fly')).focus({ preventScroll: true })
  else if (byKey && there) $('fly').focus({ preventScroll: true })
}
/** The place on the ship that most players look for: a room without a crew if somebody could go there, then an empty room, then a free place next to the ship. */
function toShip(want: 'crew' | 'build' | null = null) {
  settle()
  hidden = false
  ui.menu = ui.tree = null
  if (ui.step) ui.step = null
  if (shot() !== 'ship') lookAt('ship')
  stage.home()
  const v = session.view, key = (h?: { q: number; r: number }) => h && `${h.q},${h.r}`, waits = key(v.hexes.find((h) => h.waits)), free = key(v.hexes.find((h) => !h.module && !h.job)) ?? key(session.rim()[0])
  cursor = (want === 'build' ? free : want === 'crew' ? waits : session.can.staff ? waits : free) ?? waits ?? free ?? key(v.hexes[0]) ?? null
  if (want) return openMenu(cursor)
  render()
  parts.hexes.querySelector<HTMLElement>(`[data-hex="${cursor}"]`)?.focus({ preventScroll: true })
}

function go(what: string): void {
  switch (what) {
    case 'look': looking = 'back'; wish = before = null; shut(); return void $('on')?.focus({ preventScroll: true }) // the whole way once more, before a new run
    case 'result': looking = null; return render()
    case 'next': { // the bright button: the next question, or the flight
      if (looking) return go('result')
      const next = session.view.stop ? leads(session, ui.menu || ui.tree !== null ? null : ui.step) : null
      if (!next) return void fly()
      openAt(next, byKey ? 'body' : null)
      return glow($('console'))
    }
    case 'end': {
      if (looking) return go('result')
      if (missing(session).length) return go('next')
      settle()
      const was = session.view
      change(() => { if (!session.do('end')) return false; ui.menu = ui.stay = ui.tree = null; land(was, session.view); if (session.view.over) { looking = 'word'; memory.write('played', 'yes') } return true })
      return void (looking && $('on')?.focus({ preventScroll: true }))
    }
    case 'pack': return void change(() => session.pack())
    case 'undo': {
      const [undone, more = ''] = session.last.split(' '), at = ({ offer: 'offer', load: 'load', pack: 'load', leave: 'stay', home: 'send', route: 'next' } as Record<string, Step>)[undone]
      settle()
      if (session.canUndo) change(() => { session.undo(); if (undone === 'ask' || undone === 'help') ui.colony = Number(more); else if (at && session.view.stop) { ui.step = at; ui.menu = ui.tree = null } })
      return
    }
    case 'close': return ui.menu ? closeMenu() : closeStep()
    case 'map': return lookAt(SHOTS[(SHOTS.indexOf(shot()) + 1) % SHOTS.length])
    case 'ship': return toShip()
    case 'hide': {
      hidden = !hidden
      ui.tree = null
      hideTip()
      render()
      putting = true // no hint over the empty world
      if (byKey) (hidden ? parts.tools.querySelector('button')! : $('fly')).focus({ preventScroll: true })
      putting = false
      return
    }
    case 'earth': case 'goals': return toggle(what)
    case 'chart': return toggle('map')
    case 'letters': case 'colonies': return toggle(what, true)
    case 'names': settings.names = !settings.names; memory.write('settings', JSON.stringify(settings)); return render()
    case 'tree': return openTree(ui.tree === null ? session.view.tree.find((x) => !x.problem)?.key ?? '' : null)
    case 'change': ui.menu += ' change'; render(); if (byKey) enter(parts.console); return
    case 'tip': {
      guide.next(state())
      render()
      keepRun()
      if (byKey && coach.hidden) enter(session.view.stop ? parts.console : null)
      return
    }
    case 'noguide': guide.on = false; render(); return keepRun()
    case 'again': return play('full') // what Earth needs, and the ship you start with, change only after the first campaign
    case 'same': return play('same')
    case 'yes': return play(asked)
    case 'title': pages.length = 0; return push('title')
    case 'resume': return goOn()
    case 'help': case 'rules': case 'settings': case 'keys': case 'menu': case 'class': return push(what)
    case 'ask': asked = 'same'; return push('ask')
    case 'back': return back()
    case 'firstkeys': firstKeys(); return keep()
    case 'copy': {
      const say = (t: string) => { const b = dialog.querySelector('[data-go="copy"]'); if (b) b.textContent = t }
      return void navigator.clipboard.writeText(JSON.stringify(session.saved)).then(() => say('Copied'), () => say('The browser does not allow it'))
    }
  }
}
/** What can be done on the way. */
function can(what: string) {
  const v = session.view
  if (what === 'build' || what === 'crew') return toShip(what)
  if (what === 'open') return openMenu('hold')
  if (what === 'learn') return openTree(v.tree.find((x) => !x.problem)?.key ?? '')
  ui.colony = readyNow(v)[0]?.id ?? null
  openMenu('people')
}
function openTree(key: string | null) {
  settle()
  const was = ui.tree
  ui.tree = key
  hidden = false
  session.note = ''
  hideTip()
  render()
  if (was === null && key !== null) slide($('tree'), 0, 1)
  if (!byKey) return
  putting = true
  ;(key === null ? $('fly') : parts.tree.querySelector<HTMLElement>(`[data-node="${key}"]`) ?? parts.tree.querySelector<HTMLElement>('[data-node]'))?.focus({ preventScroll: true })
  putting = false
}
/** One step back: from the list of changes to the room, and from the room to the question. */
function closeMenu() {
  const was = ui.menu, list = was?.endsWith(' change')
  ui.menu = list ? was!.split(' ')[0] : null
  render()
  if (list) { if (byKey) enter(parts.console); return }
  if (byKey && was) (parts.hexes.querySelector<HTMLElement>(`[data-hex="${was}"]`) ?? parts.top.querySelector<HTMLElement>(`[data-menu="${was}"]`) ?? $('fly')).focus({ preventScroll: true })
}
function closeStep() {
  settle()
  ui.step = null
  render()
  if (byKey) $('fly').focus({ preventScroll: true })
}

// ------------------------------------------------------------------------------------------------ settings
/** Use the settings, keep them, and draw the page again. */
function keep() {
  memory.write('settings', JSON.stringify(settings))
  use()
  const at = ['data-set', 'data-key'].map((a) => [a, document.activeElement?.getAttribute(a)]).find(([, x]) => x)
  if (pages.length) paint(at ? `[${at[0]}="${at[1]}"]` : undefined)
}
function use() {
  document.documentElement.style.setProperty('--text-size', String(settings.text))
  document.documentElement.classList.toggle('calm', calm())
  stage.still = calm()
  fit()
}
function set(what: string, x: string) {
  if (what === 'full') return void (x === 'true' ? document.documentElement.requestFullscreen() : document.fullscreenElement ? document.exitFullscreen() : Promise.resolve()).catch(() => {})
  if (what === 'text' || what === 'pace') settings[what] = Number(x)
  else if (what === 'names') settings.names = x === 'true'
  else settings.calm = x === 'true'
  keep()
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) void (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {}) // so that Esc opens the menu there too, where the browser allows it
  if (pages.at(-1) === 'settings') paint(`[data-set="full ${!!document.fullscreenElement}"]`)
})
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', use)

// ------------------------------------------------------------------------------------------------ mouse
let drag: { x: number; y: number; on: boolean; id: number } | null = null, dragged = false
/** The mouse pulls the ship, as soon as it has moved a little. */
function pull(e: PointerEvent) {
  if (!drag || !(e.buttons & 1)) return void (drag = null)
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y
  if (!drag.on && Math.hypot(dx, dy) < 6) return
  if (!drag.on) { drag.on = true; hideTip(); world.setPointerCapture(drag.id); world.classList.add('drag') }
  Object.assign(drag, { x: e.clientX, y: e.clientY })
  stage.drag(dx, dy)
}
world.addEventListener('pointerdown', (e) => { if (e.button === 0 && !flying && shot() === 'ship') drag = { x: e.clientX, y: e.clientY, on: false, id: e.pointerId } })
document.addEventListener('pointerup', () => { dragged = !!drag?.on; drag = null; world.classList.remove('drag'); if (dragged) setTimeout(() => { dragged = false }) }, true)
let turned = 0 // when the wheel last did something
world.addEventListener('wheel', (e) => { // it brings the ship nearer, or goes from the ship to this sun and to all suns
  e.preventDefault()
  if (flying || pages.length || looking) return
  const now = performance.now(), by = Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018)), is = shot()
  hideTip()
  if (is === 'ship') { if (stage.zoom(by, e.clientX, e.clientY)) return void (turned = now); if (by >= 1) return }
  const to = SHOTS[SHOTS.indexOf(is) + Math.sign(e.deltaY)]
  if (!to || now - turned < 450 || Math.abs(e.deltaY) < 8) return
  turned = now
  lookAt(to)
}, { passive: false })
stage.onShip = ({ k, x, y }) => { parts.hexes.style.transform = k === 1 && !x && !y ? '' : `translate(${x}px, ${y}px) scale(${k})`; parts.hexes.style.setProperty('--k', String(k)) }
stage.onMove = (on) => { game.classList.toggle('moving', on); if (!on) setTimeout(showCoach, 200) } // then the names and the rooms can be seen again, and a note finds its place

document.addEventListener('pointerdown', () => { byKey = false }, true)
document.addEventListener('click', (e) => {
  if (flying) { hurry = true; return wake() }
  if (dragged) return
  const b = (e.target as Element).closest<HTMLElement>('button'), on = b ? Object.entries(b.dataset).filter(([k]) => k !== 'tip').join() : '', again = e.detail > 1
  hideTip()
  if (again && (on !== pressed || b?.dataset.hex || b?.dataset.menu || b?.dataset.go === 'next')) return // the second half of a double click never reaches another button, and closes nothing
  pressed = on
  if (hidden && b?.dataset.go !== 'hide') return go('hide') // whoever has lost the panels clicks anywhere, and they are back
  if (!b) {
    if (ui.menu && (e.target as Element).closest('#world')) closeMenu()
    return
  }
  const { do: command, go: action, hex, menu: store, start: mode, step: head, can: way, stay, colony, node, mail, set: setting, key, view } = b.dataset
  if (command) act(command)
  else if (action) go(action)
  else if (view) lookAt(view as Shot)
  else if (stay) { ui.stay = Number(stay); session.note = ''; render() }
  else if (colony) { ui.colony = b.getAttribute('aria-expanded') === 'true' && b.closest('#colonies') ? 0 : Number(colony); render() }
  else if (head) { if (ui.step === head && !ui.menu && !byKey) closeStep(); else openAt(head as Step, byKey ? 'body' : null) } // with the keys it leads into the question, and Esc closes it
  else if (way) can(way)
  else if (node) openTree(node)
  else if (mail) { ui.mail[mail as Group] = b.getAttribute('aria-expanded') !== 'true'; render() }
  else if (setting) { const [what, x] = setting.split(' '); set(what, x) }
  else if (key) { waiting = key as Action; paint(`[data-key="${key}"]`) }
  else if (mode) {
    if (!(begun && !session.view.over && session.saved.commands.length) && !kept()) return play(mode)
    asked = mode // a run is on: it would be lost
    push('ask')
  }
  else if (hex || store) openMenu(ui.menu === (hex ?? store) ? null : (hex ?? store)!)
})
/** A command of the rules, from a button. */
function act(command: string) {
  const [kind, x] = command.split(' '), done = change(() => { if (!session.do(command)) return false; if (kind === 'build') ui.menu = null; if (kind === 'leave') ui.stay = null; if (kind === 'ask' || kind === 'help') ui.colony = Number(x); return true })
  if (!done) return
  if (kind === 'build' && byKey) parts.hexes.querySelector<HTMLElement>(`[data-hex="${x}"]`)?.focus({ preventScroll: true })
  if (kind === 'offer') advance()
  if (kind === 'improve') {
    const room = session.view.tree.find((y) => y.key === x)!.room as Kind
    beat = window.setTimeout(() => { if (room === 'engines' || session.view.hexes.some((h) => h.module === room)) openTree(null); stage.better(room) }, BEAT) // the ship shows what is better now
  }
}

// ------------------------------------------------------------------------------------------------ keys
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const GROUPS = '.page, #console, #tree, #colonies, #letters, #earth, #dial, #tools, #views, #top, #coach'
/** The arrow keys move to the nearest thing on that side, inside of its group. If there is none, a long text scrolls. */
function arrow([x, y]: [number, number]): boolean {
  const at = document.activeElement as HTMLElement, group = at.dataset.hex ? parts.hexes : at.closest(GROUPS), box = at.matches('[data-scroll]') ? at : at.closest<HTMLElement>('[data-scroll]') ?? (pages.length ? dialog.querySelector<HTMLElement>('[data-scroll]') : null)
  const scroll = () => { if (!box || !y) return false; const was = box.scrollTop; box.scrollBy({ top: y * 4 * rem }); return box.scrollTop !== was }
  if (at === box) return scroll()
  if (!group) return scroll()
  const from = at.getBoundingClientRect(), list = at.dataset.hex ? [...group.querySelectorAll<HTMLElement>('.hex')] : buttons(group)
  const near = list.filter((h) => h !== at).map((h) => {
    const b = h.getBoundingClientRect(), gx = Math.max(0, b.left - from.right, from.left - b.right), gy = Math.max(0, b.top - from.bottom, from.top - b.bottom), dx = (b.left + b.right - from.left - from.right) / 2, dy = (b.top + b.bottom - from.top - from.bottom) / 2, far = Math.hypot(dx, dy), ahead = (dx * x + dy * y) / far
    if (at.dataset.hex) return { h, cost: ahead > 0.4 ? far * (2 - ahead) : Infinity }
    const there = x ? dx * x > Math.min(from.width, b.width) * 0.3 && gy < rem * 9 : dy * y > Math.min(from.height, b.height) * 0.3
    return { h, cost: there ? (x ? Math.abs(dx) + gy * 5 + Math.abs(dy) * 0.3 : Math.abs(dy) + gx * 4 + Math.abs(dx) * 0.15) : Infinity }
  }).sort((a, b) => a.cost - b.cost)[0]
  if (!near || near.cost === Infinity) return scroll() || !!at.dataset.hex
  if (at.dataset.hex) { at.tabIndex = -1; near.h.tabIndex = 0 }
  near.h.focus({ preventScroll: true })
  if (box?.contains(near.h)) near.h.scrollIntoView({ block: 'nearest' })
  return true
}

document.addEventListener('keydown', (e): void => {
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault() // a key that is held down is one press
  byKey = true
  hideTip()
  const letter = letterOf(e)
  if (flying) {
    if (e.key === 'Escape') halt = true
    hurry = true
    e.preventDefault()
    return wake()
  }
  if (e.key === 'Escape') { // it closes the topmost thing, and then it opens the menu. A browser closes a dialog on the second Esc, whatever the page says
    e.preventDefault()
    return pages.length ? back() : looking ? go('result') : hidden ? go('hide') : ui.tree !== null ? openTree(null) : ui.menu ? closeMenu() : ui.step ? closeStep() : push('menu')
  }
  if (waiting) {
    if (e.key === 'Tab' || e.repeat) return
    e.preventDefault()
    const action = waiting
    if (rebind(action, letter)) { waiting = null; memory.write('settings', JSON.stringify(settings)); render(); paint(`[data-key="${action}"]`) }
    return
  }
  if (['Enter', ' ', ...Object.keys(ARROWS)].includes(e.key) && document.activeElement === document.body && !looking) { e.preventDefault(); return enter($('console').hidden ? null : parts.console) } // nothing has the focus yet: it goes to the open question
  if (ARROWS[e.key]) { if (arrow(ARROWS[e.key])) e.preventDefault(); return }
  if (e.repeat) return
  if (pages.length) { if (pages.at(-1) === 'end') { if (letter === 'n') go('again'); else if (actionOf(letter) === 'map') go('look') } return }
  if (looking) { if (actionOf(letter) === 'next') go('result'); return }
  const number = Number(/^[1-5]$/.test(letter) && letter), action = actionOf(letter)
  if (number) { const s = stepsOf(session)[number - 1]; if (!s) return can(flightOf(session)[number - 1].id); return s.no ? undefined : openAt(s.id, 'body') }
  if (action) { e.preventDefault(); if (action === 'next' && game.classList.contains('waits')) return; go(action === 'next' && !coach.hidden && coach.querySelector('[data-go=tip]') ? 'tip' : action) } // the bright button is the one of the guide, as long as a note stands there
})
dialog.addEventListener('cancel', (e) => e.preventDefault()) // Esc goes through back(), like every other way back

// ------------------------------------------------------------------------------------------------ start
function fit() {
  rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  game.classList.toggle('narrow', innerWidth < 86 * rem)
  game.classList.toggle('tight', innerWidth < 94 * rem) // the notes under the stores get shorter
  stage.fit(innerWidth, innerHeight, window.devicePixelRatio || 1, rem)
  render()
  if (pages.length) dress(dialog)
}
function boot() {
  load(memory.read('settings'))
  try { const x = Object(JSON.parse(memory.read('panels') ?? '{}')); for (const p of PANELS) ui.open[p] = typeof x[p] === 'boolean' ? x[p] : OPEN[p] } catch { /* not ours */ }
  const direct = fromAddress()
  if (direct) { onlyLook = true; begin(direct) } else push('title')
  use()
  addEventListener('resize', fit)
  document.fonts?.addEventListener('loadingdone', render) // the ribbons of the titles are as wide as their words
  for (const p of document.querySelectorAll('[data-scroll]')) p.addEventListener('scroll', () => { fade(); if (!coach.hidden) showCoach() }, { passive: true })
}
const wait = () => { if (stage.cameras?.main) boot(); else requestAnimationFrame(wait) } // Phaser needs a moment
wait()
