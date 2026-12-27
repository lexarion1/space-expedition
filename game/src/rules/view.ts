/** What the player may know. The screen, the text game and the simulated players read only this, never the Run.
 *
 * A `turn` here is always a turn of the ship, also where something happens outside: then it is the turn on which you hear of it, as far as you can tell now.
 * What counts in time outside says so.
 */
import { N, type Improvement, type Kind, type Level, type Module, type Need, type Ship, type Store, type Sun } from './numbers.ts'
import {
  act, ask, BUILDABLE, bedsAt, beds, capacity, colonyHere, counting, dangers, delay, edge, faster, forecast, given, has, helpProblem, hexAt, homeAhead, idle, improvement, known, lastStop, loadsOf, makes, mayLeave, mends, needsCrew, nextWorse, offerAsks, offerProblem, offerWorth, outlook, price, readyIn, result, secrets, sendProblem, shipTurn, step, stored, touches, travel, trip, wantedStore, ways, works,
  type Ahead, type Ask, type Colony, type Flying, type LogLine, type Message, type Run, type Side, type State, type Trip, type Way, type Year,
} from './run.ts'
import type { Offer } from './world.ts'
import { hindsight, type Missed } from './hindsight.ts'

/** One of the two next worlds, or the one you fly to. */
export interface Glimpse {
  name: string; sun: Sun; newSun: boolean // newSun: this flight leads to another sun
  rock: boolean // an asteroid
  traits: (boolean | null)[]; wanted: boolean | null; offer: Offer | null // null: you do not see this trait yet. true: it is a flaw. wanted: Earth looks for such a world, null: you cannot tell yet
  loads: number | null // supplies there, if you know enough to tell. null: you cannot tell yet
  turns: number; land: number // length of the flight with the engines of today, and the turn on which you land
  hole: boolean; outside: number // past the black hole? and how many turns pass outside until you land
  edge: [number, number] // the first and the last turn on which you can reach the edge this way, with the engines of today. Between the last two worlds they are the same
  home: Ahead // Earth when you land there, if you change nothing else
  ready: string[] // colonies that are not ready now and will be when you land there
  late: boolean // a delivery of people whom you leave there cannot be ready and reach Earth before the edge, as far as you can tell. If you hurry them it can
}
/** later: it needs level 2 first. closed: you took the other one. problem: why `improve` would be refused now. */
export interface TreeNode extends Improvement { state: 'learned' | 'open' | 'later' | 'closed'; problem: string | null }
/** steady: its crew was here when the turn began. waits: it needs a crew, and nobody works there. dark: it will have no light at the end of this turn. dim: it had none at the end of the last one, so it is of no use now. */
export interface HexView { q: number; r: number; module: Module | null; crew: boolean; steady: boolean; works: boolean; waits: boolean; dark: boolean; dim: boolean; beds: number; job: { what: Module | 'hull'; done: number } | null }
/** The offer of the world you are at. yes and no: why you cannot say it. asks: the ship may not leave before you answer. mends: the traits that the old garden would repair. steps, points: what it is worth now. */
export interface OfferView { what: Offer; answer: 'yes' | 'no' | null; yes: string | null; no: string | null; asks: boolean; mends: number[]; steps: number; points: number }
export interface ColonyView {
  id: number // for the commands
  name: string; stop: number; turn: number; left: number; natives: number; alive: number; state: State; wanted: boolean; here: boolean
  ask: Ask; late: boolean // its delivery cannot be ready and reach Earth before the edge, as far as you can tell
  ready: boolean; readyIn: number | null // turns outside until its delivery is ready, 0: it is. null: it has sent it, or nobody lives there
  waits: number | null // turns outside for which its delivery has been ready. null: it is not, or it has been sent
  sent: Colony['sent']; hurried: boolean // hurried: it never gets well again
  help: string | null // why the container of this world cannot fly to them
  helped: boolean; thanked: boolean; thanksAt: number | null // the turn on which its gift comes, if nothing changes
}
export interface HomeView {
  need: Need; store: Store; step: number; stored: number // stored: steps that Earth has in store
  every: number; next: number // it gets worse after so many turns outside, and so many are left until the next time
  children: number; ahead: ({ turn: number } & Ahead) | null // when you land. null: two routes are open, and they lead to different answers
  flying: (Flying & { arrives: number })[]; counts: Run['counts'] // arrives: the turn on which it reaches Earth
}
export interface Coming { turn: number; what: 'job' | 'born' | 'stop' | 'edge' | 'flying' | 'thanks'; module?: Module | 'hull'; name?: string; steps?: number }
/** number: 0 is Earth, the worlds are 1 to 6, the edge is the last one. turn: null as long as nobody can know it. */
export interface Place { kind: 'earth' | 'world' | 'edge'; number: number; turn: number | null; name: string | null; colony: number | null; sun: Sun | null; rock: boolean }
export interface View {
  seed: number; start: Run['start']; ship: Ship; need: Need; turn: number; over: Run['over']; delay: number; travel: number // delay, travel: turns outside that a letter and a container need
  outside: number // turns that have passed outside since the launch
  stores: Record<Store, number>; capacity: number; stored: number; containers: number
  knowledge: { have: number; each: number } // each: what the labs bring at the end of this turn
  tree: TreeNode[]; levels: Record<Kind, Level>
  makes: Record<Module, number> // what one room makes, saves, holds or shows now, with the sun and with all that you have learned
  sun: Sun | null // null: still at our own sun
  suns: { pair: [Sun, Sun] | null; picked: 0 | 1 | null }[] // the three choices of a sun. pair null: nobody has seen them yet. picked: where you flew, or null
  engines: { turns: number; found: boolean } // how many turns every flight is shorter now. found: the drifting engine is built in
  crews: number; idle: number; beds: number; year: Year
  land: number // the turn of the next landing. While two routes are open, it is the longer one. All that follows looks ahead until then
  readonly bornAt: number | null // the turn on which the next crew grows up, if the player changes nothing
  short: Record<'food' | 'energy', number | null> // the turn on which it is not enough any more, if the player changes nothing
  low: Record<'food' | 'energy', number> // the least that is left before you land. Below 0: so much is missing
  readonly starve: number // crews that starve before you land, if the player changes nothing
  readonly helps: Record<'food' | 'energy', boolean> // is there anything on the ship that helps against a shortage before you land?
  hexes: HexView[]; extra: { q: number; r: number; done: number; what: Module | 'hull' } | null
  stop: {
    number: number; world: { name: string; traits: boolean[]; wanted: boolean; rock: boolean }
    deaths: number; kills: number[]; rays: boolean // how many would die if you leave people here, which traits kill, and whether the dead sun kills one more. All of it after landing maps
    maps: number | null // the trait that landing maps make harmless here, -1: the rays, null: none
    loads: number; allLoads: number; offer: OfferView | null; colony: number | null; route: 0 | 1 | null; last: boolean
    send: { given: string[]; left: number; of: number; hold: string | null; container: string | null; counts: number } // given: where the containers of this world flew to. left, of: how many may still leave, out of how many. counts: how many steps of a container for Earth count
    next: [Glimpse, Glimpse] | null; edge: { turns: number; land: number } | null // edge: only after the last world
  } | null
  flight: { turn: number; world: Glimpse | null; hole: boolean; left: number; of: number } | null // turn: when you land. world: null on the way to the edge. left, of: turns until you land, and the whole length
  home: HomeView; colonies: ColonyView[]
  news: Message[]; readonly coming: Coming[]; places: Place[] // places: the stops where you have been, the one you fly to if it is picked, and the edge as the last one
  visited: { name: string; traits: boolean[]; given: string[]; rock: boolean; sun: Sun | null }[] // every world as it was when you landed, Earth first
  sides: Record<Side, { count: number; stars: number }> // as it stands now
  readonly missed: Missed | null // after the end: the one other decision that would have changed the most
  log: LogLine[] // your own ship, turn by turn
}

