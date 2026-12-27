/** Every sentence the player reads. The screen and the text game use the same ones. */
import { N, type Improvement, type Kind, type Module, type Need, type Ship, type Sun } from '../rules/numbers.ts'
import { ONCE, type Message, type Run, type Side, type Start, type State } from '../rules/run.ts'
import { view, type ColonyView, type Coming, type Glimpse, type View } from '../rules/view.ts'
import { dice, shuffled, SUNS, TRAITS, type Offer } from '../rules/world.ts'
import { GROUNDS, inside, isHot, lookOf, type Ground } from '../screen/looks.ts'

export { ONCE }
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
export const crews = (n: number) => s(n, 'crew')
export const turns = (n: number) => s(n, 'turn')
export const rooms = (n: number) => s(n, 'room')
export const steps = (n: number) => s(n, 'step')
export const supplies = (n: number) => s(n, 'supply', 'supplies')
export const children = (n: number) => s(n, 'child', 'children')
export const containers = (n: number) => s(n, 'container')
/** "1 crew lives", "2 crews live" */
export const crewsDo = (n: number, one: string, many: string) => `${crews(n)} ${n === 1 ? one : many}`
export { s as count }
/** The least and the most: 8 to 12. */
const span = (all: number[]) => [...new Set([Math.min(...all), Math.max(...all)])].join(' to ')
export const people = (n: number) => (n * N.crewSize).toLocaleString('en-US')
const word = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five'][n] ?? `${n}`
/** "air, water and soil" */
export const list = (x: readonly string[]) => x.join(', ').replace(/, ([^,]*)$/, ' and $1')

/** What this player has read in the run before. It comes last in this one. Only words change with it, so a run can still be played again from its commands. */
const heard = new Set<string>(), said = new Set<string>()
/** Begin a run: x is what was said in the last one, and now what was said in this one, if it goes on. */
export function remember(x: Iterable<string>, now: Iterable<string> = []) { heard.clear(); said.clear(); for (const y of x) heard.add(y); for (const y of now) said.add(y) }
/** Everything that was said in this run, by the name of its writer or by its first words. */
export const spoken = () => [...said]
const short = (x: string) => x.slice(0, 40)
/** Deal in an order that the dice decide, and what is new to the player first. */
const deal = <T>(d: () => number, all: readonly T[], key: (x: T) => string) => { const x = shuffled(d, all); return [...x.filter((y) => !heard.has(key(y))), ...x.filter((y) => heard.has(key(y)))] }
const speak = <T>(x: T, key: string): T => { said.add(key); return x }
/** One of several texts for the same thing: the dice decide, but never the one of the last run. name: of the thing. */
const vary = (v: View, name: string, all: readonly string[]): string => { const i = deal(dice(v.seed, name), all.map((_, k) => k), (k) => `${name} ${k}`)[0]; return speak(all[i], `${name} ${i}`) }

export const MODULE: Record<Kind | 'hull', string> = { homes: 'homes', farm: 'farm', reactor: 'reactor', workshop: 'workshop', telescope: 'telescope', antenna: 'antenna', lab: 'lab', engines: 'engines', hull: 'empty room' }
/** The three sides that want the same people and the same supplies. count: what stands behind the number. */
export const SIDE: Record<Side, { name: string; count: (n: number) => string; how: string }> = {
  class: { name: 'The class', count: children, how: 'Children who are still in the class on Earth.' },
  worlds: { name: 'The new worlds', count: (n) => s(n, 'point'), how: `${s(N.points[0], 'point')} for each strong colony, and ${N.points[1]} for each struggling one.` },
  ship: { name: 'Your ship', count: crews, how: 'Crews who are aboard.' },
}
export const SIDES: Side[] = ['class', 'worlds', 'ship']
/** What the next star of a side needs, or null if it has all three. */
export const nextStar = (v: View, side: Side) => N.stars[side].find((n) => n > v.sides[side].count) ?? null

/** What a side needs for one star more. Children never come back, so there it says what you need for the stars you have. */
export function starLine(v: View, side: Side): string {
  const n = v.sides[side].count, next = nextStar(v, side), have = v.sides[side].stars
  if (side !== 'class') return next ? `${cap(SIDE[side].count(next - n))} more for the next star.` : ''
  return have ? `You keep ${have === 1 ? 'this star' : `these ${have} stars`} as long as ${children(N.stars.class[have - 1])} are left.` : 'Too many children are lost for a star.'
}

const improved = (key: string) => N.tree.find((x) => x.key === key)!
const head = (ship: Ship) => improved(N.ships[ship].learned[0]).name, fewer = (ship: Ship) => `${crews(N.crews - N.ships[ship].crews)} fewer`
/** The ship of a run, in a few words. */
export const SHIP: Record<Ship, string> = {
  known: 'the usual one',
  long: `a long one: ${s(N.ships.long.layout.length - N.layout.length, 'more empty room')}, but ${fewer('long')}`,
  full: `a full one: ${crews(N.ships.full.crews - N.crews)} more, but no telescope, and only ${N.ships.full.food} food`,
  fast: `a fast one: it has ${head('fast')} already, but no workshop, and ${fewer('fast')}`,
  learned: `a learned one: it has ${head('learned')} already, but ${fewer('learned')}, and only ${N.ships.learned.food} food`,
}

// ------------------------------------------------------------------------------------------------ the need at home
/** say: how each step sounds in a sentence. looks: the kind of world that Earth looks for. */
export const NEED: Record<Need, { name: string; looks: string; say: string[] }> = {
  food: { name: 'Earth needs food', looks: 'good soil and good water', say: ['There is enough to eat', 'Food is short', 'The children are hungry', 'Children are starving', 'There is famine', 'Panic on Earth: they fight for the last bread'] },
  medicine: { name: 'Earth needs medicine', looks: 'good water and a good temperature', say: ['Everybody is well', 'Medicine is short', 'Children are sick', 'The sickness spreads', 'There is a plague', 'Panic on Earth: nobody opens the door any more'] },
  room: { name: 'Earth needs room to live', looks: 'good air and good gravity', say: ['There is room for everybody', 'It is crowded', 'The houses are packed', 'The city is overrun', 'Houses collapse', 'Panic on Earth: they sleep on the roads'] },
}
export const stepName = (need: Need, step: number) => cap(N.needs[need].words[step])
/** Is the edge the next thing you reach? */
const toEdge = (v: View) => (v.stop ? v.stop.last : !v.flight?.world)
/** What waits at home when you land, if you change nothing. With a route it speaks about that one. As long as two are open and lead to different losses, it names both. lines: the same, short, and each of the two is good or bad by itself. more: what Earth takes, for a panel with room for it. */
export function homeAhead(v: View, route?: Glimpse): { when: string; text: string; bad: boolean; lines: { text: string; more: string; bad: boolean }[] } {
  const two = !route && !v.home.ahead ? v.stop!.next! : null, a = route?.home ?? v.home.ahead ?? two![0].home, when = toEdge(v) ? 'At the edge' : v.stop ? 'At your next landing' : 'When you land'
  const lost = (x: Glimpse['home']) => (x.lost ? `${cap(children(x.lost))} will be lost` : 'Nobody will be lost'), takes = (x: Glimpse['home']) => (x.takes ? `. Earth will take a delivery from ${x.takes}, and ${v.colonies.find((c) => c.name === x.takes)?.state === 'strong' ? 'they will struggle for good after that' : 'that will be their end'}` : ''), says = (x: Glimpse['home']) => `${lost(x)}${takes(x)}.`
  const bad = (x: Glimpse['home']) => x.lost > 0 || !!x.takes
  if (two && (two[0].home.lost !== two[1].home.lost || two[0].home.takes !== two[1].home.takes)) return { when, text: two.map((x) => `If you fly to ${x.name}: ${says(x.home).replace(/^./, (y) => y.toLowerCase())}`).join(' '), bad: true, lines: two.map((x) => ({ text: `To ${x.name}: ${x.home.lost ? `${children(x.home.lost)} lost` : 'nobody is lost'}`, more: x.home.takes ? `, and Earth takes from ${x.home.takes}` : '', bad: bad(x.home) })) }
  return { when, text: says(a), bad: bad(a), lines: [{ text: lost(a), more: takes(a), bad: bad(a) }] }
}
/** The children who are lost if you fly now, for a place where nothing else speaks about Earth: "3 children lost". Empty if nobody is. */
export function lostAhead(v: View): { n: number; text: string } {
  const all = v.over ? [] : v.home.ahead ? [v.home.ahead.lost] : v.stop!.next!.map((x) => x.home.lost), n = Math.max(0, ...all), least = Math.min(...all)
  return { n, text: !n ? '' : least < n ? `up to ${children(n)} lost` : `${children(n)} lost` }
}

/** How many children are lost at this step: with the Radio school, one less. */
export const lostAt = (v: View, step: number) => Math.min(v.home.children, Math.max(0, N.lost[step] - (v.tree.find((x) => x.key === 'radio-school' && x.state === 'learned')?.value ?? 0)))

/** Every child has a chair and a name. They are lost in an order that the dice decide, so every run misses others. */
const NAMES = 'Emil Noor Jun Tara Milo Zoe Ravi Lena Omar Kaya Finn Suri Teo Nadia Otto Ines Bo Mara Eli Yuki Sami Vera Lev Ruth'.split(' ')
const dealt = (v: View) => shuffled(dice(v.seed, 'class'), NAMES.map((_, i) => i))
/** The last six sit in the front row, and the picture cuts their desks off. So a candle stands there only after all the others. */
const order = (v: View) => { const all = dealt(v); return [...all.filter((i) => i < 18), ...all.filter((i) => i >= 18)] }
/** The chairs that stay empty. */
export const lostSeats = (v: View) => order(v).slice(0, N.children - v.home.children)
export const lostNames = (v: View) => lostSeats(v).map((i) => NAMES[i])
/** Children who stay at home for now, because it is bad there. They come back when it gets better. */
export const awaySeats = (v: View) => { const lost = lostSeats(v); return dealt(v).reverse().filter((i) => !lost.includes(i)).slice(0, [0, 0, 3, 5, 7, 9][v.home.step]) }
export const AWAY: Record<View['need'], string> = { food: 'too hungry for school', medicine: 'too sick for school', room: 'because school is too far' }

// ------------------------------------------------------------------------------------------------ the ship
const BASE: View['makes'] = { homes: N.room, farm: N.farm, reactor: N.reactor, workshop: N.workshop, telescope: N.seen, antenna: 0, lab: N.lab }
/** What a room does, with the numbers of today: improvements and the sun are counted in. */
export function roomNote(m: Module | 'hull', v?: Pick<View, 'makes' | 'levels'>): string {
  const x = v?.makes ?? BASE, needs = (m === 'farm' && v?.levels.farm === 'a') || (m === 'reactor' && v?.levels.reactor === 'a') ? 'Needs no crew' : 'Needs a crew', light = m === 'hull' ? 0 : N.uses[m]
  switch (m) {
    case 'homes': return `Beds for ${crews(x.homes)}, ${N.loud} less for each reactor or workshop next to it. Uses ${light} energy a turn.`
    case 'farm': return `Makes ${x.farm} food a turn. ${needs}, and ${light} energy a turn.`
    case 'reactor': return `Makes ${x.reactor} energy a turn. ${needs}. It is loud, so homes next to it lose a bed.`
    case 'workshop': return `Everything you build costs ${x.workshop} less. One is enough. ${needs}, and ${light} energy a turn. Loud, like a reactor.`
    case 'telescope': return `Shows ✓ or ✕ for ${x.telescope} of ${TRAITS.length} things about each next world. One is enough. Uses ${light} energy a turn.`
    case 'antenna': return `Carries your messages. Uses ${light} energy a turn.`
    case 'lab': return `Makes ${x.lab} knowledge a turn. You pay with it for better rooms. ${needs}, and ${light} energy a turn.`
    case 'hull': return `${N.hold} more storage. Put something in it later. The engines need ${N.engine} energy more for every ${N.perEngine} rooms.`
  }
}
/** The same in two words, for a price card. Beds stand there as a number of their own. */
export const roomGain = (m: Module | 'hull', v?: Pick<View, 'makes'>): string => { const x = v?.makes ?? BASE; return { homes: '', farm: `+${x.farm} food`, reactor: `+${x.reactor} energy`, workshop: `−${x.workshop} cost`, telescope: 'sees far', antenna: '', lab: `+${x.lab} knowledge`, hull: `+${N.hold} storage` }[m] }
/** What changes when a crew starts in a room, or leaves it. now: with this crew the room works on this turn: the crew was there when the turn began, and there is light. makes: what a room makes today, from the view. sleep: what a crew without work does not eat, in a sleeping hall. */
export function crewChange(m: Module, on: boolean, now: boolean, makes: View['makes'] = BASE, sleep = 0): string {
  const sign = on ? '+' : '−', gain = m === 'workshop' ? `building costs ${makes.workshop} ${on ? 'less' : 'more'}` : `${sign}${makes[m]} ${m === 'farm' ? 'food' : m === 'lab' ? 'knowledge' : 'energy'} a turn`, light = N.uses[m]
  const eats = sleep ? `${on ? '−' : '+'}${sleep} food` : '', costs = [light && `−${light} energy`, eats].filter(Boolean).join(' and ')
  if (on && !now) return `${costs ? `${costs} a turn from now on, ` : ''}${gain} from the next turn on`
  if (!now) return `on this turn it ${m === 'workshop' ? 'is of no use' : 'makes nothing'} anyway${eats ? `, and ${eats} a turn` : ''}`
  return `at once: ${eats && m === 'farm' ? `${sign}${makes.farm - sleep} food a turn` : gain}${light ? `, ${on ? '−' : '+'}${light} energy a turn` : ''}${eats && m !== 'farm' ? `, ${eats} a turn` : ''}`
}

