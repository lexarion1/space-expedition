/**
 * The page around the ship. Every function turns a View into HTML. Buttons carry the command they send in data-do, and data-tip names the hint of an element.
 * A picture is a hole in the page: an element with data-window, and data-art says what the stage draws behind it.
 */
import { N, type Module } from '../rules/numbers.ts'
import { CARDS, CREWED, STORES, type Side, type Store } from '../rules/run.ts'
import type { ColonyView, Glimpse, Option, View } from '../rules/view.ts'
import { TRAITS } from '../rules/world.ts'
import {
  arrival, askWords, awaySeats, better, birthTurns, cap, CARD, children, colonyNote, comingText, containers, count, crewChange, crews, crewsDo, dangerLine, emptied, homeAhead, lasts, list, lostNames, lostNow, lostSeats, MODULE, MODULE_GAIN, MODULE_NOTE, NEED, nextStar, noBirth, OFFER, offerGains, ONCE, offerNow, people, rooms, shipLine, shortage, SIDE, SIDES, sight, starLine, STATE, stepName, steps, supplies, tell, turns, writerOf, type Gain,
} from '../text/words.ts'
import { face, icon, lookOf, offerFace, person, roomArt, roomPic, TEACHER, type IconName } from './art.ts'
import { settled, type Session } from './session.ts'
import { kbd } from './settings.ts'
import { SHOTS, type Box, type Chart, type Shot, type World } from './system.ts'

export const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
/** The way back, right where something weighty was done, as long as it was the last thing. */
const takeBack = (s: Session, what: string) => (s.last === what || s.last.startsWith(`${what} `) ? '<button type="button" class="link" data-go="undo">Take it back</button>' : '')
const button = (what: string, label: string, more = '') => `<button type="button" data-do="${what}" ${more}>${label}</button>`
/** Stars, with their number for a screen reader. */
export const stars = (n: number, all = 3) => `<span class="stars" role="img" aria-label="${n} of ${all} stars">${'★'.repeat(n)}<i>${'★'.repeat(all - n)}</i></span>`
/** A picture. id: the same window keeps its picture when only its state changes. */
export const picture = (id: string, art: string, state: object = {}, more = '', inner = '') => `<div class="window ${more}" data-window="${id}" data-art="${art}" data-state='${JSON.stringify(state)}'>${inner}</div>`
const SIGN = { good: ['✓', 'good'], bad: ['✕', 'danger'], dome: ['✕', 'bad, but your domes keep it out'], unknown: ['?', 'not known yet'] } as const
type Mark = keyof typeof SIGN

// ------------------------------------------------------------------------------------------------ the top line
/** Every part has a fixed width: a number that changes never moves its neighbours. In a narrow window the pictures go first, and then the words in <u>. */
export function top(s: Session): string {
  const v = s.view, room = s.room.inside ?? s.room.outside
  const store = (x: 'food' | 'energy') => {
    const at = v.short[x], state = at === null ? '' : at === v.turn ? 'bad' : at <= v.turn + 2 ? 'warn' : ''
    const until = at === null ? 'enough' : at === v.turn ? 'too little' : at === v.turn + 1 ? '<u>ends </u>next turn' : `<u>ends on </u>turn ${at}`
    return `<button type="button" class="store ${state}" id="store-${x}" data-menu="${x}" data-tip="${x}" aria-haspopup="true">${icon(x)}<b>${v.stores[x]}</b><span>${cap(x)} <i>${sign(v.year[x])}</i><em>${until}</em></span></button>`
  }
  const stuck = v.year.birthIn === null && noBirth(v) // nobody is on the way at all
  return `<div class="stores" ${v.over ? 'inert' : ''}>${store('food')}${store('energy')}
    <div class="store" id="store-materials" data-tip="materials">${icon('materials')}<b>${v.stores.materials}</b><span>Materials<em class="${s.can.build ? 'can' : ''}">${room === null ? 'to build' : `a room: ${room}`}</em></span></div>
    <button type="button" class="store ${stuck ? 'warn' : ''}" id="store-crews" data-menu="crews" data-tip="crews" aria-haspopup="true">${icon('crews')}<b>${v.crews}</b><span>Crews <i>${v.idle} free</i><em>${!stuck ? `beds for ${v.beds}` : v.crews >= v.beds && !v.year.hungry ? 'homes full' : 'no births'}</em></span></button>
    <button type="button" class="store ${v.containers ? 'gift' : ''}" id="store-hold" data-menu="hold" data-tip="hold" aria-haspopup="true">${icon('container')}<span>Storage<em>${v.containers ? containers(v.containers) : `${v.capacity - v.stored} free`}</em></span></button></div>
    <div class="sides" role="group" aria-label="What counts at the end">${SIDES.map((x) => `<p class="side" id="side-${x}" data-tip="side ${x}">${icon(x)}<b>${v.sides[x].count}${x !== 'class' && nextStar(v, x) ? `<small>/${nextStar(v, x)}</small>` : ''}</b><span>${cap(SIDE[x].name.split(' ').at(-1)!)}${stars(v.sides[x].stars)}</span></p>`).join('')}</div>
    <nav><button type="button" class="quiet" data-go="help">Help ${kbd('help')}</button><button type="button" class="quiet" data-go="menu">Menu <kbd>Esc</kbd></button></nav>`
}

// ------------------------------------------------------------------------------------------------ left: home, and everybody who writes to you
/** The class, how bad it is there, and what waits when you land. */
export function home(v: View): string {
  const h = v.home, a = h.ahead, then = homeAhead(v), words = N.needs[v.need].words
  const state = { lost: lostSeats(v), away: awaySeats(v), gloom: [0, 0.1, 0.3, 0.55, 0.8, 1][h.step] }
  const scale = words.map((w, i) => `<li class="${N.lost[i] ? 'cost' : ''} ${i === h.step ? 'now' : ''} ${i === a.step ? 'then' : ''}" data-tip="step ${i}"><i aria-hidden="true">${i === h.step ? '●' : i === a.step ? '▼' : ''}</i>${N.lost[i] ? `−${N.lost[i]}` : '0'}<span class="hide"> ${w}</span></li>`).join('')
  const flying = h.flying.map((f) => `<li>${icon('container')} <b>Turn ${f.arrives}:</b> ${steps(f.steps)} better${f.of ? `, from ${f.of}` : ''}</li>`).join('')
  return `${picture('class', 'class', state, 'class', `<p class="tag" data-tip="class">${children(h.children)}${state.away.length ? `, ${state.away.length} not at school` : ''}</p>`)}
    <div class="need ${then.bad && !v.over ? 'bad' : ''}"><h2>${NEED[v.need].name}</h2>
      <p class="two"><span><small>${v.over ? 'At the end' : 'Now'}</small><b>${stepName(v.need, h.step)}</b></span>${v.over ? '' : `<span aria-hidden="true">→</span><span><small>${then.when}</small><b>${stepName(v.need, a.step)}</b></span>`}</p>
      <ol class="scale" aria-describedby="scale-says">${scale}</ol><p class="why" id="scale-says">Each box is one step. Its number: so many children are lost if it is like this when you land</p>
      ${v.over ? '' : `<p class="${then.bad ? 'bad' : 'fine'}"><span aria-hidden="true">${then.bad ? '✕' : '✓'}</span> ${then.text}${a.stored ? ` Earth will have ${steps(a.stored)} in store.` : ''}</p>`}${flying && !v.over ? `<ul class="sent">${flying}</ul>` : ''}${!v.over && h.worse.now && h.worse.next > h.worse.now ? `<p class="why">The flight after ${v.stop ? 'the next one' : 'this one'} makes it ${steps(h.worse.next)} worse, not ${h.worse.now}.</p>` : ''}</div>`
}

/** All news. What is new stands on top, letters first, in the order in which it came. Below it the older news, the newest first. The older the words are, the paler they stand there, and their age is written next to them. */
export function news(s: Session): string {
  const v = s.view, out: { fresh: boolean; t: ReturnType<typeof tell>; times: number }[] = []
  for (const m of v.news) {
    const t = tell(v, m), fresh = m.arrives > s.since, same = t.who === 'ship' && out.findLast((x) => x.t.who === 'ship')
    if (same && same.t.text === t.text) same.times += 1 // the ship does not repeat itself
    else out.push({ fresh, t, times: 1 })
  }
  const fresh = out.filter((x) => x.fresh).reverse(), letter = (x: (typeof out)[number]) => x.t.face !== null
  const one = ({ fresh, t, times }: (typeof out)[number]) => {
    const age = [fresh && '<b>new</b>', times > 1 && `${times} times`, t.age > 0 ? `${fresh && t.who !== 'ship' ? 'sent ' : ''}${turns(t.age)} ago` : 'this turn'].filter(Boolean).join(', ')
    return `<li class="from-${t.who} ${fresh ? 'fresh' : ''} ${t.age > 6 ? 'old' : ''}">${t.face === null ? '' : t.face === 'teacher' ? TEACHER : typeof t.face === 'number' ? face(t.face) : offerFace(t.face)}<div><p class="head"><b class="who">${t.from}</b> <span class="age">${age}</span></p><p>${t.text}</p>${t.gain ? `<p class="gain ${t.glad ? '' : 'sad'}">${icon(t.gain.startsWith('+') ? 'container' : 'class')} ${t.gain}</p>` : ''}</div></li>`
  }
  return `<h2>Letters <small>${v.delay ? `Earth is ${turns(v.delay)} away` : 'Earth is near'}</small></h2>${out.length ? `<ul class="mail">${[...fresh.filter(letter), ...fresh.filter((x) => !letter(x)), ...out.filter((x) => !x.fresh)].map(one).join('')}</ul>` : '<p class="why">Nothing yet. The teacher will write to you, and everybody you leave on a world.</p>'}`
}

