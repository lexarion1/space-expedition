/* One offer on every world: is "take it or leave it" a real choice? The trial from before seven of these went into the game.
 *
 * OLD: it plays the race that stage 2 was until 2026-12-26, and the program in ../game/ no longer has it. To run it, take the last version with the race:
 *   git worktree add ../space-expedition-race 88e0011 && node ../space-expedition-race/_tools/offers.ts
 *
 *   node _tools/offers.ts                 every offer on trial, at several prices, half a minute
 *   node _tools/offers.ts --only mine     only the offers with this word in their name
 *   node _tools/offers.ts --worth         what is one crew, one room or 10 materials worth, early and late? As gifts, without a price
 *   node _tools/offers.ts --best          only the prices that were picked, with the situations in which each side is right
 *   node _tools/offers.ts --runs          whole runs with one picked offer on every world: who wins, if you never, always or wisely take them
 *   node _tools/offers.ts --routes        does it matter which world you fly to next? Without offers, and with an offer you can see from afar
 *   HEX=3 CREW=4 node _tools/offers.ts --now     the game with its own offers: how strong is Ostara, if it gains a room and a crew every so many turns?
 *   node _tools/offers.ts --games 300 --from 90000    more runs, other dice (default 160, from 0)
 *   node _tools/offers.ts --first         with the start for a first campaign
 *
 * It uses the rules and the simulated players of the game, from ../game/, and changes neither. It plays with the ship, the orders
 * and the numbers of Ostara of that day, and without the offers that the game has now. One rule of Ostara has changed since, so the
 * numbers of the report come out a little different: its settlers mind every flaw except bad air.
 * How good the game is with its own offers: npm run bots in ../game/.
 * At every stop the run is copied. One copy takes the offer, the other leaves it, and both play on with the same dice.
 * From there six plans are played on both sides, and two players are read from them:
 *   lucky     the best of the six counts, so this player always finds the plan that fits. Both sides have this luck
 *   ordinary  the average of the six: a player who has a plan and stays with it
 * An offer is a choice only if it is one for both of them.
 * A container from an offer stands on the world: it counts at once, and can be opened like any other.
 * What was learned is in research/world-offers-check.md.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { N } from '../game/src/rules/numbers.ts'
import { capacity, containersOf, delay, idle, newRun, nextStop, stored, type Kind, type Run, type Start, type Store } from '../game/src/rules/run.ts'
import { view, type View } from '../game/src/rules/view.ts'
import { between, dice, makeSetup, shuffled, TRAITS } from '../game/src/rules/world.ts'
import { bestPlace, PLAN, playRun, playTurn, type Plan } from '../game/play/player.ts'

const KINDS: Kind[] = ['colony', 'build', 'grow']
Object.assign(N, { rivalHexEvery: 6, rivalHexSoon: 6, rivalCrewEvery: 4, rivalKeeps: 6 }) // Ostara as on the day of the trial, but its settlers now mind every flaw except bad air
const bare = (seed: number, start: Start) => newRun(seed, start, { ...makeSetup(seed, 'first'), offers: [] }) // the ship and the orders of that day
/** A run, and what the offers did to the score. */
interface Trial { run: Run; plan: Plan; score: number; bets: { kind: Kind; stake: number }[]; debt?: number; met: string[] }
interface Offer {
  name: string
  prices: number[] // on trial
  pick?: number // the price that was picked. None: the offer was dropped
  until?: number // the last turn on which it is still a question. Later everybody would take it
  can: (t: Trial, price: number) => boolean
  take: (t: Trial, price: number) => void
  leave?: (t: Trial, price: number) => void // some offers have two good sides
}

