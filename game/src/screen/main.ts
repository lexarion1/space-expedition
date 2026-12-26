/** Joins the page, the pictures, the session and the guide. */
import type { Start } from '../rules/run.ts'
import type { View } from '../rules/view.ts'
import { remember, spoken } from '../text/words.ts'
import { makeSetup } from '../rules/world.ts'
import { lookOf } from './art.ts'
import { Guide, GUIDED, HIDDEN } from './guide.ts'
import { howToPlay } from './howto.ts'
import { ask, endOfRun, keysPage, menu, rules, settingsPage, title } from './pages.ts'
import { bottom, freeToGrow, hexes, home, leads, map, missing, news, now, ONE_CLICK, openStep, picture, sign, stepsOf, strip, tagSize, tipOf, top, where, type Step, type Ui } from './panels.ts'
import { Session, type Saved } from './session.ts'
import { actionOf, firstKeys, letterOf, load, rebind, settings, type Action } from './settings.ts'
import { startStage } from './stage.ts'
import { chart, SHOTS, system, type Chart, type Shot } from './system.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const game = $('game'), parts = { top: $('top'), home: $('home'), news: $('news'), where: $('where'), strip: $('strip'), map: $('map'), hexes: $('hexes'), now: $('now'), bottom: $('bottom') }
const ship = $('ship'), dialog = $<HTMLDialogElement>('dialog'), coach = $('coach'), spot = $('spot'), tip = $('tip'), cover = $('cover')
const stage = startStage($('canvas'))
const SKY = 4.2 // rem over the ship, where you look back home
const BEAT = 450 // milliseconds in which an answer can be seen, before the next question takes its place. A double click ends in it

let start: Start = 'first', session = new Session({ seed: anySeed(), start }), begun = false, guide = new Guide(false)
let ui: Ui = { step: null, menu: null, stay: null } // the question that is open, the room or store whose menu lies over it, and how many people you think of leaving
const room = () => ui.menu?.split(' ')[0] ?? null // the room whose menu is open
let beat = 0
let pressed = '' // what the last click was on
let flying = false, hurry = false, halt = false, wake = () => {}
let wish: { shot: Shot; of: string } | null = null // what the player wants to look at, until something else happens
let far = false, opening = false // this flight is shown on the map. A run begins with a look at everything
let rem = 16
let cursor: string | null = null, byKey = false, waiting: Action | null = null
let looking = false // the run is over, and the player looks back at the whole system
const FAREWELL = 3600 // so many milliseconds, before the result
let asked = 'same' // what starts if the player says yes: the same worlds again, or one of the ways to play

function anySeed() { return 1 + Math.floor(Math.random() * 999_999) }
const memory = {
  read(key: string) { try { return localStorage.getItem(key) } catch { return null } },
  write(key: string, text: string) { try { localStorage.setItem(key, text) } catch { /* a private window forgets it */ } },
}
const played = () => memory.read('played') === 'yes'
Object.assign(window, { run: () => session.saved }) // for playtests and for reports of faults: every run can be played again from this

/** ?seed=101&start=full opens one run directly, for a test or to show somebody the same worlds. do=end;end opens it in the middle. */
function fromAddress(): Saved | null {
  const p = new URLSearchParams(location.search), seed = Number(p.get('seed'))
  return Number.isInteger(seed) && seed > 0 ? { seed, start: p.get('start') === 'full' ? 'full' : 'first', commands: p.get('do')?.split(';').filter(Boolean) ?? [] } : null
}