// ------------------------------------------------------------------------------------------------ the middle: where you are, the map, and the ship
const VIEWS: Record<Shot, [string, string]> = { ship: ['Ship', 'Your ship, and behind it the way back to Earth.'], flight: ['Flight', 'From where you are to where you can go.'], all: ['System', 'All worlds, from the sun to the edge.'] }
/** The turn, how far you have come, and from where you look at it all. */
export function where(v: View, shot: Shot): string {
  const at = v.visited.length - 1, to = v.places[at + 1], left = to ? to.turn - v.turn : 0, world = to?.kind === 'world'
  const [now, then] = v.over ? ['The end', ''] : v.stop ? [at ? `World ${at} of ${N.worlds}` : 'Earth', `${world ? (at ? 'The next world' : 'The first world') : 'The edge'} is ${turns(left)} away`] : [world ? `On the way to world ${at + 1} of ${N.worlds}` : 'On the way to the edge', `You ${world ? 'land' : 'are there'} on turn ${to?.turn ?? v.turn}`]
  return `<p><b>Turn ${v.turn}</b> <span>${now}</span> <u>${then}</u></p><div class="views" role="group" aria-label="What you look at">${SHOTS.map((x) => `<button type="button" data-view="${x}" class="${x === shot ? 'on' : ''}" aria-pressed="${x === shot}" data-tip="${VIEWS[x][1]}">${VIEWS[x][0]}</button>`).join('')}${kbd('map')}</div>`
}
const HEALTH = { strong: '✓', struggling: '!', dead: '✕' } as const
const two = (w: World, shot: Shot) => w.role === 'next' && shot === 'flight' && !!w.offer
/** How much room the name of a world needs on the map, in rem. */
export function tagSize(w: World, shot: Shot): { w: number; h: number } | null {
  if (w.role === 'dark') return null
  const name = w.name.length * 0.62 + (w.mark ? 1.9 : 0.7)
  return two(w, shot) ? { w: Math.max(name, OFFER[w.offer!].name.length * 0.53 + 0.7), h: 2.75 } : { w: name, h: 1.45 }
}
/** The names on the map, and a button for each world that you can choose now. The worlds themselves are drawn behind the page. */
export function map(s: Session, c: Chart): string {
  const v = s.view, px = (n: number) => `${n.toFixed(1)}px`, box = (b: Box, from = { x: 0, y: 0 }) => `left:${px(b.x - from.x)};top:${px(b.y - from.y)};width:${px(b.w)};height:${px(b.h)}`, round = (x: number, y: number, r: number): Box => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r })
  const worlds = c.worlds.map(({ world: w, x, y, r, tag }) => {
    const at = round(x, y, r + c.rem * 0.3), known = w.role === 'here' || w.role === 'been', style = `style="${box(at)}" data-tip="${known ? `place ${w.stop}` : `world ${w.id}`}"`
    const name = tag ? `<span class="tag" style="${box(tag, at)}">${w.mark ? `<b class="mark ${w.mark}" role="img" aria-label="${STATE[w.mark]}">${HEALTH[w.mark]}</b> ` : ''}<b>${w.name}</b>${two(w, c.shot) ? `<small>${OFFER[w.offer!].name}</small>` : ''}</span>` : ''
    return w.role === 'next' && v.stop ? `<button type="button" tabindex="-1" class="at next ${w.on ? 'on' : ''}" data-do="route ${w.side ? 'right' : 'left'}" aria-pressed="${w.on}" ${style}>${name}</button>` : `<div class="at ${w.role}" ${style}>${name}</div>`
  })
  const lines = c.orbits.map((o) => `<span class="orbit ${o.edge ? 'edge' : ''}" style="${box(o.tag)}">${o.edge ? `the edge, turn ${o.turn}` : `turn ${o.turn}`}</span>`)
  const crates = c.home.map((f) => `<i class="crate" style="${box(round(f.x, f.y, f.r))}" data-tip="${f.of ? `The delivery from ${f.of}` : 'What you sent'} is on its way. It reaches Earth on turn ${f.turn}: ${steps(f.steps)} better."></i>`)
  return [...lines, ...worlds, ...crates].join('') + (c.ship ? `<button type="button" tabindex="-1" class="at you" data-view="ship" data-tip="Your ship. Click to go back to it." aria-label="Your ship" style="${box(c.ship)}"></button>` : '')
}

/** One line over the ship: why the flight stopped, or what you see from the window. Over the map: what you can do there. */
export function strip(v: View, why: string, flying: boolean, shot: Shot = 'ship'): string {
  const to = v.places[v.visited.length], goal = v.flight?.world?.name ?? (v.stop?.next && v.stop.route !== null ? v.stop.next.worlds[v.stop.route].name : 'The edge')
  if (flying && !v.over) return `<b>${goal} in ${turns(Math.max(0, (to?.turn ?? v.turn) - v.turn))}</b>`
  if (v.over) return shot === 'ship' ? '' : '<b>This is how far you came.</b> <i>You landed on the worlds with the bright names.</i>'
  if (shot === 'all') return `<b>The whole system.</b> <i>The number on a line is the turn on which you get there.${v.stop?.next && v.places.some((p, i) => p.kind === 'world' && i > v.stop!.number + 1) ? ' Nobody has seen the dark worlds yet.' : ''}</i>`
  if (shot === 'flight' && v.stop?.next) return v.stop.route === null ? `<b>Where next?</b> <i>Both worlds are ${turns(to.turn - v.turn)} away.</i>` : `<b>To ${goal}.</b> <i>You land on turn ${to.turn}.</i>`
  const line = shipLine(v), [ship, more = ''] = line.split(/(?<=:) /)
  if (line) return `<b>${ship}</b> ${more}`
  const gone = lostNow(v) // a chair that is empty now is more than what you see from the window
  if (v.stop) return `<b>${v.stop.number ? `You land on ${v.stop.world.name}.` : 'You leave Earth.'}</b> ${gone.length ? `<span class="bad">On Earth ${gone.length > 2 ? `${gone.length} more children` : list(gone)} ${gone.length === 1 ? 'is' : 'are'} missing.</span>` : `<i>${sight(v)}</i>`}`
  const bad = /not enough|runs out|starved|teacher|last moment/.test(why)
  return why ? `<span class="${bad ? 'bad' : 'good'}">${bad ? '<span aria-hidden="true">!</span> ' : ''}${cap(why)}.</span>` : ''
}

