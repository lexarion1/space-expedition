/** The rules of stage 2, without any graphics. The text of these rules is builds/02_near-zone/rules.md.
 *
 * A Run holds the whole truth, also what the player may not know. Screens, texts and simulated players never read it:
 * they read view.ts. A run changes only through act(), with commands such as "build 2,1 farm" or "end".
 * The same seed, start and commands always give the same run.
 */
import { N, type Kind, type Module } from './numbers.ts'
import { makeSetup, TRAITS, type Offer, type Setup, type World } from './world.ts'

export type Store = 'food' | 'energy' | 'materials'
export type { Kind }
export type Company = 'you' | 'ostara'
export type Start = 'first' | 'full'
export type Card = 'build' | 'grow' | 'scout'
export const STORES: Store[] = ['food', 'energy', 'materials']
export const CARDS: Card[] = ['build', 'grow', 'scout']
export const BUILDABLE: Module[] = ['homes', 'farm', 'reactor', 'workshop', 'telescope']
export const CREWED: Module[] = ['farm', 'reactor', 'workshop']
const LOUD: Module[] = ['reactor', 'workshop']

/** steady: its crew was here at the end of the last turn, so it works now. since: the turn the module was ready. */
export interface Hex { q: number; r: number; module: Module | null; crew: boolean; steady: boolean; since: number }
export interface Job { q: number; r: number; what: Module | 'hull'; grows: boolean; started: number; done: number }
/** used: the order that you have claimed with it. One colony counts for one order. */
export interface Colony { world: World; turn: number; left: number; flaws: number; used?: Kind }
export interface Claim { who: Company; sent: number; arrives: number; grade: number }
export interface Order {
  kind: Kind; sent: number; opens: number; claims: Claim[]
  first: { who: Company; turn: number; bonus: number } | null
  ends: number | null
  decided: { turn: number; winner: Company | null; grade: number } | null
}
/** Everything the player ever reads. sent and arrives are fixed when it is written, so old news stays old. */
export type Message = { sent: number; arrives: number } & (
  | { type: 'order'; kind: Kind }
  | { type: 'first'; kind: Kind; bonus: number; ends: number }
  | { type: 'second'; kind: Kind; ends: number }
  | { type: 'claim'; kind: Kind; claimed: number; first: boolean; ends: number }
  | { type: 'report'; crews: number; hull: number; at: number }
  | { type: 'result'; kind: Kind; winner: Company | null; grade: number; yours: number; theirs: number; prize: number }
  | { type: 'bet'; kind: Kind; won: boolean; stake: number }
  | { type: 'colony'; name: string; left: number; alive: number }
  | { type: 'slower'; delay: number }
  | { type: 'ready'; what: Module | 'hull'; staffed: boolean }
  | { type: 'born'; crews: number }
  | { type: 'hungry'; died: boolean; free: number }
  | { type: 'dark'; modules: Module[] }
)
/** A claim of Ostara that crews from the player made better: the crews it had, and would have had without them, and the grades that go with them. */
export interface Help { kind: Kind; turn: number; given: number; crews: number; alone: number; grade: number; without: number }
/** One line for each turn, as economy.md asks. dear: what the player wanted and could not pay. */
export interface LogLine { turn: number; food: number; energy: number; materials: number; crews: number; hull: number; bought: string[]; dear: string[]; hungry: boolean; dark: number }

export interface Run {
  seed: number; start: Start; setup: Setup; commands: string[]
  turn: number; over: false | 'time' | 'lost'
  hexes: Hex[]; jobs: Job[]; crews: number; stores: Record<Store, number>; containers: number
  growth: number; hungry: number; focus: Card | null
  stops: number[] // the turns of your stops. The valley makes the later ones come later
  stop: number // the last stop you reached, counted from 0
  route: 0 | 1 | null; world: World; atStop: boolean; loads: number
  looked: boolean // the telescope has seen the next worlds. What you have read stays known, also without it
  pile: Offer[]; ahead: (Offer | null)[] // what is still in the pile, and what the two next worlds offer
  offer: Offer | null; answer: 'yes' | 'no' | null // here, at this stop
  gifts: { offer: Offer; containers: number }[] // containers from offers. They count like any other
  names: Kind | null // the order that Captain Oss would bet on, if his bet is the offer here
  bet: Kind | null // you took it: whose claim for this order is first at Cradle?
  visited: { turn: number; name: string; flaws: boolean[] }[]
  colonies: Colony[]; orders: Order[]; mail: Message[]; news: Message[]
  rival: {
    crews: number; hull: number
    work: number // on its next room. A room is ready when it has reached roomWork()
    heard: Map<Kind, { at: number; news?: { turn: number; ends: number } }>; claimed: Set<Kind>
    given: number; alone: number; helped: Help[] // only counted, for the page at the end: crews from the player, and what Ostara would have without them. No rule reads them
  }
  log: LogLine[]
}