// ------------------------------------------------------------------------------------------------ helpers
const add = (run: Run, what: Store, n: number) => { run.stores[what] = Math.max(0, run.stores[what] + (n > 0 ? Math.min(n, capacity(run) - stored(run)) : n)) }
/** Ostara reaches its next stops sooner, and has waited longer for every order. */
function hurry(run: Run, turns: number) {
  const plan = run.setup.rival, next = plan.stops.find((s) => s.turn >= run.turn)
  if (next) {
    const by = Math.min(turns, Math.max(0, next.turn - run.turn - 1))
    for (const s of plan.stops) if (s.turn >= next.turn) s.turn -= by
  }
  for (const h of run.rival.heard.values()) h.at -= turns
}
/** Every later stop comes sooner or later. A stop that now fits before the end is added, one that does not is dropped. */
function shift(run: Run, turns: number) {
  const s = run.setup, d = dice(run.seed, `more ${run.stop}`)
  run.stops = run.stops.map((t, i) => (i > run.stop ? t + turns : t)).filter((t) => t <= N.last)
  s.worlds.length = Math.min(s.worlds.length, run.stops.length)
  const next = run.stops.at(-1)! + between(d, N.jumpMin, N.jumpMax)
  if (turns < 0 && next <= N.last) {
    run.stops.push(next)
    s.worlds.push([0, 1].map((side) => ({ name: `new ${side}`, flaws: TRAITS.map(() => d() < N.flawChance), look: shuffled(d, [0, 1, 2, 3, 4]) })))
  }
}
/** Orders that nobody has claimed, as far as the player knows. */
const open = (v: View) => v.orders.filter((o) => !o.mine && !o.first && !o.theirs && !o.result)
/** The order that the player would bet on: one that could be claimed now, or the one where least is missing. */
function betOn(v: View, run: Run): Kind | null {
  const far = (k: Kind) => (k === 'build' ? N.hullFor[0] - v.hexes.length : k === 'grow' ? 2 * (N.crewsFor[0] - v.crews) : v.stop && v.stop.number > 1 && v.stop.flaws <= N.colonyFlaws ? 0 : 3)
  return open(v).filter((o) => !run.orders.find((x) => x.kind === o.kind)!.claims.some((c) => c.who === 'ostara' && c.sent <= run.turn - Math.max(1, delay(run)))).map((o) => ({ kind: o.kind, far: o.problem ? Math.max(1, far(o.kind)) : 0 })).sort((a, b) => a.far - b.far)[0]?.kind ?? null
}

// ------------------------------------------------------------------------------------------------ the offers
const rooms = (run: Run, n: number) => { for (let i = 0; i < n && run.hexes.length < N.maxHull; i++) { const [q, r] = bestPlace(run, 'hull')!.split(',').map(Number); run.hexes.push({ q, r, module: null, crew: false, steady: false, since: run.turn }) } }
const pay = (t: Trial, n: number) => { t.score += n; t.run.containers += n }
const growing = (run: Run) => run.jobs.some((j) => j.grows) // a job outside the ship may want the same place
const crewsMore = (run: Run, n: number) => { run.rival.crews = Math.min(N.rivalRoom, run.rival.crews + n) }

