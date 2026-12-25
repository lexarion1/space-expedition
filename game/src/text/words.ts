/** Every sentence the player reads. The screen and the text game use the same ones. */
import { N, type Module, type Ship } from '../rules/numbers.ts'
import { STORES, type Card, type Help, type Kind, type Message, type Start, type Store } from '../rules/run.ts'
import type { Coming, OrderView, View } from '../rules/view.ts'
import { dice, shuffled, TRAITS, type Offer } from '../rules/world.ts'

/** A grade as the player reads it. The design calls them valid, good and perfect. */
export const GRADES = ['nothing', '★☆☆', '★★☆', '★★★']
export const ORDER: Record<Kind, string> = { colony: 'Found a colony', build: 'Build big', grow: 'Grow', heavy: 'Settle a heavy world' }
export const MODULE: Record<Module | 'hull', string> = { homes: 'homes', farm: 'farm', reactor: 'reactor', workshop: 'workshop', lab: 'lab', antenna: 'antenna', telescope: 'telescope', hull: 'empty room' }
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const crews = (n: number) => s(n, 'crew')
export const turns = (n: number) => s(n, 'turn')
export const rooms = (n: number) => s(n, 'room')
export const containers = (n: number) => s(n, 'container')
export const people = (n: number) => (n * N.crewSize).toLocaleString('en-US')

/** The ship of a run, in a few words. */
export const SHIP: Record<Ship, string> = {
  known: 'the usual one',
  long: `a long one: ${s(N.ships.long.layout.length - N.layout.length, 'more empty room')}, but ${crews(N.crews - N.ships.long.crews)} fewer`,
  full: `a full one: ${crews(N.ships.full.crews - N.crews)} more, but no telescope, and only ${N.ships.full.food} food`,
}
/** Said once, on the first turn. A first campaign always has the usual ship, so there is nothing to say. */
export const shipLine = (v: View) => (v.start === 'full' && v.turn === 1 ? `Your ship this time is ${SHIP[v.ship]}.` : '')

export const MODULE_NOTE: Record<Module | 'hull', string> = {
  homes: `Beds for ${crews(N.room)}, ${N.loud} less for each reactor or workshop next to it. Uses ${N.uses.homes} energy a turn.`,
  farm: `Makes ${N.farm} food a turn. Needs a crew, and ${N.uses.farm} energy a turn.`,
  reactor: `Makes ${N.reactor} energy a turn. Needs a crew. It is loud, so homes next to it lose a bed.`,
  workshop: `Everything you build costs ${N.workshop} less. A second one does not help. Needs a crew, and ${N.uses.workshop} energy a turn. Loud, like a reactor.`,
  lab: 'Not used on this flight. You can change it into something else.',
  antenna: `Carries your messages. Uses ${N.uses.antenna} energy a turn.`,
  telescope: `Shows ✓ or ✕ for ${N.seen} of 5 things about each next world. Uses ${N.uses.telescope} energy a turn. A second one does not help.`,
  hull: `${N.hold} more storage. Put something in it later. The engines need ${N.engine} energy more for every ${N.perEngine} rooms.`,
}
/** The same in two words, as on the ship, for a price card. Beds stand there as a number of their own. */
export const MODULE_GAIN: Record<Module | 'hull', string> = {
  homes: '', farm: `+${N.farm} food`, reactor: `+${N.reactor} energy`, workshop: `−${N.workshop} cost`, lab: '', antenna: '', telescope: 'sees far', hull: `+${N.hold} storage`,
}
/** What changes when a crew starts in a room, or leaves it. */
export function crewChange(m: Module, on: boolean): string {
  const a = on ? '+' : '−', b = on ? '−' : '+', gain = m === 'farm' ? `${a}${N.farm} food` : m === 'reactor' ? `${a}${N.reactor} energy` : `building costs ${N.workshop} ${on ? 'less' : 'more'}`
  return `${on ? 'from the next turn on' : 'at once'}: ${gain}${N.uses[m] ? `, ${b}${N.uses[m]} energy` : ''} a turn`
}
export const CARD: Record<Card, { name: string; note: string }> = {
  build: { name: 'Build', note: `Everything you build costs ${N.cardBuild} less` },
  grow: { name: 'Grow', note: `New crews come ${turns(N.cardGrow)} sooner` },
  scout: { name: 'Scout', note: 'Look ahead: one more ✓ or ✕ of both next worlds, now' },
}

/** What an order asks, in one line, and what each grade needs. */
export const dangers = (n: number) => (n ? s(n, 'danger') : 'no danger')
export const GOAL: Record<Kind, string> = {
  colony: `Leave ${crews(N.colonyCrews)} on one world. The fewer dangers it has, the better.`,
  build: 'Make the ship bigger.',
  grow: 'Have many crews aboard.',
  heavy: 'Leave crews on one world with ✕ gravity. The more, the better.',
}
export const NEEDS: Record<Kind, string[]> = {
  colony: [2, 1, 0].map((n) => dangers(n - 2 + N.colonyFlaws)),
  build: N.hullFor.map(rooms),
  grow: N.crewsFor.map(crews),
  heavy: N.heavyFor.map(crews),
}
/** Ostara answers these with two or three stars nearly every time: see research/starts-check.md. */
const CONTESTED: Kind[] = ['build', 'heavy']
/** One star is worth little here, and the player should know it before the claim is sent. */
export const seldom = (o: OrderView) => o.now === 1 && !o.first && CONTESTED.includes(o.kind)
export const asks = (kind: Kind) => `${GOAL[kind]} ${NEEDS[kind].map((n, i) => `${n}: ${GRADES[i + 1]}`).join(', ')}.`

