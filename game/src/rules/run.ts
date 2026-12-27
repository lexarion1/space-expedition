/** The rules of stage 2, without any graphics. The text of these rules is builds/02_near-zone/rules.md.
 *
 * A Run holds the whole truth, also what the player may not know. Screens, texts and simulated players never read it:
 * they read view.ts. A run changes only through act(), with commands such as "build 2,1 farm" or "end".
 * The same seed, start and commands always give the same run.
 *
 * There are two clocks. `turn` is the turn of the ship, and the launch is turn 1. `outside` is how many turns have passed outside since then.
 * Everything that is not aboard goes by the time outside: here such a moment is always called `out` or `due`.
 */
import { N, type Improvement, type Module, type Store, type Sun } from './numbers.ts'
import { makeSetup, sure, SUNS, TRAITS, type Offer, type Setup, type World } from './world.ts'

export type { Store }
export type Start = 'first' | 'full'
export type State = 'dead' | 'struggling' | 'strong'
export type Side = 'class' | 'worlds' | 'ship'
export const STORES: Store[] = ['food', 'energy', 'materials']
export const BUILDABLE: Module[] = ['homes', 'farm', 'reactor', 'workshop', 'telescope', 'lab']
export const CREWED: Module[] = ['farm', 'reactor', 'workshop', 'lab']
/** One of these is enough. */
export const ONCE: (Module | 'hull')[] = ['workshop', 'telescope']
const LOUD: Module[] = ['reactor', 'workshop']

/** steady: its crew was here at the end of the last turn, so it works now. dim: it had no light then. since: the turn the room was ready. */
export interface Hex { q: number; r: number; module: Module | null; crew: boolean; steady: boolean; dim: boolean; since: number }
export interface Job { q: number; r: number; what: Module | 'hull'; grows: boolean; started: number; done: number }
/** People you left on a world, or found there. stop: the number of the world, 1 for the first one. turn, out: when you were there, on both clocks. */
export interface Colony {
  name: string; stop: number; turn: number; out: number; flaws: boolean[]
  left: number // crews you left
  natives: number // crews who lived there already
  alive: number; state: State
  wanted: boolean // the world has what Earth looks for
  sent: { turn: number; steps: number; hurried: boolean; taken: boolean } | null // its delivery. taken: Earth took it without asking you
  helped: boolean; thanked: boolean
}
/** Something that flies to Earth. sent: the turn of the ship on which it left. out, due: when it left and when it arrives, in time outside. of: the colony it comes from. */
export interface Flying { sent: number; out: number; due: number; steps: number; what: 'container' | 'offer' | 'colony'; of?: string }
/** Everything the player ever reads. sent: the turn of the ship on which it was written. arrives: the one on which you read it, 0 before that. out, due: the same two moments in time outside, so v.outside - out is how old a letter is. */
export type Message = { sent: number; arrives: number; out: number; due: number } & Words
type Words =
  | { type: 'home'; step: number; lost: number; left: number } // the teacher, after children were lost. left: children who still come
  | { type: 'fed'; steps: number; what: Flying['what']; of?: string; was: number; step: number } // the teacher, when something has arrived. was: the need just before that, below 0 it was stored
  | { type: 'taken'; name: string; state: State } // the office: Earth has taken a delivery
  | { type: 'colony'; name: string; left: number; natives: number; alive: number; state: State } // the first letter of a colony
  | { type: 'thanks'; name: string; containers: number }
  | { type: 'mended'; name: string } // a colony that you helped
  | { type: 'sent'; name: string; hurried: boolean } // a colony that you asked for its delivery
  | { type: 'echo'; name: string; offer: Offer; answer: 'yes' | 'no' } // what became of an offer. name: the world
  | { type: 'lost'; name: string } // a colony that died of a hurry
  | { type: 'slower'; delay: number }
  | { type: 'grown'; name: string } // the seed boxes have made this colony strong
  | { type: 'ready'; what: Module | 'hull'; staffed: boolean; empty: boolean } // empty: it needs a crew, and nobody was free
  | { type: 'born'; crews: number }
  | { type: 'hungry'; died: boolean; free: number }
  | { type: 'dark'; modules: Module[] }
/** One line for each turn, as economy.md asks: how it stood when the turn was over. began: and when it began. */
export interface LogLine { began: { food: number; energy: number; materials: number; crews: number; hull: number }; turn: number; food: number; energy: number; materials: number; knowledge: number; crews: number; hull: number; step: number; children: number; bought: string[]; hungry: boolean; dark: number }

export interface Run {
  seed: number; start: Start; setup: Setup; commands: string[]
  turn: number; outside: number; ticks: number; over: false | 'time' | 'lost' // ticks: how many turns passed outside when this turn began
  hexes: Hex[]; jobs: Job[]; crews: number; stores: Record<Store, number>; containers: number
  knowledge: number; learned: string[] // the keys of the improvements, in the order in which you bought them
  payable: Record<string, number> // the turn on which you could pay for this improvement for the first time, or for the first time after a purchase: see forget()
  drift: number // turns that the drifting engine takes off each flight
  growth: number; hungry: number
  stop: number // 0 on Earth, then the number of the last world you reached
  sun: Sun | null; picks: (0 | 1)[] // picks: the sun you flew to, at each choice between two
  route: 0 | 1 | null; flight: { land: number; of: number; hole: boolean } | null // land: the turn on which you land. of: the whole length
  world: World; atStop: boolean; loads: number; allLoads: number
  probes: boolean; maps: boolean // do the survey probes and the landing maps work on this world?
  read: number // how many traits of each next world a telescope has shown since you landed. That stays known
  pile: Offer[]; ahead: (Offer | null)[] // what is still in the pile, and what the two next worlds offer
  offer: Offer | null; answer: 'yes' | 'no' | null // here, at this stop
  need: number // the step at home. Below 0 it is stored
  children: number; flying: Flying[]; counts: { turn: number; stop: number; step: number; lost: number }[] // one line for each arrival
  visited: { turn: number; name: string; flaws: boolean[]; rock: boolean; sun: Sun | null; given: string[] }[] // given: where the containers of this world flew to: Earth, or a colony
  colonies: Colony[]; mail: Message[]; news: Message[]
  log: LogLine[]
}

