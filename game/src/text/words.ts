/** Every sentence the player reads. The screen and the text game use the same ones. */
import { N, type Module, type Need, type Ship } from '../rules/numbers.ts'
import type { Card, Message, Side, Start, State } from '../rules/run.ts'
import type { ColonyView, Coming, View } from '../rules/view.ts'
import { dice, shuffled, TRAITS, type Offer } from '../rules/world.ts'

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
export const people = (n: number) => (n * N.crewSize).toLocaleString('en-US')
const word = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five'][n] ?? `${n}`
const nth = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`
/** "air, water and soil" */
export const list = (x: readonly string[]) => x.join(', ').replace(/, ([^,]*)$/, ' and $1')

/** What this player has read in the run before. It comes last in this one. Only words change with it, so a run can still be played again from its commands. */
const heard = new Set<string>(), said = new Set<string>()
/** Begin a run: x is what was said in the last one. */
export function remember(x: Iterable<string>) { heard.clear(); said.clear(); for (const y of x) heard.add(y) }
/** Everything that was said in this run, by the name of its writer or by its first words. */
export const spoken = () => [...said]
const short = (x: string) => x.slice(0, 40)
/** Deal in an order that the dice decide, and what is new to the player first. */
const deal = <T>(d: () => number, all: readonly T[], key: (x: T) => string) => { const x = shuffled(d, all); return [...x.filter((y) => !heard.has(key(y))), ...x.filter((y) => heard.has(key(y)))] }
const speak = <T>(x: T, key: string): T => { said.add(key); return x }

export const MODULE: Record<Module | 'hull', string> = { homes: 'homes', farm: 'farm', reactor: 'reactor', workshop: 'workshop', antenna: 'antenna', telescope: 'telescope', hull: 'empty room' }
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

/** The ship of a run, in a few words. */
export const SHIP: Record<Ship, string> = {
  known: 'the usual one',
  long: `a long one: ${s(N.ships.long.layout.length - N.layout.length, 'more empty room')}, but ${crews(N.crews - N.ships.long.crews)} fewer`,
  full: `a full one: ${crews(N.ships.full.crews - N.crews)} more, but no telescope, and only ${N.ships.full.food} food`,
}

// ------------------------------------------------------------------------------------------------ the need at home
/** say: how each step sounds in a sentence. looks: the kind of world that Earth looks for. */
export const NEED: Record<Need, { name: string; looks: string; say: string[] }> = {
  food: { name: 'Earth needs food', looks: 'good soil and good water', say: ['There is enough to eat', 'Food is short', 'The children are hungry', 'Children are starving', 'There is famine', 'Panic on Earth: they fight for the last bread'] },
  medicine: { name: 'Earth needs medicine', looks: 'good water and a good temperature', say: ['Everybody is well', 'Medicine is short', 'Children are sick', 'The sickness spreads', 'There is a plague', 'Panic on Earth: nobody opens the door any more'] },
  room: { name: 'Earth needs room to live', looks: 'good air and good gravity', say: ['There is room for everybody', 'It is crowded', 'The houses are packed', 'The city is overrun', 'Houses collapse', 'Panic on Earth: they sleep on the roads'] },
}
export const stepName = (need: Need, step: number) => cap(N.needs[need].words[step])
/** What waits at home when you land, if you change nothing. */
export function homeAhead(v: View): { when: string; text: string; bad: boolean } {
  const a = v.home.ahead, edge = v.stop ? v.stop.last : !v.flight?.world
  const lost = a.lost ? `${cap(children(a.lost))} will be lost` : 'Nobody will be lost'
  return { when: edge ? 'At the edge' : 'When you land', text: `${lost}.${a.takes ? ` Earth will take a delivery from ${a.takes}, and ${v.colonies.find((c) => c.name === a.takes)?.state === 'strong' ? 'they will struggle after that' : 'that will be their end'}.` : ''}`, bad: a.lost > 0 || !!a.takes }
}

/** Every child has a chair and a name. They are lost in an order that the dice decide, so every run misses others. */
const NAMES = 'Emil Noor Jun Tara Milo Zoe Ravi Lena Omar Kaya Finn Suri Teo Nadia Otto Ines Bo Mara Eli Yuki Sami Vera Lev Ruth'.split(' ')
const order = (v: View) => shuffled(dice(v.seed, 'class'), NAMES.map((_, i) => i))
/** The chairs that stay empty. */
export const lostSeats = (v: View) => order(v).slice(0, N.children - v.home.children)
export const lostNames = (v: View) => lostSeats(v).map((i) => NAMES[i])
/** Children who stay at home for now, because it is bad there. They come back when it gets better. */
export const awaySeats = (v: View) => order(v).slice(N.children - v.home.children).reverse().slice(0, [0, 0, 3, 5, 7, 9][v.home.step])

// ------------------------------------------------------------------------------------------------ the ship
export const MODULE_NOTE: Record<Module | 'hull', string> = {
  homes: `Beds for ${crews(N.room)}, ${N.loud} less for each reactor or workshop next to it. Uses ${N.uses.homes} energy a turn.`,
  farm: `Makes ${N.farm} food a turn. Needs a crew, and ${N.uses.farm} energy a turn.`,
  reactor: `Makes ${N.reactor} energy a turn. Needs a crew. It is loud, so homes next to it lose a bed.`,
  workshop: `Everything you build costs ${N.workshop} less. A second one does not help. Needs a crew, and ${N.uses.workshop} energy a turn. Loud, like a reactor.`,
  antenna: `Carries your messages. Uses ${N.uses.antenna} energy a turn.`,
  telescope: `Shows ✓ or ✕ for ${N.seen} of 5 things about each next world. Uses ${N.uses.telescope} energy a turn. A second one does not help.`,
  hull: `${N.hold} more storage. Put something in it later. The engines need ${N.engine} energy more for every ${N.perEngine} rooms.`,
}
/** The same in two words, for a price card. Beds stand there as a number of their own. */
export const MODULE_GAIN: Record<Module | 'hull', string> = { homes: '', farm: `+${N.farm} food`, reactor: `+${N.reactor} energy`, workshop: `−${N.workshop} cost`, antenna: '', telescope: 'sees far', hull: `+${N.hold} storage` }
/** One of these is enough. */
export const ONCE: (Module | 'hull')[] = ['workshop', 'telescope']
/** What changes when a crew starts in a room, or leaves it. now: with this crew the room works on this turn: the crew was there when the turn began, and there is light. spare: another workshop works on this turn, so this one is of no use. */
export function crewChange(m: Module, on: boolean, now: boolean, spare = false): string {
  const sign = on ? '+' : '−', gain = m === 'farm' ? `${sign}${N.farm} food a turn` : m === 'reactor' ? `${sign}${N.reactor} energy a turn` : `building costs ${N.workshop} ${on ? 'less' : 'more'}`, light = N.uses[m]
  if (spare) return on ? `−${light} energy a turn. One workshop is enough, so nothing gets cheaper` : `at once: +${light} energy a turn. The other workshop is enough`
  if (on && !now) return `${light ? `−${light} energy a turn from now on, ` : ''}${gain} from the next turn on`
  return now ? `at once: ${gain}${light ? `, ${on ? '−' : '+'}${light} energy a turn` : ''}` : `on this turn it ${m === 'workshop' ? 'is of no use' : 'makes nothing'} anyway`
}
/** short: on the button, where there is room for a few words. */
export const CARD: Record<Card, { name: string; short: string; note: string }> = {
  build: { name: 'Build', short: `rooms cost ${N.cardBuild} less`, note: `Everything you build costs ${N.cardBuild} less` },
  grow: { name: 'Grow', short: `a crew every ${turns(N.birth - N.cardGrow)}, not ${N.birth}`, note: `A new crew grows up every ${turns(N.birth - N.cardGrow)}, not every ${N.birth}` },
  scout: { name: 'Scout', short: `${N.cardScout} more ✓ or ✕`, note: `Shows ${word(N.cardScout)} more ✓ or ✕ of each of the two next worlds, also without a telescope` },
}
/** How many turns a new crew needs, with the bonus that you have. */
export const birthTurns = (v: View) => N.birth - (v.focus === 'grow' ? N.cardGrow : 0)
/** When the flight ends that you are on, or that comes next. Nobody lands at the edge. */
export const arrival = (v: View) => `${v.home.ahead.turn === v.places.at(-1)!.turn ? 'you reach the edge' : 'you land'} on turn ${v.home.ahead.turn}`
/** What it costs if food or energy ends before you land. Empty if both last. */
export function shortage(v: View): string {
  const land = v.home.ahead.turn, at = (x: 'food' | 'energy') => (v.short[x] !== null && v.short[x]! < land ? v.short[x]! : null), food = at('food'), energy = at('energy'), when = (t: number) => (t === v.turn ? 'this turn' : `on turn ${t}`)
  return [food !== null && `Food ends ${when(food)}, and ${arrival(v)}: ${!v.starve ? 'hungry, but nobody dies' : v.starve < v.crews + Number(v.bornAt !== null && v.bornAt <= food) ? `${crews(v.starve)} will starve` : 'everybody will starve, and the run is over'}.`, energy !== null && `Energy ends ${when(energy)}, and ${arrival(v)}: rooms go dark.`].filter(Boolean).join(' ')
}
/** Rooms that lose their crew: "3 farms and the workshop lose their crews". */
export function emptied(v: View, list: Module[]): string {
  const kinds = [...new Set(list)], name = (m: Module) => { const n = list.filter((x) => x === m).length; return n > 1 ? `${n} ${MODULE[m]}s` : v.hexes.filter((h) => h.module === m && h.crew).length > 1 ? `a ${MODULE[m]}` : `the ${MODULE[m]}` }
  return list.length ? `${cap(kinds.map(name).join(', ').replace(/, ([^,]*)$/, ' and $1'))} ${list.length === 1 ? 'loses its crew' : 'lose their crews'}` : ''
}
/** Rooms by kind: "the workshop, 3 homes and a farm". */
export const kinds = (x: Module[]) => list([...new Set(x)].map((m) => { const n = x.filter((y) => y === m).length; return n > 1 ? `${n} ${MODULE[m].replace(/s?$/, 's')}` : m === 'homes' ? 'homes' : `${m === 'farm' ? 'a' : 'the'} ${MODULE[m]}` }))
/** How long food or energy lasts, in a few words. */
export function lasts(v: View, what: 'food' | 'energy'): string {
  const at = v.short[what]
  return at === null ? '' : at === v.turn ? 'not enough for this turn' : at === v.turn + 1 ? 'runs out next turn' : `runs out on turn ${at}`
}
/** Why no new crew is on its way, if none is. */
export const noBirth = (v: View) => (v.bornAt ? '' : v.year.hungry ? 'People are hungry: no new crew grows up' : v.crews >= v.beds ? 'The homes are full: no new crew grows up' : v.crews >= v.year.beds ? 'The homes are dark: no new crew grows up' : v.year.birthIn !== null && v.turn + v.year.birthIn > v.places.at(-1)!.turn ? 'No new crew grows up before the edge' : 'Food or energy ends first: no new crew grows up')
export const energyUse = (v: View) => `${v.year.made.energy} made, ${v.year.used.modules} for rooms, ${v.year.used.engines} for the engines`
export const foodUse = (v: View) => `${v.year.made.food} made, ${v.year.used.people} eaten`

// ------------------------------------------------------------------------------------------------ colonies
export const STATE: Record<State, string> = { strong: 'strong', struggling: 'struggling', dead: 'nobody lives there' }
/** What so many steps for Earth bring, if only some of them count. */
export const better = (n: number, counts: number, when = '') => `${counts === n ? steps(n) : counts ? `only ${steps(counts)}` : 'nothing'} better on Earth${when}${counts < n ? ', because it can store no more' : ''}`
/** What asking a colony does, in two parts: what Earth gets, and what it costs them. While children are in danger it also says if it would come too late for the next landing. */
export function askWords(v: View, c: ColonyView): { gain: string; cost: string; bad: boolean } {
  const a = c.ask, gain = better(a.steps, a.counts, ` on turn ${a.arrives}`), late = v.home.ahead.lost && a.arrives > v.home.ahead.turn ? ' It comes too late for your next landing.' : '', gift = c.thanksAt ? ` Their gift on turn ${c.thanksAt} will not come.` : ''
  if (!a.hurried) return { gain, cost: `It does not hurt them.${late}`, bad: false }
  return { gain, cost: (a.after === 'dead' ? 'They are not ready. It would be their end.' : `They are not ready, and will struggle: ${s(N.points[0] - N.points[1], 'point')} less.${gift}`) + late, bad: true }
}
/** What a colony has for Earth, and when, in one short line. now: you can ask for it, and it does not hurt them. */
export function colonyNote(c: ColonyView): { text: string; now: boolean } {
  const a = c.ask, say = (text: string, now = false) => ({ text, now })
  if (c.state === 'dead') return say('Nobody lives there any more')
  if (c.sent) return say('They have sent their delivery')
  if (a.problem?.includes('too late')) return say('Too late: it would reach Earth after the end')
  if (c.readyAt === null) return say(`Only in a hurry: ${steps(a.steps)} for Earth`)
  if (!a.problem && !a.hurried) return say(`Ready: ${steps(a.steps)} for Earth`, true)
  return say(`${cap(steps(a.steps))} for Earth from world ${c.readyAt} on`)
}

// ------------------------------------------------------------------------------------------------ offers
/** side: who gets something, or pays for it. supplies: of this world, before they are loaded. */
export interface Gain { side: Side | 'container' | 'supplies' | 'materials' | 'nothing'; text: string; good: boolean }
interface Answer { label: string; gains: Gain[] }
const O = N.offers, get = (side: Gain['side'], text: string): Gain => ({ side, text, good: true }), pay = (side: Gain['side'], text: string): Gain => ({ side, text, good: false }), nothing: Gain[] = [{ side: 'nothing', text: 'Nothing changes', good: true }]
/** What a world offers. far: one line on the card of the next world. yes and no: the words on the button, and what each side gets. */
export const OFFER: Record<Offer, { name: string; far: string; story: string; yes: Answer; no: Answer }> = {
  wreck: { name: 'The broken ship', far: `Broken ship: ${crews(O.wreck.crews)} (costs ${supplies(O.wreck.loads)}), or ${containers(O.wreck.containers)}`,
    story: `A cargo ship lies on the plain, broken in two. ${cap(containers(O.wreck.containers))} in it are still closed, and next to it ${people(O.wreck.crews)} people wait, hungry and afraid. Before night you can save the people or the cargo, not both.`,
    yes: { label: 'Take the people', gains: [get('ship', `+${crews(O.wreck.crews)}`), pay('supplies', `−${supplies(O.wreck.loads)}`)] }, no: { label: 'Take the cargo', gains: [get('container', `+${containers(O.wreck.containers)}`)] } },
  sleepers: { name: 'The sleepers', far: `Sleepers: ${crews(O.sleepers.crews)} or ${steps(O.sleepers.steps)} for Earth`,
    story: `${people(O.sleepers.crews)} people sleep in an old hall under the ground, next to their supplies. If you wake them, they need these supplies themselves. If they sleep on, Earth can have the supplies.`,
    yes: { label: 'Wake them', gains: [get('ship', `+${crews(O.sleepers.crews)}`)] }, no: { label: 'Let them sleep', gains: [get('class', `${steps(O.sleepers.steps)} better on Earth`)] } },
  mine: { name: 'The mine', far: `Mine: ${steps(O.mine.steps)} for Earth (costs ${crews(O.mine.crews)})`,
    story: `There is good metal under the hill, and for that metal traders would bring Earth what it needs. ${O.mine.crews === 1 ? 'One crew' : crews(O.mine.crews)} would stay down there for good, to dig.`,
    yes: { label: 'Leave them here', gains: [get('class', `${steps(O.mine.steps)} better on Earth`), pay('ship', `−${crews(O.mine.crews)}`)] }, no: { label: 'Keep them aboard', gains: nothing } },
  valley: { name: 'The quiet valley', far: `Valley: ${crews(O.valley.crews)} (costs ${supplies(O.valley.loads)})`,
    story: 'Behind the hills lies a quiet valley. Your people ask you for a few days here. There would be children. But nobody would carry supplies in that time.',
    yes: { label: 'Stay for a while', gains: [get('ship', `+${crews(O.valley.crews)}`), pay('supplies', `−${supplies(O.valley.loads)}`)] }, no: { label: 'Keep loading', gains: nothing } },
  village: { name: 'The hungry village', far: `Village: ${crews(O.village.crews)}, or a strong colony (costs ${supplies(O.village.loads)})`,
    story: `${people(O.village.alive)} people live here already, and they have nothing left to eat. If you share what you find here, they stay, and they are your people. Or they leave with you.`,
    yes: { label: 'Share with them', gains: [get('worlds', `+${s(N.points[0], 'point')}, a strong colony`), pay('supplies', `−${supplies(O.village.loads)}`)] }, no: { label: 'Take them aboard', gains: [get('ship', `+${crews(O.village.crews)}`)] } },
  settlers: { name: 'The lost settlers', far: `Settlers: ${crews(O.settlers.crews)}, or a colony (costs ${supplies(O.settlers.loads)})`,
    story: `${people(O.settlers.crews)} people are lost here, with tents and a broken truck. They would come with you. Or they stay here as your people, if you give them supplies.`,
    yes: { label: 'Take them aboard', gains: [get('ship', `+${crews(O.settlers.crews)}`)] }, no: { label: 'Help them stay', gains: [get('worlds', `+${s(N.points[1], 'point')}, a struggling colony`), pay('supplies', `−${supplies(O.settlers.loads)}`)] } },
  freighter: { name: 'The slow freighter', far: `Freighter: ${steps(O.freighter.steps)} for Earth (costs ${supplies(O.freighter.loads)})`,
    story: 'An old freighter is on its way to Earth, and half of it is empty. The captain would take something along.',
    yes: { label: 'Fill it up', gains: [get('class', `${steps(O.freighter.steps)} better on Earth`), pay('supplies', `−${supplies(O.freighter.loads)}`)] }, no: { label: 'Keep the supplies', gains: nothing } },
  garden: { name: 'The old garden', far: `Garden: up to ${word(O.garden.flaws)} dangers less (costs ${O.garden.materials} materials)`,
    story: 'Stone beds, a dry well, a gate that still opens. Somebody began to make this world kind, and never finished it. You could.',
    yes: { label: 'Finish it', gains: [get('worlds', `up to ${word(O.garden.flaws)} ✕ less here`), pay('materials', `−${O.garden.materials} materials`)] }, no: { label: 'Leave it alone', gains: nothing } },
}
/** What this answer brings now: Earth cannot store everything, and people who join a colony of yours bring fewer points. */
export const offerGains = (v: View, side: 'yes' | 'no'): readonly Gain[] => {
  const o = v.stop!.offer!
  return OFFER[o.what][side].gains.map((g) => {
    if (o.answer || !g.good) return g
    if (g.side === 'class') { const n = (O[o.what] as { steps: number }).steps; return o.steps < n ? { ...g, text: better(n, o.steps), good: o.steps > 0 } : g }
    return g.side === 'worlds' && o.what !== 'garden' && v.stop!.colony !== null ? { ...g, text: `${o.points ? `+${s(o.points, 'point')}` : 'no point more'}, they join your people`, good: o.points > 0 } : g
  })
}
/** The numbers that matter for this offer now, in one line. */
export function offerNow(v: View): string {
  const o = v.stop!.offer!, left = v.stop!.loads, come = o.what in O && 'crews' in O[o.what] && !['mine', 'valley'].includes(o.what) ? (O[o.what] as { crews: number }).crews : 0
  const aboard = `You have ${crews(v.crews)}, and beds for ${v.beds}.${v.crews + come > v.beds && !o.answer ? ' More can come aboard, but no new crew grows up until there is a free bed.' : ''}`, here = `This world has ${supplies(left)} for you.`
  const { step } = v.home.ahead, home = `${homeAhead(v).when}, it will be ${step === N.lost.length - 1 ? 'as bad as it can get' : `“${N.needs[v.need].words[step]}”`} on Earth.`
  switch (o.what) {
    case 'wreck': return `${aboard} ${here}`
    case 'sleepers': return `${aboard} ${home}`
    case 'mine': return `${home} You have ${crews(v.crews)}. ${v.idle ? `${v.idle} ${v.idle === 1 ? 'has' : 'have'} no work.` : 'Everybody has work.'}`
    case 'valley': return `${aboard} ${here}`
    case 'village': return `${aboard} ${here}`
    case 'settlers': return `${aboard} ${here}`
    case 'freighter': return `${here} ${home}`
    case 'garden': return o.mends.length ? `It would make the ${list(o.mends.map((i) => TRAITS[i]))} good. You need ${O.garden.materials} materials, and you have ${v.stores.materials}.` : ''
  }
}

// ------------------------------------------------------------------------------------------------ letters
/** Everybody who writes: their face is the picture with the same number. Each of them writes from one world only, and says a thing once.
 *  asked: you asked for their delivery when it was ready. hurried: before that. */
/** From a colony that you have helped a second time. */
const AGAIN = ['That is the second time. The children wave at every light in the sky now, to be sure.', 'I had written that we are fine. Then your second container came, and now it is true.', 'You have helped us twice. I have stopped counting what we owe you.', 'We have built a shelf for your containers. There is room for two on it.', 'Twice! The young ones think that this is what the sky does.']
export const WRITERS: { name: string; strong: string; struggling: string; thanks: string; mended: string; hurried: string; asked: string; lost: string }[] = [
  { name: 'Grandmother Ila', strong: 'I have planted a tree that I will never sit under. That is how it should be.', struggling: 'The nights are long here. But I know many stories.', thanks: 'I told them: whoever helped us can be hungry too.', mended: 'The young ones are building again. I tell them where the door goes.', hurried: 'You asked for it early. I gave it to them with both hands, and then I sat down.', asked: 'We loaded it in the evening, with songs. I knew all of them.', lost: 'I have no story for this. Look after the children.' },
  { name: 'Tomas, a farmer', strong: 'The first rows are up. They are a little crooked, and I am proud of them.', struggling: 'I have planted everything twice. Something will come up.', thanks: 'The field gave more than we can carry. This is your part.', mended: 'Your help came in time. I kept one empty sack, to remember it.', hurried: 'You did not let it ripen. We live on what is left.', asked: 'The harvest was ripe, and you asked on the right day. A farmer remembers that.', lost: 'We sent the seeds as well. There was nobody left to plant them.' },
  { name: 'Bren, a mechanic', strong: 'I built a pump out of an old engine. It is louder than the engine was.', struggling: 'The pump breaks every night. Every morning I repair it.', thanks: 'I packed it myself. Nothing in it will rattle.', mended: 'The pump runs. I do not touch it any more, I only listen.', hurried: 'I took the pump apart for your delivery. I know where every part is now: on Earth.', asked: 'Our delivery went up without a sound. I checked every bolt twice.', lost: 'I have switched off the pump. It is very quiet now.' },
  { name: 'Dr. Sana', strong: 'Two children have been born. Both are loud, so both are well.', struggling: 'I have one lamp and four patients. We take turns with the light.', thanks: 'We are well, all of us. I wanted to write that once.', mended: 'Your container is here, and the sick are well. I slept in one of their beds.', hurried: 'You will have your reasons, and I have eleven new patients.', asked: 'We gave what we did not need. That is a good feeling for a doctor.', lost: 'I did what I could. It was not enough, and it was not your fault alone.' },
  { name: 'Mika, 8 years old', strong: 'I found a stone that looks like you. I mean, like your ship.', struggling: 'Mama says we are not hungry, only a little thin.', thanks: 'I put a drawing in the container. It is at the bottom, you have to dig.', mended: 'Today there was pudding! Nobody knows what is in it.', hurried: 'Papa says you needed it more. Is that true?', asked: 'I was allowed to press the button! It was very loud.', lost: 'We are going to the next valley. Mama says it is not far.' },
  { name: 'Juno, a welder', strong: 'We cut old cargo boxes into doors. Eleven houses have one.', struggling: 'Half a roof is also a roof. We sleep under the good half.', thanks: 'We had one container too many. That is a nice thing to write.', mended: 'The roof is whole. I signed it where nobody can see.', hurried: 'We took the doors off again and sent them as well. It is windy inside.', asked: 'I welded the lid myself. Tell Earth to bring a good saw.', lost: 'We never had time for the roofs. We sent it anyway.' },
  { name: 'Old Piet', strong: 'They named the first street after your ship. It is also the only street.', struggling: 'I have seen worse winters. I was younger then.', thanks: 'I said that you would forget us. I am glad that we did not forget you.', mended: 'They gave me the chair next to the stove. I earned it by complaining.', hurried: 'I told them that you would ask for it. Nobody laughs about me now.', asked: 'I complained that the crates were too heavy. That means there was a lot in them.', lost: 'I always said it would end badly. I did not want to be right.' },
  { name: 'Kofi', strong: 'My daughter took her first steps here. Downhill, but still.', struggling: 'The little one sleeps in my coat. We share what there is.', thanks: 'My daughter put her hand on the lid, so it is from her too.', mended: 'My daughter has grown! I carry her up the hill, and I run out of breath.', hurried: 'My daughter asked where the crates go. I said: to children. She nodded, and was quiet.', asked: 'My daughter waved until it was a star. Then she waved at the star.', lost: 'My daughter is asleep. I will sit here until the lamp goes out.' },
  { name: 'Rhea, at the radio', strong: 'I hear you best at night. I leave the radio on.', struggling: 'The battery is low, so I write short: we are still here.', thanks: 'I have good news, and something in a box.', mended: 'The radio is loud again. The neighbours complain. We have neighbours!', hurried: 'There was an argument about you on the radio, all night. In the end we sent it.', asked: 'I counted down on the radio, and everybody counted with me.', lost: 'This is the last message from here. I will count to ten, and then I switch off.' },
  { name: 'Nils, 15 years old', strong: 'They gave me a field of my own. It is small, but it is a field.', struggling: 'I do the work of two, and I eat for one.', thanks: 'I loaded all of it alone. Almost alone.', mended: 'I have grown four centimetres since your help came. My trousers have not.', hurried: 'They said there was no time for questions. I have some now.', asked: 'I carried more boxes than my teacher. He says it is not a contest.', lost: 'They say I should write something brave. I cannot think of anything.' },
  { name: 'Marta, the cook', strong: 'I cook for everybody in one pot, and there is always something left.', struggling: 'I know eleven ways to cook the same root.', thanks: 'There is a cake in it. Eat that first.', mended: 'Tonight there are two courses. Nobody asks what is in the first one.', hurried: 'I cooked for everybody, and then for nobody, because the pot went with it.', asked: 'I put in the good spices. Somebody on Earth will sneeze.', lost: 'The pot is empty. You have the last of it.' },
  { name: 'Fiona, a builder', strong: 'Nine houses, and one of them is straight.', struggling: 'The wind takes what I build. I build it again, a little lower.', thanks: 'We need the space, so this container has to go. Take it as a thank-you.', mended: 'The tenth house stands. Even the wind has tried it.', hurried: 'House number ten has no roof. It flies to Earth now.', asked: 'I built the crates too strong. They will make good tables.', lost: 'I leave you my plans. Somebody should build it one day.' },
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
  'mine yes': { from: 'The crew in the mine, on WORLD', aboard: false, say: ['It is warm down here, and the lamp is good. We hear your engines for a long time after you have gone.', 'The first wagon is up. We wrote your name on it, so they know who to thank, or to blame.'] },
  'valley yes': { from: 'A mother, aboard', aboard: true, say: ['She was born on the last morning there, and we named her WORLD.', 'Nine of them were born in one week. We have run out of blankets, and nobody minds.'] },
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
  (n, one) => `The children asked where ${n} ${one ? 'is' : 'are'}. I showed them the window, and all the stars in it.`,
  (n) => `One drawing on the wall is for ${n}. It shows your ship, very big, coming back.`,
  (n, one) => `${n} ${one ? 'is' : 'are'} missing. I left the ${one ? 'chair' : 'chairs'} where ${one ? 'it is' : 'they are'}.`,
  (n) => `I still have the exercise books of ${n}. I cannot throw them away.`,
]
/** The teacher, when something has arrived. */
const CAME: Record<Need | 'any', string[]> = {
  food: ['We had bread today. Real bread.', 'There was soup today, and nobody asked how much.', 'The little ones ate with both hands.', 'I let them count the sacks. That was arithmetic.', 'The kitchen is warm again. We all sat in there.'],
  medicine: ['The nurse came with a full bag. She smiled, and that is rare.', 'For one hour nobody coughed. I noticed it because it was so quiet.', 'Three of them are out of bed, and too loud already.', 'We learned how to wash our hands. Again.', 'The medicine tastes terrible. They compare who makes the worst face.'],
  room: ['We have a wall between two classes now. We can hear ourselves think.', 'Two share a chair now, and not three. They fight about the window seats.', 'We used to learn in three shifts. Now it is two.', 'A family moved out of our corridor. The children waved for a long time.', 'There was space in the corridor today, so we ran. I was not the last.'],
  any: ['The children want to know if you have a cat.', 'The children wrote you a letter with eleven mistakes. I corrected none of them.', 'The children argue about which star is you.', 'The children asked who sent it. I showed them the smallest light.', 'Somebody laughed in class. I had forgotten the sound.', 'I hung a map of your way on the wall. They move the ship every morning.', 'We sang, very badly. You would have liked it.', 'We opened the windows today.', 'I should not write this in a report: thank you.', 'The children have named the class after you. I hope you do not mind.', 'A girl in the first row wants to be a captain now. Six more want it too.'],
}

/** who: decides the colour. face: the number of a portrait, the teacher, or the picture of an offer. gain: what came with it. glad: that is good news. */
export interface Told { from: string; who: 'home' | 'office' | 'ship' | 'world'; face: number | 'teacher' | Offer | null; text: string; gain: string; glad: boolean; age: number }
/** A message in words, with its age. Nobody says the same thing twice in a run. */
export function tell(v: View, m: Message): Told {
  const age = v.turn - m.sent, nth = (type: Message['type'], ok = (_: Message) => true) => v.news.filter((x) => x.type === type && ok(x) && (x.arrives < m.arrives || (x.arrives === m.arrives && v.news.indexOf(x) > v.news.indexOf(m)))).length
  const ship = (text: string): Told => ({ from: 'Your ship', who: 'ship', face: null, text, gain: '', glad: true, age: v.turn - m.arrives })
  const home = (text: string, gain: string, glad: boolean): Told => ({ from: 'The teacher', who: 'home', face: 'teacher', text, gain, glad, age })
  const world = (name: string, text: string, gain = ''): Told => { const w = writerOf(v, name); return { from: `${WRITERS[w].name}, on ${name}`, who: 'world', face: w, text, gain, glad: true, age } }
  switch (m.type) {
    case 'home': {
      const gone = order(v).slice(N.children - m.left - m.lost, N.children - m.left).map((i) => NAMES[i]), say = deal(dice(v.seed, 'gone'), GONE.map((_, i) => i), (i) => `gone ${i}`), one = say[nth('home') % say.length]
      return home(GONE[speak(one, `gone ${one}`)](list(gone), gone.length === 1), `${children(m.left)} are left`.replace('1 child are', '1 child is'), false)
    }
    case 'fed': {
      const say = deal(dice(v.seed, 'came'), [...CAME[v.need], ...CAME.any], short)[nth('fed')] ?? '', what = m.what === 'colony' ? `The delivery from ${m.of} is here.` : m.what === 'container' ? 'Your container is here.' : 'What you sent is here.'
      const words = N.needs[v.need].words
      return home(`${what} ${speak(say, short(say))}`.trim(), `${steps(m.steps)} better: ${m.step ? `from “${words[Math.min(words.length - 1, m.step + m.steps)]}” to “${words[m.step]}”` : `now it is “${words[0]}”`}`, true)
    }
    case 'taken': return { from: 'The office', who: 'office', face: null, text: `As agreed, Earth has taken a delivery from ${m.name}. ${m.state === 'dead' ? 'Nobody lives there any more.' : 'The colony is struggling now.'}`, gain: '', glad: false, age }
    case 'colony': {
      const { left, natives, alive } = m, live = alive - natives, w = WRITERS[writerOf(v, m.name)]
      if (!alive) return { from: m.name, who: 'world', face: null, text: `You left ${crews(left)} here. Nobody answers any more. ${shuffled(dice(v.seed, 'silent'), SILENT)[nth('colony', (x) => x.type === 'colony' && !x.alive) % SILENT.length]}`, gain: '', glad: false, age }
      const facts = !left ? `${cap(crews(natives))} live here, thanks to you.`.replace('1 crew live', '1 crew lives') : live === left ? `You left ${crews(left)} here, and everybody lives.` : live ? `You left ${crews(left)} here. ${cap(crews(live))} ${live === 1 ? 'lives' : 'live'}.` : `The people you left here did not live. We were here before them.`
      return world(m.name, `${facts} ${m.state === 'strong' ? w.strong : w.struggling}`)
    }
    case 'thanks': return world(m.name, WRITERS[writerOf(v, m.name)].thanks, `+${containers(m.containers)}`)
    case 'mended': {
      const older = (x: Message) => v.news.some((y) => y.type === 'mended' && y.name === (x as typeof m).name && y !== x && (y.arrives < x.arrives || (y.arrives === x.arrives && v.news.indexOf(y) > v.news.indexOf(x))))
      return world(m.name, older(m) ? deal(dice(v.seed, 'again'), AGAIN, (x) => x)[nth('mended', older) % AGAIN.length] : WRITERS[writerOf(v, m.name)].mended)
    }
    case 'lost': return world(m.name, `We have sent Earth all that we had. ${WRITERS[writerOf(v, m.name)].lost}`)
    case 'sent': { const w = WRITERS[writerOf(v, m.name)]; return { ...world(m.name, m.hurried ? w.hurried : w.asked), glad: !m.hurried } }
    case 'echo': {
      const e = ECHO[`${m.offer} ${m.answer}`]!, say = deal(dice(v.seed, `echo ${m.offer}`), e.say, short)[0], on = (text: string) => text.replaceAll('WORLD', m.name)
      return { from: on(e.from), who: e.aboard ? 'ship' : 'world', face: m.offer, text: on(speak(say, short(say))), gain: '', glad: `${m.offer} ${m.answer}` !== 'wreck no', age: e.aboard ? v.turn - m.arrives : age }
    }
    case 'faster': return { from: 'The office', who: 'office', face: null, text: `It is getting worse faster on Earth. From now on each flight makes it ${steps(m.worse)} worse, not ${N.worse}.`, gain: '', glad: false, age }
    case 'slower': return ship(`From here on, words from Earth need ${turns(m.delay)} to reach you. What you send to Earth needs the same time.`)
    case 'ready': return ship(m.what === 'hull' ? 'A new room is ready. It is empty.' : `The ${m.what} ${m.what === 'homes' ? 'are' : 'is'} ready.${m.staffed ? ' A crew starts there, and it works from the next turn on.' : ['farm', 'reactor', 'workshop'].includes(m.what) ? ' It has no crew.' : ''}`)
    case 'born': return ship(`A new crew has grown up. You have ${m.crews} now.`)
    case 'hungry': return ship(m.died ? 'The food is gone, and a crew has died.' : `The food is gone. ${m.free ? 'One more hungry turn costs nobody. After that each one costs a crew.' : 'From now on every hungry turn costs a crew.'}`)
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
/** A world where people freeze or burn: which of the two it is. The picture and the words follow the same dice. */
export const isHot = (seed: number, world: string) => dice(seed, `look ${world}`)() < 0.5
type Sight = [string, ...('mild' | 'hot' | 'cold')[]]
/** Each danger and each good thing has its own words. A sentence that names a climate is said only there: mild, hot or cold. */
const SIGHTS: Record<string, { bad: Sight[]; good: Sight[] }> = {
  air: { bad: [['The sky is green, and nobody should breathe it.'], ['The wind smells of matches.'], ['Yellow fog lies in the valleys.'], ['Behind the first hill, everything is yellow.']], good: [['The air is thin and sweet.'], ['The air is clear, and you can see very far.'], ['You could open a window here.', 'mild'], ['You can take your mask off. Everybody does.']] },
  water: { bad: [['The sea has the color of rust.', 'mild'], ['The rivers are dry. Only their beds are left.'], ['Every lake has a white crust of salt.'], ['Nobody has found a well yet.']], good: [['It rains every evening.', 'mild'], ['There are lakes, and they are full of sky.', 'mild'], ['A river runs right past the landing place.', 'mild', 'hot'], ['Under the ice you can hear water.', 'cold'], ['Warm springs run out of the rock.', 'hot', 'cold']] },
  soil: { bad: [['Nothing grows. The ground is glass.'], ['The sand moves at night.', 'mild', 'hot'], ['The soil kills every seed you plant.'], ['The dust is as fine as flour, but nobody can eat it.']], good: [['The soil is black and soft.'], ['Something like grass covers the hills.', 'mild'], ['Moss grows on every stone.', 'mild', 'cold'], ['Dig one hand deep, and the soil is good.']] },
  temperature: { bad: [['At noon the stones crack.', 'hot'], ['The wind is as hot as the air over a fire.', 'hot'], ['Your boots leave melted prints.', 'hot'], ['The night lasts nine days, and it is cold.', 'cold'], ['Your breath falls down as snow.', 'cold'], ['The doors freeze shut after a minute.', 'cold']], good: [['The morning is mild.'], ['The nights are warm.'], ['Summer and winter are almost the same here.'], ['Nobody needs a coat here.']] },
  gravity: { bad: [['Everybody walks as if they carry a friend.'], ['A dropped cup falls like a hammer.'], ['The old people cannot stand up here.'], ['After ten steps you want to sit down.']], good: [['Your steps feel light.'], ['The children from the ship jump higher than they are tall.'], ['It pulls just as Earth does.'], ['You drop a spoon, and it falls as it does on Earth.']] },
}
/** Somebody has made these worlds ready: see design/voices.md. */
const PERFECT = ['The soil is already in rows. Somebody was here before you, and left it ready.', 'Straight paths lead over the hills, and nobody has ever walked on them.', 'The wells are clean, and every one has a lid. No house stands near them.']
/** The world where you are. It looks back at the worlds before it, so that no sentence comes twice in a run, also when two worlds are alike. */
export function sight(v: View): string {
  const used = new Set<string>()
  let text = 'It is the day of the launch. Everybody who can walk stands at the fence and waves.'
  for (const [i, w] of v.visited.entries()) {
    if (!i) continue
    const d = dice(v.seed, `sight ${i} ${w.name}`), say = (x: string[]) => { const free = x.filter((z) => !used.has(z)), y = free.find((z) => !heard.has(short(z))) ?? free[0]; if (y) used.add(speak(y, short(y))); return y }
    const climate = !w.traits[TRAITS.indexOf('temperature')] ? 'mild' : isHot(v.seed, w.name) ? 'hot' : 'cold'
    const lines = (how: 'bad' | 'good') => shuffled(d, TRAITS.filter((_, n) => w.traits[n] === (how === 'bad'))).flatMap((t) => shuffled(d, SIGHTS[t][how]).filter(([, ...only]) => !only.length || only.includes(climate)).map(([text]) => text))
    const bad = lines('bad'), good = lines('good')
    text = (!bad.length && say(PERFECT)) || [say(bad), say(good)].filter(Boolean).join(' ')
  }
  const { stop } = v // the old garden has changed what you see
  return stop && v.visited[stop.number].traits.some((x, i) => x !== stop.world.traits[i]) ? 'The old garden grows again, and this world is a little kinder.' : text
}
/** Said once, on the first turn of a later campaign: what is different this time. */
export const shipLine = (v: View) => (v.start === 'full' && v.turn === 1 ? `Your ship this time is ${SHIP[v.ship]}.` : '')

/** What kills people here, and how many. Bad air kills nobody, and many ask why. */
export function dangerLine(traits: readonly boolean[]): string {
  const bad = TRAITS.filter((_, i) => traits[i]), kills = bad.filter((t) => t !== 'air'), air = bad.includes('air')
  if (!bad.length) return 'There is no danger here. Everybody you leave lives.'
  if (!kills.length) return 'Only the air is bad, and your domes keep it out. Everybody you leave lives.'
  return `The ${list(kills)} ${kills.length === 1 ? 'kills one crew' : `kill ${crews(kills.length)}`} that you leave here.${air ? ' The air is bad too, but your domes keep it out.' : ''}`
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
/** What kind of flight it was, in one sentence: who came first, and who paid for it. */
export function verdict(v: View): string {
  const n = (x: Side) => v.sides[x].stars, all = SIDES.map(n), most = Math.max(...all), least = Math.min(...all), name: Record<Side, string> = { class: 'the children', worlds: 'the new worlds', ship: 'your own ship' }
  if (v.over === 'lost') return 'The flight is over, and no side gets a star.'
  if (least === 3) return 'Nobody paid for it: the children, the new worlds and your ship are all well.'
  if (most === least) return most ? 'You gave all three the same, and nobody had enough.' : 'It was not enough for anybody.'
  const best = SIDES.filter((x) => n(x) === most).map((x) => name[x]), poor = SIDES.filter((x) => n(x) === least).map((x) => name[x])
  return `${cap(list(best))} came first, and ${list(poor)} paid for it.`
}
/** The names of the children who are lost at this landing. */
export const lostNow = (v: View) => { const c = v.home.counts.at(-1); return c && c.turn === v.turn && c.lost ? lostNames(v).slice(-c.lost) : [] }
/** One thing to do differently next time. It names only what really happened in this run, and null if nothing stands out. */
export function nextTime(v: View): string | null {
  const hungry = v.log.find((l) => l.hungry), store = N.needs[v.need].store
  if (v.over === 'lost') return hungry ? `The food ran out on turn ${hungry.turn}. A farm needs ${turns(N.moduleTurns)} to build and a free crew, so start one well before that.` : 'Keep at least one crew aboard.'
  const lost = N.children - v.sides.class.count, more = (side: Side) => { const n = nextStar(v, side); return n === null ? 99 : n - v.sides[side].count }
  const ready = v.colonies.find((c) => c.state !== 'dead' && !c.sent && c.readyAt !== null), weak = v.colonies.find((c) => c.state === 'struggling' && !(c.sent && c.sent.turn > v.places.at(-2)!.turn))
  const unused = v.visited.slice(1).filter((w) => !w.given).map((w) => w.name), last = v.places.at(-2)!, late = v.news.filter((m) => m.type === 'thanks' && m.arrives > last.turn).length // gifts that came after the last world
  if (lost && ready) return `${ready.name} had a delivery ready for Earth from world ${ready.readyAt} on, and you did not ask for it.`
  if (v.home.counts.at(-1)?.lost && v.containers > late && !v.visited.at(-1)!.given) return `You still have ${containers(v.containers)}, and you sent none from ${last.name}. One more for Earth, and one child more would sit in the class.`
  if (weak && more('worlds') === 1) return `${weak.name} was struggling. A container from your ship would have made it strong, and the new worlds would have had one star more.`
  if (lost && unused.length) return `You sent no container from ${list(unused)}. One can leave from each world, sealed or with ${N.container} ${store}, and each makes it ${steps(N.containerSteps)} better on Earth.`
  if (more('ship') <= 1) return `One crew more, and your ship would have had one star more. A new crew grows up every ${turns(N.birth)}, if there is food and a free bed.`
  if (hungry) return `People were hungry on turn ${hungry.turn}. While they are, no new crew grows up.`
  const first = v.home.counts.find((c) => c.lost)
  if (first) return `The first chair was empty on turn ${first.turn}, when it was “${N.needs[v.need].words[first.step]}” on Earth. Each flight makes it ${steps(N.worse)} worse there, and the last ${word(N.worlds - N.worseFrom + 1)} make it ${N.worseLate}. One container makes it only ${steps(N.containerSteps)} better. The rest has to come from your colonies.`
  if (more('worlds') <= 2) return 'One strong colony more, and the new worlds would have had one star more.'
  return null
}

/** The last letter, from the class. It knows who is missing, and what became of the worlds. */
export function lastLetter(v: View): string {
  const gone = lostNames(v), left = v.home.children, d = dice(v.seed, 'last letter'), one = (...x: string[]) => { const y = deal(d, x, short)[0]; return speak(y, short(y)) }
  if (v.over === 'lost') return 'Your light has not moved for days. The children say you are only resting. I have not told them.'
  const strong = v.colonies.find((c) => c.state === 'strong'), dead = v.colonies.find((c) => c.state === 'dead')
  const map = dead ? ` They asked what became of ${dead.name}. I said that I will ask you.` : strong ? ` On the map we have written ${strong.name} in green.` : ''
  if (!left) return `There is nobody in the class any more. I still come every morning, and I open the windows.${map}`
  if (!gone.length) return one(`All ${left} are here. I counted twice, and then I let them run into the yard.`, 'Every chair is taken. They have drawn your ship so often that I know each window.') + map
  if (gone.length < 6) return one(`We set out a cup for ${list(gone)} every day. The others want to know how far the edge is. I said: a little further than yesterday.`, `The class is loud again. Only where ${list(gone)} sat, they talk a little more quietly.`) + map
  return one('There is so much room in this class now. We push the tables together, and then it looks like less.', `${children(left)} still come every morning. I read the whole list out, and we wait a moment after each name.`) + map
}

// ------------------------------------------------------------------------------------------------ all rules
/** The rules, as a player reads them. They name only the start that this run has. */
export function howTo(start: Start): string {
  const star = (side: Side) => `${N.stars[side].join(', ')} ${side === 'class' ? 'children' : side === 'worlds' ? 'points' : 'crews'} for ★, ★★, ★★★`, sends = N.sends
  return `YOUR JOB