// ------------------------------------------------------------------------------------------------ better rooms
/** What your people say when they have learned it: one sentence for each improvement. What it does stands in `says`. */
export const LEARNED: Record<string, string> = {
  'double-decks': 'The beds stand two high now, and everybody wants the lower one.',
  nursery: 'There is a room with small chairs now, and it is never quiet.',
  'sleeping-hall': 'Whoever has no work lies down and sleeps until somebody needs them.',
  'tall-farms': 'The farms grow upwards now, and you need a ladder for the beans.',
  'harvest-robots': 'Small machines pick the beans, and somebody has given them names.',
  'night-harvest': 'The lamps in the farms burn all night, and the plants do not mind.',
  'hot-core': 'The reactors glow a little brighter, and nobody freezes in the corridor any more.',
  'self-running-core': 'The reactors look after themselves now, and their people miss the noise.',
  'twin-core': 'A second heart beats in every reactor, and you can feel it in the floor.',
  'big-tools': 'There is a hammer in the workshop now that needs two people.',
  'fast-hands': 'They build with four hands and one plan, and nobody waits for the paint.',
  'container-press': 'A big press closes the containers, and it does the second one while you still wave at the first.',
  'big-mirror': 'The new mirror is so clean that you can count the hills.',
  'survey-probes': 'Small probes fly ahead and mark the best places to load.',
  'landing-maps': 'Your scouts draw a map before anybody walks, and one danger is a red line on it.',
  'clear-line': 'The line is so clear that you hear them breathe before they speak.',
  'good-advice': 'Every evening somebody at the antenna explains how to pack a crate.',
  'radio-school': 'Your teacher reads to the class on Earth, and the children who listen stay.',
  'second-bench': 'A second bench stands in the lab, and at once there are two opinions.',
  'field-lab': 'The lab has wheels now, and it is the first thing that rolls out when you land.',
  'seed-boxes': 'Everybody who stays behind gets a box of seeds and a page of patience.',
  'ion-engines': 'The engines burn blue now, and the old charts are too slow for them.',
  'star-engines': 'You hardly hear the engines any more, and the lights outside move.',
  'cold-engines': 'The engines take what they need from the dark, and nobody quite knows how.',
}
/** The rules say trait, and the player reads sign: air, water, soil, temperature and gravity stand as signs on every world. */
const plain = (text: string) => text.replace(/\btraits\b/g, 'signs')
/** What an improvement does, and which room has to work for it. From when on it counts depends on the moment: helpsWhen() says that. */
export function improvementLine(x: Improvement): string {
  const room = { homes: '', farm: '', reactor: '', workshop: 'a workshop that works', telescope: 'a telescope that works', antenna: '', lab: x.key === 'second-bench' ? '' : 'a lab that works', engines: '' }[x.room]
  return `${plain(x.says)}.${room ? ` It needs ${room}.` : ''}`
}
/**
 * When an improvement helps, from when on, and if it helps at all: half a sentence for its card. off: it does nothing now, at this sun, or in the rest of this run.
 * All numbers come from the rules and from the ship as it is.
 */
export function helpsWhen(v: View, x: Improvement): { text: string; off: boolean } {
  const say = (text: string) => ({ text, off: false }), no = (text: string) => ({ text, off: true })
  const to = N.worlds - (v.visited.length - 1), here = !!v.stop?.number, over = !to && !here, left = v.land - v.turn, worlds = here && to ? `here, and on ${s(to, 'world')} more` : here ? 'only here, on the last world' : `on ${s(to, 'world')} still to come` // to: worlds that are still to come
  const last = !to && !v.stop?.next // the edge comes next
  const all = (m: Module) => v.hexes.filter((h) => h.module === m), on = (m: Module) => all(m).filter((h) => h.works && !h.dark).length
  const soon = (m: Module) => !all(m).some((h) => h.works && !h.dim) && all(m).some((h) => h.crew && !h.works && !h.dark), START = 'works from the next turn on' // its crew is there, and begins on the next turn
  const none = (m: Module) => (!all(m).length ? `you have no ${m}` : soon(m) || all(m).some((h) => h.works && !h.dim) ? '' : all(m).some((h) => h.works || h.crew) ? `your ${m} is dark` : `your ${m} has no crew`)
  const more = (m: Module, what: string) => (on(m) ? say(`+${on(m) * x.value} ${what} a turn now`) : soon(m) && !(last && left < 2) ? say(START) : no(`no ${m} works now`))
  const free = (m: Module) => { const work = all(m).filter((h) => h.crew).length, wait = all(m).filter((h) => h.waits).length; return work ? say(`frees ${crews(work)} now`) : wait ? say(`${s(wait, m)} ${wait === 1 ? 'waits' : 'wait'} for a crew`) : no(`no ${m} needs one now`) }
  const first = v.year.birthIn, born = (every: number) => { const b = first === null ? Infinity : first - (N.birth - every); return b > left ? 0 : 1 + Math.floor((left - Math.max(1, b)) / every) } // new crews until you land
  switch (x.key) {
    case 'double-decks': { const free = v.beds - v.crews; return free <= 0 ? say('the homes are full now') : free < born(birthTurns(v)) ? say(`only ${s(free, 'bed is', 'beds are')} free now`) : no(`${s(free, 'bed is', 'beds are')} free now`) }
    case 'nursery': return v.crews >= v.beds ? no('not while the homes are full') : last && born(x.value) <= born(N.birth) ? no('no crew more before the edge') : say(`instead of every ${turns(N.birth)}`)
    case 'sleeping-hall': return v.idle ? say(`saves ${v.idle} food a turn now`) : no('every crew has work now')
    case 'tall-farms': case 'night-harvest': return more('farm', 'food')
    case 'hot-core': case 'twin-core': return more('reactor', 'energy')
    case 'harvest-robots': return free('farm')
    case 'self-running-core': return free('reactor')
    case 'big-tools': case 'fast-hands': return last && left - Number(soon('workshop')) <= N.moduleTurns ? no('no new room is ready in time') : none('workshop') ? no(none('workshop')) : say(soon('workshop') ? START : x.key === 'big-tools' ? `${v.makes.workshop + x.value} less in all` : 'from the next job on, never under 1 turn')
    case 'container-press': return over ? no('no world comes any more') : none('workshop') ? no(none('workshop')) : !here || !soon('workshop') ? say(worlds) : to ? say(`on ${s(to, 'world')} still to come`) : no('your crew starts too late for this world')
    case 'big-mirror': {
      if (!to || (to === 1 && !v.stop)) return no('no choice of worlds comes any more')
      if (none('telescope')) return no(none('telescope'))
      const next = v.stop?.next ?? null, ahead = v.flight?.world, dusty = next?.filter((w) => N.suns[w.sun].dust) ?? []
      if (next ? dusty.length === 2 : ahead?.newSun && N.suns[ahead.sun].dust) return no(next?.[0].newSun ? 'not at young suns, like both of these' : 'not at a young sun, like this one')
      return say(dusty.length ? `not at ${dusty[0].name}: a young sun` : 'not at a young sun')
    }
    case 'survey-probes': return over ? no('no world comes any more') : none('telescope') ? no(none('telescope')) : say(worlds)
    case 'landing-maps': return over ? no('no world comes any more') : none('telescope') ? no(none('telescope')) : !to && !v.stop!.deaths ? no('nothing kills on the last world') : say('only where you leave people')
    case 'clear-line': {
      const wait = v.colonies.filter((c) => c.readyIn), some = !to ? wait.filter((c) => Math.max(0, c.readyIn! - x.value) + v.travel <= left) : wait
      return some.length ? say(`helps ${list(some.map((c) => c.name))}`.length > 34 ? `helps ${some.length} of your colonies` : `helps ${list(some.map((c) => c.name))}`) : to ? no('no colony waits now') : no('too late before the edge')
    }
    case 'good-advice': return !to && !v.colonies.some((c) => !c.ask.problem || (c.turn === v.turn && c.state !== 'dead' && v.travel < left)) ? no('no delivery leaves any more') : say('not with your own containers')
    case 'radio-school': return say('only when children are lost')
    case 'second-bench': return !to ? no('too late: the edge is near') : more('lab', 'knowledge')
    case 'field-lab': return !to ? no('no landing comes any more') : none('lab') ? no(none('lab')) : say(`${s(to, 'landing')} still to come`)
    case 'seed-boxes': {
      const age = (c: ColonyView) => (c.readyIn === null ? x.value : N.readyAfter - (v.levels.antenna === 1 ? 0 : improved('clear-line').value) - c.readyIn + (c.waits ?? 0)), weak = v.colonies.filter((c) => c.state === 'struggling' && !c.hurried)
      if (none('lab')) return no(none('lab'))
      return !to && !weak.some((c) => x.value - age(c) <= left) ? no('nobody gets strong before the edge') : say(weak.length ? `you have ${weak.length} weak now` : 'counted since you left them')
    }
    case 'ion-engines': case 'star-engines': {
      const all = v.stop?.next?.map((w) => w.turns) ?? (v.stop ? [left] : [])
      if (v.stop) return all.every((n) => n <= N.flight.min) ? no(`no flight is under ${turns(N.flight.min)}`) : say(`${to ? 'from the flight you pick now' : 'for your last flight'}, never under ${N.flight.min}`)
      return !to ? no('this is your last flight') : to === 1 && N.flight.edge - v.engines.turns <= N.flight.min ? no('your last flight cannot get any shorter') : say(to === 1 ? 'not this flight, only the last one' : 'not this flight, but every later one')
    }
    case 'cold-engines': return say(`+${v.year.used.engines} energy a turn now`)
  }
  return say('')
}
/** How many turns a new crew needs. */
export const birthTurns = (v: View) => (v.levels.homes === 'a' ? improved('nursery').value : N.birth)

