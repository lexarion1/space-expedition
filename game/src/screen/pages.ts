/** The pages over the game: the first screen, the menu, the settings and the end of a run. Each has a way back, and one button that the Enter key presses. */
import { N } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { crews, helpLine, howTo, MODULE, nextTime, OFFER, ORDER, people, rooms, turns } from '../text/words.ts'
import type { Company, Start } from '../rules/run.ts'
import { minus, sign, stars } from './panels.ts'
import { ACTIONS, FIXED, PACE, settings, TEXT, type Action } from './settings.ts'

/** One line of a menu. The first one is what most players want, so it is bright and has the focus. */
const line = (what: string, name: string, note = '', main = false) => `<button type="button" ${what} ${main ? 'class="main" autofocus' : ''}><b>${name}</b>${note ? `<small>${note}</small>` : ''}</button>`
export const back = '<button type="button" class="main" data-go="back" autofocus>Back <kbd>Esc</kbd></button>'

/** After the first campaign a new run is what most players want: only there the ship and the orders change. */
export function title(played: boolean, run: View | null): string {
  const guide = line('data-start="guide"', 'Learn by playing', 'a guide goes with you, step by step', !run && !played)
  const plain = line('data-start="first"', played ? 'First campaign again' : 'Play without a guide', 'news gets slower as you fly away')
  const next = line('data-start="full"', played ? 'New run' : 'Harder to read', 'another ship, other orders, and slow news', !run && played)
  return `<h1>Signal Delay</h1><p class="big">You command a city-ship, and you are leaving home.</p>
    <p>Cradle, your home planet, sends you orders from far away, and pays for them in supply containers. Another company, Ostara, wants the same ones. <b>Who has won more containers by turn ${N.last} wins.</b> But every message is already old when it reaches you.</p>
    <nav class="menu">${run ? line('data-go="resume"', 'Continue', `turn ${run.turn} of ${run.last}, you ${minus(run.score.you)} : ${run.least ? 'at least ' : ''}${run.score.ostara} Ostara`, true) : ''}${played ? next + plain + guide : guide + plain + next}
    <div class="pair">${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}</div></nav>`
}

export function menu(v: View): string {
  return `<h1>Paused</h1><p class="why">Turn ${v.turn} of ${v.last}. Nothing moves until you come back.</p>
    <nav class="menu">${line('data-go="back"', 'Go on', '<kbd>Esc</kbd>', true)}${line('data-go="help"', 'How to play')}${line('data-go="settings"', 'Settings')}${line('data-go="ask"', 'Start this run again')}${line('data-go="title"', 'To the first screen', 'you can come back to this run')}</nav>`
}

/** Before a run is lost for good. The safe answer has the focus. fresh: a new run takes its place, not the same worlds again. */
export function ask(v: View, fresh: boolean): string {
  return `<h1>${fresh ? 'Give up this run?' : 'Start this run again?'}</h1><p>You are on turn ${v.turn}. ${fresh ? 'A new run takes its place' : 'The same worlds come again'}, and everything you did on this one is gone.</p>
    <div class="buttons"><button type="button" class="main" data-go="back" autofocus>No, keep it <kbd>Esc</kbd></button><button type="button" data-go="yes">Yes, start ${fresh ? 'a new one' : 'again'}</button></div>`
}

export function settingsPage(calm: boolean, full: boolean): string {
  const row = (name: string, note: string, what: string, list: [string, string | number | boolean][], now: string | number | boolean) => `<div class="set"><p><b id="set-${what}">${name}</b><small>${note}</small></p><div role="radiogroup" aria-labelledby="set-${what}">${list.map(([t, x]) => `<button type="button" role="radio" data-set="${what} ${x}" aria-checked="${x === now}" class="${x === now ? 'on' : ''}">${t}</button>`).join('')}</div></div>`
  return `<h1>Settings</h1>
    ${row('Text and buttons', 'Everything on the screen grows with them.', 'text', TEXT, settings.text)}
    ${row('Speed of a flight', 'How long one turn takes on the way.', 'pace', PACE, settings.pace)}
    ${row('Movement', 'Less: nothing flies, blinks or slides.', 'calm', [['Full', false], ['Less', true]], calm)}
    ${row('Window', 'The whole screen shows more of the ship.', 'full', [['Window', false], ['Full screen', true]], full)}
    <div class="buttons">${back}<button type="button" data-go="keys">Change keys</button></div>`
}

/** waiting: the action that gets the next letter the player presses. */
export function keysPage(waiting: Action | null): string {
  return `<h1>Keys</h1><p class="why">Click a key, and then press the letter you want. If another action has it, the two change places.</p>
    <table class="keys"><tbody>${(Object.keys(ACTIONS) as Action[]).map((a) => `<tr><td>${ACTIONS[a].what}</td><td><button type="button" data-key="${a}" class="${waiting === a ? 'on' : ''}" aria-label="Change the key for: ${ACTIONS[a].what}">${waiting === a ? 'press a letter' : `<kbd>${settings.keys[a].toUpperCase()}</kbd>`}</button></td></tr>`).join('')}
    ${FIXED.map(([k, t]) => `<tr class="fixed"><td>${t}</td><td>${k}</td></tr>`).join('')}</tbody></table>
    <div class="buttons">${back}<button type="button" data-go="firstkeys">As at the start</button></div>`
}