export class Refusal extends Error {}
const no = (why: string): never => { throw new Refusal(why) }

// ------------------------------------------------------------------------------------------------ small helpers
export const touches = (a: { q: number; r: number }, b: { q: number; r: number }) => {
  const q = a.q - b.q, r = a.r - b.r
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1
}
export const hexAt = (run: Run, q: number, r: number) => run.hexes.find((h) => h.q === q && h.r === r)
const jobAt = (run: Run, q: number, r: number) => run.jobs.find((j) => j.q === q && j.r === r)
const flawsOf = (traits: readonly boolean[]) => traits.filter((x, i) => x && TRAITS[i] !== 'air').length // neither Halden nor Ostara minds bad air
export const countFlaws = (w: World) => flawsOf(w.flaws)
const isHeavy = (traits: readonly boolean[]) => traits[TRAITS.indexOf('gravity')]
export const capacity = (run: Run) => run.hexes.length * N.hold
export const stored = (run: Run) => run.stores.food + run.stores.energy + run.stores.materials
export const idle = (run: Run) => run.crews - run.hexes.filter((h) => h.crew).length
export const nextStop = (run: Run): number | null => run.stops[run.stop + 1] ?? null
export const works = (h: Hex) => h.module !== null && (CREWED.includes(h.module) ? h.crew && h.steady : h.module !== 'lab')

/** Turns that a message needs, one way. In a first campaign it grows with the stops you have reached. */
export function delay(run: Run): number {
  if (run.start === 'full') return N.delay
  const stop = run.stops.filter((t) => t <= run.turn).length
  return stop < N.firstSlowStop ? 0 : stop < N.firstFullStop ? N.firstSlow : N.delay
}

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
    hexes: ship.layout.map((h) => ({ ...h, crew: false, steady: false, since: 0 })), jobs: [],
    crews: ship.crews, stores: { food: ship.food, energy: N.energy, materials: N.materials }, containers: 0,
    growth: 0, hungry: 0, focus: null, stops: [...setup.stops], stop: -1, route: 0, world: setup.worlds[0][0], atStop: false, loads: 0, looked: false,
    pile: [...setup.offers], ahead: [], offer: null, answer: null, gifts: [], names: null, bet: null, visited: [],
    colonies: [], orders: [], mail: [], news: [],
    rival: { crews: N.crews, hull: N.layout.length, work: setup.rival.hexShift * N.rivalHexSoon, heard: new Map(), claimed: new Set(), given: 0, alone: N.crews, helped: [] }, log: [],
  }
  for (const h of run.hexes) if (h.module && CREWED.includes(h.module)) h.crew = h.steady = true
  for (const kind of setup.orders.slice(0, N.atLaunch)) sendOrder(run, kind, 1 - N.delay)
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
  if (!last || last === 'end' || last === 'focus scout') return null
  return replay(run.seed, run.start, run.commands.slice(0, -1), run.setup)
}

// ------------------------------------------------------------------------------------------------ Cradle
function sendOrder(run: Run, kind: Kind, turn: number) {
  run.orders.push({ kind, sent: turn, opens: Math.max(1, turn), claims: [], first: null, ends: null, decided: null })
  run.mail.push({ type: 'order', kind, sent: turn, arrives: Math.max(1, turn + delay(run)) })
  run.rival.heard.set(kind, { at: Math.max(1, turn + N.delay) })
}

/** What being first is worth: more if the order waited, but only for a good or perfect claim. */
export const bonusFor = (opens: number, arrives: number, grade: number) =>
  N.first + (grade > 1 ? Math.min(N.riseMax, Math.floor((arrives - opens) / N.rise)) : 0)