// ------------------------------------------------------------------------------------------------ the way
/** sights: what you see when you land at its first world, in three ways. */
export const SUN: Record<Sun, { name: string; good: string; bad: string; sights: [string, string, string] }> = {
  yellow: { ...N.suns.yellow, sights: ['A yellow sun, like the one over Earth. A few people turn away, and nobody asks why.',
    'The sun here is yellow, and it comes up slowly. Somebody says good morning to it, out of habit.',
    'Yellow light lies on the table. For a moment it looks like an afternoon on Earth.'] },
  red: { ...N.suns.red, sights: ['The sun is red and very old. At noon it gives as much light as a fireplace.',
    'An old red sun fills half of the sky. You can look straight at it, and it does not hurt.',
    'Everything is red here: the ground, the boats and your own hands. This sun burns low, and it has done so for a very long time.'] },
  blue: { ...N.suns.blue, sights: ['The sun is blue, and so is every face in its light. The reactors hum louder than before.',
    'A blue sun, small and very bright. People hold a hand over their eyes, and the reactors like it.',
    'The light is blue and hard, and every shadow has a sharp edge. At the reactors they check their numbers twice, because they are so good.'] },
  two: { ...N.suns.two, sights: ['Two suns. When one of them goes down, the other one comes up, and nobody knows when to sleep.',
    'Everybody has two shadows here. The smallest children aboard try to run away from both.',
    'There are two suns in the sky, and it never gets dark. The cooks have stopped asking which meal it is.'] },
  dead: { ...N.suns.dead, sights: ['This sun is dead. It still turns, and its light runs over the ground like a lamp that looks for somebody.',
    'This sun burned out long before you came. What is left of it is as small as a city, and it blinks.',
    'The sun here is dead, and still it sends its light, very fast and very even. Somebody counts along for a while, and then stops.'] },
  young: { ...N.suns.young, bad: plain(N.suns.young.bad), sights: ['This sun has only just begun. The dust around it glows, and you saw nothing until you were through.',
    'The sun is so young that its dust has not settled yet. The first thing you saw of this world was the ground under your boats.',
    'Dust and light are everywhere, and the sun in the middle of it is still new. Nobody could tell you what waits here until you landed.'] },
}
/** What a sun does, in one line: the good thing and the bad one. */
export const sunLine = (x: Sun) => `${SUN[x].name}. ${SUN[x].good}. ${SUN[x].bad}.`
/** Said on the turn on which you land at a new sun. */
export const sunSight = (v: View) => (v.stop && v.sun && v.stop.number % 2 ? vary(v, `sun ${v.sun}`, SUN[v.sun].sights) : '')
export const HOLE = { name: 'The black hole', story: 'Close to it time runs slowly. Aboard you notice nothing, but outside everybody grows older faster than you.' }
/** How long a flight takes, on both clocks. */
export const flightLine = (g: Glimpse) => (g.hole ? `Past the black hole: ${turns(g.turns)} for you, and ${g.outside} outside` : `${cap(turns(g.turns))}`)
/** When the flight ends that you are on, or that comes next. Nobody lands at the edge. */
export function arrival(v: View): string {
  const open = v.stop?.next && v.stop.route === null && v.stop.next[0].land !== v.stop.next[1].land ? v.stop.next.map((x) => x.land).sort((a, b) => a - b).join(' or ') : v.land
  return `${toEdge(v) ? 'you reach the edge' : 'you land'} on turn ${open}`
}
/** Too little food, and nobody starves of it yet. It never says "nobody dies" alone: on Earth somebody may. */
export const NOBODY_DIES = 'hungry, but nobody dies on your ship'
/** Who starves before you land, if nothing changes. A crew that is born before the food ends counts too. Empty: nobody. */
export const starving = (v: View) => (!v.starve ? '' : v.starve < v.crews + Number(v.bornAt !== null && v.short.food !== null && v.bornAt <= v.short.food) ? `${crews(v.starve)} will starve` : 'everybody will starve')
/** What it costs if food or energy ends before you land. Empty if both last. */
export function shortage(v: View): string {
  const food = v.short.food, energy = v.short.energy, when = (t: number) => (t === v.turn ? 'this turn' : `on turn ${t}`)
  return [food !== null && `Food ends ${when(food)}, and ${arrival(v)}: ${(starving(v) || NOBODY_DIES).replace(/^everybody.*/, '$&, and the run is over')}.`, energy !== null && `Energy ends ${when(energy)}, and ${arrival(v)}: rooms go dark.`].filter(Boolean).join(' ')
}
/** Rooms that lose their crew: "3 farms and the workshop lose their crews". */
export function emptied(v: View, list: Module[]): string {
  const kinds = [...new Set(list)], name = (m: Module) => { const n = list.filter((x) => x === m).length; return n > 1 ? `${n} ${MODULE[m]}s` : v.hexes.filter((h) => h.module === m && h.crew).length > 1 ? `a ${MODULE[m]}` : `the ${MODULE[m]}` }
  return list.length ? `${cap(kinds.map(name).join(', ').replace(/, ([^,]*)$/, ' and $1'))} ${list.length === 1 ? 'loses its crew' : 'lose their crews'}` : ''
}
/** Rooms by kind: "the workshop, 3 homes and a farm". */
export const kinds = (x: Module[]) => list([...new Set(x)].map((m) => { const n = x.filter((y) => y === m).length; return n > 1 ? `${n} ${MODULE[m].replace(/s?$/, 's')}` : m === 'homes' ? 'homes' : `${['farm', 'lab'].includes(m) ? 'a' : 'the'} ${MODULE[m]}` }))
/** How long food or energy lasts, in a few words. */
export function lasts(v: View, what: 'food' | 'energy'): string {
  const at = v.short[what]
  return at === null ? '' : at === v.turn ? 'not enough for this turn' : at === v.turn + 1 ? 'runs out next turn' : `runs out on turn ${at}`
}
/** Why food or energy ends, although the number next to it may look harmless. */
export function whyEnds(v: View, what: 'food' | 'energy'): string {
  const at = v.short[what], more = v.year[what]
  if (at === null || at === v.turn) return ''
  if (more < 0) return `Each turn uses ${-more} more than you make.`
  const job = what === 'energy' ? v.hexes.find((h) => h.job)?.job ?? v.extra : null
  if (what === 'food') return v.bornAt !== null && v.bornAt <= at ? `One more crew has to eat from turn ${v.bornAt} on.` : 'Farms go dark before that.'
  return job && job.done <= at ? `The new room uses some from turn ${job.done} on.` : 'Your ship will use more by then.'
}
/** Why no new crew is on its way, if none is. */
export const noBirth = (v: View) => (v.bornAt ? '' : v.year.hungry ? 'People are hungry: no new crew grows up' : v.crews >= v.beds ? 'The homes are full: no new crew grows up' : v.crews >= v.year.beds ? 'The homes are dark: no new crew grows up' : v.year.birthIn !== null && v.turn + v.year.birthIn > v.land ? `No new crew grows up before ${toEdge(v) ? 'the edge' : 'you land'}` : 'Food or energy ends first: no new crew grows up')
export const energyUse = (v: View) => `${v.year.made.energy} made, ${v.year.used.modules} for rooms, ${v.year.used.engines || 'nothing'} for the engines`
export const foodUse = (v: View) => `${v.year.made.food} made, ${v.year.used.people} eaten`

// ------------------------------------------------------------------------------------------------ colonies
export const STATE: Record<State, string> = { strong: 'strong', struggling: 'struggling', dead: 'nobody lives there' }
/** One crew that has got strong is still few people, and sends as little as before. */
export const stateName = (c: Pick<ColonyView, 'state' | 'alive'>) => (c.state === 'strong' && c.alive < 2 ? 'small, but safe' : STATE[c.state])
/** What so many steps for Earth bring, if only some of them count. */
export const better = (n: number, counts: number, when = '') => `${counts === n ? steps(n) : counts ? `only ${steps(counts)}` : 'nothing'} better on Earth${when}${counts < n ? ', because it can store no more' : ''}`
/** What asking a colony does, in two parts: what Earth gets, and what it costs them. While children are in danger it also says if it would come too late for the next landing. */
export function askWords(v: View, c: ColonyView): { gain: string; cost: string; bad: boolean } {
  const a = c.ask, gain = better(a.steps, a.counts, ` on turn ${a.arrives}`), late = v.home.ahead?.lost && a.arrives > v.land ? ' It comes too late for your next landing.' : '', gift = c.thanksAt ? ` Their gift on turn ${c.thanksAt} will not come.` : ''
  if (!a.hurried) return { gain, cost: `It does not hurt them.${late}`, bad: false }
  return { gain, cost: (a.after === 'dead' ? 'They are not ready. It would be their end.' : `They are not ready, and they will struggle for good: ${s(N.points[0] - N.points[1], 'point')} less.${gift}`) + late, bad: true }
}
/** For a world with what Earth looks for. A colony of one crew gets nothing for it, so as long as more can join it, there stands what two would send. late: they have to hurry. '': nothing from there reaches Earth any more. */
export const wantedLine = (c?: ColonyView | null) => (c?.late && (c.sent || c.ask.problem?.includes('too late')) ? '' : !c || c.alive !== 1 ? 'Earth looks for such a world.' : c.sent || !c.here ? '' : `If ${crews(2)} live here${c.late ? ' and you hurry them' : ''}, they send ${steps(c.ask.steps + N.sends.wanted - N.sends.struggling)}, because Earth looks for such a world.`)
/** What a colony has for Earth, and when, in one short line. now: you can ask for it, and it does not hurt them. */
export function colonyNote(c: ColonyView): { text: string; now: boolean } {
  const a = c.ask, say = (text: string, now = false) => ({ text, now })
  if (c.state === 'dead') return say('Nobody lives there any more')
  if (c.sent) return say(c.hurried ? 'They have sent their delivery too early, and they struggle for good' : 'They have sent their delivery')
  if (a.problem?.includes('too late')) return say('Too late: it would reach Earth after the end')
  if (c.ready) return say(`Ready: ${steps(a.steps)} for Earth`, !a.problem)
  return say(`${cap(steps(a.steps))} for Earth, ready in ${turns(c.readyIn!)}`)
}

