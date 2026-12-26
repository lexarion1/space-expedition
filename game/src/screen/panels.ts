/** The page around the ship. Every function turns a View into HTML. Buttons carry the command they send in data-do, and data-tip names the hint of an element. */
import { N, type Module } from '../rules/numbers.ts'
import { CARDS, CREWED, STORES } from '../rules/run.ts'
import { nothingLeft, ready, type Glimpse, type Option, type OrderView, type View } from '../rules/view.ts'
import { TRAITS } from '../rules/world.ts'
import { CARD, choice, comingText, containers, crewChange, crews, dangers, lasts, MODULE, MODULE_GAIN, MODULE_NOTE, noBirth, nowOrWait, OFFER, offerNow, ORDER, people, risk, rooms, seldom, shipLine, sight, tell, toCome, turns } from '../text/words.ts'
import { colorOf } from './colors.ts'
import type { Session } from './session.ts'
import { kbd } from './settings.ts'
import type { Place } from './ship.ts'

export const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
export const minus = (n: number) => (n < 0 ? `−${-n}` : `${n}`) // a lost bet can bring the count below zero
const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
const small = (x: string) => x[0].toLowerCase() + x.slice(1) // names inside stay as they are
/** The way back, right where something weighty was done, as long as it was the last thing. */
const takeBack = (s: Session, what: string) => (s.last === what || s.last.startsWith(`${what} `) ? '<button type="button" class="link" data-go="undo">Take it back</button>' : '')
const button = (what: string, label: string, more = '') => `<button type="button" data-do="${what}" ${more}>${label}</button>`
/** A grade as stars, with its word for a screen reader. */
export const stars = (grade: number) => `<span class="stars" role="img" aria-label="${grade} of 3 stars">${'★'.repeat(grade)}${'☆'.repeat(3 - grade)}</span>`

const ICON: Record<string, string> = {
  food: '<path d="M4 14V7M8 14V4M12 14V7" /><circle cx="4" cy="5" r="2"/><circle cx="8" cy="2.5" r="2"/><circle cx="12" cy="5" r="2"/>',
  energy: '<path d="M9 1L3 9h4l-1 6 7-9H9z"/>',
  materials: '<path d="M2 5l6-3 6 3v6l-6 3-6-3z M2 5l6 3 6-3 M8 8v6"/>',
  crews: '<circle cx="8" cy="5" r="3"/><path d="M2 15c0-4 3-6 6-6s6 2 6 6z"/>',
  hold: '<path d="M2 4h12v9H2z M2 7h12 M6 9.5h4"/>',
}
const icon = (what: string) => `<svg class="icon ${what}" viewBox="0 0 16 16" aria-hidden="true">${ICON[what]}</svg>`

/** What is still to pick before the ship can leave a stop. */
export function missing(v: View): Step[] {
  const offer = v.stop?.offer?.asks ? ['offer' as const] : []
  if (!v.stop?.next) return offer
  return [...offer, ...(v.stop.focus ? [] : ['bonus' as const]), ...(v.stop.route === null ? ['world' as const] : [])]
}

// ------------------------------------------------------------------------------------------------ the top line
/** Every part has a fixed width: a number that changes never moves its neighbours. In a narrow window the words in <s> go first, and then those in <u>. */
export function top(v: View): string {
  const store = (s: 'food' | 'energy') => {
    const at = v.short[s], state = at === null ? '' : at === v.turn ? 'bad' : at <= v.turn + 2 ? 'warn' : ''
    const until = at === null ? 'enough' : at === v.turn ? 'too little' : at === v.turn + 1 ? '<u>ends </u>next turn' : `<u>ends on </u>turn ${at}`
    return `<button type="button" class="store ${state}" id="store-${s}" data-menu="${s}" data-tip="${s}" aria-haspopup="true">${icon(s)}<b>${v.stores[s]}</b><span>${cap(s)} <i>${sign(v.year[s])}<s> a turn</s></i><em>${until}</em></span></button>`
  }
  const full = noBirth(v), hungry = v.short.food === v.turn, left = toCome(v).length
  return `<div class="stores">${store('food')}${store('energy')}
    <button type="button" class="store ${full ? 'warn' : ''}" id="store-crews" data-menu="crews" data-tip="crews" aria-haspopup="true">${icon('crews')}<b>${v.crews}</b><span>Crews <i>${v.idle} free</i><em>${full ? (hungry ? 'no births' : 'homes full') : `beds for ${v.beds}`}</em></span></button>
    <div class="store" id="store-materials" data-tip="materials">${icon('materials')}<b>${v.stores.materials}</b><span>Materials<em>to build</em></span></div>
    <button type="button" class="store ${v.containers ? 'gift' : ''}" id="store-hold" data-menu="hold" data-tip="hold" aria-haspopup="true">${icon('hold')}<span>Storage <i>${v.capacity - v.stored} free</i><em>${v.containers ? containers(v.containers) : `${v.stored} of ${v.capacity}<u> used</u>`}</em></span></button></div>
    <div class="race"><p class="turn"><b>Turn ${v.turn}</b><span>of ${v.last}</span></p><p class="score" data-tip="score"><b><i class="you">You ${minus(v.score.you)}</i><i>:</i><i class="ostara">${v.least ? '<small>at least</small> ' : ''}${v.score.ostara} Ostara</i></b><span>${left && v.orders.some((o) => o.mine || o.theirs || o.result) ? `<u>containers, </u>${left === 1 ? '1 result' : `${left} results`} to come` : 'containers won'}</span></p></div>
    <nav><button type="button" class="quiet" data-go="help">Help ${kbd('help')}</button><button type="button" class="quiet" data-go="menu">Menu <kbd>Esc</kbd></button></nav>`
}