export function rules(start: Start): string {
  const html = howTo(start).split('\n').map((x) => (/^[A-Z -]+$/.test(x) && x ? `<h2>${x[0] + x.slice(1).toLowerCase()}</h2>` : x.startsWith('- ') ? `<p class="dash">${x.slice(2)}</p>` : x ? `<p>${x}</p>` : '')).join('')
  return `<h1>All rules and numbers</h1>${html}<div class="buttons">${back}</div>`
}

/** What happened, why, and what to do differently next time. */
export function endOfRun(v: View): string {
  const { you, ostara } = v.score, sum = (list: number[]) => list.reduce((n, x) => n + x, 0)
  const firsts = (who: Company) => sum(v.orders.map((o) => (o.first?.who === who ? o.first.bonus : 0))), prizes = (who: Company) => sum(v.orders.map((o) => (o.result?.winner === who ? o.result.prize : 0)))
  const head = v.over === 'lost' ? 'Nobody is left aboard. Ostara won' : v.winner === 'you' ? 'You won' : v.winner === 'both' ? 'A draw' : 'Ostara won'
  const rows = v.over !== 'time' ? '' : v.orders.map((o) => {
    const r = o.result!, first = (who: Company) => (o.first?.who === who ? `, first: ${sign(o.first.bonus)}` : '')
    const mine = o.mine ? `${r.yours ? stars(r.yours) : 'too late'} <small>turn ${o.mine.sent}${first('you')}</small>` : 'no claim', rival = o.theirs ? `${r.theirs ? stars(r.theirs) : 'too late'} <small>turn ${o.theirs.claimed}${first('ostara')}</small>` : 'no claim'
    const why = !r.winner ? 'no claim came in time' : r.winner === 'you' ? (!r.theirs ? 'nobody else claimed it' : r.theirs === r.yours ? 'equally good, and yours was first' : 'yours was better') : !r.yours ? (o.mine ? 'yours came too late' : 'you sent no claim') : r.theirs === r.yours ? 'equally good, but Ostara was first' : 'its claim was better'
    return `<tr class="${r.winner === 'you' ? 'won' : ''}"><th scope="row">${ORDER[o.kind]}</th><td>${mine}</td><td>${rival}</td><td><b>${r.winner === 'you' ? `✓ You, +${r.prize}` : r.winner ? `▲ Ostara, +${r.prize}` : 'Nobody'}</b> <small>${why}</small></td></tr>`
  }).join('')
  const bet = v.bet && v.bet.won !== null ? (v.bet.won ? v.bet.stake : -v.bet.stake) : 0, parts = (who: Company) => [prizes(who) && `orders ${sign(prizes(who))}`, firsts(who) && `being first ${sign(firsts(who))}`]
  const from = [...parts('you'), ...v.gifts.map((g) => `${OFFER[g.offer].name.toLowerCase()} ${sign(g.containers)}`), bet && `the bet ${sign(bet)}`].filter(Boolean), hers = v.over === 'time' ? parts('ostara').filter(Boolean) : []
  const alive = v.colonies.reduce((n, c) => n + c.alive, 0), hint = nextTime(v)
  return `<h1>${head}</h1><p class="big">You <b>${minus(you)}</b> : <b>${ostara}</b> Ostara <small>containers won</small></p>
    ${rows ? `<table class="who"><thead><tr><th>Order</th><th>You</th><th>Ostara</th><th>Who won it</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
    ${from.length ? `<p class="why">Your containers: ${from.join(', ')}.</p>` : ''}${hers.length ? `<p class="why rival">Ostara’s containers: ${hers.join(', ')}.</p>` : ''}
    ${v.helped.map((h) => `<p class="hint gift">${helpLine(h)}</p>`).join('')}
    ${hint ? `<p class="hint"><b>${v.winner === 'you' ? 'What was still possible:' : 'Next time:'}</b> ${hint}</p>` : ''}
    <p>${people(v.crews)} people are aboard${alive ? `, and ${people(alive)} live on worlds you found` : ''}. The ship has ${rooms(v.hexes.length)}.${v.colonies.length ? ` ${v.colonies.map((c) => `On ${c.name} you left ${crews(c.left)}, ${c.alive === c.left ? 'and everybody lives' : `${c.alive} alive`}.`).join(' ')}` : ''}</p>
    <details><summary>Turn by turn</summary><div class="scroll" tabindex="0"><table class="log"><thead><tr><th>Turn</th><th>Food</th><th>Energy</th><th>Materials</th><th>Crews</th><th>Rooms</th><th>Started</th></tr></thead><tbody>${v.log.map((l) => `<tr class="${l.hungry ? 'bad' : ''}"><td>${l.turn}</td><td>${l.food}${l.hungry ? ' (hungry)' : ''}</td><td>${l.energy}${l.dark ? ` (${l.dark} dark)` : ''}</td><td>${l.materials}</td><td>${l.crews}</td><td>${l.hull}</td><td>${l.bought.map((x) => x.split(' to ').map((m) => MODULE[m as keyof typeof MODULE]).join(' to ')).join(', ')}</td></tr>`).join('')}</tbody></table></div></details>
    <p class="why">A new run gives you one of three ships, and three of four orders${v.start === 'first' ? `. From now on news is ${turns(N.delay)} old from the start` : ''}.</p>
    <div class="buttons"><button type="button" class="main" data-go="again" autofocus>New run <kbd>N</kbd></button><button type="button" data-go="same">Same worlds again</button><button type="button" data-go="title">To the first screen</button><button type="button" class="quiet" data-go="copy">Copy this run</button></div>`
}