const O = N.offers, later = 'Nothing changes'
/** What a world offers. far: one line on the card of the next world. yes and no: the words on the button, and what they do. */
export const OFFER: Record<Offer, { name: string; far: string; story: (order: string) => string; yes: [string, string]; no: [string, string] }> = {
  freighter: { name: 'The broken ship', far: `A broken ship: ${crews(O.freighter.crews)} or ${containers(O.freighter.containers)}`,
    story: () => `A cargo ship lies on the plain, broken in two. ${people(O.freighter.crews)} people wait next to it, and a full container. You have room for the people or for the container, not for both.`,
    yes: ['Take the people', `+${crews(O.freighter.crews)}`], no: ['Take the container', `+${containers(O.freighter.containers)}`] },
  sleepers: { name: 'The sleepers', far: `Sleepers: ${crews(O.sleepers.crews)} for you, ${O.sleepers.ostara} for Ostara`,
    story: () => `${people(O.sleepers.crews + O.sleepers.ostara)} people sleep in an old hall under the ice. Some would come with you. The others would call Ostara.`,
    yes: ['Wake them', `+${crews(O.sleepers.crews)} for you, +${O.sleepers.ostara} for Ostara`], no: ['Let them sleep', later] },
  bet: { name: 'A bet with Captain Oss', far: `A bet with Captain Oss: ${containers(O.bet.stake)}, won or lost`,
    story: (order) => `Captain Oss of Ostara has left a message here: “My claim for ‘${order}’ will reach Cradle before yours. ${containers(O.bet.stake)}?”`,
    yes: ['Take the bet', `Your claim is first: +${containers(O.bet.stake)}. His is first: −${O.bet.stake}`], no: ['No bet', later] },
  mine: { name: 'The mine', far: `A mine: ${containers(O.mine.containers)} for ${crews(O.mine.crews)}`,
    story: () => `There is good metal under the hill. ${O.mine.crews === 1 ? 'One crew' : crews(O.mine.crews)} would stay here for good, to dig.`,
    yes: ['Leave them here', `+${containers(O.mine.containers)}, −${crews(O.mine.crews)}`], no: ['Keep them aboard', later] },
  valley: { name: 'The quiet valley', far: `A quiet valley: ${crews(O.valley.crews)} for ${O.valley.loads} supplies and ${turns(O.valley.later)}`,
    story: () => 'No wind, and warm stones to sit on. Your people ask you for a few days here. There would be children.',
    yes: ['Stay for a while', `+${crews(O.valley.crews)} at once. −${O.valley.loads} supplies here, and every later world comes ${turns(O.valley.later)} later`], no: ['Fly on time', later] },
  village: { name: 'The hungry village', far: `A hungry village: ${containers(O.village.containers)} for ${O.village.loads} supplies. Your next crew comes later`,
    story: () => 'Somebody lives here already. They have no food left, and they need your doctors. They would pay.',
    yes: ['Help them', `+${containers(O.village.containers)}. −${O.village.loads} supplies here, and your next crew grows up ${turns(O.village.birth)} later`], no: ['Fly on', later] },
  settlers: { name: 'The lost settlers', far: `Lost settlers: ${containers(O.settlers.containers)} for you, ${crews(O.settlers.ostara)} for Ostara`,
    story: () => `${people(O.settlers.ostara)} people of Ostara are lost here. They pay you if you tell their captain, Oss, where they are.`,
    yes: ['Tell Captain Oss', `+${containers(O.settlers.containers)} for you, +${crews(O.settlers.ostara)} for Ostara`], no: ['Say nothing', later] },
}

