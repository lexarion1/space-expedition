/** The rules of stage 2, without any graphics. The text of these rules is builds/02_near-zone/rules.md.
 *
 * A Run holds the whole truth, also what the player may not know. Screens, texts and simulated players never read it:
 * they read view.ts. A run changes only through act(), with commands such as "build 2,1 farm" or "end".
 * The same seed, start and commands always give the same run.
 */
import { N, worseAt, type Module, type Store } from './numbers.ts'
import { makeSetup, TRAITS, type Offer, type Setup, type World } from './world.ts'

export type { Store }
export type Start = 'first' | 'full'
export type Card = 'build' | 'grow' | 'scout'
export type State = 'dead' | 'struggling' | 'strong'
export type Side = 'class' | 'worlds' | 'ship'
export const STORES: Store[] = ['food', 'energy', 'materials']
export const CARDS: Card[] = ['build', 'grow', 'scout']
export const BUILDABLE: Module[] = ['homes', 'farm', 'reactor', 'workshop', 'telescope']
export const CREWED: Module[] = ['farm', 'reactor', 'workshop']
const LOUD: Module[] = ['reactor', 'workshop']

/** steady: its crew was here at the end of the last turn, so it works now. dim: it had no light then. since: the turn the module was ready. */
export interface Hex { q: number; r: number; module: Module | null; crew: boolean; steady: boolean; dim: boolean; since: number }
export interface Job { q: number; r: number; what: Module | 'hull'; grows: boolean; started: number; done: number }
/** People you left on a world, or found there. stop: the number of the world, 1 for the first one. */
export interface Colony {
  name: string; stop: number; turn: number; flaws: boolean[]
  left: number // crews you left
  natives: number // crews who lived there already
  alive: number; state: State
  wanted: boolean // the world has what Earth looks for
  sent: { turn: number; steps: number; hurried: boolean; taken: boolean } | null // its delivery. taken: Earth took it without asking you
  helped: boolean; thanked: boolean
}
/** Something that flies to Earth. of: the colony it comes from. */
export interface Flying { sent: number; arrives: number; steps: number; what: 'container' | 'offer' | 'colony'; of?: string }
/** Everything the player ever reads. sent and arrives are fixed when it is written, so old news stays old. */
export type Message = { sent: number; arrives: number } & (
  | { type: 'home'; step: number; lost: number; left: number } // the teacher, after children were lost. left: children who still come
  | { type: 'fed'; steps: number; what: Flying['what']; of?: string; step: number } // the teacher, when something has arrived
  | { type: 'taken'; name: string; state: State } // the office: Earth has taken a delivery
  | { type: 'colony'; name: string; left: number; natives: number; alive: number; state: State } // the first letter of a colony
  | { type: 'thanks'; name: string; containers: number }
  | { type: 'mended'; name: string } // a colony that you helped
  | { type: 'sent'; name: string; hurried: boolean } // a colony that you asked for its delivery
  | { type: 'echo'; name: string; offer: Offer; answer: 'yes' | 'no' } // what became of an offer. name: the world
  | { type: 'lost'; name: string } // a colony that died of a hurry
  | { type: 'slower'; delay: number }
  | { type: 'faster'; worse: number } // the office: from this world on it gets worse faster
  | { type: 'ready'; what: Module | 'hull'; staffed: boolean }
  | { type: 'born'; crews: number }
  | { type: 'hungry'; died: boolean; free: number }
  | { type: 'dark'; modules: Module[] }
)
/** One line for each turn, as economy.md asks. */
export interface LogLine { turn: number; food: number; energy: number; materials: number; crews: number; hull: number; step: number; children: number; bought: string[]; hungry: boolean; dark: number }

export interface Run {
  seed: number; start: Start; setup: Setup; commands: string[]
  turn: number; over: false | 'time' | 'lost'
  hexes: Hex[]; jobs: Job[]; crews: number; stores: Record<Store, number>; containers: number
  growth: number; hungry: number
  focus: Card; turned: boolean // turned: the player has changed the bonus at this stop
  stop: number // 0 on Earth, then the number of the last world you reached
  route: 0 | 1 | null; world: World; atStop: boolean; loads: number
  eyes: { telescope: boolean; scout: boolean } // who has shown you something of the next worlds since you landed. That stays known
  pile: Offer[]; ahead: (Offer | null)[] // what is still in the pile, and what the two next worlds offer
  offer: Offer | null; answer: 'yes' | 'no' | null // here, at this stop
  need: number // the step at home. Below 0 it is stored
  children: number; flying: Flying[]; counts: { turn: number; stop: number; step: number; lost: number }[] // one line for each arrival
  visited: { turn: number; name: string; flaws: boolean[]; offer: Offer | null; given: string | null }[] // given: where the container of this world flew to: Earth, or a colony
  colonies: Colony[]; mail: Message[]; news: Message[]
  log: LogLine[]
}

export class Refusal extends Error {}
const no = (why: string): never => { throw new Refusal(why) }
const left = (loads: number) => (loads ? `${loads} ${loads === 1 ? 'supply is' : 'supplies are'} left` : 'none are left')

