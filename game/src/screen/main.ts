/** Joins the page, the drawing, the session and the guide. */
import type { Start } from '../rules/run.ts'
import { nothingLeft, ready, stillTrue, type View } from '../rules/view.ts'
import { Guide, GUIDED } from './guide.ts'
import { howToPlay } from './howto.ts'
import { ask, endOfRun, keysPage, menu, rules, settingsPage, title } from './pages.ts'
import { bottom, freeToGrow, hexes, hexMenu, holdMenu, missing, news, now, ONE_CLICK, openStep, orders, sign, stepsOf, strip, sumMenu, tipOf, top, why as nowOrWait, type Step } from './panels.ts'
import { Session, type Saved } from './session.ts'
import { actionOf, firstKeys, letterOf, load, rebind, settings, type Action } from './settings.ts'
import { startDrawing } from './ship.ts'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const game = $('game'), parts = { top: $('top'), orders: $('orders'), news: $('news'), strip: $('strip'), hexes: $('hexes'), now: $('now'), menu: $('menu'), bottom: $('bottom'), more: $('more') }
const ship = $('ship'), side = $('side'), dialog = $<HTMLDialogElement>('dialog'), coach = $('coach'), spot = $('spot'), tip = $('tip')
const drawing = startDrawing($('canvas'))
const BEAT = 450 // milliseconds in which an answer can be seen, before the next step takes its place. A double click ends in it
const ONE_CLAIM = 800 // a second press on the key in this time sends no second claim

let start: Start = 'first', session = new Session({ seed: anySeed(), start }), begun = false, guide = new Guide(false)
let open: string | null = null, more: string | null = null // the room or store whose menu is open, and the order that says more
let step: Step | null = null, last: Step | null = null, beat = 0 // the step that is open, and the one that was answered before it
let why: { text: string; then: View } | null = null // why the last flight stopped, and how it was then
let sent = -ONE_CLAIM, pressed = '' // when the key sent a claim, and what the last click was on
let flying = false, hurry = false, halt = false, wake = () => {}
let cursor: string | null = null, byKey = false, waiting: Action | null = null
let asked = 'same' // what starts if the player says yes: the same worlds again, or one of the ways to play

function anySeed() { return 1 + Math.floor(Math.random() * 999_999) }
const memory = {
  read(key: string) { try { return localStorage.getItem(key) } catch { return null } },
  write(key: string, text: string) { try { localStorage.setItem(key, text) } catch { /* a private window forgets it */ } },
}
const played = () => memory.read('played') === 'yes'

/** ?seed=101&start=full opens one run directly, for a test or to show somebody the same worlds. */
function fromAddress(): Saved | null {
  const p = new URLSearchParams(location.search), seed = Number(p.get('seed'))
  return Number.isInteger(seed) && seed > 0 ? { seed, start: p.get('start') === 'full' ? 'full' : 'first', commands: [] } : null
}

/** Start a run: 'same' for the same worlds again, or a way to play. */
function play(mode: string) {
  if (mode === 'same') begin({ seed: session.saved.seed, start })
  else begin({ seed: mode === 'guide' ? GUIDED : anySeed(), start: mode === 'full' ? 'full' : 'first' }, mode === 'guide')
}
function begin(saved: { seed: number; start: Start }, guided = false) {
  start = saved.start
  session = new Session(saved)
  guide = new Guide(guided)
  open = more = step = last = why = cursor = null
  begun = true
  shut()
  parts.news.scrollTop = 0
}

// ------------------------------------------------------------------------------------------------ the page
const KEYS = ['data-do', 'data-go', 'data-hex', 'data-menu', 'data-more', 'data-step', 'data-see'], written = new WeakMap<HTMLElement, string>()
let putting = false // the focus goes back to where it was: that is no reason for a hint
/** Put new HTML into a part, if it is new. The key focus and opened details stay as they were. */
function put(part: HTMLElement, html: string) {
  if (written.get(part) === html) return
  written.set(part, html)
  const old = document.activeElement, inside = old && part.contains(old) && old !== part
  const key = inside ? KEYS.map((a) => [a, old.getAttribute(a)]).find(([, x]) => x !== null) : null
  const kept = [...part.querySelectorAll<HTMLDetailsElement>('details[data-keep][open]')].map((d) => d.dataset.keep)
  part.innerHTML = html
  for (const k of kept) part.querySelector(`details[data-keep="${k}"]`)?.setAttribute('open', '')
  putting = true
  if (key) part.querySelector<HTMLElement>(`[${key[0]}="${key[1]}"]:not([disabled])`)?.focus({ preventScroll: true })
  if (inside && document.activeElement === document.body && byKey) enter(part) // the button is gone or used up: the key focus goes to the next one near it
  putting = false
}
const buttons = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('button:not([disabled]), summary')].filter((b) => b.offsetParent !== null && b.tabIndex >= 0)
/** Put the key focus on the first thing in a part that can be chosen. */
function enter(part: ParentNode | null) {
  const list = part ? buttons(part) : []
  ;(list.find((b) => !b.classList.contains('close')) ?? list[0] ?? $('fly')).focus({ preventScroll: true })
}

