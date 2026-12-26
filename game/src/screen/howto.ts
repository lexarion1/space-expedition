/** "How to play" on one page: six pictures with a few words. All rules stand behind a link. */
import { N } from '../rules/numbers.ts'
import { list, SIDE, SIDES, steps, turns } from '../text/words.ts'
import { icon, roomPic } from './art.ts'
import { stars } from './panels.ts'
import { back } from './pages.ts'
import { kbd } from './settings.ts'

/** A picture as it is, without depth: this page lies over the game. */
const shot = (name: string, at: string, inner = '') => `<div class="shot" style="background-image:url(art/${name}.webp);background-position:${at}">${inner}</div>`

const cards = (): [string, string, string][] => [
  ['Three sides, one ship', `<div class="shot sum">${SIDES.map((x) => `<p>${icon(x)}${SIDE[x].name}${stars(3)}</p>`).join('')}</div>`,
    `Children in the class on Earth, colonies on new worlds, crews aboard: each side can get three stars. All of them want the same people and the same supplies.`],
  ['The class on Earth', shot('class_full', '50% 60%'),
    `Each time you leave a world, it gets ${steps(N.worse)} worse on Earth, and from world ${N.worseFrom} on ${N.worseLate}. When you land, the children who are lost are counted. A container makes it ${steps(N.containerSteps)} better, and a strong colony makes it up to ${steps(N.sends.wanted)} better.`],
  ['Keep the ship alive', `<div class="shot rooms">${(['farm_a', 'reactor_a', 'homes_a'] as const).map(roomPic).join('')}</div>`,
    `Farms feed your crews, reactors run the rooms, homes give beds. A new crew grows up every ${turns(N.birth)}, if there is food and a free bed.`],
  ['Five questions at every world', shot('offer_settlers', '50% 40%', `<ol class="five">${(['letter', 'materials', 'crews', 'container', 'worlds'] as const).map((x, i) => `<li>${icon(x)}${i + 1}</li>`).join('')}</ol>`),
    'What do you say to the offer? What do you load? Who stays here? Who gets your container? Where next? The bright button leads you through them.'],
  ['People you leave', shot('land_green', '40% 40%'),
    `Each ✕ of a world kills one crew that you leave there. Only bad air kills nobody. If two crews live, the colony is strong. It has one big delivery for Earth: wait until it is ready, or hurry them, and they struggle until you send them a container.`],
  ['Fly', shot('end', '100% 60%'),
    'One button lets turns pass, and the map shows where you are. The flight stops by itself when you can do something new, when the teacher writes that a child is lost, or when you land.'],
]

export const howToPlay = () => `<h1>How to play</h1><div class="how">${cards().map(([h, p, t]) => `<article>${p}<div><h2>${h}</h2><p>${t}</p></div></article>`).join('')}</div>
  <p class="why">Children who are lost, step by step: ${list(N.lost.map(String))}. Stars: ${SIDES.map((x) => `${SIDE[x].name.toLowerCase()} ${N.stars[x].join(', ')}`).join('; ')}.</p>
  <p class="why">Keys: ${kbd('next')} the bright button, ${kbd('end')} one turn, ${kbd('undo')} take back, ${kbd('ship')} the rooms of your ship, ${kbd('map')} the map, <kbd>1</kbd> to <kbd>5</kbd> the questions at a world, arrows and <kbd>Enter</kbd> choose, <kbd>Esc</kbd> the menu.</p>
  <div class="buttons">${back}<button type="button" data-go="rules">All rules and numbers</button></div>`
