/**
 * The panels that float over the world. Every function turns a View into HTML. Buttons carry the command they send in data-do, and data-tip names the hint of an element.
 * A picture is a hole in the panel: an element with data-window, and data-art says what the stage draws behind it.
 */
import { N, type Kind, type Module, type Sun } from '../rules/numbers.ts'
import { ONCE, STORES, type Side, type Store } from '../rules/run.ts'
import type { ColonyView, Glimpse, Option, TreeNode, View } from '../rules/view.ts'
import { TRAITS } from '../rules/world.ts'
import {
  arrival, askWords, awaySeats, better, birthTurns, cap, children, colonyNote, comingText, containers, count, crewChange, crews, crewsDo, dangerLine, emptied, HOLE, homeAhead, improvementLine, lasts, list, lostNames, lostNow, lostSeats, MODULE, NEED, nextStar, noBirth, OFFER, offerGains, offerNow, people, roomGain, roomNote, rooms, shipLine, shortage, SIDE, SIDES, sight, starLine, STATE, stepName, steps, SUN, sunSight, supplies, tell, turns, writerOf, type Gain,
} from '../text/words.ts'
import { face, offerFace, person, TEACHER } from './art.ts'
import { blocks, dial, icon, KINDS, sunSign, wheel, type SignName } from './hud.ts'
import { landOf, lookOf } from './looks.ts'
import { settled, type Session } from './session.ts'
import { kbd, settings } from './settings.ts'
import { mini, system, type Box, type Chart, type Shot, type SunSpot, type World } from './system.ts'

export const SHOTS: Shot[] = ['ship', 'sun', 'suns']
export const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')
/** The way back, right where something weighty was done, as long as it was the last thing. It always comes last. */
const takeBack = (s: Session, ...what: string[]) => (what.some((x) => s.last === x || s.last.startsWith(`${x} `)) ? '<button type="button" class="link" data-go="undo">Take it back</button>' : '')
const button = (what: string, label: string, more = '') => `<button type="button" data-do="${what}" ${more}>${label}</button>`
/** Stars, with their number for a screen reader. */
export const stars = (n: number, all = 3) => `<span class="stars" role="img" aria-label="${n} of ${all} stars">${'★'.repeat(n)}<i>${'★'.repeat(all - n)}</i></span>`
/** A picture. id: the same window keeps its picture when only its state changes. */
export const picture = (id: string, art: string, state: object = {}, more = '', inner = '') => `<div class="window ${more}" data-window="${id}" data-art="${art}" data-state='${JSON.stringify(state)}'>${inner}</div>`
const SIGN = { good: ['✓', 'good'], bad: ['✕', 'danger'], dome: ['✕', 'bad, but your domes keep it out'], unknown: ['?', 'not known yet'] } as const
type Mark = keyof typeof SIGN
const one = (n: number, a: string, b: string) => (n === 1 ? a : b)
const materials = (n: number) => count(n, 'material')
/** Two words of the rules that players read wrong: "room" is a room of the ship, and nobody knew what a sealed container is. */
export const clear = (text: string) => text.replace(/room to live/g, 'a place to live').replace(/\bsealed\b/g, 'closed')

/** The panels that can be closed. */
export type PanelId = 'earth' | 'goals' | 'colonies' | 'map' | 'letters'
export const PANELS: PanelId[] = ['earth', 'goals', 'colonies', 'map', 'letters']
export type Group = 'people' | 'earth' | 'ship'
export type Step = 'offer' | 'load' | 'stay' | 'send' | 'next'
/**
 * What the page keeps between two clicks. step: the question that is open in the console, null: the console is closed. menu: the room, the free place or the store that lies over it.
 * stay: how many crews you think about leaving here. colony: whose card is open. open: the panels. tree: null: closed, '': open, or the improvement that you look at. mail: groups of letters that the player has opened or closed.
 */
export interface Ui { step: Step | null; menu: string | null; stay: number | null; colony: number | null; open: Record<PanelId, boolean>; tree: string | null; mail: Partial<Record<Group, boolean>> }
export const OPEN: Record<PanelId, boolean> = { earth: true, goals: true, colonies: false, map: true, letters: true }
export const newUi = (open: Record<PanelId, boolean> = OPEN): Ui => ({ step: null, menu: null, stay: null, colony: null, open: { ...open }, tree: null, mail: {} })

// ------------------------------------------------------------------------------------------------ the plate at the top
/** What your people are building. */
export const working = (v: View) => v.hexes.find((h) => h.job)?.job ?? v.extra
/** The turn on which a store ends: before you land, or on that very turn. */
const ends = (s: Session, x: 'food' | 'energy') => s.view.short[x] ?? (s.dry[x] ? s.view.land : null)
const landWord = (v: View) => (v.stop ? (v.stop.last ? 'the edge' : 'the next world') : v.flight?.world?.name ?? 'the edge')
/** Every part has a fixed width: a number that changes never moves its neighbours. */
export function top(s: Session): string {
  const v = s.view, room = s.room.inside ?? s.room.outside, at = v.visited.length - 1, open = v.tree.filter((x) => x.state === 'open'), can = open.filter((x) => !x.problem).length, cheap = Math.min(...open.map((x) => x.price))
  const cell = (id: string, name: SignName, value: string | number, more: string, note: string, state = '', menu = id) => `<button type="button" class="store ${state}" id="store-${id}" data-menu="${menu}" data-tip="${id}">${icon(name, cap(id))}<b>${value}</b><i>${more}</i><em>${note}</em></button>`
  const store = (x: 'food' | 'energy') => {
    const t = ends(s, x), state = t === null ? '' : t === v.turn ? 'bad' : t <= v.turn + 2 ? 'warn' : ''
    return cell(x, x, v.stores[x], sign(v.year[x]), t === null ? 'enough' : t === v.turn ? 'too little' : t === v.land ? 'enough to land' : t === v.turn + 1 ? 'ends next turn' : `ends<span> on</span> turn ${t}`, state)
  }
  const stuck = v.year.birthIn === null && noBirth(v), busy = working(v), late = v.outside + 1 !== v.turn
  const now = v.over ? 'The end' : v.stop ? (at ? `World ${at} of ${N.worlds}` : 'Earth') : `${v.flight?.world?.name ?? 'The edge'} in ${turns(v.flight?.left ?? 0)}`
  return `<div class="wing" ${v.over ? 'inert' : ''}>${store('food')}${store('energy')}${cell('materials', 'materials', v.stores.materials, '', busy ? `busy: turn ${busy.done}` : room === null ? 'no place left' : `${s.room.inside === null ? 'new' : 'fill a'} room: ${room}`, s.can.build ? 'can' : '')}</div>
    <button type="button" id="turn" data-menu="turn" data-tip="turn"><b>Turn ${v.turn}</b><em>${now}</em>${late ? `<small>outside: turn ${v.outside + 1}</small>` : ''}</button>
    <div class="wing" ${v.over ? 'inert' : ''}>${cell('crews', 'crews', `${v.crews}<s>/${v.beds}</s>`, '', stuck ? (v.crews >= v.beds && !v.year.hungry ? 'homes are full' : 'no births') : v.idle ? `${v.idle} without work` : v.bornAt ? `+1 on turn ${v.bornAt}` : 'all have work', stuck ? 'warn' : '')}
    ${cell('hold', 'storage', `${v.stored}<s>/${v.capacity}</s>`, '', v.containers ? `+${containers(v.containers)}` : `${v.capacity - v.stored} free`, v.containers ? 'can' : '')}
    ${cell('knowledge', 'knowledge', v.knowledge.have, sign(v.knowledge.each), can ? 'learn now' : open.length ? `next costs ${cheap}` : 'all is learned', can ? 'can' : '')}</div>`
}

/** One line below it: why the flight stopped, or what you see from the window. Over a map: what you can do there. */
export function strip(v: View, why: string, flying: boolean, shot: Shot = 'ship'): string {
  const w = v.flight?.world ?? (v.stop?.next && v.stop.route !== null ? v.stop.next[v.stop.route] : null), goal = w?.name ?? 'The edge', left = v.flight?.left ?? 0
  if (v.over) return shot === 'ship' ? '' : '<b>This is how far you came.</b> <i>The bright line is your way.</i>'
  if (flying) return `<b>${goal} in ${turns(left)}</b>${v.flight?.hole ? ` <i>The black hole: outside, ${turns(N.holeTime)} pass in each of yours.</i>` : ''}`
  if (shot === 'suns' && !(v.stop?.next?.[0].newSun)) return '<b>All suns.</b> <i>The bright line is your way. Nobody has seen the dark ones yet.</i>'
  if (shot !== 'ship' && v.stop?.next) return v.stop.route === null ? `<b>Where next?</b> <i>${v.stop.next[0].newSun ? 'Two suns, and a world at each.' : 'Two worlds of the same sun.'}</i>` : `<b>To ${goal}.</b> <i>You land on turn ${w!.land}.</i>`
  if (shot === 'sun') return `<b>${v.sun ? `The ${SUN[v.sun].name.toLowerCase()}.` : 'Your own sun.'}</b> <i>${v.sun ? `${SUN[v.sun].good}. ${SUN[v.sun].bad}.` : 'Behind you lies Earth.'}</i>`
  const line = shipLine(v), [ship, more = ''] = line.split(/(?<=:) /)
  if (line) return `<b>${ship}</b> ${more}`
  const gone = lostNow(v) // a chair that is empty now is more than what you see from the window
  if (v.stop) return `<b>${v.stop.number ? `You land on ${v.stop.world.name}.` : 'You leave Earth.'}</b> ${gone.length ? `<span class="bad">On Earth ${gone.length > 2 ? `${gone.length} more children` : list(gone)} ${one(gone.length, 'is', 'are')} missing.</span>` : `<i>${sunSight(v) || sight(v)}</i>`}`
  const bad = /not enough|runs out|starved|teacher|last moment/.test(why)
  return why ? `<b class="${bad ? 'bad' : 'pay'}">${bad ? icon('alert') : ''}${cap(why)}.</b>` : `<b>On the way to ${landWord(v)}.</b> <i>${turns(left)} left.</i>`
}

// ------------------------------------------------------------------------------------------------ the round buttons
/** Colonies that can send something now, and it does not hurt them. */
export const readyNow = (v: View) => v.colonies.filter((c) => !c.ask.problem && !c.ask.hurried)
const freshNews = (s: Session) => s.view.news.filter((m) => m.arrives > s.since).length
export function tools(s: Session, ui: Ui, hidden: boolean): string {
  const v = s.view, learn = v.tree.filter((x) => !x.problem).length, ready = readyNow(v).length, fresh = freshNews(s)
  const round = (go: string, name: SignName, tip: string, key: string, on: boolean | null = null, badge = '') => `<button type="button" class="round ${on ? 'on' : ''}" data-go="${go}" ${on === null ? '' : `aria-pressed="${on}"`} aria-label="${tip.split(/[:.]/)[0]}" data-tip="${tip}">${icon(name)}${key}${badge ? `<i class="badge">${badge}</i>` : ''}</button>`
  if (hidden) return round('hide', 'eye', 'Show all panels again.', kbd('hide'))
  return `<div>${round('menu', 'menu', 'Menu: settings, a new run, and the first screen.', '<kbd>Esc</kbd>')}${round('help', 'help', 'How to play.', kbd('help'))}${round('hide', 'eye', 'Hide all panels. Then you see only the world.', kbd('hide'))}</div>
    <div>${round('earth', 'class', 'The class on Earth.', kbd('earth'), ui.open.earth)}${round('goals', 'goals', 'Goals: the stars of the three sides.', kbd('goals'), ui.open.goals)}${round('colonies', 'colonies', 'Your people on other worlds.', kbd('colonies'), ui.open.colonies, ready ? `${ready}` : '')}${round('tree', 'tree', 'Better rooms: what your labs can learn.', kbd('tree'), ui.tree !== null, learn ? `${learn}` : '')}${round('letters', 'letter', 'Letters.', kbd('letters'), ui.open.letters, fresh ? `${fresh}` : '')}</div>`
}