function cradleActs(run: Run) {
  const t = run.turn, late = t + delay(run)
  for (const o of [...run.orders]) {
    if (o.decided) continue
    for (const c of o.claims.filter((x) => x.arrives === t).sort((a, b) => Number(b.who === 'you') - Number(a.who === 'you'))) {
      const first = !o.first
      if (!o.first) {
        o.first = { who: c.who, turn: t, bonus: bonusFor(o.opens, t, c.grade) }
        o.ends = t + N.countdown
        if (run.bet === o.kind) run.mail.push({ type: 'bet', kind: o.kind, won: c.who === 'you', stake: N.offers.bet.stake, sent: t, arrives: late })
        if (run.orders.length < run.setup.orders.length) sendOrder(run, run.setup.orders[run.orders.length], t)
      }
      const ends = o.ends!
      if (c.who === 'you') {
        run.mail.push(first ? { type: 'first', kind: o.kind, bonus: o.first.bonus, ends, sent: t, arrives: late } : { type: 'second', kind: o.kind, ends, sent: t, arrives: late })
        const heard = run.rival.heard.get(o.kind)!
        heard.news ??= { turn: t + N.delay, ends }
      } else run.mail.push({ type: 'claim', kind: o.kind, claimed: c.sent, first, ends, sent: t, arrives: late })
    }
    if (o.ends === t || t === N.last) decide(run, o, late)
  }
}

function decide(run: Run, o: Order, late: number) {
  const here = o.claims.filter((c) => c.arrives <= run.turn)
  const best = here.sort((a, b) => b.grade - a.grade || a.arrives - b.arrives || Number(b.who === 'you') - Number(a.who === 'you'))[0]
  o.decided = { turn: run.turn, winner: best?.who ?? null, grade: best?.grade ?? 0 }
  const of = (who: Company) => here.find((c) => c.who === who)?.grade ?? 0
  run.mail.push({ type: 'result', kind: o.kind, winner: o.decided.winner, grade: o.decided.grade, yours: of('you'), theirs: of('ostara'), prize: N.prize[o.decided.grade], sent: run.turn, arrives: late })
}

/** Containers that a company has won, also those it has not heard of. Only you get any from offers, and only you can lose a bet. */
export function containersOf(run: Run, who: Company): number {
  const won = run.orders.reduce((sum, o) => sum + (o.first?.who === who ? o.first.bonus : 0) + (o.decided?.winner === who ? N.prize[o.decided.grade] : 0), 0)
  if (who === 'ostara') return won
  const first = run.orders.find((o) => o.kind === run.bet)?.first
  return won + run.gifts.reduce((sum, g) => sum + g.containers, 0) + (first ? (first.who === 'you' ? 1 : -1) * N.offers.bet.stake : 0)
}

// ------------------------------------------------------------------------------------------------ Ostara
export function gradeOfColony(flaws: number) {
  return Math.max(0, N.colonyFlaws + 1 - flaws)
}
export const gradeOf = (steps: readonly number[], have: number) => steps.filter((x) => have >= x).length
/** What a room is for Ostara, in small pieces: it does rivalHexSoon of them in a usual turn, and rivalHexEvery while "Build big" is open for it. So both paces come out even. */
const roomWork = () => N.rivalHexEvery * N.rivalHexSoon

function rivalGrade(run: Run, kind: Kind, worlds: boolean[][], crews = run.rival.crews): number {
  if (kind === 'build') return gradeOf(N.hullFor, run.rival.hull)
  if (kind === 'grow') return gradeOf(N.crewsFor, crews)
  if (kind === 'heavy') return worlds.some(isHeavy) ? gradeOf(N.heavyFor, crews - N.rivalKeeps) : 0
  return crews - N.rivalKeeps < N.colonyCrews ? 0 : gradeOfColony(Math.min(...worlds.map(flawsOf)))
}

/** Ostara has read this order, has not claimed it, and has not read that it is decided. */
function opensFor(run: Run, o: Order): boolean {
  const r = run.rival, t = run.turn
  return r.heard.get(o.kind)!.at <= t && !r.claimed.has(o.kind) && !(o.decided && t >= o.decided.turn + N.delay)
}