// ------------------------------------------------------------------------------------------------ left: what is far away
/** What an order asks, and its three steps: what each one needs, and what it pays the winner. What Ostara had matters only until it has sent its claim. */
function asks(o: OrderView, v: View): string {
  const need = o.kind === 'colony' ? [2, 1, 0].map((n) => n - 2 + N.colonyFlaws) : o.kind === 'build' ? N.hullFor : o.kind === 'heavy' ? N.heavyFor : N.crewsFor
  const text = o.kind === 'colony' ? `Leave ${crews(N.colonyCrews)} on a world with:` : o.kind === 'heavy' ? 'Leave crews where gravity is ✕:' : `You have ${o.kind === 'build' ? rooms(v.hexes.length) : crews(v.crews)}, and need:`
  const rival = v.ostara && o.kind !== 'colony' && !o.theirs ? `<p class="rival">▲ Ostara ${o.kind === 'heavy' ? `could spare ${Math.max(0, v.ostara.crews - N.rivalKeeps)}` : `had ${o.kind === 'build' ? v.ostara.hull : v.ostara.crews}`}, ${v.turn > v.ostara.at ? `${turns(v.turn - v.ostara.at)} ago` : 'this turn'}.</p>` : ''
  return `<p>${text}</p><ol class="track">${need.map((n, i) => `<li class="${o.now > i ? 'done' : ''}"><span>${stars(i + 1)} ${o.kind === 'colony' ? `${n || 'no'}&nbsp;✕` : n}</span><small>wins ${N.prize[i + 1]}</small></li>`).join('')}</ol>${rival}`
}
/** The one long name shares its line with short words, so that it never needs a second line. */
const long = (o: OrderView) => o.kind === 'heavy'
const name = (o: OrderView) => (long(o) ? 'Settle heavy world' : ORDER[o.kind])
/** Nothing you send from here can arrive before the decision. */
const late = (o: OrderView, v: View) => !o.mine && !o.result && v.turn > o.lastToSend
function status(o: OrderView, v: View): string {
  const hear = v.coming.find((c) => c.what === 'result' && c.kind === o.kind)?.turn, decided = o.ends ? `Decided on turn ${o.ends}${hear && hear > o.ends ? `, news on turn ${hear}` : ''}.` : ''
  if (o.mine) return [`You sent ${stars(o.mine.grade)}${o.mine.arrives > v.turn ? `. It reaches Cradle on turn ${o.mine.arrives}` : ''}.`, o.theirs ? '<span class="rival" data-tip="Nobody tells you how good its claim is, until Cradle has decided.">▲ Ostara sent one too.</span> The better one wins.' : o.ends ? 'So far you are alone.' : '', decided].filter(Boolean).join(' ')
  if (late(o, v)) return `${o.first?.who === 'ostara' ? '<b class="bad">▲ Ostara claimed first,</b> and a' : 'A'} claim from here would come too late. ${decided}`
  if (o.first?.who === 'ostara') return `<b class="bad">▲ Ostara claimed first.</b> Send a better one by turn ${o.lastToSend}.`
  return ''
}
/** The orders are how you win, so all of them are always in view, and the column never grows: every card says a thing once, and one that is decided shrinks to a line. more: the order whose "Claim now or wait?" is open next to its card. */
export function orders(s: Session, more: string | null = null): string {
  const v = s.view, first = ready(v)[0], fresh = v.orders.every((o) => !o.mine && !o.theirs && !o.result), cards = v.orders.map((o) => {
    if (o.result) return `<article class="${o.result.winner === 'you' ? 'won' : 'lost'}" id="order-${o.kind}" data-tip="${choice(v, o)[0]}"><header><h3>${name(o)}</h3><span>${o.result.winner === 'you' ? `✓ yours, +${o.result.prize}` : o.result.winner ? `▲ Ostara${long(o) ? '' : ' won'}, +${o.result.prize}` : 'nobody won it'}</span></header></article>`
    const can = !o.mine && !o.problem && !v.over, gone = late(o, v), text = status(o, v)
    const bet = v.bet?.kind === o.kind && v.bet.won === null ? v.bet.stake : 0, tells = can && !o.hopeless && !o.first // the line below the button says what being first brings, with the bet
    const claim = !can ? '' : o.hopeless ? button(`claim ${o.kind}`, `Send ${stars(1)}, it cannot win`, 'data-tip="Ostara was first, and of two equal claims the first one wins."') : `${button(`claim ${o.kind}`, `Send <span class="one">your one </span>claim ${stars(o.now)}${o === first ? ` ${kbd('claim')}` : ''}`, 'class="main"')}${!tells ? '' : `<p>${bet || seldom(o) ? `${bet ? 'First' : 'Being first'}: +${o.bonus}${bet ? `, <span class="bet">bet +${bet}</span>` : ''}.${seldom(o) ? ` ${stars(1)} seldom wins.` : ''}` : `Being first brings ${containers(o.bonus)}.`}</p>`}`
    return `<article class="${o.mine ? 'sent' : can && !o.hopeless ? 'ready' : 'open'}${can ? ' claimable' : ''}" id="order-${o.kind}"><header><h3>${name(o)}</h3>${o.mine || gone ? `<span>${gone ? 'too late' : 'claim sent'}</span>` : `<button type="button" class="link" data-more="${o.kind}" data-tip="why ${o.kind}" aria-expanded="${more === o.kind}" aria-controls="more" aria-label="Claim now or wait?">${long(o) ? 'Now or wait?' : '<u>Claim now or wait?</u><s>Now or wait?</s>'}</button>`}</header>
      ${o.mine || gone ? '' : asks(o, v)}${text ? `<p>${text} ${takeBack(s, `claim ${o.kind}`)}</p>` : ''}${bet && !tells ? `<p class="bet">Bet on being first: ${containers(bet)}</p>` : ''}${claim ? `<div class="claim">${claim}</div>` : ''}</article>`
  }).join('')
  return `<h2>Orders from Cradle <small><u>how you win</u></small></h2>${fresh ? '<p class="why">Do what an order asks, then send a claim: it tells Cradle that you did it.</p>' : ''}${cards}`
}
/** "Claim now or wait?", one thought on a line. */
export const why = (o: OrderView, v: View) => nowOrWait(v, o).map(([a, b]) => `<p><b>${a}</b> ${b}</p>`).join('')