// ------------------------------------------------------------------------------------------------ offers
/** side: who gets something, or pays for it. supplies: of this world, before they are loaded. */
export interface Gain { side: Side | 'container' | 'supplies' | 'materials' | 'energy' | 'knowledge' | 'nothing'; text: string; good: boolean }
interface Answer { label: string; gains: Gain[] }
const O = N.offers, get = (side: Gain['side'], text: string): Gain => ({ side, text, good: true }), pay = (side: Gain['side'], text: string): Gain => ({ side, text, good: false }), nothing: Gain[] = [{ side: 'nothing', text: 'Nothing changes', good: true }]
const closed = O.wreck.containers === 1 ? 'a closed container' : `${O.wreck.containers} closed containers`
/** What a world offers. far: one line on the card of the next world. stories: three ways to meet it. The facts and the numbers are the same in all of them, and each fits any world, the picture and every letter that may follow. inside: the same three on a world where nobody could sit in the open like that, see looks.ts. yes and no: the words on the button, and what each side gets. */
export const OFFER: Record<Offer, { name: string; far: string; stories: [string, string, string]; inside?: [string, string, string]; yes: Answer; no: Answer }> = {
  wreck: { name: 'The broken ship', far: `Broken ship: ${crews(O.wreck.crews)} (costs ${supplies(O.wreck.loads)}), or ${containers(O.wreck.containers)} and ${steps(O.wreck.steps)} for Earth`,
    stories: [`A cargo ship lies on the plain, broken in two. ${people(O.wreck.crews)} people wait next to it, hungry and afraid. In it stand ${closed}, and one more for Earth. It is sinking, and there is time to save the people or the cargo, not both.`,
      `The captain of a broken cargo ship has written a list: ${people(O.wreck.crews)} hungry people, ${closed}, and one more for Earth. The ship is sinking into the ground, and you can save one half of the list. The captain does not say which.`,
      `Somebody beats on metal, always three times: ${people(O.wreck.crews)} hungry people in one half of a broken cargo ship. In the other half stand ${closed}, and one more for Earth. Both are sinking, and your boats can empty only one.`],
    inside: [
      `A cargo ship lies here, broken in two. In the half that still has air ${people(O.wreck.crews)} hungry people wait, and they are afraid. In the other half stand ${closed}, and one more for Earth. The wreck is sinking, and there is time to save the people or the cargo, not both.`,
      `Somebody knocks from the inside of a broken cargo ship. One half still has air, and ${people(O.wreck.crews)} hungry people sit there in the dark. In the other half stand ${closed}, and one more for Earth. Both are sinking, and your boats can empty only one.`,
      `“We can hear you,” says a voice on the radio. It comes from a broken cargo ship, from the half that still has air: ${people(O.wreck.crews)} hungry people. The other half holds ${closed}, and one more for Earth. All of it is sinking, and you can save only one half.`],
    yes: { label: 'Take the people', gains: [get('ship', `+${crews(O.wreck.crews)}`), pay('supplies', `−${supplies(O.wreck.loads)}`)] }, no: { label: 'Take the cargo', gains: [get('container', `+${containers(O.wreck.containers)}`), get('class', `${steps(O.wreck.steps)} better on Earth`)] } },
  sleepers: { name: 'The sleepers', far: `Sleepers: ${crews(O.sleepers.crews)} or ${steps(O.sleepers.steps)} for Earth`,
    stories: [`${people(O.sleepers.crews)} people sleep in an old hall under the ground, next to their supplies. If you wake them, they need these supplies themselves. If they sleep on, Earth can have the supplies.`,
      `There is a note on a door under the ground: “Please wake us when the ship comes.” Behind it ${people(O.sleepers.crews)} people sleep under glass, and their boxes stand next to them in long rows. No ship ever came. But whoever wakes up needs what is in the boxes, and Earth needs it too.`,
      `${people(O.sleepers.crews)} people lay down in this old hall to wait for better days, and a small machine still counts how long. It says that they can sleep for many years more. Their supplies are enough for them, if you wake them now, or for Earth, if you do not.`],
    yes: { label: 'Wake them', gains: [get('ship', `+${crews(O.sleepers.crews)}`)] }, no: { label: 'Let them sleep', gains: [get('class', `${steps(O.sleepers.steps)} better on Earth`)] } },
  mine: { name: 'The mine', far: `Mine: ${steps(O.mine.steps)} for Earth (costs ${crews(O.mine.crews)})`,
    stories: [`There is good metal under the hill, and for that metal traders would bring Earth what it needs. ${O.mine.crews === 1 ? 'One crew' : crews(O.mine.crews)} would stay down there for good, to dig.`,
      `Somebody has dug here before you. The rails are still good, and so is the metal at the end of them. Traders would take it, and bring Earth what it needs. They have only one question: which ${people(O.mine.crews)} of your people stay here for good, to dig?`,
      `A miner from your landing team puts a stone on your table, and it shines. Under the hill there is enough of it for years, and for such metal traders would bring Earth what it needs. “But somebody has to stay with it,” the miner says. “${people(O.mine.crews)} of us, and not only for a while.”`],
    inside: [
      `There is good metal under the hill, at the end of a tunnel with lamps and air. For that metal traders would bring Earth what it needs. ${O.mine.crews === 1 ? 'One crew' : crews(O.mine.crews)} would stay down there for good, to dig.`,
      `Somebody has dug here before you: a tunnel with lamps and air, and good metal at the end of it. Traders would take it, and bring Earth what it needs. They have only one question: which ${people(O.mine.crews)} of your people stay down there for good?`,
      `A miner from your landing team comes up from a tunnel with lamps and air, and puts a stone on your table. It shines. For such metal traders would bring Earth what it needs. “But somebody has to stay down there,” the miner says. “${people(O.mine.crews)} of us, and not only for a while.”`],
    yes: { label: 'Leave them here', gains: [get('class', `${steps(O.mine.steps)} better on Earth`), pay('ship', `−${crews(O.mine.crews)}`)] }, no: { label: 'Keep them aboard', gains: nothing } },
  station: { name: 'The silent station', far: `Silent station: ${O.station.knowledge} knowledge, or ${steps(O.station.steps)} for Earth`,
    stories: ['An old station hangs over this world, and nobody answers. It has a library and a full store. Before it falls, your boats can empty one of the two: the books for your lab, or the store for Earth.',
      'The station over this world comes down a little every day. Its people left long ago, and they took nothing with them. The store is full, and one room has books on every wall. Your boats can go there once before it falls: for the books that your lab needs, or for the store that Earth needs.',
      '“Take what you need, and close the door,” somebody has painted on a wall of the empty station. There is a library, and a full store. But the station is falling, and there is time for only one of them. The books would help your lab, and the store would help Earth.'],
    yes: { label: 'Take the books', gains: [get('knowledge', `+${O.station.knowledge} knowledge`)] }, no: { label: 'Send the store to Earth', gains: [get('class', `${steps(O.station.steps)} better on Earth`)] } },
  engine: { name: 'The drifting engine', far: `Drifting engine: flights ${turns(O.engine.turns)} shorter (costs ${O.engine.materials} materials), or ${O.engine.energy} energy`,
    stories: ['An engine drifts here, torn off a ship that nobody remembers. It is still warm. Your people can build it in, or take out the energy that is left in it.',
      'The people at your engines all stand at one window. Outside drifts the engine of a ship that is long gone, and deep inside it a blue light still burns. They want to build it in, and they already argue where. One of them says, more quietly, that its energy would also light many rooms.',
      'Your scouts thought that it was a rock, until it blinked. It is an engine, very old and very big, and it has been alone for a long time. With enough metal your people can fix it next to your own, and it will push with them. Or they take out the energy, and leave the rest to the dark.'],
    yes: { label: 'Build it in', gains: [get('ship', `every flight ${turns(O.engine.turns)} shorter`), pay('materials', `−${O.engine.materials} materials`)] }, no: { label: 'Take the energy', gains: [get('energy', `+${O.engine.energy} energy`)] } },
  freighter: { name: 'The slow freighter', far: `Freighter: ${steps(O.freighter.steps)} for Earth, ${turns(O.freighter.turns)} later (costs ${supplies(O.freighter.loads)})`,
    stories: ['An old freighter is on its way to Earth, and half of it is empty. The captain would take something along, but is in no hurry.',
      '“I fly to Earth. I always fly to Earth,” says the captain of the round little ship next to yours. The ship is older than the captain, and half of it is empty. It would carry something for you, and it would arrive. Only not soon.',
      'A freighter has stopped here to repair a lamp, on its way to Earth. One half of it is full of old machines. In the other half you can hear your own steps. “I do not like to fly with nothing,” the captain says. “But I am slow.”'],
    yes: { label: 'Fill it up', gains: [get('class', `${steps(O.freighter.steps)} better on Earth, ${turns(O.freighter.turns)} later`), pay('supplies', `−${supplies(O.freighter.loads)}`)] }, no: { label: 'Keep the supplies', gains: nothing } },
  valley: { name: 'The quiet valley', far: `Valley: ${crews(O.valley.crews)} (costs ${supplies(O.valley.loads)}), or ${steps(O.valley.steps)} for Earth`,
    stories: ['It is quiet here, and nobody wants to go on. Your people ask you for a few days without work. There would be children. But nobody would carry supplies in that time. Or everybody works these days, and fills a box for Earth.',
      'There is a list on your table, and nearly everybody has signed it. They want to rest in this valley for a few days. “We came out here to live,” somebody has written at the bottom. There would be children. But nobody would carry supplies, and nobody would pack a box for Earth.',
      'Somebody has hung up washing between two landing boats. “That is how it begins,” says your oldest pilot. “First the washing, and then the children.” If they stay for a few days, nobody carries supplies in that time. If you call them back to work, they fill a box for Earth.'],
    inside: [
      `An old dome stands in this valley, and there is grass under it. It is quiet, and nobody wants to go on. Your people ask you for a few days without work. There would be children. But nobody would carry supplies in that time. Or everybody works these days, and fills a box for Earth.`,
      `There is a list on your table, and nearly everybody has signed it. They want to rest for a few days under the old dome in this valley, where grass still grows. There would be children. But nobody would carry supplies, and nobody would pack a box for Earth.`,
      `Somebody has hung up washing under the old dome in this valley. “That is how it begins,” says your oldest pilot. “First the washing, and then the children.” If they rest for a few days, nobody carries supplies in that time. If you call them back to work, they fill a box for Earth.`],
    yes: { label: 'Stay for a while', gains: [get('ship', `+${crews(O.valley.crews)}`), pay('supplies', `−${supplies(O.valley.loads)}`)] }, no: { label: 'Work for Earth', gains: [get('class', `${steps(O.valley.steps)} better on Earth`)] } },
  village: { name: 'The hungry village', far: `Village: ${crews(O.village.crews)}, or a strong colony (costs ${supplies(O.village.loads)})`,
    stories: [`${people(O.village.alive)} people live here already, and they have nothing left to eat. If you share what you find here, they stay, and they are your people. Or ${people(O.village.crews)} of them leave with you, and the others walk on.`,
      `A woman from the village shows you an empty bowl. She does not hold it out, she only shows it. There are ${people(O.village.alive)} of them. If you share what you find here, they stay, and they will be your people. If not, ${people(O.village.crews)} would fly with you, she says, and the others would walk on.`,
      `Three harvests have failed here, and yesterday the village counted its last bread. ${people(O.village.alive)} people live in it. If you share with them, they stay and try it a fourth time, as your people. If you do not, ${people(O.village.crews)} of them pack their things and come with you, and the others walk on.`],
    inside: [
      `${people(O.village.alive)} people live here already, in a cave with lamps, and they have nothing left to eat. If you share what you find here, they stay, and they are your people. Or ${people(O.village.crews)} of them leave with you, and the others go deeper into the cave.`,
      `A woman leads you into a cave with lamps, and shows you an empty bowl. She does not hold it out, she only shows it. There are ${people(O.village.alive)} of them. If you share what you find here, they stay, as your people. If not, ${people(O.village.crews)} would fly with you, and the others would go deeper into the cave.`,
      `Three harvests have failed in this cave, under its lamps, and yesterday they counted the last bread. ${people(O.village.alive)} people live in it. If you share with them, they stay and try it a fourth time, as your people. If not, ${people(O.village.crews)} of them come with you, and the others go deeper into the cave.`],
    yes: { label: 'Share with them', gains: [get('worlds', `+${s(N.points[0], 'point')}, a strong colony`), pay('supplies', `−${supplies(O.village.loads)}`)] }, no: { label: 'Take some aboard', gains: [get('ship', `+${crews(O.village.crews)}`)] } },
  settlers: { name: 'The lost settlers', far: `Settlers: ${crews(O.settlers.crews)}, or a colony (costs ${supplies(O.settlers.loads)})`,
    stories: [`${people(O.settlers.crews)} people are lost here, with tents and a broken truck. They would come with you. Or ${people(O.settlers.alive)} of them stay here as your people, if you give them supplies, and the others walk on.`,
      `Somebody waves a lamp at your ship until you answer. ${people(O.settlers.crews)} people sit there around a broken truck. First they lost the road, and then a wheel. All of them would come with you. With some of your supplies ${people(O.settlers.alive)} would stay here as your people, and the others would walk on.`,
      `“We are not lost,” somebody calls from the tents. “We only do not know where we are.” Their truck has lost a wheel, and ${people(O.settlers.crews)} people look at you. They can pack in an hour and come with you. Or you give them supplies, and ${people(O.settlers.alive)} of them stay as your people, and the others walk on.`],
    inside: [
      `${people(O.settlers.crews)} people are lost here, in a cave with tents, a fire and a broken truck. They would come with you. Or ${people(O.settlers.alive)} of them stay here as your people, if you give them supplies, and the others walk on.`,
      `Somebody waves a lamp from a cave until you answer. ${people(O.settlers.crews)} people sit in there around a fire and a broken truck. First they lost the road, and then a wheel. All of them would come with you. With some of your supplies ${people(O.settlers.alive)} would stay here as your people, and the others would walk on.`,
      `“We are not lost,” somebody calls out of a cave. “We only do not know where we are.” Their truck has lost a wheel, and ${people(O.settlers.crews)} people look at you from their tents. They would come with you. Or you give them supplies, and ${people(O.settlers.alive)} of them stay as your people, and the others walk on.`],
    yes: { label: 'Take them aboard', gains: [get('ship', `+${crews(O.settlers.crews)}`)] }, no: { label: 'Help them stay', gains: [get('worlds', `+${s(N.points[1], 'point')}, a struggling colony`), pay('supplies', `−${supplies(O.settlers.loads)}`)] } },
  garden: { name: 'The old garden', far: `Garden: up to ${word(O.garden.flaws)} dangers less (costs ${O.garden.materials} materials)`,
    stories: ['Stone beds, a dry well, a gate that still opens. Somebody began to make this world kind, and never finished it. You could.',
      'Behind a low wall your scouts have found a garden. The rows are as straight as a ruler, and the well has a lid and no water. Whoever worked here made this world a little kinder every day, and then stopped in the middle of a row. You could go on from there.',
      'There is no house here and no grave, only a garden, with stones for a second half that nobody has built. Somebody had a plan for this world, and worked on it for a long time. The plan still hangs at the gate, and your people can read it. You could finish it.'],
    inside: [
      `Stone beds, a dry well, a gate that still opens, and an old dome over all of it. Somebody began to make this world kind, and never finished it. You could.`,
      `Under an old dome your scouts have found a garden. The rows are as straight as a ruler, and the well has a lid and no water. Whoever worked here made this world a little kinder every day, and then stopped in the middle of a row. You could go on from there.`,
      `There is no house here and no grave, only a garden under an old dome, with stones for a second half that nobody has built. Somebody had a plan for this world, and worked on it for a long time. The plan still hangs at the gate, and your people can read it. You could finish it.`],
    yes: { label: 'Finish it', gains: [get('worlds', `up to ${word(O.garden.flaws)} ✕ less here`), pay('materials', `−${O.garden.materials} materials`)] }, no: { label: 'Leave it alone', gains: nothing } },
}
/** The words of the offer on the world where you are. How this run tells it is never the way in which the last run told it. */
export const story = (v: View): string => { const { what } = v.stop!.offer!, o = OFFER[what]; return vary(v, `story ${what}`, o.inside && inside(v.seed, v.visited[v.stop!.number], what) ? o.inside : o.stories) }
/** How much shorter the drifting engine makes the last flight, if only that one is left. */
const drifts = (v: View) => { const long = (n: number) => Math.max(N.flight.min, N.flight.edge - n), own = v.engines.turns - (v.engines.found ? O.engine.turns : 0); return long(own) - long(own + O.engine.turns) }
/** What this answer brings now: Earth cannot store everything, and people who join a colony of yours bring fewer points. */
export const offerGains = (v: View, side: 'yes' | 'no'): readonly Gain[] => {
  const o = v.stop!.offer!
  return OFFER[o.what][side].gains.map((g) => {
    if (o.what === 'engine' && g.side === 'ship' && v.stop!.last) { const n = drifts(v); return { ...g, text: n ? `only the last flight ${turns(n)} shorter` : 'no flight shorter any more', good: n > 0 } }
    if (o.answer || !g.good) return g
    if (g.side === 'class') { const n = (O[o.what] as { steps: number }).steps; return o.steps < n ? { ...g, text: better(n, o.steps, o.what === 'freighter' ? `, ${turns(O.freighter.turns)} later` : ''), good: o.steps > 0 } : g }
    return g.side === 'worlds' && o.what !== 'garden' && v.stop!.colony !== null ? { ...g, text: `${o.points ? `+${s(o.points, 'point')}` : 'no point more'}, they join your people`, good: o.points > 0 } : g
  })
}
/** The numbers that matter for this offer now, in one line. */
export function offerNow(v: View): string {
  const o = v.stop!.offer!, left = v.stop!.loads, come = o.what in O && 'crews' in O[o.what] && !['mine', 'valley'].includes(o.what) ? (O[o.what] as { crews: number }).crews : 0
  const aboard = `You have ${crews(v.crews)}, and beds for ${v.beds}.${v.crews + come > v.beds && !o.answer ? ' More can come aboard, but no new crew grows up until there is a free bed.' : ''}`, here = `This world has ${supplies(left)} for you.`
  const will = (step: number) => `“${N.needs[v.need].words[step]}”`, all = [...new Set((v.home.ahead ? [v.home.ahead] : v.stop!.next!.map((x) => x.home)).map((x) => will(x.step)))], home = `${homeAhead(v).when}, it will be ${all.join(' or ')} on Earth.`
  switch (o.what) {
    case 'wreck': return `${aboard} ${here} ${home}`
    case 'sleepers': return `${aboard} ${home}`
    case 'mine': return `${home} You have ${crews(v.crews)}. ${v.idle ? `${v.idle} ${v.idle === 1 ? 'has' : 'have'} no work.` : 'Everybody has work.'}`
    case 'station': {
      const all = v.knowledge.have + O.station.knowledge, x = v.tree.filter((y) => y.state === 'open' && y.problem && y.price <= all && !helpsWhen(v, y).off).map((y) => y.name), can = x.length > 3 ? `any one of ${x.length} improvements` : list(x).replace(/ and ([^,]*)$/, ' or $1')
      return `You have ${v.knowledge.have} knowledge.${x.length && !o.answer ? ` With the books you have ${all}, and you can pay for ${can}.` : ''} ${home}`
    }
    case 'engine': return `You have ${s(v.stores.materials, 'material')}, ${v.stores.energy} energy and ${s(Math.max(0, v.capacity - v.stored), 'free place')} in the storage. ${v.stop!.last && !o.answer && drifts(v) ? 'Only the last flight is left.' : `No flight is ever under ${turns(N.flight.min)}.`}`
    case 'valley': return `${aboard} ${here} ${home}`
    case 'village': return `${aboard} ${here}`
    case 'settlers': return `${aboard} ${here}`
    case 'freighter': return `${here} ${home}`
    case 'garden': return o.mends.length ? `It would make the ${list(o.mends.map((i) => TRAITS[i]))} good${kindly(v)}. The supplies stay as they are. You need ${O.garden.materials} materials, and you have ${v.stores.materials}.` : ''
  }
}
/** Who would still die on this world with the garden finished. Landing maps lead people around the first danger that is left. */
function kindly(v: View): string {
  const st = v.stop!, left = st.world.traits.filter((x, i) => x && TRAITS[i] !== 'air' && !st.offer!.mends.includes(i)).length, rays = v.sun ? N.suns[v.sun].rays : 0
  const n = st.maps === null ? left + rays : left ? left - 1 + rays : 0
  if (n === st.deaths) return n ? `, but then ${crewsDo(n, 'still dies', 'still die')} here, as now` : `, but ${st.maps === null ? '' : 'with your maps '}nobody dies here anyway`
  return n ? `, and then ${crewsDo(n, 'still dies', 'still die')} here` : ', and then nobody dies here'
}