export class Refusal extends Error {}
const no = (why: string): never => { throw new Refusal(why) }
const left = (loads: number) => (loads ? `${loads} ${loads === 1 ? 'supply is' : 'supplies are'} left` : 'none are left')

// ------------------------------------------------------------------------------------------------ better rooms
const IMPROVEMENTS = new Map(N.tree.map((x) => [x.key, x]))
export const has = (run: Run, key: string) => run.learned.includes(key)
/** The number of an improvement if you have learned it, and 0 before that. */
const gain = (run: Run, ...keys: string[]) => keys.reduce((sum, k) => sum + (has(run, k) ? IMPROVEMENTS.get(k)!.value : 0), 0)
/** What the sun changes now: nothing on the way from Earth, and nothing any more at the edge. */
const sun = (run: Run, what: 'farm' | 'reactor' | 'lab' | 'beds' | 'loads' | 'rays') => (run.sun && run.over !== 'time' ? N.suns[run.sun][what] : 0)

/** What one room makes or saves now, with the sun and all that you have learned. homes: the beds, without loud neighbours. telescope: the traits it shows. */
export const makes = (run: Run): Record<Module, number> => ({
  homes: N.room + gain(run, 'double-decks') + sun(run, 'beds'), farm: N.farm + gain(run, 'tall-farms', 'night-harvest') + sun(run, 'farm'), reactor: N.reactor + gain(run, 'hot-core', 'twin-core') + sun(run, 'reactor'),
  workshop: N.workshop + gain(run, 'big-tools'), telescope: gain(run, 'big-mirror') || N.seen, antenna: 0, lab: N.lab + gain(run, 'second-bench') + sun(run, 'lab'),
})
export const needsCrew = (run: Run, m: Module | null | 'hull') => CREWED.includes(m as Module) && !(m === 'farm' && has(run, 'harvest-robots')) && !(m === 'reactor' && has(run, 'self-running-core'))
/** Turns between two births. */
export const birthTime = (run: Run) => gain(run, 'nursery') || N.birth
/** How many turns every flight is shorter now. */
export const faster = (run: Run) => gain(run, 'ion-engines', 'star-engines') + run.drift

/** learned, closed: you took the other one of level 3. later: it needs level 2 first. */
export function improvement(run: Run, x: Improvement): { state: 'learned' | 'open' | 'later' | 'closed'; problem: string | null } {
  const kind = N.tree.filter((y) => y.room === x.room), other = kind.find((y) => y.level !== 2 && y.key !== x.key && has(run, y.key)), first = kind.find((y) => y.level === 2)!
  if (has(run, x.key)) return { state: 'learned', problem: 'You have learned this already.' }
  if (x.level !== 2 && other) return { state: 'closed', problem: `You have picked ${other.name}, so this one is closed.` }
  if (x.level !== 2 && !has(run, first.key)) return { state: 'later', problem: `This needs ${first.name} first.` }
  return { state: 'open', problem: run.knowledge < x.price ? `This costs ${x.price} knowledge, and you have ${run.knowledge}.` : null }
}
function improve(run: Run, x: Improvement) {
  run.knowledge -= x.price
  run.learned.push(x.key)
  for (const h of run.hexes) if (h.crew && !needsCrew(run, h.module)) h.crew = h.steady = false
  if (run.atStop && run.stop > 0 && served(run, 'telescope')) prepare(run)
  look(run)
}
/** Note what you can pay for now and never could before. */
function notice(run: Run) { for (const x of N.tree) if (!(x.key in run.payable) && !improvement(run, x).problem) run.payable = { ...run.payable, [x.key]: run.turn } }
/** After a purchase the knowledge is gone, so what you cannot pay for any more is new again as soon as you can. What costs less than the one you bought stays known: you have just passed it over. Only if nothing else is open, it is new again too. */
function forget(run: Run, bought: Improvement) {
  const least = N.tree.some((x) => x.price >= bought.price && improvement(run, x).state === 'open') ? bought.price : 0
  run.payable = Object.fromEntries(Object.entries(run.payable).filter(([key]) => { const x = IMPROVEMENTS.get(key)!; return x.price < least || !improvement(run, x).problem }))
}
/** Survey probes and landing maps: they work on the turn on which you land, and at once if you buy them here. */
function prepare(run: Run) {
  if (has(run, 'survey-probes') && !run.probes) { run.probes = true; run.loads += gain(run, 'survey-probes'); run.allLoads += gain(run, 'survey-probes') }
  if (has(run, 'landing-maps') && !run.maps) {
    run.maps = true
    const c = colonyHere(run)
    if (c && !closed(c)) weigh(run, c)
  }
}

// ------------------------------------------------------------------------------------------------ small helpers
export const touches = (a: { q: number; r: number }, b: { q: number; r: number }) => {
  const q = a.q - b.q, r = a.r - b.r
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1
}
export const hexAt = (run: Run, q: number, r: number) => run.hexes.find((h) => h.q === q && h.r === r)
const jobAt = (run: Run, q: number, r: number) => run.jobs.find((j) => j.q === q && j.r === r)
export const capacity = (run: Run) => run.hexes.length * N.hold
export const stored = (run: Run) => run.stores.food + run.stores.energy + run.stores.materials
export const idle = (run: Run) => run.crews - run.hexes.filter((h) => h.crew).length
export const lastStop = (run: Run) => run.stop === N.worlds
/** Where the containers of this world have flown to. */
export const given = (run: Run) => run.visited.at(-1)!.given
/** How many containers may leave from this world, with those that have left. */
export const mayLeave = (run: Run) => (run.stop < 1 ? 0 : (served(run, 'workshop') && gain(run, 'container-press')) || 1)
export const works = (run: Run, h: Hex) => h.module !== null && (needsCrew(run, h.module) ? h.crew && h.steady : true)
/** Is there a room of this kind that worked through to this turn? What it made at the end of the last one counts now, so it needed light. */
export const served = (run: Run, m: Module) => run.hexes.some((h) => h.module === m && works(run, h) && !h.dim)
/** The store that Earth needs. */
export const wantedStore = (run: Run): Store => N.needs[run.setup.need].store