const wantedBy = (run: Run, traits: readonly (boolean | null)[]) => { const x = N.needs[run.setup.need].wants.map((i) => traits[i]); return x.includes(true) ? false : x.includes(null) ? null : true }

/** Turns outside from now to the edge on this way, at the most: a flight that you do not see yet counts as long as it can be. */
function toTheEdge(run: Run, side = run.route): number {
  if (side === null && ways(run)) return Math.max(toTheEdge(run, 0), toTheEdge(run, 1))
  const { land, left, pace } = trip(run, side), hole = run.stop < N.worlds - 2 && !run.setup.systems.slice(0, Math.floor(run.stop / 2) + 1).flat().some((x) => x.hole) // you still fly to another sun after that, and nobody has seen the black hole yet
  return left * pace + edge(run, side)[1] - land + (hole ? N.flight.hole * N.holeTime - Math.max(...N.flight.sun) : 0)
}
/** Is the delivery of people too late who settled, or will settle, on this turn outside? A clear line, which you can still learn on every turn, makes it ready sooner. Near the edge everything needs the full time to Earth. */
const tooLate = (run: Run, out: number, side = run.route) => !run.over && Math.max(0, out + N.readyAfter - N.tree.find((x) => x.key === 'clear-line')!.value - run.outside) + N.delay > toTheEdge(run, side)

