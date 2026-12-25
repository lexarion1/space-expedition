/** The guide of a first campaign. It points at one thing at a time and goes on when the player has done it. It changes no rule. */
import { N } from '../rules/numbers.ts'
import { nothingLeft, ready, type View } from '../rules/view.ts'
import { crews, lasts, toCome, turns } from '../text/words.ts'
import type { Step } from './panels.ts'
import type { Session } from './session.ts'

/** These worlds teach well: one of the first two is clearly kinder, news from Ostara comes on the way, and Ostara is as strong as in most worlds. */
export const GUIDED = 2092

/** rim: the places around the ship where it could grow. */
export type Hidden = 'orders' | 'steps' | 'more' | 'storage' | 'rim'
interface State { s: Session; v: View; menu: string | null }
export interface Tip {
  id: string
  /** The step of the stop that it opens. */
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

const FIRST: Tip[] = [
  { id: 'ship', at: () => ['#ship'], next: 'Next', hide: ['orders', 'steps', 'more', 'storage', 'rim'],
    text: ({ v }) => `<b>Your goal: win more containers than Ostara, another company, by turn ${v.last}.</b> Soon you see how. This is your ship, and each hexagon is a room. ${v.crews} crews live here, and each crew is ${N.crewSize} people. The rooms with a crew make food and energy, every turn.` },
  { id: 'food', at: () => ['#store-food'], next: 'Next', hide: ['orders', 'steps', 'more', 'storage', 'rim'],
    text: ({ v }) => `Your people eat more than the farms make. <b>Food ${lasts(v, 'food') || 'is short'}.</b> Let us fix that.` },
  { id: 'take', step: 'load', at: () => ['#body[data-for="load"]', '#step-load'], hide: ['orders', 'more', 'storage', 'rim'], done: ({ v }) => v.stores.food >= N.food + 2 * N.load || !v.stop?.loads,
    text: () => `You are at a world, and it gives you supplies. <b>Press “+${N.load} food” twice.</b>` },
  { id: 'bonus', step: 'bonus', at: () => ['#body[data-for="bonus"]', '#step-bonus'], hide: ['orders', 'more', 'storage', 'rim'], done: ({ v }) => !!v.stop?.focus,
    text: () => 'At every stop you pick one bonus. <b>“Build” is a good first one,</b> because rooms get cheaper at once. The other supplies can wait.' },
  { id: 'plus', at: ({ v }) => v.hexes.filter((h) => !h.module && !h.job).map((h) => `[data-hex="${h.q},${h.r}"]`), hide: ['orders', 'more', 'storage', 'rim'], done: ({ v, menu }) => !!menu || v.hexes.some((h) => h.job),
    text: () => 'Taking food helps for a few turns. One more farm helps for longer. This room is empty. <b>Click it.</b>' },
  { id: 'farm', at: () => ['#menu [data-do$=" farm"]', '#menu'], hide: ['orders', 'more', 'storage', 'rim'], done: ({ v }) => v.hexes.some((h) => h.job) || !!v.extra,
    text: () => 'Here you see what each room does and what it costs. <b>Build a farm.</b> A free crew starts there by itself.' },
  { id: 'rest', step: 'load', at: () => ['#body[data-for="load"]', '#step-load'], hide: ['orders', 'more'], done: ({ v }) => !v.stop?.loads || v.stored >= v.capacity,
    text: () => 'Now fill the storage. Energy runs the rooms, and materials build new ones. <b>“Pack for me” does it for you.</b>' },
  { id: 'orders', at: () => ['#orders'], next: 'Got it', hide: ['more'],
    text: ({ v }) => `<b>This is how you win.</b> Cradle, your home planet, wants things done, and pays in supply containers. When you have done one, you send a claim: it tells Cradle so. The best claim wins, and Ostara sends claims too. <b>Who has more containers on turn ${v.last} wins.</b>` },
  { id: 'world', step: 'world', at: () => ['#body[data-for="world"]', '#step-world'], done: ({ v }) => v.stop?.route !== null,
    text: () => 'Where to? You see five things about every world. ✓ is good for people. ✕ is a danger: it kills one crew that you leave there. ? means that your telescope cannot see it yet. The last line is what that world will offer you. <b>Pick one.</b>' },
  { id: 'fly', at: () => ['#fly'], done: ({ v }) => v.turn > 1,
    text: () => '<b>Off you go.</b> Turns pass by themselves, and the flight stops when there is something for you to do. From here on I only speak up when something is new.' },
]

/** Each of these comes once, when it fits, the most important first. `when` ends as soon as the player has done it, so no note explains what is over. */
const LATER: Tip[] = [
  { id: 'offer', step: 'offer', at: () => ['#body[data-for="offer"]', '#step-offer'], next: 'I decide', when: ({ v }) => !!v.stop?.offer?.asks,
    text: () => '<b>This world makes you an offer.</b> Every offer has a price, and “no” is often right. The grey line shows the numbers that matter now. From here on each world has one, and you see from afar what the next two offer.' },
  { id: 'hungry', at: () => ['#store-food'], next: 'I see', when: ({ v }) => v.short.food !== null && v.short.food <= v.turn + 1 && !v.stop,
    text: () => `<b>The food ends.</b> The first ${N.freeHungry} hungry turns cost nobody, but later ones kill a crew each. More farms help, and more food from the next world.` },
  { id: 'claim', at: ({ v }) => ready(v).map((o) => `#order-${o.kind} .claim`), next: 'I decide', when: ({ v }) => ready(v).length > 0 && !v.orders.some((o) => o.mine),
    text: () => '<b>You can send a claim. Now, or later?</b> If you wait, you may reach more stars, and being first pays more. But Ostara may be faster, and then you must be better. You get one claim for each order.' },
  { id: 'settle', at: () => ['#step-settle'], next: 'I decide', when: ({ v }) => v.stop !== null && v.stop.number > 1 && v.stop.flaws <= N.colonyFlaws && !v.colonies.length && v.orders.some((o) => o.kind === 'colony' && !o.mine && !o.result),
    text: ({ v }) => `Here you can leave people behind, for good. <b>${crews(N.colonyCrews)} on one world make a colony,</b> and that is what the order “Found a colony” asks for. ${v.stop!.flaws ? `But ${v.stop!.flaws} of the ${N.colonyCrews} would die.` : 'This world is kind: nobody would die.'} They also stop eating your food, and stop working for you. <b>Click this line if you want to.</b>` },
  { id: 'end', at: () => ['[data-go="finish"]'], next: 'Got it', when: ({ v }) => nothingLeft(v),
    text: ({ v }) => `You can do no more for your orders${toCome(v).length ? ', but Cradle has not decided all of them yet' : ''}. <b>You may jump to the end and see who won,</b> or fly on.${v.missed.length ? ' If you jump, you miss the offer that you have seen.' : ''}` },
  { id: 'oldnews', at: () => ['#news .fresh.from-ostara', '#news'], next: 'I see', when: ({ v, s }) => v.news.some((m) => m.arrives > s.since && (m.type === 'report' || m.type === 'claim')),
    text: () => 'News from Ostara! But look how old it is. <b>Messages need turns to travel, in both directions.</b> So you always see what your rival was doing, never what it does now.' },
  { id: 'sent', at: () => ['#orders .sent'], next: 'Got it', when: ({ v }) => v.orders.some((o) => o.mine && !o.ends && !o.result),
    text: () => `Your claim is on its way to Cradle. When the first claim arrives, the other company has ${turns(N.countdown)} to send a better one. <b>Cradle then pays the winner.</b>` },
  { id: 'gift', at: () => ['#store-hold'], next: 'Got it', when: ({ v }) => v.containers > 0 && v.containers === v.score.you, // who has opened one needs no lesson
    text: () => `<b>You have a container.</b> It counts for the race, and it holds ${N.container} food, energy or materials. Open it here whenever you need it. It still counts.` },
  { id: 'full', at: () => ['#store-crews'], next: 'Got it', when: ({ v }) => v.crews >= v.beds,
    text: () => '<b>Your homes are full,</b> so no new crew grows up. Build more homes, away from reactors and workshops: they are loud, and cost beds.' },
  { id: 'build', at: () => ['#step-build', '#ship'], next: 'Got it', when: ({ v, s }) => v.turn > 1 && s.can.build && !hasBuilt(s) && v.orders.some((o) => o.kind === 'build' && !o.mine && !o.result),
    text: () => 'Your people are free to build again. <b>Every + around the ship is a place for a new room.</b> A bigger ship also counts for the order “Build big”.' },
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
    if (this.#now && (c.v.turn !== this.#turn || !this.#now.when!(c))) this.#end(this.#now) // the player has done it, or has gone on
    if (c.menu) return null // an open page covers what a tip would point at
    const next = this.#now ?? (c.v.turn === this.#turn && this.#count >= MOST ? null : LATER.find((t) => !this.#seen.has(t.id) && t.when!(c)) ?? null)
    return next && next.id !== 'offer' && c.v.stop?.offer?.asks ? null : next // first the answer: another tip would open another step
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