function render() {
  const v = session.view, note = flying || pages.length ? null : guide.tip(state())
  if (note?.step && v.stop && note.id !== coach.dataset.tip) { step = note.step; open = null }
  step = v.stop && !flying ? openStep(session, step, last) ?? last ?? stepsOf(session).find((x) => !x.no)!.id : null // from here on it changes only when the player acts
  const rim = freeToGrow(session) && !guide.tip(state())?.hide?.includes('rim')
  drawing.build = step === 'build' && !open
  drawing.show(v, session.rim(), rim)
  put(parts.top, top(v))
  put(parts.orders, orders(session, more))
  put(parts.news, news(session))
  put(parts.strip, strip(v, why?.then.turn === v.turn && stillTrue(why.text, why.then, v, session.can) ? why.text : null, flying))
  put(parts.hexes, hexes(session, (q, r) => drawing.place(q, r), (side) => drawing.ahead(side), open, cursor, rim))
  side.classList.toggle('menu', !!open)
  parts.menu.hidden = !open
  if (open) put(parts.menu, open === 'hold' ? holdMenu(session) : open === 'food' || open === 'energy' || open === 'crews' ? sumMenu(v, open) : hexMenu(session, open))
  else written.delete(parts.menu)
  const body = $('body'), tall = body?.dataset.for === step ? body.offsetHeight : 0
  put(parts.now, now(session, step, !!open))
  if (tall && !open) $('body').style.minHeight = `${tall / parseFloat(getComputedStyle(document.documentElement).fontSize)}rem` // an open step never gets shorter, so nothing in it moves when the column scrolls
  put(parts.bottom, bottom(session, flying, open ? null : step, !!open))
  showMore()
  game.classList.toggle('flying', flying)
  showCoach()
  if (tipOn && !tipOn.isConnected) hideTip()
  if (v.over && begun && !pages.length) { memory.write('played', 'yes'); push('end') }
}

/** "Claim now or wait?" lies next to its card, over the edge of the ship. The next click closes it. */
function showMore() {
  const link = more && parts.orders.querySelector<HTMLElement>(`[data-more="${more}"]`), order = session.view.orders.find((o) => o.kind === more)
  parts.more.hidden = !link || !order
  if (!link || !order) { more = null; return }
  put(parts.more, nowOrWait(order, session.view))
  const card = link.closest('article')!.getBoundingClientRect(), gap = 14
  Object.assign(parts.more.style, { left: `${card.right + gap}px`, top: `${Math.max(gap, Math.min(card.top, innerHeight - parts.more.offsetHeight - gap))}px` })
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
  if (is.score.you !== was.score.you || is.score.ostara !== was.score.ostara || is.least !== was.least) bump(parts.top.querySelector('.score'), 0.25)
  for (const o of is.orders) {
    const before = was.orders.find((x) => x.kind === o.kind), card = $(`order-${o.kind}`), can = (v: View) => ready(v).some((x) => x.kind === o.kind)
    if (o.result && !before?.result) glow(card, 1800)
    else if (o.mine && !before?.mine) { glow(card); bump(card, 0.03) }
    else if (can(is) && !can(was)) bump(card, 0.03)
  }
}
/** Do something, show it, and let the numbers answer. */
function change(what: () => boolean | void): boolean {
  const was = session.view, done = what() !== false
  render()
  if (done && !pages.length) react(was, session.view)
  if (session.note?.bad) bump(parts.bottom.querySelector('.note'), 0.03)
  return done
}