function rivalActs(run: Run) {
  const t = run.turn, r = run.rival, plan = run.setup.rival
  if ((t + plan.crewShift) % N.rivalCrewEvery === 0) for (const who of ['crews', 'alone'] as const) r[who] = Math.min(N.rivalRoom, r[who] + 1)
  const build = run.orders.find((o) => o.kind === 'build')
  r.work += build && opensFor(run, build) ? N.rivalHexEvery : N.rivalHexSoon
  if (r.work >= roomWork()) {
    r.work -= roomWork()
    r.hull = Math.min(N.maxHull, r.hull + 1)
  }
  const here = plan.stops.find((s) => s.turn === t)
  if (!here) return
  const later = plan.stops.find((s) => s.turn > t)
  let claimed = false
  for (const [i, o] of here === plan.stops[0] ? [] : run.orders.entries()) { // at its first stop it only reports
    const heard = r.heard.get(o.kind)!
    if (!opensFor(run, o)) continue
    const grade = rivalGrade(run, o.kind, here.worlds)
    if (!grade) continue
    let want = Math.max(1, 3 - Math.floor((t - heard.at) / plan.patience[i]))
    if (heard.news && heard.news.turn <= t) {
      if (t + N.delay > heard.news.ends) continue
      want = !later || later.turn + N.delay > heard.news.ends ? 1 : 2 // a valid claim cannot beat one that was there first
    }
    if (grade < want) continue
    const without = rivalGrade(run, o.kind, here.worlds, r.alone)
    if (without < grade) r.helped.push({ kind: o.kind, turn: t, given: r.given, crews: r.crews, alone: r.alone, grade, without })
    r.claimed.add(o.kind)
    o.claims.push({ who: 'ostara', sent: t, arrives: t + N.delay, grade })
    const stay = o.kind === 'colony' ? N.colonyCrews : o.kind === 'heavy' ? N.heavyFor[grade - 1] : 0
    for (const who of ['crews', 'alone'] as const) r[who] -= stay
    claimed = true
  }
  if (!claimed) run.mail.push({ type: 'report', crews: r.crews, hull: r.hull, at: t, sent: t + N.delay, arrives: t + N.delay + delay(run) })
}

// ------------------------------------------------------------------------------------------------ offers
const loadsOf = (w: World) => N.loads + w.flaws.filter(Boolean).length * N.flawLoads

/** The order that Captain Oss bets on: where you are closest to a claim, among those that nobody has claimed as far as you or he can know. */
function betOn(run: Run): Kind | null {
  const [hex, crew, colony] = N.betSteps, fits = (k: Kind) => run.atStop && run.stop > 0 && (k === 'heavy' ? isHeavy(run.world.flaws) : countFlaws(run.world) <= N.colonyFlaws)
  const missing = (k: Kind) => (k === 'build' ? hex * (N.hullFor[0] - run.hexes.length) : k === 'grow' ? crew * (N.crewsFor[0] - run.crews) : fits(k) ? 0 : colony)
  return run.orders
    .filter((o) => run.news.some((m) => m.type === 'order' && m.kind === o.kind) && !run.news.some((m) => (m.type === 'claim' || m.type === 'result') && m.kind === o.kind))
    .filter((o) => !o.claims.some((c) => c.who === 'you' || c.sent <= run.turn - Math.max(1, delay(run))))
    .map((o) => ({ kind: o.kind, far: claimProblem(run, o.kind) ? Math.max(1, missing(o.kind)) : 0 }))
    .sort((a, b) => a.far - b.far)[0]?.kind ?? null
}

/** Deal what the two next worlds offer: each gets the top one of the pile that fits it. After the last order is closed, nothing. */
function deal(run: Run) {
  const next = nextStop(run), o = N.offers
  const fits = (x: Offer, w: World) => ('until' in o[x] ? next! <= (o[x] as { until: number }).until : true) && ('loads' in o[x] ? loadsOf(w) >= (o[x] as { loads: number }).loads : true) && (x !== 'bet' || betOn(run) !== null)
  run.ahead = !next || next >= N.last || ordersClosed(run) ? [] : run.setup.worlds[run.stop + 1].map((w) => {
    const i = run.pile.findIndex((x) => fits(x, w))
    return i < 0 ? null : run.pile.splice(i, 1)[0]
  })
}