// ------------------------------------------------------------------------------------------------ left: Earth, the goals, your people
/** The class as it is now, for its picture. */
export const classState = (v: View) => ({ lost: lostSeats(v), away: awaySeats(v), gloom: [0, 0.1, 0.3, 0.55, 0.8, 1][v.home.step] })
const HUNGRY: Record<View['need'], string> = { food: 'too hungry for school', medicine: 'too sick for school', room: 'because school is too far' }
const homes = (v: View) => (v.home.ahead ? [v.home.ahead] : v.stop!.next!.map((x) => x.home))
/** The class, how bad it is there, and what waits when you land. */
export function earth(v: View): string {
  const h = v.home, words = N.needs[v.need].words, then = homeAhead(v), all = homes(v), will = [...new Set(all.map((x) => x.step))], away = awaySeats(v).length, stored = Math.min(...all.map((x) => x.stored))
  const scale = words.map((w, i) => `<li class="${N.lost[i] ? 'cost' : ''} ${i === h.step ? 'now' : ''} ${!v.over && will.includes(i) ? 'then' : ''}" data-tip="step ${i}"><i aria-hidden="true">${i === h.step ? 'now' : !v.over && will.includes(i) ? '▼' : ''}</i><b>${N.lost[i] ? `−${N.lost[i]}` : '0'}</b><span class="hide"> ${w}</span></li>`).join('')
  const flying = h.flying.slice(0, 2).map((f) => `<li>${icon('container')}<b>Turn ${f.arrives}:</b> ${steps(f.steps)} better${f.of ? `, from ${f.of}` : ''}</li>`).join('') + (h.flying.length > 2 ? `<li>${icon('container')}and ${h.flying.length - 2} more</li>` : '')
  return `<button type="button" class="see" data-go="class" data-tip="class" aria-label="The class: ${children(h.children)}. Click to see it large">${picture('class', 'class', { ...classState(v), y: 0.3 }, 'class', `<p class="tag"><b>${h.children}</b> ${one(h.children, 'child', 'children')}</p>`)}</button>${away ? `<p class="away">${away} ${one(away, 'stays', 'stay')} at home, ${HUNGRY[v.need]}</p>` : ''}
    <h3 class="caps">${clear(NEED[v.need].name)}</h3>
    <div class="need ${then.bad && !v.over ? 'bad' : ''}"><p><small>${v.over ? 'At the end' : 'Now'}</small><b>${stepName(v.need, h.step)}</b></p>${v.over ? '' : `<p><small>${then.when}</small><b>${will.map((x) => stepName(v.need, x)).join(' or ')}</b></p><span class="clock" data-tip="worse">${h.step === words.length - 1 ? '<small>it cannot get worse</small>' : `${dial(h.every - h.next + 1, h.every, `${h.next}`, 'small', `It gets worse in ${turns(h.next)}`)}<small>${one(h.next, 'turn', 'turns')} until worse</small>`}</span>`}</div>
    <ol class="scale" aria-label="Six steps, and how many children are lost at each">${scale}</ol>
    ${v.over ? '' : `<p class="fate ${then.bad ? 'bad' : 'fine'}"><span aria-hidden="true">${then.bad ? '✕' : '✓'}</span> ${then.text}${stored ? ` Earth will have ${steps(stored)} in store.` : ''}</p>`}${flying && !v.over ? `<ul class="sent">${flying}</ul>` : ''}`
}
/** How far the bar of each side goes. */
const FULL: Record<Side, number> = { class: N.children, worlds: 12, ship: 16 }
/** The three sides: what each has, and at which numbers its stars are won. */
export function goals(v: View): string {
  return SIDES.map((x) => {
    const { count: n, stars: have } = v.sides[x], all = Math.max(FULL[x], n)
    return `<div class="goal" id="side-${x}" data-tip="side ${x}">${icon(x)}<span>${SIDE[x].name}</span><b>${n}</b>${stars(have)}
      <div class="track">${blocks(n, all)}${N.stars[x].map((at) => `<i class="${n >= at ? 'won' : ''}" style="left:${((at / all) * 100).toFixed(2)}%">★<u>${at}</u></i>`).join('')}</div></div>`
  }).join('')
}

/** Something about it cannot wait: it was the last thing you did, its delivery is ready, or it needs help that you can give. */
const pressing = (s: Session, c: ColonyView) => !!takeBack(s, `ask ${c.id}`, `help ${c.id}`) || (c.state !== 'dead' && ((!c.ask.problem && !c.ask.hurried) || !c.help))
/** The colony whose card is open: the one you picked, the one where you did something last, the one that the line at the top names, or the first one that cannot wait. */
export function openColony(s: Session, ui: Ui): ColonyView | null {
  const all = s.order.flatMap((id) => s.view.colonies.find((c) => c.id === id) ?? []), last = /^(ask|help) (\d+)/.exec(s.last)?.[2], why = s.why
  return all.find((c) => c.id === ui.colony) ?? all.find((c) => String(c.id) === last) ?? all.find((c) => c.state !== 'dead' && !c.ask.problem && why.includes(c.name)) ?? all.find((c) => pressing(s, c)) ?? all.find((c) => c.state !== 'dead' && !c.ask.problem) ?? all[0] ?? null
}
const HEALTH = { strong: '✓', struggling: '!', dead: '✕' } as const
const health = (x: ColonyView['state']) => `<b class="mark ${x}" role="img" aria-label="${STATE[x]}">${HEALTH[x]}</b>`
/** One line for each colony: who writes from there, how they are, and when they can send something. */
function colonyLine(v: View, c: ColonyView, open: boolean, at: string): string {
  const n = colonyNote(c), wait = c.readyIn !== null && c.readyIn > 0 ? dial(N.readyAfter - c.readyIn, N.readyAfter, `${c.readyIn}`, 'small', `Ready in ${turns(c.readyIn)}`) : c.sent ? '' : c.readyIn === 0 ? `<span class="dial small ready">${icon('send')}</span>` : ''
  return `<button type="button" class="colony ${c.state} ${open ? 'on' : ''}" id="${at}-${c.id}" data-colony="${c.id}" aria-expanded="${open}">${c.state === 'dead' ? '<i class="face none"></i>' : face(writerOf(v, c.name), 'small')}<span><b>${c.name}</b> ${health(c.state)}<small class="${n.now ? 'fine' : ''}">${c.state === 'dead' ? n.text : c.sent ? (c.hurried ? 'Sent too early' : 'Has sent its delivery') : n.now ? `Ready: ${steps(c.ask.steps)}` : c.ready ? 'Too late to send' : `${steps(c.ask.steps)} for Earth`}</small></span>${wait}</button>`
}
/** From where the next container can leave: from here, from the next world, or from nowhere any more. */
export const leaves = (v: View) => (v.stop?.number && v.stop.send.left ? 'this world' : (v.stop ? !v.stop.last : v.flight?.world) ? 'the next world' : '')
/** What you can do for this colony, or ask of it, from wherever you are. */
function colonyCard(s: Session, c: ColonyView): string {
  const v = s.view, a = c.ask, w = askWords(v, c), dead = c.state === 'dead', id = c.id, back = takeBack(s, `ask ${id}`, `help ${id}`), kind = v.stop?.number && c.help === null
  const asks = a.problem || dead ? (a.problem && !c.sent && !dead ? `<p class="why">${a.problem}</p>` : '') : button(`ask ${id}`, `${icon('ask')}<span><b>${a.hurried ? 'Hurry them' : 'Ask them'}: ${w.gain}</b><small class="${w.bad ? 'bad' : 'fine'}">${w.cost}</small></span>`, `class="tall ${a.hurried ? 'hurry' : 'ready'}"`)
  const give = (x: Store | 'container', label: string, said: string, can: boolean) => button(`help ${id} ${x}`, label, `aria-label="Send them ${said}" ${can ? '' : 'disabled'}`)
  const help = c.state !== 'struggling' || c.hurried ? '' : kind ? `<div class="help"><p><b>Make them strong</b> <small>with a container of this world: +${count(N.points[0] - N.points[1], 'point')}</small></p><div class="${v.containers ? 'four' : 'three'}">${STORES.map((x) => give(x, `${icon(x)} −${N.container}`, `${N.container} ${x}`, v.stores[x] >= N.container)).join('')}${v.containers ? give('container', `${icon('container')} −1`, 'a closed container', true) : ''}</div></div>` : `<p class="why">${leaves(v) === 'the next world' && !v.stop ? 'From the next world you can send them a container. It makes them strong.' : clear(c.help ?? '')}</p>`
  return `<div class="card"><h3>${c.name} ${health(c.state)} <small>${dead ? 'Nobody lives there any more' : `${crews(c.alive)}, ${STATE[c.state]}${c.hurried ? ' for good' : ''}`}</small></h3><p class="why">${colonyNote(c).text}.${c.wanted && !dead ? ' Earth looks for such a world.' : ''}</p>${asks}${help}${back}</div>`
}
/** The panel with all of your people on other worlds. at: also the console shows them, and two buttons never have one name. */
export function colonies(s: Session, ui: Ui): string {
  const v = s.view, list = s.order.flatMap((id) => v.colonies.find((c) => c.id === id) ?? []), open = ui.colony === 0 ? null : ui.colony !== null || readyNow(v).length ? openColony(s, ui) : null // 0: the player has closed the card
  return list.length ? list.map((c) => colonyLine(v, c, c === open, 'far') + (c === open ? colonyCard(s, c) : '')).join('') : '<p class="why">You have left nobody yet. From the first world on you can.</p>'
}

// ------------------------------------------------------------------------------------------------ right: the small map, and everybody who writes to you
const VIEWS: Record<Shot, [string, SignName, string]> = { ship: ['Ship', 'ship', 'Your ship, over the world where you are.'], sun: ['This sun', 'sun', 'The sun where you are, and its worlds.'], suns: ['All suns', 'suns', 'All suns, your way, and the edge.'] }
/** Three views, and a map from above. A click on the map opens the big one. */
export function views(shot: Shot, open: boolean): string {
  return `${SHOTS.map((x) => `<button type="button" data-view="${x}" class="${x === shot ? 'on' : ''}" aria-pressed="${x === shot}" data-tip="${VIEWS[x][2]}">${icon(VIEWS[x][1])}${VIEWS[x][0]}</button>`).join('')}<button type="button" class="round ${open ? 'on' : ''}" data-go="chart" aria-pressed="${open}" aria-label="The small map" data-tip="The small map, on or off.">${icon('map')}</button>`
}
const DOT: Record<Sun, string> = { yellow: '#ffd98a', red: '#ff9f73', blue: '#9fd2ff', two: '#ffe0a8', dead: '#dfe9ff', young: '#d9b8ff' }
export function chartMap(s: Session): string {
  const w = 340, h = 190, m = mini(system(s.view, s.passed), w, h), p = (x: { x: number; y: number }) => `${x.x.toFixed(1)} ${x.y.toFixed(1)}`, way = (x: { x: number; y: number }[]) => x.map((y, i) => `${i ? 'L' : 'M'}${p(y)}`).join('')
  const grid = Array.from({ length: 9 }, (_, i) => `M${(i + 1) * 34} 0V${h}`).join('') + Array.from({ length: 5 }, (_, i) => `M0 ${(i + 1) * 32}H${w}`).join('')
  const suns = m.suns.map((u) => { const r = u.role === 'dark' ? 3 : u.role === 'passed' ? 4.5 : 6.5, color = u.sun ? DOT[u.sun] : u.role === 'ours' ? '#ffd98a' : '#7f9fb8'; return `<g class="${u.role} ${u.on ? 'on' : ''}">${u.role === 'next' ? `<circle class="aim" cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="13"/>` : ''}${u.role === 'here' ? `<circle class="orbit" cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="12"/><circle class="orbit" cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="17"/>` : ''}<circle cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="${r}" fill="${color}"/>${u.sun === 'two' && r > 4 ? `<circle cx="${(u.x + 8).toFixed(1)}" cy="${(u.y - 5).toFixed(1)}" r="3.500" fill="${color}"/>` : ''}</g>` }).join('')
  const ways = m.ways.map((x) => `<path class="way ${x.on ? 'on' : ''}" d="${way([x.from, x.to])}"/>${x.hole ? `<circle class="hole" cx="${((x.from.x + x.to.x) / 2).toFixed(1)}" cy="${((x.from.y + x.to.y) / 2).toFixed(1)}" r="6"/>` : ''}`).join('')
  return `<button type="button" class="mini" data-go="map" aria-label="The small map. Click to change the view" data-tip="Click it to change the view: your ship, this sun, all suns. ${settings.keys.map.toUpperCase()} does the same."><svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="grid" d="${grid}"/><path class="edge" d="${way(m.edge)}"/>${ways}<path class="flown" d="${way(m.flown)}"/>${suns}<g class="you" transform="translate(${p(m.ship)})"><path d="M0-9 6 6 0 2.500-6 6z"/></g></svg></button>`
}