/** Who is talking. A sign means the same on every page: ► is your ship on the route too, ▲ is Ostara everywhere. */
const SHAPE: Record<string, string> = { Cradle: '◆', Ostara: '▲', Ship: '►' }
/** All news, the newest on top, and a new letter from your people above it. The older the words are, the paler they stand there, and their age is written next to them. */
export function news(s: Session): string {
  const v = s.view, list: { m: View['news'][number]; t: ReturnType<typeof tell>; times: number }[] = []
  for (const m of v.news) {
    if (m.type === 'order' && m.sent < 1) continue // the orders of the launch stand right above
    const t = tell(v, m), same = t.from === 'Ship' && list.findLast((x) => x.t.from === 'Ship')
    if (same && same.t.text === t.text) same.times += 1 // the ship does not repeat itself
    else list.push({ m, t, times: 1 })
  }
  const letter = ({ m }: (typeof list)[number]) => m.type === 'colony' && m.arrives > s.since
  const one = ({ m, t, times }: (typeof list)[number]) => {
    const fresh = m.arrives > s.since, from = ['Cradle', 'Ostara', 'Ship'].includes(t.from) ? t.from.toLowerCase() : 'world'
    const age = [fresh && '<b>new</b>', times > 1 && `${times} times`, t.age > 0 ? `${from === 'ship' ? '' : 'sent '}${turns(t.age)} ago` : 'this turn'].filter(Boolean).join(', ')
    return `<li class="from-${from} ${fresh ? 'fresh' : ''} ${t.age > 6 ? 'old' : t.age > 2 ? 'older' : ''}"><p><b class="who"><span aria-hidden="true">${SHAPE[t.from] ?? '◐'}</span> ${t.from}</b><span class="age">${age}</span></p><p>${t.text}</p></li>`
  }
  return `<h2>News <small>${v.delay ? `Cradle ${turns(v.delay)}<u> away</u>, Ostara ${N.delay + v.delay}` : `Cradle near, Ostara ${turns(N.delay)}<u> away</u>`}</small></h2>${list.length ? `<ul class="mail">${[...list.filter(letter), ...list.filter((x) => !letter(x))].map(one).join('')}</ul>` : '<p class="why">Nothing yet. What Cradle, Ostara and your people have to say will stand here, with its age.</p>'}`
}

// ------------------------------------------------------------------------------------------------ over the ship
/** One line over the ship: why the flight stopped, or what you see from the window. */
export function strip(v: View, why: string | null, flying: boolean): string {
  if (flying) return `<b>Turn ${v.turn}</b>`
  if (v.over) return ''
  const line = shipLine(v), [ship, more = ''] = line.split(/(?<=:) /)
  if (line) return `<b>${ship}</b> ${more}`
  if (v.stop) return `<b>${v.stop.number > 1 ? 'You land on' : 'You are at'} ${v.stop.world.name}.</b> <i>${sight(v)}</i>`
  return why ? `<span class="${/not enough|runs out|hungry|last turn/.test(why) ? 'bad' : 'good'}">${/not enough|runs out|hungry|last turn/.test(why) ? '<span aria-hidden="true">!</span> ' : ''}${cap(why)}.</span>` : ''
}

/** Invisible buttons on top of the drawing, so that every room can be reached by mouse, by key and by a screen reader. The arrow keys move between them, so Tab stops here only once. */
export function hexes(s: Session, place: (q: number, r: number) => Place, ahead: (side: 0 | 1) => Place | null, open: string | null, cursor: string | null, rim = freeToGrow(s)): string {
  const v = s.view, free = rim ? s.rim() : [], keys = [...v.hexes, ...free].map((h) => `${h.q},${h.r}`), stop = cursor && keys.includes(cursor) ? cursor : keys[0]
  const at = (q: number, r: number, name: string, kind: string) => {
    const p = place(q, r), w = p.size * Math.sqrt(3) * 0.95, h = p.size * 1.9, key = `${q},${r}`
    return `<button type="button" class="hex ${kind} ${open === key ? 'open' : ''}" data-hex="${key}" data-tip="${key}" tabindex="${key === stop ? 0 : -1}" aria-label="${name}" style="left:${(p.x - w / 2).toFixed(1)}px;top:${(p.y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px"></button>`
  }
  const world = (w: Glimpse, side: 0 | 1) => {
    const p = ahead(side)
    return p ? `<button type="button" class="ahead" data-do="route ${side ? 'right' : 'left'}" tabindex="-1" aria-hidden="true" data-tip="Fly to ${w.name} next" style="left:${(p.x - p.size * 1.6).toFixed(1)}px;top:${(p.y - p.size / 2).toFixed(1)}px;width:${(p.size * 3.2).toFixed(1)}px;height:${p.size.toFixed(1)}px"></button>` : ''
  }
  return v.hexes.map((h) => at(h.q, h.r, h.job ? `${cap(MODULE[h.job.what])}, ready on turn ${h.job.done}` : h.module ? `${cap(MODULE[h.module])}${CREWED.includes(h.module) ? (h.crew ? ', with a crew' : ', no crew') : ''}` : 'Empty room: click to build', 'full')).join('') +
    free.map((p) => at(p.q, p.r, 'Make the ship bigger here', 'rim')).join('') + (v.stop?.next ? v.stop.next.worlds.map((w, i) => world(w, i as 0 | 1)).join('') : '')
}
/** Free places around the ship show only while something could be built there. */
export const freeToGrow = (s: Session) => s.can.build && !s.view.over

// ------------------------------------------------------------------------------------------------ right: what you do now
/** A world by what you know of it. Bad air is no danger for your domes. */
const offerOf = (w: Glimpse) => (w.offer ? `<small class="offer">${OFFER[w.offer].far}</small>` : '')
function traits(w: Glimpse): string {
  return `<span class="traits">${TRAITS.map((t, i) => {
    const x = w.traits[i], dome = x && t === 'air', bad = x && !dome
    return `<span class="${x === null ? 'unknown' : bad ? 'bad' : 'fine'}" ${dome ? `data-tip="The air is bad, but your domes keep it out: it kills nobody. It still brings ${N.flawLoads} more supply."` : ''}><b aria-label="${x === null ? 'unknown' : bad ? 'danger' : 'good'}">${x === null ? '?' : bad ? '✕' : '✓'}</b>${t}</span>`
  }).join('')}</span>`
}
function dangersOf(w: Glimpse): string {
  const count = (what: boolean | null) => w.traits.filter((x, i) => x === what && TRAITS[i] !== 'air').length, dark = count(null)
  return `${dangers(count(true))}${dark ? `, ${dark} unknown` : ''}`
}