/** Buttons on top of the drawing, so that every room can be reached by mouse, by key and by a screen reader. The arrow keys move between them, so Tab stops here only once. */
export function hexes(s: Session, place: (q: number, r: number) => { x: number; y: number; size: number }, open: string | null, cursor: string | null, grow = freeToGrow(s)): string {
  if (s.view.over) return '' // nobody builds any more
  const v = s.view, free = grow && s.room.outside !== null ? s.rim() : [], keys = [...v.hexes, ...free].map((h) => `${h.q},${h.r}`), stop = cursor && keys.includes(cursor) ? cursor : keys[0]
  const at = (q: number, r: number, name: string, kind: string, inner: string) => {
    const p = place(q, r), w = p.size * Math.sqrt(3) * 0.97, h = p.size * 2 * 0.766 * 0.97, key = `${q},${r}`
    return `<button type="button" class="hex ${kind} ${open?.split(' ')[0] === key ? 'open' : ''}" data-hex="${key}" data-tip="${key}" tabindex="${key === stop ? 0 : -1}" aria-label="${name}" style="left:${(p.x - w / 2).toFixed(1)}px;top:${(p.y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px">${inner}</button>`
  }
  const label = (h: View['hexes'][number]): [string, string] => {
    if (h.job) return ['', `turn ${h.job.done}`]
    if (!h.module) return [`quiet ${poor(s)}`, freeToGrow(s) ? '<b>+</b>' : 'Empty']
    if (h.dark) return ['bad', '✕<u> dark</u>']
    if (CREWED.includes(h.module) && !h.crew) return ['bad', '✕<u> no crew</u>']
    if (CREWED.includes(h.module) && !h.works) return ['', 'soon']
    return ['', h.module === 'farm' ? `+${N.farm} ${icon('food')}` : h.module === 'reactor' ? `+${N.reactor} ${icon('energy')}` : h.module === 'homes' ? `${h.beds} beds` : cap(MODULE[h.module])] // the last three make nothing, so they say their name
  }
  return v.hexes.map((h) => {
    const [kind, text] = label(h), name = h.job ? `${cap(MODULE[h.job.what])}, ready on turn ${h.job.done}` : h.module ? `${cap(MODULE[h.module])}${CREWED.includes(h.module) ? (h.crew ? ', with a crew' : ', no crew') : ''}` : 'Empty room: click to build'
    return at(h.q, h.r, name, `full ${!h.module && !h.job ? 'empty' : ''}`, `<span class="lab ${kind} ${h.module && text === cap(MODULE[h.module]) ? 'named' : ''}" aria-hidden="true">${text}</span>`)
  }).join('') + (v.extra ? at(v.extra.q, v.extra.r, `${cap(MODULE[v.extra.what])}, ready on turn ${v.extra.done}`, 'full', `<span class="lab" aria-hidden="true">turn ${v.extra.done}</span>`) : '') +
    free.filter((p) => !v.extra || p.q !== v.extra.q || p.r !== v.extra.r).map((p) => at(p.q, p.r, 'Make the ship bigger here', `rim ${poor(s)}`, '<span class="plus" aria-hidden="true">+</span>')).join('')
}
/** A + stands on every free place while nobody is building. It is pale as long as you cannot pay for a room, and the hint says what one costs. */
export const freeToGrow = (s: Session) => !s.view.over && !working(s.view) && (s.room.inside !== null || s.room.outside !== null)
const poor = (s: Session) => (s.can.build ? '' : 'poor')
/** What a room costs here, against what you have. */
const outsidePrice = (s: Session, q: number, r: number) => { const all = s.options(q, r), cost = (hull: boolean) => Math.min(...all.filter((o) => (o.what === 'hull') === hull).map((o) => o.cost)); return all.length ? `An empty room costs ${cost(true)} materials, and one with something in it ${cost(false)}. You have ${s.view.stores.materials}.` : '' }
const roomPrice = (s: Session, cost: number | null) => (cost === null ? '' : `It costs ${cost} materials, and you have ${s.view.stores.materials}.`)

// ------------------------------------------------------------------------------------------------ the right: five questions at every world
export type Step = 'offer' | 'load' | 'stay' | 'home' | 'next'
/** These are answered with one click, so the page may go on by itself. The others take several clicks, and stay. */
export const ONE_CLICK: Step[] = ['offer']
/** What the page keeps between two clicks. stay: how many crews you think about leaving here. */
export interface Ui { step: Step | null; menu: string | null; stay: number | null }
/** done: nothing is left to do there. idle: and nothing was done either, so it gets no ✓. must: the ship may not leave before. no: why this question does not exist here. */
export interface StepView { id: Step; name: string; sign: IconName; done: boolean; idle: boolean; must: boolean; no: string }
/** Always the same five in the same order, so that a number always opens the same one. */
export function stepsOf(s: Session): StepView[] {
  const v = s.view, st = v.stop
  if (!st) return []
  const earth = !st.number, here = st.colony ? v.colonies[st.colony - 1] : null, settled = !!here && (here.left > 0 || here.state === 'strong') // somebody who lived here already may still need your people
  const step = (id: Step, name: string, sign: IconName, done: boolean, must = false, no = '', idle = false): StepView => ({ id, name, sign, done: done || !!no, idle, must: must && !no, no })
  return [
    step('offer', 'Offer', 'letter', !st.offer?.asks, !!st.offer?.asks, st.offer ? '' : st.number > 1 ? 'This world offers nothing' : 'Offers begin on the second world'),
    step('load', 'Load', 'materials', !st.loads || v.stored >= v.capacity),
    step('stay', 'Stay', 'crews', settled || v.crews <= N.mustStay, false, earth ? 'From the first world on' : '', !settled),
    step('home', 'Send', 'container', !!st.send.hold && !!st.send.container && !v.colonies.some((c) => !c.help || (!c.ask.problem && !c.ask.hurried)), false, earth ? 'From the first world on' : '', !st.send.given),
    step('next', 'Next', 'worlds', st.route !== null, !!st.next && st.route === null, st.next ? '' : 'This is the last world'),
  ]
}
/** What has to be answered before the ship can leave. */
export const missing = (s: Session): Step[] => stepsOf(s).filter((x) => x.must && !x.done).map((x) => x.id)
/** A child will be lost when you land, and something that you can send from here, or ask for, could still help. */
function saves(s: Session): boolean {
  const v = s.view, less = (command: string) => { const x = s.after(command); return typeof x !== 'string' && x.home.ahead.lost < v.home.ahead.lost }
  return !!v.stop?.number && v.home.ahead.lost > 0 && ['home hold', 'home container', ...v.colonies.filter((c) => !c.ask.problem).map((c) => `ask ${c.id}`)].some(less)
}
/** From where the next container can leave: from here, from the next world, or from nowhere any more. */
export const leaves = (v: View) => (v.stop?.number && !v.stop.send.given ? 'this world' : (v.stop ? !v.stop.last : v.flight?.world) ? 'the next world' : '')
/** Where the bright button leads: through every question that the player has not seen yet, as long as one has to be answered. After that it flies. A choice that is open and has to be made comes first. On the last world nothing has to be picked, so there every question comes once. */
export function leads(s: Session, open: Step | null): Step | null {
  const must = missing(s)
  if (open && must.includes(open)) return open
  const save = open !== 'home' && !s.looked.has('home') && saves(s) ? 'home' : null
  if (!must.length && s.view.stop?.next) return save
  return stepsOf(s).find((x) => !x.no && x.id !== open && (x.must || (!x.done && !s.looked.has(x.id))))?.id ?? save
}
/** The question to show: the one the player opened, or the first one that is not done. */
export function openStep(s: Session, chosen: Step | null): Step | null {
  const all = stepsOf(s).filter((x) => !x.no)
  return (all.find((x) => x.id === chosen) ?? all.find((x) => !x.done) ?? all.at(-1))?.id ?? null
}

const landing = (v: View) => (v.home.ahead.turn)
const mark = (x: boolean | null, i: number): Mark => (x === null ? 'unknown' : !x ? 'good' : TRAITS[i] === 'air' ? 'dome' : 'bad')
const signOf = (m: Mark) => `<b class="${m}" role="img" aria-label="${SIGN[m][1]}">${SIGN[m][0]}</b>`
/** The five things that count for people, in a row. A gold word is one that Earth looks for. */
export function traits(v: View, x: readonly (boolean | null)[]): string {
  const wants = N.needs[v.need].wants
  return `<div class="traits">${TRAITS.map((t, i) => `<span class="${wants.includes(i) ? 'wants' : ''}" data-tip="trait ${i} ${mark(x[i], i)}">${icon(t)}${signOf(mark(x[i], i))}<small>${t}</small></span>`).join('')}</div>`
}
const gains = (x: readonly Gain[]) => x.map((g) => `<span class="${g.good ? 'fine' : 'pay'}">${g.side === 'nothing' ? '' : `${icon(g.side === 'supplies' ? 'materials' : g.side)} `}${g.text}</span>`).join('')

function offerStep(s: Session): [string, string] {
  const v = s.view, o = v.stop!.offer!, w = OFFER[o.what]
  const pick = (a: 'yes' | 'no') => button(`offer ${a}`, `<b>${w[a].label}</b>${gains(offerGains(v, a))}${o[a] && !o.answer ? `<small class="bad">${o[a]}</small>` : ''}`, `class="answer ${o.answer === a ? 'on' : ''}" ${o.answer || o[a] ? 'disabled' : ''} aria-pressed="${o.answer === a}"`)
  return [picture('main', `offer:${o.what}`), `<h2>${w.name}</h2><p>${w.story}</p><div class="pair">${pick('yes')}${pick('no')}</div><p class="why">${offerNow(v)} ${takeBack(s, 'offer')}</p>`]
}