const GROUPS: Record<Group, string> = { people: 'From your people', earth: 'From Earth', ship: 'On your ship' }
/** All news in three groups. A group with something new is open. In each the newest stands on top. The older the words are, the paler they stand there, and their age is written next to them. */
export function letters(s: Session, ui: Ui): string {
  const v = s.view, out: Record<Group, { fresh: boolean; t: ReturnType<typeof tell>; times: number }[]> = { people: [], earth: [], ship: [] }
  for (const m of v.news) {
    const t = tell(v, m), fresh = m.arrives > s.since, group = out[t.who === 'world' ? 'people' : t.who === 'ship' ? 'ship' : 'earth'], same = t.who === 'ship' && !t.face && group.at(-1)
    if (same && same.t.text === t.text) same.times += 1 // the ship does not repeat itself
    else group.push({ fresh, t, times: 1 })
  }
  const letter = ({ fresh, t, times }: (typeof out)[Group][number]) => {
    const age = [fresh && '<b>new</b>', times > 1 && `${times} times`, t.age > 0 ? `${fresh && t.who !== 'ship' ? 'sent ' : ''}${turns(t.age)} ago` : 'this turn'].filter(Boolean).join(', ')
    return `<li class="from-${t.who} ${fresh ? 'fresh' : ''} ${t.age > 6 ? 'old' : ''}">${t.face === null ? '' : t.face === 'teacher' ? TEACHER : typeof t.face === 'number' ? face(t.face) : offerFace(t.face)}<div><p class="head"><b class="who">${t.from}</b> <span class="age">${age}</span></p><p>${t.text}</p>${t.gain ? `<p class="gain ${t.glad ? '' : 'sad'}">${icon(t.gain.startsWith('+') ? 'container' : 'class')} ${t.gain}</p>` : ''}</div></li>`
  }
  return (Object.keys(GROUPS) as Group[]).map((g) => {
    const all = out[g], fresh = all.filter((x) => x.fresh).length, open = all.length > 0 && (ui.mail[g] ?? fresh > 0)
    return `<section class="group ${open ? 'open' : ''}"><button type="button" data-mail="${g}" id="mail-${g}" aria-expanded="${open}" ${all.length ? '' : 'disabled'}><i aria-hidden="true">${open ? '−' : '+'}</i><b>${GROUPS[g]}</b><small>${fresh ? `<b class="new">${fresh} new</b>` : all.length || 'none'}</small></button>${open ? `<ul class="mail">${all.map(letter).join('')}</ul>` : ''}</section>`
  }).join('') + `<p class="why">${v.delay ? `A letter from Earth needs ${turns(v.delay)}.` : 'Earth is still near: its letters come at once.'}</p>`
}

// ------------------------------------------------------------------------------------------------ in the world: plates next to suns, worlds and rooms
/** What a sun does, short enough for a plate: first the good thing, then the bad one. */
export function sunShort(x: Sun): [string, string] {
  const n = N.suns[x]
  switch (x) {
    case 'yellow': return ['right temperature', `${supplies(-n.loads)} less`]
    case 'red': return [`second flight −${turns(-n.flight)}`, 'its worlds are cold']
    case 'blue': return [`reactors +${n.reactor} energy`, `second flight +${turns(n.flight)}`]
    case 'two': return [`farms +${n.farm} food`, `homes −${count(-n.beds, 'bed')}`]
    case 'dead': return [`${supplies(n.loads)} more`, `rays kill ${crews(n.rays)}`]
    case 'young': return [`labs +${n.lab} knowledge`, 'dust hides worlds']
  }
}
const small = (t: string) => t.length * 0.5
/** A low map, with large words over an open console: the plates keep the name and the turns, and the cards below say the rest. */
export const isLow = (area: Box, rem: number) => area.h < 15 * rem
/** What a choice says about itself on the map. */
const choice = (v: View, w: World, low: boolean): string[] => {
  const g = (v.stop?.next ?? (v.flight?.world ? [v.flight.world] : [])).find((x) => x.name === w.name)
  return g ? [`${turns(g.turns)}${g.rock ? ', asteroid' : g.loads === null ? '' : `, ${supplies(g.loads)}`}`, ...(w.offer && !low ? [OFFER[w.offer].name] : [])] : []
}
/** How much room the name of a world needs on the map, in rem. It is told the view, because the plate of a choice says more. */
export const worldSize = (v: View, low = false) => (w: World, shot: Shot): { w: number; h: number } | null => {
  if (w.role === 'dark' || !w.name) return null
  const lines = shot !== 'ship' && w.role === 'next' && v.stop ? choice(v, w, low) : [], sun = shot === 'suns' && !low && w.role === 'next' && w.sun && lines.length ? sunShort(w.sun) : [], name = w.name.length * (lines.length ? 0.87 : 0.57) + (w.mark ? 1.5 : 0) + (shot === 'suns' && w.sun && lines.length ? 1.7 : 0) + 1.35
  return lines.length ? { w: Math.max(name, ...lines.map((x) => small(x) + 1.6), ...sun.map((x) => small(x) + 3)), h: 2 + (lines.length + sun.length) * 1.32 + 0.5 } : { w: name, h: 1.75 }
}
export const sunSize = (v: View) => (u: SunSpot, shot: Shot): { w: number; h: number } | null => {
  if (!u.sun || shot === 'ship' || (u.role !== 'here' && !(shot === 'suns' && u.role === 'been'))) return null
  return shot === 'sun' && v.sun === u.sun ? { w: Math.max(...sunShort(u.sun).map((x) => small(x) + 2.8), 9), h: 5.1 } : null
}
export const HOLE_SIZE = { w: 15.4, h: 3.3 }, HOLE_LOW = { w: 13.8, h: 1.8 }
/** The names on the map, and a button for each world that you can choose now. The worlds themselves are drawn behind the page. */
export function map(s: Session, c: Chart): string {
  const v = s.view, low = isLow(c.area, c.rem), px = (n: number) => `${n.toFixed(1)}px`, box = (b: Box, from = { x: 0, y: 0 }) => `left:${px(b.x - from.x)};top:${px(b.y - from.y)};width:${px(b.w)};height:${px(b.h)}`, round = (x: number, y: number, r: number): Box => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }), next = v.stop?.next ?? null
  const both = (x: Sun) => { const [good, bad] = sunShort(x); return `<small class="fine">✓ ${good}</small><small class="bad">✕ ${bad}</small>` }
  const worlds = c.worlds.map(({ world: w, x, y, r, tag }) => {
    const at = round(x, y, r + c.rem * 0.3), known = w.role === 'here' || w.role === 'been', mine = w.role === 'next' && !!v.stop && !!next, lines = mine && c.shot !== 'ship' ? choice(v, w, low) : [], pick = mine && choice(v, w, low).length > 0, more = `data-tip="${known ? `place ${w.stop}` : `world ${w.stop}-${w.side}`}"`
    const name = tag ? `<span class="tag ${lines.length ? 'big' : ''}" style="${box(tag, at)}"><b>${w.mark ? health(w.mark) : ''}${w.sun && lines.length && c.shot === 'suns' ? sunSign(w.sun) : ''}${w.name}</b>${lines.map((l) => `<small>${l}</small>`).join('')}${c.shot === 'suns' && w.sun && lines.length && !low ? both(w.sun) : ''}</span>` : ''
    return pick ? `<button type="button" tabindex="-1" class="at next ${w.on ? 'on' : ''}" data-do="route ${w.side ? 'right' : 'left'}" aria-pressed="${w.on}" style="${box(at)}" ${more}>${name}</button>` : `<div class="at ${w.role}" style="${box(at)}" ${more}>${name}</div>`
  })
  const suns = c.suns.map(({ sun: u, x, y, r, tag }) => `<div class="at sun ${u.role}" style="${box(round(x, y, r))}" ${u.sun ? `data-tip="sun ${u.sun}"` : u.role === 'ours' ? 'data-tip="Your own sun. Earth is there."' : 'data-tip="Nobody has seen yet which sun this is."'}>${tag && u.sun ? `<span class="tag big" style="${box(tag, round(x, y, r))}"><b>${sunSign(u.sun)}${SUN[u.sun].name}</b>${both(u.sun)}</span>` : ''}</div>`)
  const g = next?.find((x) => x.hole) ?? (v.flight?.hole ? v.flight.world : null), hole = c.hole ? `<div class="at" style="${box(round(c.hole.x, c.hole.y, c.hole.r))}" data-tip="hole">${c.hole.tag ? `<span class="tag big" style="${box(c.hole.tag, round(c.hole.x, c.hole.y, c.hole.r))}"><b>${icon('hole')}${HOLE.name}</b>${low ? '' : `<small>${g ? `${turns(v.flight?.left ?? g.turns)} for you, ${g.outside} outside` : 'time runs slowly here'}</small>`}</span>` : ''}</div>` : ''
  const edge = c.edge ? `<span class="tag edge" style="${box(c.edge.tag)}" data-tip="place ${v.places.length - 1}">The edge</span>` : ''
  const crates = c.home.map((f) => `<i class="crate" style="${box(round(f.x, f.y, Math.max(f.r, c.rem * 0.7)))}" data-tip="${f.of ? `The delivery from ${f.of}` : 'What you sent'} is on its way. It reaches Earth on turn ${f.turn}: ${steps(f.steps)} better."></i>`)
  return [...suns, hole, ...worlds, edge, ...crates].join('') + (c.ship ? `<button type="button" tabindex="-1" class="at you" data-view="ship" data-tip="Your ship. Click to go back to it." aria-label="Your ship" style="${box(c.ship)}"></button>` : '')
}

const SIGN_OF = (m: Module | 'hull' | null): SignName => m ?? 'hull'
/** What a room makes now, on its plate. */
const makes = (v: View, h: View['hexes'][number]) => { const m = h.module; return m === 'farm' ? `+${v.makes.farm}${icon('food')}` : m === 'reactor' ? `+${v.makes.reactor}${icon('energy')}` : m === 'lab' ? `+${v.makes.lab}${icon('knowledge')}` : m === 'homes' ? `${h.beds}${icon('bed')}` : '' }
/** A + stands on every free place. It is pale while your people are busy or while you cannot pay, and the hint says why. */
export const freeToGrow = (s: Session) => !s.view.over && (s.room.outside !== null || !!working(s.view))
/** Buttons on top of the drawing, so that every room can be reached by mouse, by key and by a screen reader. The arrow keys move between them, so Tab stops here only once. */
export function hexes(s: Session, place: (q: number, r: number) => { x: number; y: number; size: number }, open: string | null, cursor: string | null, grow = freeToGrow(s)): string {
  if (s.view.over) return '' // nobody builds any more
  const v = s.view, free = grow ? s.rim().filter((p) => !v.extra || p.q !== v.extra.q || p.r !== v.extra.r) : [], keys = [...v.hexes, ...free].map((h) => `${h.q},${h.r}`), stop = cursor && keys.includes(cursor) ? cursor : keys[0], poor = s.can.build ? '' : 'poor'
  const at = (q: number, r: number, name: string, kind: string, inner: string) => {
    const p = place(q, r), w = p.size * Math.sqrt(3) * 0.97, h = p.size * 2 * 0.766 * 0.97, key = `${q},${r}`
    return `<button type="button" class="hex ${kind} ${open?.split(' ')[0] === key ? 'open' : ''}" data-hex="${key}" data-tip="${key}" tabindex="${key === stop ? 0 : -1}" aria-label="${name}" style="left:${(p.x - w / 2).toFixed(1)}px;top:${(p.y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px">${inner}</button>`
  }
  const plate = (kind: string, name: SignName, text: string) => `<span class="lab ${kind}" aria-hidden="true">${icon(name)}${text}</span>`
  return v.hexes.map((h) => {
    const m = h.module, now = h.job ? plate('job', 'time', `turn ${h.job.done}`) : !m ? '<span class="plus" aria-hidden="true">+</span>' : h.dark ? plate('bad', SIGN_OF(m), 'dark') : h.waits ? plate('bad', SIGN_OF(m), 'no crew') : `<span class="lab quiet" aria-hidden="true">${cap(MODULE[m])} ${makes(v, h)}</span>`
    const name = h.job ? `${cap(MODULE[h.job.what])}, ready on turn ${h.job.done}` : m ? `${cap(MODULE[m])}${h.crew ? ', with a crew' : h.waits ? ', no crew' : ''}${h.dark ? ', dark' : ''}` : 'Empty room: click to build'
    return at(h.q, h.r, name, `full ${!m && !h.job ? `empty ${poor}` : ''}`, now)
  }).join('') + (v.extra ? at(v.extra.q, v.extra.r, `${cap(MODULE[v.extra.what])}, ready on turn ${v.extra.done}`, 'full', plate('job', 'time', `turn ${v.extra.done}`)) : '') +
    free.map((p) => at(p.q, p.r, 'Make the ship bigger here', `rim ${poor}`, '<span class="plus" aria-hidden="true">+</span>')).join('')
}
/** What one room more costs outside, and why it is never the same price twice: with something in it, or empty. */
const outsidePrice = (s: Session, q: number, r: number) => {
  const all = s.options(q, r), full = all.filter((o) => o.what !== 'hull'), empty = all.find((o) => o.what === 'hull'), n = s.view.hexes.length
  if (!full.length || !empty) return ''
  const o = full.reduce((a, b) => (b.cost < a.cost ? b : a)), off = o.full - o.cost
  return `A room with something in it costs ${materials(o.cost)} here: ${n} for the place, because the ship has ${rooms(n)}, and ${N.module} for what goes in${off ? `, ${off} less with your workshop` : ''}. An empty one costs ${empty.cost}. You have ${s.view.stores.materials}.`
}