/** price: what the number means stands behind each offer. */
const OFFERS: Offer[] = [
  { name: 'strangers', prices: [11, 12, 22, 23], pick: 11, // a broken ship. tens: crews that come aboard. ones: containers that you take from it instead
    can: () => true, take: ({ run }, p) => { run.crews += Math.floor(p / 10) }, leave: (t, p) => pay(t, p % 10) },
  { name: 'yard', prices: [1, 2, 3], // an old yard builds so many empty rooms for you, and as many for Ostara
    can: ({ run }) => !growing(run) && run.hexes.length < N.maxHull, take: ({ run }, p) => { rooms(run, p); run.rival.hull += p } },
  { name: 'hall', prices: [1, 2], pick: 2, until: 22, // sleepers: so many crews for you, and as many for Ostara
    can: () => true, take: ({ run }, p) => { run.crews += p; crewsMore(run, p) } },
  { name: 'bet', prices: [1, 2, 3], pick: 2, // you win or lose so many containers: whose claim for this order is first at Cradle?
    can: ({ run }) => betOn(view(run), run) !== null, take: (t, p) => { t.bets.push({ kind: betOn(view(t.run), t.run)!, stake: p }) } },
  { name: 'mine', prices: [0, 10, 20], pick: 0, // a crew stays for good. One container, and so many materials
    can: ({ run }) => run.crews > 3, take: (t, p) => { lose(t.run, 1); pay(t, 1); add(t.run, 'materials', p) } },
  { name: 'valley', prices: [42, 51, 52, 53], pick: 52, until: 22, // people rest: one crew is born at once. tens: supplies of this stop that they eat. ones: turns that the next stop comes later
    can: ({ run }, p) => run.loads >= Math.floor(p / 10) && nextStop(run) !== null && view(run).beds > run.crews, take: ({ run }, p) => { run.crews += 1; run.loads -= Math.floor(p / 10); if (p % 10) shift(run, p % 10) } },
  { name: 'hungry', prices: [40, 43, 46, 53], pick: 46, // a settlement gives a container for food. tens: supplies of this stop. ones: turns that your next crew comes later
    can: ({ run }, p) => run.loads >= Math.floor(p / 10), take: (t, p) => { t.run.loads -= Math.floor(p / 10); t.run.growth -= p % 10; pay(t, 1) } },
  { name: 'rescue', prices: [12, 22, 32, 23], pick: 32, until: 22, // people of Ostara are stranded here. You tell Oss where they are, and he has more crews. tens: his crews. ones: containers that they give you
    can: () => true, take: (t, p) => { crewsMore(t.run, Math.floor(p / 10)); pay(t, p % 10) } },
  { name: 'debt', prices: [1, 2, 3], // so many containers now, and your next claim has one star less, but never none
    can: ({ run, debt }) => debt === undefined && (run.orders.length < 3 || run.orders.some((o) => !o.claims.some((c) => c.who === 'you') && !o.decided)), take: (t, p) => { pay(t, p); t.debt = t.run.orders.reduce((n, o) => n + o.claims.filter((c) => c.who === 'you').length, 0) } },
  { name: 'depot', prices: [10, 20, 30], // so many materials, and Ostara is 2 turns faster
    can: () => true, take: (t, p) => { add(t.run, 'materials', p); hurry(t.run, 2) } },
  { name: 'vein', prices: [10, 20, 30], // a crew stays for good, for so many materials
    can: ({ run }) => run.crews > 3, take: (t, p) => { lose(t.run, 1); add(t.run, 'materials', p) } },
  { name: 'wreck', prices: [11, 21, 22], // tens: empty rooms at once. ones: turns that the next stop comes later
    can: ({ run }) => !growing(run) && run.hexes.length < N.maxHull && nextStop(run) !== null, take: ({ run }, p) => { rooms(run, Math.floor(p / 10)); shift(run, p % 10) } },
  { name: 'current', prices: [4, 8], // the next stop comes 2 turns sooner, for so much energy
    can: ({ run }, p) => run.stores.energy >= p && (nextStop(run) ?? 0) - run.turn > 2, take: ({ run }, p) => { run.stores.energy -= p; shift(run, -2) } },
]
for (const x of (process.env.PRICES ?? '').split(' ').filter(Boolean)) OFFERS.find((o) => o.name === x.split('=')[0])!.pick = Number(x.split('=')[1]) // to try others: PRICES="mine=10 debt=1" node _tools/offers.ts --runs
const PICKED = OFFERS.filter((o) => o.pick !== undefined )
/** Gifts without a price, to learn what things are worth. */
const GIFTS: Offer[] = [
  ...(['materials', 'food', 'energy'] as Store[]).map((s): Offer => ({ name: `10 ${s}`, prices: [1], can: () => true, take: (t) => add(t.run, s, 10) })),
  { name: 'an empty room', prices: [1], can: ({ run }) => run.hexes.length < N.maxHull && !run.jobs.some((j) => j.grows), take: ({ run }) => { const [q, r] = bestPlace(run, 'hull')!.split(',').map(Number); run.hexes.push({ q, r, module: null, crew: false, steady: false, since: run.turn }) } },
  { name: 'one crew', prices: [1], can: () => true, take: ({ run }) => { run.crews += 1 } },
  { name: 'one crew less', prices: [1], can: ({ run }) => run.crews > 3, take: ({ run }) => lose(run, 1) },
  { name: 'next stop 2 turns sooner', prices: [1], can: ({ run }) => (nextStop(run) ?? 0) - run.turn > 2, take: ({ run }) => shift(run, -2) },
  { name: 'next stop 1 turn later', prices: [1], can: ({ run }) => nextStop(run) !== null, take: ({ run }) => shift(run, 1) },
  { name: 'Ostara 2 turns sooner', prices: [1], can: () => true, take: ({ run }) => hurry(run, 2) },
  { name: 'Ostara gets a crew', prices: [1], can: () => true, take: ({ run }) => { run.rival.crews = Math.min(N.rivalRoom, run.rival.crews + 1) } },
  { name: 'Ostara gets a room', prices: [1], can: () => true, take: ({ run }) => { run.rival.hull += 1 } },
  { name: 'Ostara loses a crew', prices: [1], can: () => true, take: ({ run }) => { run.rival.crews -= 1 } },
]
function lose(run: Run, n: number) {
  run.crews -= n
  while (idle(run) < 0) (run.hexes.find((h) => h.crew && h.module === 'workshop') ?? run.hexes.find((h) => h.crew)!).crew = false
}
// ------------------------------------------------------------------------------------------------ playing on
const copy = (t: Trial): Trial => structuredClone(t)
function turn(t: Trial) {
  playTurn(t.run, t.plan)
  if (t.debt === undefined) return
  const mine = t.run.orders.flatMap((o) => o.claims.filter((c) => c.who === 'you')).sort((a, b) => a.sent - b.sent)
  if (mine.length > t.debt) { mine[t.debt].grade = Math.max(1, mine[t.debt].grade - 1); t.debt = undefined }
}
function finish(t: Trial): Trial {
  while (!t.run.over) turn(t)
  return t
}
type Who = 'lucky' | 'ordinary'
/** What six plans make of this moment. */
function ends(t: Trial): Record<Who, number> {
  const leads = PLANS.map((plan) => {
    const next = copy(t)
    next.plan = t.bets.length ? { ...plan, want: { ...plan.want, ...Object.fromEntries(t.bets.map((b) => [b.kind, 1])) } } : plan
    return score(finish(next)).lead
  })
  return { lucky: Math.max(...leads), ordinary: mean(leads) }
}
interface End { lead: number; you: number; ostara: number }
function score(t: Trial): End {
  let you = containersOf(t.run, 'you') + t.score, ostara = containersOf(t.run, 'ostara')
  for (const b of t.bets) {
    const first = t.run.orders.find((o) => o.kind === b.kind)!.first?.who
    you += first === 'you' ? b.stake : first === 'ostara' ? -b.stake : 0
  }
  return { lead: t.run.over === 'lost' ? -9 : you - ostara, you, ostara }
}

