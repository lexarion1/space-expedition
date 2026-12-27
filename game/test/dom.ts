/**
 * A small browser, just big enough to run src/screen/main.ts in node: elements, selectors, what style.css hides, the focus, clicks, keys, and a clock that only a test moves.
 * It draws nothing. Places and sizes are only guessed, so nothing about them can be tested here. The stage behind the page is a list of what it was asked to do.
 * What a player cannot press, a test cannot press either: click() refuses a button that is off, hidden, or under an open page.
 */
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

const file = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

// ------------------------------------------------------------------------------------------------ elements
type Child = El | string
type Listener = (e: Happening) => unknown
interface Happening { type: string; target: El; defaultPrevented: boolean; preventDefault(): void; [more: string]: unknown }
const ALONE = /^(input|br|img|meta|link|hr)$/, ENTITY: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"' }
const plain = (t: string) => t.replace(/&(\w+);/g, (all, x: string) => ENTITY[x] ?? all), camel = (x: string) => x.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), kebab = (x: string) => x.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
let version = 0 // every change of an element counts up: what was worked out before it does not count any more
let shape = 0 // goes up when elements come or go
let doc: Doc | null = null

export class El {
  tag: string
  attrs = new Map<string, string>()
  kids: Child[] = []
  parentElement: El | null = null
  scrollTop = 0; scrollHeight = 0; clientHeight = 0
  style: Record<string, unknown> = { setProperty(name: string, x: string) { this[name] = x } }
  listeners: { type: string; fn: Listener; capture: boolean }[] = []
  seen: { version: number; display: boolean; hidden: boolean | null } | null = null // what shown() found out last
  constructor(tag: string) { this.tag = tag }
  getAttribute(name: string) { return this.attrs.get(name) ?? null }
  hasAttribute(k: string) { return this.attrs.has(k) }
  setAttribute(name: string, x: string) { version++; this.attrs.set(name, x) }
  removeAttribute(name: string) { version++; this.attrs.delete(name) }
  #flag(name: string, on: boolean) { if (on !== this.attrs.has(name)) { if (on) this.setAttribute(name, ''); else this.removeAttribute(name) } }
  get id() { return this.attrs.get('id') ?? '' }
  get className() { return this.attrs.get('class') ?? '' }
  set className(x: string) { this.setAttribute('class', x) }
  get hidden() { return this.attrs.has('hidden') }
  set hidden(on: boolean) { this.#flag('hidden', on) }
  get disabled() { return this.attrs.has('disabled') }
  get open() { return this.attrs.has('open') }
  get tabIndex() { return this.attrs.has('tabindex') ? Number(this.attrs.get('tabindex')) : /^(button|summary|input|a)$/.test(this.tag) ? 0 : -1 }
  set tabIndex(n: number) { if (n !== this.tabIndex) this.setAttribute('tabindex', String(n)) }
  get classes() { return this.className.split(/\s+/).filter(Boolean) }
  get classList() {
    const set = (x: string, on: boolean) => { const all = this.classes; if (all.includes(x) !== on) this.className = (on ? [...all, x] : all.filter((y) => y !== x)).join(' '); return on }
    return { add: (...x: string[]) => { for (const y of x) set(y, true) }, remove: (...x: string[]) => { for (const y of x) set(y, false) }, contains: (x: string) => this.classes.includes(x), toggle: (x: string, on = !this.classes.includes(x)) => set(x, on) }
  }
  get dataset(): Record<string, string | undefined> {
    const keys = () => [...this.attrs.keys()].filter((k) => k.startsWith('data-')).map((k) => camel(k.slice(5)))
    return new Proxy({}, {
      get: (_, k) => this.attrs.get(`data-${kebab(String(k))}`), set: (_, k, x) => { this.setAttribute(`data-${kebab(String(k))}`, String(x)); return true },
      ownKeys: keys, has: (_, k) => keys().includes(String(k)), getOwnPropertyDescriptor: (_, k) => (keys().includes(String(k)) ? { value: this.attrs.get(`data-${kebab(String(k))}`), enumerable: true, configurable: true } : undefined),
    })
  }
  get children() { return this.kids.filter((x) => x instanceof El) }
  get textContent(): string { return this.kids.map((x) => (typeof x === 'string' ? x : x.textContent)).join('') }
  set textContent(t: string) { this.replace([t]) }
  #html = ''
  get innerHTML() { return this.#html }
  set innerHTML(html: string) { this.replace(parse(html)); this.#html = html }
  replace(kids: Child[]) { version++; shape++; for (const x of this.children) x.parentElement = null; this.kids = kids; for (const x of this.children) x.parentElement = this; this.#html = ''; doc?.lost() }
  append(...x: El[]) { version++; shape++; for (const y of x) { y.parentElement = this; this.kids.push(y) } }
  remove() { const p = this.parentElement; if (p) { version++; shape++; p.kids = p.kids.filter((x) => x !== this); this.parentElement = null; doc?.lost() } }
  #flat: { shape: number; list: El[] } | null = null
  /** Everything inside, in the order of the page. Most clicks ask for it many times, so it is made only when something has come or gone. */
  all(): readonly El[] {
    if (this.#flat?.shape === shape) return this.#flat.list
    const list: El[] = [], walk = (e: El) => { for (const x of e.kids) if (x instanceof El) { list.push(x); walk(x) } }
    walk(this)
    this.#flat = { shape, list }
    return list
  }
  contains(x: unknown) { for (let e = x as El | null; e; e = e.parentElement) if (e === this) return true; return false }
  get isConnected() { return !!doc?.root.contains(this) }
  matches(q: string) { return select(q).some((s) => fits(s, this, this)) }
  closest(q: string) { for (let e: El | null = this; e; e = e.parentElement) if (e.matches(q)) return e; return null }
  querySelectorAll(q: string) { const s = select(q); return this.all().filter((e) => s.some((x) => fits(x, e, this))) }
  querySelector(q: string) { const s = select(q); for (const e of this.all()) if (s.some((x) => fits(x, e, this))) return e; return null }
  addEventListener(type: string, fn: Listener, more: boolean | { capture?: boolean } = false) { this.listeners.push({ type, fn, capture: typeof more === 'object' ? !!more.capture : more }) }
  focus() { doc?.focus(this) }
  click() { if (!this.disabled) doc?.fire(this, 'click', { detail: 0 }) }
  animate() { return {} }
  scrollIntoView() {}
  scrollBy() {}
  setPointerCapture() {}
  showModal() { this.#flag('open', true) }
  close() { this.#flag('open', false) }
  get offsetWidth() { return this.getBoundingClientRect().width }
  get offsetHeight() { return this.getBoundingClientRect().height }
  getBoundingClientRect(): DOMRect {
    const [x, y, width, height] = PLACES[this.id] ?? (/left:([-\d.]+)px;top:([-\d.]+)px;width:([-\d.]+)px;height:([-\d.]+)px/.exec(this.attrs.get('style') ?? '')?.slice(1).map(Number) ?? this.#guess())
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height } as DOMRect
  }
  #guess() { const p = this.parentElement, b = p?.getBoundingClientRect(), i = p?.children.indexOf(this) ?? 0; return b && this.tag !== 'main' ? [b.x + 4, b.y + 4 + 9 * i, Math.max(20, b.width - 8), 30] : [0, 0, WINDOW.w, WINDOW.h] }
  checkVisibility(o: { visibilityProperty?: boolean } = {}): boolean {
    if (!this.isConnected) return false
    let hidden: boolean | null = null
    for (let e: El | null = this; e; e = e.parentElement) { const x = shown(e); if (!x.display) return false; hidden ??= x.hidden }
    return !o.visibilityProperty || !hidden
  }
}
/** About where the parts of the page stand in a window of 1440 x 900. */
const WINDOW = { w: 1440, h: 900 }
const PLACES: Record<string, number[]> = { top: [288, 0, 864, 70], tools: [14, 11, 260, 33], earth: [14, 70, 288, 330], goals: [14, 410, 288, 190], colonies: [14, 610, 288, 270], views: [1146, 11, 280, 34], chart: [1146, 55, 280, 163], letters: [1146, 227, 280, 360], console: [315, 596, 820, 290], dial: [1146, 592, 280, 294], tree: [14, 80, 1412, 807], word: [352, 700, 736, 150] }

function parse(html: string): Child[] {
  const root = new El('root'), open = [root]
  let at = 0
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi)) {
    const text = html.slice(at, m.index), top = open.at(-1)!
    if (text) top.kids.push(plain(text))
    at = m.index + m[0].length
    if (!m[2]) continue
    if (m[1]) { if (top.tag !== m[2].toLowerCase()) throw Error(`</${m[2]}> closes <${top.tag}>: …${html.slice(Math.max(0, m.index - 80), at)}`); open.pop(); continue }
    const e = new El(m[2].toLowerCase())
    for (const [, name, a, b] of m[3].matchAll(/([^\s=>"'/]+)(?:="([^"]*)"|='([^']*)')?/g)) e.attrs.set(name, plain(a ?? b ?? ''))
    e.parentElement = top
    top.kids.push(e)
    if (!ALONE.test(e.tag) && !/\/$/.test(m[3])) open.push(e)
  }
  if (html.slice(at)) root.kids.push(plain(html.slice(at)))
  if (open.length > 1) throw Error(`<${open.at(-1)!.tag}> stays open`)
  return root.kids
}
/** A piece of HTML as elements, to ask it questions. */
export function read(html: string): El { const e = new El('root'); e.replace(parse(html)); return e }

// ------------------------------------------------------------------------------------------------ selectors
type Test = (e: El, scope: El) => boolean
/** Compounds from the last one to the first, each with the sign that joins it to the one before. weight: ids, then classes, then tags. */
interface Selector { parts: { tests: Test[]; by: string }[]; weight: number }
const known = new Map<string, Selector[]>()
/** Cut a text at a sign that stands outside of every bracket. */
function cut(text: string, at: string): string[] { const out = ['']; let deep = 0; for (const c of text) { if ('(['.includes(c)) deep++; if (')]'.includes(c)) deep--; if (c === at && !deep) out.push(''); else out[out.length - 1] += c } return out.map((x) => x.trim()) }
export function select(q: string): Selector[] {
  if (!known.has(q)) known.set(q, cut(q, ',').map(complex))
  return known.get(q)!
}
const NEVER = /^(hover|active|focus-visible|focus|target|backdrop)$/
function complex(text: string): Selector {
  const parts: Selector['parts'] = []
  let weight = 0, by = '', i = 0
  const take = (re: RegExp) => { re.lastIndex = i; const m = re.exec(text); if (m) i += m[0].length; return m }
  while (i < text.length) {
    const join = take(/\s*([>+~])\s*|\s+/y)
    if (join) by = join[1] ?? ' '
    const tests: Test[] = []
    for (let m; ;) {
      if ((m = take(/([a-zA-Z][\w-]*)|\*/y))) { const tag = m[1]?.toLowerCase(); if (tag) { tests.push((e) => e.tag === tag); weight += 1 } }
      else if ((m = take(/#([\w-]+)/y))) { const id = m[1]; tests.push((e) => e.id === id); weight += 10000 }
      else if ((m = take(/\.([\w-]+)/y))) { const name = m[1]; tests.push((e) => e.classes.includes(name)); weight += 100 }
      else if ((m = take(/\[([\w-]+)(?:([~^$*]?)=(?:"([^"]*)"|([^\]]*)))?\]/y))) {
        const [, name, how, a, b] = m, x = a ?? b
        weight += 100
        tests.push((e) => { const y = e.getAttribute(name); return y !== null && (x === undefined || (how === '^' ? y.startsWith(x) : how === '$' ? y.endsWith(x) : how === '*' ? y.includes(x) : how === '~' ? y.split(/\s+/).includes(x) : y === x)) })
      } else if ((m = take(/::[\w-]+(\([^)]*\))?/y))) tests.push(() => false)
      else if ((m = take(/:([\w-]+)/y))) {
        const name = m[1]
        let inner = ''
        if (text[i] === '(') { const from = i; let deep = 0; do { if (text[i] === '(') deep++; if (text[i] === ')') deep--; i++ } while (deep); inner = text.slice(from + 1, i - 1) }
        const list = /^(not|is|where)$/.test(name) ? select(inner) : [], heavy = (x: Selector[]) => Math.max(0, ...x.map((y) => y.weight))
        if (name === 'not') { tests.push((e, scope) => !list.some((x) => fits(x, e, scope))); weight += heavy(list) }
        else if (name === 'is' || name === 'where') { tests.push((e, scope) => list.some((x) => fits(x, e, scope))); weight += name === 'is' ? heavy(list) : 0 }
        else if (name === 'has') { const has = cut(inner, ',').map((x) => select(`:scope ${x}`)[0]); tests.push((e) => { for (const d of (e.parentElement ?? e).all()) if (has.some((x) => fits(x, d, e))) return true; return false }); weight += heavy(cut(inner, ',').flatMap(select)) }
        else if (name === 'scope') tests.push((e, scope) => e === scope)
        else {
          weight += 100
          const place = (e: El) => (e.parentElement?.children.indexOf(e) ?? 0) + 1
          if (NEVER.test(name)) tests.push(() => false)
          else if (name === 'root') tests.push((e) => e.tag === 'html')
          else if (name === 'disabled') tests.push((e) => e.disabled)
          else if (name === 'empty') tests.push((e) => !e.kids.length)
          else if (name === 'first-child') tests.push((e) => place(e) === 1)
          else if (name === 'last-child') tests.push((e) => place(e) === (e.parentElement?.children.length ?? 1))
          else if (name === 'first-of-type') tests.push((e) => e.parentElement?.children.find((x) => x.tag === e.tag) === e)
          else if (name === 'nth-child' && /^\d+$/.test(inner)) tests.push((e) => place(e) === Number(inner))
          else throw Error(`the small browser does not know :${name}(${inner})`)
        }
      } else break
    }
    if (!tests.length && i < text.length && !/^\s*$/.test(text.slice(i))) throw Error(`the small browser cannot read "${text}" at "${text.slice(i)}"`)
    parts.unshift({ tests, by })
    by = ''
  }
  return { parts, weight }
}
function fits(s: Selector, e: El, scope: El, from = 0): boolean {
  const { tests, by } = s.parts[from]
  for (const t of tests) if (!t(e, scope)) return false
  if (from === s.parts.length - 1) return true
  const next = (x: El | null | undefined) => !!x && fits(s, x, scope, from + 1)
  if (by === '>') return next(e.parentElement)
  if (by === '+') { const all = e.parentElement?.children ?? []; return next(all[all.indexOf(e) - 1]) }
  if (by === '~') { const all = e.parentElement?.children ?? []; return all.slice(0, all.indexOf(e)).some(next) }
  for (let x = e.parentElement; x; x = x.parentElement) if (next(x)) return true
  return false
}

// ------------------------------------------------------------------------------------------------ what the style sheet hides
interface Rule { selector: Selector; what: 'display' | 'visibility'; hides: boolean; weight: number }
/** Every rule of the style sheet for a normal window: selector and declarations. Rules inside of @media, @container and @keyframes do not count. */
export function cssRules(css = file('src/screen/style.css')): { selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, ''), out: { selector: string; body: string }[] = []
  let deep = 0, head = '', body = ''
  for (const c of text) {
    if (c === '{') { deep++; if (deep > 1) body += c; continue }
    if (c === '}') { deep--; if (deep) body += c; else { if (!head.trim().startsWith('@')) out.push({ selector: head.trim(), body }); head = body = '' } continue }
    if (deep) body += c; else head += c
  }
  return out
}
let sheet: Rule[] | null = null
function hiding(): Rule[] {
  return (sheet ??= cssRules().flatMap(({ selector, body }, i) => [...body.matchAll(/(?:^|[;\s])(display|visibility):\s*([\w-]+)\s*(!important)?/g)].flatMap(([, what, x, now]) =>
    select(selector).map((s) => ({ selector: s, what: what as Rule['what'], hides: x === 'none' || x === 'hidden', weight: (now ? 1e9 : 0) + s.weight * 10000 + i })))))
}
/** Is this element there, as far as its own rules say? hidden: null if nothing says something about its visibility. */
function shown(e: El): { display: boolean; hidden: boolean | null } {
  if (e.seen?.version === version) return e.seen
  const best = (what: Rule['what']) => { let x: Rule | null = null; for (const r of hiding()) if (r.what === what && (!x || r.weight > x.weight) && fits(r.selector, e, e)) x = r; return x }
  const own = e.tag === 'dialog' ? e.open : !(e.parentElement?.tag === 'details' && !e.parentElement.open && e.tag !== 'summary') // a page that is not open, and a list that is folded
  e.seen = { version, display: own && !best('display')?.hides, hidden: best('visibility')?.hides ?? null }
  return e.seen
}

// ------------------------------------------------------------------------------------------------ the document, and one visit to the page
class Doc {
  root = new El('html')
  activeElement!: El
  fullscreenElement = null
  listeners: El['listeners'] = []
  constructor(html: string) {
    const [page] = read(html).children
    this.root = page
    this.activeElement = this.body
  }
  get body() { return this.root.children.find((x) => x.tag === 'body')! }
  get documentElement() { return this.root }
  getElementById(id: string) { return this.querySelector(`#${id}`) }
  querySelector(q: string) { return this.root.querySelector(q) }
  querySelectorAll(q: string) { return this.root.querySelectorAll(q) }
  createElement(tag: string) { return new El(tag) }
  addEventListener(type: string, fn: Listener, capture = false) { this.listeners.push({ type, fn, capture }) }
  /** The focus was on something that is gone: then it is on nothing. */
  lost() { if (!this.root.contains(this.activeElement)) this.activeElement = this.body }
  focus(e: El) {
    const page = this.root.querySelector('dialog')
    if (e === this.activeElement || e.disabled || e.closest('[inert]') || !e.checkVisibility({ visibilityProperty: true }) || (e.tabIndex < 0 && !e.attrs.has('tabindex')) || (page?.open && !page.contains(e))) return
    this.activeElement = e
    this.fire(e, 'focusin')
  }
  fire(target: El, type: string, more: object = {}): Happening {
    const e: Happening = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, ...more }, way: El['listeners'][] = []
    for (let x: El | null = target; x; x = x.parentElement) way.push(x.listeners)
    for (const l of this.listeners) if (l.type === type && l.capture) l.fn(e)
    for (const all of way) for (const l of all) if (l.type === type) l.fn(e)
    for (const l of this.listeners) if (l.type === type && !l.capture) l.fn(e)
    return e
  }
}

let visits = 0
registerHooks({
  resolve(what, context, next) {
    const visit = /\?visit=\d+$/.exec(context.parentURL ?? '')?.[0]
    if (!visit || !what.startsWith('.')) return next(what, context)
    if (what.endsWith('/stage.ts')) return { url: 'data:text/javascript,export const startStage = () => globalThis.stageOfTest', shortCircuit: true } // Phaser needs a real browser
    const to = next(what, context)
    return /\/src\/(screen|text)\//.test(to.url) ? { ...to, url: to.url + visit } : to // whoever opens the page again starts with nothing in memory
  },
})

/** The stage behind the page: it remembers what it was asked. */
export type Ask = [what: string, ...x: unknown[]]
const CODE: Record<string, [string, string]> = { Esc: ['Escape', 'Escape'], Enter: ['Enter', 'Enter'], Space: [' ', 'Space'], Left: ['ArrowLeft', 'ArrowLeft'], Right: ['ArrowRight', 'ArrowRight'], Up: ['ArrowUp', 'ArrowUp'], Down: ['ArrowDown', 'ArrowDown'] }

export class Page {
  store: Map<string, string>
  asked: Ask[] = []
  #doc: Doc
  #timers: { at: number; id: number; fn: () => void }[] = []
  #now = 0
  #back: (() => void)[] = []
  private constructor(store: Map<string, string>, address: string) {
    if (doc) throw Error('one page at a time: close() the other one first')
    this.store = store
    doc = this.#doc = new Doc(file('index.html'))
    const later = (fn: () => void, ms = 0) => { const id = this.#timers.length + 1 + this.#now * 1e4; this.#timers.push({ at: this.#now + ms, id, fn }); return id }, forget = (id: number) => { this.#timers = this.#timers.filter((t) => t.id !== id) }
    const asked = this.asked, stage: Record<string, unknown> = { cameras: { main: {} }, place: (q: number, r: number) => ({ x: 720 + 60 * (q + r / 2), y: 380 + 50 * r, size: 34 }), zoom: (by: number, ...at: number[]) => { asked.push(['zoom', by, ...at]); return by > 1 } }
    const globals: Record<string, unknown> = {
      document: this.#doc, window: globalThis, location: { search: address }, innerWidth: WINDOW.w, innerHeight: WINDOW.h, devicePixelRatio: 1,
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, x: string) => { store.set(k, x) }, removeItem: (k: string) => { store.delete(k) } },
      matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => ({ fontSize: '16px' }), addEventListener: () => {}, requestAnimationFrame: (fn: () => void) => later(fn, 16), setTimeout: later, clearTimeout: forget, performance: { now: () => this.#now + 1000 }, // the page and its timers have the same clock
      navigator: { clipboard: { writeText: (t: string) => { this.copied = t; return Promise.resolve() } } }, DOMRect: class { left: number; top: number; right: number; bottom: number; constructor(x = 0, y = 0, w = 0, h = 0) { this.left = x; this.top = y; this.right = x + w; this.bottom = y + h } },
      stageOfTest: new Proxy(stage, { get: (s, k) => (k in s ? s[k as string] : (...x: unknown[]) => { asked.push([String(k), ...x]) }) }),
    }
    for (const [k, x] of Object.entries(globals)) {
      const was = Object.getOwnPropertyDescriptor(globalThis, k)
      Object.defineProperty(globalThis, k, { value: x, configurable: true, writable: true })
      this.#back.push(() => { if (was) Object.defineProperty(globalThis, k, was); else delete (globalThis as Record<string, unknown>)[k] })
    }
  }
  copied = ''
  static last: Page | null = null
  /** After every test: a test that has failed leaves its page open, and that is no reason for the next one to fail. */
  static shut = () => { Page.last?.close() }
  /** Somebody opens the page. store: what their browser has kept from the last time. address: what stands behind the ? */
  static async open(store = new Map<string, string>(), address = ''): Promise<Page> {
    const page = (Page.last = new Page(store, address))
    try { await import(`../src/screen/main.ts?visit=${++visits}`) } catch (e) { page.close(); throw e }
    return page
  }
  close() { if (Page.last !== this) return; Page.last = doc = null; for (const f of this.#back.reverse()) f(); this.#back = [] }
  /** Time passes. */
  async wait(ms: number) {
    const to = this.#now + ms, rest = () => new Promise<void>((ok) => { setImmediate(ok) })
    await rest()
    for (;;) {
      const next = this.#timers.filter((t) => t.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0]
      if (!next) break
      this.#now = next.at
      this.#timers = this.#timers.filter((t) => t !== next)
      next.fn()
      await rest()
    }
    this.#now = to
  }
  one(q: string): El | null { return this.#doc.querySelector(q) }
  all(q: string): El[] { return this.#doc.querySelectorAll(q) }
  /** What a player can see of it. */
  seen(q: string): El[] { return this.all(q).filter((e) => e.checkVisibility({ visibilityProperty: true })) }
  get focus() { return this.#doc.activeElement }
  /** Everything that a player could press now. */
  buttons(): El[] { const top = this.one('dialog')!; return this.seen('button, summary').filter((b) => !b.disabled && !b.closest('[inert]') && (!top.open || top.contains(b))) }
  /** The words that a player can read there, or everywhere. */
  text(q = '#game, #dialog, #coach, #tip'): string {
    const says = (x: Child): string => (typeof x === 'string' ? x : !x.checkVisibility({ visibilityProperty: true }) || x.classes.includes('hide') ? ' ' : x.kids.map(says).join('') + (/^(b|i|u|s|kbd|svg|path|em|small|span)$/.test(x.tag) ? (x.tag === 'small' || x.tag === 'kbd' || x.tag === 'em' ? ' ' : '') : ' '))
    return this.all(q).map(says).join(' ').replace(/\s+/g, ' ').trim()
  }
  /** Press a button with the mouse. times 2: a double click. first 2: only the second half of a double click that began somewhere else. */
  click(what: string | El, times = 1, first = 1) {
    const all = typeof what === 'string' ? this.all(what) : [what], can = this.buttons(), b = all.find((e) => can.includes(e))
    if (!b) throw Error(`nobody can press ${typeof what === 'string' ? what : `${what.tag} ${[...what.attrs].map((x) => x.join('=')).join(' ')}`}: ${all.length ? all[0].disabled ? 'it is off' : 'it is hidden, or a page lies over it' : 'it is not there'}`)
    for (let i = first; i < first + times; i++) {
      const at = b.isConnected ? b : this.#doc.body // after the first click something else may stand there
      this.#doc.fire(at, 'pointerdown', { button: 0, buttons: 1, clientX: 5, clientY: 5, pointerId: 1 })
      at.focus()
      this.#doc.fire(at, 'pointerup', {})
      if (at.isConnected) { const r = at.getBoundingClientRect(); this.#doc.fire(at, 'click', { detail: i, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }) }
    }
  }
  /** A click on empty space. It takes the focus from everything. */
  clickWorld() { const w = this.one('#world')!; this.#doc.fire(w, 'pointerdown', { button: 0, clientX: 5, clientY: 5, pointerId: 1 }); this.#doc.activeElement = this.#doc.body; this.#doc.fire(w, 'pointerup', {}); this.#doc.fire(w, 'click', { detail: 1 }) }
  /** The mouse moves onto something. */
  point(e: El) { const b = e.getBoundingClientRect(); this.#doc.fire(e, 'pointermove', { clientX: b.x + Math.random(), clientY: b.y + 1, buttons: 0 }) }
  wheel(deltaY: number) { this.#doc.fire(this.one('#world')!, 'wheel', { deltaY, deltaMode: 0, clientX: 700, clientY: 400 }) }
  /** Press keys, one after the other: a letter, a digit, Enter, Space, Esc, Left, Right, Up, Down. more: for example { ctrlKey: true }. */
  press(key: string, more: object = {}) {
    const [name, code] = CODE[key] ?? [key, /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`], at = this.focus, e = this.#doc.fire(at, 'keydown', { key: name, code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...more })
    if (!e.defaultPrevented && (key === 'Enter' || key === 'Space') && /^(button|summary)$/.test(at.tag) && !at.disabled && at.isConnected) this.#doc.fire(at, 'click', { detail: 0 })
    return e
  }
  /** The run on this page, as the page itself gives it to playtests. */
  get saved(): { seed: number; start: 'first' | 'full'; commands: string[] } { return (globalThis as unknown as { run: () => Page['saved'] }).run() }
}