// ------------------------------------------------------------------------------------------------ small helpers
export const touches = (a: { q: number; r: number }, b: { q: number; r: number }) => {
  const q = a.q - b.q, r = a.r - b.r
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1
}
export const hexAt = (run: Run, q: number, r: number) => run.hexes.find((h) => h.q === q && h.r === r)
const jobAt = (run: Run, q: number, r: number) => run.jobs.find((j) => j.q === q && j.r === r)
/** The flaws that kill. Halden does not mind bad air: its people build domes. */
export const deadly = (flaws: readonly boolean[]) => flaws.filter((x, i) => x && TRAITS[i] !== 'air').length
export const capacity = (run: Run) => run.hexes.length * N.hold
export const stored = (run: Run) => run.stores.food + run.stores.energy + run.stores.materials
export const idle = (run: Run) => run.crews - run.hexes.filter((h) => h.crew).length
/** The turn on which you reach the next world, or the edge. */
export const nextTurn = (run: Run) => run.setup.stops[run.stop + 1]
export const lastStop = (run: Run) => run.stop === N.worlds
/** Where the container of this world has flown to, or null: one can still leave. */
export const given = (run: Run) => run.visited.at(-1)!.given
export const works = (h: Hex) => h.module !== null && (CREWED.includes(h.module) ? h.crew && h.steady : true)
/** Is there a room of this kind that worked through to this turn? What it made at the end of the last one counts now, so it needed light. */
export const served = (run: Run, m: Module) => run.hexes.some((h) => h.module === m && works(h) && !h.dim)
/** The store that Earth needs. */
export const wantedStore = (run: Run): Store => N.needs[run.setup.need].store

/** Turns that a message needs, one way. In a first campaign it grows with the stops you have reached, and the launch is the first of them. */
export function delay(run: Run): number {
  if (run.start === 'full') return N.delay
  const stop = run.stop + 1
  return stop < N.firstSlowStop ? 0 : stop < N.firstFullStop ? N.firstSlow : N.delay
}
/** Turns that something needs to reach Earth. */
export const travel = (run: Run) => Math.max(1, delay(run))

/** Places in the homes on this hex, if the ship looked like this. */
export function bedsAt(hexes: readonly { q: number; r: number; module: Module | null }[], h: { q: number; r: number }): number {
  const loud = hexes.filter((x) => x.module && LOUD.includes(x.module) && touches(x, h)).length
  return Math.max(0, N.room - N.loud * loud)
}
export const beds = (run: Run, dark: Hex[] = []) =>
  run.hexes.filter((h) => h.module === 'homes' && !dark.includes(h)).reduce((sum, h) => sum + bedsAt(run.hexes, h), 0)

// ------------------------------------------------------------------------------------------------ start of a run
export function newRun(seed: number, start: Start, setup: Setup = makeSetup(seed, start)): Run {
  const ship = N.ships[setup.ship]
  const run: Run = {
    seed, start, setup, commands: [], turn: 0, over: false,
    hexes: ship.layout.map((h) => ({ ...h, crew: false, steady: false, dim: false, since: 0 })), jobs: [],
    crews: ship.crews, stores: { food: ship.food, energy: N.energy, materials: N.materials }, containers: 0,
    growth: 0, hungry: 0, focus: 'build', turned: false, stop: -1, route: null, world: { name: 'Earth', flaws: TRAITS.map(() => false), look: [] },
    atStop: false, loads: 0, eyes: { telescope: false, scout: false }, pile: [...setup.offers], ahead: [], offer: null, answer: null,
    need: N.startStep[start], children: N.children, flying: [], counts: [], visited: [], colonies: [], mail: [], news: [], log: [],
  }
  for (const h of run.hexes) if (h.module && CREWED.includes(h.module)) h.crew = h.steady = true
  beginTurn(run)
  return run
}

/** Play a list of commands again. */
export function replay(seed: number, start: Start, commands: readonly string[], setup?: Setup): Run {
  const run = newRun(seed, start, setup)
  for (const c of commands) act(run, c)
  return run
}

/** The run without its last command, or null if the player has learned something since. */
export function undo(run: Run): Run | null {
  const last = run.commands.at(-1)
  if (!last || last === 'end' || (last === 'focus scout' && !lastStop(run))) return null // after the last world there is nothing to see
  return replay(run.seed, run.start, run.commands.slice(0, -1), run.setup)
}

// ------------------------------------------------------------------------------------------------ the need at home
const stepNow = (need: number) => Math.max(0, need)
export const step = (run: Run) => stepNow(run.need)
const relieve = (need: number, steps: number) => Math.max(-N.storedSteps, need - steps)
export const WORST = N.lost.length - 1
const worsen = (run: Run) => Math.min(WORST, run.need + worseAt(run.stop))

/** The colony that Earth takes from at the worst step: the one you left first that is alive and has sent nothing yet. */
export const nextTaken = (run: Run) => run.colonies.find((c) => c.state !== 'dead' && !c.sent) ?? null

/** How it will be at home when you arrive, if nothing more is sent. lost: the children who will be missing then. */
export function homeAhead(run: Run): { turn: number; step: number; stored: number; lost: number; takes: string | null } {
  const turn = nextTurn(run)
  let need = run.atStop ? worsen(run) : run.need
  for (let t = run.turn + 1; t <= turn; t++) for (const f of run.flying) if (f.arrives === t) need = relieve(need, f.steps)
  const at = stepNow(need)
  return { turn, step: at, stored: Math.max(0, -need), lost: N.lost[at], takes: at === WORST && !lastStop(run) ? nextTaken(run)?.name ?? null : null }
}