/** The numbers that matter for this offer now, in one line. */
export function offerNow(v: View): string {
  const o = v.stop!.offer!, grow = v.orders.find((x) => x.kind === 'grow'), aboard = `You have ${crews(v.crews)}, and beds for ${v.beds}.`
  const star = grow?.more && !grow.mine && !grow.result ? ` “${ORDER.grow}” needs ${s(grow.more.need, 'more crew')} for ${GRADES[grow.more.grade]}.` : ''
  const hers = v.ostara ? ` Ostara had ${crews(v.ostara.crews)} on turn ${v.ostara.at}.` : ''
  switch (o.what) {
    case 'freighter': return aboard + star
    case 'sleepers': return aboard + star + hers
    case 'mine': return aboard
    case 'bet': {
      const x = v.orders.find((y) => y.kind === o.order)
      return !x ? '' : x.mine ? 'You have sent this claim.' : x.now ? 'You could send this claim now.' : x.more ? `You need ${s(x.more.need, x.kind === 'build' ? 'more room' : 'more crew')} before you can claim it.` : `You need a colony for it: ${crews(x.kind === 'heavy' ? N.heavyFor[0] : N.colonyCrews)} on one world${x.kind === 'heavy' ? ' with ✕ gravity' : ''}.`
    }
    case 'valley': return v.stop!.next && !o.answer && v.stop!.next.turn + O.valley.later >= v.last ? `Then the run would end before you land again. Now you land on turn ${v.stop!.next.turn}.` : v.stop!.next ? `You would land on the next world on turn ${v.stop!.next.turn + (o.answer === 'yes' ? 0 : O.valley.later)}${o.answer === 'yes' ? '' : `, not ${v.stop!.next.turn}`}.` : ''
    case 'village': return v.year.birthIn ? `Your next crew grows up on turn ${v.turn + v.year.birthIn}. ${o.answer === 'yes' ? '' : `Then it would be turn ${v.turn + v.year.birthIn + O.village.birth}.`}` : 'No new crew is on its way now.'
    case 'settlers': return grow?.theirs || grow?.result ? `Ostara has already sent its claim for “${ORDER.grow}”.` : `${hers} “${ORDER.grow}” starts at ${crews(N.crewsFor[0])}.`.trim()
  }
}

const LINES = {
  first: ['Slow ship, captain.', 'I claim first. You may read about it later.', 'My crew is singing. Can you hear it from there?', 'We hurry. It is a habit of ours.', 'By the time you read this, we have cut the cake.', 'Do not feel bad. Somebody has to be second.', 'I looked for you on the long scope. You were very small.', 'My engineer bet a month of coffee on you. She drinks tea now.'],
  answer: ['You fly well. I claim better.', 'Did you think I was asleep?', 'I read your claim twice. Then I sent mine.', 'Nice try. Now look at this one.', 'You woke my whole crew with that. Thank you.', 'I like you, captain. I like winning more.', 'Two can fly this road.', 'You were first. Let us see who is last.'],
  crossed: ['Has anybody claimed this yet? No? Good.', 'I hope I am the first. Tell me I am the first.', 'Sent in a hurry. My coffee is still warm.', 'This one is ours, I think.'],
  report: ['', '"Three children were born last night, all of them loud."', '"I promised my daughter a world with a beach."', '', '"Nothing to report. We are fast."', '"We passed a dead ship. We did not stop. I still think about it."', '', '"The lamps on deck two hum in B flat. Yours too?"'],
}
/** Captain Oss says one line, and never the same one twice in a run. */
function oss(seed: number, kind: keyof typeof LINES, nth: number): string {
  const list = shuffled(dice(seed, `oss ${kind}`), LINES[kind])
  return list[nth % list.length]
}

export interface Told { from: string; text: string; age: number }
/** A message in words, with its age. */
export function tell(v: View, m: Message): Told {
  const age = v.turn - m.sent
  const cradle = (text: string) => ({ from: 'Cradle', text, age }), ship = (text: string) => ({ from: 'Ship', text, age: v.turn - m.arrives })
  switch (m.type) {
    case 'order': return cradle(`Order to all companies: “${ORDER[m.kind]}”. ${asks(m.kind)}`)
    case 'first': return cradle(`Your claim for “${ORDER[m.kind]}” was the first. As agreed: ${containers(m.bonus)} for you. We decide on turn ${Math.min(v.last, m.ends)}.`)
    case 'second': return cradle(`Your claim for “${ORDER[m.kind]}” is here. Ostara's was here before it. We decide on turn ${Math.min(v.last, m.ends)}.`)
    case 'claim': {
      const kind = m.first ? 'first' : v.orders.find((o) => o.kind === m.kind)?.theirs?.answer ? 'answer' : 'crossed'
      const nth = v.news.filter((x) => x.type === 'claim' && x.arrives < m.arrives).length
      const how = { first: `, and is the first. We decide on turn ${Math.min(v.last, m.ends)}`, answer: ', as an answer to yours', crossed: '. It had not read of yours yet' }[kind]
      return { ...cradle(`Ostara claims “${ORDER[m.kind]}”${how}. Sent on turn ${m.claimed}. Captain Oss: "${oss(v.seed, kind, nth)}"`), from: 'Ostara' }
    }
    case 'report': {
      const line = oss(v.seed, 'report', v.news.filter((x) => x.type === 'report' && x.arrives < m.arrives).length)
      return { from: 'Ostara', text: `Report from turn ${m.at}: ${crews(m.crews)}, ${rooms(m.hull)}.${line ? ` Captain Oss: ${line}` : ''}`, age: v.turn - m.at }
    }
    case 'result': return cradle(m.winner === 'you' ? `“${ORDER[m.kind]}” is yours, with a ${GRADES[m.grade]} claim. As agreed: ${containers(m.prize)} for you.`
      : m.winner === 'ostara' ? `“${ORDER[m.kind]}” goes to Ostara, with a ${GRADES[m.grade]} claim.${m.yours ? ` Yours was ${GRADES[m.yours]}${m.yours === m.grade ? ', and later' : ''}.` : ''}` : `Nobody claimed “${ORDER[m.kind]}”.`)
    case 'colony': {
      const how = m.alive === m.left ? 'all' : m.alive ? 'some' : 'none', list = shuffled(dice(v.seed, `letters ${how}`), LETTERS[how])
      const nth = v.news.filter((x) => x.type === 'colony' && x.arrives < m.arrives).length
      return { from: m.name, text: `${how === 'all' ? `You left ${crews(m.left)} here, and everybody lives.` : how === 'some' ? `You left ${crews(m.left)} here. ${m.alive} ${m.alive === 1 ? 'is' : 'are'} alive.` : `You left ${crews(m.left)} here. Nobody answers any more.`} ${list[nth % list.length]}`, age }
    }
    case 'bet': return cradle(m.won ? `Your claim for “${ORDER[m.kind]}” was here before Ostara's, so you win the bet. Captain Oss pays: ${containers(m.stake)} for you.` : `Ostara's claim for “${ORDER[m.kind]}” was here before yours, so you lose the bet: ${containers(m.stake)} less for you.`)
    case 'slower': return cradle(`From here on, our words need ${turns(m.delay)} to reach you.`)
    case 'ready': return ship(m.what === 'hull' ? 'A new room is ready. It is empty.' : `The ${m.what} ${m.what === 'homes' ? 'are' : 'is'} ready.${m.staffed ? ' A crew starts there, and it works from the next turn on.' : ['farm', 'reactor', 'workshop'].includes(m.what) ? ' It has no crew.' : ''}`)
    case 'born': return ship(`A new crew has grown up. You have ${m.crews} now.`)
    case 'hungry': return ship(m.died ? 'The food is gone, and a crew has died.' : `The food is gone. ${m.free ? 'After one more hungry turn people start to die.' : 'On the next hungry turn people will die.'}`)
    case 'dark': return ship(`Not enough energy. Dark last turn: ${m.modules.join(', ')}.`)
  }
}