// ------------------------------------------------------------------------------------------------ letters
/** Everybody who writes: their face is the picture with the same number. Each of them writes from one world only, and says a thing once.
 *  asked: you asked for their delivery when it was ready. hurried: before that, and then they never get well again. mended: you helped them, with whatever store was at hand. */
export const WRITERS: { name: string; strong: string; struggling: string; thanks: string; mended: string; hurried: string; asked: string; lost: string }[] = [
  { name: 'Grandmother Ila', strong: 'I have planted a tree that I will never sit under. That is how it should be.', struggling: 'The nights are long here. But I know many stories.', thanks: 'I told them: whoever helped us can be hungry too.', mended: 'The young ones are building again. I tell them where the door goes.', hurried: 'You asked for it early. I gave it to them with both hands, and then I sat down. I will not get up again as I did before.', asked: 'We loaded it in the evening, with songs. I knew all of them.', lost: 'I have no story for this. Look after the children.' },
  { name: 'Tomas, a farmer', strong: 'The first rows are up. They are a little crooked, and I am proud of them.', struggling: 'I have planted everything twice. Something will come up.', thanks: 'The field gave more than we can carry. This is your part.', mended: 'Your help came in time. I kept one empty sack, to remember it.', hurried: 'You did not let it ripen, so we sent the seeds as well. There will be no second harvest here.', asked: 'The harvest was ripe, and you asked on the right day. A farmer remembers that.', lost: 'We sent the seeds as well. There was nobody left to plant them.' },
  { name: 'Bren, a mechanic', strong: 'I built a pump out of an old engine. It is louder than the engine was.', struggling: 'The pump breaks every night. Every morning I repair it.', thanks: 'I packed it myself. Nothing in it will rattle.', mended: 'The pump runs. I do not touch it any more, I only listen.', hurried: 'I took the pump apart for your delivery. I know where every part is now: on Earth. Nobody can build it twice.', asked: 'Our delivery went up without a sound. I checked every bolt twice.', lost: 'I have switched off the pump. It is very quiet now.' },
  { name: 'Dr. Sana', strong: 'Two children have been born. Both are loud, so both are well.', struggling: 'I have one lamp and four patients. We take turns with the light.', thanks: 'We are well, all of us. I wanted to write that once.', mended: 'Your container is here, and the sick are well. I slept in one of their beds.', hurried: 'You will have your reasons, and I have eleven new patients. They will stay my patients.', asked: 'We gave what we did not need. That is a good feeling for a doctor.', lost: 'I did what I could. It was not enough, and it was not your fault alone.' },
  { name: 'Mika, 8 years old', strong: 'I found a stone that looks like you. I mean, like your ship.', struggling: 'Mama says we are not hungry, only a little thin.', thanks: 'I put a drawing in the container. It is at the bottom, you have to dig.', mended: 'Your container is my house now. I drew a door on it.', hurried: 'Papa says you needed it more, and that we will always be a small place now. Is that true?', asked: 'I was allowed to press the button! It was very loud.', lost: 'We are going to the next valley. Mama says it is not far.' },
  { name: 'Juno, a welder', strong: 'We cut old cargo boxes into doors. Eleven houses have one.', struggling: 'Half a roof is also a roof. We sleep under the good half.', thanks: 'We had one container too many. That is a nice thing to write.', mended: 'The roof is whole. I signed it where nobody can see.', hurried: 'We took the doors off again and sent them as well. It is windy inside, and it will stay windy.', asked: 'I welded the lid myself. Tell Earth to bring a good saw.', lost: 'We never had time for the roofs. We sent it anyway.' },
  { name: 'Old Piet', strong: 'They named the first street after your ship. It is also the only street.', struggling: 'I have seen worse winters. I was younger then.', thanks: 'I said that you would forget us. I am glad that we did not forget you.', mended: 'They gave me the chair next to the stove. I earned it by complaining.', hurried: 'I told them that you would ask for it. Nobody laughs about me now, and nobody builds any more.', asked: 'I complained that the crates were too heavy. That means there was a lot in them.', lost: 'I always said it would end badly. I did not want to be right.' },
  { name: 'Kofi', strong: 'My daughter took her first steps here. Downhill, but still.', struggling: 'The little one sleeps in my coat. We share what there is.', thanks: 'My daughter put her hand on the lid, so it is from her too.', mended: 'My daughter has grown! I carry her up the hill, and I run out of breath.', hurried: 'My daughter asked where the crates go. I said: to children. She asked when they come back. I did not answer.', asked: 'My daughter waved until it was only a light. Then she waved at the light.', lost: 'My daughter is asleep. I will sit here until the lamp goes out.' },
  { name: 'Rhea, at the radio', strong: 'I hear you best at night. I leave the radio on.', struggling: 'The battery is low, so I write short: we are still here.', thanks: 'I have good news, and something in a box.', mended: 'The radio is loud again. The neighbours complain. We have neighbours!', hurried: 'There was an argument about you on the radio, all night. In the end we sent it. We will never be a loud place again.', asked: 'I counted down on the radio, and everybody counted with me.', lost: 'This is the last message from here. I will count to ten, and then I switch off.' },
  { name: 'Nils, 15 years old', strong: 'They gave me a field of my own. It is small, but it is a field.', struggling: 'I do the work of two, and I eat for one.', thanks: 'I loaded all of it alone. Almost alone.', mended: 'I have grown four centimetres since your help came. My trousers have not.', hurried: 'They said there was no time for questions. I have a lot of time now. Nobody begins anything new here.', asked: 'I carried more boxes than my teacher. He says it is not a contest.', lost: 'They say I should write something brave. I cannot think of anything.' },
  { name: 'Marta, the cook', strong: 'I cook for everybody in one pot, and there is always something left.', struggling: 'I know eleven ways to cook the same root.', thanks: 'There is a cake in it. Eat that first.', mended: 'The kitchen is warm again. Everybody finds a reason to stand in it.', hurried: 'I cooked for everybody, and then for nobody, because the pot went with it. You cannot send a pot back.', asked: 'I put in the good spices. Somebody on Earth will sneeze.', lost: 'The pot is empty. You have the last of it.' },
  { name: 'Fiona, a builder', strong: 'Nine houses, and one of them is straight.', struggling: 'The wind takes what I build. I build it again, a little lower.', thanks: 'We need the space, so this container has to go. Take it as a thank-you.', mended: 'The tenth house stands. Even the wind has tried it.', hurried: 'House number ten has no roof. It flies to Earth now, and there will be no house number eleven.', asked: 'I built the crates too strong. They will make good tables.', lost: 'I leave you my plans. Somebody should build it one day.' },
]
/** Who writes from this colony. */
export function writerOf(v: View, name: string): number {
  const w = deal(dice(v.seed, 'writers'), WRITERS.map((_, i) => i), (i) => WRITERS[i].name)[Math.max(0, v.colonies.findIndex((c) => c.name === name)) % WRITERS.length]
  return speak(w, WRITERS[w].name)
}
const SILENT = ['The last message was a list of names.', 'Their lamp still sends its light, every nine seconds.', 'The radio is on. Only the wind is talking.', 'We listened for a whole day.', 'Somebody had started to build a school.', 'The landing place is still marked, in case somebody comes.']

/** What you hear of an offer some turns later. aboard: they fly with you. WORLD: the name of the world where it was. */
const ECHO: Partial<Record<`${Offer} ${'yes' | 'no'}`, { from: string; aboard: boolean; say: [string, string] }>> = {
  'wreck yes': { from: 'The people from the broken ship', aboard: true, say: ['We have cleaned your storage. Nobody asked us to, but we had to do something with our hands.', 'Every evening we read the names of our old ship. You do not have to come. The door is open.'] },
  'wreck no': { from: 'WORLD', aboard: false, say: ['There were lamps next to the broken ship. Since last night there are none.', 'The radio of the broken ship still calls. It calls you by name.'] },
  'sleepers yes': { from: 'The people who slept', aboard: true, say: ['What year is it? No, do not tell us yet. We want to look out of the window first.', 'We slept a long time, and we dreamed of noise. Your reactors are exactly right.'] },
  'sleepers no': { from: 'Your landing team', aboard: true, say: ['The hall under the ground on WORLD is dark now. The doors are closed, as we found them.', 'We closed the hall on WORLD again. One of us said good night, and nobody laughed.'] },
  'station yes': { from: 'Your landing team', aboard: true, say: ['We have read half of the books from the station. Somebody has written “thank you” into every one of them.', 'The station over WORLD fell last night. We saw it from here, a long white line. We had just put its last book on the shelf.'] },
  'station no': { from: 'Your landing team', aboard: true, say: ['We emptied the store of the station over WORLD and left the books. On the way out somebody read the first page aloud.', 'The books of the station have burned up over WORLD. One of us had one in her pocket. It is about bees.'] },
  'engine yes': { from: 'The people at the engines', aboard: true, say: ['The new engine hums a little higher than ours. At night it sounds as if the two talk to each other.', 'We found a name inside the engine, scratched into the metal. We have polished everything except that.'] },
  'engine no': { from: 'The people at the engines', aboard: true, say: ['The engine from WORLD went cold when we took the last cable off. We said thank you. It seemed right.', 'The lamps burn with energy from WORLD now. Somebody says that they are warmer. They are not.'] },
  'mine yes': { from: 'The crew in the mine, on WORLD', aboard: false, say: ['It is warm down here, and the lamp is good. We hear your engines for a long time after you have gone.', 'The first wagon is up. We wrote your name on it, so they know who to thank, or to blame.'] },
  'valley yes': { from: 'A mother, aboard', aboard: true, say: ['She was born on the last morning there, and we named her WORLD.', 'Nine of them were born in one week. We have run out of blankets, and nobody minds.'] },
  'valley no': { from: 'Your landing team', aboard: true, say: ['We filled the box for Earth in the quiet valley, and nobody sang. It is a good box.', 'Some of us still talk about the valley on WORLD, and about the days we did not take.'] },
  'village no': { from: 'The people from WORLD', aboard: true, say: ['We eat at the long table with your people. The children have already traded all their shoes.', 'We took the bell of the village with us. May we hang it up somewhere?'] },
  'settlers yes': { from: 'The lost settlers', aboard: true, say: ['We had packed for a whole world. Now we have one shelf, and we have never slept so well.', 'We parked the broken truck in your storage. Somebody will repair it. It gives us a reason to get up.'] },
  'freighter yes': { from: 'The captain of the freighter', aboard: false, say: ['Your boxes stand next to my bed, so I will not forget them. It is a slow ship, but it has never turned back.', 'I told them at the last station who filled my ship. They want to know what you look like.'] },
  'garden yes': { from: 'Your landing team', aboard: true, say: ['We closed the gate of the garden behind us, so that nothing gets in. Then we opened it again, so that somebody can.', 'The well in the old garden has water again. We each drank one glass, and left the glasses.'] },
}

type Say = (names: string, one: boolean) => string
/** The teacher, after a loss. */
const GONE: Say[] = [
  (n, one) => `We put a candle on ${one ? 'the desk' : 'the desks'} of ${n}. The others asked for it.`,
  (n) => `I read out the names every morning. Today nobody answered for ${n}.`,
  (n) => `${n}. I write it down, so that somebody out there knows it too.`,
  (n, one) => `The children asked where ${n} ${one ? 'is' : 'are'}. I showed them the window, and all the lights in it.`,
  (n) => `One drawing on the wall is for ${n}. It shows your ship, very big, coming back.`,
  (n, one) => `${n} ${one ? 'is' : 'are'} missing. I left the ${one ? 'chair' : 'chairs'} where ${one ? 'it is' : 'they are'}.`,
  (n) => `I still have the exercise books of ${n}. I cannot throw them away.`,
  (n) => `I put an exercise sheet on every desk this morning, also for ${n}. I noticed it only when I collected them.`,
  (n) => `It was the turn of ${n} to water the plant in our class. Now everybody waters it, and that is too much water.`,
  (n, one) => `The office asks me for a number. To you I write the ${one ? 'name' : 'names'}: ${n}.`,
]
/** The teacher, when something has arrived. */
const CAME: Record<Need | 'any', string[]> = {
  food: ['We had bread today. Real bread.', 'There was soup today, and nobody asked how much.', 'The little ones ate with both hands.', 'I let them count the sacks. That was arithmetic.', 'There was a smell of onions in the corridor. We all went to look.'],
  medicine: ['The nurse came with a full bag. She smiled, and that is rare.', 'For one hour nobody coughed. I noticed it because it was so quiet.', 'Three of them are out of bed, and too loud already.', 'We learned how to wash our hands. Again.', 'The medicine tastes terrible. They compare who makes the worst face.'],
  room: ['We have a wall between two classes now. We can hear ourselves think.', 'Two share a chair now, and not three. They fight about the window seats.', 'We used to learn in three shifts. Now it is two.', 'A family moved out of our corridor. The children waved for a long time.', 'There was space in the corridor today, so we ran. I was not the last.'],
  any: ['The children want to know if you have a cat.', 'The children wrote you a letter with eleven mistakes. I corrected none of them.', 'The children argue about which light is you.', 'The children asked who sent it. I showed them the smallest light.', 'Somebody laughed in class. I had forgotten the sound.', 'I hung a map of your way on the wall. They move the ship every morning.', 'We sang, very badly. You would have liked it.', 'We opened the windows today.', 'I should not write this in a report: thank you.', 'The children have named the class after you. I hope you do not mind.', 'A girl in the first row wants to be a captain now. Six more want it too.'],
}