// ------------------------------------------------------------------------------------------------ the dial: five round buttons, and the bright one in the middle
/** done: something was done there, and nothing is left. idle: there is nothing to do, and nothing was done. must: the ship may not leave before. no: why this question does not exist here. */
export interface StepView { id: Step; name: string; sign: SignName; done: boolean; idle: boolean; must: boolean; no: string }
/** Always the same five in the same order, so that a number always opens the same one. */
export function stepsOf(s: Session): StepView[] {
  const v = s.view, st = v.stop
  if (!st) return []
  const earth = !st.number, here = st.colony ? v.colonies[st.colony - 1] : null, home = !!here && (here.left > 0 || here.state === 'strong') // somebody who lived here already may still need your people
  const step = (id: Step, name: string, sign: SignName, done: boolean, idle: boolean, must = false, no = ''): StepView => ({ id, name, sign, done: done && !no, idle: idle && !no, must: must && !no, no })
  const nothing = !!st.send.hold && !!st.send.container && !v.colonies.some((c) => !c.help || (!c.ask.problem && !c.ask.hurried)) && !saves(s)
  return [
    step('offer', 'Offer', 'offer', !!st.offer?.answer, false, !!st.offer?.asks, st.offer ? '' : st.number > 1 ? 'This world offers nothing.' : 'Offers begin on the second world.'),
    step('load', 'Load', 'load', (!st.loads || v.stored >= v.capacity) && s.saved.commands.length > 0 && (st.loads < st.allLoads || !st.allLoads), !st.loads || v.stored >= v.capacity),
    step('stay', 'Stay', 'stay', home, v.crews <= N.mustStay, false, earth ? 'From the first world on you can leave people.' : ''),
    step('send', 'Send', 'send', st.send.given.length > 0 && nothing, nothing, false, earth ? 'From the first world on a container can leave.' : ''),
    step('next', 'Next', 'next', st.route !== null, false, !!st.next && st.route === null, st.next ? '' : 'This is the last world.'),
  ]
}
/** What you can do in a flight. The same five places, so that a number always means the same place. */
export interface CanView { id: 'build' | 'crew' | 'open' | 'ask' | 'learn'; name: string; sign: SignName; can: boolean; tip: string }
export function flightOf(s: Session): CanView[] {
  const v = s.view, ready = readyNow(v), ask = v.colonies.filter((c) => c.state !== 'dead' && !c.ask.problem), learn = v.tree.filter((x) => !x.problem), busy = working(v)
  return [
    { id: 'build', name: 'Build', sign: 'build', can: s.can.build, tip: s.can.build ? 'Build a room.' : busy ? `Your people build ${thing(busy.what)} until turn ${busy.done}. One room at a time.` : `You have ${materials(v.stores.materials)}. That is not enough for a room.` },
    { id: 'crew', name: 'Crews', sign: 'crew', can: s.can.staff, tip: s.can.staff ? 'A crew is free, and a room waits for it.' : v.hexes.some((h) => h.waits) ? 'A room has no crew, but nobody is free.' : 'Every room has the crew that it needs.' },
    { id: 'open', name: 'Open', sign: 'open', can: v.containers > 0, tip: v.containers ? `Open a container: ${N.container} food, energy or materials.` : 'You have no container.' },
    { id: 'ask', name: 'Ask', sign: 'ask', can: ready.length > 0, tip: ready.length ? `${list(ready.map((c) => c.name))} ${one(ready.length, 'has', 'have')} a delivery ready for Earth.` : ask.length ? 'You can hurry your people on other worlds, but it hurts them.' : v.colonies.length ? 'Nobody can send anything now.' : 'You have no people on other worlds yet.' },
    { id: 'learn', name: 'Learn', sign: 'tree', can: learn.length > 0, tip: learn.length ? `You can pay for ${learn.length === 1 ? learn[0].name : `one of ${learn.length} improvements`}.` : `You have ${v.knowledge.have} knowledge. That is not enough yet.` },
  ]
}
const thing = (m: Module | 'hull') => (m === 'hull' ? 'a new room' : `the ${MODULE[m]}`)
/** What has to be answered before the ship can leave. */
export const missing = (s: Session): Step[] => stepsOf(s).filter((x) => x.must && !x.done).map((x) => x.id)
/** A child will be lost when you land, and something that you can send from here, or ask for, could still help. */
export function saves(s: Session): boolean {
  const v = s.view, lost = (x: View) => Math.max(...homes(x).map((y) => y.lost)), less = (command: string) => { const x = s.after(command); return typeof x !== 'string' && lost(x) < lost(v) }
  return !!v.stop?.number && lost(v) > 0 && ['home hold', 'home container', ...v.colonies.filter((c) => !c.ask.problem).map((c) => `ask ${c.id}`)].some(less)
}
/** Where the bright button leads: through every question that the player has not seen yet, and then it flies. A choice that is open and has to be made comes first. An offer is always shown, also if you cannot pay for it. */
export function leads(s: Session, open: Step | null): Step | null {
  const must = missing(s), all = stepsOf(s), seen = (x: Step) => s.looked.has(x)
  if (open && must.includes(open)) return open
  const offer = all[0], save = open !== 'send' && !seen('send') && saves(s) ? 'send' : null
  if (offer && !offer.no && !offer.done && !seen('offer') && open !== 'offer') return 'offer'
  return all.find((x) => !x.no && x.id !== open && (x.must ? !x.done : !x.done && !x.idle && !seen(x.id)))?.id ?? save
}
/** The question that comes next by itself, on a new world and after an answer: the first one that nobody has looked at. So you see where you are before the map asks where you go. */
export function nextStep(s: Session): Step | null {
  const all = stepsOf(s).filter((x) => !x.no)
  return (all.find((x) => x.id === 'offer' && !x.done && !s.looked.has('offer')) ?? all.find((x) => !x.done && !x.idle && !s.looked.has(x.id)) ?? all.find((x) => x.must) ?? all.find((x) => !x.done && !x.idle) ?? all.at(-1))?.id ?? null
}
/** What you would leave behind if you flew now. It stops nobody, it only says it. */
function leaving(s: Session): string {
  const v = s.view, st = v.stop
  if (!st) return ''
  const out = [st.loads > 0 && v.stored < v.capacity && supplies(st.loads), st.number > 0 && st.send.left > 0 && (!st.send.hold || !st.send.container || v.colonies.some((c) => !c.help)) && 'your container', readyNow(v).length && 'a delivery that is ready'].filter(Boolean) as string[], short = runsOut(v)
  return short ? `<b class="bad">${short}</b>` : out.length ? `Not used: ${out.join(', ')}.` : ''
}
/** What runs out, short enough for the plate in the corner. The hint on the bright button says all of it. */
function runsOut(v: View): string {
  const { food, energy } = v.short, when = (t: number) => (t === v.turn ? 'this turn' : `on turn ${t}`), dead = v.starve >= v.crews ? 'everybody will starve' : v.starve ? `${crews(v.starve)} will starve` : 'hungry, but nobody dies'
  return food !== null ? `Food ends ${when(food)}: ${dead}.` : energy !== null ? `Energy ends ${when(energy)}: rooms go dark.` : ''
}
const LEADS: Record<Step, string> = { offer: 'the offer', load: 'supplies', stay: 'who stays?', send: 'send help', next: 'pick a world' }
/** One line about the question that comes next. */
const FOR: Record<Step, (v: View) => string> = {
  offer: () => 'Somebody, or something, waits here.', load: (v) => `${cap(supplies(v.stop!.loads))} ${one(v.stop!.loads, 'is', 'are')} left here.`, stay: () => 'They can send help to Earth, once.', send: (v) => `${v.stop!.send.left === 1 ? 'One container' : containers(v.stop!.send.left)} may leave from here.`, next: (v) => (v.stop!.next![0].newSun ? 'Two suns lie ahead.' : 'Two worlds lie ahead.'),
}
const ABOVE: Record<Step, string> = { offer: 'Answer the offer', load: '', stay: '', send: '', next: 'Pick a world' }
/** The next step stands in the corner, and never moves. It is bright, but not if its choice is open already: then the choice comes first. */
export function dialOf(s: Session, flying: boolean, ui: Ui): string {
  const v = s.view, open = ui.menu ? null : ui.step, next = v.stop ? leads(s, open) : null, above = !flying && !!next && next === open, stuck = missing(s).length > 0, to = v.stop?.next && v.stop.route !== null ? v.stop.next[v.stop.route].name : v.flight?.world?.name
  const parts = v.over ? [] : v.stop ? stepsOf(s).map((x, i) => { const state = x.no ? 'gone' : x.must ? 'must' : x.done ? 'done' : x.idle ? 'idle' : 'open'; return { state: `${state} ${x.id === open ? 'now' : ''}`, html: `<button type="button" id="step-${x.id}" data-step="${x.id}" aria-pressed="${x.id === open}" ${x.no ? `disabled` : ''} data-tip="step-of ${x.id}">${icon(x.sign)}<span>${x.name}</span><kbd>${i + 1}</kbd>${x.done ? '<i class="tick" role="img" aria-label="done">✓</i>' : x.must ? '<i class="tick must" role="img" aria-label="needed before you fly">●</i>' : ''}</button>` } })
    : flightOf(s).map((x, i) => ({ state: x.can ? 'can' : 'gone', html: `<button type="button" id="can-${x.id}" data-can="${x.id}" class="${x.can ? 'can' : 'pale'}" data-tip="${x.tip}">${icon(x.sign)}<span>${x.name}</span><kbd>${i + 1}</kbd></button>` }))
  const [n, all] = v.flight ? [v.flight.of - v.flight.left, v.flight.of] : [0, 0]
  const line = v.over ? 'To the result' : flying ? 'Flying' : above ? ABOVE[next!] : next ? `Next: ${LEADS[next]}` : v.stop ? `Fly to ${to ?? 'the edge'}` : `Fly on to ${to ?? 'the edge'}`
  const note = s.note ? `<b class="bad">${clear(s.note)}</b>` : v.over ? '' : flying ? 'Any key makes it faster. Esc stops it.' : above ? 'It must be done before you fly.' : next ? FOR[next](v) : stuck ? '' : v.stop ? leaving(s) || cap(`${arrival(v)}.`) : runsOut(v) ? `<b class="bad">${runsOut(v)}</b>` : cap(`${arrival(v)}.`)
  return `${wheel(parts.map((x) => x.state), n, all)}<div class="ring" role="group" aria-label="${v.stop ? 'Questions at this world' : 'What you can do now'}">${parts.map((x, i) => `<span class="spot ${x.state}" style="--i:${i}">${x.html}</span>`).join('')}</div>
    <button type="button" id="fly" class="${flying ? 'busy' : above ? 'above' : `main ${next ? 'step' : ''}`}" data-go="${v.over ? 'result' : 'next'}" aria-labelledby="says" ${!flying && !next && !v.over && shortage(v) ? `data-tip="${shortage(v)}"` : ''}>${icon(v.over ? 'goals' : next ? stepsOf(s).find((x) => x.id === next)!.sign : 'fly')}${above || flying ? '' : kbd('next')}</button>
    <button type="button" class="quiet" id="undo" data-go="undo" data-tip="Take back your last action of this turn." ${s.canUndo && !flying ? '' : 'disabled'}>${icon('undo')}Undo${kbd('undo')}</button><button type="button" class="quiet" id="end" data-go="end" data-tip="End exactly one turn." ${flying || stuck || v.over ? 'disabled' : ''}>${icon('turn')}1 turn${kbd('end')}</button>
    <div class="plate"><svg class="frame" data-frame="plate" aria-hidden="true"></svg><p id="says">${line}</p><p class="note" role="status">${note}</p></div>`
}