export function comingText(c: Coming): string {
  switch (c.what) {
    case 'job': return c.module === 'hull' ? 'a new room' : `the ${c.module}`
    case 'born': return 'a new crew'
    case 'stop': return c.name ? `you reach ${c.name}` : 'the next stop'
    case 'arrives': return `your claim for “${ORDER[c.kind!]}” reaches Cradle`
    case 'answer': return `Cradle's answer about “${ORDER[c.kind!]}”`
    case 'result': return `you hear who wins “${ORDER[c.kind!]}”`
    case 'last': return 'the last turn: Cradle decides everything'
  }
}

/** "Claim now or wait" in a few short lines. */
export function choice(v: View, o: OrderView): string[] {
  if (o.result) return [o.result.winner === 'you' ? `You won it with a ${GRADES[o.result.grade]} claim: ${containers(o.result.prize)}.` : o.result.winner ? `Ostara won it with a ${GRADES[o.result.grade]} claim.` : 'Nobody claimed it.']
  const out = []
  if (v.bet?.kind === o.kind && v.bet.won === null) out.push(`You bet ${containers(v.bet.stake)} that your claim is the first.`)
  if (o.first) out.push(o.first.who === 'you' ? `You were first. Decided on turn ${o.ends}.` : `Ostara was first: its claim reached Cradle on turn ${o.first.turn}. Decided on turn ${o.ends}.`)
  if (o.mine) {
    out.push(`You sent a ${GRADES[o.mine.grade]} claim on turn ${o.mine.sent}${o.mine.arrives > v.turn ? `. It arrives on turn ${o.mine.arrives}` : ''}.`)
    if (o.theirs) out.push('Ostara has sent one too. You do not hear how good it is.')
    return out
  }
  if (o.problem && !o.problem.startsWith('You have nothing')) return [...out, o.problem]
  const have = o.kind === 'build' ? rooms(v.hexes.length) : o.kind === 'grow' ? crews(v.crews) : o.now ? 'your best colony' : o.kind === 'heavy' ? 'no colony with ✕ gravity yet' : 'no colony yet'
  out.push(`Now: ${GRADES[o.now]} (${have})${o.now ? `, worth ${containers(N.prize[o.now])} if you win` : ''}.`)
  if (o.more) out.push(`For ${GRADES[o.more.grade]} you need ${s(o.more.need, o.kind === 'build' ? 'more room' : 'more crew')}.`)
  if (!o.first) out.push(`Being first brings ${containers(o.now ? o.bonus : N.first)} more.${o.bonusAt && o.bonusAt.turn <= o.lastToSend ? ` From turn ${o.bonusAt.turn} on it brings ${o.bonusAt.bonus}, but only for ★★☆ or better.` : ''}`)
  const why = o.lastToSend < v.last - 1 ? ' A later one arrives after the decision.' : ''
  out.push(o.lastToSend === v.turn ? 'This is the last turn to send it.' : `Last turn to send: ${o.lastToSend}.${why}`)
  if (o.now) out.push('You send one claim for each order, and it cannot grow later.')
  return out
}

