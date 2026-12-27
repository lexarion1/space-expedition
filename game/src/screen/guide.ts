/** The guide of a first campaign. It points at one thing at a time and goes on when the player has done it. It changes no rule. */
import { N } from '../rules/numbers.ts'
import type { View } from '../rules/view.ts'
import { containers, crews, lasts, steps, turns } from '../text/words.ts'
import { leaves, readyNow, type PanelId, type Step } from './panels.ts'
import type { Session } from './session.ts'

/** These worlds teach well: the first two suns are easy to understand, one world is kind and is also what Earth looks for, the other one costs a crew but lies at the better sun, and no asteroid comes at all. Whichever way you go, people can stay on two of the worlds 3 to 5, and at most one crew dies there. test/guide.test.ts says it exactly. */
export const GUIDED = 8687651075

/** Parts of the page that come later, so that a new player sees a few things first. rim: the places around the ship where it could grow. */
export type Hidden = 'earth' | 'goals' | 'right' | 'dial' | 'tools' | 'rim'
export const HIDDEN: Hidden[] = ['earth', 'goals', 'right', 'dial', 'tools', 'rim']
interface State { s: Session; v: View; menu: string | null; step: Step | null; tree: string | null }
export interface Tip {
  id: string
  /** The question that it is about. In the first stop the note opens it. Later the note waits until the player gets there, if it does not lead. */
  step?: Step
  leads?: boolean
  /** It fits this question too. */
  also?: Step
  /** Panels that have to be open for it. */
  open?: PanelId[]
  /** What it points at, as a CSS selector. The first one that is on the page counts. */
  at: (c: State) => string[]
  text: (c: State) => string
  /** Words on the button. Without one, the tip waits until the player has done it. */
  next?: string
  done?: (c: State) => boolean
  /** Only this ends it: the bright button leads to its question, and does not fly. */
  holds?: boolean
  /** Words on a button for a player who has done a part of it, and wants no more. '': not yet. */
  enough?: (c: State) => string
  when?: (c: State) => boolean
  hide?: Hidden[]
}

const works = (v: View) => v.hexes.some((h) => h.job) || !!v.extra, sheet = (step: Step) => [`#console:has(.sheet[data-of="${step}"])`, `#step-${step}`]
const empty = ({ v }: State) => v.hexes.filter((h) => !h.module && !h.job).map((h) => `[data-hex="${h.q},${h.r}"]`)
const early: Hidden[] = ['right', 'dial', 'tools', 'rim']

const FIRST: Tip[] = [
  { id: 'class', open: ['earth'], at: () => ['#earth'], next: 'Next', hide: ['goals', ...early],
    text: ({ v }) => `<b>You leave this class behind: ${N.children} children.</b> Every ${turns(v.home.every)} it gets one step worse on Earth. Each time your ship reaches a new world, the children are counted: in a red step some are lost. Earth has enough for the first turns.` },
  { id: 'goals', open: ['goals'], at: () => ['#goals'], next: 'Next', hide: early,
    text: () => '<b>Three sides want what you have:</b> the class, the new worlds, and your own ship. The numbers under each line show when it wins a star.' },
  { id: 'food', at: () => ['#store-food'], next: 'Next', hide: early,
    text: ({ v }) => `<b>Your people eat more than your farms make.</b> The food ${lasts(v, 'food') || 'gets less on every turn'}.` },
  { id: 'plus', at: empty, hide: early, done: (c) => !!c.menu || works(c.v) || !empty(c).length,
    text: () => 'One more farm helps. This room is empty: <b>choose it.</b>' },
  { id: 'farm', at: (c) => ['#console [data-do$=" farm"]', ...empty(c)], hide: early, done: (c) => works(c.v) || !empty(c).length,
    text: () => '<b>Build a farm.</b> A free crew starts there by itself.' },
  { id: 'world', step: 'next', at: () => sheet('next'), hide: ['right', 'tools'], done: ({ v }) => v.stop?.route !== null, holds: true,
    text: () => '<b>Where to? Pick a world.</b> ✓ is good for people. Each ✕ kills one crew that you leave there, but bad air kills nobody. ? means that you cannot see it yet.' },
  { id: 'load', step: 'load', at: () => sheet('load'), hide: ['right', 'tools'], done: ({ v }) => !v.stop?.loads || v.stored >= v.capacity, holds: true, enough: ({ v }) => (v.stop!.loads < v.stop!.allLoads ? 'That is enough' : ''),
    text: () => 'Now take supplies for the way. <b>Take what you like, or press “Pack for me”.</b>' },
  { id: 'fly', at: () => ['#fly'], hide: ['right'], done: ({ v }) => v.turn > 1,
    text: () => '<b>Off you go.</b> Turns pass by themselves, and the flight stops when there is something for you to do. You can close the page at any time: your run is kept.' },
]

