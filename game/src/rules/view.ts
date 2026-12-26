/** What the player may know. The screen, the text game and the simulated players read only this, never the Run. */
import { N, type Module, type Ship } from './numbers.ts'
import {
  act, BUILDABLE, CREWED, bedsAt, beds, bonusFor, capacity, claimProblem, containersOf, countFlaws, delay, forecast, offerProblem, hexAt, idle, lastToSend, ordersClosed, myGrade, nextStop, price, stored, touches, travel, works,
  type Card, type Company, type Help, type Kind, type LogLine, type Message, type Run, type Store, type Year,
} from './run.ts'
import type { Offer } from './world.ts'

/** null: you do not see this trait yet. true: it is a flaw. */
export interface Glimpse { name: string; traits: (boolean | null)[]; offer: Offer | null }
export interface HexView { q: number; r: number; module: Module | null; crew: boolean; works: boolean; dark: boolean; beds: number; job: { what: Module | 'hull'; done: number } | null }
export interface OrderView {
  kind: Kind; sent: number
  now: number // the grade you could claim now
  more: { grade: number; need: number } | null // the next grade, and how many hexes or crews are missing
  bonus: number // what being first would bring if you claim now
  bonusAt: { bonus: number; turn: number } | null // when it grows again, if your claim is good by then
  mine: { grade: number; sent: number; arrives: number } | null
  first: { who: Company; turn: number; bonus: number; least: boolean } | null // bonus: what being first has paid. least: it can be more, but that would tell how good Ostara's claim is
  theirs: { claimed: number; answer: boolean } | null // Ostara's claim, if you have heard of it. answer: it had read of yours
  ends: number | null
  lastToSend: number
  problem: string | null
  hopeless: boolean // Ostara was first, and one star can only be equal to its claim
  result: { winner: Company | null; grade: number; yours: number; theirs: number; prize: number } | null
}
/** The offer of the world you are at. problem: why you cannot take it. asks: the ship may not leave before you answer. order: what Captain Oss bets on. */
export interface OfferView { what: Offer; answer: 'yes' | 'no' | null; problem: string | null; asks: boolean; order: Kind | null }
export interface Coming { turn: number; what: 'job' | 'born' | 'stop' | 'arrives' | 'answer' | 'result' | 'last'; kind?: Kind; module?: Module | 'hull'; name?: string }
export interface View {
  seed: number; start: Run['start']; ship: Ship; turn: number; last: number; over: Run['over']; delay: number; travel: number
  stores: Record<Store, number>; capacity: number; stored: number; containers: number
  crews: number; idle: number; beds: number; year: Year
  short: Record<'food' | 'energy', number | null> // the turn on which it is not enough any more, if nothing changes
  hexes: HexView[]; extra: { q: number; r: number; done: number; what: Module | 'hull' } | null
  stop: { number: number; world: Glimpse; flaws: number; loads: number; offer: OfferView | null; left: number; used: Kind | null; focus: Card | null; route: 0 | 1 | null; next: { turn: number; worlds: [Glimpse, Glimpse] } | null } | null
  flight: { turn: number; world: Glimpse; focus: Card | null } | null
  orders: OrderView[]; ostara: { crews: number; hull: number; at: number } | null
  news: Message[]; coming: Coming[]
  gifts: { offer: Offer; containers: number }[] // containers from offers
  bet: { kind: Kind; stake: number; won: boolean | null } | null // the bet you took. null: you have not heard who was first
  closed: boolean // every order is claimed, decided or too late
  missed: string[] // worlds ahead with an offer that a jump to the end would miss. The broken ship gives its container in any case
  score: Record<Company, number> // as far as the player knows
  least: boolean // Ostara has at least this many containers: see `first` of an order
  winner: Company | 'both' | null // null while the run goes on. A ship with nobody aboard has lost, whatever it won before
  colonies: { name: string; left: number; alive: number; turn: number }[]
  stops: { turn: number; name: string; traits: boolean[] }[] // every world you have reached
  helped: Help[] // claims of Ostara that crews from you made better. Only the end of a run tells it
  log: LogLine[] // your own ship, turn by turn
}

function glimpse(run: Run, stop: number, side: 0 | 1): Glimpse {
  const w = run.setup.worlds[stop][side]
  const seen = w.look.slice(0, run.looked ? N.seen + (run.focus === 'scout' ? N.cardScout : 0) : 0)
  return { name: w.name, traits: w.flaws.map((x, i) => (seen.includes(i) ? x : null)), offer: run.ahead[side] ?? null }
}