function glimpse(run: Run, w: Way, side: 0 | 1): Glimpse {
  const traits = known(run, w), t = trip(run, side), outside = t.left * t.pace, sure = traits.filter((x) => x !== null)
  const probes = sure.length === traits.length && has(run, 'survey-probes') && outlook({ ...run, route: side }).works.telescope.includes(t.land) // they need a telescope that still has light when you land
  return {
    name: w.world.name, sun: w.sun, newSun: w.newSun, rock: w.world.rock, traits, wanted: wantedBy(run, traits), offer: run.ahead[side] ?? null,
    loads: sure.length < traits.length ? null : loadsOf(sure, w.sun) + (probes ? N.tree.find((x) => x.key === 'survey-probes')!.value : 0),
    turns: run.flight?.of ?? t.left, land: t.land, hole: w.hole, outside, edge: edge(run, side), home: homeAhead(run, t),
    ready: run.colonies.filter((c) => c.state !== 'dead' && !c.sent && readyIn(run, c) > 0 && readyIn(run, c) <= outside).map((c) => c.name), late: tooLate(run, run.outside + outside, side),
  }
}

/** takes: the colony that Earth will take from when you land. It is struggling then, so a later gift would not come. */
function colonyView(run: Run, c: Colony, i: number, takes: string | null): ColonyView {
  const wait = c.state === 'dead' || c.sent ? null : Math.max(0, readyIn(run, c)), t = trip(run), gift = c.out + N.thanksAfter - run.outside, at = shipTurn(run, run.outside + gift)
  // With seed boxes a struggling colony is strong in time for its gift, if a lab works then. After the next landing nobody can tell
  const old = N.tree.find((x) => x.key === 'seed-boxes')!.value, grows = c.state === 'struggling' && !c.sent?.hurried && !c.helped && has(run, 'seed-boxes') && gift > 0 && outlook(run).works.lab.some((x) => x <= at && run.outside + (x - run.turn) * t.pace >= c.out + old)
  const end = run.over ? 0 : t.left * t.pace + (lastStop(run) ? 0 : run.stop === N.worlds - 1 ? Math.max(N.flight.min, N.flight.edge - faster(run)) : Infinity) // turns outside until the edge, if you can tell
  return {
    id: i + 1, name: c.name, stop: c.stop, turn: c.turn, left: c.left, natives: c.natives, alive: c.alive, state: c.state, wanted: c.wanted, here: colonyHere(run) === c,
    ask: ask(run, c), late: tooLate(run, c.out), ready: wait === 0, readyIn: wait, waits: wait === 0 ? 0 - readyIn(run, c) : null, sent: c.sent && { ...c.sent }, hurried: !!c.sent?.hurried,
    help: helpProblem(run, c), helped: c.helped, thanked: c.thanked,
    thanksAt: !c.thanked && !c.helped && (c.state === 'strong' || grows) && gift > 0 && gift < end && (takes !== c.name || at <= t.land) ? at : null,
  }
}

const nodes = (run: Run): TreeNode[] => N.tree.map((x) => ({ ...x, ...improvement(run, x) }))
function levels(run: Run): Record<Kind, Level> {
  const out = { homes: 1, farm: 1, reactor: 1, workshop: 1, telescope: 1, antenna: 1, lab: 1, engines: 1 } as Record<Kind, Level>
  for (const x of N.tree) if (has(run, x.key)) out[x.room] = x.level // level 3 stands below level 2 in the table
  return out
}
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b)