const fresh = (c: State, ...types: View['news'][number]['type'][]) => c.v.news.some((m) => m.arrives > c.s.since && types.includes(m.type))
const colony = (v: View, ok: (c: View['colonies'][number]) => boolean) => v.colonies.find(ok)
const waiting = (v: View) => colony(v, (x) => x.state === 'strong' && !x.sent && (x.readyIn ?? 0) > 0)
const learnable = (v: View) => v.tree.filter((x) => !x.problem)
/** Each of these comes once, when it is needed, the most important first. `when` ends as soon as the player has done it, so no note explains what is over. */
const LATER: Tip[] = [
  { id: 'offer', step: 'offer', at: () => sheet('offer'), next: 'I decide', when: ({ v }) => !!v.stop?.offer?.asks,
    text: () => '<b>This world makes you an offer.</b> The signs show who gains and who pays: the class, the new worlds, or your ship.' },
  { id: 'hungry', at: () => ['#store-food'], next: 'I see', when: ({ v }) => v.short.food !== null && v.short.food <= v.turn + 1 && !v.stop,
    text: ({ v }) => `<b>The food ends.</b> ${v.log.filter((l) => l.hungry).length >= N.freeHungry ? 'From now on every hungry turn kills a crew.' : `The first ${N.freeHungry} hungry turns of a run cost nobody. Every later one kills a crew.`}` },
  { id: 'dark', at: () => ['.hex:has(.lab.bad)', '#store-energy'], next: 'I see', when: ({ v }) => !v.stop && v.hexes.some((h) => h.dark),
    text: () => '<b>There is not enough energy.</b> A dark room is of no use on this turn. The workshop goes dark first, and the farms last.' },
  { id: 'stay', step: 'stay', leads: true, at: () => sheet('stay'), next: 'I decide', when: ({ v }) => !!v.stop?.number && !v.colonies.length && v.stop.deaths <= 2 && v.crews > v.stop.deaths + 2 + N.mustStay,
    text: ({ v }) => `<b>Here you can leave people, for good.</b> If ${crews(2)} live, the colony is strong, and in ${turns(N.readyAfter)} it can send Earth a delivery. ${v.stop!.deaths ? `Here ${crews(v.stop!.deaths)} would die, so leave ${v.stop!.deaths + 2}.` : 'Here nobody would die.'}` },
  { id: 'send', step: 'load', also: 'send', at: (c) => sheet(c.step === 'send' ? 'send' : 'load'), next: 'I decide', when: ({ s, v }) => !!v.stop?.number && v.stop.send.left > 0 && (v.stop.loads > 0 || !v.stop.send.hold || !v.stop.send.container) && !s.saved.commands.some((c) => c.startsWith('home')), // before you load: later there may be nothing left for it
    text: ({ v }) => `<b>${v.stop!.send.of === 1 ? 'One container' : containers(v.stop!.send.of)} can leave from each world.</b> For Earth it takes ${N.container} of your ${v.home.store}, and makes it ${steps(N.containerSteps)} better. That is as much as ${turns(v.home.every)} make it worse. So load enough for it.` },
  { id: 'learn', at: () => ['[data-go="tree"]'], next: 'Got it', when: ({ v }) => learnable(v).length > 0 && !v.tree.some((x) => x.state === 'learned'),
    text: () => '<b>Your lab has found something out.</b> Here you can pay for a better kind of room. All rooms of that kind get better at once, for good.' },
  { id: 'ready', step: 'send', at: ({ v }) => [`#near-${readyNow(v)[0]?.id}`, '#can-ask', ...sheet('send')], next: 'I decide', when: ({ v }) => readyNow(v).length > 0,
    text: ({ v }) => `<b>${readyNow(v)[0].name} is ready.</b> Ask them now, and it does not hurt them. The delivery needs ${turns(v.travel)} to Earth.` },
  { id: 'lost', open: ['earth'], at: () => ['#earth'], next: 'I see', when: (c) => fresh(c, 'home') && c.v.home.children < N.children,
    text: () => '<b>A chair is empty now, for good.</b> The children are counted each time you land, and once more at the edge. Whatever reaches Earth before that counts.' },
  { id: 'gift', at: () => ['#store-hold'], next: 'Got it', when: ({ v }) => v.containers > 0,
    text: ({ v }) => `<b>You have a closed container.</b> ${leaves(v) ? `Send it from ${leaves(v)}, or open` : 'Open'} it on any turn for ${N.container} food, energy or materials.` },
  { id: 'weak', step: 'send', at: ({ v }) => [`#near-${colony(v, (x) => !x.help)?.id}`, ...sheet('send')], next: 'I decide', when: ({ v }) => !!colony(v, (x) => !x.help),
    text: ({ v }) => `<b>${colony(v, (x) => !x.help)!.name} is struggling.</b> The container of this world would make them strong. But then Earth gets none from here.` },
  { id: 'sun', step: 'next', at: () => sheet('next'), next: 'I decide', when: ({ v }) => !!v.stop?.number && !!v.stop.next?.[0].newSun && !v.stop.next.some((x) => x.hole),
    text: () => '<b>From here you go to another sun.</b> What a sun does counts on your ship too, from the first world there until you land at the next sun.' },
  { id: 'hole', step: 'next', at: () => ['.world:has(.pay)', ...sheet('next')], next: 'I decide', when: ({ v }) => !!v.stop?.next?.some((x) => x.hole),
    text: ({ v }) => { const w = v.stop!.next!.find((x) => x.hole)!; return `<b>One way leads past a black hole.</b> Time is slow there: ${turns(w.turns)} for you are ${w.outside} on Earth. It gets worse there faster, but your people on other worlds are ready sooner.` } },
  { id: 'letter', open: ['letters'], at: () => ['#letters .fresh.from-world', '#mail-people'], next: 'I see', when: ({ v }) => !!waiting(v) && v.news.some((m) => m.type === 'colony' && m.arrives > 0 && m.arrives <= v.turn),
    text: ({ v }) => `<b>The people you left have written.</b> In ${turns(waiting(v)!.readyIn!)} they have a delivery for Earth. You can hurry them before that, but then they struggle for good.` },
  { id: 'full', at: () => ['#store-crews'], next: 'Got it', when: ({ v }) => v.crews >= v.beds && !v.stop,
    text: () => '<b>Your homes are full,</b> so no new crew grows up. Build more homes, but not next to a reactor or a workshop: they are loud.' },
  { id: 'build', at: () => ['.hex.rim', '#can-build'], next: 'Got it', when: ({ v, s }) => v.turn > 1 && !v.stop && s.can.build && !hasBuilt(s),
    text: () => '<b>You have enough materials for a room.</b> Every + is a place where you can build. The bigger the ship is, the more a new place costs.' },
  { id: 'slow', open: ['letters'], at: () => ['#letters .fresh.from-ship', '#mail-ship'], next: 'I see', when: (c) => fresh(c, 'slower'),
    text: ({ v }) => `<b>Earth is far away now.</b> A letter needs ${turns(v.delay)} to reach you, and what you send to Earth needs as long.` },
]