// ------------------------------------------------------------------------------------------------ the console: the five questions
const landing = (v: View) => v.land
const mark = (x: boolean | null, i: number): Mark => (x === null ? 'unknown' : !x ? 'good' : TRAITS[i] === 'air' ? 'dome' : 'bad')
const signOf = (m: Mark) => `<b class="${m}" role="img" aria-label="${SIGN[m][1]}">${SIGN[m][0]}</b>`
/** The five things that count for people, in a row. A gold word is one that Earth looks for. */
export function traits(v: View, x: readonly (boolean | null)[], words = true): string {
  const wants = N.needs[v.need].wants
  return `<div class="traits ${words ? '' : 'short'}">${TRAITS.map((t, i) => `<span class="${wants.includes(i) ? 'wants' : ''}" data-tip="trait ${i} ${mark(x[i], i)}">${icon(t)}${signOf(mark(x[i], i))}${words ? `<small>${t}</small>` : ''}</span>`).join('')}</div>`
}
const GAIN: Record<Gain['side'], SignName | null> = { class: 'class', worlds: 'worlds', ship: 'ship', container: 'container', supplies: 'load', materials: 'materials', energy: 'energy', knowledge: 'knowledge', nothing: null }
const gains = (x: readonly Gain[]) => x.map((g) => `<span class="${g.good ? 'fine' : 'pay'}">${GAIN[g.side] ? icon(GAIN[g.side]!) : ''} ${g.text}</span>`).join('')
/** title: on the ribbon. art: a picture on the left. body: words and buttons. */
export interface Sheet { title: string; art: string; body: string }

function offerSheet(s: Session): Sheet {
  const v = s.view, x = v.stop!.offer!, w = OFFER[x.what], cannot = x.answer ? null : x.yes ?? x.no, says = offerNow(v)
  const pick = (a: 'yes' | 'no') => button(`offer ${a}`, `<b>${w[a].label}</b><span class="gains">${gains(offerGains(v, a))}</span>`, `class="answer ${x.answer === a ? 'on' : ''}" ${x.answer || x[a] ? 'disabled' : ''} aria-pressed="${x.answer === a}"`)
  return { title: 'The offer', art: picture('main', `offer:${x.what}`), body: `<h2>${w.name}${cannot ? ` <small class="bad">${cannot}</small>` : ''}</h2><p>${w.story}</p><div class="pair">${pick('yes')}${pick('no')}</div><p class="why">${cannot ? says.replace(/ You need [^.]*\./, '') : says} ${takeBack(s, 'offer')}</p>` }
}

/** The ground of the world where you are. */
const land = (v: View, inner = '') => { const look = lookOf(v.seed, v.stop!.world.name, v.visited[v.stop!.number].traits); return picture('main', `land:${landOf(look)}`, { tone: look.day, fog: look.fog }, 'land', inner) }
/** What is still missing to arrive with food and energy. It asks only for what this world still has, and for food first: hunger kills, and the dark does not. Dark farms make no food, so without energy also the food can end. */
function until(s: Session): string {
  const v = s.view, all = Math.min(v.stop!.loads * N.load, v.capacity - v.stored), miss = (x: 'food' | 'energy') => Math.max(0, -v.low[x]), want = (x: 'food' | 'energy') => Math.ceil(miss(x) / N.load) * N.load
  return (['food', 'energy'] as const).map((x) => {
    const at = ends(s, x), soon = at !== null && at < landing(v), last = at !== null && at === landing(v), can = x === 'food' ? all : all - want('food')
    const text = miss(x) ? `${cap(x)} ${lasts(v, x).replace(/^not/, 'is not') || 'is short'}${all <= 0 ? `, and ${arrival(v)}` : can <= 0 ? ', but food is more urgent' : want(x) <= can ? `: take ${want(x)} more` : ': take all that you can get'}` : soon ? (x === 'food' ? 'Enough food, but only if the farms have light' : 'Enough energy, but only if nobody starves') : last ? `Enough ${x} for the flight, but not for the turn when you land` : `Enough ${x} until turn ${landing(v)}`
    const bad = miss(x) > 0 || soon
    return `<li class="${bad ? 'bad' : last ? 'pay' : 'fine'}">${icon(x)}<span aria-hidden="true">${bad ? '✕' : last ? '!' : '✓'}</span> ${text}</li>`
  }).join('')
}
function loadSheet(s: Session): Sheet {
  const v = s.view, st = v.stop!, free = v.capacity - v.stored, full = free <= 0, take = st.loads > 0 && !full, pack = take ? s.packing() : [], part = Math.min(N.load, free), sum = (x: Store) => pack.reduce((n, y, i) => n + (y === x ? Math.min(N.load, free - N.load * i) : 0), 0)
  const crates = `<p class="crates" role="img" aria-label="${supplies(st.loads)} left">${Array.from({ length: st.allLoads }, (_, i) => `<i class="${i < st.loads ? '' : 'gone'}">${icon('container')}</i>`).join('')}</p>`
  return { title: 'Take supplies', art: land(v, crates), body: `<h2>${st.loads ? `${supplies(st.loads)} left here <small>of ${st.allLoads}. Each is ${N.load} of one kind</small>` : 'Nothing is left here'}</h2><ul class="until">${until(s)}</ul>
    <div class="take">${STORES.map((x) => button(`load ${x}`, `${icon(x)}<b>+${take ? part : N.load}</b><small>${x}</small>`, take ? '' : 'disabled')).join('')}<button type="button" class="pack" data-go="pack" ${take ? '' : 'disabled'}><b>Pack for me</b><small>${take ? STORES.filter((x) => pack.includes(x)).map((x) => `+${sum(x)} ${x}`).join(', ') : full ? 'The storage is full' : 'Nothing is left'}</small></button></div>
    <p class="why">${full && st.loads ? 'The storage is full. Every new room brings more space.' : `Your storage has ${count(free, 'free place')}.`} ${takeBack(s, 'load', 'pack')}</p>` }
}

/** How many crews make a strong colony here, if you can spare them. */
export function wiseStay(v: View): number {
  const here = v.stop!.colony ? v.colonies[v.stop!.colony - 1] : null, most = v.crews - N.mustStay
  return Math.max(1, Math.min(most, v.stop!.deaths + 2 - (here?.natives ?? 0) - (here?.left ?? 0)))
}
function staySheet(s: Session, ui: Ui): Sheet {
  const v = s.view, st = v.stop!, here = st.colony ? v.colonies[st.colony - 1] : null, most = v.crews - N.mustStay, closed = !!here && (!!here.sent || here.helped), home = (here?.left ?? 0) + (here?.natives ?? 0)
  const n = Math.max(1, Math.min(most, ui.stay ?? wiseStay(v))), can = most > 0 && !closed, tried = can && (!here || ui.stay !== null) ? s.after(`leave ${n}`) : v, plan = typeof tried === 'string' ? v : tried // with people here already, more of them are a new idea, and only that idea is shown
  const c = plan.colonies.find((x) => x.here), all = home + (plan === v ? 0 : n), alive = c?.alive ?? 0
  const figures = Array.from({ length: Math.min(all, 9) }, (_, i) => person(i + st.number * 3, `${i >= alive ? 'dies' : ''} ${i < home ? '' : 'plan'}`, `--row:${i % 2}`, st.world.traits[0] === true)).join('')
  const facts = !c ? '' : (() => {
    const lose = v.hexes.filter((h) => h.crew && !plan.hexes.find((x) => x.q === h.q && x.r === h.r)?.crew).map((h) => h.module!), points = plan.sides.worlds.count - v.sides.worlds.count
    const li = (sign: SignName, text: string) => `<li>${icon(sign)}<span>${text}</span></li>`
    return `<ul class="facts">${li('worlds', `<b class="${c.state === 'strong' ? 'fine' : c.state === 'dead' ? 'bad' : 'pay'}">${c.state === 'strong' ? 'A strong colony' : c.state === 'struggling' ? 'A struggling colony' : 'Nobody would live'}</b>${points ? `, ${sign(points)} ${one(Math.abs(points), 'point', 'points')}` : ''}`)}
      ${c.state === 'dead' ? '' : li('class', c.sent ? 'They have sent their delivery' : c.readyIn ? (st.last && c.readyIn > v.land - v.turn ? 'Their delivery is not ready before you reach the edge' : `In ${turns(c.readyIn)} they can send Earth ${steps(c.ask.steps)}`) : `They can send Earth ${steps(c.ask.steps)}`)}${li('ship', `${plan === v ? crewsDo(plan.crews, 'is', 'are') : crewsDo(plan.crews, 'stays', 'stay')} aboard${lose.length ? `. <b class="pay">${emptied(v, lose)}</b>` : ''}`)}</ul>`
  })()
  const stepper = !can ? '' : `<div class="stepper"><button type="button" id="stay-less" data-stay="${n - 1}" aria-label="One crew less" ${n > 1 ? '' : 'disabled'}>−</button><p><b>${n}</b><small>${people(n)} people</small></p><button type="button" id="stay-more" data-stay="${n + 1}" aria-label="One crew more" ${n < most ? '' : 'disabled'}>+</button>
      ${button(`leave ${n}`, `Leave ${here ? count(n, 'more crew') : `${crews(n)} here`}`, 'class="leave"')}</div>`
  return { title: 'Who stays here for good?', art: land(v, `<div class="figures" aria-hidden="true">${figures}</div>`), body: `<div class="cols"><div>${traits(v, st.world.traits)}<p class="why">${dangerLine(st.world.traits, st)}${st.world.wanted ? ' <b class="pay">Earth looks for such a world.</b>' : ''}</p>${closed ? '<p class="why">They have sent something already, or you have helped them, so nobody can join them.</p>' : most < 1 ? `<p class="why">At least ${crews(N.mustStay)} must stay aboard.</p>` : ''}</div>
    <div>${here ? `<p><b>${here.alive ? crewsDo(here.alive, 'lives', 'live') : 'Nobody lives'} here.</b></p>` : ''}${stepper}${facts}${takeBack(s, 'leave')}</div></div>` }
}

/** Your people: a list, and the card of one of them. */
function peopleOf(s: Session, ui: Ui): string {
  const v = s.view, list = s.order.flatMap((id) => v.colonies.find((c) => c.id === id) ?? []), open = openColony(s, ui)
  return `<div class="folk" role="group" aria-label="Your people on other worlds">${list.map((c) => colonyLine(v, c, c === open, 'near')).join('')}</div>${open ? colonyCard(s, open) : ''}`
}
function sendSheet(s: Session, ui: Ui): Sheet {
  const v = s.view, st = v.stop!, store = v.home.store, from = (['hold', 'container'] as const).find((x) => !st.send[x]), sent = from ? s.after(`home ${from}`) : '', by = better(N.containerSteps, st.send.counts, ` on turn ${typeof sent === 'string' ? v.turn + v.travel : sent.home.flying.at(-1)!.arrives}`), { given, left, of } = st.send
  const send = (from: 'hold' | 'container', name: string, sign: SignName) => { const no = st.send[from]; return button(`home ${from}`, `${icon(sign)}<span><b>${name}</b><small class="${no || st.send.counts ? '' : 'pay'}">${no && left ? no : by}</small></span>`, `class="send" ${no ? 'disabled' : ''}`) }
  const boxes = `<p class="boxes">${Array.from({ length: of }, (_, i) => `<span class="${i < given.length ? 'gone' : ''}">${icon('container')}${i < given.length ? `<b class="fine">✓ to ${given[i]}</b>` : ''}</span>`).join('')}<small>${left ? `${left === 1 ? 'One container' : containers(left)} may leave from this world: to Earth, or to a colony that struggles.` : `All that may leave is on its way. ${st.last ? 'No other one leaves before the edge.' : 'The next one can leave from the next world.'}`}</small></p>`
  return { title: 'Who gets your container?', art: '', body: `<div class="cols ${v.colonies.length ? 'sends' : ''}"><div>${boxes}${left ? `<div class="list">${send('hold', `Earth: ${N.container} of your ${store}`, store)}${v.containers ? send('container', `Earth: ${v.containers === 1 ? 'your closed container' : 'one of your closed containers'}`, 'container') : ''}</div>` : ''}${takeBack(s, 'home')}</div>
    ${v.colonies.length ? peopleOf(s, ui) : `<div class="none">${icon('colonies')}<p class="why">You have left nobody yet. People you leave on a world can send Earth up to ${steps(N.sends.wanted)}, but only once.</p></div>`}</div>` }
}