export function view(run: Run): View {
  const y = forecast(run), job = run.jobs[0], t = run.turn, here = colonyHere(run), last = lastStop(run), way = trip(run), to = run.over ? null : ways(run)
  const routes = to && run.atStop ? [glimpse(run, to[0], 0), glimpse(run, to[1], 1)] as [Glimpse, Glimpse] : null, picked = to && run.route !== null ? routes?.[run.route] ?? glimpse(run, to[run.route], run.route) : null, end = run.over ? null : edge(run)
  const arrival = (x: Trip) => ({ turn: x.land, ...homeAhead(run, x) }), both = ([0, 1] as const).map((i) => arrival(trip(run, i)))
  const ahead = run.over ? { ...arrival(way), lost: 0, takes: null } : !routes || run.route !== null || same(both[0], both[1]) ? arrival(way) : null
  const colonies = run.colonies.map((c, i) => colonyView(run, c, i, ahead?.takes ?? null)), coming: Coming[] = [], danger = dangers(run), send = mayLeave(run)
  if (job) coming.push({ turn: job.done, what: 'job', module: job.what })
  if (!run.over) coming.push(last ? { turn: way.land, what: 'edge' } : { turn: way.land, what: 'stop', name: picked?.name })
  for (const f of run.flying) coming.push({ turn: shipTurn(run, f.due), what: 'flying', steps: f.steps, name: f.of })
  for (const c of colonies) if (c.thanksAt) coming.push({ turn: c.thanksAt, what: 'thanks', name: c.name })
  // Simulated players look at a ship thousands of times and rarely ask how long it will last, so that is worked out only then. The copy keeps it true when the run goes on.
  const then: Run = { ...run, stores: { ...run.stores }, hexes: run.hexes.map((h) => ({ ...h })), jobs: [...run.jobs], learned: [...run.learned] }
  let later: ReturnType<typeof outlook> | undefined, missed: Missed | null | undefined
  const see = () => (later ??= outlook(then)), sorted = () => { const at = see().born; return [...coming, ...(at ? [{ turn: at, what: 'born' } as const] : [])].filter((c) => c.turn > t && c.turn <= way.land).sort((a, b) => a.turn - b.turn) }
  const places: Place[] = run.visited.map((w, i) => ({ kind: i ? 'world' : 'earth', number: i, turn: w.turn, name: w.name, colony: colonies.find((c) => c.stop === i)?.id ?? null, sun: w.sun, rock: w.rock }))
  if (picked) places.push({ kind: 'world', number: run.stop + 1, turn: way.land, name: picked.name, colony: null, sun: picked.sun, rock: picked.rock })
  places.push({ kind: 'edge', number: N.worlds + 1, turn: run.over === 'time' ? way.land : end && end[0] === end[1] ? end[0] : null, name: null, colony: null, sun: null, rock: false })
  return {
    seed: run.seed, start: run.start, ship: run.setup.ship, need: run.setup.need, turn: t, outside: run.outside, over: run.over, delay: delay(run), travel: travel(run),
    stores: { ...run.stores }, capacity: capacity(run), stored: stored(run), containers: run.containers,
    knowledge: { have: run.knowledge, each: y.knowledge }, tree: nodes(run), levels: levels(run), makes: makes(run),
    sun: run.sun, suns: run.setup.systems.map((pair, i) => ({ pair: run.stop >= 2 * i ? [pair[0].sun, pair[1].sun] : null, picked: run.picks[i] ?? null })), engines: { turns: faster(run), found: run.drift > 0 },
    crews: run.crews, idle: idle(run), beds: beds(run), year: y, land: way.land,
    get bornAt() { return see().born },
    get short() { const x = see(); return { food: x.food.short, energy: x.energy.short } },
    get low() { const x = see(); return { food: x.food.low, energy: x.energy.low } },
    get starve() { return see().starve },
    get helps() { return { food: cure(then, this, 'food'), energy: cure(then, this, 'energy') } },
    hexes: run.hexes.map((h) => {
      const j = run.jobs.find((x) => x.q === h.q && x.r === h.r)
      return { q: h.q, r: h.r, module: h.module, crew: h.crew, steady: h.steady, works: works(run, h), waits: !j && !h.crew && needsCrew(run, h.module), dark: y.dark.includes(h), dim: h.dim, beds: h.module === 'homes' ? bedsAt(run, run.hexes, h) : 0, job: j ? { what: j.what, done: j.done } : null }
    }),
    extra: job?.grows ? { q: job.q, r: job.r, done: job.done, what: job.what } : null,
    stop: run.atStop && !run.over ? {
      number: run.stop, world: { name: run.world.name, traits: [...run.world.flaws], wanted: run.stop > 0 && !!wantedBy(run, run.world.flaws), rock: run.world.rock },
      ...danger, loads: run.loads, allLoads: run.allLoads,
      offer: run.offer && { what: run.offer, answer: run.answer, yes: run.answer ? null : offerProblem(run, 'yes'), no: run.answer ? null : offerProblem(run, 'no'), asks: offerAsks(run), mends: run.offer === 'garden' && !run.answer ? mends(run.world.flaws) : [], ...offerWorth(run) },
      colony: here ? run.colonies.indexOf(here) + 1 : null, route: run.route, last,
      send: { given: [...given(run)], left: Math.max(0, send - given(run).length), of: send, hold: sendProblem(run, 'hold'), container: sendProblem(run, 'container'), counts: counting(run, N.containerSteps) },
      next: routes, edge: last ? { turns: way.left, land: way.land } : null,
    } : null,
    flight: run.flight && !run.over ? { turn: way.land, world: picked, hole: run.flight.hole, left: way.left, of: run.flight.of } : null,
    home: { need: run.setup.need, store: wantedStore(run), step: step(run), stored: Math.max(0, -run.need), every: N.worseEvery, next: nextWorse(run), children: run.children, ahead, flying: run.flying.map((f) => ({ ...f, arrives: shipTurn(run, f.due) })), counts: run.counts.map((c) => ({ ...c })) },
    colonies, news: [...run.news].reverse(), get coming() { return sorted() }, places,
    visited: run.visited.map((w) => ({ name: w.name, traits: [...w.flaws], given: [...w.given], rock: w.rock, sun: w.sun })), sides: result(run), get missed() { return missed === undefined ? (missed = hindsight(then)) : missed }, log: run.log.map((x) => ({ ...x })),
  }
}