/** "Claim now or wait?" on the screen, in three short lines: what you get now, what waiting may bring, and how long you can. */
export function nowOrWait(v: View, o: OrderView): [string, string][] {
  const good = GRADES[2], rise = !o.first && o.bonusAt && o.bonusAt.turn <= o.lastToSend ? o.bonusAt : null
  const now = o.first ? (o.now > 1 ? `${GRADES[o.now]} beats a weaker claim. Nobody tells you how good Ostara’s is.` : `Ostara was first, so only ${good} or more can win.`)
    : o.now ? `if your claim is the first, it brings ${containers(o.bonus)} at once.${seldom(o) ? ' One star seldom wins this order.' : ''}` : 'you have nothing to claim yet.'
  const later = [
    o.more ? `${s(o.more.need, o.kind === 'build' ? 'more room' : 'more crew')} for ${GRADES[o.more.grade]}` : o.kind === 'colony' && o.now < 3 ? 'fewer dangers for more stars' : o.kind === 'heavy' && o.now < 3 ? 'more crews on one world for more stars' : '',
    rise ? `from turn ${rise.turn} on being first brings ${rise.bonus}${o.now > 1 ? '' : `, with ${good} or more`}` : '',
  ].filter(Boolean).join(', and ')
  return [['Now:', now], ...(later ? [[o.first ? 'Later:' : 'Later, if Ostara is not faster:', `${later}.`] as [string, string]] : []), o.lastToSend === v.turn ? ['This is the last turn to send it.', ''] : [`Send it by turn ${o.lastToSend}.`, 'After that it comes too late.']]
}

/** What Cradle has not decided yet, and who has sent a claim there, as far as you know. */
export const toCome = (v: View) => v.orders.filter((o) => !o.result).map((o) => `“${ORDER[o.kind]}” (${o.mine ? (o.theirs ? 'two claims' : 'only yours') : o.theirs ? 'only Ostara’s' : 'no claim'})`)
/** An order for which Ostara was first, and which you cannot win yet. The one that ends first. It says what is missing for two stars, because one star can only be equal, and then the first claim wins. */
export function risk(v: View): string {
  const o = v.orders.filter((x) => x.first?.who === 'ostara' && !x.mine && !x.result && x.now < 2 && x.lastToSend >= v.turn).sort((a, b) => a.lastToSend - b.lastToSend)[0]
  if (!o) return ''
  const need = o.kind === 'colony' ? `${crews(N.colonyCrews)} on a world with at most ${N.colonyFlaws - 1} ✕` : o.kind === 'heavy' ? `${crews(N.heavyFor[1])} on a world with ✕ gravity` : s((o.kind === 'build' ? N.hullFor : N.crewsFor)[1] - (o.kind === 'build' ? v.hexes.length : v.crews), o.kind === 'build' ? 'more room' : 'more crew')
  return `“${ORDER[o.kind]}”: Ostara was first. To win it you need ${GRADES[2]}: ${need}, by turn ${o.lastToSend}.`
}

/** What you see through the window. Each danger and each good thing has its own words. */
const SIGHTS: Record<string, { bad: string[]; good: string[] }> = {
  air: { bad: ['The sky is green, and nobody should breathe it.', 'The wind smells of matches.', 'Yellow fog lies in the valleys.'], good: ['The air is thin and sweet.', 'It smells of rain down there.', 'You could open a window here.'] },
  water: { bad: ['The sea is the color of rust.', 'The rivers are dry. Only their beds are left.', 'Every lake has a white crust of salt.'], good: ['It rains every evening.', 'There are lakes, and they are full of sky.', 'A river runs right past the landing place.'] },
  soil: { bad: ['Nothing grows. The ground is glass.', 'The sand moves at night.', 'The soil kills every seed you plant.'], good: ['The soil is black and soft.', 'Something like grass covers the hills.', 'Moss grows on every stone.'] },
  temperature: { bad: ['At noon the stones crack.', 'The night lasts nine days, and it is cold.', 'Even the shadows are hot.'], good: ['It is a mild morning, almost everywhere.', 'The nights are warm.', 'There is a real spring here.'] },
  gravity: { bad: ['Everybody walks as if they carry a friend.', 'A dropped cup falls like a hammer.', 'The old people cannot stand up here.'], good: ['Your steps feel light.', 'The children jump higher than they are tall.', 'It pulls just like home.'] },
}
/** Somebody has made these worlds ready: see design/voices.md. */
const PERFECT = ['The soil is already in rows. Somebody was here before you, and left it ready.', 'Straight paths lead over the hills, and nobody has ever walked on them.', 'The wells are clean, and every one has a lid. No house stands near them.']
/** The world where you are, through the window. It looks back at the worlds before it, so that no sentence comes twice in a run, also when two worlds are alike. */
export function sight(v: View): string {
  const used = new Set<string>()
  let text = ''
  for (const [i, w] of v.stops.entries()) {
    const d = dice(v.seed, `sight ${i + 1} ${w.name}`), say = (list: string[]) => { const x = list.find((y) => !used.has(y)); if (x) used.add(x); return x }
    const lines = (how: 'bad' | 'good') => shuffled(d, TRAITS.filter((_, n) => w.traits[n] === (how === 'bad'))).flatMap((t) => shuffled(d, SIGHTS[t][how]))
    const bad = lines('bad'), good = lines('good')
    text = (!bad.length && say(PERFECT)) || [say(bad), say(good)].filter(Boolean).join(' ')
  }
  return text
}
const LETTERS = {
  all: ['They named the first street after your ship.', 'The first child was born on the third day.', '"We can see your light at night. Then we could not."', 'They already argue about the name of the river.', '"Tell the farm crew that the seeds have come up."'],
  some: ['They planted a tree for each of them.', '"We did not know the names of the stars, so we used theirs."', '"It is hard here. We stay."', 'They asked you not to turn back.'],
  none: ['The last message was a list of names.', 'Their lamp still sends its light, every nine seconds.'],
}