/** What a player can see at this stop. Every rule of thumb is one of these with a limit. */
function sees(t: Trial, run = t.run, v = view(run)): Record<string, number> {
  const order = (k: Kind) => v.orders.find((o) => o.kind === k), mine = (k: Kind) => Number(!!order(k)?.mine || !!order(k)?.result || v.turn > (order(k)?.lastToSend ?? 99))
  const hers = (k: Kind) => Number(!!order(k)?.theirs || !!order(k)?.result), report = v.news.find((m) => m.type === 'report') as { crews: number; hull: number } | undefined, left = (nextStop(run) ?? N.last) - v.turn
  const missing = (steps: readonly number[], have: number) => (steps.find((x) => x > have) ?? 99) - have
  return {
    turn: v.turn, 'supplies here': v.stop!.loads, 'free crews': v.idle, crews: v.crews, 'free beds': v.beds - v.crews, rooms: v.hexes.length, materials: v.stores.materials,
    '"Build big" claimed': mine('build'), '"Grow" claimed': mine('grow'), '"Colony" claimed': mine('colony'), 'your orders still open': KINDS.filter((k) => !mine(k)).length, 'your claims sent': KINDS.filter((k) => order(k)?.mine).length,
    'crews missing for a star': mine('grow') ? 99 : missing(N.crewsFor, v.crews), 'rooms missing for a star': mine('build') ? 99 : missing(N.hullFor, v.hexes.length),
    'Ostara claimed "Grow"': hers('grow'), 'Ostara claimed "Build big"': hers('build'), 'Ostara claimed "Colony"': hers('colony'), "Ostara's rooms": report?.hull ?? 12, "Ostara's crews": report?.crews ?? 10,
    'lead in containers': v.score.you + t.score - v.score.ostara, 'orders you could claim now': v.orders.filter((o) => !o.mine && !o.problem).length, 'could claim the bet now': betOn(v, run) && !v.orders.find((o) => o.kind === betOn(v, run))!.problem ? 1 : 0,
    'supplies to spare': Math.floor((N.load * v.stop!.loads + Math.min(0, v.stores.food + v.year.food * left) + Math.min(0, v.stores.energy + v.year.energy * left)) / N.load),
  }
}

/** The four best plans of bots.ts --short, and two that are less good. The players differ, so an offer may suit one of them. */
const PLANS: Plan[] = [[1, 3, 2], [1, 2, 2], [1, 2, 3], [2, 3, 2], [1, 2, 1], [2, 2, 2]].map(([colony, build, grow]) => ({ ...PLAN, want: { colony, build, grow, heavy: 1 }, lead: 'life', leak: 2, keep: 5 }))

interface Case { see: Record<string, number>; lucky: Record<string, number>; ordinary: Record<string, number> } // both:  containers more, or less, if you take the offer
interface Job { what: 'cases' | 'runs' | 'routes' | 'now'; from: number; games: number; start: Start; only: string; best: boolean; worth: boolean; rules: Record<string, Rule> }