const HIDDEN = 'You see that only when you have done it.'
/** What the view would be after this command, or why it cannot be done. For words on a button: the run itself does not change, and nobody learns what the turn or a better telescope would show. */
export function tryOut(run: Run, ...commands: string[]): View | string {
  const copy = structuredClone(run), before = secrets(run)
  try {
    for (const c of commands) {
      act(copy, c)
      if (copy.commands.at(-1) === 'end' || secrets(copy) !== before) return HIDDEN
    }
  } catch (e) {
    return (e as Error).message
  }
  return view(copy)
}

/** full: the price without a workshop. beds: how many the ship gains or loses when this is ready. problem: why it cannot be built now. */
export interface Option { what: Module | 'hull'; cost: number; full: number; turns: number; beds: number; problem: string | null }

/** Everything that could be built on this hex, with what it costs and what it does to the beds. */
export function options(run: Run, q: number, r: number): Option[] {
  const sum = (hexes: { q: number; r: number; module: Module | null }[]) => hexes.reduce((n, h) => n + (h.module === 'homes' ? bedsAt(run, hexes, h) : 0), 0)
  const now = sum(run.hexes), rest = run.hexes.filter((h) => h.q !== q || h.r !== r)
  return ([...BUILDABLE, 'hull'] as (Module | 'hull')[]).flatMap((what) => {
    const p = price(run, q, r, what)
    if (typeof p === 'string') return []
    const problem = run.jobs.length ? `Your people are busy until turn ${run.jobs[0].done}.` : run.stores.materials < p.cost ? `${p.cost - run.stores.materials} materials short.` : null
    return [{ what, cost: p.cost, full: (p.grows ? run.hexes.length : 0) + (what === 'hull' ? 0 : N.module), turns: p.turns, beds: sum([...rest, { q, r, module: what === 'hull' ? null : what }]) - now, problem }]
  })
}

/** Free places next to the hull, where a new hex could go. */
export function rim(run: Run): { q: number; r: number }[] {
  const out: { q: number; r: number }[] = []
  for (const h of run.hexes) for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) {
    const p = { q: h.q + q, r: h.r + r }
    if (touches(h, p) && !hexAt(run, p.q, p.r) && !out.some((x) => x.q === p.q && x.r === p.r)) out.push(p)
  }
  return out.sort((a, b) => a.r - b.r || a.q - b.q)
}