/** Why the player cannot take the offer of this world, or null. */
export function offerProblem(run: Run): string | null {
  const o = N.offers, short = (n: number) => (run.loads < n ? `This needs ${n} supplies of this world, and ${run.loads} are left.` : null)
  if (!run.atStop || !run.offer) return 'Nobody offers you anything here.'
  if (run.answer) return 'You have answered this offer.'
  if (run.offer === 'bet' && !run.names) return 'There is no order left to bet on.'
  if (run.offer === 'mine' && run.crews - o.mine.crews < N.mustStay) return `At least ${N.mustStay} crew must stay aboard.`
  if (run.offer === 'valley') return run.crews >= beds(run) ? 'A child needs a free bed, and your homes are full.' : short(o.valley.loads)
  if (run.offer === 'village') return short(o.village.loads)
  return null
}

function answerOffer(run: Run, yes: boolean) {
  const o = N.offers, offer = run.offer!
  const gift = (n: number) => { run.gifts.push({ offer, containers: n }); run.containers += n }
  const forOstara = (n: number) => { run.rival.crews = Math.max(run.rival.crews, Math.min(N.rivalRoom, run.rival.crews + n)); run.rival.given += n }
  run.answer = yes ? 'yes' : 'no'
  if (!yes) { if (offer === 'freighter') gift(o.freighter.containers); return }
  switch (offer) {
    case 'freighter': run.crews += o.freighter.crews; break
    case 'sleepers': run.crews += o.sleepers.crews; forOstara(o.sleepers.ostara); break
    case 'bet': run.bet = run.names; break
    case 'mine': loseCrews(run, o.mine.crews); gift(o.mine.containers); break
    case 'valley':
      run.crews += o.valley.crews
      run.loads -= o.valley.loads
      run.stops = run.stops.map((t, i) => (i > run.stop ? t + o.valley.later : t)).filter((t) => t <= N.last)
      if (!nextStop(run)) run.route = null
      if ((nextStop(run) ?? N.last) >= N.last) run.ahead = [] // nobody acts on the last turn
      break
    case 'village': run.loads -= o.village.loads; run.growth -= o.village.birth; gift(o.village.containers); break
    case 'settlers': gift(o.settlers.containers); forOstara(o.settlers.ostara)
  }
}

// ------------------------------------------------------------------------------------------------ one year on the ship
export interface Year { food: number; energy: number; made: Record<'food' | 'energy', number>; used: { modules: number; engines: number; people: number }; dark: Hex[]; hungry: boolean; beds: number; born: boolean; birthIn: number | null }