/** who: decides the colour. face: the number of a portrait, the teacher, or the picture of an offer. gain: what came with it. glad: that is good news. */
export interface Told { from: string; who: 'home' | 'office' | 'ship' | 'world'; face: number | 'teacher' | Offer | null; text: string; gain: string; glad: boolean; age: number }
/** A message in words, with its age. Nobody says the same thing twice in a run. All that it says about the ship or about Earth comes from the message, never from the view of today: a letter stays as it came. */
export function tell(v: View, m: Message): Told {
  const age = v.outside - m.out, nth = (type: Message['type'], ok = (_: Message) => true) => v.news.filter((x) => x.type === type && ok(x) && (x.arrives < m.arrives || (x.arrives === m.arrives && v.news.indexOf(x) > v.news.indexOf(m)))).length
  const ship = (text: string): Told => ({ from: 'Your ship', who: 'ship', face: null, text, gain: '', glad: true, age: v.turn - m.arrives })
  const home = (text: string, gain: string, glad: boolean): Told => ({ from: 'The teacher', who: 'home', face: 'teacher', text, gain, glad, age })
  const world = (name: string, text: string, gain = ''): Told => { const w = writerOf(v, name); return { from: `${WRITERS[w].name}, on ${name}`, who: 'world', face: w, text, gain, glad: true, age } }
  const turn = (type: Message['type'], all: string[]) => all[(Math.floor(dice(v.seed, `${type} words`)() * all.length) + nth(type)) % all.length] // for the plain facts: every letter of a kind begins in another way than the one before it
  switch (m.type) {
    case 'home': {
      const gone = order(v).slice(N.children - m.left - m.lost, N.children - m.left).map((i) => NAMES[i]), say = deal(dice(v.seed, 'gone'), GONE.map((_, i) => i), (i) => `gone ${i}`), one = say[nth('home') % say.length]
      return home(GONE[speak(one, `gone ${one}`)](list(gone), gone.length === 1), `${children(m.left)} are left`.replace('1 child are', '1 child is'), false)
    }
    case 'fed': {
      const say = deal(dice(v.seed, 'came'), [...CAME[v.need], ...CAME.any], short)[nth('fed')] ?? '', what = turn('fed', m.what === 'colony' ? [`The delivery from ${m.of} is here.`, `The boxes from ${m.of} are here.`, `${m.of} has sent what you asked for, and it is here.`] : m.what === 'container' ? ['Your container is here.', 'Your container landed this morning.', 'We have opened your container.'] : ['What you sent is here.', 'Your boxes are here.', 'We have unpacked what you sent.'])
      const word = (step: number) => `“${N.needs[v.need].words[step]}”`, before = Math.max(0, m.was), kept = Math.min(N.storedSteps, m.steps - m.was) - Math.max(0, -m.was) // kept: what Earth stored
      return home(`${what} ${speak(say, short(say))}`.trim(), before ? `${steps(before - m.step)} better on turn ${m.sent}: from ${word(before)} to ${word(m.step)}${kept > 0 ? `, and ${steps(kept)} in store` : ''}` : `It was ${word(0)} on turn ${m.sent} already${kept > 0 ? `, so ${steps(kept)} went into store` : ', and the store was full'}`, true)
    }
    case 'taken': return { from: 'The office', who: 'office', face: null, text: `Earth has taken a delivery from ${m.name}. ${m.state === 'dead' ? 'Nobody lives there any more.' : 'The colony struggles from that day on, and it stays so.'}`, gain: '', glad: false, age }
    case 'colony': {
      const { left, natives, alive } = m, live = alive - natives, w = WRITERS[writerOf(v, m.name)], quiet = deal(dice(v.seed, 'silent'), SILENT, short)[nth('colony', (x) => x.type === 'colony' && !x.alive) % SILENT.length]
      if (!alive) return { from: m.name, who: 'world', face: null, text: `You left ${crews(left)} here. Nobody answers any more. ${speak(quiet, short(quiet))}`, gain: '', glad: false, age }
      const facts = !left ? turn('colony', [`${cap(crewsDo(natives, 'lives', 'live'))} here, thanks to you.`, `We are ${crews(natives)}, and we stay here, thanks to you.`])
        : live === left ? turn('colony', [`You left ${crews(left)} here, and everybody lives.`, `You left ${crews(left)} here, and nobody is missing.`, `Everybody you left here is alive: ${crews(left)}.`])
          : live ? turn('colony', [`You left ${crews(left)} here. ${cap(crewsDo(live, 'lives', 'live'))}.`, `Of the ${crews(left)} that you left here, ${live} ${live === 1 ? 'lives' : 'live'}.`, `You left ${crews(left)} here, and ${left - live} of them died.`]) : 'The people you left here did not live. We were here before them.'
      return world(m.name, `${facts} ${m.state === 'strong' ? w.strong : w.struggling}`)
    }
    case 'thanks': return world(m.name, WRITERS[writerOf(v, m.name)].thanks, `+${containers(m.containers)}`)
    case 'mended': return world(m.name, WRITERS[writerOf(v, m.name)].mended)
    case 'lost': return world(m.name, `We have sent Earth all that we had. ${WRITERS[writerOf(v, m.name)].lost}`)
    case 'sent': { const w = WRITERS[writerOf(v, m.name)]; return { ...world(m.name, m.hurried ? w.hurried : w.asked), glad: !m.hurried } }
    case 'echo': {
      const e = ECHO[`${m.offer} ${m.answer}`]!, say = deal(dice(v.seed, `echo ${m.offer}`), e.say, short)[0], on = (text: string) => text.replaceAll('WORLD', m.name)
      return { from: on(e.from), who: e.aboard ? 'ship' : 'world', face: m.offer, text: on(speak(say, short(say))), gain: '', glad: `${m.offer} ${m.answer}` !== 'wreck no', age: e.aboard ? v.turn - m.arrives : age }
    }
    case 'slower': return ship(`From here on, words from Earth need ${turns(m.delay)} to reach you. What you send to Earth needs the same time.`)
    case 'ready': return ship(m.what === 'hull' ? 'A new room is ready. It is empty.' : `The ${m.what} ${m.what === 'homes' ? 'are' : 'is'} ready.${m.staffed ? ' A crew starts there, and it works from the next turn on.' : m.empty ? ' It has no crew.' : ''}`)
    case 'grown': return ship(`The seed boxes have grown on ${m.name}. The colony has become strong.`)
    case 'born': return ship(`A new crew has grown up. That makes ${m.crews}.`)
    case 'hungry': return ship(m.died ? 'The food is gone, and a crew has died.' : `The food is gone. ${m.free ? 'One more hungry turn costs nobody. After that each one costs a crew.' : 'After this one, every hungry turn costs a crew.'}`)
    case 'dark': return ship(`There was not enough energy. Dark for one turn: ${kinds(m.modules)}.`)
  }
}

export function comingText(c: Coming): string {
  switch (c.what) {
    case 'job': return c.module === 'hull' ? 'a new room is ready' : `the ${c.module} ${c.module === 'homes' ? 'are' : 'is'} ready`
    case 'born': return 'a new crew grows up'
    case 'stop': return c.name ? `you reach ${c.name}` : 'you reach the next world'
    case 'edge': return 'you reach the edge, and the flight ends'
    case 'flying': return `${c.name ? `the delivery from ${c.name}` : 'what you sent'} reaches Earth: ${steps(c.steps!)} better`
    case 'thanks': return `a gift from ${c.name}: a container`
  }
}

// ------------------------------------------------------------------------------------------------ what you see through the window
type Sight = [string, ...('mild' | 'hot' | 'cold' | Ground)[]]
/**
 * Each danger and each good thing has its own words. A sentence that names a climate is said only there: mild, hot or cold.
 * A sentence that names something you can see is said only where the ground shows it: the words, the ball in space and the picture come from one source, looks.ts.
 */
const SIGHTS: Record<string, { bad: Sight[]; good: Sight[] }> = {
  air: {
    bad: [['The sky is green, and nobody should breathe it.', 'green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched'], ['The wind smells of matches.', 'green', 'ocean', 'steppe', 'desert', 'ice', 'taiga', 'scorched'], ['Yellow fog lies in the valleys.', 'green', 'steppe', 'desert', 'taiga', 'scorched'], ['Behind the first hill, everything is yellow.', 'green', 'steppe', 'desert', 'taiga', 'scorched'],
      ['There is no air here, and at noon the sky is black.', 'rock'], ['You see a thousand suns in the middle of the day, because there is no air.', 'rock'], ['Nobody hears you here. There is no air to carry a word.', 'rock']],
    good: [['The air is thin and sweet.'], ['The air is clear, and you can see very far.'], ['You could open a window here.', 'mild'], ['You can take your mask off. Everybody does.']],
  },
  water: {
    bad: [['The rivers are dry. Only their beds are left.', 'steppe', 'desert', 'scorched'], ['Every lake has a white crust of salt.', 'steppe', 'desert'], ['Nobody has found a well yet.', 'steppe', 'desert', 'scorched', 'rock'], ['There is not one drop of water in these stones.', 'rock', 'scorched'],
      ['The sea is bitter, and nobody can drink it.', 'ocean'], ['There is water as far as you can see, and all of it is salt.', 'ocean'], ['The ice is bitter, also when it melts.', 'ice', 'taiga'], ['The snow is gray with salt, and nobody can drink it.', 'ice', 'taiga']],
    good: [['It rains every evening.', 'mild', 'green', 'ocean'], ['There are lakes, and they are full of sky.', 'mild', 'green'], ['A river runs right past the landing place.', 'green'], ['Under the ice you can hear water.', 'cold', 'ice', 'taiga'], ['Warm springs run out of the rock.', 'hot', 'cold'], ['The lake has ice on it, and clean water under it.', 'taiga'],
      ['The sea is not salt. You can drink it.', 'ocean'], ['Deep under the stones there is clean water.', 'rock', 'scorched'], ['Old ice lies under the dust, and it is clean.', 'rock']],
  },
  soil: {
    bad: [['Nothing grows. The ground is glass.', 'rock', 'scorched'], ['The sand moves at night.', 'desert'], ['The soil kills every seed you plant.'], ['The dust is as fine as flour, but nobody can eat it.', 'rock', 'steppe', 'desert', 'scorched'], ['It is all bare stone, down to the sea.', 'ocean'], ['Under the snow there is only stone.', 'ice', 'taiga'], ['The grass is old, and nothing new grows.', 'steppe']],
    good: [['The soil is black and soft.', 'green', 'steppe'], ['Something like grass covers the hills.', 'mild', 'green', 'steppe'], ['Moss grows on every stone.', 'mild', 'cold', 'green', 'taiga'], ['Dig one hand deep, and the soil is good.', 'green', 'steppe', 'desert', 'taiga'], ['Give this red sand water, and things grow in it.', 'desert'], ['The ash is soft, and seeds like it.', 'scorched'], ['Where the ice is thin, you can see good soil.', 'ice'], ['Under the snow the soil is black and soft.', 'taiga']],
  },
  temperature: {
    bad: [['At noon the stones crack.', 'hot'], ['The wind is as hot as the air over a fire.', 'hot'], ['Your boots leave melted prints.', 'hot'], ['The night lasts nine days, and it is cold.', 'cold'], ['Your breath falls down as snow.', 'cold', 'steppe', 'ice', 'taiga'], ['The doors freeze shut after a minute.', 'cold']],
    good: [['The morning is mild.', 'green', 'ocean', 'steppe', 'desert'], ['The nights are warm.', 'green', 'ocean', 'steppe', 'desert'], ['Summer and winter are almost the same here.'], ['Nobody needs a coat here.', 'green', 'ocean', 'steppe', 'desert'], ['There is snow, but the sun is warm on your back.', 'taiga'], ['The stones are warm when you lay a hand on them.', 'rock']],
  },
  gravity: { bad: [['Everybody walks as if they carry a friend.'], ['A dropped cup falls like a hammer.'], ['The old people cannot stand up here.'], ['After ten steps you want to sit down.']], good: [['Your steps feel light.'], ['The children from the ship jump higher than they are tall.'], ['It pulls just as Earth does.'], ['You drop a spoon, and it falls as it does on Earth.']] },
}
/** Does this sentence fit this world? */
const CLIMATES = ['mild', 'hot', 'cold'], seenAt = (only: string[], climate: string, ground: string) => [CLIMATES, GROUNDS as readonly string[]].every((all, i) => { const named = only.filter((x) => all.includes(x)); return !named.length || named.includes(i ? ground : climate) })
/** Somebody has made these worlds ready: see design/voices.md. */
const PERFECT = ['The soil is already in rows. Somebody was here before you, and left it ready.', 'Straight paths lead over the hills, and nobody has ever walked on them.', 'The wells are clean, and every one has a lid. No house stands near them.']
/** An asteroid: everything about it is bad, and it is full of supplies. */
const ROCKS = ['It is a rock, and nothing else. You can see from one end of it to the other.', 'The boats have to hold on to the ground, or they drift away.', 'There is no sky here, only the dark, and it begins at your boots.', 'Metal lies on the ground, as if somebody had dropped it.', 'It turns so fast that the sun comes up every hour.', 'Somebody jumps, and needs a long time to come down.', 'The whole rock is full of ice. Your people cut it into blocks.', 'Nobody will ever want to live here. So you can take what you like.', 'The dust that you kick up does not fall down again.', 'A crack goes right through it, and there is light in it from your lamps.', 'It has no name on the old charts, only a number.', 'It is so quiet that you hear your own blood.']
/** The world where you are. It looks back at the worlds before it, so that no sentence comes twice in a run, also when two worlds are alike. */
export function sight(v: View): string {
  const used = new Set<string>()
  let text = 'It is the day of the launch. Everybody who can walk stands at the fence and waves.'
  for (const [i, w] of v.visited.entries()) {
    if (!i) continue
    const d = dice(v.seed, `sight ${i} ${w.name}`), say = (x: string[]) => { const free = x.filter((z) => !used.has(z)), y = free.find((z) => !heard.has(short(z))) ?? free[0]; if (y) used.add(speak(y, short(y))); return y }
    if (w.rock) { text = [0, 1].map(() => say(shuffled(d, ROCKS))).filter(Boolean).join(' '); continue }
    const { ground } = lookOf(v.seed, w.name, w.traits), climate = !w.traits[TRAITS.indexOf('temperature')] ? 'mild' : isHot(v.seed, w.name) ? 'hot' : 'cold', fits = (text: string) => w.sun !== 'two' || !/night/i.test(text) // between two suns it never gets dark
    const lines = (how: 'bad' | 'good') => shuffled(d, TRAITS.filter((_, n) => w.traits[n] === (how === 'bad'))).flatMap((t) => shuffled(d, SIGHTS[t][how]).filter(([text, ...only]) => fits(text) && seenAt(only, climate, ground)).map(([text]) => text))
    const bad = lines('bad'), good = lines('good')
    text = (!bad.length && say(ground === 'green' ? PERFECT : PERFECT.slice(1))) || [say(bad), say(good)].filter(Boolean).join(' ')
  }
  const { stop } = v // the old garden has changed what you see
  return stop && v.visited[stop.number].traits.some((x, i) => x !== stop.world.traits[i]) ? 'The old garden grows again, and this world is a little kinder.' : text
}
/** Said once, on the first turn of a later campaign: what is different this time. */
export const shipLine = (v: View) => (v.start === 'full' && v.turn === 1 ? v.ship === 'known' && v.need !== 'food' ? `Your ship is the usual one, but this time ${NEED[v.need].name}.` : `Your ship this time is ${SHIP[v.ship]}.` : '')