/** The ground of the world where you are. */
const land = (v: View, inner = '') => { const { ground, day, fog } = lookOf(v.seed, v.stop!.world.name, v.visited[v.stop!.number].traits); return picture('main', `land:${ground}`, { tone: day, fog }, 'land', inner) }
type Need = 'food' | 'energy'
/** What is still missing to arrive with food and energy. It asks only for what this world still has, and for food first: hunger kills, and the dark does not. Dark farms make no food, so without energy also the food can end. */
function until(v: View): string {
  const all = Math.min(v.stop!.loads * N.load, v.capacity - v.stored), miss = (x: Need) => Math.max(0, -v.low[x]), want = (x: Need) => Math.ceil(miss(x) / N.load) * N.load
  return (['food', 'energy'] as const).map((x) => {
    const soon = v.short[x] !== null && v.short[x]! < landing(v), can = x === 'food' ? all : all - want('food')
    const text = miss(x) ? `${cap(x)} ${lasts(v, x).replace(/^not/, 'is not') || 'is short'}${all <= 0 ? `, and ${arrival(v)}` : can <= 0 ? ', but food is more urgent' : want(x) <= can ? `: take ${want(x)} more` : ': take all that you can get'}` : soon ? x === 'food' ? 'Enough food, but only if the farms have light' : 'Enough energy, but only if nobody starves' : `Enough ${x} until turn ${landing(v)}`
    return `<li class="${miss(x) || soon ? 'bad' : 'fine'}">${icon(x)} <span aria-hidden="true">${miss(x) || soon ? '✕' : '✓'}</span> ${text}</li>`
  }).join('')
}
function loadStep(s: Session): [string, string] {
  const v = s.view, st = v.stop!, free = v.capacity - v.stored, full = free <= 0, take = st.loads > 0 && !full, pack = take ? s.packing() : [], part = Math.min(N.load, free), sum = (x: Store) => pack.reduce((n, y, i) => n + (y === x ? Math.min(N.load, free - N.load * i) : 0), 0)
  const crates = `<p class="crates" role="img" aria-label="${supplies(st.loads)} left">${Array.from({ length: st.allLoads }, (_, i) => `<i class="${i < st.loads ? '' : 'gone'}">${icon('materials')}</i>`).join('')}</p>`
  return [land(v, crates), `<h2>Take supplies <small>${st.loads ? `${st.loads} of ${st.allLoads} left` : 'nothing is left'}</small></h2><ul class="until">${until(v)}</ul>
    <div class="three">${STORES.map((x) => button(`load ${x}`, `${icon(x)}<b>+${take ? part : N.load}</b><small>${x}</small>`, `class="take" ${take ? '' : 'disabled'}`)).join('')}</div>
    <button type="button" class="wide" data-go="pack" ${take ? '' : 'disabled'}><b>Pack for me</b><small>${take ? STORES.filter((x) => pack.includes(x)).map((x) => `+${sum(x)} ${x}`).join(', ') : full ? 'The storage is full' : 'Nothing is left'}</small></button>
    <p class="why">${full && st.loads ? 'The storage is full. Every new room brings more space.' : `Your storage has ${count(v.capacity - v.stored, 'free place')}.`} ${takeBack(s, 'load')}</p>`]
}

/** How many crews make a strong colony here, if you can spare them. */
export function wiseStay(v: View): number {
  const here = v.stop!.colony ? v.colonies[v.stop!.colony - 1] : null, most = v.crews - N.mustStay
  return Math.max(1, Math.min(most, v.stop!.deadly + 2 - (here?.natives ?? 0) - (here?.left ?? 0)))
}
function stayStep(s: Session, ui: Ui): [string, string] {
  const v = s.view, st = v.stop!, here = st.colony ? v.colonies[st.colony - 1] : null, most = v.crews - N.mustStay, closed = !!here && (!!here.sent || here.helped), settled = (here?.left ?? 0) + (here?.natives ?? 0)
  const n = Math.max(1, Math.min(most, ui.stay ?? wiseStay(v))), can = most > 0 && !closed, tried = can && (!here || ui.stay !== null) ? s.after(`leave ${n}`) : v, plan = typeof tried === 'string' ? v : tried // with people here already, more of them are a new idea, and only that idea is shown
  const c = plan.colonies.find((x) => x.here), all = settled + (plan === v ? 0 : n), alive = c?.alive ?? 0
  const figures = Array.from({ length: Math.min(all, 9) }, (_, i) => person(i + st.number * 3, `${i >= alive ? 'dies' : ''} ${i < settled ? '' : 'plan'}`, `--row:${i % 2}`)).join('')
  const facts = !c ? '' : (() => {
    const lose = v.hexes.filter((h) => h.crew && !plan.hexes.find((x) => x.q === h.q && x.r === h.r)?.crew).map((h) => h.module!), points = plan.sides.worlds.count - v.sides.worlds.count, sends = N.sends[c.state === 'struggling' ? 'struggling' : c.wanted ? 'wanted' : 'strong']
    const li = (sign: IconName, text: string) => `<li>${icon(sign)}<span>${text}</span></li>`
    return `<ul class="facts">${li('worlds', `<b class="${c.state === 'strong' ? 'fine' : c.state === 'dead' ? 'bad' : 'pay'}">${c.state === 'strong' ? 'A strong colony' : c.state === 'struggling' ? 'A struggling colony' : 'Nobody would live'}</b>${points ? `, ${sign(points)} ${Math.abs(points) === 1 ? 'point' : 'points'}` : ''}`)}
      ${c.state === 'dead' ? '' : li('class', c.sent ? 'They have sent their delivery' : c.readyAt !== null ? `At world ${c.readyAt} they can send Earth ${steps(sends)}` : `They will not be ready before the edge. If you hurry them, they send ${steps(c.ask.steps)}`)}${li('ship', `${plan === v ? crewsDo(plan.crews, 'is', 'are') : crewsDo(plan.crews, 'stays', 'stay')} aboard${lose.length ? `. <b class="pay">${emptied(v, lose)}</b>` : ''}`)}</ul>`
  })()
  const stepper = !can ? '' : `<div class="stepper"><button type="button" id="stay-less" data-stay="${n - 1}" aria-label="One crew less" ${n > 1 ? '' : 'disabled'}>−</button><p><b>${n}</b><small>${people(n)} people</small></p><button type="button" id="stay-more" data-stay="${n + 1}" aria-label="One crew more" ${n < most ? '' : 'disabled'}>+</button>
      ${button(`leave ${n}`, `Leave ${here ? count(n, 'more crew') : `${crews(n)} here`}`, 'class="leave"')}</div>`
  return [land(v, `<div class="figures" aria-hidden="true">${figures}</div>`), `<h2>Who stays here for good?</h2>${traits(v, st.world.traits)}<p class="why">${dangerLine(st.world.traits)}${st.world.wanted ? ' <b class="good">Earth looks for such a world.</b>' : ''}</p>
    ${here ? `<p><b>${here.alive ? crewsDo(here.alive, 'lives', 'live') : 'Nobody lives'} here.</b> ${takeBack(s, 'leave')}</p>` : ''}${stepper}${facts}${closed ? '<p class="why">They have sent something already, or you have helped them, so nobody can join them.</p>' : most < 1 ? `<p class="why">At least ${crews(N.mustStay)} must stay aboard.</p>` : ''}`]
}