/** How many steps of a delivery count if it leaves now. What Earth cannot store when it arrives is lost. */
export function counting(run: Run, steps: number): number {
  const { stops } = run.setup, at = run.turn + travel(run)
  let need = run.need, stop = run.stop
  for (let t = run.turn + 1; t <= at; t++) {
    if (t - 1 === stops[stop]) need = Math.min(WORST, need + worseAt(stop)) // you leave a world
    for (const f of run.flying) if (f.arrives === t) need = relieve(need, f.steps)
    if (t === stops[stop + 1]) stop++
  }
  return need - relieve(need, steps)
}

/** People on a world need some turns to write. */
const write = (run: Run, m: { type: 'lost' | 'mended'; name: string } | { type: 'sent'; name: string; hurried: boolean } | { type: 'echo'; name: string; offer: Offer; answer: 'yes' | 'no' }) => run.mail.push({ ...m, sent: run.turn, arrives: run.turn + N.colonyNews })
const fly = (run: Run, steps: number, what: Flying['what'], of?: string) => run.flying.push({ sent: run.turn, arrives: run.turn + travel(run), steps, what, ...(of ? { of } : {}) })

function earthReceives(run: Run) {
  for (const f of run.flying.filter((x) => x.arrives === run.turn)) {
    run.flying.splice(run.flying.indexOf(f), 1)
    run.need = relieve(run.need, f.steps)
    run.mail.push({ type: 'fed', steps: f.steps, what: f.what, ...(f.of ? { of: f.of } : {}), step: step(run), sent: run.turn, arrives: run.turn + delay(run) })
  }
}

/** You arrive: the children of this step are lost, and at the worst step Earth helps itself. Not at the edge: there the run is over. */
function countAtHome(run: Run) {
  const at = step(run), lost = Math.min(run.children, N.lost[at])
  run.children -= lost
  run.counts.push({ turn: run.turn, stop: run.stop, step: at, lost })
  if (lost) run.mail.push({ type: 'home', step: at, lost, left: run.children, sent: run.turn, arrives: run.turn + delay(run) })
  const c = at === WORST && run.stop <= N.worlds ? nextTaken(run) : null
  if (!c) return
  deliver(run, c, true, true)
  run.mail.push({ type: 'taken', name: c.name, state: c.state, sent: run.turn, arrives: run.turn })
}

// ------------------------------------------------------------------------------------------------ colonies
const sendsOf = (c: Colony) => N.sends[c.state === 'struggling' ? 'struggling' : c.wanted ? 'wanted' : 'strong']
const wantedHere = (run: Run, flaws: readonly boolean[]) => N.needs[run.setup.need].wants.every((i) => !flaws[i])
/** The colony on the world where you are now. */
export const colonyHere = (run: Run) => (run.atStop && run.stop > 0 ? run.colonies.find((c) => c.stop === run.stop) ?? null : null)
/** Why nobody can join this colony any more, or null. */
const closed = (c: Colony | null) => (c?.sent ? 'You have asked the people here already.' : c?.helped ? 'You have helped the people here already.' : null)

/** Leave crews here, or find people who live here already. Everybody at this stop counts together, and the flaws only once. */
function settle(run: Run, crews: number, natives = 0) {
  let c = colonyHere(run)
  if (!c) run.colonies.push(c = { name: run.world.name, stop: run.stop, turn: run.turn, flaws: [], left: 0, natives: 0, alive: 0, state: 'dead', wanted: false, sent: null, helped: false, thanked: false })
  c.left += crews
  c.natives += natives
  weigh(run, c)
}
function weigh(run: Run, c: Colony) {
  c.flaws = [...run.world.flaws]
  c.wanted = wantedHere(run, c.flaws)
  c.alive = c.natives + Math.max(0, c.left - deadly(c.flaws))
  c.state = stateOf(c.alive)
}
export const stateOf = (alive: number): State => (alive >= 2 ? 'strong' : alive ? 'struggling' : 'dead')

/** What a hurry makes of a colony. */
const fallen = (state: State): State => (state === 'strong' ? 'struggling' : 'dead')

/** What this colony would send now, and what that does to it. hurried: it is not ready yet. problem: why you cannot ask. */
export interface Ask { steps: number; counts: number; hurried: boolean; after: State; arrives: number; problem: string | null }
export function ask(run: Run, c: Colony): Ask {
  const arrives = run.turn + travel(run), over = c.state === 'dead' ? 'Nobody lives there any more.' : c.sent ? 'They have sent their delivery already.' : null
  if (over) return { steps: 0, counts: 0, hurried: false, after: c.state, arrives, problem: over }
  const hurried = run.stop < c.stop + N.readyAfter
  const problem = arrives > run.setup.stops.at(-1)! ? 'It would reach Earth too late.' : c === colonyHere(run) && offerAsks(run) ? 'Answer the offer of this world first.' : null
  return { steps: sendsOf(c), counts: counting(run, sendsOf(c)), hurried, after: hurried ? fallen(c.state) : c.state, arrives, problem }
}

/** The delivery flies home. A hurry brings as much as patience, but the colony pays for it. */
function deliver(run: Run, c: Colony, hurried: boolean, taken: boolean) {
  const steps = sendsOf(c)
  fly(run, steps, 'colony', c.name)
  c.sent = { turn: run.turn, steps, hurried, taken }
  if (hurried) c.state = fallen(c.state)
  if (c.state === 'dead') {
    c.alive = 0
    write(run, { type: 'lost', name: c.name })
  } else if (!taken) write(run, { type: 'sent', name: c.name, hurried })
}