You leave Earth with a city-ship and visit ${N.worlds} worlds. The flight ends at the edge. Three sides want the same people and the same supplies, and each of them can get three stars:
- The class on Earth: ${star('class')}.
- The new worlds: ${star('worlds')}. ${SIDE.worlds.how}
- Your ship: ${star('ship')}.
- ${cap(crews(N.mustStay))} always stay${N.mustStay === 1 ? 's' : ''} aboard. If nobody is left there, the flight is over, and no side gets a star.

THE CLASS
- ${start === 'full' ? 'In every run Earth needs something else: food, medicine or room to live.' : 'Earth needs food.'} It starts at step ${N.startStep[start]} of ${N.lost.length - 1}. Each time you leave a world, it gets ${steps(N.worse)} worse, and from world ${N.worseFrom} on ${N.worseLate}. What reaches Earth makes it better again.
- Each time you land, and once more at the edge, the children are counted. Up to step ${N.lost.lastIndexOf(0)} nobody is lost. Then it is ${list(N.lost.flatMap((n, i) => (n ? [`${n} at step ${i}`] : [])))}. They do not come back.
- If you land and it is at step ${N.lost.length - 1}, Earth also takes a delivery itself, from the first colony that has not sent one. That is a hurry for them, also if it was ready.
- One container can leave from each world: for Earth, or for a struggling colony. You fill it from your storage, or you send a sealed one.
- For Earth it takes ${N.container} ${start === 'full' ? 'of what is needed there (food, energy for medicine, materials for room)' : 'food'}, and makes it ${steps(N.containerSteps)} better.
- Earth can store ${N.storedSteps} steps for later.