/** A new run never has the need or the ship of the run before it. */
function newSeed(): number {
  const last = memory.read('last')?.split(' ') ?? []
  for (let i = 0; ; i++) { const seed = anySeed(), { need, ship } = makeSetup(seed, 'full'); if (i > 200 || (need !== last[0] && ship !== last[1])) return seed }
}
/** Start a run: 'same' for the same worlds again, or a way to play. */
function play(mode: string) {
  if (mode === 'same') begin({ seed: session.saved.seed, start })
  else begin({ seed: mode === 'guide' ? GUIDED : mode === 'full' ? newSeed() : anySeed(), start: mode === 'full' ? 'full' : 'first' }, mode === 'guide')
}
function begin(saved: { seed: number; start: Start; commands?: string[] }, guided = false) {
  settle()
  if (begun) memory.write('said', JSON.stringify(spoken())) // other people write in the next run, and nobody says the same again
  try { remember(JSON.parse(memory.read('said') ?? '[]')) } catch { remember([]) }
  start = saved.start
  session = new Session(saved)
  guide = new Guide(guided)
  memory.write('last', `${session.view.need} ${session.view.ship}`)
  ui = { step: null, menu: null, stay: null }
  cursor = wish = null
  begun = opening = true
  looking = false
  if (saved.commands?.length) opening = false
  shut()
  parts.news.scrollTop = 0
  ready()
}
/** Ask for the pictures that this run may show soon, so that nobody has to wait for them. */
function ready() {
  const v = session.view, near = [...(v.stop?.next?.worlds ?? []), ...(v.flight?.world ? [v.flight.world] : [])], grounds = new Set(near.map((w) => lookOf(v.seed, w.name, w.traits).ground))
  const offers = [v.stop?.offer?.what, ...near.map((w) => w.offer)].filter(Boolean)
  stage.prepare(['class_full', 'class_empty', 'class_d', 'end', 'end_d', ...[...grounds].flatMap((g) => [`map_${g}`, `land_${g}`, `land_${g}_d`]), ...offers.flatMap((o) => [`offer_${o}`, `offer_${o}_d`])])
}

// ------------------------------------------------------------------------------------------------ the page
const KEYS = ['id', 'data-do', 'data-go', 'data-hex', 'data-menu', 'data-step'], written = new WeakMap<HTMLElement, string>()
let putting = false // the focus goes back to where it was: that is no reason for a hint
/** Put new HTML into a part, if it is new. The key focus, opened details and what is scrolled stay as they were. */
function put(part: HTMLElement, html: string) {
  if (written.get(part) === html) return
  written.set(part, html)
  const old = document.activeElement, inside = old && part.contains(old) && old !== part, body = part.querySelector<HTMLElement>('#body')
  const key = inside ? KEYS.map((a) => [a, old.getAttribute(a)]).find(([, x]) => x !== null) : null
  const kept = [...part.querySelectorAll<HTMLDetailsElement>('details[data-keep][open]')].map((d) => d.dataset.keep), was = body && { of: body.dataset.of, top: body.scrollTop }
  part.innerHTML = html
  for (const k of kept) part.querySelector(`details[data-keep="${k}"]`)?.setAttribute('open', '')
  const next = was && part.querySelector<HTMLElement>('#body')
  if (next && next.dataset.of === was.of) next.scrollTop = was.top
  putting = true
  if (key) part.querySelector<HTMLElement>(`[${key[0]}="${key[1]}"]:not([disabled])`)?.focus({ preventScroll: true })
  if (inside && document.activeElement === document.body && byKey) enter(next ?? part) // the button is gone or used up: the key focus goes to the next one near it
  putting = false
}
const buttons = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('button:not([disabled]), summary')].filter((b) => b.checkVisibility() && b.tabIndex >= 0) // not what lies in a closed card
/** Put the key focus on the first thing in a part that can be chosen. */
function enter(part: ParentNode | null) {
  const list = part ? buttons(part) : []
  ;(list.find((b) => !b.matches('.close, .link')) ?? $('fly')).focus({ preventScroll: true }) // never on "Take it back": a second Enter would undo the first
}

/** What the middle of the page shows: the map when you choose a world and while turns pass, and else your ship. */
function shot(): Shot {
  const v = session.view, of = `${flying} ${ui.step} ${ui.menu} ${v.stop?.number}`
  if (wish && wish.of !== of) wish = null
  return wish?.shot ?? (looking ? 'all' : flying ? (far ? 'flight' : 'ship') : ui.step === 'next' && !ui.menu && v.stop?.next ? 'flight' : 'ship')
}
function lookAt(x: Shot) {
  if (flying) return
  wish = { shot: x, of: `${flying} ${ui.step} ${ui.menu} ${session.view.stop?.number}` }
  hideTip()
  render()
}
/** Where everything on the map is. */
function plan(): Chart {
  const is = shot(), y = parts.strip.offsetTop + parts.strip.offsetHeight, w = ship.clientWidth, h = ship.clientHeight
  return chart(system(session.view, session.passed), is, { x: 0, y, w, h: is === 'ship' ? SKY * rem : h - y }, rem, tagSize)
}