/** Turns outside that a message needs, one way. In a first campaign it grows with the stops you have reached, and the launch is the first of them. */
export function delay(run: Run): number {
  if (run.start === 'full') return N.delay
  const stop = run.stop + 1
  return stop < N.firstSlowStop ? 0 : stop < N.firstFullStop ? N.firstSlow : N.delay
}
/** Turns outside that something needs to reach Earth. */
export const travel = (run: Run) => Math.max(1, delay(run))

/** Places in the homes on this hex, if the ship looked like this. */
export function bedsAt(run: Run, hexes: readonly { q: number; r: number; module: Module | null }[], h: { q: number; r: number }): number {
  const loud = hexes.filter((x) => x.module && LOUD.includes(x.module) && touches(x, h)).length
  return Math.max(0, makes(run).homes - N.loud * loud)
}
export const beds = (run: Run, dark: Hex[] = []) =>
  run.hexes.filter((h) => h.module === 'homes' && !dark.includes(h)).reduce((sum, h) => sum + bedsAt(run, run.hexes, h), 0)

// ------------------------------------------------------------------------------------------------ the way
/** One of the two routes that lead on from the last stop. length: what was rolled, with what the sun changes. */
export interface Way { world: World; sun: Sun; newSun: boolean; hole: boolean; length: number }
/** The two routes from the last stop, or null: after the sixth world there is only the edge. */
export function ways(run: Run): [Way, Way] | null {
  if (run.stop >= N.worlds) return null
  const choice = Math.floor(run.stop / 2), pair = run.setup.systems[run.stop % 2 ? (run.stop - 1) / 2 : choice]
  if (run.stop % 2 === 0) return pair.map((s): Way => ({ world: s.worlds[0], sun: s.sun, newSun: true, hole: s.hole, length: s.turns })) as [Way, Way]
  const here = pair[run.picks[choice]]
  return [0, 1].map((i): Way => ({ world: here.worlds[i + 1], sun: here.sun, newSun: false, hole: false, length: here.inner[i] + N.suns[here.sun].flight })) as [Way, Way]
}
const short = (run: Run, length: number) => Math.max(N.flight.min, length - faster(run))
/** The way to the next landing. left: turns of the ship. pace: how many turns pass outside in each of them. */
export interface Trip { land: number; left: number; pace: number }
/** This route, the one you picked, or the flight that you are on. If two are open, the longer one: nobody promises too much then. */
export function trip(run: Run, side = run.route): Trip {
  const to = (left: number, hole: boolean): Trip => ({ land: run.turn + left, left, pace: hole ? N.holeTime : 1 }), all = ways(run)
  if (run.over) return to(0, false)
  if (run.flight) return to(run.flight.land - run.turn, run.flight.hole)
  if (!all) return to(short(run, N.flight.edge), false)
  const [a, b] = all.map((w) => to(short(run, w.length), w.hole))
  return side !== null ? [a, b][side] : b.left > a.left || (b.left === a.left && b.pace < a.pace) ? b : a
}
/** The first and the last turn on which you can reach the edge on this route, with the engines of today. Flights that you do not see yet count with the shortest and the longest that is possible. From the choice of the last world on both are the same. */
export function edge(run: Run, side = run.route): [number, number] {
  const { land } = trip(run, side), next = side === null ? null : ways(run)?.[side]
  if (run.over || lastStop(run)) return [land, land]
  if (!next) { const [a, b] = [edge(run, 0), edge(run, 1)]; return [Math.min(a[0], b[0]), Math.max(a[1], b[1])] }
  const seen = run.setup.systems.slice(0, Math.floor(run.stop / 2) + 1).flat(), dark = seen.some((x) => x.hole) ? [] : [N.flight.hole] // the suns and the black hole that you have seen
  const later = [...N.flight.world].flatMap((n) => SUNS.filter((x) => !seen.some((y) => y.sun === x)).map((x) => n + N.suns[x].flight))
  let [first, last] = [land, land]
  for (let stop = run.stop + 1; stop <= N.worlds; stop++) {
    const all = stop === N.worlds ? [N.flight.edge] : stop % 2 === 0 ? [...N.flight.sun, ...dark] : stop === run.stop + 1 ? N.flight.world.map((n) => n + N.suns[next.sun].flight) : later
    first += short(run, Math.min(...all))
    last += short(run, Math.max(...all))
  }
  return [first, last]
}
/** Turns outside until the run ends, if that is known: from the last world on. */
const untilEnd = (run: Run) => { const t = trip(run); return run.over || lastStop(run) ? t.left * t.pace : Infinity }
/** The turn of the ship on which this moment outside comes, as far as you can tell now. */
export function shipTurn(run: Run, due: number): number {
  const t = trip(run), wait = due - run.outside, known = t.left * t.pace
  return wait <= known ? run.turn + Math.ceil(wait / t.pace) : t.land + wait - known
}

/** What you know of this world from afar: what is sure, and what a telescope has shown since you landed. Dust hides everything but what is sure. */
export function known(run: Run, w: Way): (boolean | null)[] {
  const open = w.world.look.filter((i) => !w.world.rock && sure(w.sun, i) === null), seen = N.suns[w.sun].dust ? [] : open.slice(0, run.read)
  return w.world.flaws.map((x, i) => (open.includes(i) && !seen.includes(i) ? null : x))
}
/** What the telescope shows now stays known until you land again, also if it is gone by then. */
function look(run: Run) { if (served(run, 'telescope')) run.read = makes(run).telescope }

