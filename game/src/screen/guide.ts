/** The guide of a first campaign. It points at one thing at a time and goes on when the player has done it. It changes no rule. */
import { N } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { crews, lasts, steps, turns } from '../text/words.ts'
import { leaves, type Step } from './panels.ts'
import type { Session } from './session.ts'

/** These worlds teach well: the first two look different, one is kind to people and the other is what Earth looks for, and nobody who thinks about it is wrong. The offers after them are easy to understand, and all flights but the last are short. */
export const GUIDED = 2006169

/** rim: the places around the ship where it could grow. */
export type Hidden = 'home' | 'news' | 'sides' | 'steps' | 'more' | 'storage' | 'rim'
export const HIDDEN: Hidden[] = ['home', 'news', 'sides', 'steps', 'more', 'storage', 'rim']
/** step: the question that is open. */
interface State { s: Session; v: View; menu: string | null; step: Step | null }
export interface Tip {
  id: string
  /** The question that it is about. In the first stop the note opens it. Later the note waits until the player gets there. */
  step?: Step
  /** What it points at, as a CSS selector. The first one that is on the page counts. */
  at: (c: State) => string[]
  text: (c: State) => string
  /** Words on the button. Without one, the tip waits until the player has done it. */
  next?: string
  done?: (c: State) => boolean
  when?: (c: State) => boolean
  /** Parts of the page that stay hidden until later. */
  hide?: Hidden[]
}

const body = (step: Step | 'menu') => `#body[data-for="${step}"]`
const early: Hidden[] = ['news', 'more', 'storage', 'rim']

const FIRST: Tip[] = [
  { id: 'class', at: () => ['#home'], next: 'Next', hide: ['sides', 'steps', ...early],
    text: ({ v }) => `<b>This is the class that you leave behind: ${N.children} children.</b> Earth needs food. Each time you leave a world, it gets ${steps(N.worse)} worse on Earth: that is ${N.worse === 2 ? 'two boxes' : 'so many boxes'} to the right. If it is in a red box when you land, children are lost. The white dot shows how it is now${v.home.ahead.step > v.home.step ? ', and the yellow mark how it will be when you land' : '. A yellow mark will show how it is when you land'}.` },
  { id: 'sides', at: () => ['#top .sides'], next: 'Next', hide: ['steps', ...early],
    text: () => `<b>Three sides want what you have:</b> the class, the new worlds that you settle, and your own ship. Each can get three stars: for ${N.stars.class[2]} children, for ${N.stars.worlds[2]} points on new worlds, and for ${N.stars.ship[2]} crews aboard. You cannot give everything to all of them, so you choose.` },
  { id: 'ship', at: () => ['#ship'], next: 'Next', hide: ['steps', ...early],
    text: ({ v }) => `<b>This is your ship.</b> ${v.crews} crews live here, and each crew is ${N.crewSize} people. Farms and reactors with a crew make food and energy on every turn. But your people eat more than the farms make: <b>food ${lasts(v, 'food') || 'is short'}.</b> Let us fix that.` },
  { id: 'take', step: 'load', at: () => [body('load'), '#step-load'], hide: early, done: ({ v }) => v.low.food >= 0 || !v.stop?.loads,
    text: ({ v }) => { const n = Math.ceil(-v.low.food / N.load); return `Earth gives you supplies for the way. <b>Press “+${N.load} food”${n > 1 ? (n === 2 ? ' twice' : ` ${n} times`) : ''}.</b>` } },
  { id: 'plus', at: ({ v }) => v.hexes.filter((h) => !h.module && !h.job).map((h) => `[data-hex="${h.q},${h.r}"]`), hide: early, done: ({ v, menu }) => !!menu || v.hexes.some((h) => h.job),
    text: ({ v }) => `${v.low.food < 0 ? 'You have taken all supplies, and food is still short. One more farm helps.' : 'That is enough until you land. One more farm helps for longer.'} This room is empty: <b>click it.</b>` },
  { id: 'farm', at: () => [`${body('menu')} [data-do$=" farm"]`, body('menu')], hide: early, done: ({ v }) => v.hexes.some((h) => h.job) || !!v.extra,
    text: () => 'Here you see what each room does, and what it costs. <b>Build a farm.</b> A free crew starts there by itself.' },
  { id: 'rest', step: 'load', at: () => [body('load'), '#step-load'], hide: ['news', 'more'], done: ({ v }) => !v.stop?.loads || v.stored >= v.capacity,
    text: () => 'Now fill the storage. Energy runs the rooms, and materials build new ones. <b>Take what you like, or let “Pack for me” do it.</b>' },
  { id: 'world', step: 'next', at: () => [body('next'), '#step-next'], hide: ['news'], done: ({ v }) => v.stop?.route !== null,
    text: () => 'Where to? Five things count on every world. ✓ is good for people. ✕ is a danger, and each one kills a crew that you leave there. Only bad air does not: your domes keep it out. ? means that your telescope cannot see it yet. <b>Pick one.</b>' },
  { id: 'fly', at: () => ['#fly'], hide: ['news'], done: ({ v }) => v.turn > 1,
    text: () => '<b>Off you go.</b> Turns pass by themselves, and the flight stops when there is something for you to do. From here on I only speak up when something is new.' },
]

