/** The pages over the game: the first screen, the menu, the settings, the class and the end of a run. Each has a way back, and one button that the Enter key presses. */
import { N } from '../rules/numbers.ts'
import type { Side, Start } from '../rules/run.ts'
import type { View } from '../rules/view.ts'
import { AWAY, awaySeats, cap, children, count, crews, howTo, lastLetter, list, lostNames, lostSeats, MODULE, NEED, nextTime, review, SIDE, SIDES, stepName, turns, verdict } from '../text/words.ts'
import { ROOMS, roomArt, TEACHER, type RoomArt } from './art.ts'
import { icon } from './hud.ts'
import { clear, ground, picture, stars } from './panels.ts'
import { ACTIONS, FIXED, kbd, PACE, settings, TEXT, type Action } from './settings.ts'
import { DEEP, FLAT, midX, midY, outside, ROOT } from './shape.ts'

/** One line of a menu. The first one is what most players want, so it is bright and has the focus. */
const line = (what: string, name: string, note = '', main = false) => `<button type="button" ${what} ${main ? 'class="main" autofocus' : ''}><b>${name}</b>${note ? `<small>${note}</small>` : ''}</button>`
export const back = '<button type="button" class="main" data-go="back" autofocus>Back <kbd>Esc</kbd></button>'

/** The run that the bright button of the first screen starts, or goes on with. */
export const brightRun = (played: boolean, run: View | null): Start => run?.start ?? (played ? 'full' : 'first')
/** The first screen lies on one big picture. After the first campaign a new run is what most players want: only there the ship and the need of Earth change. run: one that is not over. */
export function title(played: boolean, run: View | null): string {
  const guide = line('data-start="guide"', 'Learn by playing', 'a guide goes with you', !run && !played)
  const plain = line('data-start="first"', played ? 'First run again' : 'Play without a guide', 'Earth needs food')
  const next = line('data-start="full"', played ? 'New run' : 'A harder run', 'another need, another ship, slow letters', !run && played)
  return `<h1>Every Sun<br>We Leave</h1><p class="big">You leave Earth with a city-ship. This class stays.</p>
    <p>Three suns, two worlds at each, and then the edge, where your flight ends. Feed the class, settle new worlds, keep your ship alive: <b>it is rarely enough for all three.</b></p>
    <nav class="menu">${run ? line('data-go="resume"', 'Go on', `turn ${run.turn}, ${children(run.home.children)} in the class`, true) : ''}${played ? next + plain + guide : guide + plain + next}
    <div class="pair">${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}</div></nav>${played || run ? '' : '<p class="why">Your run is kept after everything you do. You can close the page, and go on later.</p>'}`
}

export function menu(v: View): string {
  return `<h1>Paused</h1><p class="why">Turn ${v.turn}. Your run is kept on this computer after everything you do. You can close the page, and go on later.</p>
    <nav class="menu">${line('data-go="back"', 'Go on', '<kbd>Esc</kbd>', true)}${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}${line('data-go="ask"', 'Start this run again')}${line('data-go="title"', 'To the first screen', 'you can come back to this run')}</nav>`
}

/** Before a run is lost for good. The safe answer has the focus. fresh: a new run takes its place, not the same worlds again. */
export function ask(v: View, fresh: boolean): string {
  return `<h1>${fresh ? 'Give up your run?' : 'Start this run again?'}</h1><p>${fresh ? 'You have a run that is not over. A new one takes its place' : `You are on turn ${v.turn}. The same worlds come again`}, and everything you did in it is gone.</p>
    <div class="buttons"><button type="button" class="main" data-go="back" autofocus>No, keep it <kbd>Esc</kbd></button><button type="button" data-go="yes">Yes, start ${fresh ? 'a new one' : 'again'}</button></div>`
}

export function settingsPage(calm: boolean, full: boolean): string {
  const row = (name: string, note: string, what: string, list: [string, string | number | boolean][], now: string | number | boolean) => `<div class="set"><p><b id="set-${what}">${name}</b><small>${note}</small></p><div role="radiogroup" aria-labelledby="set-${what}">${list.map(([t, x]) => `<button type="button" role="radio" data-set="${what} ${x}" aria-checked="${x === now}" class="${x === now ? 'on' : ''}">${t}</button>`).join('')}</div></div>`
  return `<h1>Settings</h1>
    ${row('Text and buttons', 'Everything on the screen grows with them.', 'text', TEXT, settings.text)}
    ${row('Speed of a flight', 'How long one turn takes on the way.', 'pace', PACE, settings.pace)}
    ${row('Movement', 'Less: nothing flies, blinks or slides, and the pictures stand still.', 'calm', [['Full', false], ['Less', true]], calm)}
    ${row('Names on the rooms', 'On all of them, or only where the mouse is and where something is wrong.', 'names', [['Few', false], ['All', true]], settings.names)}
    ${row('Window', 'The whole screen shows more of the world.', 'full', [['Window', false], ['Full screen', true]], full)}
    <div class="buttons">${back}<button type="button" data-go="keys">Change keys</button></div>`
}