/** The pictures of the two next worlds get smaller when their words need the room: they are big on the map anyway. */
function squeeze() {
  const body = $('body'), both = body?.querySelector<HTMLElement>('.worlds')
  if (!body || !both) return
  both.style.removeProperty('--ball')
  const over = body.scrollHeight - body.clientHeight
  if (over > 0) both.style.setProperty('--ball', `${Math.max(2.7 * rem, both.querySelector<HTMLElement>('.planet')!.offsetHeight - over)}px`)
}
/** The lower edge of a list fades as long as something follows below it. */
function fade() { for (const e of [$('body'), parts.news]) e?.classList.toggle('more', e.scrollTop + e.clientHeight < e.scrollHeight - 8) }
function render() {
  const v = session.view, note = flying || pages.length ? null : guide.tip(state())
  if (note?.step && v.stop && note.id !== coach.dataset.note) { ui.step = note.step; ui.menu = null }
  ui.step = v.stop && !flying ? openStep(session, ui.step) : null // from here on it changes only when the player acts
  if (ui.step && !ui.menu && begun && !pages.length) session.looked.add(ui.step)
  const grow = freeToGrow(session) && !flying && !note?.hide?.includes('rim')
  stage.fast = flying && !v.over
  stage.show(v, session.rim(), !grow || session.room.outside === null ? 'none' : session.can.build ? 'bright' : 'pale')
  put(parts.top, top(session))
  put(parts.home, home(v))
  put(parts.news, news(session))
  parts.news.tabIndex = parts.news.scrollHeight > parts.news.clientHeight + 1 ? 0 : -1 // the arrow keys can move it, if there is something to move
  const c = plan()
  ship.dataset.shot = c.shot
  put(parts.where, where(v, c.shot))
  put(parts.strip, strip(v, session.why, flying, c.shot))
  stage.look(c, opening)
  opening = opening && !begun
  put(parts.map, map(session, c))
  put(parts.hexes, hexes(session, (q, r) => stage.place(q, r), ui.menu, cursor, grow))
  put(parts.now, now(session, ui))
  put(parts.bottom, bottom(session, flying, ui))
  squeeze()
  fade()
  game.classList.toggle('flying', flying)
  showCoach()
  stage.windows()
  if (tipOn && !tipOn.isConnected) hideTip()
  if (v.over && begun && !flying && !pages.length && !looking) { memory.write('played', 'yes'); push('end') }
}