export type Step = 'offer' | 'load' | 'bonus' | 'build' | 'settle' | 'world'
/** These are answered with one click, so the page may go on by itself. The others take several clicks, and stay. */
export const ONE_CLICK: Step[] = ['offer', 'bonus']
/** no: why this step does not exist here. */
export interface StepView { id: Step; done: boolean; must: boolean; no: string }
/** Always the same six steps in the same order, so that a number always opens the same one. */
export function stepsOf(s: Session): StepView[] {
  const v = s.view, st = v.stop
  if (!st) return []
  const step = (id: Step, done: boolean, must = false, no = ''): StepView => ({ id, done: done || !!no, must: must && !no, no })
  return [
    step('offer', !st.offer?.asks, !!st.offer?.asks, st.offer ? '' : 'none here'),
    step('load', !st.loads || v.stored >= v.capacity), // room for more may come back, when something is built
    step('bonus', !!st.focus, !!st.next && !st.focus),
    step('build', !!working(v) || !s.can.build),
    step('settle', st.left > 0 || !served(v).length || v.crews - Math.min(N.colonyCrews, N.heavyFor[0]) < N.mustStay, false, st.number > 1 ? '' : 'from stop 2 on'),
    step('world', st.route !== null, st.route === null, st.next ? '' : 'none left'),
  ]
}
/** The orders for which people on a world count. */
const aboutWorlds = (v: View) => v.orders.filter((o) => o.kind === 'colony' || o.kind === 'heavy')
/** The stars that people on this world could bring for "Found a colony". */
const starsHere = (v: View) => Math.max(0, N.colonyFlaws + 1 - v.stop!.flaws)
/** Why people on this world bring nothing for an order: a word for the list of steps, and a sentence. Null if they do. */
function useless(v: View, o: OrderView): [string, string] | null {
  const name = `“${ORDER[o.kind]}”`
  if (o.mine) return ['claim is sent', `You have sent your claim for ${name}. People here would not change it.`]
  if (o.result) return ['decided', `${name} is decided already.`]
  if (late(o, v)) return ['too late', `A claim for ${name} would come too late now.`]
  if (o.kind === 'heavy') return v.stop!.world.traits[TRAITS.indexOf('gravity')] ? null : ['no heavy world', `Gravity is ✓ here, so nobody counts for ${name}.`]
  if (!starsHere(v)) return ['too dangerous', `It has too many dangers to count for ${name}.`]
  return o.first?.who === 'ostara' && starsHere(v) === 1 ? ['cannot win', `Here ${name} gets only ${stars(1)}. Ostara was first, so that cannot win.`] : null
}
/** The orders for which people on this world would bring stars. One colony counts for one order: when it is claimed, more people here bring nothing. */
const served = (v: View) => (v.stop!.used ? [] : aboutWorlds(v).filter((o) => !useless(v, o)))
/** What your people are building. */
const working = (v: View) => v.hexes.find((h) => h.job)?.job ?? v.extra
/** The step to show: the one the player opened, or the first one after `last` that is not done. People are left behind only by a player who opens that step. */
export function openStep(s: Session, chosen: Step | null, last: Step | null = null): Step | null {
  const list = stepsOf(s).filter((x) => !x.no), at = list.findIndex((x) => x.id === last)
  if (chosen && list.some((x) => x.id === chosen)) return chosen
  return [...list.slice(at + 1), ...list.slice(0, at + 1)].find((x) => !x.done && x.id !== 'settle')?.id ?? null
}
const packing = (s: Session) => { const list = s.packing(); return STORES.filter((x) => list.includes(x)).map((x) => `${N.load * list.filter((y) => y === x).length} ${x}`).join(', ') }

