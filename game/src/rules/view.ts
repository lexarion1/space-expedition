/** What the player may know. The screen, the text game and the simulated players read only this, never the Run. */
import { N, worseAt, type Module, type Need, type Ship, type Store } from './numbers.ts'
import {
  act, ask, BUILDABLE, CREWED, bedsAt, beds, capacity, colonyHere, counting, deadly, delay, forecast, given, helpProblem, hexAt, homeAhead, idle, lastStop, loadsOf, mends, nextTurn, offerAsks, offerProblem, offerWorth, outlook, price, result, sendProblem, step, stored, touches, traitsRead, travel, wantedStore, works,
  type Ask, type Card, type Colony, type Flying, type LogLine, type Message, type Run, type Side, type State, type Year,
} from './run.ts'
import type { Offer } from './world.ts'

/** null: you do not see this trait yet. true: it is a flaw. wanted: Earth looks for such a world. null: you cannot tell yet. */
export interface Glimpse { name: string; traits: (boolean | null)[]; wanted: boolean | null; offer: Offer | null }
/** steady: its crew was here when the turn began. dark: it will have no light at the end of this turn. dim: it had none at the end of the last one, so it is of no use now. */
export interface HexView { q: number; r: number; module: Module | null; crew: boolean; steady: boolean; works: boolean; dark: boolean; dim: boolean; beds: number; job: { what: Module | 'hull'; done: number } | null }
/** The offer of the world you are at. yes and no: why you cannot say it. asks: the ship may not leave before you answer. mends: the traits that the old garden would repair. steps, points: what it is worth now. */
export interface OfferView { what: Offer; answer: 'yes' | 'no' | null; yes: string | null; no: string | null; asks: boolean; mends: number[]; steps: number; points: number }
export interface ColonyView {
  id: number // for the commands
  name: string; stop: number; turn: number; left: number; natives: number; alive: number; state: State; wanted: boolean; here: boolean
  ask: Ask; readyAt: number | null // the world at which its delivery is ready. null: it has sent it, or would not be ready in time
  sent: Colony['sent']
  help: string | null // why the container of this world cannot fly to them
  helped: boolean; thanked: boolean; thanksAt: number | null
}
export interface HomeView {
  need: Need; store: Store; step: number; stored: number // stored: steps that Earth has in store
  worse: { now: number; next: number } // steps with the flight that you are on or that comes next, and with the one after that. 0: it does not get worse
  children: number; ahead: { turn: number; step: number; stored: number; lost: number; takes: string | null }
  flying: Flying[]; counts: Run['counts']
}
export interface Coming { turn: number; what: 'job' | 'born' | 'stop' | 'edge' | 'flying' | 'thanks'; module?: Module | 'hull'; name?: string; steps?: number }
export interface Place { kind: 'earth' | 'world' | 'edge'; turn: number; name: string | null; colony: number | null } // name: null until you know it
export interface View {
  seed: number; start: Run['start']; ship: Ship; need: Need; turn: number; over: Run['over']; delay: number; travel: number
  stores: Record<Store, number>; capacity: number; stored: number; containers: number
  crews: number; idle: number; beds: number; year: Year
  readonly bornAt: number | null // the turn on which the next crew grows up, if the player changes nothing
  short: Record<'food' | 'energy', number | null> // the turn on which it is not enough any more, if the player changes nothing
  low: Record<'food' | 'energy', number> // the least that is left before you land. Below 0: so much is missing
  readonly starve: number // crews that starve before you land, if the player changes nothing
  readonly helps: Record<'food' | 'energy', boolean> // is there anything on the ship that helps against a shortage before you land?
  hexes: HexView[]; extra: { q: number; r: number; done: number; what: Module | 'hull' } | null
  focus: Card
  stop: {
    number: number; world: { name: string; traits: boolean[]; wanted: boolean }; deadly: number; loads: number; allLoads: number
    offer: OfferView | null; colony: number | null; turned: boolean; route: 0 | 1 | null; last: boolean
    send: { given: string | null; hold: string | null; container: string | null; counts: number } // counts: how many steps of a container for Earth count
    next: { turn: number; worlds: [Glimpse, Glimpse] } | null // null after the last world: next comes the edge
  } | null
  flight: { turn: number; world: Glimpse | null } | null // world: null on the way to the edge
  home: HomeView; colonies: ColonyView[]
  news: Message[]; readonly coming: Coming[]; places: Place[]; visited: { name: string; traits: boolean[]; given: string | null }[] // visited: every world as it was when you landed, Earth first. given: where its container flew to: Earth, or a colony
  sides: Record<Side, { count: number; stars: number }> // as it stands now
  log: LogLine[] // your own ship, turn by turn
}

function glimpse(run: Run, stop: number, side: 0 | 1): Glimpse {
  const w = run.setup.worlds[stop][side], seen = w.look.slice(0, traitsRead(run))
  const traits = w.flaws.map((x, i) => (seen.includes(i) ? x : null)), wants = N.needs[run.setup.need].wants.map((i) => traits[i])
  return { name: w.name, traits, wanted: wants.includes(true) ? false : wants.includes(null) ? null : true, offer: run.ahead[side] ?? null }
}