function cases(job: Job): Case[] {
  const out: Case[] = [], offers = (job.worth ? GIFTS : job.best ? PICKED : OFFERS).filter((o) => o.name.includes(job.only))
  for (let seed = job.from; seed < job.from + job.games; seed++) {
    const t: Trial = { run: bare(seed, job.start), plan: PLANS[seed % PLANS.length], score: 0, bets: [], met: [] }
    const stops: Trial[] = []
    while (!t.run.over) {
      if (t.run.atStop && t.run.stop > 0) stops.push(copy(t))
      playTurn(t.run, t.plan)
    }
    for (const at of stops) {
      const left = ends(at), gain: Record<Who, Record<string, number>> = { lucky: {}, ordinary: {} }
      for (const o of offers) for (const p of job.best ? [o.pick!] : o.prices) {
        const next = copy(at)
        if (!o.can(next, p)) continue
        o.take(next, p)
        const without = o.leave ? copy(at) : null
        if (without) o.leave!(without, p)
        const taken = ends(next), other = without ? ends(without) : left
        for (const who of ['lucky', 'ordinary'] as Who[]) gain[who][`${o.name} ${p}`] = taken[who] - other[who]
      }
      out.push({ see: sees(at), ...gain })
    }
  }
  return out
}

// ------------------------------------------------------------------------------------------------ whole runs
/** Rules of thumb that a player can follow. Filled from the first half of the cases. */
type Clue = { what: string; low: boolean; limit: number }
type Rule = { a: Clue; b?: Clue; both?: boolean }
const holds = (c: Clue, see: Record<string, number>) => (c.low ? see[c.what] <= c.limit : see[c.what] > c.limit)
const follows = (r: Rule, see: Record<string, number>) => (!r.b ? holds(r.a, see) : r.both ? holds(r.a, see) && holds(r.b, see) : holds(r.a, see) || holds(r.b, see))
const say = (c: Clue) => (/claimed|now$/.test(c.what) && c.limit === 0 ? `${c.low ? 'NOT ' : ''}${c.what}` : `${c.what} ${c.low ? '≤' : '>'} ${c.limit}`)
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
const spread = (list: number[]) => { const m = mean(list); return Math.sqrt(mean(list.map((x) => (x - m) ** 2)) / Math.max(1, list.length - 1)) }

type Seen = { see: Record<string, number>; gain: number }
/** The one or two clues that earn most. Each side must cover at least a sixth of the cases, or it is not a choice. */
function bestRule(list: Seen[]): Rule {
  const clues: Clue[] = Object.keys(list[0].see).flatMap((what) => {
    const values = [...new Set(list.map((c) => c.see[what]))].sort((a, b) => a - b).slice(0, -1)
    return (values.length > 9 ? values.filter((_, i) => i % Math.ceil(values.length / 9) === 0) : values).flatMap((limit) => [true, false].map((low) => ({ what, low, limit })))
  })
  const marks = clues.map((c) => list.map((x) => holds(c, x.see)))
  let best: Rule = { a: clues[0] }, top = -Infinity
  const test = (rule: Rule, on: (i: number) => boolean, fine: number) => {
    let sum = -fine * list.length, n = 0
    for (let i = 0; i < list.length; i++) if (on(i)) { sum += list[i].gain; n++ }
    if (sum > top && n >= list.length / 6 && n <= (5 * list.length) / 6) { top = sum; best = rule }
  }
  for (const [x, a] of clues.entries()) test({ a }, (i) => marks[x][i], 0)
  for (const [x, a] of clues.entries()) for (let y = x + 1; y < clues.length; y++) if (clues[y].what !== a.what) for (const both of [true, false])
    test({ a, b: clues[y], both }, both ? (i) => marks[x][i] && marks[y][i] : (i) => marks[x][i] || marks[y][i], 0.06) // a second clue has to earn its place
  return best
}