COLONIES
- You can leave crews on every world, for good. Air, water, soil, temperature and gravity are good for people, or a danger. Each danger kills one crew you leave. Bad air kills nobody, because your domes keep it out.
- If ${crews(2)} or more live, the colony is strong. With 1 it is struggling. Your crews live together with whoever lives there already, as one colony.
- Every colony has one delivery for Earth: ${steps(sends.struggling)} from a struggling one, ${steps(sends.strong)} from a strong one, and ${steps(sends.wanted)} from a strong one whose world has what Earth looks for.${start === 'full' ? ` Earth looks for: ${NEED.food.looks} when it needs food, ${NEED.medicine.looks} for medicine, ${NEED.room.looks} for room.` : ` Earth looks for ${NEED.food.looks}.`}
- The delivery is ready when you reach the ${nth(N.readyAfter)} world after the colony. The children are counted before you can ask for it there, so it helps from the next landing on. You can ask on any turn, also earlier, but then you hurry them: a strong colony is struggling after that, and a struggling one dies.
- A container makes a struggling colony strong, also after a hurry. It takes ${N.container} food, energy or materials, or a sealed one. But only one container leaves from each world, so Earth gets none from there.
- Nobody can join a colony that has sent its delivery, or that you have helped.
- A strong colony thanks you with ${containers(N.thanks)} after ${turns(N.thanksAfter)}, if you never had to help it.