/** takes: the colony that Earth will take from when you land. It is struggling then, so a later gift would not come. */
function colonyView(run: Run, c: Colony, i: number, takes: string | null): ColonyView {
  const at = c.stop + N.readyAfter, thanks = c.turn + N.thanksAfter
  return {
    id: i + 1, name: c.name, stop: c.stop, turn: c.turn, left: c.left, natives: c.natives, alive: c.alive, state: c.state, wanted: c.wanted, here: colonyHere(run) === c,
    ask: ask(run, c), readyAt: c.state === 'dead' || c.sent || at > N.worlds ? null : at, sent: c.sent && { ...c.sent },
    help: helpProblem(run, c), helped: c.helped, thanked: c.thanked,
    thanksAt: !c.thanked && !c.helped && c.state === 'strong' && thanks > run.turn && thanks < run.setup.stops.at(-1)! && (takes !== c.name || thanks <= nextTurn(run)) ? thanks : null,
  }
}

export function view(run: Run): View {
  const y = forecast(run), job = run.jobs[0], t = run.turn, stops = run.setup.stops, next = run.over ? null : nextTurn(run), here = colonyHere(run), last = lastStop(run)
  const ahead = run.over ? { turn: t, step: step(run), stored: Math.max(0, -run.need), lost: 0, takes: null } : homeAhead(run), colonies = run.colonies.map((c, i) => colonyView(run, c, i, ahead.takes)), coming: Coming[] = []
  if (job && job.done <= stops.at(-1)!) coming.push({ turn: job.done, what: 'job', module: job.what }) // what is ready after the edge never comes
  if (next) coming.push(last ? { turn: next, what: 'edge' } : { turn: next, what: 'stop', name: run.route === null ? undefined : run.setup.worlds[run.stop + 1][run.route].name })
  for (const f of run.flying) coming.push({ turn: f.arrives, what: 'flying', steps: f.steps, name: f.of })
  for (const c of colonies) if (c.thanksAt) coming.push({ turn: c.thanksAt, what: 'thanks', name: c.name })
  // Simulated players look at a ship thousands of times and rarely ask how long it will last, so that is worked out only then. The copy keeps it true when the run goes on.
  const then: Run = { ...run, stores: { ...run.stores }, hexes: run.hexes.map((h) => ({ ...h })), jobs: [...run.jobs] }
  let later: ReturnType<typeof outlook> | undefined
  const see = () => (later ??= outlook(then)), sorted = () => { const at = see().born; return [...coming, ...(at ? [{ turn: at, what: 'born' } as const] : [])].filter((c) => c.turn > t).sort((a, b) => a.turn - b.turn) }
  const known = (i: number) => (i <= run.stop ? run.visited[i]?.name ?? null : i === run.stop + 1 && run.route !== null ? run.setup.worlds[i][run.route].name : null)
  return {
    seed: run.seed, start: run.start, ship: run.setup.ship, need: run.setup.need, turn: t, over: run.over, delay: delay(run), travel: travel(run),
    stores: { ...run.stores }, capacity: capacity(run), stored: stored(run), containers: run.containers,
    crews: run.crews, idle: idle(run), beds: beds(run), year: y,
    get bornAt() { return see().born },
    get short() { const x = see(); return { food: x.food.short, energy: x.energy.short } },
    get low() { const x = see(); return { food: x.food.low, energy: x.energy.low } },
    get starve() { return see().starve },
    get helps() { return { food: cure(then, this, 'food'), energy: cure(then, this, 'energy') } },
    hexes: run.hexes.map((h) => {
      const j = run.jobs.find((x) => x.q === h.q && x.r === h.r)
      return { q: h.q, r: h.r, module: h.module, crew: h.crew, steady: h.steady, works: works(h), dark: y.dark.includes(h), dim: h.dim, beds: h.module === 'homes' ? bedsAt(run.hexes, h) : 0, job: j ? { what: j.what, done: j.done } : null }
    }),
    extra: job?.grows ? { q: job.q, r: job.r, done: job.done, what: job.what } : null, focus: run.focus,
    stop: run.atStop && !run.over ? {
      number: run.stop, world: { name: run.world.name, traits: [...run.world.flaws], wanted: run.stop > 0 && N.needs[run.setup.need].wants.every((i) => !run.world.flaws[i]) },
      deadly: deadly(run.world.flaws), loads: run.loads, allLoads: loadsOf(run.visited.at(-1)!.flaws),
      offer: run.offer && { what: run.offer, answer: run.answer, yes: run.answer ? null : offerProblem(run, 'yes'), no: run.answer ? null : offerProblem(run, 'no'), asks: offerAsks(run), mends: run.offer === 'garden' && !run.answer ? mends(run.world.flaws) : [], ...offerWorth(run) },
      colony: here ? run.colonies.indexOf(here) + 1 : null, turned: run.turned, route: run.route, last,
      send: { given: given(run), hold: sendProblem(run, 'hold'), container: sendProblem(run, 'container'), counts: counting(run, N.containerSteps) },
      next: last ? null : { turn: next!, worlds: [glimpse(run, run.stop + 1, 0), glimpse(run, run.stop + 1, 1)] },
    } : null,
    flight: !run.atStop && next ? { turn: next, world: last || run.route === null ? null : glimpse(run, run.stop + 1, run.route) } : null,
    home: { need: run.setup.need, store: wantedStore(run), step: step(run), stored: Math.max(0, -run.need), worse: { now: worseAt(run.stop), next: run.stop < N.worlds ? worseAt(run.stop + 1) : 0 }, children: run.children, ahead, flying: run.flying.map((f) => ({ ...f })), counts: run.counts.map((c) => ({ ...c })) },
    colonies, news: [...run.news].reverse(), get coming() { return sorted() },
    places: stops.map((turn, i) => ({ kind: i === 0 ? 'earth' : i === stops.length - 1 ? 'edge' : 'world', turn, name: i === 0 ? 'Earth' : i === stops.length - 1 ? null : known(i), colony: colonies.find((c) => c.stop === i)?.id ?? null })),
    visited: run.visited.map((w) => ({ name: w.name, traits: [...w.flaws], given: w.given })), sides: result(run), log: run.log.map((x) => ({ ...x })),
  }
}