function orderView(run: Run, m: Message & { type: 'order' }): OrderView {
  const kind = m.kind, o = run.orders.find((x) => x.kind === kind)!
  const claim = o.claims.find((c) => c.who === 'you') ?? null
  const said = (type: Message['type']) => run.news.find((x) => x.type === type && 'kind' in x && x.kind === kind)
  const first = said('first') as (Message & { type: 'first' }) | undefined, second = said('second') as (Message & { type: 'second' }) | undefined
  const theirs = said('claim') as (Message & { type: 'claim' }) | undefined, result = said('result') as (Message & { type: 'result' }) | undefined
  const now = myGrade(run, kind), steps = kind === 'build' ? N.hullFor : kind === 'grow' ? N.crewsFor : null
  const have = kind === 'build' ? run.hexes.length : run.crews, opens = Math.max(1, m.sent), lands = run.turn + travel(run)
  const bonus = bonusFor(opens, lands, now), top = N.first + N.riseMax, step = Math.floor((lands - opens) / N.rise) + 1
  const endsAt = first?.ends ?? second?.ends ?? theirs?.ends ?? null
  /** What being first has paid Ostara. Its claim stays a secret until Cradle has said how good it was, or the run is over: until then it counts as the weakest one. */
  const hers = (turn: number) => {
    const said = result && (run.over || result.winner === 'ostara') ? result.theirs : null, bonus = bonusFor(opens, turn, said ?? 1)
    return { bonus, least: said === null && !run.over && bonusFor(opens, turn, 3) > bonus }
  }
  return {
    kind, sent: m.sent, now, bonus, mine: claim && { grade: claim.grade, sent: claim.sent, arrives: claim.arrives },
    more: steps && now < 3 ? { grade: now + 1, need: steps[now] - have } : null,
    bonusAt: bonusFor(opens, lands, 3) < top ? { bonus: Math.min(top, N.first + step), turn: opens + step * N.rise - travel(run) } : null,
    first: first ? { who: 'you', turn: first.sent, bonus: first.bonus, least: false } : theirs?.first ? { who: 'ostara', turn: theirs.sent, ...hers(theirs.sent) } : null,
    theirs: theirs ? { claimed: theirs.claimed, answer: !!first && theirs.claimed >= first.sent + N.delay } : null,
    ends: endsAt === null ? null : Math.min(N.last, endsAt), lastToSend: lastToSend(run, kind), problem: claimProblem(run, kind),
    hopeless: !claim && !!theirs?.first && now === 1,
    result: result ? { winner: result.winner, grade: result.grade, yours: result.yours, theirs: result.theirs, prize: result.prize } : null,
  }
}

/** The turn at whose end this store cannot pay any more, if the ship stays as it is. Null if that is after the last turn. */
function shortOn(run: Run, what: 'food' | 'energy', y: Year): number | null {
  const change = what === 'food' ? y.made.food - y.used.people : y.made.energy - y.used.modules - y.used.engines
  if (change >= 0) return null
  const turn = run.turn + Math.floor(run.stores[what] / -change)
  return turn < N.last ? turn : null
}