/** The offers on the two worlds of a stop. No offer comes twice in a run, and the two worlds never have the same one. */
function offersOf(t: Trial, stop: number, only = ''): (Offer | null)[] {
  const deck = shuffled(dice(t.run.seed, `offers ${stop}`), PICKED).filter((o) => o.name.includes(only) && !t.met.includes(o.name) && t.run.turn <= (o.until ?? 99))
  return [0, 1].map((side) => deck.filter((_, i) => i % 2 === side).find((o) => o.can(t, o.pick!)) ?? null)
}
type Style = 'none' | 'never' | 'always' | 'coin' | 'wise'
interface Ending { you: number; ostara: number; lead: number; hungry: number; taken: number; seen: number; lost: boolean }
function runs(job: Job): Record<Style, Ending>[] {
  return Array.from({ length: job.games }, (_, i) => Object.fromEntries((['none', 'never', 'always', 'coin', 'wise'] as Style[]).map((style) => {
    const seed = job.from + i, t: Trial = { run: bare(seed, job.start), plan: PLANS[seed % PLANS.length], score: 0, bets: [], met: [] }, coin = dice(seed, 'coin')
    let taken = 0, seen = 0
    while (!t.run.over) {
      const o = style !== 'none' && t.run.atStop && t.run.stop > 0 ? offersOf(t, t.run.stop, job.only)[0] : null
      if (o) {
        t.met.push(o.name)
        const yes = style === 'always' || (style === 'coin' && coin() < 0.5) || (style === 'wise' && follows(job.rules[o.name], sees(t)))
        seen++
        if (yes) {
          taken++
          o.take(t, o.pick!)
          for (const b of t.bets) t.plan = { ...t.plan, want: { ...t.plan.want, [b.kind]: 1 } }
        } else o.leave?.(t, o.pick!)
      }
      turn(t)
    }
    return [style, { ...score(t), hungry: t.run.hungry, taken, seen, lost: t.run.over === 'lost' }]
  })) as Record<Style, Ending>)
}

type Pair = Record<Who, number>[]
interface Fork { turn: number; colony: boolean; bare: Pair; rich: Pair; habit: number }
/** At every stop: fly left, or fly right? What each side is worth in the end, without offers and with one on each world. */
function routes(job: Job): Fork[] {
  const out: Fork[] = []
  for (let seed = job.from; seed < job.from + job.games; seed++) {
    const t: Trial = { run: bare(seed, job.start), plan: PLANS[seed % PLANS.length], score: 0, bets: [], met: [] }
    while (!t.run.over) {
      const at = t.run.atStop && nextStop(t.run) !== null ? copy(t) : null
      turn(t)
      if (!at) continue
      const stop = at.run.stop + 1, colony = !!view(at.run).orders.find((o) => o.kind === 'colony')?.mine
      const sides = [0, 1].map((side) => {
        const next = copy(at), world = next.run.setup.worlds[stop][side]
        next.run.setup.worlds[stop] = [world, structuredClone(world)] // both sides lead to the same world, so the player flies there
        while (!next.run.over && next.run.stop < stop) turn(next)
        const bare = ends(next), o = next.run.over ? null : offersOf(next, stop)[side]
        if (!o) return [bare, bare]
        const yes = copy(next), no = copy(next)
        o.take(yes, o.pick!)
        o.leave?.(no, o.pick!)
        const a = ends(yes), b = ends(no)
        return [bare, { lucky: Math.max(a.lucky, b.lucky), ordinary: Math.max(a.ordinary, b.ordinary) }]
      })
      out.push({ turn: at.run.turn, colony, bare: [sides[0][0], sides[1][0]], rich: [sides[0][1], sides[1][1]], habit: t.run.route ?? 0 })
    }
  }
  return out
}

/** The game as it is now: its own offers, its own player, and an Ostara as fast as you say. */
type Now = Record<string, number>
function now(job: Job): Record<string, Now>[] {
  N.rivalHexEvery = N.rivalHexSoon = Number(process.env.HEX ?? 3)
  N.rivalCrewEvery = Number(process.env.CREW ?? 4)
  return Array.from({ length: job.games }, (_, i) => Object.fromEntries((['none', 'never', 'always', 'wise'] as const).map((style) => {
    const seed = job.from + i, setup = makeSetup(seed, 'first')
    const run = playRun(newRun(seed, job.start, style === 'none' ? { ...setup, offers: [] } : setup), { ...PLANS[seed % PLANS.length], offers: style === 'none' ? 'never' : style })
    const you = containersOf(run, 'you'), ostara = containersOf(run, 'ostara')
    return [style, { you, ostara, 'you win %': 100 * Number(run.over === 'time' && you > ostara), 'even %': 100 * Number(you === ostara), ...Object.fromEntries(KINDS.map((k) => [`${k} won %`, 100 * Number(run.orders.find((o) => o.kind === k)?.decided?.winner === 'you')])) }]
  })))
}

export { bestRule, cases, OFFERS, PLANS, sees, type Case, type Job, type Offer, type Rule, type Trial }