/** A world in one line, for the choice you have to make. */
export function worldLine(v: View): string {
  const bad = TRAITS.filter((_, i) => v.stop!.world.traits[i]), deadly = bad.filter((t) => t !== 'air').length
  if (!bad.length) return 'No dangers at all. Everybody you leave here lives.'
  const air = bad.includes('air') ? (deadly ? ' Your domes keep the bad air out, so it does not count.' : ' But your domes keep the bad air out.') : ''
  return `Dangerous: ${bad.join(', ')}.${air} ${deadly ? `${deadly} of the crews you leave here would die.` : 'Everybody you leave here lives.'}`
}

/** What offers brought, for the end of a run. */
function offersIn(v: View): string[] {
  const n = v.gifts.reduce((sum, g) => sum + g.containers, 0), b = v.bet, first = b && v.orders.find((o) => o.kind === b.kind)
  return [
    ...(n ? [`Offers: ${v.gifts.map((g) => `${OFFER[g.offer].name.toLowerCase()} brought you ${containers(g.containers)}`).join(', ')}.`] : []),
    ...(b ? [`Your bet on “${ORDER[b.kind]}”: ${b.won === null ? 'nobody claimed it, so nobody won' : `${b.won ? 'you were' : 'Ostara was'} first${first?.first ? ` on turn ${first.first.turn}` : ''}. ${b.won ? '+' : '−'}${containers(b.stake)}`}.`] : []),
  ]
}
/** Crews that you gave to Ostara, and what they did for one of its claims. Only the end of a run tells it. */
export function helpLine(h: Help): string {
  const gave = `You gave Ostara ${crews(h.given)}.`, name = `“${ORDER[h.kind]}”`
  if (h.kind === 'colony') return `${gave} Without them it could not have left people on a world on turn ${h.turn}, and claimed ${name} with ${GRADES[h.grade]}.`
  return `${gave} So it had ${h.crews} on turn ${h.turn}, and claimed ${name} with ${GRADES[h.grade]}. Without them: ${h.alone}, ${h.without ? `only ${GRADES[h.without]}` : 'and not one star'}.`
}
/** What really happened, for the end of a run. Only now the player hears how close it was. */
export function review(v: View): string[] {
  return [...ordersIn(v), ...offersIn(v), ...v.helped.map(helpLine)]
}
function ordersIn(v: View): string[] {
  return v.orders.map((o) => {
    const r = o.result!, name = `“${ORDER[o.kind]}”`
    const you = o.mine ? `You sent a ${GRADES[o.mine.grade]} claim on turn ${o.mine.sent}` : 'You never claimed it'
    const them = o.theirs ? `Ostara sent a ${GRADES[r.theirs] === 'nothing' ? 'late' : GRADES[r.theirs]} one on turn ${o.theirs.claimed}` : 'Ostara never claimed it'
    const why = !r.winner ? 'Nobody won it.' : r.winner === 'you' ? (r.theirs === r.yours ? 'Equally good, and yours was first.' : 'Yours was the best.') : !o.mine ? 'So it won.' : r.yours === r.theirs ? 'Equally good, but Ostara was first.' : 'Its claim was better.'
    const first = o.first && r.theirs !== r.yours ? ` ${o.first.who === 'you' ? 'You were' : 'Ostara was'} first.` : ''
    return `${name}: ${you}. ${them}. ${why}${first}`
  })
}