/** Has the player built something after the first stop? Then they know how. */
const hasBuilt = (s: Session) => { const { commands } = s.saved; return commands.slice(commands.indexOf('end')).some((c) => c.startsWith('build')) }
const MOST = 2 // notes on one turn. The others wait for the next one

export class Guide {
  #at = 0
  #seen = new Set<string>()
  #now: Tip | null = null // the one of LATER that stands on the screen
  #turn = 0
  #count = 0
  #done = 0 // how many actions there were when it came
  on: boolean
  /** saved: what an earlier visit has kept, if the run goes on. */
  constructor(on: boolean, saved?: unknown) {
    this.on = on
    const x = Object(saved) as { at?: unknown; seen?: unknown }
    if (Number.isInteger(x.at)) this.#at = x.at as number
    if (Array.isArray(x.seen)) this.#seen = new Set(x.seen.map(String))
  }
  /** What has been said, for the next visit. null: no guide. */
  get saved(): { at: number; seen: string[] } | null { return this.on ? { at: this.#at, seen: [...this.#seen] } : null }

  /** The tip to show now, if any. Tips whose work is done are passed over. */
  tip(c: State): Tip | null {
    if (!this.on || c.v.over) return null
    while (this.#at < FIRST.length && (FIRST[this.#at].done?.(c) || c.v.turn > 1)) this.#at++
    if (this.#at < FIRST.length) return FIRST[this.#at]
    const here = (t: Tip) => !t.step || !c.v.stop || t.step === c.step || (!!t.also && t.also === c.step) || (!!t.leads && t !== this.#now)
    if (this.#now && (c.v.turn !== this.#turn || c.s.saved.commands.length !== this.#done || !here(this.#now) || !this.#now.when!(c))) this.#end(this.#now) // the player has done something, or has gone on
    if (c.menu || c.tree !== null) return null // an open page covers what a tip would point at
    const next = this.#now ?? (c.v.turn === this.#turn && this.#count >= MOST ? null : LATER.find((t) => !this.#seen.has(t.id) && here(t) && t.when!(c)) ?? null)
    return next && next.id !== 'offer' && c.v.stop?.offer?.asks ? null : next // first the answer
  }
  /** This tip stands on the screen now. */
  show(t: Tip, { s, v: { turn } }: State) {
    if (FIRST.includes(t) || t === this.#now) return
    this.#count = turn === this.#turn ? this.#count + 1 : 1
    this.#turn = turn
    this.#now = t
    this.#done = s.saved.commands.length
  }
  next(c: State) {
    const t = this.tip(c)
    if (!t) return
    if (FIRST.includes(t)) this.#at++
    else { this.show(t, c); this.#end(t) }
  }
  #end(t: Tip) { this.#seen.add(t.id); this.#now = null }
  /** Where the player is in the first stop, for a small counter. */
  get progress(): string { return this.#at < FIRST.length ? `${this.#at + 1} of ${FIRST.length}` : '' }
}
export const tipsForTest = { FIRST, LATER }