/** The next two worlds side by side: the same row says the same thing about both. */
function nextSheet(s: Session): Sheet {
  const v = s.view, st = v.stop!, next = st.next!
  const world = (w: Glimpse, i: 0 | 1) => {
    const [good, bad] = sunShort(w.sun), row = (sign: SignName, text: string, more = '') => `<span class="row ${more}">${icon(sign)}<span>${text}</span></span>`, lost = w.home.lost, ready = w.ready.filter((x) => x !== w.home.takes) // Earth takes that one's delivery before you can ask
    return button(`route ${i ? 'right' : 'left'}`, `${picture(`next-${st.number}-${i}`, `ball:${st.number}-${i}`, { look: lookOf(v.seed, w.name, w.traits), back: 1, radius: 0.8 }, 'planet')}<span class="words"><span class="head"><b class="name">${w.name}</b><span>${sunSign(w.sun)} ${SUN[w.sun].name}</span></span>${w.newSun ? `<span class="sunline"><span class="fine">✓ ${good}</span> <span class="bad">✕ ${bad}</span></span>` : ''}
      ${w.hole ? row('hole', `<b>Past the black hole: ${turns(w.turns)}</b> for you, ${w.outside} outside. You land on turn ${w.land}`, 'pay') : row('time', `<b>${turns(w.turns)}</b>, you land on turn ${w.land}`)}
      <span class="both">${w.rock ? row('rock', '<b>An asteroid:</b> it kills most people', 'pay') : traits(v, w.traits, false)}<span class="haul" data-tip="${w.loads === null ? 'As long as a sign of a world is not known, you cannot tell how many supplies it has.' : `It has ${supplies(w.loads)} for you.`}">${icon('load', 'supplies')}<b>${w.loads ?? '?'}</b><small> ${one(w.loads ?? 2, 'supply', 'supplies')}</small></span></span>
      ${w.offer ? row('offer', offerFar(w.offer)) : ''}${row('class', `${stepName(v.need, w.home.step)} then: ${lost ? `${children(lost)} lost` : 'nobody is lost'}${w.home.takes ? `, and ${w.home.takes} has to send` : ''}`, lost ? 'bad' : 'fine')}
      ${ready.length ? row('colonies', `Ready then: ${list(ready)}`, 'fine') : ''}${w.wanted ? row('earth', '<b>Earth looks for such a world</b>', 'pay') : ''}</span>`, `class="world ${st.route === i ? 'on' : ''}" aria-pressed="${st.route === i}"`)
  }
  return { title: next[0].newSun ? 'Which sun next?' : 'Which world next?', art: '', body: `<div class="worlds">${world(next[0], 0)}${world(next[1], 1)}</div>` }
}
/** What a world offers, in one line that nobody can read wrong: "costs" stands with what it pays for. */
export function offerFar(x: keyof typeof OFFER): string {
  const O = N.offers
  switch (x) {
    case 'valley': return `The quiet valley: you get ${crews(O.valley.crews)}, for ${supplies(O.valley.loads)}`
    case 'settlers': return `The lost settlers: ${crews(O.settlers.crews)} comes aboard. Or it stays as a colony, for ${supplies(O.settlers.loads)}`
    default: return `${OFFER[x].name}: ${OFFER[x].far.replace(/^[^:]*: /, '').replace(/ \(costs ([^)]*)\)/g, ', for $1')}`
  }
}
const SHEET: Record<Step, (s: Session, ui: Ui) => Sheet> = { offer: offerSheet, load: loadSheet, stay: staySheet, send: sendSheet, next: nextSheet }

// ------------------------------------------------------------------------------------------------ the console: a room, a free place, a store
const LOUD: (Module | 'hull')[] = ['reactor', 'workshop']
/** The picture of a room as it is on your ship now. */
export const roomShot = (v: Pick<View, 'levels'>, m: Kind | 'hull' | 'site') => (m === 'hull' ? 'room:bare' : m === 'site' ? 'room:site' : `room:${m}_${v.levels[m]}`)
/** The rooms that can be built, side by side: a picture, the price, what it brings, and what it uses. The whole note is a hint. */
function optionList(v: View, key: string, all: Option[]): string {
  return `<div class="options">${all.map((x) => {
    const beds = x.beds || x.what === 'homes' ? `<span class="${x.beds > 0 ? 'fine' : 'bad'}">${x.beds > 0 ? '+' : x.beds ? '−' : ''}${count(Math.abs(x.beds), 'bed')}${x.beds < 0 && LOUD.includes(x.what) ? ', loud' : ''}</span>` : '', gain = ONCE.includes(x.what) && v.hexes.some((h) => h.module === x.what || h.job?.what === x.what) ? 'one is enough' : roomGain(x.what, v), uses = x.what === 'hull' ? 0 : N.uses[x.what], crewed = x.what !== 'hull' && needsCrew(v, x.what)
    return button(`build ${key} ${x.what}`, `${picture(`build-${x.what}`, roomShot(v, x.what), { cold: x.problem ? 0.7 : 0 }, 'shot')}<b class="name">${x.what === 'hull' ? 'Empty room' : cap(MODULE[x.what])}</b><small>${gain || beds || '&nbsp;'}</small><small>${gain && beds ? beds : ''}${uses ? `<span>−${uses}${icon('energy', 'energy')}</span>` : ''}${crewed ? `<span>−1${icon('crews', 'crew')}</span>` : ''}</small><span class="cost">${icon('materials', 'materials')}<b>${x.cost}</b></span>`, `data-tip="price ${key} ${x.what}" ${x.problem ? 'disabled' : ''}`)
  }).join('')}</div>`
}
const needsCrew = (v: View, m: Module) => ['workshop', 'lab'].includes(m) || (m === 'farm' && v.levels.farm !== 'a') || (m === 'reactor' && v.levels.reactor !== 'a')
/** What the prices have in them already. */
function prices(v: View, all: Option[], outside = false): string {
  const dim = v.hexes.filter((x) => x.module === 'workshop' && x.works), off = all.some((x) => x.full > x.cost)
  return off ? `Your workshop makes each price ${v.makes.workshop} lower${outside ? ', for the place and for the room' : ''}.` : dim.length && dim.every((x) => x.dim) ? 'The workshop was dark last turn, so it does not help now.' : ''
}
/** No light: at the end of this turn, or at the end of the last one, and then a workshop, a lab or a telescope is of no use now. */
const dark = (h: View['hexes'][number]) => (h.dark ? '<p class="bad">It goes dark this turn: there is not enough energy.</p>' : h.dim && (h.module === 'workshop' || h.module === 'telescope') ? `<p class="bad">It was dark last turn, so ${h.module === 'workshop' ? 'nothing is cheaper now' : 'it showed nothing new'}.</p>` : '')
const LEVEL = (x: 1 | 2 | 'a' | 'b') => (x === 1 ? 1 : x === 2 ? 2 : 3)
/** What this kind of room can become: the same four steps as in the tree. */
function steps3(v: View, kind: Kind): string {
  const all = v.tree.filter((x) => x.room === kind)
  return `<div class="grow"><h3 class="caps">Better ${kind === 'engines' ? 'engines' : MODULE[kind].replace(/s?$/, 's')}</h3>${all.map((x) => `<button type="button" class="node ${x.state} ${x.problem ? '' : 'can'}" data-node="${x.key}" data-tip="node ${x.key}"><b>${x.name}</b><small>${shortOf(x)}</small><span class="cost">${x.state === 'learned' ? '✓' : x.state === 'closed' ? 'closed' : `${icon('knowledge', 'knowledge')}${x.price}`}</span></button>`).join('')}</div>`
}
/** What a click on a room or on a number at the top opens. */
export function menuOf(s: Session, ui: Ui): Sheet {
  const v = s.view, key = ui.menu!
  if (key === 'hold') return holdSheet(s)
  if (key === 'people') return { title: 'Your people on other worlds', art: '', body: v.colonies.length ? `<div class="cols two">${peopleOf(s, ui)}</div>` : `<div class="none">${icon('colonies')}<p class="why">You have left nobody yet.</p></div>` }
  if (key === 'turn') return turnSheet(s)
  if (key === 'food' || key === 'energy' || key === 'crews' || key === 'materials' || key === 'knowledge') return sumSheet(s, key)
  const [at, change] = key.split(' '), [q, r] = at.split(',').map(Number), h = v.hexes.find((x) => x.q === q && x.r === r), all = s.options(q, r), have = `You have ${materials(v.stores.materials)}.`, busy = working(v)
  const job = h?.job ?? (v.extra?.q === q && v.extra.r === r ? v.extra : null)
  if (job) return { title: cap(MODULE[job.what]), art: picture('main', roomShot(v, 'site')), body: `<h2>Ready on turn ${job.done}</h2><p>Your people are building ${job.what === 'homes' ? 'them' : 'it'}. They build one room at a time.</p>${takeBack(s, `build ${at}`)}` }
  const poor = all.length > 0 && all.every((x) => x.problem), why = busy ? `<b class="pay">Your people build ${thing(busy.what)} until turn ${busy.done}. One room at a time.</b>` : poor ? `<b class="bad">${have} That is not enough yet.</b>` : have
  if (!h) {
    const more = v.levels.engines !== 'b' && Math.ceil((v.hexes.length + 1) / N.perEngine) > Math.ceil(v.hexes.length / N.perEngine) ? ` The engines need ${N.engine} energy more.` : '', t = all.find((x) => x.what !== 'hull')?.turns, t1 = all.find((x) => x.what === 'hull')?.turns
    return { title: 'Make the ship bigger', art: '', body: `<p class="lead">${why} ${t ? `A room here takes ${turns(t)}, an empty one ${t1}.` : ''}${more} ${prices(v, all, true)}</p>${optionList(v, at, [...all.filter((x) => x.what !== 'hull'), ...all.filter((x) => x.what === 'hull')])}` }
  }
  if (!h.module || (change && all.length)) return { title: h.module ? `Change the ${MODULE[h.module]}` : 'What goes into this room?', art: '', body: `<p class="lead">${why} ${all[0] ? `It takes ${turns(all[0].turns)}.` : ''} ${prices(v, all)}${h.module ? ` <b class="pay">The ${MODULE[h.module]} ${h.module === 'homes' ? 'are' : 'is'} gone as soon as the work starts.</b>` : ''}</p>${optionList(v, at, all)}` }
  const m = h.module, crewed = needsCrew(v, m), what = `<small>${cap(crewChange(m, !h.crew, h.steady && !h.dark && !(m === 'workshop' && h.dim), v.makes, v.levels.homes === 'b' && v.hexes.some((x) => x.module === 'homes' && !x.dark) ? 1 : 0))}</small>`, level = v.levels[m], learned = v.tree.filter((x) => x.room === m && x.state === 'learned').map((x) => x.name)
  const crew = !crewed ? `<p class="fine">${['farm', 'reactor'].includes(m) ? '✓ It works without a crew.' : ''}</p>` : h.crew ? button(`crew ${at} off`, `${icon('crew')}<span><b>Take the crew off</b>${what}</span>`, 'class="tall"') : button(`crew ${at} on`, `${icon('crew')}<span><b>Put a crew here</b>${v.idle ? what : '<small>Every crew has work. Take one off another room first.</small>'}</span>`, `class="tall" ${v.idle ? '' : 'disabled'}`)
  return { title: cap(MODULE[m]), art: picture('main', roomShot(v, m), { cold: h.dark ? 1 : h.waits ? 0.7 : 0 }, 'room', `<p class="tag">Level ${LEVEL(level)}</p>`), body: `<div class="cols"><div><h2>${m === 'homes' ? count(h.beds, 'bed') : m === 'antenna' ? 'Your line to Earth' : cap(roomGain(m, v).replace(/^\+/, ''))}${learned.length ? ` <small>${learned.join(', ')}</small>` : ''}</h2>${dark(h) || `<p class="about">${roomNote(m, v)}</p>`}${crew}${all.length ? `<button type="button" class="tall" data-go="change">${icon('build')}<span><b>Change this room</b></span></button>` : ''}</div><div>${steps3(v, m)}${takeBack(s, `crew ${at}`)}</div></div>` }
}