const fresh = (c: State, ...types: View['news'][number]['type'][]) => c.v.news.some((m) => m.arrives > c.s.since && types.includes(m.type))
const colony = (v: View, ok: (c: View['colonies'][number]) => boolean) => v.colonies.find(ok)
/** Each of these comes once, when it fits, the most important first. `when` ends as soon as the player has done it, so no note explains what is over. */
const LATER: Tip[] = [
  { id: 'offer', step: 'offer', at: () => [body('offer'), '#step-offer'], next: 'I decide', when: ({ v }) => !!v.stop?.offer?.asks,
    text: () => '<b>This world makes you an offer.</b> The small pictures show who gains and who pays: the class, the new worlds, or your ship. From here on each world has an offer, and you see from afar what the next two have.' },
  { id: 'hungry', at: () => ['#store-food'], next: 'I see', when: ({ v }) => v.short.food !== null && v.short.food <= v.turn + 1 && !v.stop,
    text: ({ v }) => `<b>The food ends.</b> ${v.log.some((l) => l.hungry) ? `Only the first ${N.freeHungry} hungry turns of a run cost nobody. Every later one kills a crew.` : `The first ${N.freeHungry} hungry turns cost nobody, but later ones kill a crew each.`} More farms help${v.flight?.world ? ', and more food from the next world' : ''}.` },
  { id: 'stay', step: 'stay', at: () => [body('stay'), '#step-stay'], next: 'I decide', when: ({ v }) => !!v.stop?.number && !v.colonies.length && v.stop.deadly <= 1 && v.crews > v.stop.deadly + 2 + N.mustStay,
    text: ({ v }) => `<b>Here you can leave people, for good.</b> If ${crews(2)} live, the colony is strong: ${N.points[0]} points for the new worlds${v.stop!.number + N.readyAfter <= N.worlds ? ', and one big delivery for Earth later' : '. For Earth it is late: they can only send something in a hurry'}. ${v.stop!.deadly ? `On this world ${crews(v.stop!.deadly)} would die, so you have to leave ${v.stop!.deadly + 2}.` : 'This world is kind, and nobody would die.'} But they stop working for you.` },
  { id: 'home', step: 'home', at: () => [body('home'), '#step-home'], next: 'I decide', when: ({ v }) => !!v.stop && !v.stop.send.given && (!v.stop.send.hold || !v.stop.send.container) && !v.home.flying.length,
    text: ({ v }) => `<b>One container can leave from each world.</b> For Earth it makes it ${steps(N.containerSteps)} better, and the next flight makes it ${steps(v.home.worse.now)} worse. So it helps, but it is not enough: the rest has to come from people you leave on other worlds. And its ${N.container} food is missing on your ship.` },
  { id: 'letter', at: () => ['#news .fresh.from-world', '#news'], next: 'I see', when: (c) => fresh(c, 'colony') && !!colony(c.v, (x) => x.state !== 'dead' && x.readyAt !== null && !x.sent),
    text: ({ v }) => { const c = colony(v, (x) => x.state !== 'dead' && x.readyAt !== null && !x.sent)!; return `<b>The people you left have written.</b> They have one ${c.state === 'strong' ? 'big ' : ''}delivery for Earth. It is ready at world ${c.readyAt}, and then it does not hurt them. If the class cannot wait that long, you can hurry them on any turn. But ${c.state === 'strong' ? `then they struggle, and that is ${N.points[0] - N.points[1] === 1 ? 'one point' : `${N.points[0] - N.points[1]} points`} less for the new worlds` : 'that would be their end'}.` } },
  { id: 'ask', step: 'home', at: ({ v }) => [`#colony-${colony(v, (x) => !x.ask.problem && !x.ask.hurried)?.id}`, '#step-home'], next: 'I decide', when: ({ v }) => !!colony(v, (x) => !x.ask.problem && !x.ask.hurried),
    text: ({ v }) => `<b>${colony(v, (x) => !x.ask.problem && !x.ask.hurried)!.name} is ready.</b> Their delivery does not hurt them now. You can ask for it at any time, but it needs some turns to reach Earth.` },
  { id: 'lost', at: () => ['#home'], next: 'I see', when: (c) => fresh(c, 'home') && c.v.home.children < N.children,
    text: ({ v }) => `<b>Chairs stay empty from now on.</b> Children are counted each time you land. At “${N.needs[v.need].words[N.lost.lastIndexOf(0)]}” nobody is lost, so everything that reaches Earth in time counts: a container, or a delivery from your people.` },
  { id: 'gift', at: () => ['#store-hold'], next: 'Got it', when: ({ v }) => v.containers > 0,
    text: ({ v }) => `<b>You have a sealed container, and it is yours.</b> You can ${leaves(v) ? `send it to Earth or to a colony from ${leaves(v)}, or ` : ''}open it on any turn for ${N.container} food, energy or materials.` },
  { id: 'weak', step: 'home', at: ({ v }) => [`#colony-${colony(v, (x) => !x.help)?.id}`, '#step-home'], next: 'I decide', when: ({ v }) => !!colony(v, (x) => !x.help),
    text: ({ v }) => `<b>${colony(v, (x) => !x.help)!.name} is struggling.</b> The container of this world would make them strong, and that is ${N.points[0] - N.points[1] === 1 ? 'one point' : `${N.points[0] - N.points[1]} points`} more for the new worlds. But only one leaves from each world: then Earth gets none from here.` },
  { id: 'faster', at: () => ['#home'], next: 'I see', when: (c) => fresh(c, 'faster'),
    text: ({ v }) => `<b>It gets worse faster on Earth now:</b> ${steps(v.home.worse.now)} with each flight that is left. If you have kept a container or a delivery for later, this is later.` },
  { id: 'full', at: () => ['#store-crews'], next: 'Got it', when: ({ v }) => v.crews >= v.beds,
    text: () => '<b>Your homes are full,</b> so no new crew grows up. Build more homes, but not next to a reactor or a workshop: they are loud, and each one takes away a bed.' },
  { id: 'build', at: () => ['#ship'], next: 'Got it', when: ({ v, s }) => v.turn > 1 && s.can.build && !hasBuilt(s),
    text: () => 'Your people are free to build. <b>Every + is a place where you can build.</b> An empty room is cheap to fill. A new one outside costs more. The bigger the ship is, the more it costs. More homes and more food mean more crews, and crews are the stars of your ship.' },
  { id: 'slow', at: () => ['#news .fresh.from-ship', '#news'], next: 'I see', when: (c) => fresh(c, 'slower'),
    text: ({ v }) => `<b>Earth is far away now.</b> Letters need ${turns(v.delay)} to reach you, and what you send to Earth needs the same time. So the class you read about is always the class of ${turns(v.delay)} ago.` },
]