// ------------------------------------------------------------------------------------------------ what changed: the bigger the event, the more it shows
const calm = () => settings.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches
const bump = (e: Element | null, size: number) => { if (e && !calm()) e.animate([{ transform: 'scale(1)' }, { transform: `scale(${1 + size})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }) }
const glow = (e: Element | null, ms = 900) => { if (e && !calm()) e.animate([{ boxShadow: '0 0 0 .2rem #f4d9a8, 0 0 2rem #e8b25c' }, { boxShadow: '0 0 0 0 transparent, 0 0 0 transparent' }], { duration: ms, easing: 'ease-out' }) }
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
  if (!calm()) e.animate([{ transform: 'translateY(.7rem)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1, offset: 0.75 }, { transform: 'translateY(-.4rem)', opacity: 0 }], { duration: 1500, fill: 'forwards' })
  setTimeout(() => e.remove(), 1500)
}
function react(was: View, is: View) {
  for (const s of ['food', 'energy', 'materials'] as const) rise(`store-${s}`, is.stores[s] - was.stores[s])
  rise('store-crews', is.crews - was.crews)
  rise('store-hold', is.containers - was.containers)
  for (const x of ['class', 'worlds', 'ship'] as const) {
    if (is.sides[x].stars !== was.sides[x].stars) { bump($(`side-${x}`), 0.16); glow($(`side-${x}`), 1500) }
    else if (is.sides[x].count !== was.sides[x].count) bump($(`side-${x}`), 0.06)
  }
  const need = parts.home.querySelector('.need'), left = (v: View) => v.colonies.reduce((n, c) => n + c.left, 0)
  if (is.home.children < was.home.children) bump(parts.home.querySelector('.tag'), 0.3)
  if (is.home.step !== was.home.step || is.home.ahead.step !== was.home.ahead.step) glow(need, 1200)
  if (is.turn === was.turn) {
    const asked = is.colonies.find((c, i) => c.ask.problem !== was.colonies[i]?.ask.problem && session.last === `ask ${c.id}`)
    if (is.stop?.send.given && !was.stop?.send.given) stage.play('home', is.stop.send.given)
    else if (asked) stage.signal(asked.name, true)
    else if (is.home.flying.length > was.home.flying.length) stage.play('home')
  } else light(is)
  if (left(is) > left(was)) stage.play('down')
}
/** Every letter that has just arrived was light a moment ago: from Earth, or from a world where somebody writes. */
const HOME = ['home', 'fed', 'taken', 'faster']
function light(v: View) {
  const from = new Set(v.news.filter((m) => m.arrives === v.turn && m.sent < m.arrives).map((m) => (HOME.includes(m.type) ? 'Earth' : 'name' in m ? m.name : '')))
  ;[...from].filter(Boolean).forEach((name, i) => stage.signal(name, false, i * 0.25))
}
/** Do something, show it, and let the numbers answer. */
function change(what: () => boolean | void): boolean {
  const was = session.view, done = what() !== false
  render()
  if (done && !pages.length) react(was, session.view)
  if (session.note) bump(parts.bottom.querySelector('.note'), 0.03)
  return done
}

// ------------------------------------------------------------------------------------------------ the guide
const state = () => ({ s: session, v: session.view, menu: ui.menu, step: ui.step })
function showCoach() {
  const c = state(), note = flying || pages.length ? null : guide.tip(c)
  for (const h of HIDDEN) game.classList.toggle(`no-${h}`, !!note?.hide?.includes(h))
  if (!note) { coach.hidden = spot.hidden = true; return }
  guide.show(note, c.v.turn)
  const target = note.at(c).map((q) => document.querySelector<HTMLElement>(q)).find((e) => e && e.offsetParent !== null)
  const html = `<p>${note.text(c)}</p><div class="row">${note.next ? `<button type="button" class="main" data-go="tip">${note.next}</button>` : '<span class="why">Your turn.</span>'}<button type="button" class="link" data-go="noguide">Leave the guide</button><small>${guide.progress}</small></div>`
  const fresh = coach.dataset.note !== note.id || coach.hidden
  const did = `${session.saved.commands.length} ${ui.step} ${ui.menu} ${ui.stay}`
  if (fresh) spot.dataset.did = did
  spot.classList.toggle('open', spot.dataset.did !== did) // the rest of the page is dark only until the player does something
  if (fresh) { coach.innerHTML = html; coach.dataset.note = note.id; spot.innerHTML = '<i></i>'; target?.scrollIntoView({ block: 'nearest' }) }
  coach.hidden = false
  coach.classList.toggle('wide', target === ship)
  spot.hidden = !target
  placeCoach(target ?? ship)
  if (!fresh || !byKey) return
  putting = true // the key focus goes to the button of the note, or to what the note wants
  ;(coach.querySelector<HTMLElement>('.main') ?? (target?.matches('button') ? target : target && buttons(target)[0]))?.focus({ preventScroll: true })
  putting = false
}
/** The light lies on the target. The words stand next to its column, over the edge of the ship: never on the column that they talk about. */
function placeCoach(target: HTMLElement) {
  const t = target.getBoundingClientRect(), c = ship.getBoundingClientRect(), w = coach.offsetWidth, h = coach.offsetHeight, gap = 20, pad = target === ship ? -4 : 6
  Object.assign(spot.style, { left: `${t.left - pad}px`, top: `${t.top - pad}px`, width: `${t.width + 2 * pad}px`, height: `${t.height + 2 * pad}px` })
  const fit = (n: number, size: number, most: number) => Math.max(12, Math.min(n, most - size - 12)), under = parts.strip.getBoundingClientRect().bottom + 8, level = Math.max(under, fit((t.top + t.bottom - h) / 2, h, innerHeight)) // never over the line that says why the flight stopped
  if (ship.dataset.shot !== 'ship' && t.left >= c.right - 4) { // over the map: where it hides no world, and as near to the target as that allows
    const rest = [...parts.map.querySelectorAll('.at:not(.dark), .at:not(.dark) .tag')].map((e) => e.getBoundingClientRect()), low = c.bottom - gap - h, right = c.right - gap - w, left = c.left + gap
    const hides = ([x, y]: number[]) => rest.reduce((s, r) => s + Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top)), 0)
    const spots = [right, (left + right) / 2, left].flatMap((x) => [level, low, under, (low + under) / 2].map((y) => [x, Math.max(under, Math.min(y, low))])), [x, y] = spots.map((p, i) => ({ p, cost: hides(p) + i })).sort((p, q) => p.cost - q.cost)[0].p
    Object.assign(coach.style, { left: `${x}px`, top: `${y}px` })
    return
  }
  const [x, y] = target === ship ? [c.left + (c.width - w) / 2, c.bottom - h - gap]
    : t.bottom <= c.top + 4 ? [fit((t.left + t.right - w) / 2, w, innerWidth), Math.max(under, t.bottom + gap)]
    : t.right <= c.left + 4 ? [c.left + gap, level]
    : t.left >= c.right - 4 ? [c.right - gap - w, level]
    : [t.right + gap + w < c.right ? t.right + gap : t.left - gap - w, level]
  Object.assign(coach.style, { left: `${x}px`, top: `${y}px` })
}

// ------------------------------------------------------------------------------------------------ hints: what a thing is, when the mouse moves onto it or the key focus reaches it
let tipOn: HTMLElement | null = null, tipTimer = 0
const mouse = { x: -1, y: -1 }
function hideTip() { clearTimeout(tipTimer); tipOn = null; tip.hidden = true }
function hint(e: HTMLElement | null, wait: number) {
  if (e === tipOn) return
  const warm = !tip.hidden // somebody who reads hints gets the next one at once
  hideTip()
  if (!e || flying) return
  tipOn = e
  tipTimer = window.setTimeout(() => {
    tip.innerHTML = tipOf(session, e.dataset.tip!)
    tip.hidden = false
    placeTip(e.getBoundingClientRect(), e)
  }, warm ? 0 : wait)
}
/** A hint lies next to its thing, or in the part of the ship: at the nearest place where it covers nothing that can be chosen. */
function placeTip(t: DOMRect, e: HTMLElement) {
  const c = ship.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 10, over = [...document.querySelectorAll<HTMLElement>('#game button, #game summary, #coach')].filter((b) => b.offsetParent !== null && !b.contains(e) && !e.contains(b)).map((b) => b.getBoundingClientRect())
  const fit = (n: number, size: number, most: number) => Math.max(8, Math.min(n, most - size - 8)), middle = (t.left + t.right - w) / 2, level = (t.top + t.bottom - h) / 2
  const both = (r: DOMRect, x: number, y: number) => Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x)) * Math.max(0, Math.min(r.bottom, y + h) - Math.max(r.top, y))
  const [best] = [middle, t.right + gap, t.left - w - gap, c.left + gap, (c.left + c.right - w) / 2, c.right - w - gap].flatMap((x) => [t.bottom + gap, t.top - h - gap, level, c.top + gap, c.bottom - h - gap].map((y) => {
    const at = [fit(x, w, innerWidth), fit(y, h, innerHeight)] as const
    return { at, covers: both(t, ...at) + over.reduce((n, r) => n + both(r, ...at), 0), far: Math.hypot(at[0] - middle, at[1] - t.bottom - gap) }
  })).sort((p, q) => p.covers - q.covers || p.far - q.far)
  Object.assign(tip.style, { left: `${best.at[0]}px`, top: `${best.at[1]}px` })
}
document.addEventListener('pointermove', (e) => {
  if (e.clientX === mouse.x && e.clientY === mouse.y) return // the page has moved, and not the mouse
  Object.assign(mouse, { x: e.clientX, y: e.clientY })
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
  title: () => title(played(), begun && !session.view.over ? session.view : null), menu: () => menu(session.view), ask: () => ask(session.view, asked !== 'same'),
  help: () => howToPlay(), rules: () => rules(session.saved.start), settings: () => settingsPage(calm(), !!document.fullscreenElement), keys: () => keysPage(waiting), end: () => endOfRun(session.view),
}
type Page = keyof typeof PAGES
const pages: Page[] = []
let before: string | null = null // what had the key focus under the first page

/** Draw the top page, and give the focus to the button that most players want. */
function paint(focus = '[autofocus]') {
  const page = pages.at(-1)!
  dialog.className = page
  dialog.innerHTML = PAGES[page]()
  if (!dialog.open) dialog.showModal()
  dialog.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  stage.windows()
}
function push(page: Page) {
  if (!pages.length) before = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[id]')?.id ?? null
  hideTip()
  pages.push(page)
  first()
  render()
  paint()
  dialog.scrollTop = 0
}
/** Close every page, and go back to the game. */
function shut() {
  pages.length = 0
  waiting = null
  dialog.close()
  first()
  render()
  if (byKey && !pages.length) (before && $(before)?.offsetParent ? $(before) : $('fly')).focus({ preventScroll: true })
}
/** Every page has a way back, but the first screen and the end of a run lie on nothing. */
function back() {
  if (waiting) { waiting = null; return paint() }
  if (pages.length > 1) { pages.pop(); return paint() }
  if (pages[0] === 'title' ? begun && !session.view.over : pages[0] !== 'end') shut()
}
/** The first screen and the end of a run lie on one big picture, and the game is not there. */
function first() {
  const on = pages[0] === 'title' ? 'key' : pages[0] === 'end' ? 'end' : ''
  if (cover.dataset.on === on) return
  cover.dataset.on = on
  cover.hidden = !on
  cover.innerHTML = on ? picture('cover', on, on === 'end' ? { light: 0.5, y: 0.5 } : {}) : ''
  stage.bare = !!on
  game.classList.toggle('away', !!on)
  fit()
}

// ------------------------------------------------------------------------------------------------ actions
/** Turn after turn, so that the way can be seen. A click or a key makes it faster, and Esc stops it. */
async function fly() {
  if (flying || pages.length) return
  const was = session.view, from = was.turn
  settle()
  ui = { step: null, menu: null, stay: null }
  hideTip()
  stage.point(null)
  far = ship.dataset.shot !== 'ship' || session.leg() > 2 // for one or two turns the camera stays with the ship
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
  }
  if (session.view.over && settings.pace && !calm()) { // the camera goes back until you see your whole way. A click or a key ends it sooner
    looking = true
    render()
    await new Promise<void>((ok) => { wake = ok; setTimeout(ok, FAREWELL) })
    looking = false
  }
  flying = false
  parts.news.scrollTop = 0
  if (session.view.stop) ready()
  render()
  if (!pages.length) react(was, session.view)
  if (halt && !session.view.over) push('menu')
  else if (byKey && !pages.length) (session.view.stop ? parts.now.querySelector<HTMLElement>('[aria-selected=true]') : $('fly'))?.focus({ preventScroll: true })
}

/** Stop waiting for the next step to take its place. */
function settle() { clearTimeout(beat); beat = 0; $('body')?.classList.remove('picked') }
function openAt(id: Step, focus: 'tab' | 'body' | null) {
  settle()
  ui.menu = null
  ui.step = id
  render()
  if (focus === 'tab') $(`step-${id}`)?.focus({ preventScroll: true })
  if (focus === 'body') enter($('body'))
}
/** An answer with one click: show it for a moment, then open what comes next. */
function advance() {
  settle()
  $('body')?.classList.add('picked')
  beat = window.setTimeout(() => {
    const key = byKey
    ui.step = null
    render()
    if (key) enter($('body'))
  }, BEAT)
}

function go(what: string) {
  switch (what) {
    case 'look': looking = true; wish = before = null; return shut() // the whole system once more, before a new run
    case 'result': looking = false; return render()
    case 'next': { // the bright button: the next question, or the flight
      if (looking) return go('result')
      const next = session.view.stop ? leads(session, ui.menu ? null : ui.step) : null
      if (!next) return void fly()
      openAt(next, byKey ? 'body' : null)
      return glow($('body'))
    }
    case 'end': {
      if (looking) return go('result')
      if (missing(session).length) return go('next')
      settle()
      const at = session.view.stop
      change(() => { if (!session.do('end')) return false; ui.menu = ui.stay = null; if (at || session.view.stop) ui.step = null; return true })
      if (session.view.stop) ready()
      return void (parts.news.scrollTop = 0)
    }
    case 'pack': return void change(() => session.pack())
    case 'undo': {
      const undone = session.last.split(' ')[0], at = ({ offer: 'offer', load: 'load', focus: 'next', leave: 'stay', home: 'home', ask: 'home', help: 'home', route: 'next' } as Record<string, Step>)[undone]
      settle()
      if (session.canUndo) change(() => { session.undo(); if (at && session.view.stop) { ui.step = at; ui.menu = null } })
      return
    }
    case 'close': return closeMenu()
    case 'map': return lookAt(SHOTS[(SHOTS.indexOf(shot()) + 1) % SHOTS.length])
    case 'ship': { // an empty room first, because most people come to build
      settle()
      ui.menu = null
      lookAt('ship')
      cursor = parts.hexes.querySelector<HTMLElement>('.hex.empty, .hex.rim')?.dataset.hex ?? parts.hexes.querySelector<HTMLElement>('.hex')?.dataset.hex ?? null
      render()
      return parts.hexes.querySelector<HTMLElement>(`[data-hex="${cursor}"]`)?.focus({ preventScroll: true })
    }
    case 'change': ui.menu += ' change'; render(); if (byKey) enter($('body')); return
    case 'tip':
      guide.next(state())
      render()
      if (byKey && coach.hidden) enter(session.view.stop ? $('body') : null)
      return
    case 'noguide': guide.on = false; return render()
    case 'again': return play('full') // what Earth needs, and the ship you start with, change only after the first campaign
    case 'same': return play('same')
    case 'yes': return play(asked)
    case 'title': pages.length = 0; return push('title')
    case 'resume': return shut()
    case 'help': case 'rules': case 'settings': case 'keys': case 'menu': return push(what)
    case 'ask': asked = 'same'; return push('ask')
    case 'back': return back()
    case 'firstkeys': firstKeys(); return keep()
    case 'copy': {
      const say = (t: string) => { const b = dialog.querySelector('[data-go="copy"]'); if (b) b.textContent = t }
      return void navigator.clipboard.writeText(JSON.stringify(session.saved)).then(() => say('Copied'), () => say('The browser does not allow it'))
    }
  }
}
/** One step back: from the list of changes to the room, and from the room to the question. */
function closeMenu() {
  const was = ui.menu, list = was?.endsWith(' change')
  ui.menu = list ? was!.split(' ')[0] : null
  render()
  if (list) { if (byKey) enter($('body')); return }
  if (byKey && was) (parts.hexes.querySelector<HTMLElement>(`[data-hex="${was}"]`) ?? parts.top.querySelector<HTMLElement>(`[data-menu="${was}"]`) ?? $('fly')).focus({ preventScroll: true })
}

// ------------------------------------------------------------------------------------------------ settings
/** Use the settings, keep them, and draw the page again. */
function keep() {
  memory.write('settings', JSON.stringify(settings))
  use()
  if (pages.length) paint(document.activeElement?.getAttribute('data-set') ? `[data-set="${document.activeElement.getAttribute('data-set')}"]` : document.activeElement?.getAttribute('data-key') ? `[data-key="${document.activeElement.getAttribute('data-key')}"]` : undefined)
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
  else settings.calm = x === 'true'
  keep()
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) void (navigator as { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {}) // so that Esc opens the menu there too, where the browser allows it
  if (pages.at(-1) === 'settings') paint(`[data-set="full ${!!document.fullscreenElement}"]`)
})
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', use)

// ------------------------------------------------------------------------------------------------ mouse
document.addEventListener('pointerdown', () => { byKey = false }, true)
document.addEventListener('click', (e) => {
  if (flying) { hurry = true; return wake() }
  const b = (e.target as Element).closest<HTMLElement>('button'), on = b ? Object.entries(b.dataset).filter(([k]) => k !== 'tip').join() : '', again = e.detail > 1
  hideTip()
  if (again && (on !== pressed || b?.dataset.hex || b?.dataset.menu)) return // the second half of a double click never reaches another button, and closes nothing
  pressed = on
  if (!b) {
    if (ui.menu && !(e.target as Element).closest('#side, #coach')) closeMenu()
    return
  }
  const { do: command, go: action, hex, menu: store, start: mode, step: head, stay, set: setting, key, view } = b.dataset
  if (command) {
    const kind = command.split(' ')[0]
    const done = change(() => { if (!session.do(command)) return false; if (kind === 'build') ui.menu = null; if (kind === 'leave') ui.stay = null; return true })
    if (done && kind === 'build' && byKey) enter($('body'))
    if (done && ui.step && ONE_CLICK.includes(ui.step) && kind === 'offer') advance()
  } else if (action) go(action)
  else if (view) lookAt(view as Shot)
  else if (stay) { ui.stay = Number(stay); session.note = ''; render() }
  else if (head) openAt(head as Step, byKey ? 'body' : null)
  else if (setting) { const [what, x] = setting.split(' '); set(what, x) }
  else if (key) { waiting = key as Action; paint(`[data-key="${key}"]`) }
  else if (mode) {
    if (!begun || session.view.over || !session.saved.commands.length) return play(mode)
    asked = mode // a run is on: it would be lost
    push('ask')
  }
  else if (hex || store) {
    settle()
    ui.menu = ui.menu === (hex ?? store) ? null : (hex ?? store)!
    session.note = ''
    render()
    stage.point(room())
    if (ui.menu && byKey) enter($('body'))
  }
})

// ------------------------------------------------------------------------------------------------ keys
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** The arrow keys move inside a group: to the nearest room on that side, through the steps, or through the choices. */
function arrow([x, y]: [number, number]): boolean {
  const at = document.activeElement as HTMLElement
  if (at.dataset.hex) {
    const from = at.getBoundingClientRect(), near = [...parts.hexes.querySelectorAll<HTMLElement>('.hex')].filter((h) => h !== at).map((h) => {
      const b = h.getBoundingClientRect(), dx = b.left - from.left, dy = b.top - from.top, far = Math.hypot(dx, dy), ahead = (dx * x + dy * y) / far
      return { h, cost: ahead > 0.4 ? far * (2 - ahead) : Infinity }
    }).sort((a, b) => a.cost - b.cost)[0]
    if (near && near.cost < Infinity) { at.tabIndex = -1; near.h.tabIndex = 0; near.h.focus({ preventScroll: true }) }
    return true
  }
  if (at.dataset.step) {
    const list = stepsOf(session).filter((s) => !s.no), i = list.findIndex((s) => s.id === at.dataset.step)
    openAt(list[(i + x + y + list.length) % list.length].id, 'tab')
    return true
  }
  const group = at.closest('#body, nav.menu, [role=radiogroup], .buttons, .keys, .go'), list = group ? buttons(group) : [], i = list.indexOf(at)
  if (at.id === 'fly' && y < 0) { enter($('body')); return true } // from the bright button up into the list above it
  if (i < 0) return false
  list[(i + x + y + list.length) % list.length].focus()
  return true
}

document.addEventListener('keydown', (e) => {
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
  if (e.key === 'Escape') { // a browser closes a dialog on the second Esc, whatever the page says
    e.preventDefault()
    return pages.length ? back() : looking ? go('result') : ui.menu ? closeMenu() : push('menu')
  }
  if (waiting) {
    if (e.key === 'Tab' || e.repeat) return
    e.preventDefault()
    const action = waiting
    if (rebind(action, letter)) { waiting = null; memory.write('settings', JSON.stringify(settings)); render(); paint(`[data-key="${action}"]`) }
    return
  }
  if (ARROWS[e.key]) { if (arrow(ARROWS[e.key])) e.preventDefault(); return }
  if (e.repeat) return
  if (pages.length) { if (pages.at(-1) === 'end') { if (letter === 'n') go('again'); else if (actionOf(letter) === 'map') go('look') } return }
  if (/^[1-3]$/.test(letter) && !session.view.stop) return parts.now.querySelectorAll<HTMLElement>('.can .three button')[Number(letter) - 1]?.focus({ preventScroll: true }) // what a container may turn into
  const number = /^[1-9]$/.test(letter) ? stepsOf(session)[Number(letter) - 1] : null, action = actionOf(letter)
  if (number) return number.no ? undefined : openAt(number.id, 'body')
  if (action) { e.preventDefault(); go(action === 'next' && !coach.hidden && coach.querySelector('[data-go=tip]') ? 'tip' : action) } // the bright button is the one of the guide, as long as a note stands there
})
let wheel = 0
ship.addEventListener('wheel', (e) => { // the wheel moves the camera one step farther away, or nearer
  const now = performance.now(), to = SHOTS[SHOTS.indexOf(shot()) + Math.sign(e.deltaY)]
  if (now - wheel < 500 || Math.abs(e.deltaY) < 12 || !to || pages.length) return
  wheel = now
  lookAt(to)
}, { passive: true })
stage.onMove = (on) => ship.classList.toggle('moving', on)
dialog.addEventListener('cancel', (e) => e.preventDefault()) // Esc goes through back(), like every other way back

// ------------------------------------------------------------------------------------------------ start
function fit() {
  const a = ship.getBoundingClientRect(), words = parts.strip
  rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  stage.fit(innerWidth, innerHeight, window.devicePixelRatio || 1, rem, { x: a.x, y: a.y, w: a.width, h: a.height }, words.offsetTop + words.offsetHeight + SKY * rem, rem)
  render()
}
function boot() {
  load(memory.read('settings'))
  const direct = fromAddress()
  if (direct) begin(direct)
  else push('title')
  use()
  new ResizeObserver(fit).observe(ship)
  addEventListener('resize', fit) // another screen may have other pixels, with the same size
  for (const p of [parts.now, parts.news]) p.addEventListener('scroll', () => { fade(); if (!coach.hidden) showCoach() }, { passive: true, capture: true })
}
const wait = () => { if (stage.cameras?.main) boot(); else requestAnimationFrame(wait) } // Phaser needs a moment
wait()