/** Every room with something in it that your people could start now, wherever there is a place for it. */
const startable = (run: Run) => (run.jobs.length ? [] : [...run.hexes.filter((h) => h.module === null), ...rim(run)].flatMap((h) => options(run, h.q, h.r).filter((o) => !o.problem && o.what !== 'hull')))
/** What the player could do on this turn, besides waiting. build: a room with something in it. staff: a free crew and a room without one. learn: an improvement that you can pay for. */
export function canDo(run: Run, v = view(run)): { build: boolean; staff: boolean; learn: boolean } {
  return { build: startable(run).length > 0, staff: v.idle > 0 && v.hexes.some((h) => h.waits), learn: v.tree.some((x) => !x.problem) }
}

/** Is there anything on the ship that helps against a shortage before you land? A sealed container, a room that waits for a crew, one that would be ready in time, or an improvement that you can pay for. A new crew starts one turn later, but one that you have just taken off goes straight back. */
function cure(run: Run, v: View, what: 'food' | 'energy'): boolean {
  const room: Module = what === 'food' ? 'farm' : 'reactor', wait = needsCrew(run, room) ? 1 : 0
  return v.containers > 0 || v.hexes.some((h) => h.module === room && h.waits && (h.steady || v.turn + 1 < v.land)) || startable(run).some((o) => o.what === room && v.turn + o.turns + wait < v.land)
    || v.tree.some((x) => { if (x.problem) return false; const better = tryOut(run, `improve ${x.key}`); return typeof better !== 'string' && better.low[what] > v.low[what] })
}
/** Is there a shortage now or on the next turn that you can do something about, and that the turn before has not told you? What runs out only when you land can wait for the world. */
function runsShort(run: Run, v: View, what: 'food' | 'energy', was?: View): boolean {
  const at = v.short[what], old = was?.short[what] ?? null, told = old !== null && old <= was!.turn + 1 && was!.helps[what]
  const worse = !!was && (v.containers > was.containers || (what === 'food' ? v.year.hungry && run.hungry === N.freeHungry : old === was.turn && v.year.dark.length > was.year.dark.length)) // a new container, the first crew that would starve, or more dark rooms
  return at !== null && at <= v.turn + 1 && at < v.land && (!told || worse) && v.helps[what]
}

/** The last turn on which a colony can still save a child: what it sends now is there when you land, and on the next turn it would be too late. */
function lastCall(run: Run, v: View): string | null {
  const lost = v.home.ahead?.lost ?? 0
  const left = (c: ColonyView) => { const then = tryOut(run, `ask ${c.id}`); return typeof then === 'string' ? lost : then.home.ahead!.lost }
  const all = lost ? v.colonies.filter((c) => !c.ask.problem && c.ask.arrives === v.land).map((c) => ({ name: c.name, saves: lost - left(c) })).filter((x) => x.saves > 0) : []
  if (!all.length) return null
  const most = Math.max(...all.map((x) => x.saves))
  return `this is the last moment to ask ${all.filter((x) => x.saves === most).map((x) => x.name).join(' or ')}: it saves ${most} ${most === 1 ? 'child' : 'children'}`
}
/** Colonies that have become ready on this turn, and that you can ask now. */
const freshlyReady = (run: Run) => run.colonies.filter((c) => c.state !== 'dead' && !c.sent && readyIn(run, c) <= 0 && readyIn(run, c) + run.ticks > 0 && !ask(run, c).problem).map((c) => c.name)

