/** "How to play" on one page: six pictures with a few words. All rules stand behind a link. */
import { N } from '../rules/numbers.ts'
import { crews, SIDE, SIDES, steps, SUN, turns } from '../text/words.ts'
import { person, roomPic } from './art.ts'
import { icon, sunSign, type SignName } from './hud.ts'
import { stars } from './panels.ts'
import { back } from './pages.ts'
import { kbd } from './settings.ts'

/** A picture as it is, without depth: this page lies over the game, and there the stage cannot draw. */
const shot = (name: string, at: string, inner = '') => `<div class="shot" style="background-image:url(art/${name}.webp);background-position:${at}">${inner}</div>`
const FIVE: [SignName, string][] = [['offer', 'Offer'], ['load', 'Load'], ['stay', 'Stay'], ['send', 'Send'], ['next', 'Next']]

const cards = (): [string, string, string][] => [
  ['Three sides, one ship', `<div class="shot sums">${SIDES.map((x) => `<p>${icon(x)}<span>${SIDE[x].name}<small>★ at ${N.stars[x].join(', ')}</small></span>${stars(3)}</p>`).join('')}</div>`,
    'Children in the class on Earth, colonies on new worlds, crews aboard: each side can win three stars. All of them want the same people and the same supplies.'],
  ['The class on Earth', shot('class_full', '50% 45%'),
    `Every ${turns(N.worseEvery)} it gets 1 step worse there. Each time your ship reaches a new world, the children are counted: in a red step some are lost for good. Everything that reaches Earth makes it better.`],
  ['Keep the ship alive', `<div class="shot rooms">${(['farm_2', 'reactor_2', 'homes_2'] as const).map(roomPic).join('')}</div>`,
    `Farms feed your crews, reactors run the rooms, homes give beds. Labs make knowledge, and with it you learn better rooms. Choose a room to see more.`],
  ['Five questions', `<ol class="shot five">${FIVE.map(([x, t], i) => `<li>${icon(x)}${t}<kbd>${i + 1}</kbd></li>`).join('')}</ol>`,
    'At every world: what do you say to the offer? What do you load? Who stays? Who gets your container? Where next? The bright button leads you through them, and then it flies.'],
  ['People you leave', shot('land_green', '100% 72%;background-size:215%', `<div class="figures" style="--n:4">${[2, 5, 0, 7].map((x, i) => person(x, '', `--row:${i % 2}`)).join('')}</div>`),
    `Each ✕ of a world kills one crew that you leave there, but bad air kills nobody. If ${crews(2)} live, the colony is strong. After ${turns(N.readyAfter)} a colony can send Earth ${N.sends.struggling} to ${steps(N.sends.wanted)}, once.`],
  ['Every sun is different', `<ul class="shot suns">${(Object.keys(SUN) as (keyof typeof SUN)[]).map((x) => `<li>${sunSign(x)}${SUN[x].name}</li>`).join('')}</ul>`,
    `Each one gives you something, and takes something. It counts until you land at the next sun. Near the black hole time is slow: for each of your turns, ${N.holeTime} pass on Earth.`],
]

export const howToPlay = () => `<h1>How to play</h1><div class="how">${cards().map(([h, p, t]) => `<article>${p}<h2>${h}</h2><p>${t}</p></article>`).join('')}</div>
  <p class="why">${kbd('next')} the bright button, ${kbd('ship')} the rooms of your ship, ${kbd('map')} change the view (your ship, this sun, all suns), ${kbd('undo')} take back, ${kbd('hide')} hide all panels, arrows and <kbd>Enter</kbd> choose, <kbd>Esc</kbd> back, or the menu. With the mouse: the wheel looks from nearer or farther away.</p>
  <div class="buttons">${back}<button type="button" data-go="rules">All rules and numbers</button><button type="button" data-go="keys">All keys</button></div>`