/** Has the player built something after the first stop? Then they know how. */
const hasBuilt = (s: Session) => { const { commands } = s.saved; return commands.slice(commands.indexOf('end')).some((c) => c.startsWith('build')) }
const MOST = 3 // notes on one turn. The others wait for the next one

export class Guide {
  #at = 0
  #seen = new Set<string>()
  #now: Tip | null = null // the one of LATER that stands on the screen
  #turn = 0
  #count = 0
  on: boolean
  constructor(on: boolean) { this.on = on }

  /** The tip to show now, if any. Tips whose work is done are passed over. */
  tip(c: State): Tip | null {
    if (!this.on || c.v.over) return null
    while (this.#at < FIRST.length && (FIRST[this.#at].done?.(c) || c.v.turn > 1)) this.#at++
    if (this.#at < FIRST.length) return FIRST[this.#at]
    const here = (t: Tip) => !t.step || !c.v.stop || t.step === c.step
    if (this.#now && (c.v.turn !== this.#turn || !here(this.#now) || !this.#now.when!(c))) this.#end(this.#now) // the player has done it, or has gone on
    if (c.menu) return null // an open page covers what a tip would point at
    const next = this.#now ?? (c.v.turn === this.#turn && this.#count >= MOST ? null : LATER.find((t) => !this.#seen.has(t.id) && here(t) && t.when!(c)) ?? null)
    return next && next.id !== 'offer' && c.v.stop?.offer?.asks ? null : next // first the answer
  }
  /** This tip stands on the screen now. */
  show(t: Tip, turn: number) {
    if (FIRST.includes(t) || t === this.#now) return
    this.#count = turn === this.#turn ? this.#count + 1 : 1
    this.#turn = turn
    this.#now = t
  }
  next(c: State) {
    const t = this.tip(c)
    if (!t) return
    if (FIRST.includes(t)) this.#at++
    else { this.show(t, c.v.turn); this.#end(t) }
  }
  #end(t: Tip) { this.#seen.add(t.id); this.#now = null }
  /** Where the player is in the first stop, for a small counter. */
  get progress(): string { return this.#at < FIRST.length ? `${this.#at + 1} of ${FIRST.length}` : '' }
}
export const tipsForTest = { FIRST, LATER }