/** Where a number at the top comes from: the sum of one turn, line by line. */
function sums(v: View, what: 'food' | 'energy'): string {
  const works = (m: Module) => v.hexes.filter((h) => h.module === m && h.works && !h.dark).length, starts = (m: Module) => v.hexes.filter((h) => h.module === m && h.crew && !h.works).length, each = v.makes[what === 'food' ? 'farm' : 'reactor']
  const later = (m: Module) => (starts(m) ? `<p>From the next turn on ${starts(m) === 1 ? `one more ${m} works` : `${starts(m)} more ${m}s work`}: ${sign(starts(m) * each)}.</p>` : '')
  const rows: [string, number][] = what === 'food'
    ? [[`${count(works('farm'), 'farm')} at work, ${each} each`, v.year.made.food], [v.levels.homes === 'b' ? 'Crews with work eat, 1 each' : `${crewsDo(v.crews, 'eats', 'eat')}, 1 each`, -v.year.used.people]]
    : [[`${count(works('reactor'), 'reactor')} at work, ${each} each`, v.year.made.energy], ['Rooms in use, 1 each', -v.year.used.modules], [v.levels.engines === 'b' ? 'Your engines need none' : `Engines, ${N.engine} for every ${N.perEngine} rooms`, -v.year.used.engines]]
  const saved = v.year[what] - rows.reduce((sum, [, n]) => sum + n, 0), off = v.year.dark.length
  if (what === 'energy' && off && saved > 0) rows.push([`${count(off, 'room')} ${one(off, 'goes', 'go')} dark`, saved]) // so the rows add up also when there is too little
  const room = v.capacity - v.stored, first = Math.max(0, Math.min(v.year.energy, room)), lost = what === 'energy' ? v.year.energy - room : v.year.food - (room - (v.year.energy > 0 ? first : v.year.energy)) // energy goes into the storage first
  const full = v.year[what] > 0 && lost > 0 ? `<p class="bad">The storage is full, so ${Math.min(lost, v.year[what])} of it is lost.</p>` : ''
  return `<table class="sum"><tbody>${rows.map(([t, n]) => `<tr><td>${t}</td><td>${sign(n)}</td></tr>`).join('')}</tbody><tfoot><tr><td>This turn</td><td>${sign(v.year[what])}</td></tr></tfoot></table>${full}${later(what === 'food' ? 'farm' : 'reactor')}${what === 'food' && v.year.food > 0 && v.short.food !== null ? `<p>It ends on turn ${v.short.food} all the same, because ${v.bornAt !== null && v.bornAt <= v.short.food ? 'every new crew eats too' : 'farms go dark before that'}.</p>` : ''}`
}
/** When the next crew grows up, and if it takes the last bed: new homes may be ready by then, or a loud room next to them. */
function bornNext(s: Session): string {
  const at = s.view.bornAt!, then = s.at(at)
  return `The next one grows up on turn ${at}${then && then.crews >= then.beds ? ', and then the homes are full' : ''}.`
}
export function sumSheet(s: Session, what: 'food' | 'energy' | 'crews' | 'materials' | 'knowledge'): Sheet {
  const v = s.view, free = N.freeHungry - v.log.filter((l) => l.hungry).length, title = cap(what), of = ({ food: 'farm', energy: 'reactor', crews: 'homes', materials: 'workshop', knowledge: 'lab' } as const)[what], art = picture('main', roomShot(v, of), {}, 'room')
  if (what === 'food') return { title, art, body: `<div class="cols"><div><h2>${v.stores.food} food aboard</h2>${sums(v, 'food')}</div><p class="why">${free > 0 ? `${free === N.freeHungry ? 'The first' : 'You still have'} ${turns(free)} without food ${free === N.freeHungry ? 'cost nobody. Every later one costs a crew' : 'before people die'}.` : 'From now on every turn without food costs a crew.'} More farms help${(v.stop ? !v.stop.last : v.flight?.world) ? ', and supplies from the next world' : ''}.</p></div>` }
  if (what === 'energy') return { title, art, body: `<div class="cols"><div><h2>${v.stores.energy} energy aboard</h2>${sums(v, 'energy')}</div><p class="why">Reactors and empty rooms use none, and neither does a room that waits for its crew. Without energy rooms go dark, the workshop first and the farms last.</p></div>` }
  if (what === 'materials') return { title, art, body: `<div class="cols"><div><h2>${materials(v.stores.materials)} aboard</h2>${tipOf(s, 'materials').replace(/^<b>.*?<\/b>/, '')}</div><p class="why">Nobody makes materials. You take them as supplies, from a container, or from an offer. Click a <b>+</b> on your ship to build.</p></div>` }
  if (what === 'knowledge') { const on = v.hexes.filter((h) => h.module === 'lab' && h.works && !h.dark).length; return { title, art, body: `<div class="cols"><div><h2>${v.knowledge.have} knowledge</h2><p>${count(on, 'lab')} at work ${one(on, 'makes', 'make')} ${v.knowledge.each} at the end of this turn. It takes no room, and it never gets lost.</p><button type="button" class="tall" data-go="tree">${icon('tree')}<span><b>See what you can learn</b><small>${v.tree.filter((x) => !x.problem).length || 'nothing'} can be paid now</small></span></button></div><p class="why">You pay with it for better rooms. Each kind of room gets better twice, and the second time you pick one of two.</p></div>` } }
  const jobs = v.hexes.filter((h) => h.crew).length
  return { title, art, body: `<div class="cols"><div><h2>${crews(v.crews)}, ${people(v.crews)} people</h2><p>${crewsDo(jobs, 'has', 'have')} work in a room, ${v.idle ? `and ${v.idle} ${one(v.idle, 'is', 'are')} free` : 'and nobody is free'}.</p><p>There are beds for ${v.beds}. ${noBirth(v) ? `<b>${noBirth(v)}.</b>` : `A new crew needs ${turns(birthTurns(v))}. ${bornNext(s)}`}</p></div><p class="why">A free crew starts in a new room by itself. Click a room to move its crew. If you leave people on a world, those without work go first.</p></div>` }
}
/** What a container may turn into. */
const unpack = (v: View) => { const free = v.capacity - v.stored, part = free > 0 ? Math.min(N.container, free) : N.container; return `<div class="three">${STORES.map((x) => button(`open ${x}`, `${icon(x)} <b>+${part}</b><small>${x}</small>`, `aria-label="Open it for ${part} ${x}" ${free > 0 ? '' : 'disabled'}`)).join('')}</div>${part < N.container ? `<p class="pay">Only ${part} of ${N.container} fit. The rest would be lost.</p>` : ''}` }
function holdSheet(s: Session): Sheet {
  const v = s.view
  return { title: 'Storage', art: picture('main', 'room:bare'), body: `<div class="cols"><div><h2>${v.containers ? `Open a container <small>You have ${v.containers}</small>` : 'No container'}</h2>${v.containers ? `${unpack(v)}<p class="why">${leaves(v) ? `${v.containers === 1 ? 'It' : 'One of them'} can also leave from ${leaves(v)}, for Earth or for a colony.` : ''}</p>` : `<p class="why">${s.last.startsWith('open') ? 'The container is open.' : `Some offers bring a closed container, and so do strong colonies. It is full already: ${N.container} food, energy or materials.`}</p>`}${takeBack(s, 'open')}</div>
    <div><h2>${count(v.capacity - v.stored, 'place')} free <small>of ${v.capacity}. Every room brings ${N.hold}</small></h2><p class="why">You can throw something away, to make room.</p><div class="three">${STORES.map((x) => button(`drop ${x} ${Math.min(N.load, v.stores[x])}`, `${icon(x)} <b>−${Math.min(N.load, v.stores[x])}</b><small>${x}</small>`, `aria-label="Throw away ${x}" ${v.stores[x] ? '' : 'disabled'}`)).join('')}</div>${takeBack(s, 'drop')}</div></div>` }
}
/** Where you are in the run: the flight, what comes next, and the two clocks. */
function turnSheet(s: Session): Sheet {
  const v = s.view, w = v.flight?.world, next = v.coming, late = v.outside + 1 !== v.turn
  const list = next.length ? `<ol class="coming">${next.slice(0, 7).map((c) => `<li><b>${c.turn}</b> ${comingText(c)}</li>`).join('')}</ol>` : '<p class="why">Nothing until then.</p>'
  return { title: `Turn ${v.turn}`, art: w ? picture('main', `ball:flight-${v.visited.length}`, { look: lookOf(v.seed, w.name, w.traits), back: 1, radius: 0.86 }, 'planet') : v.sun ? picture('main', `sun:${v.sun}`, {}, 'planet') : '', body: `<div class="cols"><div><h2>${w ? w.name : v.stop ? v.stop.world.name : 'The edge'}</h2>${w ? `<p>You land on turn ${w.land}. ${w.rock ? 'It is an asteroid.' : ''}</p>${traits(v, w.traits)}${w.offer ? `<p class="why">${offerFar(w.offer)}.</p>` : ''}` : v.stop ? `<p>${sight(v)}</p>` : '<p>The last flight. There the children are counted one last time, and it ends.</p>'}${late ? `<p class="pay">Outside it is turn ${v.outside + 1}: near the black hole time ran slowly for you.</p>` : ''}</div><div><h3 class="caps">Coming up</h3>${list}</div></div>` }
}

/** What stands in the console now, or null: then it is closed. */
export function consoleOf(s: Session, ui: Ui): (Sheet & { key: string }) | null {
  if (s.view.over) return null
  if (ui.menu) return { ...menuOf(s, ui), key: ui.menu }
  const x = ui.step && stepsOf(s).find((y) => y.id === ui.step && !y.no)
  return x ? { ...SHEET[x.id](s, ui), key: x.id } : null
}
/** What the console is about: a question, a list of rooms to build, or something else. Only for its looks. */
export const kindOf = (key: string, body: string) => (/^(offer|load|stay|send|next)$/.test(key) ? key : body.includes('class="options"') ? 'build' : /^-?\d/.test(key) ? 'room' : 'sum')

