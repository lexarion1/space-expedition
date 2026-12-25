/** "How to play" on one page: six pictures with a few words. All rules stand behind a link. */
import { N } from '../rules/numbers.ts'
import { containers, crews, turns } from '../text/words.ts'
import { back } from './pages.ts'
import { kbd } from './settings.ts'

const hex = (x: number, y: number, r: number, fill: string, more = '') => `<polygon points="${Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 180) * (60 * i - 90); return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}` }).join(' ')}" fill="${fill}" ${more}/>`
const pic = (inner: string) => `<svg viewBox="0 0 240 84" aria-hidden="true">${inner}</svg>`
/** No word in a picture is smaller than the words below it. */
const text = (x: number, y: number, t: string, fill = '#c6d0e0', size = 15) => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="middle">${t}</text>`
const star = (x: number, y: number, n: number) => text(x, y, '★'.repeat(n) + '☆'.repeat(3 - n), '#e8b25c', 23)
const arrow = (from: number, to: number, y: number) => `<path d="M${from} ${y}H${to - 10}" stroke="#b3bed1" stroke-width="2"/><path d="M${to - 10} ${y - 6}l11 6-11 6z" fill="#b3bed1"/>`

const CARDS: [string, string, string][] = [
  ['Win containers', pic(`${star(62, 42, 2)}${text(62, 66, 'you')}${text(120, 42, ':', '#c6d0e0', 20)}${star(178, 42, 1)}${text(178, 66, 'Ostara', '#f09cc0')}`),
    `Your home planet Cradle sends three orders. The best at an order wins supply containers: ${N.prize[1]}, ${N.prize[2]} or ${N.prize[3]}, for one, two or three stars. Most containers on turn ${N.last} wins.`],
  ['Keep the ship alive', pic(`${hex(56, 42, 35, '#35522f', 'stroke="#7fbf6a"')}${hex(120, 42, 35, '#5a3730', 'stroke="#e8785a"')}${hex(184, 42, 35, '#57482b', 'stroke="#e8b25c"')}${text(56, 47, 'food', '#e3f3de')}${text(120, 47, 'energy', '#fbdfd7')}${text(184, 47, 'homes', '#f9e8c6')}`),
    `Farms feed your crews, reactors run the rooms, homes give beds. A new crew grows up every ${turns(N.birth)} if there is food and a free bed.`],
  ['At every world', pic(`<circle cx="120" cy="42" r="30" fill="#2d5a69"/>${text(44, 40, `+${N.load}`, '#8fd07a', 20)}${text(44, 62, 'supplies')}${text(196, 40, '✓ ✕ ?', '#e8edf5', 20)}${text(196, 62, 'next world')}`),
    'Say yes or no to its offer: each one has a price. Take supplies, pick a bonus, and pick where to fly next. You may also leave people there, but each ✕ of a world kills one crew that you leave.'],
  ['Claim now, or wait?', pic(`${star(52, 42, 1)}${text(52, 66, 'now')}${arrow(96, 144, 35)}${star(188, 42, 3)}${text(188, 66, 'later')}`),
    `When you have done what an order asks, a claim tells Cradle so. You have only one for each order. The first claim brings ${containers(N.first)} or more on top, but a better claim still beats it for ${turns(N.countdown)}.`],
  ['All news is old', pic(`<circle cx="34" cy="46" r="11" fill="#e8b25c"/><path d="M54 46h124" stroke="#e8b25c" stroke-width="2.5" stroke-dasharray="3 8"/><path d="M186 36l24 10-24 10z" fill="#f2f5fa"/>${text(116, 32, turns(N.delay), '#f4d9a8')}`),
    `Messages need up to ${turns(N.delay)} to reach you, and your claims need as long to reach Cradle. When you read that Ostara was first, it has been true for a while.`],
  ['Fly', pic(`<path d="M24 46h192" stroke="#5f7196" stroke-width="2"/>${[24, 62, 100, 138, 176, 216].map((x) => `<circle cx="${x}" cy="46" r="4" fill="#b3bed1"/>`).join('')}<path d="M92 36l24 10-24 10z" fill="#f2f5fa"/>`),
    'One button lets turns pass. The flight stops by itself when you can do something, when news comes, or when you land.'],
]

export const howToPlay = () => `<h1>How to play</h1><div class="how">${CARDS.map(([h, p, t]) => `<article>${p}<h2>${h}</h2><p>${t}</p></article>`).join('')}</div>
  <p class="why">Example: with ${crews(N.crewsFor[0])} aboard you could claim “Grow” with one star. With ${crews(N.crewsFor[1])} it would be two. Do you wait ${turns(N.birth)} for the next crew?</p>
  <p class="why">Keys: ${kbd('next')} the bright button, ${kbd('end')} one turn, ${kbd('undo')} take back, ${kbd('claim')} send a claim that is ready, <kbd>1</kbd> to <kbd>6</kbd> the steps of a stop, arrows and <kbd>Enter</kbd> choose, <kbd>Esc</kbd> the menu.</p>
  <div class="buttons">${back}<button type="button" data-go="rules">All rules and numbers</button></div>`