export function view(run: Run): View {
  const y = forecast(run), job = run.jobs[0], t = run.turn, here = run.colonies.find((c) => c.turn === t)
  const orders = run.news.filter((m) => m.type === 'order').map((m) => orderView(run, m as Message & { type: 'order' }))
  const next = nextStop(run), said = run.news
  const coming: Coming[] = [{ turn: N.last, what: 'last' }]
  if (job) coming.push({ turn: job.done, what: 'job', module: job.what })
  if (y.birthIn && t + y.birthIn <= N.last) coming.push({ turn: t + y.birthIn, what: 'born' })
  if (next) coming.push({ turn: next, what: 'stop', name: run.route === null ? undefined : run.setup.worlds[run.stop + 1][run.route].name })
  for (const o of orders) {
    if (o.mine && o.mine.arrives > t) coming.push({ turn: o.mine.arrives, what: 'arrives', kind: o.kind })
    else if (o.mine && !o.ends && !o.result) coming.push({ turn: Math.min(N.last, o.mine.arrives + delay(run)), what: 'answer', kind: o.kind })
    if (o.ends && !o.result) coming.push({ turn: Math.min(N.last, o.ends + delay(run)), what: 'result', kind: o.kind })
  }
  const reports = said.filter((m) => m.type === 'report'), report = reports.at(-1)
  const known = (who: Company) => orders.reduce((sum, o) => sum + (o.result?.winner === who ? o.result.prize : 0), 0)
  const firsts = (who: Company) => orders.reduce((sum, o) => sum + (o.first?.who === who ? o.first.bonus : 0), 0)
  const end = { you: containersOf(run, 'you'), ostara: containersOf(run, 'ostara') }
  const settled = said.find((m) => m.type === 'bet'), bet = run.bet && { kind: run.bet, stake: N.offers.bet.stake, won: settled?.type === 'bet' ? settled.won : null }
  const extra = run.gifts.reduce((sum, g) => sum + g.containers, 0) + (bet && bet.won !== null ? (bet.won ? bet.stake : -bet.stake) : 0)
  return {
    seed: run.seed, start: run.start, ship: run.setup.ship, turn: t, last: N.last, over: run.over, delay: delay(run), travel: travel(run),
    stores: { ...run.stores }, capacity: capacity(run), stored: stored(run), containers: run.containers,
    crews: run.crews, idle: idle(run), beds: beds(run), year: y,
    short: { food: shortOn(run, 'food', y), energy: shortOn(run, 'energy', y) },
    hexes: run.hexes.map((h) => {
      const j = run.jobs.find((x) => x.q === h.q && x.r === h.r)
      return { q: h.q, r: h.r, module: h.module, crew: h.crew, works: works(h), dark: y.dark.includes(h), beds: h.module === 'homes' ? bedsAt(run.hexes, h) : 0, job: j ? { what: j.what, done: j.done } : null }
    }),
    extra: job?.grows ? { q: job.q, r: job.r, done: job.done, what: job.what } : null,
    stop: run.atStop && !run.over ? {
      number: run.stop + 1, world: { name: run.world.name, traits: [...run.world.flaws], offer: run.offer }, flaws: countFlaws(run.world), loads: run.loads,
      offer: run.offer && { what: run.offer, answer: run.answer, problem: run.answer ? null : offerProblem(run), asks: !offerProblem(run), order: run.names },
      left: here?.left ?? 0, used: here?.used ?? null, focus: run.focus, route: run.route,
      next: next ? { turn: next, worlds: [glimpse(run, run.stop + 1, 0), glimpse(run, run.stop + 1, 1)] } : null,
    } : null,
    flight: !run.atStop && next && run.route !== null ? { turn: next, world: glimpse(run, run.stop + 1, run.route), focus: run.focus } : null,
    orders, ostara: report?.type === 'report' ? { crews: report.crews, hull: report.hull, at: report.at } : null,
    news: [...said].reverse(), coming: coming.filter((c) => c.turn > t).sort((a, b) => a.turn - b.turn),
    winner: !run.over ? null : run.over === 'lost' || end.ostara > end.you ? 'ostara' : end.you > end.ostara ? 'you' : 'both',
    gifts: run.gifts.map((g) => ({ ...g })), bet, closed: ordersClosed(run), missed: next === null ? [] : run.ahead.flatMap((o, i) => (o && o !== 'freighter' && (run.route ?? i) === i ? [run.setup.worlds[run.stop + 1][i].name] : [])),
    score: run.over ? end : { you: known('you') + firsts('you') + extra, ostara: known('ostara') + firsts('ostara') }, least: orders.some((o) => o.first?.least),
    colonies: run.colonies.map((c) => ({ name: c.world.name, left: c.left, alive: Math.max(0, c.left - c.flaws), turn: c.turn })),
    stops: run.visited.map((x) => ({ turn: x.turn, name: x.name, traits: [...x.flaws] })), helped: run.over ? run.rival.helped.map((x) => ({ ...x })) : [], log: run.log.map((x) => ({ ...x })),
  }
}

/** beds: how many the ship gains or loses when this is ready. problem: why it cannot be built now. */
/** full: the price without a workshop and without a bonus. */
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

