/** The pages over the game: the first screen, the menu, the settings and the end of a run. Each has a way back, and one button that the Enter key presses. */
import { N } from '../rules/numbers.ts'
import type { Side, Start } from '../rules/run.ts'
import type { View } from '../rules/view.ts'
import { howTo, lastLetter, list, lostSeats, MODULE, NEED, nextTime, review, SIDE, SIDES, stepName, turns, verdict } from '../text/words.ts'
import { icon, lookOf, person, TEACHER } from './art.ts'
import { picture, stars } from './panels.ts'
import { ACTIONS, FIXED, kbd, PACE, settings, TEXT, type Action } from './settings.ts'

/** One line of a menu. The first one is what most players want, so it is bright and has the focus. */
const line = (what: string, name: string, note = '', main = false) => `<button type="button" ${what} ${main ? 'class="main" autofocus' : ''}><b>${name}</b>${note ? `<small>${note}</small>` : ''}</button>`
export const back = '<button type="button" class="main" data-go="back" autofocus>Back <kbd>Esc</kbd></button>'

/** The first screen lies on one big picture. After the first campaign a new run is what most players want: only there the ship and the need of Earth change. */
export function title(played: boolean, run: View | null): string {
  const guide = line('data-start="guide"', 'Learn by playing', 'a guide goes with you', !run && !played)
  const plain = line('data-start="first"', played ? 'First campaign again' : 'Play without a guide', 'Earth needs food')
  const next = line('data-start="full"', played ? 'New run' : 'A harder run', 'another need, another ship, and slow letters', !run && played)
  return `<h1>Signal Delay</h1><p class="big">You leave Earth with a city-ship. This class stays.</p>
    <p>${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][N.worlds] ?? N.worlds} worlds, and then the edge, where your flight ends. Feed the class, settle new worlds, keep your ship alive: <b>it is rarely enough for all three.</b></p>
    <nav class="menu">${run ? line('data-go="resume"', 'Continue', `turn ${run.turn}, ${run.home.children} children in the class`, true) : ''}${played ? next + plain + guide : guide + plain + next}
    <div class="pair">${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}</div></nav>`
}

export function menu(v: View): string {
  return `<h1>Paused</h1><p class="why">Turn ${v.turn} of ${v.places.at(-1)!.turn}. Nothing moves until you come back. But a run is not saved: it ends when you close this page.</p>
    <nav class="menu">${line('data-go="back"', 'Go on', '<kbd>Esc</kbd>', true)}${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}${line('data-go="ask"', 'Start this run again')}${line('data-go="title"', 'To the first screen', 'you can come back to this run')}</nav>`
}

/** Before a run is lost for good. The safe answer has the focus. fresh: a new run takes its place, not the same worlds again. */
export function ask(v: View, fresh: boolean): string {
  return `<h1>${fresh ? 'Give up this run?' : 'Start this run again?'}</h1><p>You are on turn ${v.turn}. ${fresh ? 'A new run takes its place' : 'The same worlds come again'}, and everything you did in this one is gone.</p>
    <div class="buttons"><button type="button" class="main" data-go="back" autofocus>No, keep it <kbd>Esc</kbd></button><button type="button" data-go="yes">Yes, start ${fresh ? 'a new one' : 'again'}</button></div>`
}

export function settingsPage(calm: boolean, full: boolean): string {
  const row = (name: string, note: string, what: string, list: [string, string | number | boolean][], now: string | number | boolean) => `<div class="set"><p><b id="set-${what}">${name}</b><small>${note}</small></p><div role="radiogroup" aria-labelledby="set-${what}">${list.map(([t, x]) => `<button type="button" role="radio" data-set="${what} ${x}" aria-checked="${x === now}" class="${x === now ? 'on' : ''}">${t}</button>`).join('')}</div></div>`
  return `<h1>Settings</h1>
    ${row('Text and buttons', 'Everything on the screen grows with them.', 'text', TEXT, settings.text)}
    ${row('Speed of a flight', 'How long one turn takes on the way.', 'pace', PACE, settings.pace)}
    ${row('Movement', 'Less: nothing flies, blinks or slides, and the pictures stand still.', 'calm', [['Full', false], ['Less', true]], calm)}
    ${row('Window', 'The whole screen shows more of the ship.', 'full', [['Window', false], ['Full screen', true]], full)}
    <div class="buttons">${back}<button type="button" data-go="keys">Change keys</button></div>`
}