// ------------------------------------------------------------------------------------------------ start of a run
export function newRun(seed: number, start: Start, setup: Setup = makeSetup(seed, start)): Run {
  const ship = N.ships[setup.ship]
  const run: Run = {
    seed, start, setup, commands: [], turn: 0, outside: 0, ticks: 0, over: false,
    hexes: ship.layout.map((h) => ({ ...h, crew: false, steady: false, dim: false, since: 0 })), jobs: [],
    crews: ship.crews, stores: { food: ship.food, energy: N.energy, materials: N.materials }, containers: 0,
    knowledge: 0, learned: [...ship.learned], payable: {}, drift: 0, growth: 0, hungry: 0,
    stop: -1, sun: null, picks: [], route: null, flight: null, world: { name: 'Earth', rock: false, flaws: TRAITS.map(() => false), look: [] },
    atStop: false, loads: 0, allLoads: 0, probes: false, maps: false, read: 0, pile: [...setup.offers], ahead: [], offer: null, answer: null,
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

/** Everything that you know of the next worlds, in one word. */
export const secrets = (run: Run) => JSON.stringify(ways(run)?.map((w) => known(run, w)) ?? [])
/** The run without its last command, or null if the player has learned something since. */
export function undo(run: Run): Run | null {
  const last = run.commands.at(-1)
  if (!last || last === 'end') return null
  const before = replay(run.seed, run.start, run.commands.slice(0, -1), run.setup)
  return secrets(before) === secrets(run) ? before : null
}

// ------------------------------------------------------------------------------------------------ the need at home
const stepNow = (need: number) => Math.max(0, need)
export const step = (run: Run) => stepNow(run.need)
const relieve = (need: number, steps: number) => Math.max(-N.storedSteps, need - steps)
export const WORST = N.lost.length - 1
/** The children who are lost if it is that bad when you arrive. */
const lostAt = (run: Run, at: number) => Math.min(run.children, Math.max(0, N.lost[at] - gain(run, 'radio-school')))
/** Turns outside until it gets worse the next time. */
export const nextWorse = (run: Run) => N.worseEvery - (run.outside % N.worseEvery)
/** The step at home after so many turns outside, if nothing more is sent. In each of them it gets worse first, if it is time for that, and then steps come off. */
function needAfter(run: Run, wait: number): number {
  let need = run.need
  for (let t = run.outside + 1; t <= run.outside + wait; t++) {
    if (t % N.worseEvery === 0) need = Math.min(WORST, need + 1)
    for (const f of run.flying) if (f.due === t) need = relieve(need, f.steps)
  }
  return need
}

/** The colony that Earth takes from at the worst step: the one you left first that is alive and has sent nothing yet. */
export const nextTaken = (run: Run) => run.colonies.find((c) => c.state !== 'dead' && !c.sent) ?? null

export interface Ahead { step: number; stored: number; lost: number; takes: string | null }
/** How it will be at home when this trip ends, if nothing more is sent. lost: the children who will be missing then. */
export function homeAhead(run: Run, t: Trip): Ahead {
  const need = needAfter(run, t.left * t.pace), at = stepNow(need)
  return { step: at, stored: Math.max(0, -need), lost: lostAt(run, at), takes: at === WORST && !lastStop(run) ? nextTaken(run)?.name ?? null : null }
}

/** How many steps of a delivery count if it leaves now and flies for so many turns outside. What Earth cannot store when it arrives is lost. */
export function counting(run: Run, steps: number, wait = travel(run)): number {
  const need = needAfter(run, wait)
  return need - relieve(need, steps)
}

const write = (run: Run, m: Words, wait = 0, out = run.outside) => { run.mail.push({ ...m, sent: run.turn, arrives: 0, out, due: out + wait }) }
const fly = (run: Run, steps: number, what: Flying['what'], of?: string, wait = travel(run)) => { run.flying.push({ sent: run.turn, out: run.outside, due: run.outside + wait, steps, what, ...(of ? { of } : {}) }) }

/** One turn passes outside: first it gets worse on Earth, if it is time for that, and then what is due arrives. */
function tick(run: Run) {
  run.outside += 1
  if (run.outside % N.worseEvery === 0) run.need = Math.min(WORST, run.need + 1)
  for (const f of run.flying.filter((x) => x.due === run.outside)) {
    run.flying.splice(run.flying.indexOf(f), 1)
    const was = run.need
    run.need = relieve(was, f.steps)
    write(run, { type: 'fed', steps: f.steps, what: f.what, ...(f.of ? { of: f.of } : {}), was, step: step(run) }, delay(run))
  }
}

/** You arrive: the children of this step are lost, and at the worst step Earth helps itself. Not at the edge: there the run is over. */
function countAtHome(run: Run) {
  const at = step(run), lost = lostAt(run, at)
  run.children -= lost
  run.counts.push({ turn: run.turn, stop: run.stop, step: at, lost })
  if (lost) write(run, { type: 'home', step: at, lost, left: run.children }, delay(run))
  const c = at === WORST && run.stop <= N.worlds ? nextTaken(run) : null
  if (!c) return
  deliver(run, c, true, true)
  write(run, { type: 'taken', name: c.name, state: c.state })
}

// ------------------------------------------------------------------------------------------------ colonies
/** How much a colony sends depends on how many live there, and not on how they are. */
const sendsOf = (run: Run, c: Colony) => N.sends[stateOf(c.alive) !== 'strong' ? 'struggling' : c.wanted ? 'wanted' : 'strong'] + gain(run, 'good-advice')
const wantedHere = (run: Run, flaws: readonly boolean[]) => N.needs[run.setup.need].wants.every((i) => !flaws[i])
/** The colony on the world where you are now. */
export const colonyHere = (run: Run) => (run.atStop && run.stop > 0 ? run.colonies.find((c) => c.stop === run.stop) ?? null : null)
/** Why nobody can join this colony any more, or null. */
const closed = (c: Colony | null) => (c?.sent ? 'You have asked the people here already.' : c?.helped ? 'You have helped the people here already.' : null)
/** Turns outside until its delivery is ready. 0 or less: it is. */
export const readyIn = (run: Run, c: Colony) => c.out + N.readyAfter - gain(run, 'clear-line') - run.outside

/** The flaws that kill, in the order of the traits. Halden does not mind bad air: its people build domes. */
export const deadly = (flaws: readonly boolean[]) => flaws.flatMap((x, i) => (x && TRAITS[i] !== 'air' ? [i] : []))
/** What kills on this world. kills: the traits. maps: the one that landing maps make harmless, -1 for the rays of the sun, null if there is none. deaths: how many crews die in all. */
export function dangers(run: Run): { deaths: number; kills: number[]; rays: boolean; maps: number | null } {
  const all = deadly(run.world.flaws), rays = sun(run, 'rays'), maps = !run.maps ? null : all.length ? all[0] : rays ? -1 : null
  const kills = all.filter((i) => i !== maps), shines = rays > 0 && maps !== -1
  return { deaths: kills.length + (shines ? rays : 0), kills, rays: shines, maps }
}

/** Leave crews here, or find people who live here already. Everybody at this stop counts together, and the flaws only once. */
function settle(run: Run, crews: number, natives = 0) {
  let c = colonyHere(run)
  if (!c) run.colonies.push(c = { name: run.world.name, stop: run.stop, turn: run.turn, out: run.outside, flaws: [], left: 0, natives: 0, alive: 0, state: 'dead', wanted: false, sent: null, helped: false, thanked: false })
  c.left += crews
  c.natives += natives
  weigh(run, c)
}
function weigh(run: Run, c: Colony) {
  c.flaws = [...run.world.flaws]
  c.wanted = wantedHere(run, c.flaws)
  c.alive = c.natives + Math.max(0, c.left - dangers(run).deaths)
  c.state = stateOf(c.alive)
}
export const stateOf = (alive: number): State => (alive >= 2 ? 'strong' : alive ? 'struggling' : 'dead')

/** What a hurry makes of a colony. */
const fallen = (state: State): State => (state === 'strong' ? 'struggling' : 'dead')

/** What this colony would send now, and what that does to it. arrives: the turn of the ship on which that reaches Earth, as far as you can tell. hurried: it is not ready yet. problem: why you cannot ask. */
export interface Ask { steps: number; counts: number; hurried: boolean; after: State; arrives: number; problem: string | null }
export function ask(run: Run, c: Colony): Ask {
  const arrives = shipTurn(run, run.outside + travel(run)), over = c.state === 'dead' ? 'Nobody lives there any more.' : c.sent ? 'They have sent their delivery already.' : null
  if (over) return { steps: 0, counts: 0, hurried: false, after: c.state, arrives, problem: over }
  const hurried = readyIn(run, c) > 0, steps = sendsOf(run, c)
  const problem = travel(run) > untilEnd(run) ? 'It would reach Earth too late.' : c === colonyHere(run) && offerAsks(run) ? 'Answer the offer of this world first.'
    : c.state === 'struggling' && c.turn === run.turn ? 'They have only just begun here, and have nothing to send yet. You can ask them from the next turn on.' : null
  return { steps, counts: counting(run, steps), hurried, after: hurried ? fallen(c.state) : c.state, arrives, problem }
}

/** The delivery flies home. A hurry brings as much as patience, but the colony pays for it. */
function deliver(run: Run, c: Colony, hurried: boolean, taken: boolean) {
  const steps = sendsOf(run, c)
  fly(run, steps, 'colony', c.name)
  c.sent = { turn: run.turn, steps, hurried, taken }
  if (hurried) c.state = fallen(c.state)
  if (c.state === 'dead') {
    c.alive = 0
    write(run, { type: 'lost', name: c.name }, N.colonyNews)
  } else if (!taken) write(run, { type: 'sent', name: c.name, hurried }, N.colonyNews)
}

/** Why the container of this world cannot fly to this colony, or null. from: a sealed one, or a store. Without it: is there any way? */
export function helpProblem(run: Run, c: Colony, from?: Store | 'container'): string | null {
  if (c.state === 'dead') return 'Nobody lives there any more.'
  if (c.sent?.hurried) return 'You hurried them, and no container makes them strong again.'
  if (c.state === 'strong') return 'They need no help.'
  if (!run.atStop) return ONLY_HERE
  if (given(run).length >= mayLeave(run)) return allLeft(run)
  if (c === colonyHere(run) && offerAsks(run)) return 'Answer the offer of this world first.'
  if (!from) return run.containers || STORES.some((s) => run.stores[s] >= N.container) ? null : `This takes ${N.container} of one kind, or a sealed container.`
  return packProblem(run, from)
}

/** Seed boxes, and the containers of those who thank you. A gift comes on its day or never. */
function colonies(run: Run) {
  if (has(run, 'seed-boxes') && served(run, 'lab')) for (const c of run.colonies) {
    if (c.state !== 'struggling' || c.sent?.hurried || run.outside - c.out < gain(run, 'seed-boxes')) continue
    c.state = 'strong'
    write(run, { type: 'grown', name: c.name })
  }
  for (const c of run.colonies) {
    const due = c.out + N.thanksAfter
    if (due > run.outside || due <= run.outside - run.ticks || c.state !== 'strong' || c.helped) continue
    c.thanked = true
    run.containers += N.thanks
    write(run, { type: 'thanks', name: c.name, containers: N.thanks }, 0, due)
  }
}

// ------------------------------------------------------------------------------------------------ offers
/** Supplies on a world, without probes. */
export const loadsOf = (flaws: readonly boolean[], at: Sun | null) => N.loads + flaws.filter(Boolean).length * N.flawLoads + (at ? N.suns[at].loads : 0)
/** The traits that the old garden repairs: the first flaws, but nobody repairs the air or the gravity. */
export const mends = (flaws: readonly boolean[]) => flaws.flatMap((x, i) => (x && ['water', 'soil', 'temperature'].includes(TRAITS[i]) ? [i] : [])).slice(0, N.offers.garden.flaws)

/** Can this world offer this? stop: its number. */
export function fits(x: Offer, w: World, at: Sun, stop: number): boolean {
  const o = N.offers, enough = (n: number) => loadsOf(w.flaws, at) >= n
  switch (x) {
    case 'freighter': return enough(o.freighter.loads) && stop < N.worlds
    case 'valley': return enough(o.valley.loads) && !w.rock
    case 'village': return enough(o.village.loads) && deadly(w.flaws).length > 0 && !w.rock
    case 'settlers': return deadly(w.flaws).length > 0 && !w.rock
    case 'garden': return mends(w.flaws).length > 0 && !w.rock
    default: return true
  }
}
/** Deal what the two next worlds offer: each gets the top one of the pile that fits it. */
function deal(run: Run) {
  run.ahead = run.stop < 1 ? [] : (ways(run) ?? []).map((w) => {
    const i = run.pile.findIndex((x) => fits(x, w.world, w.sun, run.stop + 1))
    return i < 0 ? null : run.pile.splice(i, 1)[0]
  })
}

/** Why the player cannot say this to the offer of this world, or null. */
export function offerProblem(run: Run, side: 'yes' | 'no'): string | null {
  const o = N.offers, few = (n: number) => (run.loads < n ? `This needs ${n} supplies of this world, and ${left(run.loads)}.` : null)
  const poor = (n: number) => (run.stores.materials < n ? `This costs ${n} materials, and you have ${run.stores.materials}.` : null)
  if (!run.atStop || !run.offer) return 'Nobody offers you anything here.'
  if (run.answer) return 'You have answered this offer.'
  if (side === 'no') return run.offer === 'settlers' ? few(o.settlers.loads) : null
  switch (run.offer) {
    case 'wreck': return few(o.wreck.loads)
    case 'mine': return run.crews - o.mine.crews < N.mustStay ? `At least ${N.mustStay} crew must stay aboard.` : null
    case 'engine': return poor(o.engine.materials)
    case 'freighter': return few(o.freighter.loads)
    case 'valley': return run.crews + o.valley.crews > beds(run) ? 'A child needs a free bed, and your homes are full.' : few(o.valley.loads)
    case 'village': return few(o.village.loads)
    case 'garden': return closed(colonyHere(run)) ?? poor(o.garden.materials)
    default: return null
  }
}
/** Turns outside that the steps of this offer need to reach Earth. The freighter is slow, but never faster than a container. */
const offerTravel = (run: Run) => (run.offer === 'freighter' ? Math.max(travel(run), N.offers.freighter.turns) : travel(run))
/** What the offer of this world is worth now. steps: how many of its steps for Earth count. points: how many the people here bring if they stay, also if a colony of yours is here already. */
export function offerWorth(run: Run): { steps: number; points: number } {
  const o = run.offer && N.offers[run.offer], stay = o && 'alive' in o ? o.alive : 0, then = { ...run, colonies: run.colonies.map((c) => ({ ...c })) }
  if (stay) settle(then, 0, stay)
  return { steps: o && 'steps' in o ? counting(run, o.steps, offerTravel(run)) : 0, points: result(then).worlds.count - result(run).worlds.count }
}
/** Offers where also a No brings something to somebody. */
export const TWO_SIDED: Offer[] = ['wreck', 'sleepers', 'station', 'engine', 'valley', 'village', 'settlers']
/** The ship may not leave before the player has answered. */
export const offerAsks = (run: Run) => run.atStop && !!run.offer && !run.answer && (!offerProblem(run, 'yes') || (TWO_SIDED.includes(run.offer) && !offerProblem(run, 'no')))

function answerOffer(run: Run, yes: boolean) {
  const o = N.offers, what = run.offer!, steps = (n: number) => fly(run, n, 'offer', undefined, offerTravel(run))
  run.answer = yes ? 'yes' : 'no'
  switch (what) {
    case 'wreck': if (yes) { run.loads -= o.wreck.loads; run.crews += o.wreck.crews } else { run.containers += o.wreck.containers; steps(o.wreck.steps) } break
    case 'sleepers': if (yes) run.crews += o.sleepers.crews; else steps(o.sleepers.steps); break
    case 'mine': if (yes) { loseCrews(run, o.mine.crews); steps(o.mine.steps) } break
    case 'station': if (yes) run.knowledge += o.station.knowledge; else steps(o.station.steps); break
    case 'engine': if (yes) { run.stores.materials -= o.engine.materials; run.drift += o.engine.turns } else take(run, 'energy', o.engine.energy); break
    case 'freighter': if (yes) { run.loads -= o.freighter.loads; steps(o.freighter.steps) } break
    case 'valley': if (yes) { run.loads -= o.valley.loads; run.crews += o.valley.crews } else steps(o.valley.steps); break
    case 'village': if (yes) { run.loads -= o.village.loads; settle(run, 0, o.village.alive) } else run.crews += o.village.crews; break
    case 'settlers': if (yes) run.crews += o.settlers.crews; else { run.loads -= o.settlers.loads; settle(run, 0, o.settlers.alive) } break
    case 'garden': if (yes) repair(run)
  }
  if (yes ? what !== 'village' : TWO_SIDED.includes(what) && what !== 'settlers') write(run, { type: 'echo', name: run.world.name, offer: what, answer: run.answer }, N.colonyNews) // a colony writes itself, and where nothing changed nobody writes
}
/** The old garden: the first flaws are gone. The supplies stay as they were when the ship landed. */
function repair(run: Run) {
  const gone = mends(run.world.flaws), c = colonyHere(run)
  run.stores.materials -= N.offers.garden.materials
  run.world = { ...run.world, flaws: run.world.flaws.map((x, i) => x && !gone.includes(i)) }
  if (c) weigh(run, c)
}

// ------------------------------------------------------------------------------------------------ one year on the ship
/** food and energy: what comes in or goes out, before the storage is full. knowledge: what the labs bring. people: crews who eat. */
export interface Year { food: number; energy: number; knowledge: number; made: Record<'food' | 'energy', number>; used: { modules: number; engines: number; people: number }; dark: Hex[]; hungry: boolean; beds: number; born: boolean; birthIn: number | null }

/** What the end of this turn will do, with the crews where they are now. The screen shows it, and year() does it. */
export function forecast(run: Run): Year {
  const on = run.hexes.filter((h) => works(run, h)), lit = run.hexes.filter((h) => h.module !== null && (h.crew || !needsCrew(run, h.module))), uses = (h: Hex) => N.uses[h.module!], each = makes(run) // lit: also where a crew only starts
  const count = (list: Hex[], m: Module) => list.filter((h) => h.module === m).length
  const modules = lit.reduce((sum, h) => sum + uses(h), 0), engines = has(run, 'cold-engines') ? 0 : Math.ceil(run.hexes.length / N.perEngine) * N.engine
  const madeEnergy = count(on, 'reactor') * each.reactor
  let energy = madeEnergy - modules - engines, missing = -(run.stores.energy + energy)
  const dark: Hex[] = []
  for (const m of ['workshop', 'lab', 'telescope', 'homes', 'farm'] as Module[]) {
    for (const h of lit.filter((x) => x.module === m).sort((a, b) => b.since - a.since)) {
      if (missing <= 0) break
      dark.push(h)
      missing -= uses(h)
    }
  }
  if (run.stores.energy + energy < 0) energy = -run.stores.energy
  const light = on.filter((h) => !dark.includes(h)), madeFood = count(light, 'farm') * each.farm, sleep = has(run, 'sleeping-hall') && count(light, 'homes') > 0
  const people = run.crews - (sleep ? idle(run) : 0), food = madeFood - people, hungry = run.stores.food + food < 0
  const room = beds(run, dark), grows = !hungry && run.crews < room, gone = hungry && run.hungry >= N.freeHungry && idle(run) < 1 ? nextToGo(run) : null // knowledge comes last, so a lab whose crew has starved brings none
  return {
    food, energy, knowledge: count(light.filter((h) => h !== gone), 'lab') * each.lab, made: { food: madeFood, energy: madeEnergy }, used: { modules, engines, people }, dark, hungry, beds: room,
    born: grows && run.growth + 1 >= birthTime(run), birthIn: grows ? Math.max(1, birthTime(run) - run.growth) : null,
  }
}

/** What fits comes into the storage, and the rest is lost. */
const take = (run: Run, what: Store, n: number) => { run.stores[what] += Math.max(0, Math.min(n, capacity(run) - stored(run))) }

/** The year passes for the stores and the people. */
function live(run: Run): Year {
  const y = forecast(run), s = run.stores
  const add = (what: Store, n: number) => { if (n > 0) take(run, what, n); else s[what] += n }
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
  run.knowledge += y.knowledge
  for (const h of run.hexes) { h.steady = h.crew; h.dim = y.dark.includes(h) } // last of all: whoever has starved leaves an empty post
  return y
}

function year(run: Run): Year {
  const y = live(run), s = run.stores
  Object.assign(run.log.at(-1)!, { food: s.food, energy: s.energy, materials: s.materials, knowledge: run.knowledge, crews: run.crews, hull: run.hexes.length, step: step(run), children: run.children, hungry: y.hungry, dark: y.dark.length })
  return y
}

/** The post that is left first: in the workshops, then the labs, then farms and reactors, each time the newest one. */
function nextToGo(run: Run): Hex | null {
  const order = (h: Hex) => (h.module === 'workshop' ? 0 : h.module === 'lab' ? 1 : 2)
  return run.hexes.filter((x) => x.crew).sort((a, b) => order(a) - order(b) || b.since - a.since || Number(a.module === 'reactor') - Number(b.module === 'reactor'))[0] ?? null
}
/** Crews without work go first. */
function loseCrews(run: Run, n: number) {
  run.crews -= n
  while (idle(run) < 0) nextToGo(run)!.crew = false
}

/** How the stores go on until the next landing if the player changes nothing, with the crews who grow up and the rooms that get ready.
 *  short: the turn that a store cannot pay for any more, or null if it lasts until you land.
 *  low: the least of it before that, if nobody ever went hungry and no room dark. Below 0: so much is missing.
 *  born: the turn on which the next crew grows up, or null if that is later.
 *  starve: how many crews starve before you land.
 *  works: the turns, up to that landing, on which a lab or a telescope works. */
export function outlook(run: Run): Record<'food' | 'energy', { short: number | null; low: number }> & { born: number | null; starve: number; works: Record<'lab' | 'telescope', number[]> } {
  const { land } = trip(run), both = ['food', 'energy'] as const
  const out = { food: { short: null as number | null, low: run.stores.food }, energy: { short: null as number | null, low: run.stores.energy }, born: null as number | null, starve: 0, works: { lab: [] as number[], telescope: [] as number[] } }
  const copy = (stores: Run['stores']): Run => ({ ...run, stores, hexes: run.hexes.map((h) => ({ ...h })), jobs: [...run.jobs], mail: [] })
  const change = (y: Year) => ({ food: y.made.food - y.used.people, energy: y.made.energy - y.used.modules - y.used.engines })
  const next = (ship: Run) => { live(ship); ship.turn += 1; finish(ship) }
  for (const ship = copy({ ...run.stores }); ship.turn < land && ship.crews > 0;) {
    const y = forecast(ship), c = change(y)
    if (y.born) out.born ??= ship.turn + 1
    if (y.hungry && ship.hungry >= N.freeHungry) out.starve += 1
    for (const s of both) if (ship.stores[s] + c[s] < 0) out[s].short ??= ship.turn
    next(ship)
    for (const m of ['lab', 'telescope'] as const) if (served(ship, m)) out.works[m].push(ship.turn)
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
/** Jobs that are done: the room is there, and a crew without work starts in it by itself, if it needs one. */
function finish(run: Run) {
  const t = run.turn
  for (const j of run.jobs.filter((x) => x.done <= t)) {
    run.jobs.splice(run.jobs.indexOf(j), 1)
    let h = hexAt(run, j.q, j.r)
    if (!h) run.hexes.push(h = { q: j.q, r: j.r, module: null, crew: false, steady: false, dim: false, since: t })
    if (j.what !== 'hull') Object.assign(h, { module: j.what, since: t, crew: needsCrew(run, j.what) && idle(run) > 0, steady: false, dim: false })
    write(run, { type: 'ready', what: j.what, staffed: h.crew, empty: !h.crew && needsCrew(run, j.what) })
  }
}

/** y: the year that has just passed. There was none before the launch. */
function beginTurn(run: Run, y?: Year) {
  run.turn += 1
  run.ticks = !y ? 0 : run.flight!.hole ? N.holeTime : 1
  for (let i = 0; i < run.ticks; i++) tick(run)
  if (y?.dark.length) write(run, { type: 'dark', modules: y.dark.map((h) => h.module!) })
  if (y?.hungry) write(run, { type: 'hungry', died: run.hungry > N.freeHungry, free: Math.max(0, N.freeHungry - run.hungry) })
  if (y?.born) write(run, { type: 'born', crews: run.crews })
  finish(run)
  colonies(run)
  if (!run.flight || run.flight.land === run.turn) arrive(run)
  readMail(run)
  if (run.over) return
  run.log.push({ began: { ...run.stores, crews: run.crews, hull: run.hexes.length }, turn: run.turn, food: 0, energy: 0, materials: 0, knowledge: 0, crews: 0, hull: 0, step: step(run), children: run.children, bought: [], hungry: false, dark: 0 })
  look(run)
}

function arrive(run: Run) {
  const before = run.stop < 0 ? 0 : delay(run), way = run.stop < 0 ? null : ways(run)?.[run.route!]
  run.stop += 1
  run.flight = null
  if (run.stop > N.worlds) { // the edge
    countAtHome(run)
    run.over = 'time'
    for (const m of run.mail) m.due = Math.min(m.due, run.outside)
    return
  }
  run.atStop = true
  Object.assign(run, { probes: false, maps: false, read: 0 })
  if (way) {
    run.world = way.world
    run.sun = way.sun
    countAtHome(run)
    if (served(run, 'lab')) run.knowledge += gain(run, 'field-lab')
  }
  if (delay(run) > before && run.start === 'first') write(run, { type: 'slower', delay: delay(run) })
  run.offer = run.ahead[run.route ?? 0] ?? null
  const passed = run.ahead[run.route ? 0 : 1]
  if (passed) run.pile.push(passed)
  run.visited.push({ turn: run.turn, name: run.world.name, flaws: [...run.world.flaws], rock: run.world.rock, sun: run.sun, given: [] })
  run.loads = run.allLoads = loadsOf(run.world.flaws, run.sun)
  run.route = run.answer = null
  if (way && served(run, 'telescope')) prepare(run)
  deal(run)
}

/** What was written first comes first, also if two turns have passed outside. Of letters that are equally old, the first one from a colony comes first. */
function readMail(run: Run) {
  const first = (m: Message) => Number(m.type !== 'colony')
  for (const m of run.mail.filter((x) => x.due <= run.outside).sort((a, b) => a.out - b.out || first(a) - first(b))) {
    run.mail.splice(run.mail.indexOf(m), 1)
    run.news.push({ ...m, arrives: run.turn })
  }
}

function endTurn(run: Run) {
  if (offerAsks(run)) no('Answer the offer first.')
  if (run.atStop && !lastStop(run) && run.route === null) no('Pick the next world first.')
  const here = colonyHere(run)
  if (here) write(run, { type: 'colony', name: here.name, left: here.left, natives: here.natives, alive: here.alive, state: here.state }, N.colonyNews)
  const y = year(run)
  if (run.crews <= 0) {
    run.over = 'lost'
    return
  }
  if (run.atStop) { // you fly on, and the length of the flight is fixed
    const { land, left, pace } = trip(run)
    run.flight = { land, of: left, hole: pace > 1 }
    if (ways(run)?.[0].newSun) run.picks.push(run.route!)
    run.atStop = false
  }
  beginTurn(run, y)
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
  if (what !== 'hull' && !BUILDABLE.includes(what)) return what === 'antenna' ? 'One antenna is enough, and it stays where it is.' : 'You can build homes, a farm, a reactor, a workshop, a telescope, a lab or an empty room.'
  if (h && what === 'hull') return 'There is a room here already.'
  if (h?.module === 'antenna') return 'The antenna stays: without it no message would reach you.'
  if (h && h.module === what) return what === 'homes' ? 'There are homes here already.' : `There is a ${what} here already.`
  if (jobAt(run, q, r)) return 'Your people are working on this room.'
  if (!h && !run.hexes.some((x) => touches(x, { q, r }))) return 'A new room must touch the ship.'
  if (!h && n >= N.maxHull) return `The ship cannot have more than ${N.maxHull} rooms.`
  if (ONCE.includes(what) && (run.hexes.some((x) => x.module === what) || run.jobs.some((j) => j.what === what))) return `One ${what} is enough, and ${run.jobs.some((j) => j.what === what) ? 'your people are building it' : 'you have one'}.`
  const tools = served(run, 'workshop'), off = tools ? makes(run).workshop : 0, part = (x: number) => Math.max(N.cheapest, x - off)
  return {
    cost: (h ? 0 : part(n)) + (what === 'hull' ? 0 : part(N.module)),
    turns: Math.max(1, (h ? 0 : N.hexTurns) + (what === 'hull' ? 0 : N.moduleTurns) - (tools ? gain(run, 'fast-hands') : 0)), grows: !h, changes: h?.module ?? null,
  }
}

const ONLY_HERE = 'A container can leave only from a world.'
const allLeft = (run: Run) => (given(run).length > 1 ? `${given(run).length} containers have left from this world already.` : 'One container has left from this world already.')
/** Why this container is not there: a sealed one, or one that you fill from a store. */
const packProblem = (run: Run, from: Store | 'container') =>
  from === 'container' ? (run.containers ? null : 'You have no sealed container.') : run.stores[from] < N.container ? `This takes ${N.container} ${from}, and you have ${run.stores[from]}.` : null
/** Why no container can go home from here, or null. from: a sealed one, or the hold. */
export function sendProblem(run: Run, from: 'container' | 'hold'): string | null {
  if (!run.atStop) return ONLY_HERE
  if (run.stop === 0) return 'You are still on Earth.'
  return given(run).length >= mayLeave(run) ? allLeft(run) : packProblem(run, from === 'hold' ? wantedStore(run) : from)
}

/** Every command, and of how many words it has at most. */
const WORDS: Record<string, number> = { end: 1, build: 3, crew: 3, load: 3, drop: 3, open: 2, leave: 2, home: 2, ask: 2, help: 3, improve: 2, offer: 2, route: 2 }
const PLURAL: Partial<Record<Module, string>> = { farm: 'farms', reactor: 'reactors' }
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
      const [q, r] = place(), h = hexAt(run, q, r), job = jobAt(run, q, r)
      if (job) no(needsCrew(run, job.what) ? 'Your people are still building here. A free crew starts by itself when it is ready.' : 'Your people are still building here.')
      if (!h?.module || !CREWED.includes(h.module)) return no('Only farms, reactors, workshops and labs need a crew.')
      if (!needsCrew(run, h.module)) return no(`Your ${PLURAL[h.module]} need no crew any more.`)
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
      for (let i = 0; i < n; i++) take(run, what, N.load)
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
      take(run, what, N.container)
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
      given(run).push('Earth')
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
      given(run).push(c.name)
      c.helped = true
      c.state = 'strong'
      run.mail = run.mail.filter((m) => m.type !== 'sent' || m.name !== c.name) // one letter for both: the help is the news
      write(run, { type: 'mended', name: c.name }, N.colonyNews)
      break
    }
    case 'improve': {
      const x = IMPROVEMENTS.get(a) ?? no('Say which improvement, for example tall-farms.'), { problem } = improvement(run, x)
      if (problem) no(problem)
      improve(run, x)
      forget(run, x)
      run.log.at(-1)!.bought.push(x.name.toLowerCase())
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
  if (['end', 'improve', 'offer'].includes(verb)) notice(run)
  run.commands.push(words.join(' '))
}