/** A step in the list, and what it opens. What changes with an answer stands below the buttons, so that they keep their place. */
function stepBody(s: Session, { id, no }: StepView): { title: string; side: string; body: string } {
  const v = s.view, st = v.stop!, full = v.stored >= v.capacity, busy = working(v), take = st.loads > 0 && !full
  switch (id) {
    case 'offer': {
      const o = st.offer
      if (!o) return { title: 'An offer', side: no, body: '' }
      const words = OFFER[o.what], pick = (answer: 'yes' | 'no') => button(`offer ${answer}`, `<b>${words[answer][0]}</b><small>${words[answer][1]}</small>`, `class="tall ${o.answer === answer ? 'on' : ''}" ${o.answer || (answer === 'yes' && o.problem) ? 'disabled' : ''} aria-pressed="${o.answer === answer}"`)
      return {
        title: words.name.replace(' with Captain Oss', '<u>$&</u>'), side: o.answer ? small(words[o.answer][0]) : o.problem ? 'not possible' : 'yes or no?',
        body: `<p>${words.story(o.order ? ORDER[o.order] : '')}</p><div class="pair">${pick('yes')}${pick('no')}</div>${o.problem ? `<p class="bad">${o.problem}</p>` : `<p class="why">${offerNow(v)} ${takeBack(s, 'offer')}</p>`}`,
      }
    }
    case 'load': return {
      title: 'Take supplies', side: take ? `${st.loads} left` : st.loads ? `${st.loads} ${st.loads === 1 ? 'does' : 'do'} not fit` : 'taken',
      body: `<div class="three">${STORES.map((x) => button(`load ${x}`, `<b>${icon(x)} +${N.load}</b><small>${x}</small>`, take ? '' : 'disabled')).join('')}</div>
        <div class="row"><button type="button" data-go="pack" ${take ? '' : 'disabled'}>Pack for me</button><span class="why">${take ? `${packing(s)}: enough to arrive, and the rest to build` : ''}</span></div>
        <p>${take ? `You may take ${st.loads} more, one press for each.` : st.loads ? 'The storage is full. Every new room brings more space.' : 'You have taken everything.'}</p>`,
    }
    case 'bonus': return {
      title: 'Pick a bonus', side: st.focus ? CARD[st.focus].name : 'choose one',
      body: `<p class="why">It lasts until the next stop.</p><div class="list">${CARDS.map((c) => button(`focus ${c}`, `<b>${CARD[c].name}</b><small>${CARD[c].note}</small>`, `class="line ${st.focus === c ? 'on' : ''}" ${st.focus ? 'disabled' : ''} aria-pressed="${st.focus === c}"`)).join('')}</div>`,
    }
    case 'build': return {
      title: 'Build a room', side: busy ? `ready on turn ${busy.done}` : s.can.build ? 'you can build' : 'too few materials',
      body: busy ? `<p><b>${cap(MODULE[busy.what])}: ready on turn ${busy.done}.</b> ${takeBack(s, 'build')}</p><p class="why">Your people build one thing at a time.</p>` : s.can.build ? '<p>Click a <b>+</b> on the ship: in an empty room, or around the ship. You see every price before you build.</p>' : `<p>You have ${v.stores.materials} materials. A room costs about ${N.module}.${take ? ' Take some first.' : ''}</p>`,
    }
    case 'settle': {
      const fits = served(v), colony = fits.find((o) => o.kind === 'colony'), heavy = fits.find((o) => o.kind === 'heavy'), about = aboutWorlds(v), rest = about.filter((o) => !o.mine && !o.result && !late(o, v))
      const three = heavy || st.used === 'heavy', enough = !!st.used || (!heavy && st.left >= N.colonyCrews) // more people would bring nothing
      const goals = three ? N.heavyFor.map((n, i) => ({ n: n - st.left, name: crews(n), note: stars(i + 1) })) : [N.colonyCrews, 1].map((n) => ({ n, name: `Leave ${crews(n)}`, note: `${people(n)} people, for good` }))
      const has = (o: OrderView) => (o.now ? ` You have ${stars(o.now)} already.` : '')
      const says = st.used ? [`Your claim for “${ORDER[st.used]}” counts them. More people here would bring nothing.`]
        : about.length > 1 && !rest.length ? ['You can send no more claims for colonies, so nobody here would count.']
        : about.map((o) => {
          const name = `“${ORDER[o.kind]}”`, no = useless(v, o)
          if (no) return no[1]
          if (o.kind === 'heavy') return `The stars are for ${name}: it counts how many you leave, not how many live.${o.first?.who === 'ostara' ? ` Ostara was first, so ${stars(1)} cannot win.` : st.left ? '' : has(o)}`
          if (enough) return `They count for ${name} as ${stars(starsHere(v))}. More people here would bring nothing.`
          return heavy ? `${cap(crews(N.colonyCrews))} would also count for ${name} as ${stars(starsHere(v))}, but one colony counts for one order.` : `${cap(crews(N.colonyCrews))} here count for ${name} as ${stars(starsHere(v))}.${has(o)}`
        })
      return {
        title: 'Leave people<u> here</u>?', side: no || (st.left ? `${crews(st.left)} stay` : colony && heavy ? 'for 2 orders' : colony ? stars(starsHere(v)) : heavy ? 'heavy world' : useless(v, rest[0] ?? about[0])?.[0] ?? ''),
        body: `<p>${st.flaws ? `<b class="bad">${st.flaws > N.colonyCrews ? `Up to ${st.flaws}` : st.flaws} of the crews you leave here will die,</b> one for each danger.` : 'Everybody you leave here will live.'} They stay for good.</p>
          <div class="${three ? 'three' : 'pair'}">${goals.map((g) => button(`leave ${Math.max(1, g.n)}`, `<b>${g.name}</b><small>${g.note}</small>`, `class="${three ? (g.n < 1 ? 'on' : '') : 'tall'}" ${enough || g.n < 1 || v.crews - g.n < N.mustStay ? 'disabled' : ''}`)).join('')}</div>
          ${st.left ? `<p><b>${cap(crews(st.left))} ${st.left === 1 ? 'stays' : 'stay'} here.</b> ${takeBack(s, 'leave')}</p>` : ''}${says.map((x) => `<p class="why">${x}</p>`).join('')}`,
      }
    }
    case 'world': return {
      title: 'Pick the next world', side: no || (st.route !== null ? st.next!.worlds[st.route].name : `turn ${st.next!.turn}`),
      body: no ? '' : `<p class="why hint">You land on turn ${st.next!.turn}. Each ✕ kills one crew that you leave there, and brings ${N.flawLoads} more supply.</p><div class="list">${st.next!.worlds.map((w, i) => button(`route ${i ? 'right' : 'left'}`, `<b>${w.name}</b><small class="count">${dangersOf(w)}</small>${traits(w)}${offerOf(w)}`, `class="tall world ${st.route === i ? 'on' : ''}" aria-pressed="${st.route === i}"`)).join('')}</div>`,
    }
  }
}

const comingUp = (v: View) => {
  const next = v.coming.filter((c) => c.what !== 'last' || v.last - v.turn < 8).slice(0, 5)
  return next.length ? `<h3>Coming up</h3><ol class="coming">${next.map((c) => `<li><b>${c.turn}</b> ${comingText(c)}</li>`).join('')}</ol>` : ''
}
/** What a container may turn into. */
const unpack = (v: View) => `<div class="three">${STORES.map((x) => button(`open ${x}`, `<b>${icon(x)} +${N.container}</b><small>${x}</small>`, v.stored < v.capacity ? '' : 'disabled')).join('')}</div>`
/** What this turn of a flight lets you do. A line that is done stays where it was, with a ✓, so that nothing below it moves. */
function possible(s: Session): string[] {
  const v = s.view, busy = working(v), li = (text: string, done = false) => `<li class="${done ? 'did' : ''}">${done ? '<b class="fine">✓</b> ' : ''}${text}</li>`
  return [...s.could.keys()].map((what) => {
    if (what === 'build') return busy ? li(`${cap(MODULE[busy.what])}: ready on turn ${busy.done}. ${takeBack(s, 'build')}`, true) : s.can.build ? li('Your people can build again: click a <b>+</b>.') : ''
    if (what === 'staff') return s.can.staff ? li('A room has no crew. Click it.') : li(`The room has a crew. ${takeBack(s, 'crew')}`, true)
    if (what === 'open') return v.containers ? li(`Open a container, and it still counts: ${unpack(v)}${takeBack(s, 'open')}`) : li(`The container is open, and it still counts. ${takeBack(s, 'open')}`, true)
    const o = v.orders.find((x) => what === `claim ${x.kind}`)!
    return o.mine ? li(`Your claim for “${ORDER[o.kind]}” ${stars(o.mine.grade)} is sent. ${takeBack(s, what)}`, true) : ready(v).includes(o) ? li(`You can claim “${ORDER[o.kind]}” ${stars(o.now)} <button type="button" class="link" data-see="order-${o.kind}">Show the order</button>`) : ''
  }).filter(Boolean)
}