THE SHIP
${start === 'full' ? `- Every run gives you one of three ships: ${Object.values(SHIP).join('; ')}.\n` : ''}- One crew is ${N.crewSize} people. A farm, a reactor and a workshop each need one crew. A crew that starts in a new job makes nothing on this turn, but its room uses its energy already.
- Every crew eats 1 food a turn. Rooms use ${N.uses.homes} energy each. Reactors, empty rooms and rooms without their crew use none. The engines use ${N.engine} for every ${N.perEngine} rooms, rounded up.
- Farm: ${N.farm} food. Reactor: ${N.reactor} energy. Workshop: everything you build costs ${N.workshop} less. Homes: room for ${N.room} crews, ${N.loud} less for each reactor or workshop next to them. Telescope: shows ✓ or ✕ for ${N.seen} of 5 things about each next world.
- A new crew grows up every ${N.birth} turns. The clock waits while people are hungry, or while the homes are full or dark. People who come aboard need no free bed.
- You build one thing at a time. To fill an empty room costs ${N.module} materials and ${turns(N.moduleTurns)}. A new empty room on the outside of the ship costs as many materials as the ship has rooms, and ${turns(N.hexTurns)}. Both together, as one job, cost both and take ${turns(N.moduleTurns + N.hexTurns)}. What makes building cheaper counts for each of the two. You may change a room into another kind, for the price of a new one. Only the antenna stays. The ship cannot have more than ${N.maxHull} rooms.
- The storage has ${N.hold} places for each room, empty ones too, shared by food, energy and materials.
- Too little energy: rooms go dark for a turn, the workshop first and the farms last. A dark room is of no use: nothing grows, nobody grows up, and on the next turn nothing is cheaper. Too little food: the first ${N.freeHungry} hungry turns of a run cost nobody, every later one costs a crew.
- A sealed container flies to Earth or to a colony, or you open it for ${N.container} food, energy or materials.