// ------------------------------------------------------------------------------------------------ the tree: how every kind of room gets better
/** What an improvement does, in the few words that fit on its picture. The whole sentence stands below the tree. */
export function shortOf(x: TreeNode): string {
  const n = x.value
  const says: Record<string, string> = {
    'double-decks': `+${n} beds each`, nursery: `a new crew every ${turns(n)}`, 'sleeping-hall': 'only whoever works eats', 'tall-farms': `+${n} food each`, 'harvest-robots': 'no crew needed', 'night-harvest': `+${n} food each, once more`, 'hot-core': `+${n} energy each`, 'self-running-core': 'no crew needed', 'twin-core': `+${n} energy each, once more`,
    'big-tools': `building costs ${n} less`, 'fast-hands': `every job ${turns(n)} faster`, 'container-press': `${n} containers from each world`, 'big-mirror': `you see all ${n} signs of a world`, 'survey-probes': `+${n} supplies on each world`, 'landing-maps': `${n} danger kills nobody`,
    'clear-line': `colonies ready ${turns(n)} sooner`, 'good-advice': `each delivery +${count(n, 'step')}`, 'radio-school': `${n} child less lost each time`, 'second-bench': `+${n} knowledge each`, 'field-lab': `+${n} knowledge at each landing`, 'seed-boxes': `strong again in ${turns(n)}`, 'ion-engines': `flights ${turns(n)} shorter`, 'star-engines': `${turns(n)} shorter, once more`, 'cold-engines': 'engines use no energy',
  }
  return says[x.key] ?? x.says
}
const FIRST: Record<Kind, (v: View) => string> = { homes: () => `beds for ${N.room}`, farm: () => `${N.farm} food a turn`, reactor: () => `${N.reactor} energy a turn`, workshop: () => `building costs ${N.workshop} less`, telescope: () => `you see ${N.seen} signs of a world`, antenna: () => 'your line to Earth', lab: () => `${N.lab} knowledge a turn`, engines: () => `${N.engine} energy for ${N.perEngine} rooms` }
/** Eight columns, from level 1 over level 2 to the choice of two. picked: the improvement that stands below. */
export function tree(s: Session, picked: string): string {
  const v = s.view, x = v.tree.find((y) => y.key === picked) ?? null
  const node = (y: TreeNode) => {
    const price = y.state === 'learned' ? '<span class="cost fine">✓ learned</span>' : y.state === 'closed' ? '<span class="cost">closed</span>' : `<span class="cost ${y.state === 'open' && !y.problem ? 'can' : ''}">${y.state === 'later' ? icon('lock') : icon('knowledge')}${y.price}</span>`
    return `<button type="button" class="node ${y.state} ${y.problem ? '' : 'can'} ${y === x ? 'on' : ''}" data-node="${y.key}" aria-pressed="${y === x}" data-level="${y.level}">${picture(`tree-${y.room}-${y.level}`, `room:${y.room}_${y.level}`, { cold: y.state === 'learned' ? 0 : y.state === 'open' ? 0.15 : y.state === 'later' ? 0.55 : 1, zoom: 0.86 }, 'shot')}<b class="name">${y.name}</b><small>${shortOf(y)}</small>${price}</button>`
  }
  const column = (k: Kind) => {
    const [a, b, c] = v.tree.filter((y) => y.room === k), has = (y: TreeNode) => y.state === 'learned'
    return `<div class="kind"><div class="node base learned" data-level="1">${picture(`tree-${k}-1`, `room:${k}_1`, { zoom: 0.86 }, 'shot')}<b class="name">${icon(k)}${cap(MODULE[k])}</b><small>${FIRST[k](v)}</small></div><i class="join ${has(a) ? 'on' : ''}"></i>${node(a)}<i class="join fork ${has(b) ? 'left' : has(c) ? 'right' : ''}"><u>one of two</u></i>${node(b)}${node(c)}</div>`
  }
  const need = x && x.state === 'open' && x.problem ? x.price - v.knowledge.have : 0, wait = need && v.knowledge.each ? Math.ceil(need / v.knowledge.each) : 0
  const says = !x ? '<p class="why">Click a picture to see what it does. What you learn counts at once, for every room of its kind, and it stays.</p>'
    : `<div><h3>${x.name} <small>${cap(MODULE[x.room])}, level ${LEVEL(x.level)}</small></h3><p>${improvementLine(x)}${x.state === 'closed' || x.state === 'later' ? ` <b class="pay">${x.problem}</b>` : x.level !== 2 && x.state === 'open' ? ' <b class="pay">If you take it, the other one is closed for this run.</b>' : ''}</p></div>${x.state === 'learned' ? `<p class="fine"><b>✓ You have learned it.</b></p>${takeBack(s, `improve ${x.key}`)}` : x.state === 'open' ? button(`improve ${x.key}`, `<b>Learn</b><small>${need ? `${need} knowledge missing${wait ? `, about ${turns(wait)}` : ''}` : `for ${x.price} knowledge`}</small>`, `class="${need ? '' : 'main'} learn" ${need ? 'disabled' : ''}`) : ''}`
  return `<header class="know">${icon('knowledge')}<b>${v.knowledge.have}</b><span>knowledge<small>${sign(v.knowledge.each)} at the end of this turn</small></span></header><div class="kinds">${KINDS.map(column).join('')}</div><footer class="says">${says}</footer>`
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
const STEP_SAYS: Record<Step, string> = { offer: 'What do you say to the offer of this world?', load: 'What do you take from this world?', stay: 'Who stays here for good?', send: 'Who gets your container? And what do your people send?', next: 'Where do you fly next?' }
/** What a hint says when the mouse rests on something, or the key focus is on it. Any other key is the text itself. */
export function tipOf(s: Session, key: string): string {
  const v = s.view, more = '<p class="why">Click it for more.</p>', [kind, a = '', b = ''] = key.split(' ')
  switch (kind) {
    case 'food': case 'energy': return `<b>${cap(kind)}: ${v.stores[kind]}${v.short[kind] !== null ? `, ${lasts(v, kind)}` : s.dry[kind] ? ', enough for the flight, but not for the turn when you land' : ''}</b>${sums(v, kind)}${more}`
    case 'crews': return `<b>${crews(v.crews)}, ${people(v.crews)} people</b><p>${v.idle ? `${v.idle} ${one(v.idle, 'has', 'have')} no work.` : 'Everybody has work.'} ${noBirth(v) ? `${noBirth(v)}.` : `Beds for ${v.beds}. ${bornNext(s)}`}</p>${more}`
    case 'materials': {
      const { inside, outside } = s.room, busy = working(v)
      return `<b>Materials: ${v.stores.materials}</b><p>They build rooms.${inside === null ? '' : ` To fill an empty room costs ${inside} now.`}${outside === null ? '' : ` A new room outside, with something in it, costs ${outside} now. The bigger the ship is, the more it costs.`}</p>${busy ? `<p class="why">Your people build one room at a time, and they are busy until turn ${busy.done}.</p>` : ''}`
    }
    case 'knowledge': return `<b>Knowledge: ${v.knowledge.have}, ${sign(v.knowledge.each)} this turn</b><p>Your labs make it, and you pay with it for better rooms.</p>${more}`
    case 'hold': return `<b>Storage: ${v.stored} of ${v.capacity} used</b><p>${v.containers ? `You have ${containers(v.containers)}. Each is full already: ${N.container} food, energy or materials.` : `Food, energy and materials share it. Every room brings ${N.hold}.`}</p>${more}`
    case 'turn': return `<b>Turn ${v.turn}</b><p>${v.over ? 'The run is over.' : cap(`${arrival(v)}.`)}${v.outside + 1 !== v.turn ? ` Outside it is turn ${v.outside + 1}: Earth and your people on other worlds live by that clock.` : ''}</p>${more}`
    case 'worse': return `<b>${v.home.step === N.lost.length - 1 ? 'It cannot get worse' : `Worse in ${turns(v.home.next)}`}</b><p>On Earth it gets 1 step worse every ${turns(v.home.every)}, also while you fly. What reaches Earth makes it better again.</p>`
    case 'class': { const away = awaySeats(v).length; return `<b>${children(v.home.children)} in the class</b><p>${v.home.children < N.children ? `Lost for good: ${list(lostNames(v))}.` : 'Nobody is lost.'}${away ? ` ${cap(children(away))} ${one(away, 'stays', 'stay')} at home for now, ${HUNGRY[v.need]}. They come back when it gets better.` : ''}</p><p class="why">Click to see it large.</p>` }
    case 'step': { const i = Number(a); return `<b>${NEED[v.need].say[i]}</b><p>${N.lost[i] ? `If it is like this when you land, ${children(N.lost[i])} ${one(N.lost[i], 'is', 'are')} lost.` : 'Nobody is lost.'}${i === N.lost.length - 1 ? ' And Earth takes a delivery itself, from the first colony that has not sent one.' : ''}</p><p class="why">Every ${turns(v.home.every)} it gets 1 step worse.</p>` }
    case 'side': { const x = a as Side; return `<b>${SIDE[x].name}: ${SIDE[x].count(v.sides[x].count)}</b><p>${SIDE[x].how}</p><p>${N.stars[x].map((y, i) => `${'★'.repeat(i + 1)} ${y}`).join(', ')}. ${starLine(v, x)}</p>` }
    case 'trait': { const i = Number(a), wants = N.needs[v.need].wants.includes(i); return `<b>${cap(TRAITS[i])}${b === 'unknown' ? '' : `: ${SIGN[b as Mark][1]}`}</b><p>${WHY[i][b === 'good' ? 0 : b === 'unknown' ? 2 : 1]}</p>${wants ? '<p class="pay">Earth looks for worlds where this is good.</p>' : ''}` }
    case 'step-of': { const x = stepsOf(s).find((y) => y.id === a); return x ? `<b>${STEP_SAYS[x.id]}</b>${x.no ? `<p>${x.no}</p>` : x.done ? '<p class="fine">✓ Done.</p>' : x.must ? '<p class="pay">● You must answer before you fly.</p>' : x.idle ? '<p>Nothing to do here now.</p>' : ''}` : '' }
    case 'sun': return `<b>${SUN[a as Sun].name}</b><p class="fine">✓ ${SUN[a as Sun].good}.</p><p class="bad">✕ ${SUN[a as Sun].bad}.</p><p class="why">Both count from the landing at its first world until you land at the next sun.</p>`
    case 'hole': return `<b>${HOLE.name}</b><p>${HOLE.story} In each turn of this flight ${turns(N.holeTime)} pass outside: on Earth it gets worse twice as fast, and your people on other worlds are ready sooner.</p>`
    case 'node': { const x = v.tree.find((y) => y.key === a)!; return `<b>${x.name}</b><p>${improvementLine(x)}</p>${x.problem ? `<p class="why">${x.problem}</p>` : '<p class="pay">You can learn it now.</p>'}` }
    case 'price': {
      const [q, r] = a.split(',').map(Number), m = b as Module | 'hull', o = s.options(q, r).find((x) => x.what === m), inside = v.hexes.some((x) => x.q === q && x.r === r), n = v.hexes.length
      if (!o) return ''
      const parts = [!inside && `${n} for the place, because the ship has ${rooms(n)}`, m !== 'hull' && `${N.module} for the room`, o.full > o.cost && `−${o.full - o.cost} with your workshop`].filter(Boolean)
      return `<b>${cap(MODULE[m])}: ${materials(o.cost)}</b><p>${roomNote(m, v)}</p><p class="why">The price: ${parts.join(', ')}. Ready in ${turns(o.turns)}.</p>${o.problem ? `<p class="bad">${o.problem}</p>` : ''}`
    }
    case 'place': {
      const i = Number(a), p = v.places[i], c = p?.colony ? v.colonies[p.colony - 1] : null
      if (!p) return ''
      if (p.kind === 'edge') return `<b>The edge${p.turn === null ? '' : `, turn ${p.turn}`}</b><p>The flight ends here, and all three sides are counted.</p>`
      return `<b>${p.name ?? `World ${i}`}${p.turn === null ? '' : `, turn ${p.turn}`}</b><p>${!i ? 'What you send there makes it better for the class.' : c ? `${c.state === 'dead' ? 'Nobody lives there any more.' : `${cap(crews(c.alive))} ${one(c.alive, 'lives', 'live')} there: ${STATE[c.state]}. ${colonyNote(c).text}.`}` : v.stop?.number === i ? 'You are here.' : v.visited[i] ? 'You have been there. You have no colony there.' : v.stop ? 'You fly there next.' : 'You are on your way there.'}</p>`
    }
    case 'world': { // STOP-SIDE: a world on the map where you have not been
      const [stop, side] = a.split('-').map(Number), past = s.passed[stop], w = v.stop?.next && stop === v.stop.number + 1 ? v.stop.next[side] : v.flight?.world && stop === v.visited.length && past?.side !== side ? v.flight.world : null
      if (w) return `<b>${w.name}, turn ${w.land}</b><p>${w.rock ? 'An asteroid. Not a place to settle: it kills most people.' : sees(w.traits)}</p>${w.offer ? `<p>${offerFar(w.offer)}.</p>` : ''}${w.wanted ? '<p class="pay">Earth looks for this one.</p>' : ''}`
      return past ? `<b>${past.name}</b><p>You ${stop > v.visited.length - 1 ? 'fly' : 'flew'} past it. Nobody of yours has been there.</p>` : '<b>A dark world</b><p>Nobody has seen it yet.</p>'
    }
  }
  if (!/^-?\d+,-?\d+$/.test(key)) return `<p>${key}</p>`
  const [q, r] = key.split(',').map(Number), h = v.hexes.find((x) => x.q === q && x.r === r), job = h?.job ?? (v.extra?.q === q && v.extra.r === r ? v.extra : null), busy = working(v), wait = busy ? `<p class="pay">Your people build ${thing(busy.what)} until turn ${busy.done}. One room at a time.</p>` : ''
  if (job) return `<b>${cap(MODULE[job.what])}</b><p>Ready on turn ${job.done}.</p>`
  if (!h) return `<b>A free place</b><p>The ship can get bigger here. ${outsidePrice(s, q, r)}</p>${wait}`
  if (!h.module) return `<b>Empty room</b><p>You can put something in it.${s.room.inside === null ? '' : ` It costs ${materials(s.room.inside)}, and you have ${v.stores.materials}.`}</p>${wait}`
  const state = dark(h) ? dark(h) : h.waits ? `<p class="bad">It has no crew, so ${h.module === 'workshop' ? 'it is of no use' : 'it makes nothing'}.</p>` : h.crew && !h.works ? '<p>Its crew is new. It works from the next turn on.</p>' : ''
  return `<b>${cap(MODULE[h.module])}, level ${LEVEL(v.levels[h.module])}</b><p>${roomNote(h.module, v)}</p>${state}`
}
/** What you can tell about a world from far away. */
function sees(traits: readonly (boolean | null)[]): string {
  const air = TRAITS.indexOf('air'), say = (x: boolean | null) => list(TRAITS.filter((_, i) => traits[i] === x && !(x && i === air))), all = [say(false) && `Good: ${say(false)}.`, say(true) && `Danger: ${say(true)}.`, traits[air] && 'The air is bad, but your domes keep it out.', say(null) && `Not known yet: ${say(null)}.`]
  return all.filter(Boolean).join(' ')
}
/** Nothing is left to decide about any colony. */
export const allSettled = (v: View) => v.colonies.every(settled)
/** Only for the page: names on all rooms, or only where the mouse is. */
export const showNames = () => settings.names
export { nextStar }