/** Why the container of this world cannot fly to this colony, or null. from: a sealed one, or a store. Without it: is there any way? */
export function helpProblem(run: Run, c: Colony, from?: Store | 'container'): string | null {
  if (c.state === 'dead') return 'Nobody lives there any more.'
  if (c.state === 'strong') return 'They need no help.'
  if (!run.atStop) return ONLY_HERE
  if (given(run)) return ONE_EACH
  if (c === colonyHere(run) && offerAsks(run)) return 'Answer the offer of this world first.'
  if (!from) return run.containers || STORES.some((s) => run.stores[s] >= N.container) ? null : `This takes ${N.container} of one kind, or a sealed container.`
  return packProblem(run, from)
}

// ------------------------------------------------------------------------------------------------ offers
export const loadsOf = (flaws: readonly boolean[]) => N.loads + flaws.filter(Boolean).length * N.flawLoads

/** Can a world with these flaws offer this? It needs the loads, or something that can be repaired. */
export function fits(x: Offer, flaws: readonly boolean[]): boolean {
  const o = N.offers, needs: Partial<Record<Offer, number>> = { wreck: o.wreck.loads, valley: o.valley.loads, village: o.village.loads, freighter: o.freighter.loads }
  return loadsOf(flaws) >= (needs[x] ?? 0) && (x !== 'garden' || deadly(flaws) > 0)
}
/** Deal what the two next worlds offer: each gets the top one of the pile that fits it. */
function deal(run: Run) {
  run.ahead = run.stop < 1 || lastStop(run) ? [] : run.setup.worlds[run.stop + 1].map((w) => {
    const i = run.pile.findIndex((x) => fits(x, w.flaws))
    return i < 0 ? null : run.pile.splice(i, 1)[0]
  })
}

/** Why the player cannot say this to the offer of this world, or null. */
export function offerProblem(run: Run, side: 'yes' | 'no'): string | null {
  const o = N.offers, short = (n: number) => (run.loads < n ? `This needs ${n} supplies of this world, and ${left(run.loads)}.` : null)
  if (!run.atStop || !run.offer) return 'Nobody offers you anything here.'
  if (run.answer) return 'You have answered this offer.'
  if (side === 'no') return run.offer === 'settlers' ? short(o.settlers.loads) : null
  switch (run.offer) {
    case 'wreck': return short(o.wreck.loads)
    case 'mine': return run.crews - o.mine.crews < N.mustStay ? `At least ${N.mustStay} crew must stay aboard.` : null
    case 'valley': return run.crews >= beds(run) ? 'A child needs a free bed, and your homes are full.' : short(o.valley.loads)
    case 'village': return short(o.village.loads)
    case 'freighter': return short(o.freighter.loads)
    case 'garden': return closed(colonyHere(run)) ?? (deadly(run.world.flaws) === 0 ? 'Nothing is wrong here.' : run.stores.materials < o.garden.materials ? `This costs ${o.garden.materials} materials, and you have ${run.stores.materials}.` : null)
    default: return null
  }
}
/** What the offer of this world is worth now. steps: how many of its steps for Earth count. points: how many the people here bring if they stay, also if a colony of yours is here already. */
export function offerWorth(run: Run): { steps: number; points: number } {
  const o = run.offer && N.offers[run.offer], stay = o && 'alive' in o ? o.alive : 0, then = { ...run, colonies: run.colonies.map((c) => ({ ...c })) }
  if (stay) settle(then, 0, stay)
  return { steps: o && 'steps' in o ? counting(run, o.steps) : 0, points: result(then).worlds.count - result(run).worlds.count }
}
/** Offers where also a No brings something to somebody. */
export const TWO_SIDED: Offer[] = ['wreck', 'sleepers', 'village', 'settlers']
/** The ship may not leave before the player has answered. */
export const offerAsks = (run: Run) => run.atStop && !!run.offer && !run.answer && (!offerProblem(run, 'yes') || (TWO_SIDED.includes(run.offer) && !offerProblem(run, 'no')))

function answerOffer(run: Run, yes: boolean) {
  const o = N.offers
  run.answer = yes ? 'yes' : 'no'
  switch (run.offer) {
    case 'wreck': if (yes) { run.loads -= o.wreck.loads; run.crews += o.wreck.crews } else run.containers += o.wreck.containers; break
    case 'sleepers': if (yes) run.crews += o.sleepers.crews; else fly(run, o.sleepers.steps, 'offer'); break
    case 'settlers': if (yes) run.crews += o.settlers.crews; else { run.loads -= o.settlers.loads; settle(run, 0, o.settlers.alive) } break
    case 'mine': if (yes) { loseCrews(run, o.mine.crews); fly(run, o.mine.steps, 'offer') } break
    case 'valley': if (yes) { run.loads -= o.valley.loads; run.crews += o.valley.crews } break
    case 'village': if (yes) { run.loads -= o.village.loads; settle(run, 0, o.village.alive) } else run.crews += o.village.crews; break
    case 'freighter': if (yes) { run.loads -= o.freighter.loads; fly(run, o.freighter.steps, 'offer') } break
    case 'garden':
      if (!yes) break
      run.stores.materials -= o.garden.materials
      run.world = { ...run.world, flaws: run.world.flaws.map((x, i) => x && !mends(run.world.flaws).includes(i)) }
      if (colonyHere(run)) weigh(run, colonyHere(run)!)
  }
  if (yes ? run.offer !== 'village' : run.offer === 'wreck' || run.offer === 'sleepers' || run.offer === 'village') write(run, { type: 'echo', name: run.world.name, offer: run.offer!, answer: run.answer }) // a colony writes itself, and where nothing changed nobody writes
}
/** The traits that the old garden repairs: the first flaws that kill. */
export const mends = (flaws: readonly boolean[]) => flaws.flatMap((x, i) => (x && TRAITS[i] !== 'air' ? [i] : [])).slice(0, N.offers.garden.flaws)