AT A WORLD
Every ${N.jumpMin} to ${N.jumpMax} turns you reach a world. There you can do all of this, on one turn:
- Answer its offer, from the second world on. You see from afar what the next two worlds offer. No offer comes twice, but one that you fly past can come again.
- Take supplies: ${N.loads}, and ${N.flawLoads} more for each danger of the world, also for bad air. Each is ${N.load} food, energy or materials.
- Leave people. Crews without work leave first, then the one in the workshop.
- Send your container, and ask your colonies.
- Pick one of two next worlds. You may also change your bonus once at each world. Build: everything you build costs ${N.cardBuild} less. Grow: a new crew every ${turns(N.birth - N.cardGrow)}, not every ${N.birth}. Scout: ${N.cardScout} more ✓ or ✕ of each of the two next worlds, now and at every landing, also without a telescope.

OFFERS
${Object.values(OFFER).map((x) => `- ${x.name}. ${x.yes.label}: ${x.yes.gains.map((g) => g.text).join(', ')}. ${x.no.label}: ${x.no.gains.map((g) => g.text).join(', ').replace(/^N/, 'n')}.`).join('\n')}
- Supplies in an offer are supplies of that world, before you load them.

MESSAGES
- ${start === 'full' ? `Everything that flies between you and Earth needs ${turns(N.delay)}: letters, containers and deliveries. Only what the office writes is there at once.` : `In a first campaign you are still close to Earth: letters reach you at once until world ${N.firstSlowStop - 2}. At world ${N.firstSlowStop - 1} they need ${turns(N.firstSlow)}, and from world ${N.firstFullStop - 1} on ${turns(N.delay)}. What you send to Earth needs the same time, but never less than 1 turn. What the office writes is always there at once.`}
- What reaches Earth on the turn on which you land still helps in time.
- A new colony writes after ${turns(N.colonyNews)}. So does whoever has something to say about what you did.`
}