/** Something about it cannot wait: it was the last thing you did, its delivery is ready, or it needs help that you can give. */
const pressing = (s: Session, c: ColonyView) => [`ask ${c.id}`, `help ${c.id}`].some((x) => takeBack(s, x)) || (c.state !== 'dead' && ((!c.ask.problem && !c.ask.hurried) || !c.help))
/** One colony, and what you can do for it or ask of it, from wherever you are. */
function colonyCard(s: Session, c: ColonyView, open: boolean): string {
  const v = s.view, a = c.ask, w = askWords(v, c), dead = c.state === 'dead', id = c.id, back = [`ask ${id}`, `help ${id}`].map((x) => takeBack(s, x)).join('')
  const asks = a.problem || dead ? '' : button(`ask ${id}`, `<b>${a.hurried ? 'Hurry them' : 'Ask them'}: ${w.gain}</b><small class="${w.bad ? 'pay' : 'fine'}">${w.cost}</small>`, `class="tall ${a.hurried ? 'hurry' : 'ready'}"`)
  const give = (x: Store | 'container', label: string, said: string, can: boolean) => button(`help ${id} ${x}`, label, `aria-label="Send them ${said}" ${can ? '' : 'disabled'}`)
  const help = c.state !== 'struggling' ? '' : !v.stop ? (leaves(v) ? '<p class="why">From the next world you can send them a container. It makes them strong.</p>' : '') : v.stop.send.given || (c.help && c.here && v.stop.offer?.asks) ? '' : `<div class="help"><p><b>Make them strong</b><small>with this container</small></p><div class="${v.containers ? 'four' : 'three'}">${STORES.map((x) => give(x, `${icon(x)} −${N.container}`, `${N.container} ${x}`, v.stores[x] >= N.container)).join('')}${v.containers ? give('container', `${icon('container')} −1`, 'a sealed container', true) : ''}</div></div>`
  const note = colonyNote(c), more = `${asks || (a.problem && c.here && !c.sent && !dead ? `<p class="why">${a.problem}</p>` : '')}${help}${back}`
  const head = `${dead ? '' : face(writerOf(v, c.name), 'small')}<h3>${c.name} <small>${dead ? '' : `${crews(c.alive)}, <b class="${c.state === 'strong' ? 'fine' : 'pay'}">${STATE[c.state]}</b>`}</small><small class="line ${note.now ? 'fine' : ''}">${note.text}</small></h3>`
  return more ? `<details class="colony ${c.state}" id="colony-${id}" name="colony" data-keep="colony-${id}" ${open ? 'open' : ''}><summary>${head}</summary>${more}</details>` : `<div class="colony ${c.state}" id="colony-${id}">${head}</div>`
}
/** In the order of this turn, so that nothing moves while you decide. One card is open: the one where you did something last, or else the first one that cannot wait. At a world, or when children will be lost, it is whoever can still help. */
function colonies(s: Session): string {
  const v = s.view, list = s.order.flatMap((id) => v.colonies.find((c) => c.id === id) ?? []), last = /^(ask|help) (\d+)/.exec(s.last)?.[2]
  const open = list.find((c) => String(c.id) === last) ?? list.find((c) => pressing(s, c)) ?? (v.stop || v.home.ahead.lost > 0 ? list.find((c) => c.state !== 'dead' && !c.ask.problem) : null)
  const over = (c: ColonyView) => c !== open && s.settled.has(c.id) && settled(c), names = (of: ColonyView['state'], text: string) => { const x = list.filter((c) => over(c) && c.state === of).map((c) => c.name); return x.length ? `<p class="why"><b class="${of === 'strong' ? 'fine' : of === 'dead' ? '' : 'pay'}">${cap(of === 'dead' ? 'Gone' : of)}:</b> ${x.join(', ')}. ${text}</p>` : '' }
  return list.filter((c) => !over(c)).map((c) => colonyCard(s, c, c === open)).join('') + names('strong', 'They have sent their delivery.') + names('struggling', `They have sent their delivery.${leaves(v) ? ' A container would make them strong.' : ''}`) + names('dead', 'Nobody lives there any more.')
}
function homeStep(s: Session): [string, string] {
  const v = s.view, st = v.stop!, store = N.needs[v.need].store, by = better(N.containerSteps, st.send.counts, ` on turn ${v.turn + v.travel}`)
  const send = (from: 'hold' | 'container', name: string, sign: IconName) => { const no = st.send[from]; return button(`home ${from}`, `${icon(sign)}<span><b>${name}</b><small class="${!no && !st.send.counts ? 'pay' : ''}">${no && !st.send.given ? no : by}</small></span>`, `class="send" ${no ? 'disabled' : ''}`) }
  return [picture('main', 'planet', { look: lookOf(v.seed, 'Earth', []), back: 1, radius: 1.5, at: [0.5, -0.3], pod: true }, v.colonies.length > 2 ? 'low long' : 'low'), `<h2>Who gets your container?</h2>
    ${st.send.given ? `<p><b class="fine">✓ It is on its way to ${st.send.given}.</b> ${st.last ? 'No other one can leave before the edge.' : 'The next one can leave from the next world.'} ${st.send.given === 'Earth' ? takeBack(s, 'home') : ''}</p>` : `<div class="list">${send('hold', `Earth: ${N.container} of your ${store}`, store)}${v.containers ? send('container', `Earth: ${v.containers === 1 ? 'your sealed container' : `one of your ${containers(v.containers)}`}`, 'container') : ''}</div>`}
    ${v.colonies.length ? `<h3>Your people on other worlds</h3>${colonies(s)}` : `<p class="why">One container can leave from each world. People you leave on a world can send Earth something too, up to ${steps(N.sends.wanted)} better, but only once.</p>`}`]
}

/** The next two worlds side by side: the same row says the same thing about both. */
function nextStep(s: Session): [string, string] {
  const v = s.view, st = v.stop!, next = st.next!, wants = N.needs[v.need].wants
  const world = (w: Glimpse, i: number) => button(`route ${i ? 'right' : 'left'}`, `${picture(`next-${st.number}-${i}`, 'planet', { look: lookOf(v.seed, w.name, w.traits), back: 1, radius: 0.76 }, 'planet')}<span class="words"><b class="name">${w.name}</b><span class="marks">${w.traits.map((x, j) => signOf(mark(x, j))).join('')}</span>${w.offer ? `<small class="offer">${OFFER[w.offer].far}</small>` : ''}${w.wanted ? `<small class="good">Earth looks for this one</small>` : ''}</span>`, `class="world ${st.route === i ? 'on' : ''}" aria-pressed="${st.route === i}"`)
  const middle = `<div class="middle"><small>Turn ${next.turn}</small>${TRAITS.map((t, i) => `<span class="${wants.includes(i) ? 'wants' : ''}" data-tip="trait ${i} unknown">${icon(t)}${t}</span>`).join('')}</div>`
  const bonus = `<div class="bonus"><h3>Your bonus <small>${st.turned ? 'changed here' : 'you may change it once here'}</small></h3><div class="three">${CARDS.map((c) => button(`focus ${c}`, `<b>${CARD[c].name}</b><small>${CARD[c].short}</small>`, `class="${v.focus === c ? 'on' : ''}" aria-pressed="${v.focus === c}" data-tip="bonus ${c}" ${st.turned || v.focus === c ? 'disabled' : ''}`)).join('')}</div>${takeBack(s, 'focus') ? `<p class="why">${takeBack(s, 'focus')}</p>` : ''}</div>`
  const blind = next.worlds.every((w) => w.traits.every((x) => x === null)), scope = v.hexes.some((h) => h.module === 'telescope')
  const offers = next.worlds.some((w) => w.offer), hint = !blind ? `${icon('class')} Earth looks for ${NEED[v.need].looks}.` : `${scope ? 'Your telescope was dark when you landed.' : `Without a telescope you see ${offers ? 'only what they offer' : 'nothing of these worlds'}.`}${st.turned || v.focus === 'scout' ? '' : ` “${CARD.scout.name}” would show ${CARD.scout.short.replace(' more', '')} of each.`}`
  return ['', `<h2>Where next?</h2><div class="worlds">${world(next.worlds[0], 0)}${middle}${world(next.worlds[1], 1)}</div><p class="why hint">${hint}</p>${bonus}`]
}

const STEP: Record<Step, (s: Session, ui: Ui) => [string, string]> = { offer: offerStep, load: loadStep, stay: stayStep, home: homeStep, next: nextStep }
const MARK = { gone: ['–', 'not here'], done: ['✓', 'done'], must: ['●', 'needed before you fly'], open: ['', 'if you like'] }
/** The five numbered questions keep their place, and what one of them opens stands below: nothing moves under the mouse. */
export function now(s: Session, ui: Ui): string {
  if (s.view.over) return lookBack(s)
  const v = s.view, st = v.stop, menu = ui.menu ? menuOf(s, ui.menu) : null
  if (!st) return `${menu ? `<p class="steps flight">${v.flight?.world ? `On the way to ${v.flight.world.name}` : 'On the way to the edge'}. You ${v.flight?.world ? 'land' : 'are there'} on turn ${v.flight?.turn ?? v.turn}</p>${menu[0]}` : ahead(v)}<div id="body" data-for="${menu ? 'menu' : 'flight'}" data-of="${ui.menu ?? 'flight'}">${menu ? menu[1] : inFlight(s)}</div>`
  const all = stepsOf(s), here = menu ? null : all.find((x) => x.id === ui.step && !x.no) ?? null, tab = here ?? all.find((x) => !x.no), [art, body] = menu ?? (here ? STEP[here.id](s, ui) : ['', ''])
  const tabs = all.map((x, i) => {
    const state = x.no ? 'gone' : x.must && !x.done ? 'must' : x.done && !x.idle ? 'done' : 'open', [sign, said] = MARK[state]
    return `<button type="button" role="tab" id="step-${x.id}" class="${state}" data-step="${x.id}" aria-selected="${x === here}" ${here ? 'aria-controls="body"' : ''} tabindex="${x === tab ? 0 : -1}" ${x.no ? `disabled data-tip="${x.no}"` : ''}>${icon(x.sign)}<span><kbd>${i + 1}</kbd>${x.name}</span><i class="mark" role="img" aria-label="${said}">${sign}</i></button>`
  }).join('')
  return `<div class="steps" role="tablist" aria-label="Questions at this world">${tabs}</div>${art}<div id="body" ${here ? `role="tabpanel" aria-labelledby="step-${here.id}"` : ''} data-for="${here?.id ?? 'menu'}" data-of="${ui.menu ?? here?.id}">${body}</div>`
}

/** After the end: the whole way once more, stop by stop, and what you flew past. */
function lookBack(s: Session): string {
  const v = s.view, past = s.passed.flatMap((w) => (w ? [w.name] : [])), says = { strong: 'fine', struggling: 'pay', dead: 'bad' }
  const line = (stop: number) => {
    const c = v.colonies.find((x) => x.stop === stop)
    return !stop ? `${v.home.children} of ${N.children} children are at school` : !c ? 'nobody stayed' : `<span class="${says[c.state]}">${STATE[c.state]}</span>${c.alive ? `, ${people(c.alive)} people live there` : ''}`
  }
  return `${picture('main', 'end', { y: 0.45 }, 'low', `<div class="title"><h2>Your way</h2><p>${turns(v.turn)}, ${v.over === 'lost' ? 'and nobody is left aboard' : 'from Earth to the edge'}</p></div>`)}<div id="body" data-for="back" data-of="back">
    <ol class="coming way">${v.visited.map((w, i) => `<li><b>${v.places[i].turn}</b> <span>${w.name}: ${line(i)}</span></li>`).join('')}${v.over === 'lost' ? '' : `<li><b>${v.turn}</b> <span>The edge: ${people(v.crews)} people fly on</span></li>`}</ol>
    ${past.length ? `<p class="why">You flew past ${list(past)}. If you take the same worlds again, you can land there.</p>` : ''}</div>`
}