// ------------------------------------------------------------------------------------------------ one year on the ship
/** food and energy: what comes in or goes out, before the storage is full. */
export interface Year { food: number; energy: number; made: Record<'food' | 'energy', number>; used: { modules: number; engines: number; people: number }; dark: Hex[]; hungry: boolean; beds: number; born: boolean; birthIn: number | null }

/** What the end of this turn will do, with the crews where they are now. The screen shows it, and year() does it. */
export function forecast(run: Run): Year {
  const on = run.hexes.filter(works), lit = run.hexes.filter((h) => h.module !== null && (h.crew || !CREWED.includes(h.module))), uses = (h: Hex) => N.uses[h.module!] // lit: also where a crew only starts
  const count = (list: Hex[], m: Module) => list.filter((h) => h.module === m).length
  const modules = lit.reduce((sum, h) => sum + uses(h), 0), engines = Math.ceil(run.hexes.length / N.perEngine) * N.engine
  const madeEnergy = count(on, 'reactor') * N.reactor
  let energy = madeEnergy - modules - engines, missing = -(run.stores.energy + energy)
  const dark: Hex[] = []
  for (const m of ['workshop', 'telescope', 'homes', 'farm'] as Module[]) {
    for (const h of lit.filter((x) => x.module === m).sort((a, b) => b.since - a.since)) {
      if (missing <= 0) break
      dark.push(h)
      missing -= uses(h)
    }
  }
  if (run.stores.energy + energy < 0) energy = -run.stores.energy
  const madeFood = count(on.filter((h) => !dark.includes(h)), 'farm') * N.farm
  const food = madeFood - run.crews, hungry = run.stores.food + food < 0
  const room = beds(run, dark), grows = !hungry && run.crews < room
  const need = N.birth - (run.focus === 'grow' ? N.cardGrow : 0)
  return {
    food, energy, made: { food: madeFood, energy: madeEnergy }, used: { modules, engines, people: run.crews }, dark, hungry, beds: room,
    born: grows && run.growth + 1 >= need, birthIn: grows ? Math.max(1, need - run.growth) : null,
  }
}

/** The year passes for the stores and the people. */
function live(run: Run): Year {
  const y = forecast(run), s = run.stores
  const add = (what: Store, n: number) => { s[what] += n > 0 ? Math.max(0, Math.min(n, capacity(run) - stored(run))) : n }
  add('energy', y.energy)
  if (y.hungry) {
    s.food = 0
    run.hungry += 1
    if (run.hungry > N.freeHungry) loseCrews(run, 1)
  } else {
    add('food', y.food)
    if (y.birthIn !== null) run.growth += 1
    if (y.born) {
      run.growth = 0
      run.crews += 1
    }
  }
  for (const h of run.hexes) { h.steady = h.crew; h.dim = y.dark.includes(h) } // last of all: whoever has starved leaves an empty post
  return y
}

function year(run: Run) {
  const y = live(run), s = run.stores, t = run.turn + 1
  if (y.dark.length) run.mail.push({ type: 'dark', modules: y.dark.map((h) => h.module!), sent: t, arrives: t })
  if (y.hungry) run.mail.push({ type: 'hungry', died: run.hungry > N.freeHungry, free: Math.max(0, N.freeHungry - run.hungry), sent: t, arrives: t })
  if (y.born) run.mail.push({ type: 'born', crews: run.crews, sent: t, arrives: t })
  Object.assign(run.log.at(-1)!, { food: s.food, energy: s.energy, materials: s.materials, crews: run.crews, hull: run.hexes.length, step: step(run), children: run.children, hungry: y.hungry, dark: y.dark.length })
}

/** Crews without work go first, then the workshop loses its crew, then farms and reactors, the newest first. */
function loseCrews(run: Run, n: number) {
  run.crews -= n
  const order = (h: Hex) => (h.module === 'workshop' ? 0 : 1)
  while (idle(run) < 0) {
    const h = run.hexes.filter((x) => x.crew).sort((a, b) => order(a) - order(b) || b.since - a.since || Number(a.module === 'reactor') - Number(b.module === 'reactor'))[0]
    h.crew = false
  }
}

/** How the stores go on if the player changes nothing, with the crews who grow up and the rooms that get ready.
 *  short: the turn that a store cannot pay for any more, or null if that is after the edge.
 *  low: the least of it before the next landing, if nobody ever went hungry and no room dark. Below 0: so much is missing.
 *  born: the turn on which the next crew grows up, or null if that is after the edge.
 *  starve: how many crews starve before the next landing. */