/** What kills people here, and how many. Bad air kills nobody, and many ask why. st: the stop, so that it also knows the rays of a dead sun and the landing maps. */
export function dangerLine(traits: readonly boolean[], st?: Pick<NonNullable<View['stop']>, 'kills' | 'rays' | 'maps'>): string {
  const all = traits.flatMap((x, i) => (x && TRAITS[i] !== 'air' ? [i] : [])), names = [...(st?.kills ?? all).map((i) => TRAITS[i] as string), ...(st?.rays ? ['rays of the sun'] : [])], n = names.length, air = traits[TRAITS.indexOf('air')]
  const safe = st?.maps == null ? '' : ` Your maps lead them around the ${st.maps < 0 ? 'rays of the sun' : TRAITS[st.maps]}.`
  if (!n) return `${air ? 'Only the air is bad, and your domes keep it out.' : safe ? 'Nothing kills here.' : 'There is no danger here.'}${safe} Everybody you leave lives.`
  return `The ${list(names)} ${n === 1 && !st?.rays ? 'kills one crew' : `kill ${n === 1 ? 'one crew' : crews(n)}`} that you leave here.${air ? ' The air is bad too, but your domes keep it out.' : ''}${safe}`
}

/** For a world where two crews or more would die: what else helps, as long as you can still learn it. */
export function mapsHelp(v: View): string {
  const x = v.tree.find((y) => y.key === 'landing-maps')!
  return v.stop!.deaths > 1 && ['open', 'later'].includes(x.state) && !helpsWhen(v, x).off ? `If you learn ${x.name}, one danger kills nobody.` : ''
}

// ------------------------------------------------------------------------------------------------ the end of a run
/** How each side ended, in one sentence. */
export function review(v: View, side: Side): string {
  const n = v.sides[side].count
  switch (side) {
    case 'class': return n === N.children ? 'Every chair in the class is taken.' : `${cap(children(N.children - n))} ${N.children - n === 1 ? 'is' : 'are'} missing: ${list(lostNames(v))}.`
    case 'worlds': {
      const of = (x: State) => v.colonies.filter((c) => c.state === x).map((c) => c.name), strong = of('strong'), weak = of('struggling'), dead = of('dead')
      const parts = [strong.length && `${list(strong)} ${strong.length === 1 ? 'is' : 'are'} strong`, weak.length && `${list(weak)} ${weak.length === 1 ? 'struggles' : 'struggle'}`, dead.length && `nobody lives on ${list(dead)} any more`].filter(Boolean) as string[]
      return parts.length ? `${cap(parts.join('. ').replace(/\. nobody/, '. Nobody'))}.` : 'You have no colony on any world.'
    }
    case 'ship': return v.over === 'lost' ? 'Nobody is left aboard.' : `${people(n)} people fly on, in ${rooms(v.hexes.length)}.`
  }
}
/** What kind of flight it was, in a sentence or two: who came first, who paid for it, and how many children are lost. If a third of the class is gone, the children have paid too. */
export function verdict(v: View): string {
  const n = (x: Side) => v.sides[x].stars, all = SIDES.map(n), most = Math.max(...all), least = Math.min(...all), name: Record<Side, string> = { class: 'the children', worlds: 'the new worlds', ship: 'your own ship' }
  if (v.over === 'lost') return 'The flight is over, and no side gets a star.'
  const lost = N.children - v.sides.class.count, best = SIDES.filter((x) => n(x) === most), poor = SIDES.filter((x) => n(x) === least || (x === 'class' && lost >= N.children / 3 && !best.includes(x)))
  const names = (x: Side[]) => list(x.map((y) => name[y])), first = names(best), gone = !lost ? '' : ` ${children(lost)} ${lost === 1 ? 'is' : 'are'} lost.`, still = gone && ` Still,${gone}`
  if (least === 3) return lost ? `All three sides have all of their stars.${still}` : 'Nobody paid for it: the children, the new worlds and your ship are all well.'
  if (least === 2) return `${most === 2 ? 'All three sides are well, and none of them got everything.' : `All three sides are well, and ${first} came first.`}${still}`
  if (most === least) return most ? `You gave all three the same, and nobody had enough.${gone}` : `It was not enough for anybody.${gone}`
  if (most === 1) return `It was not enough. Only ${first} got a star.${gone}`
  if (best.includes('class') && most < 3 && lost) return `${cap(list(best.map((x) => (x === 'class' ? 'the class' : name[x]))))} fared better than ${names(poor)}.${still}`
  return `${cap(first)} came first, and ${names(poor)} paid for it.${poor.includes('class') ? gone : still}`
}
/** The names of the children who are lost at this landing. */
export const lostNow = (v: View) => { const c = v.home.counts.at(-1); return c && c.turn === v.turn && c.lost ? lostNames(v).slice(-c.lost) : [] }
/** The one other decision that would have changed the most, what it would have brought, and its price. */
function decision(v: View, m: NonNullable<View['missed']>): string {
  const now = (x: Side) => v.sides[x].count, then = (x: Side) => m.sides[x].count, c = v.colonies.find((x) => x.name === m.name), store = N.needs[v.need].store, box = m.sealed ? 'a sealed container from your ship' : `${N.container} ${m.store ?? store} from your storage`
  const more = SIDES.filter((x) => then(x) > now(x)), less = SIDES.filter((x) => then(x) < now(x)), won = SIDES.reduce((n, x) => n + m.sides[x].stars - v.sides[x].stars, 0)
  const brings = `${list(more.map((x) => (x === 'class' ? `${children(then(x))} would sit in the class` : x === 'worlds' ? `the new worlds would have ${SIDE.worlds.count(then(x))}` : `${crews(then(x))} would be aboard`)))}${won ? `: ${s(won, 'star')} more` : ''}.${less.length ? ` The price: ${list(less.map((x) => `${SIDE[x].count(then(x))} instead of ${now(x)}`))}, and no star less.` : ''}`
  switch (m.what) {
    case 'ask': return m.hurried ? `If you had hurried ${m.name} on turn ${m.turn}, ${brings}` : c?.sent && !c.sent.taken ? `If you had asked ${m.name} for its delivery on turn ${m.turn} already, ${brings}` : `${m.name} had a delivery ready for Earth on turn ${m.turn}, and nobody asked for it. With it, ${brings}`
    case 'wait': return `You ${c?.hurried ? `hurried ${m.name}` : `asked ${m.name} for its delivery`} on turn ${m.turn}. If you had ${m.until ? `waited until turn ${m.until}${c?.hurried && !m.hurried ? ', when its delivery was ready' : ''}` : 'not'}, ${brings}`
    case 'send': return `From ${m.name} one container more could have left for Earth: ${box}. With it, ${brings}`
    case 'help': return `${m.to} was struggling when you were on ${m.name}. With ${box} for the people there, ${brings}`
    case 'stay': return `If ${crews(m.n)} ${c?.left ? 'more ' : ''}had stayed on ${m.name}${m.dead ? `, where ${m.dead < m.n ? m.dead : m.n > 1 ? 'all of them' : 'it'} would have died` : ''}, ${brings}`
    case 'less': { const dead = c ? Math.max(0, c.left - Math.max(0, c.alive - c.natives)) : 0; return `You left ${crews(c?.left ?? m.n)} on ${m.name}${dead ? `, and ${dead === c!.left ? (dead === 1 ? 'it' : 'all of them') : dead} died` : ''}. If ${m.all ? 'nobody' : `only ${(c?.left ?? m.n) - m.n}`} had stayed there, ${brings}` }
    case 'answer': { const x = OFFER[m.offer!]; return `${x.name}, on ${m.name}: you chose “${x[m.answer!].label}”. With “${x[m.answer === 'yes' ? 'no' : 'yes'].label}”, ${brings}` }
  }
}
/** The side that needed the fewest things for its next star, and the one decision that would have changed the most. Every number is counted: the run has been played again with that one thing changed. null: every side has all of its stars. */
export function nextTime(v: View): string | null {
  if (v.over === 'lost') return `The food ran out on turn ${v.log[v.log.findLastIndex((l) => !l.hungry) + 1].turn}. A farm needs ${turns(N.moduleTurns)} to build and a free crew, so start one well before that.` // only hunger can take the last crew, and this is the turn when the last hunger began
  const open = SIDES.filter((x) => nextStar(v, x) !== null), miss = (x: Side) => nextStar(v, x)! - v.sides[x].count, n = Math.min(...open.map(miss)), near = open.filter((x) => miss(x) === n)
  if (!open.length) return null
  const names = near.map((x) => SIDE[x].name.replace(/^T/, 't').replace(/^Y/, 'y')), first = `${cap(list(names))} ${near.length > 1 || near[0] === 'worlds' ? 'were' : 'was'} nearest to the next star: ${list(near.map((x) => SIDE[x].count(n)))} ${n * near.length === 1 ? 'was' : 'were'} missing.`
  const alone = 'One more container, or one other delivery, answer or number of crews, would not have won a star without losing another one.', m = v.missed
  if (m) return `${first} ${SIDES.some((x) => m.sides[x].stars > v.sides[x].stars) ? decision(v, m) : `${alone} The decision that mattered most: ${decision(v, m).replace(/^(If|You|From|The|A) /, (x) => x.toLowerCase())}`}`
  const left = v.colonies.reduce((k, c) => k + c.left, 0), dead = v.colonies.reduce((k, c) => k + Math.max(0, c.left - Math.max(0, c.alive - c.natives)), 0)
  return `${first}${near.includes('ship') && left ? ` You left ${crews(left)} on worlds${dead ? `: ${dead === left ? 'all' : dead} of them died` : ''}, and the new worlds have ${s(v.sides.worlds.count, 'point')}.` : ''} ${alone}`
}