/** One thing to do differently next time. It names only what really happened in this run, and null if nothing stands out. */
export function nextTime(v: View): string | null {
  const hungry = v.log.find((l) => l.hungry)
  if (v.over === 'lost') return hungry ? `The food ran out on turn ${hungry.turn}. A farm needs ${turns(N.moduleTurns)} to build and a free crew, so start one well before that.` : 'Keep at least one crew aboard.'
  const steps = (kind: Kind) => (kind === 'build' ? N.hullFor : kind === 'heavy' ? N.heavyFor : N.crewsFor), need = (kind: Kind, grade: number) => (kind === 'build' ? rooms : crews)(steps(kind)[grade - 1])
  /** The first turn on which you had enough for this grade. The log is written at the end of a turn: a crew that grew up then was there on the next one. */
  const had = (kind: Kind, grade: number) => {
    const l = kind === 'colony' || kind === 'heavy' ? undefined : v.log.find((x) => (kind === 'build' ? x.hull : x.crews) >= steps(kind)[grade - 1])
    return l ? l.turn + (kind === 'grow' ? 1 : 0) : 99
  }
  const hints: [number, string][] = []
  for (const o of v.orders) {
    const r = o.result!, name = `“${ORDER[o.kind]}”`, sent = o.mine?.sent ?? 99, one = had(o.kind, 1), until = (o.ends ?? v.last) - N.delay // sent by then, a claim was there in time
    const better = [3, 2].find((g) => g > r.theirs && g > r.yours && had(o.kind, g) <= until), first = o.first?.who === 'ostara' ? o.first.turn - N.delay : 0 // before this turn, yours would have been the first
    if (r.winner === 'you') continue
    if (!r.winner) hints.push(one <= until ? [0, `Nobody claimed ${name}. You had ${need(o.kind, 1)} on turn ${one}: enough for ${GRADES[1]}, and nobody was against you.`] : [4, `Nobody claimed ${name}. ${GRADES[1]} would have been enough.`])
    else if (one < first && one < sent) hints.push([1, `Ostara was first for ${name}. You had ${need(o.kind, 1)} on turn ${one}, and a claim from that turn would have been there before.`])
    else if (better) hints.push([2, `Ostara won ${name} with ${GRADES[r.theirs]}. On turn ${had(o.kind, better)} you had ${need(o.kind, better)}: enough for ${GRADES[better]}, and still in time.`])
    else if (r.yours === r.theirs) hints.push([3, `You and Ostara both had ${GRADES[r.yours]} for ${name}, and of two equal claims the first one wins.`])
    else if (o.kind !== 'colony') hints.push([4, `Ostara won ${name} with ${GRADES[r.theirs]}. That needs ${need(o.kind, r.theirs)}${o.kind === 'heavy' ? ' on one world with ✕ gravity' : ''}.`])
  }
  return hints.sort((a, b) => a[0] - b[0])[0]?.[1] ?? (hungry ? `People were hungry on turn ${hungry.turn}. While they are, no new crew grows up.` : null)
}

/** How long food or energy lasts, in a few words. */
export function lasts(v: View, what: 'food' | 'energy'): string {
  const at = v.short[what]
  return at === null ? '' : at === v.turn ? 'not enough for this turn' : at === v.turn + 1 ? 'runs out next turn' : `runs out on turn ${at}`
}
/** Why no new crew is on its way, if none is. */
export const noBirth = (v: View) => (v.crews >= v.beds ? 'The homes are full: no new crew grows up' : v.short.food === v.turn ? 'People are hungry: no new crew grows up' : '')
/** Where the energy goes, because nobody can see it from the ship alone. */
export const energyUse = (v: View) => `${v.year.made.energy} made, ${v.year.used.modules} for modules, ${v.year.used.engines} for the engines`
export const foodUse = (v: View) => `${v.year.made.food} made, ${v.year.used.people} eaten`

export const STORE_NOTE: Record<Store, string> = { food: 'feeds one crew a turn', energy: 'runs modules and engines', materials: 'builds' }
export const storeNames = STORES