export function outlook(run: Run): Record<'food' | 'energy', { short: number | null; low: number }> & { born: number | null; starve: number } {
  const end = run.setup.stops.at(-1)!, land = nextTurn(run), both = ['food', 'energy'] as const
  const out = { food: { short: null as number | null, low: run.stores.food }, energy: { short: null as number | null, low: run.stores.energy }, born: null as number | null, starve: 0 }
  const copy = (stores: Run['stores']): Run => ({ ...run, stores, hexes: run.hexes.map((h) => ({ ...h })), jobs: [...run.jobs], mail: [] })
  const change = (y: Year) => ({ food: y.made.food - y.used.people, energy: y.made.energy - y.used.modules - y.used.engines })
  const next = (ship: Run) => { live(ship); ship.turn += 1; finish(ship) }
  for (const ship = copy({ ...run.stores }); ship.turn < end && ship.crews > 0 && (ship.turn < land || out.born === null || both.some((s) => out[s].short === null)); next(ship)) {
    const y = forecast(ship), c = change(y)
    if (y.born) out.born ??= ship.turn + 1
    if (y.hungry && ship.hungry >= N.freeHungry && ship.turn < land) out.starve += 1
    for (const s of both) if (ship.stores[s] + c[s] < 0) out[s].short ??= ship.turn
  }
  const left = { ...run.stores }
  for (const ship = copy({ food: 1e6, energy: 1e6, materials: 0 }); ship.turn < land; next(ship)) {
    const c = change(forecast(ship))
    for (const s of ['energy', 'food'] as const) { // in this order they share what is free in the storage
      const room = capacity(ship) - left.materials - Math.max(0, left.food) - Math.max(0, left.energy)
      left[s] += c[s] > 0 ? Math.max(0, Math.min(c[s], room)) : c[s]
      out[s].low = Math.min(out[s].low, left[s])
    }
  }
  return out
}

// ------------------------------------------------------------------------------------------------ turns
/** Jobs that are done: the room is there, and a crew without work starts in it by itself. */
function finish(run: Run) {
  const t = run.turn
  for (const j of run.jobs.filter((x) => x.done <= t)) {
    run.jobs.splice(run.jobs.indexOf(j), 1)
    let h = hexAt(run, j.q, j.r)
    if (!h) run.hexes.push(h = { q: j.q, r: j.r, module: null, crew: false, steady: false, dim: false, since: t })
    if (j.what !== 'hull') Object.assign(h, { module: j.what, since: t, crew: CREWED.includes(j.what) && idle(run) > 0, steady: false, dim: false })
    run.mail.push({ type: 'ready', what: j.what, staffed: h.crew, sent: t, arrives: t })
  }
}

function beginTurn(run: Run) {
  run.turn += 1
  const t = run.turn, edge = run.stop === N.worlds && t === nextTurn(run)
  earthReceives(run)
  finish(run)
  for (const c of run.colonies) {
    if (t !== c.turn + N.thanksAfter || c.state !== 'strong' || c.helped) continue
    c.thanked = true
    run.containers += N.thanks
    run.mail.push({ type: 'thanks', name: c.name, containers: N.thanks, sent: t, arrives: t })
  }
  run.atStop = !edge && nextTurn(run) === t
  if (run.atStop) arrive(run)
  if (edge) {
    run.stop += 1
    countAtHome(run)
    run.over = 'time'
    for (const m of run.mail) m.arrives = Math.min(m.arrives, t)
  }
  readMail(run)
  if (run.over) return
  run.log.push({ turn: t, food: 0, energy: 0, materials: 0, crews: 0, hull: 0, step: step(run), children: run.children, bought: [], hungry: false, dark: 0 })
  look(run)
}

/** What the telescope and the scouts show now stays known until you land again, also if one of them is gone by then. */
function look(run: Run) { run.eyes = { telescope: run.eyes.telescope || served(run, 'telescope'), scout: run.eyes.scout || run.focus === 'scout' } }
/** How many traits of each next world you know. */
export const traitsRead = (run: Run) => (run.eyes.telescope ? N.seen : 0) + (run.eyes.scout ? N.cardScout : 0)

function arrive(run: Run) {
  const before = run.stop < 0 ? 0 : delay(run)
  run.stop += 1
  if (run.stop > 0) {
    run.world = run.setup.worlds[run.stop][run.route ?? 0]
    countAtHome(run)
  }
  if (delay(run) > before && run.start === 'first') run.mail.push({ type: 'slower', delay: delay(run), sent: run.turn, arrives: run.turn })
  if (run.stop > 1 && worseAt(run.stop) > worseAt(run.stop - 1)) run.mail.push({ type: 'faster', worse: worseAt(run.stop), sent: run.turn, arrives: run.turn })
  run.offer = run.ahead[run.route ?? 0] ?? null
  const passed = run.ahead[run.route ? 0 : 1]
  if (passed) run.pile.push(passed)
  run.visited.push({ turn: run.turn, name: run.world.name, flaws: [...run.world.flaws], offer: run.offer, given: null })
  run.loads = loadsOf(run.world.flaws)
  run.route = run.answer = null
  run.turned = false
  run.eyes = { telescope: false, scout: false }
  deal(run)
}

/** Oldest first. Of letters that are equally old, the first one from a colony comes first. */
function readMail(run: Run) {
  const first = (m: Message) => Number(m.type !== 'colony')
  for (const m of run.mail.filter((x) => x.arrives <= run.turn).sort((a, b) => a.arrives - b.arrives || a.sent - b.sent || first(a) - first(b))) {
    run.mail.splice(run.mail.indexOf(m), 1)
    run.news.push(m)
  }
}