/** The next world, as far as you can see it. */
function ahead(v: View): string {
  const w = v.flight?.world
  const low = v.colonies.length ? 'low' : '' // people on other worlds need the room
  return w ? picture('main', 'planet', { look: lookOf(v.seed, w.name, w.traits), back: 1, radius: 0.86, at: [low ? -0.9 : -0.4, -0.02] }, low, `<div class="title"><h2>${w.name}</h2><p>You land on turn ${v.flight!.turn}</p></div>`)
    : picture('main', 'end', { y: 0.45 }, low, `<div class="title"><h2>The edge</h2><p>The last flight, until turn ${v.flight?.turn ?? v.turn}</p></div>`)
}
/** What a container may turn into. */
const unpack = (v: View) => { const free = v.capacity - v.stored, part = free > 0 ? Math.min(N.container, free) : N.container; return `<div class="three">${STORES.map((x) => button(`open ${x}`, `${icon(x)} <b>+${part}</b>`, `aria-label="Open it for ${part} ${x}" ${free > 0 ? '' : 'disabled'}`)).join('')}</div>${part < N.container ? `<p class="pay">Only ${part} of ${N.container} fit. The rest would be lost.</p>` : ''}` }
/** What your people are building. */
const working = (v: View) => v.hexes.find((h) => h.job)?.job ?? v.extra
/** What this turn of a flight lets you do. A line that is done stays where it was, with a ✓, so that nothing below it moves. */
function possible(s: Session): string {
  const v = s.view, busy = working(v), li = (text: string, done = false) => `<li class="${done ? 'did' : ''}">${done ? '<b class="fine">✓</b> ' : ''}${text}</li>`
  return [...s.could.keys()].map((what) => {
    if (what === 'build') return busy ? li(`${cap(MODULE[busy.what])}: ready on turn ${busy.done}. ${takeBack(s, 'build')}`, true) : s.can.build ? li(`Your people can build: click a <b>+</b> on the ship, or press ${kbd('ship')}`) : ''
    if (what === 'staff') return s.can.staff ? li('A room has no crew. Click it.') : li(`The room has a crew. ${takeBack(s, 'crew')}`, true)
    return v.containers ? li(`Open a container${leaves(v) ? ', or keep it for Earth or a colony' : ''}: ${unpack(v)}${takeBack(s, 'open')}`) : li(`The container is open. ${takeBack(s, 'open')}`, true)
  }).join('')
}
function inFlight(s: Session): string {
  const v = s.view, short = shortage(v), w = v.flight?.world, can = possible(s), cost = s.room.inside ?? s.room.outside, wait = !s.can.build && !working(v) && cost !== null && !s.could.has('build') ? `<p class="why">A new room with something in it costs ${cost} materials, and you have ${v.stores.materials}.</p>` : '', next = v.coming.filter((c) => ['job', 'born', 'thanks'].includes(c.what)) // the landing stands above, and what flies home on the left
  return `${w ? `${traits(v, w.traits)}${w.offer ? `<p class="why"><b class="good">${OFFER[w.offer].name}.</b> ${OFFER[w.offer].far.replace(/^[^:]*: /, '').replace(/^./, (x) => x.toUpperCase())}.</p>` : ''}` : '<p>After this flight the children are counted one last time.</p>'}
    ${short ? `<p class="bad">${short}</p>` : ''}${can ? `<h3>You can do this now</h3><ul class="can">${can}</ul>` : ''}${wait || (can ? '' : `<p class="why">${short ? 'You cannot build now, but you can move a crew: click a room.' : 'Nothing new on the ship.'}</p>`)}${v.colonies.length ? `<h3>Your people on other worlds</h3>${colonies(s)}` : ''}
    ${next.length ? `<h3>Coming up</h3><ol class="coming">${next.map((c) => `<li><b>${c.turn}</b> ${comingText(c)}</li>`).join('')}</ol>` : ''}`
}

/** What you would leave behind if you flew now. It stops nobody, it only says it. */
function leaving(s: Session): string {
  const v = s.view, st = v.stop
  if (!st) return ''
  const out = [st.loads > 0 && v.stored < v.capacity && supplies(st.loads), st.number > 0 && (!st.send.hold || !st.send.container || v.colonies.some((c) => !c.help)) && 'your container', v.colonies.some((c) => !c.ask.problem && !c.ask.hurried) && 'a delivery that is ready'].filter(Boolean) as string[], short = shortage(v)
  return [short && `<b class="bad">${short}</b>`, out.length && `Not used: ${out.join(', ')}.`].filter(Boolean).join(' ')
}
const LEADS: Record<Step, string> = { offer: 'the offer', load: 'supplies', stay: 'who stays here?', home: 'your container', next: 'pick a world' }
const ABOVE: Record<Step, string> = { offer: 'Answer the offer', load: '', stay: '', home: '', next: 'Pick a world' }
/** The next step stands in the corner, and never moves. It is bright, but not if its choice is open already: then the choice comes first. */
export function bottom(s: Session, flying: boolean, ui: Ui): string {
  if (s.view.over) return `<button type="button" id="fly" class="main" data-go="result">To the result ${kbd('next')}</button>`
  const v = s.view, to = v.stop?.next && v.stop.route !== null ? v.stop.next.worlds[v.stop.route].name : v.flight?.world?.name, next = v.stop ? leads(s, ui.menu ? null : ui.step) : null, above = !!next && next === ui.step && !ui.menu, stuck = missing(s).length > 0
  const text = s.note ? s.note : flying ? 'Any key makes it faster. Esc stops it.' : ui.menu || stuck || next ? '' : leaving(s) // only when the bright button would really fly: before that it leads to these questions anyway
  return `<p class="note ${s.note ? 'bad' : ''}" role="status">${s.note ? '<span aria-hidden="true">!</span> ' : ''}${text}</p>
    <div class="go"><button type="button" class="quiet" data-go="undo" data-tip="Take back your last action of this turn" ${s.canUndo && !flying ? '' : 'disabled'}>Undo ${kbd('undo')}</button><button type="button" class="quiet" data-go="end" data-tip="Ends exactly one turn" ${flying || stuck ? 'disabled' : ''}>1 turn ${kbd('end')}</button></div>
    <button type="button" id="fly" class="${above && !flying ? 'above' : `main ${flying ? 'busy' : next ? 'step' : ''}`}" data-go="next">${flying ? 'Flying …' : above ? `<span aria-hidden="true">↑</span> ${ABOVE[next]}` : `${next ? `Next: ${LEADS[next]}` : to ? `Fly to ${to}` : 'Fly to the edge'} ${kbd('next')}`}</button>`
}