/** What the player could do on this turn, besides waiting. build: anything at all. useful: a room with something in it, or space for an open order. */
export function canDo(run: Run, v = view(run)): { build: boolean; useful: boolean; staff: boolean; claim: boolean } {
  const places = run.jobs.length ? [] : [...run.hexes.filter((h) => h.module === null || h.module === 'lab'), ...rim(run)]
  const could = places.flatMap((h) => options(run, h.q, h.r).filter((o) => !o.problem)), space = v.orders.some((o) => o.kind === 'build' && !o.mine && !o.problem?.startsWith('This order'))
  return {
    build: could.length > 0,
    useful: could.some((o) => o.what !== 'hull' || space),
    staff: v.idle > 0 && v.hexes.some((h) => !h.crew && !h.job && CREWED.includes(h.module!)),
    claim: ready(v).length > 0,
  }
}
/** The orders for which you could send a claim now that can still win. */
export const ready = (v: View) => v.orders.filter((o) => !o.mine && !o.problem && !o.hopeless)

/**
 * Why a flight stops on this turn, or null if there is nothing new to do. was: the turn before.
 * A message alone does not stop it: the player reads all of them at the next stop, when there is something to decide.
 * Two are worth a stop of their own: the letter from the people the player left, and the first container of the run.
 */
export function needsYou(run: Run, was?: View): string | null {
  const v = view(run), fresh = (type: Message['type']) => run.news.find((m) => m.type === type && m.arrives === v.turn)
  if (v.over) return 'the run is over'
  if (v.stop) return `you reach ${v.stop.world.name}`
  for (const what of ['food', 'energy'] as const) {
    const at = v.short[what]
    if (at !== null && at <= v.turn + 1 && !(was && was.short[what] !== null && was.short[what]! <= was.turn)) return at === v.turn ? `there is not enough ${what} for this turn` : `${what} runs out next turn`
  }
  if (fresh('hungry')) return 'people are hungry'
  if (fresh('colony')) return 'the people you left have written'
  if (fresh('first') && run.news.find((m) => m.type === 'first') === fresh('first')) return run.gifts.length ? 'Cradle has paid you for being first' : 'you have won your first container'
  const open = ready(v), before = (o: OrderView) => was?.orders.find((x) => x.kind === o.kind)?.now ?? 0
  const better = was && open.find((o) => o.now > before(o))
  if (better) return before(better) ? 'your claim would be better now' : 'you can send a claim now'
  if (open.some((o) => o.lastToSend === v.turn)) return 'last turn to send a claim'
  if (open.some((o) => run.news.some((m) => m.type === 'claim' && m.kind === o.kind && m.arrives === v.turn))) return 'Ostara has sent a claim, and you can still send yours'
  const can = canDo(run, v)
  if (fresh('ready') && can.useful) return 'your people can build again'
  if ((fresh('ready') || fresh('born')) && can.staff) return 'a crew is free, and a room waits for it'
  return null
}

/**
 * Is that reason to stop still true, after what the player has done on this turn? then: the view when the flight stopped.
 * A reason that the player can do something about goes when they have done it. A fact of this turn, like a letter, stays.
 */
export function stillTrue(why: string, then: View, now: View, can: ReturnType<typeof canDo>): boolean {
  const short = (v: View, what: 'food' | 'energy') => v.short[what] !== null && v.short[what]! <= v.turn + 1
  if (why.includes('claim')) return ready(then).every((o) => ready(now).some((x) => x.kind === o.kind))
  if (why.includes('build again')) return can.useful
  if (why.includes('a room waits')) return can.staff
  for (const what of ['food', 'energy'] as const) if (why.includes(what)) return short(now, what)
  if (why.includes('hungry')) return !short(then, 'food') || short(now, 'food')
  return true
}

/** End turns until something needs the player. At least one turn passes. */
export function flyOn(run: Run): string {
  for (;;) {
    const was = view(run)
    act(run, 'end')
    const why = needsYou(run, was)
    if (why) return why
  }
}

/** True when the player may jump to the end: every order is closed, and no offer waits for an answer here. */
export const nothingLeft = (v: View) => !v.over && v.closed && !v.stop?.offer?.asks

/** Fly to the end at once. At stops the ship loads what runs out first. It leaves nobody behind and builds nothing. */
export function seeEnd(run: Run): void {
  while (!run.over) {
    if (run.atStop) {
      if (!offerProblem(run)) act(run, 'offer no')
      while (run.loads && stored(run) < capacity(run)) {
        const y = forecast(run), turns = (what: 'food' | 'energy') => (y[what] < 0 ? run.stores[what] / -y[what] : Infinity)
        act(run, `load ${turns('energy') < turns('food') ? 'energy' : 'food'}`)
      }
      if (!run.focus) act(run, 'focus grow')
      if (nextStop(run) && run.route === null) act(run, 'route left')
    }
    act(run, 'end')
  }
}