// ------------------------------------------------------------------------------------------------ the guide
const state = () => ({ s: session, v: session.view, menu: open })
function showCoach() {
  const c = state(), note = flying || pages.length ? null : guide.tip(c)
  for (const h of ['orders', 'steps', 'more', 'storage'] as const) game.classList.toggle(`no-${h}`, !!note?.hide?.includes(h))
  if (!note) { coach.hidden = spot.hidden = true; return }
  guide.show(note, c.v.turn)
  const target = note.at(c).map((q) => document.querySelector<HTMLElement>(q)).find((e) => e && e.offsetParent !== null)
  const html = `<p>${note.text(c)}</p><div class="row">${note.next ? `<button type="button" class="main" data-go="tip" data-note="${note.id}">${note.next}</button>` : '<span class="why">Your turn.</span>'}<button type="button" class="link" data-go="noguide">Leave the guide</button><small>${guide.progress}</small></div>`
  if (coach.dataset.tip !== note.id || coach.hidden) { coach.innerHTML = html; coach.dataset.tip = note.id; target?.scrollIntoView({ block: 'nearest' }) }
  coach.hidden = false
  coach.classList.toggle('wide', target === ship)
  spot.hidden = !target
  placeCoach(target ?? ship)
}
/** The light lies on the target. The words stand next to its column, over the edge of the ship: never on the column that they talk about. */
function placeCoach(target: HTMLElement) {
  const t = target.getBoundingClientRect(), c = ship.getBoundingClientRect(), w = coach.offsetWidth, h = coach.offsetHeight, gap = 20, pad = target === ship ? -4 : 6
  Object.assign(spot.style, { left: `${t.left - pad}px`, top: `${t.top - pad}px`, width: `${t.width + 2 * pad}px`, height: `${t.height + 2 * pad}px` })
  const fit = (n: number, size: number, most: number) => Math.max(12, Math.min(n, most - size - 12)), level = fit((t.top + t.bottom - h) / 2, h, innerHeight)
  const [x, y] = target === ship ? [c.left + (c.width - w) / 2, c.bottom - h - gap]
    : t.bottom <= c.top + 4 ? [fit((t.left + t.right - w) / 2, w, innerWidth), t.bottom + gap]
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
  if (!e || flying || e.getAttribute('aria-expanded') === 'true') return // its words are open already
  tipOn = e
  tipTimer = window.setTimeout(() => {
    tip.innerHTML = tipOf(session, e.dataset.tip!)
    tip.hidden = false
    placeTip(e.getBoundingClientRect(), e)
  }, warm ? 0 : wait)
}
/** A hint lies next to its thing, or in the part of the ship: at the nearest place where it covers nothing that can be chosen. */
function placeTip(t: DOMRect, e: HTMLElement) {
  const c = ship.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 10, over = [...document.querySelectorAll<HTMLElement>('#game button, #game summary, #more')].filter((b) => b.offsetParent !== null && !b.contains(e) && !e.contains(b)).map((b) => b.getBoundingClientRect())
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
  const at = e.target as Element, route = at.closest<HTMLElement>('[data-do^="route"]')?.dataset.do
  hint(at.closest<HTMLElement>('[data-tip]'), 450)
  drawing.point(route ? (route.endsWith('right') ? 1 : 0) : null)
})
document.addEventListener('focusin', (e) => {
  const at = e.target as HTMLElement
  if (at.dataset.hex) cursor = at.dataset.hex
  if (byKey && !putting) hint(at.closest<HTMLElement>('[data-tip]'), 450)
  drawing.point(at.dataset.do?.startsWith('route') ? (at.dataset.do.endsWith('right') ? 1 : 0) : null)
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
/** The first screen shows only the ship and the stars behind it. */
function first() {
  const on = pages[0] === 'title'
  if (drawing.bare === on) return
  drawing.bare = on
  game.classList.toggle('first', on)
  fit()
}

// ------------------------------------------------------------------------------------------------ actions
/** Turn after turn, so that the way can be seen. A click or a key makes it faster, and Esc stops it. */
async function fly() {
  if (flying || pages.length) return
  const was = session.view, from = was.turn
  settle()
  open = more = step = last = why = null
  hideTip()
  drawing.point(null)
  flying = true
  hurry = halt = false
  for (;;) {
    const stopped = session.step(from)
    if (stopped === false) break
    if (stopped) why = { text: stopped.replace(/^Turn \d+: |\.$/g, ''), then: session.view }
    session.note = null
    if (stopped || halt) break
    render()
    if (!hurry && settings.pace) await new Promise<void>((ok) => { wake = ok; setTimeout(ok, settings.pace) })
  }
  flying = false
  parts.news.scrollTop = parts.now.scrollTop = 0
  render()
  if (!pages.length) react(was, session.view)
  if (halt && !session.view.over) push('menu')
  else if (byKey && !pages.length) (session.view.stop ? parts.now.querySelector<HTMLElement>('[aria-selected=true]') : $('fly'))?.focus({ preventScroll: true })
}

/** Stop waiting for the next step to take its place. */
function settle() { clearTimeout(beat); beat = 0; $('body')?.classList.remove('picked') }
function openAt(id: Step, focus: 'tab' | 'body' | null) {
  settle()
  open = more = null
  step = id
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
    last = step
    step = null
    render()
    if (key) enter($('body'))
  }, BEAT)
}