// ------------------------------------------------------------------------------------------------ the right: a room, a store
const close = '<button type="button" class="close quiet" data-go="close">Back <kbd>Esc</kbd></button>'
const LOUD: (Module | 'hull')[] = ['reactor', 'workshop']
/** The rooms that can be built: a picture, the price, what it brings, and what it uses. The whole note is a hint. */
function optionList(v: View, key: string, all: Option[]): string {
  return `<div class="options">${all.map((o) => {
    const beds = o.beds || o.what === 'homes' ? `<span class="${o.beds > 0 ? 'fine' : 'bad'}">${o.beds > 0 ? '+' : o.beds ? '−' : ''}${Math.abs(o.beds)} ${Math.abs(o.beds) === 1 ? 'bed' : 'beds'}${o.beds < 0 && LOUD.includes(o.what) ? ', it is loud' : ''}</span>` : '', gain = ONCE.includes(o.what) && v.hexes.some((h) => h.module === o.what || h.job?.what === o.what) ? 'one is enough' : MODULE_GAIN[o.what], uses = o.what === 'hull' ? 0 : N.uses[o.what]
    return button(`build ${key} ${o.what}`, `${roomPic(roomArt(o.what, 0, 0))}<span><b>${o.what === 'hull' ? 'Empty room' : cap(MODULE[o.what])}</b><small>${[beds, gain, uses ? `−${uses} energy` : ''].filter(Boolean).join(', ')}${CREWED.includes(o.what as Module) ? `, ${icon('crews', 'needs a crew')}` : ''}</small></span><span class="cost">${icon('materials', 'materials')} <b>${o.cost}</b></span>`, `data-tip="note ${o.what}" ${o.problem ? 'disabled' : ''}`)
  }).join('')}</div>`
}
/** What the prices have in them already. */
function prices(v: View, all: Option[], outside = false): string {
  const shops = v.hexes.filter((x) => x.module === 'workshop' && x.works), off = [shops.some((x) => !x.dim) && `−${N.workshop} from your workshop`, v.focus === 'build' && `−${N.cardBuild} from the bonus “${CARD.build.name}”`].filter(Boolean).join(', ')
  const dim = shops.length && shops.every((x) => x.dim) ? ' The workshop was dark last turn, so it does not help now.' : ''
  return (off && all.some((o) => o.full > o.cost)) || dim ? `<p class="why">${off ? `Cheaper now: ${off}.${outside ? ' A room with something in it is paid in two parts, and each part gets cheaper.' : ''}` : ''}${dim}</p>` : ''
}
/** No light: at the end of this turn, or at the end of the last one, and then a workshop or a telescope is of no use now. */
const dark = (h: View['hexes'][number]) => (h.dark ? '<p class="bad">It goes dark this turn: there is not enough energy.</p>' : h.dim && (h.module === 'workshop' || h.module === 'telescope') ? `<p class="bad">It was dark last turn, so ${h.module === 'workshop' ? 'nothing is cheaper now' : 'it showed nothing new'}.</p>` : '')
/** What a click on a room or a store opens: a picture, and what you can do there. */
export function menuOf(s: Session, key: string): [string, string] {
  if (key === 'hold') return holdMenu(s)
  if (key === 'food' || key === 'energy' || key === 'crews') return ['', sumMenu(s.view, key)]
  const [at, change] = key.split(' '), [q, r] = at.split(',').map(Number), v = s.view, h = v.hexes.find((x) => x.q === q && x.r === r), all = s.options(q, r), have = `Materials aboard: ${v.stores.materials}.`
  const job = h?.job ?? (v.extra?.q === q && v.extra.r === r ? v.extra : null), shot = (art: string, cold = 0) => picture('main', `room:${art}`, { cold })
  if (job) return [shot('site'), `${close}<h2>${cap(MODULE[job.what])}</h2><p>Your people are building ${job.what === 'homes' ? 'them' : 'it'}. Ready on turn ${job.done}. ${takeBack(s, `build ${at}`)}</p>`]
  const problem = all.find((o) => o.problem?.startsWith('Your people'))?.problem ?? (all.length && all.every((o) => o.problem) ? `${have} That is not enough yet.` : '')
  const why = (text: string) => (problem ? `<p class="bad">${problem}</p>` : `<p class="why">${have} ${text}</p>`), within = why(`It takes ${turns(N.moduleTurns)}.`)
  if (!h) {
    const more = Math.ceil((v.hexes.length + 1) / N.perEngine) > Math.ceil(v.hexes.length / N.perEngine) ? ` The engines need ${N.engine} energy more.` : ''
    return ['', `${close}<h2>Make the ship bigger</h2>${why(`A room takes ${turns(N.hexTurns + N.moduleTurns)}, an empty one ${N.hexTurns}.${more}`)}${optionList(v, at, [...all.filter((o) => o.what !== 'hull'), ...all.filter((o) => o.what === 'hull')])}${prices(v, all, true)}`]
  }
  if (!h.module || (change && all.length)) return ['', `${close}<h2>${h.module ? `Change the ${MODULE[h.module]}` : 'What goes into this room?'}</h2>${within}${optionList(v, at, all)}${prices(v, all)}${h.module ? `<p class="why">The ${MODULE[h.module]} ${h.module === 'homes' ? 'are' : 'is'} gone as soon as the work starts.</p>` : ''}`]
  const crewed = CREWED.includes(h.module), spare = h.module === 'workshop' && v.hexes.some((x) => x !== h && x.module === 'workshop' && x.works && !x.dim), what = `<small>${cap(crewChange(h.module, !h.crew, h.steady && !h.dark && !(h.module === 'workshop' && h.dim), spare))}</small>`
  const crew = crewed ? `<div class="crew">${h.crew ? button(`crew ${at} off`, `<b>Take the crew off</b>${what}`, 'class="tall"') : button(`crew ${at} on`, `<b>Put a crew here</b>${what}`, `class="tall" ${v.idle ? '' : 'disabled'}`)}${h.crew || v.idle ? '' : '<p class="why">Every crew has work. Take one off another room first.</p>'}</div>` : ''
  return [shot(roomArt(h.module, q, r), h.dark ? 1 : crewed && !h.crew ? 0.7 : 0), `${close}<h2>${cap(MODULE[h.module])}</h2><p class="about">${MODULE_NOTE[h.module]}</p>${dark(h)}${crew}${all.length ? '<button type="button" class="tall" data-go="change"><b>Change it into something else</b></button>' : ''}`]
}

/** Where a number at the top comes from: the sum of one turn, line by line. */
function sums(v: View, what: 'food' | 'energy'): string {
  const works = (m: Module) => v.hexes.filter((h) => h.module === m && h.works && !h.dark).length, starts = (m: Module) => v.hexes.filter((h) => h.module === m && h.crew && !h.works).length
  const later = (m: Module, n: number) => (starts(m) ? `<p>From the next turn on ${starts(m) === 1 ? `one more ${m} works` : `${starts(m)} more ${m}s work`}: ${sign(starts(m) * n)}.</p>` : '')
  const rows: [string, number][] = what === 'food'
    ? [[`${count(works('farm'), 'farm')} with a crew, ${N.farm} each`, v.year.made.food], [`${crewsDo(v.crews, 'eats', 'eat')}, 1 each`, -v.year.used.people]]
    : [[`${count(works('reactor'), 'reactor')} with a crew, ${N.reactor} each`, v.year.made.energy], ['Rooms in use, 1 each', -v.year.used.modules], [`Engines, ${N.engine} for every ${N.perEngine} rooms`, -v.year.used.engines]]
  const room = v.capacity - v.stored, first = Math.max(0, Math.min(v.year.energy, room)), lost = what === 'energy' ? v.year.energy - room : v.year.food - (room - (v.year.energy > 0 ? first : v.year.energy)) // energy goes into the storage first
  const full = v.year[what] > 0 && lost > 0 ? `<p class="bad">The storage is full, so ${Math.min(lost, v.year[what])} of it is lost.</p>` : ''
  return `<table class="sum"><tbody>${rows.map(([t, n]) => `<tr><td>${t}</td><td>${sign(n)}</td></tr>`).join('')}</tbody><tfoot><tr><td>This turn</td><td>${sign(v.year[what])}</td></tr></tfoot></table>${full}${what === 'food' ? later('farm', N.farm) : later('reactor', N.reactor)}${what === 'food' && v.year.food > 0 && v.short.food !== null ? `<p>It ends on turn ${v.short.food} all the same, because ${v.bornAt !== null && v.bornAt <= v.short.food ? 'every new crew eats too' : 'farms go dark before that'}.</p>` : ''}`
}
/** When the next crew grows up, and if it takes the last bed: new homes may be ready by then. */
function bornNext(v: View): string {
  const job = working(v), more = job?.what === 'homes' && job.done <= v.bornAt!
  return `The next one grows up on turn ${v.bornAt}${v.crews + 1 >= v.beds && !more ? ', and then the homes are full' : ''}.`
}
export function sumMenu(v: View, what: 'food' | 'energy' | 'crews'): string {
  const free = N.freeHungry - v.log.filter((l) => l.hungry).length
  if (what === 'food') return `${close}<h2>Food: ${v.stores.food}</h2>${sums(v, 'food')}<p class="why">${free > 0 ? `${free === N.freeHungry ? 'The first' : 'You still have'} ${turns(free)} without food ${free === N.freeHungry ? 'cost nobody. Every later one costs a crew' : 'before people die'}.` : 'From now on every turn without food costs a crew.'}</p>`
  if (what === 'energy') return `${close}<h2>Energy: ${v.stores.energy}</h2>${sums(v, 'energy')}<p class="why">Reactors and empty rooms use none. Without energy rooms go dark, the workshop first and the farms last.</p>`
  const jobs = v.hexes.filter((h) => h.crew).length
  return `${close}<h2>Crews: ${v.crews}</h2><p>${people(v.crews)} people. ${jobs} ${jobs === 1 ? 'crew works' : 'crews work'} in farms, reactors and the workshop, ${v.idle ? `and ${v.idle} ${v.idle === 1 ? 'is' : 'are'} free` : 'and nobody is free'}. The other rooms need no crew.</p>
    <p>There are beds for ${v.beds}. ${noBirth(v) ? `<b>${noBirth(v)}.</b>` : `A new crew needs ${turns(birthTurns(v))}. ${bornNext(v)}`}</p><p class="why">A free crew starts in a new farm or reactor by itself. Click a room to move its crew. If you leave people on a world, those without work go first.</p>`
}
function holdMenu(s: Session): [string, string] {
  const v = s.view
  return [picture('main', 'room:bare'), `${close}<h2>Storage: ${v.capacity - v.stored} free</h2><p>Used: ${v.stored} of ${v.capacity} places. Every room brings ${N.hold}.</p>
    ${v.containers ? `<h3>Open a container: ${N.container} of one kind</h3>${unpack(v)}<p class="why">You have ${v.containers}. ${leaves(v) ? `${v.containers === 1 ? 'It' : 'One of them'} can also leave from ${leaves(v)}, for Earth or for a colony. ` : ''}${takeBack(s, 'open')}</p>` : `<p class="why">${s.last.startsWith('open') ? `The container is open. ${takeBack(s, 'open')}` : `Some offers bring a sealed container, and so do strong colonies. It holds ${N.container} food, energy or materials. You have none now.`}</p>`}
    <h3>Throw something away, to make room</h3><div class="three">${STORES.map((x) => button(`drop ${x} ${Math.min(N.load, v.stores[x])}`, `${icon(x)} <b>−${Math.min(N.load, v.stores[x])}</b>`, `aria-label="Throw away ${x}" ${v.stores[x] ? '' : 'disabled'}`)).join('')}</div>${s.last.startsWith('drop') ? `<p class="why">It is gone. ${takeBack(s, 'drop')}</p>` : ''}`]
}