const MARK = { gone: ['–', 'not here'], done: ['✓', 'done'], no: ['–', 'not possible now'], must: ['●', 'needed before you fly'], open: ['○', 'if you like'] }
/** The list of steps keeps its place, and so does the step below it: nothing moves under the mouse. menu: a room or a store is open there instead of a step. In a narrow column the words in <u> go, so that the answer next to them can be read. */
export function now(s: Session, open: Step | null, menu = false): string {
  const v = s.view, st = v.stop
  if (!st) {
    const where = v.flight ? `<h2>Flying to ${v.flight.world.name} <small>you land on turn ${v.flight.turn}</small></h2>${traits(v.flight.world)}${offerOf(v.flight.world)}` : `<h2>The last flight</h2><p>There is no other stop before turn ${v.last}.</p>`
    if (menu) return where
    const left = v.colonies.length ? `<p class="why">You left people on ${v.colonies.map((c) => `${c.name} (${crews(c.left)}, turn ${c.turn})`).join(' and ')}.</p>` : ''
    return `${where}<h3>You can do this now</h3><ul class="can">${possible(s).join('') || '<li class="none">Nothing new. Fly on.</li>'}</ul>${comingUp(v)}${left}`
  }
  const steps = stepsOf(s), here = menu ? undefined : steps.find((x) => x.id === open && !x.no), b = here && stepBody(s, here), tab = here ?? steps.find((x) => !x.no)
  return `<h2>Stop ${st.number}: ${st.world.name}</h2>${traits(st.world)}
    <ol class="steps" role="tablist" aria-label="Steps of this stop" aria-orientation="vertical">${steps.map((x, i) => {
      const w = stepBody(s, x), real = x.id === 'offer' ? !!st.offer?.answer : x.id === 'build' ? !!working(v) : x.id === 'settle' ? st.left > 0 : true // passed over because it is not possible: a line, and no tick
      const state = x.no ? 'gone' : x.done ? (real ? 'done' : 'no') : x.must ? 'must' : 'open', [sign, said] = MARK[state]
      return `<li class="${state}" role="presentation"><button type="button" role="tab" id="step-${x.id}" data-step="${x.id}" aria-selected="${x === here}" ${here ? 'aria-controls="body"' : ''} tabindex="${x === tab ? 0 : -1}" ${x.no ? 'disabled' : ''}><kbd>${i + 1}</kbd><b>${w.title}</b><small>${w.side}</small><span class="mark" role="img" aria-label="${said}">${sign}</span></button></li>`
    }).join('')}</ol>${b ? `<div id="body" role="tabpanel" aria-labelledby="step-${here.id}" data-for="${here.id}">${b.body}</div>` : ''}`
}

/** What you would leave behind if you flew now. It stops nobody, it only says it. */
function leaving(s: Session): string {
  const v = s.view, st = v.stop
  if (!st) return ''
  const list = [st.loads > 0 && v.stored < v.capacity && `${st.loads} ${st.loads === 1 ? 'supply is' : 'supplies are'} still here`, s.can.useful && 'your people can build', s.can.staff && 'a room has no crew'].filter(Boolean) as string[]
  return list.length ? `${cap(list.join(', ').replace(/, ([^,]*)$/, ' and $1'))}.` : ''
}
const NEXT: Partial<Record<Step, string>> = { offer: 'answer the offer', bonus: 'pick a bonus', world: 'pick the next world' }
const ABOVE: Partial<Record<Step, string>> = { offer: 'Answer the offer above', bonus: 'Pick a bonus above', world: 'Pick a world above' }

/**
 * The next step stands in the corner, and never moves. It is bright, but not if its choice is open already: then the choice comes first. open: the step that is in view.
 * The jump to the end stands next to it, never in its place, and never bright: nobody can take it back.
 * menu: the prices need the room above, so only a refusal is said there.
 */
export function bottom(s: Session, flying: boolean, open: Step | null = null, menu = false): string {
  const v = s.view, todo = missing(v), done = nothingLeft(v), to = v.stop?.next && v.stop.route !== null ? v.stop.next.worlds[v.stop.route].name : v.flight?.world.name, come = toCome(v)
  const closed = `You can do no more for your orders. ${come.length ? `Still to come: ${come.join(', ')}.` : 'All of them are decided.'}${v.missed.length ? ` If you jump to the end, you miss ${v.missed.length > 1 ? 'both offers' : `the offer of ${v.missed[0]}`}.` : ''}`
  const text = s.note?.bad ? s.note.text : flying ? 'Any key makes it faster. Esc stops it.' : menu ? '' : done ? closed : risk(v) || (todo.length ? '' : leaving(s))
  const above = todo.length > 0 && todo[0] === open, fly = todo.length ? `Next: ${NEXT[todo[0]]}` : to ? `Fly to ${to}` : 'Fly on'
  return `<p class="note ${s.note?.bad ? 'bad' : ''}" role="status">${s.note?.bad ? '<span aria-hidden="true">!</span> ' : ''}${text}</p>
    <div class="go"><button type="button" class="quiet" data-go="undo" data-tip="Take back your last action of this turn" ${s.canUndo && !flying ? '' : 'disabled'}>Undo ${kbd('undo')}</button><button type="button" class="quiet" data-go="end" data-tip="Ends exactly one turn" ${flying || todo.length ? 'disabled' : ''}>1 turn ${kbd('end')}</button>${done && !flying ? `<button type="button" class="jump" data-go="finish" data-tip="Flies to turn ${v.last} at once. You cannot take it back."><u>See how it ends</u><s>See the end</s> ${kbd('finish')}</button>` : ''}</div>
    <button type="button" id="fly" class="${above && !flying ? 'above' : `main ${flying ? 'busy' : todo.length ? 'step' : ''}`}" data-go="next">${flying ? 'Flying …' : above ? `<span aria-hidden="true">↑</span> ${ABOVE[todo[0]]}` : `${fly} ${kbd('next')}`}</button>`
}