/** Does this improvement do anything for the ship as it flies now, or on the way that is left? If not, no flight stops for it. Why it does nothing stands on its card: see helpsWhen(). */
function matters(run: Run, x: Improvement, v: View): boolean {
  const rooms = v.hexes.filter((h) => h.module === x.room), ahead = v.flight?.world
  switch (x.key) {
    case 'double-decks': return v.crews >= v.beds
    case 'nursery': return v.crews < v.beds
    case 'sleeping-hall': return v.idle > 0
    case 'harvest-robots': case 'self-running-core': return rooms.some((h) => h.crew || h.waits)
    case 'clear-line': return v.colonies.some((c) => c.readyIn)
    case 'big-mirror': return run.stop < N.worlds - 1 && rooms.some((h) => h.works && !h.dim) && !(ahead?.newSun && N.suns[ahead.sun].dust) // on the way to the last world nobody picks another one
    case 'ion-engines': case 'star-engines': return run.stop < N.worlds - 1 || N.flight.edge - faster(run) > N.flight.min
    default: return x.room === 'antenna' || x.room === 'engines' || rooms.some((h) => (h.works || h.crew) && !h.dark)
  }
}
/** Something new to learn: you can pay for an improvement that helps, and that is new, as run.payable says. Not if one turn before you could pay for another one of its level: the prices differ, and a flight must not stop on three turns, one after the other. After the last world nothing is worth a stop. */
const learns = (run: Run, v: View, was?: View) => !lastStop(run) && v.tree.some((x) => run.payable[x.key] === v.turn && !x.problem && matters(run, x, v) && !was?.tree.some((y) => !y.problem && (y.level === 2) === (x.level === 2) && matters(run, y, was)))
/** A container has come in flight. Could your people start a room with the materials in it, and only with them? */
function unpacks(run: Run): boolean {
  const came = run.news.reduce((n, m) => n + (m.type === 'thanks' && m.arrives === run.turn ? m.containers : 0), 0)
  if (!came || run.containers !== came || run.jobs.length || startable(run).length) return false
  const copy = structuredClone(run)
  try { act(copy, 'open materials') } catch { return false }
  return startable(copy).length > 0
}
/** Why a flight stops. */
export type Reason = 'over' | 'land' | 'starved' | 'food' | 'energy' | 'ask' | 'teacher' | 'ready' | 'learn' | 'build' | 'gift' | 'staff'
/**
 * Every reason to stop a flight on this turn, the most urgent one first. None: there is nothing new to do. was: the turn before.
 * No letter stops it but one: the teacher, when a chair stays empty. All the others wait until it stops anyway.
 */
export function reasons(run: Run, was?: View): Reason[] {
  const v = view(run), fresh = (type: Message['type']) => run.news.find((m) => m.type === type && m.arrives === v.turn), hungry = fresh('hungry'), can = canDo(run, v)
  if (v.over) return ['over']
  if (v.stop) return ['land']
  const is: [Reason, unknown][] = [
    ['starved', hungry?.type === 'hungry' && hungry.died], ['food', runsShort(run, v, 'food', was)], ['energy', runsShort(run, v, 'energy', was)], ['ask', lastCall(run, v)],
    ['teacher', fresh('home')], ['ready', freshlyReady(run).length], ['learn', learns(run, v, was)], ['build', fresh('ready') && can.build], ['gift', unpacks(run)], ['staff', (fresh('ready') || fresh('born')) && can.staff],
  ]
  return is.filter(([, yes]) => yes).map(([r]) => r)
}
/**
 * These reasons in words, as they are now: the first one that is still true, and the last moment to ask, because it does not come back. '': you have dealt with all of them.
 * A fact of this turn, like a letter, stays. The others go as soon as the player has done something about them.
 */
export function inWords(run: Run, why: readonly Reason[], v = view(run)): string {
  const says = (r: Reason): string | null => {
    switch (r) {
      case 'over': return 'the run is over'
      case 'land': return v.stop && `you reach ${v.stop.world.name}`
      case 'starved': return 'a crew has starved'
      case 'ask': return lastCall(run, v)
      case 'teacher': return 'the teacher has written'
      case 'ready': { const all = freshlyReady(run); return all.length ? `${all.join(' and ')} ${all.length === 1 ? 'has' : 'have'} a delivery ready for Earth` : null }
      case 'learn': return canDo(run, v).learn ? 'you have enough knowledge for an improvement' : null
      case 'build': return canDo(run, v).build ? 'your people can build again' : null
      case 'gift': return unpacks(run) ? 'a container has come, and its materials pay for a room' : null
      case 'staff': return canDo(run, v).staff ? 'a crew is free, and a room waits for it' : null
      default: { const at = v.short[r]; return at === null || at > v.turn + 1 ? null : at === v.turn ? `there is not enough ${r} for this turn` : `${r} runs out next turn` }
    }
  }
  const first = why.find((r) => says(r))
  return [...new Set([first, ...why.filter((r) => r === 'ask')])].map((r) => r && says(r)).filter(Boolean).join(', and ')
}
/** Why a flight stops on this turn, in words, or null if there is nothing new to do. */
export const needsYou = (run: Run, was?: View): string | null => inWords(run, reasons(run, was)) || null

/** End turns until something needs the player. At least one turn passes. */
export function flyOn(run: Run): string {
  for (;;) {
    const was = view(run)
    act(run, 'end')
    const why = needsYou(run, was)
    if (why) return why
  }
}