/** The last letter, from the class. It knows who is missing, and what became of the worlds. */
export function lastLetter(v: View): string {
  const gone = lostNames(v), left = v.home.children, say = (about: string, ...all: string[]) => vary(v, `last ${about}`, all)
  if (v.over === 'lost') return say('lost', 'Your light has not moved for days. The children say you are only resting. I have not told them.', 'I still call you every morning, before the lesson. Nobody answers. The children think that your radio is broken.', 'We are still here, and we wait for your next letter. I have told the children that it is a very long way.')
  const strong = v.colonies.find((c) => c.state === 'strong')?.name, dead = v.colonies.find((c) => c.state === 'dead')?.name
  const map = dead ? say('dead', `They asked what became of ${dead}. I said that I will ask you.`, `Nothing comes from ${dead} any more. They still look into the letter box every morning.`, `Somebody wanted to rub out ${dead} on our map. The others did not allow it.`)
    : strong ? say('strong', `On the map we have written ${strong} in green.`, `They ask me if one can visit ${strong}. I said: not before the summer.`, `The two smallest want to live on ${strong} when they are grown up. They already argue about the furniture.`) : ''
  const letter = !gone.length ? say('all', `All ${left} are here. I counted twice, and then I let them run into the yard.`, 'Every chair is taken. They have drawn your ship so often that I know each window.', 'Nobody is missing. I have asked for a bigger classroom, because they all grow.')
    : gone.length < 6 ? say('few', `We set out a cup for ${list(gone)} every day. The others want to know how far the edge is. I said: a little further than yesterday.`, `The class is loud again. Only where ${list(gone)} sat, they talk a little more quietly.`, `Today they played your flight in the yard, and all of them wanted to be the ship. They left a place in the row for ${list(gone)}.`)
      : say('many', 'There is so much room in this class now. We push the tables together, and then it looks like less.', `${cap(children(left))} still ${left === 1 ? 'comes' : 'come'} every morning. I read the whole list out, and we wait a moment after each name.`, `I teach ${children(left)} now. They have all moved to the front, so that I do not see the empty chairs.`)
  return [letter, map].filter(Boolean).join(' ')
}

/** Before that message: where the player is, and who speaks. More nobody knows. */
export const speaker = (v: View) => (v.over === 'time' ? 'You are at the edge: no more suns follow. A voice calls your ship. It comes from none of your worlds, and it says no name.' : '')
/** The message without a name, at the edge. It knows one thing that you did, and it changes no number. The first case that fits is the one, and in the next run it says it in another way. */
export function lastWord(x: Run | View): string {
  const v = 'setup' in x ? view(x) : x, did = (offer: Offer, answer: 'yes' | 'no') => v.news.some((m) => m.type === 'echo' && m.offer === offer && m.answer === answer), gone = v.colonies.find((c) => c.state === 'dead' && c.sent)?.name, lives = v.colonies.find((c) => c.state !== 'dead')?.name
  const say = (about: string, ...all: string[]) => vary(v, `voice ${about}`, all)
  if (v.over !== 'time') return ''
  if (did('garden', 'yes')) return say('garden', 'You have finished my garden. I stopped halfway, and I do not know any more why.', 'I came back to my garden, and it was finished. I sat down in it. I had never done that before.', 'My garden has a gate again that somebody closes. I wanted to know who. So it was you.')
  if (gone) return say('gone', `${gone} is quiet now. I listen there, in your place.`, `I went to ${gone}. The table was still set. I washed the cups, and I put them back.`, `Nobody answers on ${gone} any more. I have written down their names, so that somebody has them.`)
  if (did('sleepers', 'no')) return say('sleepers', 'You let them sleep. I will wake them when it is time.', 'You closed the door of the hall very quietly. They did not hear you. I did.', 'They are still asleep. When they ask where their boxes are, I will tell them about the children.')
  if (did('station', 'yes')) return say('books', 'You took the books with you. The last page is missing. It is here.', 'I wrote something into every book of that station. I was sure that somebody would come for them.', 'You have my books now. Please read them aloud from time to time. I like to know how they sound.')
  if (v.outside > v.turn - 1) return say('hole', 'You flew past the dark place, and everybody grew older without you. So you know how it is.', 'Since the dark place your clock is wrong. Mine too. I would not repair it.', 'You came out of the dark place a little too young. I know that. It does not go away, but one can live with it.')
  if (v.home.children === N.children) return say('class', 'Not one chair is empty. I have counted them too, from here.', `I have the list of your class. ${N.children} names, and I did not have to cross out one. That is rare.`, 'I can hear your class from here. Nobody is missing. It is very loud, and I do not turn it down.')
  if (lives) return say('lives', `There is a light on ${lives} since you were there. I look at it in the evening.`, `I come past ${lives} from time to time. They leave the door open. I have not gone in yet.`, `The people on ${lives} talk about you. They say your name wrong, but I know who they mean.`)
  return say('nobody', 'Nobody lives on my worlds. I do not mind. I have time.', 'You looked at my worlds, and you flew on. They will still be there tomorrow.', 'I had made the beds. It does not matter. I will make them again.')
}

// ------------------------------------------------------------------------------------------------ all rules
/** The rules, as a player reads them. They name only the start that this run has. */
export function howTo(start: Start): string {
  const star = (side: Side) => `${N.stars[side].join(', ')} ${side === 'class' ? 'children' : side === 'worlds' ? 'points' : 'crews'} for ★, ★★, ★★★`, sends = N.sends, at = N.startStep[start], full = start === 'full', [far, near] = [N.flight.sun, N.flight.world].map((x) => x.join(' or '))
  return `YOUR JOB
You leave Earth with a city-ship, fly to three suns, and land on two worlds of each. The flight ends at the edge. Three sides want the same people and the same supplies, and each of them can get three stars:
- The class on Earth: ${star('class')}.
- The new worlds: ${star('worlds')}. ${SIDE.worlds.how}
- Your ship: ${star('ship')}.
- ${cap(crews(N.mustStay))} always stay${N.mustStay === 1 ? 's' : ''} aboard. If nobody is left there, the flight is over, and no side gets a star.

THE CLASS
- ${full ? 'In every run Earth needs something else: food, medicine or room to live.' : 'Earth needs food.'} It goes from step 0, where everybody has enough, to step ${N.lost.length - 1}. It starts at ${at < 0 ? `step 0, with ${steps(-at)} in store` : `step ${at}`}. Every ${turns(N.worseEvery)} it gets 1 step worse, from the launch to the edge. What reaches Earth makes it better again, and Earth can store ${steps(N.storedSteps)} for later.
- Each time you land, and once more at the edge, the children are counted. Up to step ${N.lost.lastIndexOf(0)} nobody is lost. Then it is ${list(N.lost.flatMap((n, i) => (n ? [`${n} at step ${i}`] : [])))}. They do not come back.
- If you land and it is at step ${N.lost.length - 1}, Earth also takes a delivery itself, from the first colony that has not sent one. That is a hurry for them, also if it was ready.
- One container can leave from each world: for Earth, or for a struggling colony. You fill it from your storage, or you send a sealed one.
- For Earth it takes ${N.container} ${full ? 'of what is needed there (food, energy for medicine, materials for room)' : 'food'}, and makes it ${steps(N.containerSteps)} better.

COLONIES
- You can leave crews on every world, for good. Air, water, soil, temperature and gravity are good for people, or a danger. Each danger kills one crew you leave. Bad air kills nobody, because your domes keep it out.
- If ${crews(2)} or more live, the colony is strong. With 1 it is struggling. Your crews live together with whoever lives there already, as one colony.
- Every colony has one delivery for Earth: ${steps(sends.struggling)} from ${crews(1)}, ${steps(sends.strong)} from ${crews(2)} or more, and ${steps(sends.wanted)} if their world has what Earth looks for.${full ? ` Earth looks for: ${NEED.food.looks} when it needs food, ${NEED.medicine.looks} for medicine, ${NEED.room.looks} for room.` : ` Earth looks for ${NEED.food.looks}.`}
- The delivery is ready ${turns(N.readyAfter)} after you left the colony. You can ask for it on any turn, also earlier, but then you hurry them: a strong colony is struggling after that, and a struggling one dies. A colony that was hurried never gets strong again.
- A colony that struggles has nothing to send on the turn on which it begins.
- A container makes a struggling colony strong. It takes ${N.container} food, energy or materials, or a sealed one. But only one container leaves from each world, so Earth gets none from there.
- Nobody can join a colony that has sent its delivery, or that you have helped.
- A strong colony thanks you with ${containers(N.thanks)} after ${turns(N.thanksAfter)}, if you never had to help it.

THE SHIP
${full ? `- Every run gives you one of ${word(Object.keys(SHIP).length)} ships: ${Object.values(SHIP).join('; ')}.\n` : ''}- One crew is ${N.crewSize} people. A farm, a reactor, a workshop and a lab each need one crew. A crew that starts in a new job makes nothing on this turn, but its room uses its energy already.
- Every crew eats 1 food a turn. Rooms use ${N.uses.homes} energy each. Reactors, empty rooms and rooms without their crew use none. The engines use ${N.engine} for every ${N.perEngine} rooms, rounded up.
- Farm: ${N.farm} food. Reactor: ${N.reactor} energy. Lab: ${N.lab} knowledge. Workshop: everything you build costs ${N.workshop} less. Homes: room for ${N.room} crews, ${N.loud} less for each reactor or workshop next to them. Telescope: shows ✓ or ✕ for ${N.seen} of ${TRAITS.length} things about each next world. One workshop and one telescope are enough.
- A new crew grows up every ${N.birth} turns. The clock waits while people are hungry, or while the homes are full or dark. People who come aboard need no free bed.
- You build one thing at a time. To fill an empty room costs ${N.module} materials and ${turns(N.moduleTurns)}. A new empty room on the outside of the ship costs as many materials as the ship has rooms, and ${turns(N.hexTurns)}. Both together, as one job, cost both and take ${turns(N.moduleTurns + N.hexTurns)}. What makes building cheaper counts for each of the two. You may change a room into another kind, for the price of a new one. Only the antenna stays. The ship cannot have more than ${N.maxHull} rooms.
- The storage has ${N.hold} places for each room, empty ones too, shared by food, energy and materials.
- Too little energy: rooms go dark for a turn, the workshop first and the farms last. A dark room is of no use: nothing grows, nobody grows up, nobody learns, and on the next turn nothing is cheaper. Too little food: the first ${N.freeHungry} hungry turns of a run cost nobody, every later one costs a crew.
- A sealed container flies to Earth or to a colony, or you open it for ${N.container} food, energy or materials.

BETTER ROOMS
Labs make knowledge, and you pay with it for improvements, on any turn. An improvement counts at once, for every room of its kind. Only faster engines wait for the next start, and faster hands for the next job. Each kind has one for ${span(N.tree.filter((x) => x.level === 2).map((x) => x.price))} knowledge. After that you pick one of two for ${N.tree.find((x) => x.level !== 2)!.price}, and the other one is closed.
${(Object.keys(MODULE) as (Kind | 'hull')[]).flatMap((k) => { const [a, b, c] = N.tree.filter((x) => x.room === k); return a ? [plain(`- ${cap(MODULE[k])}. ${a.name}: ${a.says}. Then ${b.name}: ${b.says}. Or ${c.name}: ${c.says}.`)] : [] }).join('\n')}

THE WAY
- From Earth two routes lead to two suns. You land on the first world of the one you pick, and from there two routes lead to two other worlds of it. From the second world the next two suns are open, and so on.
- To another sun it takes ${far} turns, to the second world of a sun ${near}, and to the edge ${N.flight.edge}. No flight is ever shorter than ${turns(N.flight.min)}.
- A sun counts from the turn on which you land at its first world until you land at the next sun.
${SUNS.map((x) => `- ${sunLine(x)}`).join('\n')}
- Some worlds are asteroids. All five things about them are bad, so they kill whoever you leave, and they give the most supplies. You see from afar that a world is one.
- One of the routes to the ${full ? 'second or the third' : 'third'} sun leads past a black hole. It takes ${turns(N.flight.hole)}, but in each of them ${N.holeTime} turns pass outside: on Earth it gets worse faster, and your colonies are ready sooner.

AT A WORLD
You can do all of this, on one turn:
- Answer its offer, from the second world on. You see from afar what the next two worlds offer. No offer comes twice, but one that you fly past can come again.
- Take supplies: ${N.loads}, and ${N.flawLoads} more for each danger of the world, also for bad air. The sun can change that. Each is ${N.load} food, energy or materials.
- Leave people. Crews without work leave first, then the one in the workshop, then those in the labs.
- Send your container, and ask your colonies.
- Pick one of two next worlds. After the last world there is nothing to pick.

OFFERS
${Object.values(OFFER).map((x) => `- ${x.name}. ${x.yes.label}: ${x.yes.gains.map((g) => g.text).join(', ')}. ${x.no.label}: ${x.no.gains.map((g) => g.text).join(', ').replace(/^N/, 'n')}.`).join('\n')}
- Supplies in an offer are supplies of that world, before you load them.

MESSAGES
- ${full ? `Everything that flies between you and Earth needs ${turns(N.delay)}: letters, containers and deliveries. Only what the office writes is there at once.` : `In a first run you are still close to Earth: letters reach you at once until world ${N.firstSlowStop - 2}. At world ${N.firstSlowStop - 1} they need ${turns(N.firstSlow)}, and from world ${N.firstFullStop - 1} on ${turns(N.delay)}. What you send to Earth needs the same time, but never less than 1 turn. What the office writes is always there at once.`}
- What reaches Earth on the turn on which you land still helps in time.
- A new colony writes after ${turns(N.colonyNews)}. So does whoever has something to say about what you did.`
}