/** waiting: the action that gets the next letter the player presses. */
export function keysPage(waiting: Action | null): string {
  return `<h1>Keys</h1><p class="why">Choose a key, and then press the letter you want. If another action has it, the two change places.</p>
    <table class="keys"><tbody>${(Object.keys(ACTIONS) as Action[]).map((a) => `<tr><td>${ACTIONS[a].what}</td><td><button type="button" data-key="${a}" class="${waiting === a ? 'on' : ''}" aria-label="Change the key for: ${ACTIONS[a].what}">${waiting === a ? 'press a letter' : `<kbd>${settings.keys[a].toUpperCase()}</kbd>`}</button></td></tr>`).join('')}
    ${FIXED.map(([k, t]) => `<tr class="fixed"><td>${t}</td><td>${k}</td></tr>`).join('')}</tbody></table>
    <div class="buttons">${back}<button type="button" data-go="firstkeys">Use the first keys again</button></div>`
}

export function rules(start: Start): string {
  const html = clear(howTo(start)).split('\n').map((x) => (/^[A-Z -]+$/.test(x) && x ? `<h2>${x[0] + x.slice(1).toLowerCase()}</h2>` : x.startsWith('- ') ? `<p class="dash">${x.slice(2)}</p>` : x ? `<p>${x}</p>` : '')).join('')
  return `<h1>All rules and numbers</h1><div class="text">${html}</div><div class="buttons">${back}</div>`
}

/** The class, as large as the window. The picture lies behind the page. A desk without a child and without a candle: somebody who is away for now. */
export function classPage(v: View): string {
  const gone = lostNames(v), all = v.home.children, away = awaySeats(v).length, here = all - away
  return `<h1>${away ? `${here ? children(here) : 'Nobody'} here, ${away} ${away === 1 ? 'stays' : 'stay'} at home` : `${children(all)} in the class`}</h1><p>${away ? `Of the ${children(all)} in the class, ${away === 1 ? '1 stays' : `${away} stay`} at home for now, ${AWAY[v.need]}. They come back when it gets better.` : all ? 'All of them are here.' : ''} ${gone.length ? `Lost for good: ${list(gone)}.` : 'Nobody is lost.'} It is “${stepName(v.need, v.home.step)}” on Earth.</p><div class="buttons">${back}</div>`
}