function go(what: string) {
  more = null
  switch (what) {
    case 'next': { // the bright button: the next thing that has to be done, or the flight
      const todo = missing(session.view)[0]
      if (!todo) return void fly()
      openAt(todo, byKey ? 'body' : null)
      return glow($('body'))
    }
    case 'end': {
      if (missing(session.view).length) return go('next')
      settle()
      const at = session.view.stop
      change(() => { if (!session.do('end')) return false; open = why = null; if (at || session.view.stop) step = last = null; return true })
      return void (parts.news.scrollTop = 0)
    }
    case 'finish': if (nothingLeft(session.view)) { settle(); open = null; session.finish(); render() } return
    case 'pack': return void change(() => session.pack())
    case 'undo': {
      const undone = session.saved.commands.at(-1)?.split(' ')[0] ?? '', at = ({ offer: 'offer', load: 'load', focus: 'bonus', build: 'build', leave: 'settle', route: 'world' } as Record<string, Step>)[undone]
      settle()
      if (session.canUndo) change(() => { session.undo(); if (at && session.view.stop) { step = at; open = null } })
      return
    }
    case 'claim': { // the key stands on the topmost claim that is ready, and sends it
      const o = ready(session.view)[0]
      if (!o || performance.now() - sent < ONE_CLAIM) return
      sent = performance.now()
      return void change(() => session.do(`claim ${o.kind}`))
    }
    case 'close': return closeMenu()
    case 'tip': guide.next(state()); return render()
    case 'noguide': guide.on = false; return render()
    case 'again': return play('full') // the ship and the orders change only after the first campaign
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
function closeMenu() {
  const was = open
  open = null
  render()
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
  drawing.still = calm()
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
  const asking = more
  if (!(e.target as Element).closest('#more')) more = null
  if (!b) {
    if (open && !(e.target as Element).closest('#menu, #coach, #more, summary')) closeMenu()
    else if (more !== asking) render()
    return
  }
  const { do: command, go: action, hex, menu: store, more: order, start: mode, step: head, see, set: setting, key } = b.dataset
  if (command) {
    const kind = command.split(' ')[0]
    if (kind === 'route') open = null
    const done = change(() => { if (!session.do(command)) return false; if (kind === 'build') { open = null; if (session.view.stop) step = 'build' } if (kind === 'route') step = 'world'; return true })
    if (done && kind === 'build' && byKey) enter($('body') ?? parts.now)
    if (done && step && ONE_CLICK.includes(step) && ['offer', 'focus'].includes(kind)) advance()
  } else if (action) go(action)
  else if (head) openAt(head as Step, byKey ? 'body' : null)
  else if (see) { render(); const card = $(see); card.querySelector<HTMLElement>('.main')?.focus(); glow(card) }
  else if (order) { more = asking === order ? null : order; render() }
  else if (setting) { const [what, x] = setting.split(' '); set(what, x) }
  else if (key) { waiting = key as Action; paint(`[data-key="${key}"]`) }
  else if (mode) {
    if (!begun || session.view.over || !session.saved.commands.length) return play(mode)
    asked = mode // a run is on: it would be lost
    push('ask')
  }
  else if (hex || store) {
    settle()
    open = open === (hex ?? store) ? null : (hex ?? store)!
    session.note = null
    render()
    parts.menu.scrollTop = 0
    if (open && byKey) enter(parts.menu)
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
  const group = at.closest('#body, #menu, nav.menu, [role=radiogroup], .buttons, .keys, .can, .go'), list = group ? buttons(group) : [], i = list.indexOf(at)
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
    if (!pages.length && more) { more = null; return render() }
    return pages.length ? back() : open ? closeMenu() : push('menu')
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
  if (pages.length) { if (letter === 'n' && pages.at(-1) === 'end') go('again'); return }
  const number = /^[1-9]$/.test(letter) ? stepsOf(session)[Number(letter) - 1] : null, action = actionOf(letter)
  if (number) return number.no ? undefined : openAt(number.id, 'body')
  if (action) { e.preventDefault(); go(action) }
})
dialog.addEventListener('cancel', (e) => e.preventDefault()) // Esc goes through back(), like every other way back

// ------------------------------------------------------------------------------------------------ start
function fit() {
  drawing.fit(ship.clientWidth, ship.clientHeight, window.devicePixelRatio || 1, parseFloat(getComputedStyle(document.documentElement).fontSize))
  render()
}
const boot = () => {
  load(memory.read('settings'))
  const direct = fromAddress()
  if (direct) begin(direct)
  else push('title')
  use()
  new ResizeObserver(fit).observe(ship)
  addEventListener('resize', fit) // another screen may have other pixels, with the same size
  for (const part of [parts.now, parts.orders, parts.menu]) part.addEventListener('scroll', () => { if (more) showMore(); if (!coach.hidden) showCoach() }, { passive: true })
}
if (drawing.cameras?.main) boot()
else drawing.events ? drawing.events.once('create', boot) : waitForDrawing()
function waitForDrawing() { if (drawing.cameras?.main) boot(); else requestAnimationFrame(waitForDrawing) }