/** The rules, as a player reads them. They name only the start that this run has. */
export function howTo(start: Start): string {
  return `YOU COMMAND A CITY-SHIP
You fly away from Cradle, the core planet. Another company, Ostara Life, flies elsewhere and races you for Cradle's orders.
A run has ${N.last} turns. Who has won more containers when turn ${N.last} begins wins the run. So turn ${N.last - 1} is the last one on which you act.

THE SHIP
${start === 'full' ? `- Every run gives you one of three ships: ${Object.values(SHIP).join('; ')}. Ostara always has the usual one.\n` : ''}- One crew is ${N.crewSize} people. A farm, a reactor and a workshop each need one crew. A crew makes nothing on its first turn in a new job.
- Every crew eats 1 food a turn. Rooms use 1 energy each. Reactors, empty rooms and rooms without their crew use none. The engines use ${N.engine} for every ${N.perEngine} rooms, rounded up.
- Farm: ${N.farm} food. Reactor: ${N.reactor} energy. Workshop: everything you build costs ${N.workshop} less. Homes: room for ${N.room} crews, ${N.loud} less for each reactor or workshop next to them. Telescope: shows ✓ or ✕ for ${N.seen} of 5 things about each next world.
- A new crew grows up every ${N.birth} turns. The clock waits while people are hungry, or while the homes are full or dark.
- The antenna carries your messages. The lab is not used on this flight: you can change it into something else. Neither needs a crew.
- You build one thing at a time. To fill an empty room costs ${N.module} materials and ${turns(N.moduleTurns)}. A new empty room at the edge of the ship costs as many materials as the ship has rooms, and ${turns(N.hexTurns)}. Both together, as one job, cost both and take ${turns(N.moduleTurns + N.hexTurns)}. You may change a room into another kind, for the price of a new one.
- The storage has ${N.hold} places for each room, empty ones too, shared by food, energy and materials.
- Too little energy: rooms go dark for a turn, the workshop first and the farms last. Too little food: the first ${N.freeHungry} hungry turns of a run cost nobody, every later one costs a crew.

STOPS
Every ${N.jumpMin} to ${N.jumpMax} turns you reach a world. There you can do all of this, on one turn:
- Take supplies: ${N.loads}, and ${N.flawLoads} more for each danger of the world. Bad air brings one too. Each is ${N.load} food, energy or materials.
- Leave people for good, from the second stop on. Air, water, soil, temperature and gravity are good for people, or a danger. Each danger kills one crew you leave. Bad air kills nobody, because your domes keep it out. Crews without work leave first, then the one in the workshop.
- Pick one bonus for the next flight: Build (${N.cardBuild} less for everything you build), Grow (crews come ${turns(N.cardGrow)} sooner) or Scout (see one more ✓ or ✕ of both next worlds, now).
- Pick one of two routes. Each leads to one world.

OFFERS
- From the second stop on, a world makes you one offer with a price. Say yes or no before you fly on. No offer comes twice in a run.
- You see from afar what the next two worlds offer, also without a telescope.
${Object.values(OFFER).map((x) => `- ${x.name}. ${x.yes[0]}: ${x.yes[1]}. ${x.no[0]}: ${x.no[1][0].toLowerCase()}${x.no[1].slice(1)}.`).join('\n')}
- Not on worlds that you reach late: ${Object.entries(O).flatMap(([k, x]) => ('until' in x ? [`${OFFER[k as Offer].name.toLowerCase()} after turn ${x.until}`] : [])).join(', ')}. The valley also needs a free bed.
- A bet is decided when the first claim for that order reaches Cradle. If you lose, containers are taken off your count, but not out of your storage.
- A container from an offer counts at once, like one that you win.

ORDERS
- ${start === 'full' ? 'There are four, and every run has three of them. Two are open from the start.' : 'There are three. Two are open from the start: “Found a colony”, and either “Build big” or “Grow”.'} Cradle sends the third when the first claim for any order reaches it.
${(['colony', 'build', 'grow', ...(start === 'full' ? ['heavy'] : [])] as Kind[]).map((k) => `- ${ORDER[k]}: ${asks(k)}`).join('\n')}
- A claim is a message to Cradle: we have done it. You get one for each order. It counts what is true when you send it. A colony still counts if you claim it later.${start === 'full' ? ` One colony counts for one order. For “${ORDER.heavy}” it counts how many crews you left, not how many live.` : ''}
- The first claim to reach Cradle starts a ${N.countdown}-turn countdown. Until it ends, the other company can still send a better claim. The best claim wins. If both are equal, the earlier one wins. If both arrive on the same turn, yours counts as first.
- Winning brings ${N.prize[1]} container for ★☆☆, ${N.prize[2]} for ★★☆ and ${N.prize[3]} for ★★★.
- Being first brings ${N.first} container, also if you lose the order later. For ★★☆ or better it is 1 more for every ${N.rise} turns the order was open, at most ${N.riseMax} more.
- If nobody is left aboard, you have lost the run, whatever you won before.
- A container holds ${N.container} food, energy or materials. Open it when you like. Opened or not, it counts at the end.
- On turn ${N.last} every open order is decided with the claims that have reached Cradle.
- As soon as you can do no more for your orders, you may jump to the end and see who won. That is so when you have claimed each of them, or it is decided, or it is too late for you. After that no new offers come.

MESSAGES
- Orders, news and rewards travel to you, and your claims travel to Cradle. ${start === 'full' ? `Each of them needs ${turns(N.delay)}, one way.` : `This is your first campaign, so you are still close: news from Cradle reaches you at once until stop ${N.firstSlowStop}. There it needs ${turns(N.firstSlow)}, and from stop ${N.firstFullStop} on ${turns(N.delay)}. Your claims need as long, but never less than 1 turn.`}
- Ostara is far away: its reports and claims always need ${turns(N.delay)} to Cradle, and then the way from Cradle to you.
- So all news is old news. You hear that Ostara claimed an order, but not how good its claim is. That is why the score says "at least": being first pays at once, and it pays more for a better claim.

OSTARA
- It starts with ${N.crews} crews and ${N.layout.length} rooms. It gains a crew every ${N.rivalCrewEvery} turns and a room every ${N.rivalHexEvery}, or every ${N.rivalHexSoon} while it still wants to claim “${ORDER.build}”. You do not know on which turn it began to count.
- A colony costs it ${N.colonyCrews} crews${start === 'full' ? `. For “${ORDER.heavy}” it leaves ${N.heavyFor[0]}, ${N.heavyFor[1]} or ${N.heavyFor[2]}, as many as it can spare` : ''}. It always keeps ${N.rivalKeeps} aboard.
- It decides only at its own stops, every ${N.jumpMin} to ${N.jumpMax} turns, and claims nothing at the first one. Each time it reports its crews and rooms, except when it sends a claim.
- At first it waits for ★★★. About every ${N.patience} turns, sometimes ${N.whim} more or less, it accepts one star less. Once it has read that you were first, it answers only with ★★☆ or better, and at its last chance with anything.
- Bad air kills none of its people either.`
}