// ------------------------------------------------------------------------------------------------ hints
/** What each of the five things means: when it is good, when it is bad, and as long as you do not know. */
const WHY = [
  ['Your people can breathe it.', 'Nobody can breathe it, but it kills nobody.', 'Can your people breathe it? Bad air kills nobody, because your domes keep it out.'],
  ['There is enough to drink.', 'There is nothing to drink.', 'Is there something to drink?'],
  ['Food can grow here.', 'No food can grow here.', 'Can food grow here?'],
  ['Not too hot, and not too cold.', 'Too hot, or too cold.', 'Is it too hot, or too cold?'],
  ['You are not heavier than on Earth.', 'You are much heavier than on Earth.', 'Are you much heavier there than on Earth?'],
]
/** What a hint says when the mouse rests on something, or the key focus is on it. Any other key is the text itself. */
export function tipOf(s: Session, key: string): string {
  const v = s.view, more = '<p class="why">Click it for more.</p>', [kind, a = '', b = ''] = key.split(' ')
  switch (kind) {
    case 'food': case 'energy': return `<b>${cap(kind)}: ${v.stores[kind]}${v.short[kind] === null ? '' : `, ${lasts(v, kind)}`}</b>${sums(v, kind)}${more}`
    case 'crews': return `<b>${crews(v.crews)}, ${people(v.crews)} people</b><p>${v.idle ? `${v.idle} ${v.idle === 1 ? 'has' : 'have'} no work.` : 'Everybody has work.'} ${noBirth(v) ? `${noBirth(v)}.` : `Beds for ${v.beds}. ${bornNext(v)}`}</p>${more}`
    case 'materials': {
      const { inside, outside } = s.room, busy = working(v)
      return `<b>Materials: ${v.stores.materials}</b><p>They build rooms.${inside === null ? '' : ` To fill an empty room costs ${inside} now.`}${outside === null ? '' : ` A new room outside, with something in it, costs ${outside} now. The bigger the ship is, the more it costs.`}</p>${busy ? `<p class="why">Your people build one room at a time, and they are busy until turn ${busy.done}.</p>` : ''}`
    }
    case 'hold': return `<b>Storage: ${v.stored} of ${v.capacity} used</b><p>${v.containers ? `You have ${containers(v.containers)}. Each holds ${N.container} food, energy or materials.` : `Food, energy and materials share it. Every room brings ${N.hold}.`}</p>${more}`
    case 'class': { const away = awaySeats(v).length; return `<b>${children(v.home.children)} in the class</b><p>${v.home.children < N.children ? `Lost for good: ${list(lostNames(v))}.` : 'Nobody is lost.'}${away ? ` ${cap(children(away))} ${away === 1 ? 'does' : 'do'} not come to school now, because it is too bad on Earth. They come back when it gets better.` : ''}</p>` }
    case 'step': { const i = Number(a); return `<b>${NEED[v.need].say[i]}</b><p>${N.lost[i] ? `If it is like this when you land, ${children(N.lost[i])} ${N.lost[i] === 1 ? 'is' : 'are'} lost.` : 'Nobody is lost.'}${i === N.lost.length - 1 ? ' And Earth takes a delivery itself, from the first colony that has not sent one.' : ''}</p><p class="why">Each time you leave a world, it gets ${steps(N.worse)} worse, and from world ${N.worseFrom} on ${N.worseLate}.</p>` }
    case 'side': { const x = a as Side; return `<b>${SIDE[x].name}: ${SIDE[x].count(v.sides[x].count)}</b><p>${SIDE[x].how}</p><p>${N.stars[x].map((y, i) => `${'★'.repeat(i + 1)} ${y}`).join(', ')}. ${starLine(v, x)}</p>` }
    case 'trait': { const i = Number(a), wants = N.needs[v.need].wants.includes(i); return `<b>${cap(TRAITS[i])}${b === 'unknown' ? '' : `: ${SIGN[b as Mark][1]}`}</b><p>${WHY[i][b === 'good' ? 0 : b === 'unknown' ? 2 : 1]}</p>${wants ? '<p class="good">Earth looks for worlds where this is good.</p>' : ''}` }
    case 'place': {
      const i = Number(a), p = v.places[i], c = p.colony ? v.colonies[p.colony - 1] : null
      if (p.kind === 'edge') return `<b>The edge, turn ${p.turn}</b><p>The flight ends here, and all three sides are counted.</p>`
      return `<b>${p.name ?? `World ${i}`}, turn ${p.turn}</b><p>${!i ? 'What you send there makes it better for the class.' : c ? `${dead(c) ? 'Nobody lives there any more.' : `${cap(crews(c.alive))} ${c.alive === 1 ? 'lives' : 'live'} there: ${STATE[c.state]}.`}` : v.stop?.number === i ? 'You are here.' : v.visited[i] ? 'You have been there. You have no colony there.' : p.name ? (v.stop ? 'You fly there next.' : 'You are on your way there.') : 'You do not know yet which world it will be.'}</p>`
    }
    case 'world': { // STOP-SIDE: a world on the map where you have not been
      const [stop, side] = a.split('-').map(Number), turn = v.places[stop].turn, past = s.passed[stop], w = v.stop?.next && stop === v.stop.number + 1 ? v.stop.next.worlds[side] : v.flight?.world && stop === v.visited.length && past?.side !== side ? v.flight.world : null
      if (w) return `<b>${w.name}, turn ${turn}</b><p>${sees(w.traits)}</p>${w.offer ? `<p>${OFFER[w.offer].far}</p>` : ''}${w.wanted ? '<p class="good">Earth looks for this one.</p>' : ''}`
      return past?.side === side ? `<b>${past.name}</b><p>You ${stop > v.visited.length - 1 ? 'fly' : 'flew'} past it. Nobody of yours has been there.</p>` : `<b>World ${stop}, turn ${turn}</b><p>Nobody has seen it yet. You see it when you land on the world before it.</p>`
    }
    case 'bonus': return `<b>${CARD[a as keyof typeof CARD].name}</b><p>${CARD[a as keyof typeof CARD].note}.</p>`
    case 'note': { const m = a as Module | 'hull'; return `<b>${cap(MODULE[m])}</b><p>${MODULE_NOTE[m]}</p>` }
  }
  if (!/^-?\d+,-?\d+$/.test(key)) return key
  const [q, r] = key.split(',').map(Number), h = v.hexes.find((x) => x.q === q && x.r === r), job = h?.job ?? (v.extra?.q === q && v.extra.r === r ? v.extra : null)
  if (job) return `<b>${cap(MODULE[job.what])}</b><p>Ready on turn ${job.done}.</p>`
  if (!h) return `<b>A free place</b><p>The ship can get bigger here. ${outsidePrice(s, q, r)}</p>`
  if (!h.module) return `<b>Empty room</b><p>You can put something in it. ${roomPrice(s, s.room.inside)}</p>`
  const state = dark(h) ? dark(h) : !CREWED.includes(h.module) ? '' : !h.crew ? `<p class="bad">It has no crew, so ${h.module === 'workshop' ? 'it is of no use' : 'it makes nothing'}.</p>` : !h.works ? '<p>Its crew is new. It works from the next turn on.</p>' : ''
  return `<b>${cap(MODULE[h.module])}</b><p>${MODULE_NOTE[h.module]}</p>${state}`
}
const dead = (c: ColonyView) => c.state === 'dead'
/** What you can tell about a world from far away. */
function sees(traits: readonly (boolean | null)[]): string {
  const air = TRAITS.indexOf('air'), say = (x: boolean | null) => list(TRAITS.filter((_, i) => traits[i] === x && !(x && i === air))), all = [say(false) && `Good: ${say(false)}.`, say(true) && `Danger: ${say(true)}.`, traits[air] && 'The air is bad, but your domes keep it out.', say(null) && `Not known yet: ${say(null)}.`]
  return all.filter(Boolean).join(' ')
}
/** For the end of a run and for tests: rooms of the ship in words. */
export const shipSize = (v: View) => rooms(v.hexes.length)