/** What the view would be after this command, or why it cannot be done. For words on a button: the run itself does not change, and nobody learns what the turn or the telescope would show. */
export function tryOut(run: Run, ...commands: string[]): View | string {
  const copy = structuredClone(run)
  try {
    for (const c of commands) {
      act(copy, c)
      if (['end', 'focus scout'].includes(copy.commands.at(-1)!)) return 'You see that only when you have done it.'
    }
  } catch (e) {
    return (e as Error).message
  }
  return view(copy)
}

/** full: the price without a workshop and without a bonus. beds: how many the ship gains or loses when this is ready. problem: why it cannot be built now. */
export interface Option { what: Module | 'hull'; cost: number; full: number; turns: number; beds: number; problem: string | null }

/** Everything that could be built on this hex, with what it costs and what it does to the beds. */
export function options(run: Run, q: number, r: number): Option[] {
  const sum = (hexes: { q: number; r: number; module: Module | null }[]) => hexes.reduce((n, h) => n + (h.module === 'homes' ? bedsAt(hexes, h) : 0), 0)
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
/** What the player could do on this turn, besides waiting. build: a room with something in it. staff: a free crew and a room without one. */
export function canDo(run: Run, v = view(run)): { build: boolean; staff: boolean } {
  return { build: startable(run).length > 0, staff: v.idle > 0 && v.hexes.some((h) => !h.crew && !h.job && CREWED.includes(h.module!)) }
}

/** Is there anything on the ship that helps against a shortage before you land? A sealed container, a room that waits for a crew, or one that would be ready in time. A new crew starts one turn later. */
function cure(run: Run, v: View, what: 'food' | 'energy'): boolean {
  const room: Module = what === 'food' ? 'farm' : 'reactor', land = v.home.ahead.turn
  return v.containers > 0 || (v.turn + 1 < land && v.hexes.some((h) => h.module === room && !h.crew && !h.job)) || startable(run).some((o) => o.what === room && v.turn + o.turns + 1 < land)
}
/** Is there a shortage now or on the next turn that you can do something about, and that the turn before has not told you? What runs out only when you land can wait for the world. */
function runsShort(run: Run, v: View, what: 'food' | 'energy', was?: View): boolean {
  const at = v.short[what], old = was?.short[what] ?? null, told = old !== null && old <= was!.turn + 1 && was!.helps[what]
  const worse = !!was && (v.containers > was.containers || (what === 'food' ? v.year.hungry && run.hungry === N.freeHungry : old === was.turn && v.year.dark.length > was.year.dark.length)) // a new container, the first crew that would starve, or more dark rooms
  return at !== null && at <= v.turn + 1 && at < v.home.ahead.turn && (!told || worse) && v.helps[what]
}

/** The last turn on which a colony can still save a child: what it sends now is there when you land, and on the next turn it would be too late. */
function lastCall(run: Run, v: View): string | null {
  const { lost, turn } = v.home.ahead
  const left = (c: ColonyView) => { const then = tryOut(run, `ask ${c.id}`); return typeof then === 'string' ? lost : then.home.ahead.lost }
  const all = lost ? v.colonies.filter((c) => !c.ask.problem && c.ask.arrives === turn).map((c) => ({ name: c.name, saves: lost - left(c) })).filter((x) => x.saves > 0) : []
  if (!all.length) return null
  const most = Math.max(...all.map((x) => x.saves))
  return `this is the last moment to ask ${all.filter((x) => x.saves === most).map((x) => x.name).join(' or ')}: it saves ${most} ${most === 1 ? 'child' : 'children'}`
}

/** Why a flight stops. */
export type Reason = 'over' | 'land' | 'starved' | 'food' | 'energy' | 'ask' | 'teacher' | 'build' | 'staff'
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
    ['teacher', fresh('home')], ['build', fresh('ready') && can.build], ['staff', (fresh('ready') || fresh('born')) && can.staff],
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
      case 'build': return canDo(run, v).build ? 'your people can build again' : null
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