const args = process.argv.slice(2), has = (x: string) => args.includes(x), num = (x: string, or: number) => (has(x) ? Number(args[args.indexOf(x) + 1]) : or)
if (!isMainThread) { const job = workerData as Job; parentPort!.postMessage({ cases, runs, routes, now }[job.what](job)) }
else if (process.argv[1]?.endsWith('offers.ts')) {
  const games = num('--games', 160), from = num('--from', 0), start: Start = has('--first') ? 'first' : 'full', only = has('--only') ? args[args.indexOf('--only') + 1] : '', best = has('--best')
  const workers = Math.max(1, Math.min(8, availableParallelism() - 3)), part = Math.ceil(games / workers), f = (x: number) => (x > 0 ? '+' : '') + x.toFixed(2)
  const pc = (n: number, of: number) => `${Math.round((100 * n) / of)}%`, until = (id: string) => OFFERS.find((o) => o.name === id.split(' ')[0])?.until ?? 99
  const seen = (list: Case[], id: string, who: Who = 'ordinary', late = false): Seen[] => list.filter((c) => id in c[who] && (late || c.see.turn <= until(id))).map((c) => ({ see: c.see, gain: c[who][id] }))
  const work = async <T>(job: Partial<Job>): Promise<T[]> => (await Promise.all(Array.from({ length: workers }, (_, i) => new Promise<T[]>((ok, bad) =>
    new Worker(new URL(import.meta.url), { workerData: { what: 'cases', games: part, start, only, best, worth: false, rules: {}, ...job, from: (job.from ?? from) + i * part } satisfies Job }).once('message', ok).once('error', bad))))).flat()
  if (has('--runs')) {
    const mine = PICKED.filter((o) => o.name.includes(only)), learned = await work<Case>({ from: from + 500000, games: Math.min(part, 50), best: true }) // the rules of thumb come from other dice
    const rules = Object.fromEntries(mine.map((o) => [o.name, bestRule(seen(learned, `${o.name} ${o.pick}`))]))
    const all = await work<Record<Style, Ending>>({ what: 'runs', rules })
    console.log(`${all.length} whole runs, ${start === 'full' ? 'full delay' : 'first campaign'}, from ${from}. One offer on every world from the second stop on. "none" is the game as it is.\n`)
    console.table(Object.fromEntries(mine.map((o) => { const r = rules[o.name]; return [o.name, { 'the wise player takes it if': say(r.a) + (r.b ? (r.both ? ' AND ' : ' OR ') + say(r.b) : '') }] })))
    console.table(Object.fromEntries((['none', 'never', 'always', 'coin', 'wise'] as Style[]).map((s) => {
      const l = all.map((x) => x[s]), m = (g: (e: Ending) => number) => mean(l.map(g)).toFixed(2), diff = all.map((x) => x[s].lead - x.none.lead), wise = all.map((x) => x.wise.lead - x[s].lead)
      return [s, { offers: m((e) => e.seen), taken: m((e) => e.taken), you: m((e) => e.you), ostara: m((e) => e.ostara), 'you win': pc(l.filter((e) => e.lead > 0).length, l.length), even: pc(l.filter((e) => e.lead === 0).length, l.length), 'hungry turns': m((e) => e.hungry), lost: pc(l.filter((e) => e.lost).length, l.length), 'lead, against none': `${f(mean(diff))} ±${(2 * spread(diff)).toFixed(2)}`, 'the wise player is ahead by': `${f(mean(wise))} ±${(2 * spread(wise)).toFixed(2)}` }]
    })))
    process.exit(0)
  }
  if (has('--now')) {
    const all = await work<Record<string, Now>>({ what: 'now' })
    console.log(`${all.length} whole runs, ${start === 'full' ? 'full delay' : 'first campaign'}, from ${from}. Ostara gains a room every ${process.env.HEX ?? 3} turns and a crew every ${process.env.CREW ?? 4}.\n`)
    console.table(Object.fromEntries(Object.keys(all[0]).map((s) => [s, Object.fromEntries(Object.keys(all[0][s]).map((k) => [k, Math.round(10 * mean(all.map((x) => x[s][k]))) / 10]))])))
    process.exit(0)
  }
  if (has('--routes')) {
    const all = await work<Fork>({ what: 'routes' }), near = 0.1 // containers. A smaller difference is no difference
    console.log(`${all.length} choices of the next world, ${start === 'full' ? 'full delay' : 'first campaign'}, from ${from}. Differences are containers ahead of Ostara at the end.\n`)
    const parts: [string, (x: Fork) => boolean][] = [['all', () => true], ['before your colony', (x) => !x.colony], ['after your colony', (x) => x.colony]]
    for (const who of ['lucky', 'ordinary'] as Who[]) {
      console.log(`A player who is ${who}`)
      console.table(Object.fromEntries(parts.flatMap(([name, test]) => (['bare', 'rich'] as const).map((k) => {
        const l = all.filter(test), gap = l.map((x) => Math.abs(x[k][0][who] - x[k][1][who])), miss = l.map((x) => Math.max(x[k][0][who], x[k][1][who]) - x[k][x.habit][who])
        return [`${name}, ${k === 'bare' ? 'as it is' : 'with offers'}`, { choices: l.length, 'both the same': pc(gap.filter((g) => g < near).length, l.length), 'between them': `${mean(gap).toFixed(2)} ±${(2 * spread(gap)).toFixed(2)}`, 'the habit is wrong': pc(miss.filter((m) => m >= near).length, l.length), 'the habit loses': mean(miss).toFixed(2) }]
      }))))
    }
    process.exit(0)
  }
  const all = await work<Case>({ worth: has('--worth') })
  console.log(`${part * workers} runs, ${all.length} stops, ${start === 'full' ? 'full delay' : 'first campaign'}, from ${from}. Gains are containers ahead of Ostara at the end, compared with leaving the offer.\n`)
  const rows: Record<string, unknown> = {}
  if (has('--worth')) {
    const parts: [string, (c: Case) => boolean][] = [['all', () => true], ['turn 5-10', (c) => c.see.turn <= 10], ['turn 11-17', (c) => c.see.turn > 10 && c.see.turn <= 17], ['turn 18-29', (c) => c.see.turn > 17], ['"Build big" open for you', (c) => !c.see['"Build big" claimed']], ['"Grow" open for you', (c) => !c.see['"Grow" claimed']], ['both claimed', (c) => !!c.see['"Build big" claimed'] && !!c.see['"Grow" claimed']]]
    for (const g of GIFTS) rows[g.name] = Object.fromEntries(parts.map(([name, test]) => { const l = seen(all.filter(test), `${g.name} 1`).map((c) => c.gain); return [name, `${mean(l).toFixed(2)} ±${(2 * spread(l)).toFixed(2)}`] }))
    console.table(rows)
    process.exit(0)
  }
  for (const o of (best ? PICKED : OFFERS).filter((x) => x.name.includes(only))) for (const p of best ? [o.pick!] : o.prices) {
    const id = `${o.name} ${p}`, list = seen(all, id), lucky = seen(all, id, 'lucky').map((c) => c.gain), row: Record<string, string> = { possible: pc(list.length, all.length) }
    rows[id] = row
    if (list.length < 40) continue
    const rule = bestRule(list.filter((_, i) => i % 2 === 0)), other = list.filter((_, i) => i % 2), part = (yes: boolean) => other.filter((c) => follows(rule, c.see) === yes).map((c) => c.gain)
    const show = (l: number[]) => `${f(mean(l))} ±${(2 * spread(l)).toFixed(2)}`, split = (l: number[]) => [l.filter((x) => x >= 0.1), l.filter((x) => Math.abs(x) < 0.1), l.filter((x) => x <= -0.1)].map((x) => Math.round((100 * x.length) / l.length)).join(' / ')
    Object.assign(row, { 'lucky: better / same / worse %': split(lucky), 'lucky: always': show(lucky), 'ordinary: b / s / w %': split(list.map((c) => c.gain)), 'ordinary: always': show(list.map((c) => c.gain)), 'take it if': say(rule.a) + (rule.b ? (rule.both ? ' AND ' : ' OR ') + say(rule.b) : ''), then: show(part(true)), else: show(part(false)), 'if, share': pc(part(true).length, other.length) })
  }
  console.table(rows)
  if (!best) process.exit(0)
  const parts: [string, (c: Case) => boolean][] = [['turn 5-10', (c) => c.see.turn <= 10], ['turn 11-17', (c) => c.see.turn > 10 && c.see.turn <= 17], ['turn 18-22', (c) => c.see.turn > 17 && c.see.turn <= 22], ['turn 23-29', (c) => c.see.turn > 22]]
  console.log('An ordinary player who always takes it: better / same / worse %, and the average. Here also the late turns on which an offer is no longer made')
  console.table(Object.fromEntries(PICKED.filter((x) => x.name.includes(only)).map((o) => [o.name, Object.fromEntries(parts.map(([name, test]) => {
    const l = seen(all.filter(test), `${o.name} ${o.pick}`, 'ordinary', true).map((c) => c.gain)
    return [name, l.length < 30 ? '-' : `${[l.filter((x) => x >= 0.1), l.filter((x) => Math.abs(x) < 0.1), l.filter((x) => x <= -0.1)].map((x) => Math.round((100 * x.length) / l.length)).join(' / ')}  ${f(mean(l))} ±${(2 * spread(l)).toFixed(2)}`]
  }))])))
}