/** Your whole ship as it stands now, small: every room with what is in it, the engines and the bridge, where hull.ts has them. */
function ship(v: View): string {
  const cell = (1024 * ROOT) / 840, low = (96.5 * ROOT) / 840, out = outside(v), rows = [...new Set(v.hexes.map((h) => h.r))].sort((a, b) => a - b), xs = v.hexes.map(midX), ys = v.hexes.map(midY)
  const part = (file: string, i: number, cols: number, one: number, x: number, y: number, w: number) => `<svg x="${(x - w / 2).toFixed(3)}" y="${(y - w / 2).toFixed(3)}" width="${w.toFixed(3)}" height="${w.toFixed(3)}" viewBox="${(i % cols) * one} ${Math.floor(i / cols) * one} ${one} ${one}"><image href="art/${file}.webp" width="${cols * one}" height="${cols * one}"/></svg>`
  const small = (art: RoomArt, x: number, y: number, w: number) => part('rooms', ROOMS.indexOf(art), 6, 256, x, y, w)
  const all = rows.flatMap((r) => [
    ...out.engines.filter((h) => h.r === r).map((h) => small(`engines_${v.levels.engines}`, midX(h) - ROOT / 2 - 0.72, midY(h) + 0.24, 2)),
    ...(out.bridge.r === r ? [part('hull', 0, 2, 1024, midX(out.bridge) + ROOT / 2 + 0.56, midY(out.bridge) + 0.2, 1.72)] : []),
    ...v.hexes.filter((h) => h.r === r).map((h) => small(h.job ? 'site' : roomArt(h.module, h.module && h.module in v.levels ? v.levels[h.module as keyof typeof v.levels] : 1), midX(h), midY(h) + low, cell)),
  ])
  const [left, top, right, foot] = [Math.min(...xs, ...out.engines.map((h) => midX(h) - 1.72)) - 0.95, Math.min(...ys) - FLAT - 0.2, Math.max(...xs, midX(out.bridge) + 1.42) + 0.95, Math.max(...ys) + FLAT + DEEP + 0.2]
  return `<svg class="whole" role="img" aria-label="Your ship, with ${count(v.hexes.length, 'room')}" viewBox="${[left, top, right - left, foot - top].map((x) => x.toFixed(2)).join(' ')}">${all.join('')}</svg>`
}
/** The colony that did best: a strong one, with the most crews. null: nobody lives on any world. */
const bestColony = (v: View) => [...v.colonies].filter((c) => c.alive && c.state !== 'dead').sort((a, b) => Number(b.state === 'strong') - Number(a.state === 'strong') || b.alive - a.alive)[0] ?? null
/** A picture for each side: the class as it is now, the best of your colonies, and your whole ship. Without a colony it shows only a sun. */
function shot(v: View, side: Side): string {
  if (side === 'class') return picture('end-class', 'class', { lost: lostSeats(v), away: [], gloom: v.home.children > N.children / 2 ? 0.1 : 0.6 })
  if (side === 'ship') return picture('end-ship', 'end', { zoom: 0.45, x: 0.96, y: 0.86 }, '', ship(v)) // over the stars of the same picture
  const here = bestColony(v)
  if (!here) return picture('end-worlds', `sun:${v.sun ?? 'yellow'}`, {}, '', '<p class="tag">Nobody lives out there</p>')
  return ground('end-worlds', v, here.stop, '', `<p class="tag">${here.name}: ${crews(here.alive)}</p>`, Math.min(here.alive, 7), here.stop * 3)
}
/** How it stood when each turn began, and at the very end. */
function turnByTurn(v: View): string {
  const did = (x: string) => x.split(' to ').map((m) => MODULE[m as keyof typeof MODULE] ?? m).join(' to '), end = v.over === 'lost' ? 'Nobody is left aboard' : 'The edge'
  const row = (turn: number, step: number, n: number, x: { food: number; energy: number; materials: number; crews: number; hull: number }, what: string, bad = false) => `<tr class="${bad ? 'bad' : ''}">${[turn, stepName(v.need, step), n, x.crews, x.food, x.energy, x.materials, x.hull, what].map((t) => `<td>${t}</td>`).join('')}</tr>`
  const lines = v.log.map((l) => row(l.turn, l.step, l.children, l.began, [l.bought.length && cap(list(l.bought.map(did))), l.dark && `${count(l.dark, 'room')} dark`, l.hungry && 'People were hungry'].filter(Boolean).join('. '), l.hungry))
  return `<details><summary>Turn by turn</summary><p class="why">Each line shows how it was when the turn began, and then what you started or learned on it, and what went wrong.</p><table class="log"><thead><tr>${['Turn', 'On Earth', 'Children', 'Crews', 'Food', 'Energy', 'Materials', 'Rooms', 'On this turn'].map((t) => `<th>${t}</th>`).join('')}</tr></thead>
    <tbody>${lines.join('')}${row(v.turn, v.home.step, v.home.children, { ...v.stores, crews: v.crews, hull: v.hexes.length }, `<b>${end}</b>`)}</tbody></table></details>`
}
/** What became of the three sides, why, and what to do differently next time. */
export function endOfRun(v: View): string {
  const all = SIDES.reduce((n, x) => n + v.sides[x].stars, 0), lost = v.over === 'lost', hint = clear(nextTime(v) ?? "")
  const card = (side: Side) => `<article>${shot(v, side)}<div><h2>${icon(side)} ${SIDE[side].name}</h2><p class="big"><b>${v.sides[side].count}</b> ${stars(v.sides[side].stars)} <small>★ at ${N.stars[side].join(', ')}</small></p><p>${review(v, side)}</p></div></article>`
  return `<header><h1>${lost ? 'Nobody is left aboard' : 'You have reached the edge'}</h1><p class="big">${lost ? '' : `${all} of 9 stars. `}${verdict(v)}</p></header>
    <div class="ends">${SIDES.map(card).join('')}</div>
    <div class="last">${TEACHER}<p><b class="who">The teacher</b> ${lastLetter(v)}</p></div>${hint ? `<p class="hint"><b>${lost ? 'Next time:' : 'What was still possible:'}</b> ${hint}</p>` : ''}
    ${turnByTurn(v)}
    <p class="why">In a new run Earth needs ${list((['food', 'medicine', 'room'] as const).filter((x) => x !== v.need).map((x) => clear(NEED[x].name).replace('Earth needs ', ''))).replace(' and ', ' or ')}, and you get another ship.${v.start === 'first' ? ` Letters are ${turns(N.delay)} old from the start.` : ''}</p>
    <div class="buttons"><button type="button" class="main" data-go="again" autofocus>New run <kbd>N</kbd></button><button type="button" data-go="same">Same worlds again</button><button type="button" data-go="look">Look back at your way ${kbd('map')}</button><button type="button" data-go="title">To the first screen</button><button type="button" class="quiet" data-go="copy">Copy this run</button></div>`
}