// ------------------------------------------------------------------------------------------------ right: a room, a store
const close = '<button type="button" class="close quiet" data-go="close">Back <kbd>Esc</kbd></button>'
const energy = `<span role="img" aria-label="energy">${icon('energy')}</span>`
/** The rooms that can be built, two in a row, each in two lines: the price, what it brings, and what it uses. The whole note is a hint. */
function optionList(key: string, list: Option[]): string {
  return `<div class="options">${list.map((o) => {
    const beds = o.beds || o.what === 'homes' ? `<span class="${o.beds > 0 ? 'fine' : 'bad'}">${o.beds > 0 ? '+' : o.beds ? '−' : ''}${Math.abs(o.beds)} ${Math.abs(o.beds) === 1 ? 'bed' : 'beds'}</span>` : '', uses = o.what === 'hull' ? 0 : N.uses[o.what]
    return button(`build ${key} ${o.what}`, `<span class="dot" style="background:${colorOf(o.what)}"></span><b>${o.what === 'hull' ? 'Empty' : cap(MODULE[o.what])}</b><span class="cost">${icon('materials')} <b>${o.cost}</b></span><small>${CREWED.includes(o.what as Module) ? `${icon('crews')} ` : ''}${[beds, MODULE_GAIN[o.what], uses ? `−${uses} ${energy}` : ''].filter(Boolean).join(', ')}</small>`, `data-tip="note ${o.what}" ${o.problem ? 'disabled' : ''}`)
  }).join('')}</div>`
}
/** What the small person on a card means, and what the prices have in them already. */
function prices(v: View, list: Option[]): string {
  const shop = v.hexes.some((x) => x.module === 'workshop' && x.works), card = (v.stop ?? v.flight)?.focus === 'build', off = [shop && `workshop −${N.workshop}`, card && `bonus −${N.cardBuild}`].filter(Boolean).join(', ')
  return `<p class="why">${icon('crews')} needs a crew.${off && list.some((o) => o.full > o.cost) ? ` In the prices: ${off}.` : ''}</p>`
}

/** The menu of one room, or of a free place. It opens below the steps, never over them or over the ship. */
export function hexMenu(s: Session, key: string): string {
  const [q, r] = key.split(',').map(Number), v = s.view, h = v.hexes.find((x) => x.q === q && x.r === r), list = s.options(q, r), have = `You have ${v.stores.materials} materials.`
  const problem = list.find((o) => o.problem?.startsWith('Your people'))?.problem ?? (list.length && list.every((o) => o.problem) ? `${have} That is not enough yet.` : '')
  const why = (text: string) => (problem ? `<p class="bad">${problem}</p>` : `<p class="why">${have} ${text}</p>`), within = why(`It takes ${turns(N.moduleTurns)}.`)
  if (!h) {
    const more = Math.ceil((v.hexes.length + 1) / N.perEngine) > Math.ceil(v.hexes.length / N.perEngine) ? ` Engines: −${N.engine} ${energy}.` : ''
    return `${close}<h2>Make the ship bigger</h2>${why(`A room takes ${turns(N.hexTurns + N.moduleTurns)}, an empty one ${N.hexTurns}.${more}`)}${optionList(key, [...list.filter((o) => o.what === 'hull'), ...list.filter((o) => o.what !== 'hull')])}${prices(v, list)}`
  }
  if (h.job) return `${close}<h2>${cap(MODULE[h.job.what])}</h2><p>Your people are building it. Ready on turn ${h.job.done}. ${takeBack(s, `build ${key}`)}</p>`
  if (!h.module) return `${close}<h2>What goes into this room?</h2>${within}${optionList(key, list)}${prices(v, list)}`
  const crewed = CREWED.includes(h.module), change = `<small>${crewChange(h.module, !h.crew)}</small>`
  const crew = crewed ? `<div class="crew">${h.crew ? button(`crew ${key} off`, `<b>Take the crew off</b>${change}`, 'class="tall"') : button(`crew ${key} on`, `<b>Put a crew here</b>${change}`, `class="tall" ${v.idle ? '' : 'disabled'}`)}${h.crew || v.idle ? '' : '<p class="why">Every crew has work. Take one off another room first.</p>'}</div>` : ''
  return `${close}<h2>${cap(MODULE[h.module])}</h2>${crew}<p class="about">${MODULE_NOTE[h.module]}</p>${list.length ? `<details data-keep="change"><summary>Change it into something else</summary>${within}${optionList(key, list)}${prices(v, list)}</details>` : ''}`
}