function endTurn(run: Run) {
  if (offerAsks(run)) no('Answer the offer first.')
  if (run.atStop && !lastStop(run) && run.route === null) no('Pick the next world first.')
  const here = colonyHere(run)
  if (here && !(here.sent && here.state === 'dead')) run.mail.push({ type: 'colony', name: here.name, left: here.left, natives: here.natives, alive: here.alive, state: here.state, sent: run.turn, arrives: run.turn + N.colonyNews })
  year(run)
  if (run.crews <= 0) {
    run.over = 'lost'
    return
  }
  if (run.atStop) run.need = worsen(run)
  beginTurn(run)
}

// ------------------------------------------------------------------------------------------------ the end of a run
/** What counts for each side, and its stars. A ship with nobody aboard has lost: no side gets a star. */
export function result(run: Run): Record<Side, { count: number; stars: number }> {
  const worlds = run.colonies.reduce((sum, c) => sum + (c.state === 'strong' ? N.points[0] : c.state === 'struggling' ? N.points[1] : 0), 0)
  const of = (side: Side, count: number) => ({ count, stars: run.over === 'lost' ? 0 : N.stars[side].filter((x) => count >= x).length })
  return { class: of('class', run.children), worlds: of('worlds', worlds), ship: of('ship', run.crews) }
}

// ------------------------------------------------------------------------------------------------ what the player does
/** Materials and turns for a job on this hex, or why it cannot be done. */
export function price(run: Run, q: number, r: number, what: Module | 'hull'): { cost: number; turns: number; grows: boolean; changes: Module | null } | string {
  const h = hexAt(run, q, r), n = run.hexes.length
  if (what !== 'hull' && !BUILDABLE.includes(what)) return what === 'antenna' ? 'One antenna is enough, and it stays where it is.' : 'You can build homes, a farm, a reactor, a workshop, a telescope or an empty room.'
  if (h && what === 'hull') return 'There is a room here already.'
  if (h?.module === 'antenna') return 'The antenna stays: without it no message would reach you.'
  if (h && h.module === what) return what === 'homes' ? 'There are homes here already.' : `There is a ${what} here already.`
  if (jobAt(run, q, r)) return 'Your people are working on this room.'
  if (!h && !run.hexes.some((x) => touches(x, { q, r }))) return 'A new room must touch the ship.'
  if (!h && n >= N.maxHull) return `The ship cannot have more than ${N.maxHull} rooms.`
  const off = (served(run, 'workshop') ? N.workshop : 0) + (run.focus === 'build' ? N.cardBuild : 0)
  const part = (x: number) => Math.max(N.cheapest, x - off)
  return {
    cost: (h ? 0 : part(n)) + (what === 'hull' ? 0 : part(N.module)),
    turns: (h ? 0 : N.hexTurns) + (what === 'hull' ? 0 : N.moduleTurns), grows: !h, changes: h?.module ?? null,
  }
}

const ONLY_HERE = 'A container can leave only from a world.', ONE_EACH = 'One container has left from this world already.'
/** Why this container is not there: a sealed one, or one that you fill from a store. */
const packProblem = (run: Run, from: Store | 'container') =>
  from === 'container' ? (run.containers ? null : 'You have no sealed container.') : run.stores[from] < N.container ? `This takes ${N.container} ${from}, and you have ${run.stores[from]}.` : null
/** Why no container can go home from here, or null. from: a sealed one, or the hold. */
export function sendProblem(run: Run, from: 'container' | 'hold'): string | null {
  if (!run.atStop) return ONLY_HERE
  if (run.stop === 0) return 'You are still on Earth.'
  return given(run) ? ONE_EACH : packProblem(run, from === 'hold' ? wantedStore(run) : from)
}