/** What the end of this turn will do, with the crews where they are now. The screen shows it, and year() does it. */
export function forecast(run: Run): Year {
  const on = run.hexes.filter(works), uses = (h: Hex) => N.uses[h.module!]
  const count = (list: Hex[], m: Module) => list.filter((h) => h.module === m).length
  const modules = on.reduce((sum, h) => sum + uses(h), 0), engines = Math.ceil(run.hexes.length / N.perEngine) * N.engine
  const madeEnergy = count(on, 'reactor') * N.reactor
  let energy = madeEnergy - modules - engines, missing = -(run.stores.energy + energy)
  const dark: Hex[] = []
  for (const m of ['workshop', 'telescope', 'homes', 'farm'] as Module[]) {
    for (const h of on.filter((x) => x.module === m).sort((a, b) => b.since - a.since)) {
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

function year(run: Run) {
  const y = forecast(run), s = run.stores, t = run.turn
  const ship = (m: { type: 'dark'; modules: Module[] } | { type: 'hungry'; died: boolean; free: number } | { type: 'born'; crews: number }) =>
    run.mail.push({ ...m, sent: t + 1, arrives: t + 1 })
  const add = (what: Store, n: number) => { s[what] += n > 0 ? Math.max(0, Math.min(n, capacity(run) - stored(run))) : n }
  add('energy', y.energy)
  if (y.dark.length) ship({ type: 'dark', modules: y.dark.map((h) => h.module!) })
  for (const h of run.hexes) h.steady = h.crew
  if (y.hungry) {
    s.food = 0
    run.hungry += 1
    const died = run.hungry > N.freeHungry
    if (died) loseCrews(run, 1)
    ship({ type: 'hungry', died, free: Math.max(0, N.freeHungry - run.hungry) })
  } else {
    add('food', y.food)
    if (run.crews < y.beds) run.growth += 1
    if (y.born) {
      run.growth = 0
      run.crews += 1
      ship({ type: 'born', crews: run.crews })
    }
  }
  Object.assign(run.log.at(-1)!, { food: s.food, energy: s.energy, materials: s.materials, crews: run.crews, hull: run.hexes.length, hungry: y.hungry, dark: y.dark.length })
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

// ------------------------------------------------------------------------------------------------ turns
function beginTurn(run: Run) {
  run.turn += 1
  const t = run.turn
  cradleActs(run)
  for (const j of run.jobs.filter((x) => x.done <= t)) {
    run.jobs.splice(run.jobs.indexOf(j), 1)
    let h = hexAt(run, j.q, j.r)
    if (!h) run.hexes.push(h = { q: j.q, r: j.r, module: null, crew: false, steady: false, since: t })
    if (j.what !== 'hull') Object.assign(h, { module: j.what, since: t, crew: CREWED.includes(j.what) && idle(run) > 0, steady: false })
    run.mail.push({ type: 'ready', what: j.what, staffed: h.crew, sent: t, arrives: t })
  }
  const before = run.turn > 1 ? delay({ ...run, turn: t - 1 }) : delay(run)
  if (delay(run) > before) run.mail.push({ type: 'slower', delay: delay(run), sent: t, arrives: t })
  if (t === N.last) for (const m of run.mail) m.arrives = Math.min(m.arrives, t)
  for (const m of run.mail.filter((x) => x.arrives <= t).sort((a, b) => a.arrives - b.arrives || a.sent - b.sent)) {
    run.mail.splice(run.mail.indexOf(m), 1)
    run.news.push(m)
    if (m.type === 'first') run.containers += m.bonus
    if (m.type === 'bet' && m.won) run.containers += m.stake
    if (m.type === 'result' && m.winner === 'you') run.containers += m.prize
  }
  if (t === N.last) {
    run.over = 'time'
    return
  }
  run.log.push({ turn: t, food: 0, energy: 0, materials: 0, crews: 0, hull: 0, bought: [], dear: [], hungry: false, dark: 0 })
  run.atStop = nextStop(run) === t
  if (run.atStop) {
    run.stop += 1
    run.world = run.setup.worlds[run.stop][run.route ?? 0]
    run.offer = run.ahead[run.route ?? 0] ?? null
    const passed = run.ahead[run.route ? 0 : 1]
    if (passed) run.pile.push(passed)
    run.visited.push({ turn: t, name: run.world.name, flaws: [...run.world.flaws] })
    run.loads = loadsOf(run.world)
    run.focus = run.route = run.answer = null
    run.names = run.offer === 'bet' ? betOn(run) : null
    deal(run)
  }
  run.looked = (run.looked && !run.atStop) || run.hexes.some((h) => h.module === 'telescope')
}

function endTurn(run: Run) {
  if (!offerProblem(run)) no('Answer the offer first.')
  if (run.atStop && nextStop(run) && !run.focus) no('Pick a bonus first.')
  if (run.atStop && nextStop(run) && run.route === null) no('Pick the next world first.')
  rivalActs(run)
  const here = run.colonies.find((c) => c.turn === run.turn)
  if (here) run.mail.push({ type: 'colony', name: here.world.name, left: here.left, alive: Math.max(0, here.left - here.flaws), sent: run.turn, arrives: run.turn + N.colonyNews })
  year(run)
  if (run.crews <= 0) {
    run.over = 'lost'
    return
  }
  beginTurn(run)
}

// ------------------------------------------------------------------------------------------------ what the player does
/** Materials and turns for a job on this hex, or why it cannot be done. */
export function price(run: Run, q: number, r: number, what: Module | 'hull'): { cost: number; turns: number; grows: boolean; changes: Module | null } | string {
  const h = hexAt(run, q, r), n = run.hexes.length
  if (what !== 'hull' && !BUILDABLE.includes(what)) return what === 'antenna' ? 'One antenna is enough, and it stays where it is.' : `You cannot build a ${what} here.`
  if (h && what === 'hull') return 'There is a room here already.'
  if (h?.module === 'antenna') return 'The antenna stays: without it no message would reach you.'
  if (h && h.module === what) return `This is a ${what} already.`
  if (jobAt(run, q, r)) return 'Your people are working on this room.'
  if (!h && !run.hexes.some((x) => touches(x, { q, r }))) return 'A new room must touch the ship.'
  if (!h && n >= N.maxHull) return `The ship cannot have more than ${N.maxHull} rooms.`
  const off = (run.hexes.some((x) => x.module === 'workshop' && works(x)) ? N.workshop : 0) + (run.focus === 'build' ? N.cardBuild : 0)
  const part = (x: number) => Math.max(N.cheapest, x - off)
  return {
    cost: (h ? 0 : part(n)) + (what === 'hull' ? 0 : part(N.module)),
    turns: (h ? 0 : N.hexTurns) + (what === 'hull' ? 0 : N.moduleTurns), grows: !h, changes: h?.module ?? null,
  }
}

/** What this colony is worth for this order. */
const gradeAs = (c: Colony, kind: Kind) => (c.used ? 0 : kind === 'heavy' ? (isHeavy(c.world.flaws) ? gradeOf(N.heavyFor, c.left) : 0) : c.left >= N.colonyCrews ? gradeOfColony(c.flaws) : 0)
/** What the player could claim now: 0 nothing, 1 valid, 2 good, 3 perfect. */
export function myGrade(run: Run, kind: Kind): number {
  if (kind === 'build') return gradeOf(N.hullFor, run.hexes.length)
  if (kind === 'grow') return gradeOf(N.crewsFor, run.crews)
  return Math.max(0, ...run.colonies.map((c) => gradeAs(c, kind)))
}

/** The end of the countdown, if the player has heard of it. */
export function knownEnd(run: Run, kind: Kind): number | null {
  const m = run.news.find((x) => (x.type === 'first' || x.type === 'second' || x.type === 'claim') && x.kind === kind)
  return m && 'ends' in m ? m.ends : null
}
/** The last turn on which a claim still arrives in time, as far as the player knows. */
export function lastToSend(run: Run, kind: Kind): number {
  const until = Math.min(N.last, knownEnd(run, kind) ?? N.last)
  let t = run.turn
  while (t < N.last && t + 1 + travel(run, t + 1) <= until) t += 1
  return t + travel(run, t) <= until ? t : t - 1
}
/** Turns that a claim needs if you send it on this turn. */
export const travel = (run: Run, turn = run.turn) => Math.max(1, delay({ ...run, turn }))

/** True when each of the three orders is claimed by the player, decided, or too late for the player, as far as they know. */
export function ordersClosed(run: Run): boolean {
  const given = run.news.filter((m) => m.type === 'order')
  return given.length === 3 && given.every(({ kind }) => run.orders.some((o) => o.kind === kind && o.claims.some((c) => c.who === 'you')) || run.news.some((m) => m.type === 'result' && m.kind === kind) || run.turn > lastToSend(run, kind))
}

/** Why the player cannot claim this order now, or null. */
export function claimProblem(run: Run, kind: Kind): string | null {
  const o = run.orders.find((x) => x.kind === kind)
  if (!o || !run.news.some((m) => m.type === 'order' && m.kind === kind)) return 'Cradle has not sent this order.'
  if (o.claims.some((c) => c.who === 'you')) return 'You have sent your claim. There is only one for each order.'
  if (run.news.some((m) => m.type === 'result' && m.kind === kind)) return 'This order is decided.'
  if (run.turn + travel(run) > Math.min(N.last, knownEnd(run, kind) ?? N.last)) return 'Too late: your claim would arrive after the decision.'
  if (!myGrade(run, kind)) return 'You have nothing to claim yet.'
  return null
}

/** Do one command, or throw a Refusal that says why not. A refused command changes nothing. */
export function act(run: Run, command: string): void {
  if (run.over) no('This run is over.')
  const [verb, a = '', b = ''] = command.trim().toLowerCase().split(/\s+/)
  const whole = (x: string) => (/^\d+$/.test(x) ? Number(x) : 0)
  const store = (x: string): Store => STORES.find((s) => s === x) ?? no('Say food, energy or materials.')
  const place = (): [number, number] => {
    const m = a.match(/^(-?\d+),(-?\d+)$/)
    return m ? [Number(m[1]), Number(m[2])] : no('Say which room, for example 2,1.')
  }
  const take = (what: Store, n: number) => { run.stores[what] += Math.max(0, Math.min(n, capacity(run) - stored(run))) }
  const stopOnly = () => { if (!run.atStop) no('You can do that only at a stop.') }
  switch (verb) {
    case 'end':
      endTurn(run)
      break
    case 'build': {
      const [q, r] = place(), what = b as Module | 'hull', p = price(run, q, r, what)
      if (typeof p === 'string') return no(p)
      if (run.jobs.length) no(`The ship makes one building at a time. It is busy until turn ${run.jobs[0].done}.`)
      if (run.stores.materials < p.cost) {
        const dear = run.log.at(-1)!.dear
        if (!dear.includes(what)) dear.push(what)
        no(`That costs ${p.cost} materials, and you have ${run.stores.materials}.`)
      }
      run.stores.materials -= p.cost
      const h = hexAt(run, q, r)
      if (h) Object.assign(h, { module: null, crew: false, steady: false })
      run.jobs.push({ q, r, what, grows: p.grows, started: run.turn, done: run.turn + p.turns })
      run.log.at(-1)!.bought.push(p.changes ? `${p.changes} to ${what}` : what)
      break
    }
    case 'crew': {
      const [q, r] = place(), h = hexAt(run, q, r)
      if (jobAt(run, q, r)) no('Your people are still building here. A free crew starts by itself when it is ready.')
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
      if (n > run.loads) no(run.loads ? `Only ${run.loads} supplies are left here.` : 'No supplies are left here.')
      if (stored(run) >= capacity(run)) no('The storage is full.')
      for (let i = 0; i < n; i++) take(what, N.load)
      run.loads -= n
      break
    }
    case 'drop': {
      const what = store(a), n = whole(b)
      if (n < 1 || n > run.stores[what]) no(`You have ${run.stores[what]} ${what}.`)
      run.stores[what] -= n
      break
    }
    case 'open': {
      const what = store(a)
      if (!run.containers) no('You have no container to open. Cradle sends them for orders you win.')
      if (stored(run) >= capacity(run)) no('The storage is full.')
      run.containers -= 1
      take(what, N.container)
      break
    }
    case 'leave': {
      stopOnly()
      const n = whole(a)
      if (run.stop === 0) no('Nobody settles next to Cradle. From the next stop on you can leave people.')
      if (n < 1) no('Say how many crews.')
      if (run.crews - n < N.mustStay) no(`At least ${N.mustStay} crew must stay aboard.`)
      loseCrews(run, n)
      const here = run.colonies.find((c) => c.turn === run.turn)
      if (here) here.left += n
      else run.colonies.push({ world: run.world, turn: run.turn, left: n, flaws: countFlaws(run.world) })
      break
    }
    case 'focus': {
      stopOnly()
      const card = CARDS.find((c) => c === a) ?? no('Say build, grow or scout.')
      if (run.focus) no('You have picked a bonus for this flight.')
      run.focus = card
      break
    }
    case 'offer': {
      stopOnly()
      if (!run.offer || run.answer) no(offerProblem(run)!)
      if (a !== 'yes' && a !== 'no') no('Say yes or no.')
      const problem = a === 'yes' && offerProblem(run)
      if (problem) no(problem)
      answerOffer(run, a === 'yes')
      break
    }
    case 'route':
      stopOnly()
      if (!nextStop(run)) no('This is the last stop before the end.')
      if (a !== 'left' && a !== 'right') no('Say left or right.')
      run.route = a === 'left' ? 0 : 1
      break
    case 'claim': {
      const kind = (['colony', 'build', 'grow', 'heavy'] as Kind[]).find((k) => k === a) ?? no('Say colony, build, grow or heavy.')
      const problem = claimProblem(run, kind)
      if (problem) no(problem)
      run.orders.find((o) => o.kind === kind)!.claims.push({ who: 'you', sent: run.turn, arrives: run.turn + travel(run), grade: myGrade(run, kind) })
      if (kind === 'colony' || kind === 'heavy') run.colonies.reduce((best, c) => (gradeAs(c, kind) > gradeAs(best, kind) ? c : best)).used = kind
      break
    }
    default:
      no(`I do not know "${verb}".`)
  }
  run.commands.push(command.trim().toLowerCase())
}