/** Where a number at the top comes from: the sum of one turn, line by line. */
function sums(v: View, what: 'food' | 'energy'): string {
  const works = (m: Module) => v.hexes.filter((h) => h.module === m && h.works && !h.dark).length, starts = (m: Module) => v.hexes.filter((h) => h.module === m && h.crew && !h.works).length
  const later = (m: Module, n: number) => (starts(m) ? `<p>From the next turn on ${starts(m) === 1 ? `one more ${m} works` : `${starts(m)} more ${m}s work`}: ${sign(starts(m) * n)}.</p>` : '')
  const rows: [string, number][] = what === 'food'
    ? [[`${works('farm')} farms with a crew, ${N.farm} each`, v.year.made.food], [`${crews(v.crews)} eat, 1 each`, -v.year.used.people]]
    : [[`${works('reactor')} reactors with a crew, ${N.reactor} each`, v.year.made.energy], ['Rooms in use, 1 each', -v.year.used.modules], [`Engines, ${N.engine} for every ${N.perEngine} rooms`, -v.year.used.engines]]
  return `<table class="sum"><tbody>${rows.map(([t, n]) => `<tr><td>${t}</td><td>${sign(n)}</td></tr>`).join('')}</tbody><tfoot><tr><td>This turn</td><td>${sign(v.year[what])}</td></tr></tfoot></table>${what === 'food' ? later('farm', N.farm) : later('reactor', N.reactor)}`
}
export function sumMenu(v: View, what: 'food' | 'energy' | 'crews'): string {
  if (what === 'food') return `${close}<h2>Food: ${v.stores.food}</h2>${sums(v, 'food')}<p class="why">The first ${turns(N.freeHungry)} without food cost nobody. Every later one costs a crew.</p>`
  if (what === 'energy') return `${close}<h2>Energy: ${v.stores.energy}</h2>${sums(v, 'energy')}<p class="why">Reactors and empty rooms use none. Without energy rooms go dark, the workshop first and the farms last.</p>`
  const jobs = v.hexes.filter((h) => h.crew).length
  return `${close}<h2>Crews: ${v.crews}</h2><p>${people(v.crews)} people. ${jobs} ${jobs === 1 ? 'crew works' : 'crews work'} in farms, reactors and the workshop, ${v.idle ? `and ${v.idle} ${v.idle === 1 ? 'is' : 'are'} free for a new room` : 'and nobody is free'}. The other rooms need no crew.</p>
    <p>There are beds for ${v.beds}. ${noBirth(v) ? `<b>${noBirth(v)}.</b>` : `The next crew grows up on turn ${v.turn + (v.year.birthIn ?? 0)}.`}</p><p class="why">A free crew starts in a new farm or reactor by itself. Click a room to move its crew.</p>`
}

export function holdMenu(s: Session): string {
  const v = s.view
  return `${close}<h2>Storage: ${v.capacity - v.stored} free</h2><p>${v.stored} of ${v.capacity} places used. Every room: +${N.hold}.</p>
    ${v.containers ? `<h3>Open a container: ${N.container} of one kind</h3>${unpack(v)}<p class="why">You have ${v.containers}. Open or not, ${v.containers === 1 ? 'it counts' : 'they count'}. ${takeBack(s, 'open')}</p>` : `<p class="why">${s.last.startsWith('open') ? `The container is open, and it still counts. ${takeBack(s, 'open')}` : `Orders and some offers pay in containers. Each holds ${N.container} food, energy or materials. You have none now.`}</p>`}
    <h3>Throw something away, to make room</h3><div class="three">${STORES.map((x) => button(`drop ${x} ${Math.min(N.load, v.stores[x])}`, `<b>−${Math.min(N.load, v.stores[x])}</b><small>${x}</small>`, v.stores[x] ? '' : 'disabled')).join('')}</div>${s.last.startsWith('drop') ? `<p class="why">It is gone. ${takeBack(s, 'drop')}</p>` : ''}`
}

// ------------------------------------------------------------------------------------------------ hints
/** What a hint says when the mouse rests on something, or the key focus is on it. Any other key is the text itself. */
export function tipOf(s: Session, key: string): string {
  const v = s.view, more = '<p class="why">Click it for more.</p>'
  switch (key) {
    case 'food': case 'energy': return `<b>${cap(key)}: ${v.stores[key]}${v.short[key] === null ? '' : `, ${lasts(v, key)}`}</b>${sums(v, key)}${more}`
    case 'crews': return `<b>${crews(v.crews)}, ${people(v.crews)} people</b><p>${v.idle ? `${v.idle} ${v.idle === 1 ? 'has' : 'have'} no work.` : 'All of them have work.'} ${noBirth(v) ? `${noBirth(v)}.` : `Beds for ${v.beds}. The next crew grows up on turn ${v.turn + (v.year.birthIn ?? 0)}.`}</p>${more}`
    case 'materials': return `<b>Materials: ${v.stores.materials}</b><p>They build rooms, and nothing else. A room costs about ${N.module}.</p>`
    case 'hold': return `<b>Storage: ${v.stored} of ${v.capacity} used</b><p>${v.containers ? `You have ${containers(v.containers)}. Each holds ${N.container} food, energy or materials.` : `Food, energy and materials share it. Every room brings ${N.hold}.`}</p>${more}`
    case 'score': {
      const hers = v.orders.filter((o) => o.first?.least).map((o) => `“${ORDER[o.kind]}”`).join(' and '), come = toCome(v)
      return `<b>Containers won</b><p>As far as you know. Who has more on turn ${v.last} wins.</p>${hers ? `<p>Ostara was first for ${hers}. That pays at once, and more for a better claim. How good its claim is, nobody tells you: so it has at least ${v.score.ostara}.</p>` : ''}${come.length ? `<p>Still to come: ${come.join(', ')}.</p>` : ''}`
    }
  }
  const order = v.orders.find((o) => key === `why ${o.kind}`)
  if (order) return why(order, v)
  if (key.startsWith('note ')) { const m = key.slice(5) as Module | 'hull'; return `<b>${cap(MODULE[m])}</b><p>${MODULE_NOTE[m]}</p>` }
  if (!/^-?\d+,-?\d+$/.test(key)) return key
  const [q, r] = key.split(',').map(Number), h = v.hexes.find((x) => x.q === q && x.r === r)
  if (!h) return '<b>A free place</b><p>Click it to make the ship bigger here.</p>'
  if (h.job) return `<b>${cap(MODULE[h.job.what])}</b><p>Ready on turn ${h.job.done}.</p>`
  if (!h.module) return '<b>Empty room</b><p>Click it to build something in it.</p>'
  const state = h.dark ? '<p class="bad">It goes dark this turn: there is not enough energy.</p>' : !CREWED.includes(h.module) ? '' : !h.crew ? '<p class="bad">It has no crew, so it makes nothing.</p>' : !h.works ? '<p>Its crew is new. It works from the next turn on.</p>' : ''
  return `<b>${cap(MODULE[h.module])}</b><p>${MODULE_NOTE[h.module]}</p>${state}`
}