/** waiting: the action that gets the next letter the player presses. */
export function keysPage(waiting: Action | null): string {
  return `<h1>Keys</h1><p class="why">Click a key, and then press the letter you want. If another action has it, the two change places.</p>
    <table class="keys"><tbody>${(Object.keys(ACTIONS) as Action[]).map((a) => `<tr><td>${ACTIONS[a].what}</td><td><button type="button" data-key="${a}" class="${waiting === a ? 'on' : ''}" aria-label="Change the key for: ${ACTIONS[a].what}">${waiting === a ? 'press a letter' : `<kbd>${settings.keys[a].toUpperCase()}</kbd>`}</button></td></tr>`).join('')}
    ${FIXED.map(([k, t]) => `<tr class="fixed"><td>${t}</td><td>${k}</td></tr>`).join('')}</tbody></table>
    <div class="buttons">${back}<button type="button" data-go="firstkeys">Use the first keys again</button></div>`
}

export function rules(start: Start): string {
  const html = howTo(start).split('\n').map((x) => (/^[A-Z -]+$/.test(x) && x ? `<h2>${x[0] + x.slice(1).toLowerCase()}</h2>` : x.startsWith('- ') ? `<p class="dash">${x.slice(2)}</p>` : x ? `<p>${x}</p>` : '')).join('')
  return `<h1>All rules and numbers</h1>${html}<div class="buttons">${back}</div>`
}

/** A picture for each side: the class as it is now, the best world you leave behind, and your ship on its way. */
function shot(v: View, side: Side): string {
  if (side === 'class') return picture('end-class', 'class', { lost: lostSeats(v), away: [], gloom: v.home.children > N.children / 2 ? 0.1 : 0.6 })
  if (side === 'ship') return picture('end-ship', 'end', { x: 1, y: 0.1, zoom: 0.5 })
  const best = [...v.colonies].sort((a, b) => b.alive - a.alive)[0], at = best?.alive ? best.stop : v.visited.length - 1, w = v.visited[at], look = lookOf(v.seed, w.name, w.traits)
  return best?.alive ? picture('end-worlds', `land:${look.ground}`, {}, '', `<div class="figures" aria-hidden="true">${Array.from({ length: Math.min(best.alive, 7) }, (_, i) => person(i + best.stop * 3, '', `--i:${i};--row:${i % 2}`)).join('')}</div>`) : picture('end-worlds', 'planet', { look, back: 1, radius: 0.72 })
}
/** What became of the three sides, why, and what to do differently next time. */
export function endOfRun(v: View): string {
  const all = SIDES.reduce((n, x) => n + v.sides[x].stars, 0), lost = v.over === 'lost', hint = nextTime(v)
  const card = (side: Side) => `<article>${shot(v, side)}<div><h2>${icon(side)} ${SIDE[side].name}</h2><p class="big">${stars(v.sides[side].stars)} <small>${SIDE[side].count(v.sides[side].count)}</small></p><p>${review(v, side)}</p></div></article>`
  return `<header><h1>${lost ? 'Nobody is left aboard' : 'You have reached the edge'}</h1><p class="big">${lost ? '' : `${all} of 9 stars. `}${verdict(v)}</p></header>
    <div class="ends">${SIDES.map(card).join('')}</div>
    <div class="sheet"><div class="last">${TEACHER}<p><b class="who">The teacher</b> ${lastLetter(v)}</p></div>${hint ? `<p class="hint"><b>${all === 9 ? 'What was still possible:' : 'Next time:'}</b> ${hint}</p>` : ''}
    <details><summary>Turn by turn</summary><div class="scroll" tabindex="0"><table class="log"><thead><tr><th>Turn</th><th>On Earth</th><th>Children</th><th>Crews</th><th>Food</th><th>Energy</th><th>Materials</th><th>Rooms</th><th>Started</th></tr></thead><tbody>${v.log.map((l) => `<tr class="${l.hungry ? 'bad' : ''}"><td>${l.turn}</td><td>${stepName(v.need, l.step)}</td><td>${l.children}</td><td>${l.crews}</td><td>${l.food}${l.hungry ? ' (hungry)' : ''}</td><td>${l.energy}${l.dark ? ` (${l.dark} dark)` : ''}</td><td>${l.materials}</td><td>${l.hull}</td><td>${l.bought.map((x) => x.split(' to ').map((m) => MODULE[m as keyof typeof MODULE]).join(' to ')).join(', ')}</td></tr>`).join('')}</tbody></table></div></details>
    <p class="why">In a new run Earth needs ${list((['food', 'medicine', 'room'] as const).filter((x) => x !== v.need).map((x) => NEED[x].name.replace('Earth needs ', ''))).replace(' and ', ' or ')}, and you get another ship.${v.start === 'first' ? ` Letters are ${turns(N.delay)} old from the start.` : ''}</p>
    <div class="buttons"><button type="button" class="main" data-go="again" autofocus>New run <kbd>N</kbd></button><button type="button" data-go="same">Same worlds again</button><button type="button" data-go="look">Look back at your way ${kbd('map')}</button><button type="button" data-go="title">To the first screen</button><button type="button" class="quiet" data-go="copy">Copy this run</button></div></div>`
}