/** Every command, and of how many words it has at most. */
const WORDS: Record<string, number> = { end: 1, build: 3, crew: 3, load: 3, drop: 3, open: 2, leave: 2, home: 2, ask: 2, help: 3, focus: 2, offer: 2, route: 2 }
/** Do one command, or throw a Refusal that says why not. A refused command changes nothing. */
export function act(run: Run, command: string): void {
  if (run.over) no('This run is over.')
  const words = command.trim().toLowerCase().replace(/(\d)\s*,\s*(?=-?\d)/g, '$1,').split(/\s+/), [verb, a = '', b = ''] = words, most = Object.hasOwn(WORDS, verb) ? WORDS[verb] : 0
  if (!most) no(`I do not know "${verb}".`)
  if (words.length > most) no(`That is too long. I understand only the beginning: "${words.slice(0, most).join(' ')}".`)
  const whole = (x: string) => (/^\d+$/.test(x) ? Number(x) : 0)
  const store = (x: string): Store => STORES.find((s) => s === x) ?? no('Say food, energy or materials.')
  const place = (): [number, number] => {
    const m = a.match(/^(-?\d+),(-?\d+)$/)
    return m ? [Number(m[1]), Number(m[2])] : no('Say which room, for example 2,1.')
  }
  const colony = (): Colony => run.colonies[whole(a) - 1] ?? no(run.colonies.length ? 'Say which colony, by its number.' : 'You have no colony yet.')
  const take = (what: Store, n: number) => { run.stores[what] += Math.max(0, Math.min(n, capacity(run) - stored(run))) }
  const stopOnly = () => { if (!run.atStop) no('You cannot do that in flight. Wait until you land.') }
  switch (verb) {
    case 'end':
      endTurn(run)
      break
    case 'build': {
      const [q, r] = place(), what = b as Module | 'hull', p = price(run, q, r, what)
      if (typeof p === 'string') return no(p)
      if (run.jobs.length) no(`Your people build one thing at a time. They are busy until turn ${run.jobs[0].done}.`)
      if (run.stores.materials < p.cost) no(`That costs ${p.cost} materials, and you have ${run.stores.materials}.`)
      run.stores.materials -= p.cost
      const h = hexAt(run, q, r)
      if (h) Object.assign(h, { module: null, crew: false, steady: false, dim: false })
      run.jobs.push({ q, r, what, grows: p.grows, started: run.turn, done: run.turn + p.turns })
      run.log.at(-1)!.bought.push(p.changes ? `${p.changes} to ${what}` : what)
      break
    }
    case 'crew': {
      const [q, r] = place(), h = hexAt(run, q, r)
      if (jobAt(run, q, r)) no(CREWED.includes(jobAt(run, q, r)!.what as Module) ? 'Your people are still building here. A free crew starts by itself when it is ready.' : 'Your people are still building here.')
      if (!h?.module || !CREWED.includes(h.module)) return no('Only farms, reactors and workshops need a crew.')
      if (b !== 'on' && b !== 'off') return no('Say on or off.')
      if (h.crew === (b === 'on')) return no(b === 'on' ? 'A crew works here already.' : 'Nobody works here.')
      if (b === 'on' && idle(run) < 1) return no('Every crew has work. Take one off another room first.')
      h.crew = b === 'on'
      break
    }
    case 'load': {
      stopOnly()
      const what = store(a), n = b ? whole(b) : 1
      if (n < 1) no('Say how many supplies.')
      if (n > run.loads) no(run.loads ? `Only ${left(run.loads)} here.` : 'No supplies are left here.')
      const fit = Math.ceil((capacity(run) - stored(run)) / N.load)
      if (n > fit) no(fit > 0 ? `Only ${fit} ${fit === 1 ? 'supply fits' : 'supplies fit'} into your storage.` : 'The storage is full.')
      for (let i = 0; i < n; i++) take(what, N.load)
      run.loads -= n
      break
    }
    case 'drop': {
      const what = store(a), n = whole(b)
      if (n < 1) no('Say how much.')
      if (n > run.stores[what]) no(`You have ${run.stores[what]} ${what}.`)
      run.stores[what] -= n
      break
    }
    case 'open': {
      const what = store(a)
      if (!run.containers) no('You have no sealed container.')
      if (stored(run) >= capacity(run)) no('The storage is full.')
      run.containers -= 1
      take(what, N.container)
      break
    }
    case 'leave': {
      stopOnly()
      const n = whole(a)
      if (run.stop === 0) no('You are still on Earth. From the first world on you can leave people.')
      if (n < 1) no('Say how many crews.')
      if (run.crews - n < N.mustStay) no(`At least ${N.mustStay} crew must stay aboard.`)
      const done = closed(colonyHere(run))
      if (done) no(`${done} Nobody can join them now.`)
      loseCrews(run, n)
      settle(run, n)
      break
    }
    case 'home': {
      if (a !== 'container' && a !== 'hold') return no('Say container or hold.')
      const problem = sendProblem(run, a)
      if (problem) no(problem)
      if (a === 'container') run.containers -= 1
      else run.stores[wantedStore(run)] -= N.container
      run.visited.at(-1)!.given = 'Earth'
      fly(run, N.containerSteps, 'container')
      break
    }
    case 'ask': {
      const c = colony(), x = ask(run, c)
      if (x.problem) no(x.problem)
      deliver(run, c, x.hurried, false)
      break
    }
    case 'help': {
      const c = colony(), what = b === 'container' ? b : STORES.find((s) => s === b) ?? no('Say food, energy, materials or container.'), problem = helpProblem(run, c, what)
      if (problem) no(problem)
      if (what === 'container') run.containers -= 1
      else run.stores[what] -= N.container
      run.visited.at(-1)!.given = c.name
      c.helped = true
      c.state = 'strong'
      run.mail = run.mail.filter((m) => m.type !== 'sent' || m.name !== c.name) // one letter for both: the help is the news
      write(run, { type: 'mended', name: c.name })
      break
    }
    case 'focus': {
      stopOnly()
      const card = CARDS.find((c) => c === a) ?? no('Say build, grow or scout.')
      if (run.focus === card) no('This is your bonus already.')
      if (run.turned) no('You have changed the bonus here already. You can do that once at each world.')
      run.focus = card
      run.turned = true
      look(run)
      break
    }
    case 'offer': {
      stopOnly()
      if (a !== 'yes' && a !== 'no') return no('Say yes or no.')
      const problem = offerProblem(run, a)
      if (problem) no(problem)
      answerOffer(run, a === 'yes')
      break
    }
    case 'route':
      stopOnly()
      if (lastStop(run)) no('This is the last world. Next comes the edge.')
      if (a !== 'left' && a !== 'right') no('Say left or right.')
      run.route = a === 'left' ? 0 : 1
      break
  }
  run.commands.push(words.join(' '))
}
