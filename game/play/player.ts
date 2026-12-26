/** Simulated players for the rules of stage 2. They see only the view, like a person, and act through commands.
 *
 *  PLAN is a planner who wants all three sides. PLANS are people who love one side, or have one habit. CARELESS is a newcomer
 *  who reads the screen but does not plan. search() is a very strong player: at every world it plays many ways on, and takes the best.
 */
import { N, worseAt, type Module, type Store } from '../src/rules/numbers.ts'
import { act, deadly, fits, loadsOf, mends, price, result, STORES, touches, type Card, type Run, type Side } from '../src/rules/run.ts'
import { view, type ColonyView, type Glimpse, type View } from '../src/rules/view.ts'
import { shuffled, TRAITS, type Dice, type Offer } from '../src/rules/world.ts'

export interface Plan {
  weight: Record<Side, number> // what a star of each side is worth to this person
  unit: number // what one unit of a store is worth, in stars. High: it saves, low: it gives
  keep: number // it leaves nobody if fewer crews would stay aboard
  leave: 'wise' | number // wise: as few as make the colony strong, or struggling, if that pays. A number: always so many
  flaws: number // the most flaws that kill, for a fixed number of people
  ask: 'wise' | 'now' | 'ready' | 'lost' | 'never' // lost: only when children would be lost on the next flight
  send: 'wise' | 'always' | 'lost' | 'never' // from the hold, or a sealed container
  help: 'wise' | 'always' | 'never' // the container of a world for a colony, and not for Earth
  offers: 'wise' | 'yes' | 'no'
  first: 'wise' | Module // what it builds first
  card: 'wise' | Card // the bonus. Not wise: the same for the whole run
  route: 'wise' | 'left' | 'good' // good: the world with the fewest flaws that it can see
  careless?: boolean
  wait?: number[]; unaided?: number[] // colonies that it never hurries, or never helps. For the tables
}
export const PLAN: Plan = {
  weight: { class: 1, worlds: 1, ship: 1 }, unit: 0.015, keep: 5, leave: 'wise', flaws: 1, ask: 'wise', send: 'wise', help: 'wise',
  offers: 'wise', first: 'wise', card: 'wise', route: 'wise',
}
const only = (side: Side): Record<Side, number> => ({ class: 1, worlds: 1, ship: 1, [side]: 3 })
/** People who love one side, or have one habit. */
export const PLANS: Record<string, Plan> = {
  balanced: PLAN,
  teacher: { ...PLAN, weight: only('class') }, // the class first
  founder: { ...PLAN, weight: only('worlds') },
  captain: { ...PLAN, weight: only('ship') },
  impatient: { ...PLAN, ask: 'now' },
  patient: { ...PLAN, ask: 'ready' },
  giver: { ...PLAN, send: 'always', help: 'always' },
  miser: { ...PLAN, send: 'never', help: 'never' },
  'yes-sayer': { ...PLAN, offers: 'yes' },
  'no-sayer': { ...PLAN, offers: 'no' },
}
export const CARELESS: Plan = { ...PLAN, careless: true }

/** Choices for this turn that the plan does not make itself. For the search and the tables. */
export interface Once { offer?: 'yes' | 'no'; leave?: number; ask?: number[]; send?: 'container' | 'hold' | 'no'; help?: number[]; route?: 0 | 1; card?: Card }

export const SIDES: Side[] = ['class', 'worlds', 'ship']
const WORST = N.lost.length - 1

/** Stars with linear steps between the thresholds: 0 at a natural zero, and a little more above three. */
export function smooth(side: Side, count: number): number {
  const [a, b, c] = N.stars[side], zero = side === 'worlds' ? 0 : Math.max(0, 2 * a - b)
  if (count >= c) return 3 + (count - c) / (c - b) / 4
  if (count >= b) return 2 + (count - b) / (c - b)
  if (count >= a) return 1 + (count - a) / (b - a)
  return Math.max(0, (count - zero) / (a - zero))
}
/** The smooth score of a run, over all three sides. A lost ship brings nothing. */
export const score = (run: Run): number => {
  if (run.over === 'lost') return 0
  const r = result(run)
  return SIDES.reduce((sum, s) => sum + smooth(s, r[s].count), 0)
}

// ------------------------------------------------------------------------------------------------ what the player works out from the view
const edge = (v: View) => v.places.at(-1)!.turn
/** The number of the last world you reached. 0 on Earth. */
const lastStop = (v: View) => v.places.filter((p) => p.turn <= v.turn).length - 1
const nextTurn = (v: View) => v.places[lastStop(v) + 1].turn
/** Turns until something from this stop reaches Earth. In a first campaign they grow on the way, as the office has announced. */
const travelFrom = (v: View, stop: number) =>
  Math.max(1, v.start === 'full' ? N.delay : stop + 1 < N.firstSlowStop ? 0 : stop + 1 < N.firstFullStop ? N.firstSlow : N.delay)
const sendsOf = (c: { state: ColonyView['state']; wanted: boolean }) => N.sends[c.state === 'struggling' ? 'struggling' : c.wanted ? 'wanted' : 'strong']
const wantedBy = (v: View, traits: readonly boolean[]) => N.needs[v.need].wants.every((i) => !traits[i])

interface Coming { arrives: number; steps: number }
/** A delivery that you ask for at this stop, or as soon as you can after it. */
const from = (v: View, stop: number, steps: number): Coming => ({ arrives: Math.max(v.turn, v.places[stop].turn) + travelFrom(v, stop), steps })
/** What the colonies send if you ask each one as soon as it is ready. skip: the ids of colonies that send nothing any more. */
function planned(v: View, plan: Plan, skip: number[]): Coming[] {
  const now = lastStop(v)
  if (plan.ask === 'never') return []
  return v.colonies.flatMap((c) => {
    const at = c.stop + N.readyAfter
    return c.state === 'dead' || c.sent || at > N.worlds || skip.includes(c.id) ? [] : [from(v, Math.max(at, now), sendsOf(c))]
  })
}
/** What a choice changes, as far as the player can tell. sealed: containers. gifts: the turns on which one arrives. skip: colonies whose planned delivery does not come. sent: nothing more leaves from this world. heals: struggling colonies more or less that wait for a container. */
interface Change { crews?: number; points?: number; units?: number; sealed?: number; gifts?: number[]; more?: Coming[]; skip?: number[]; sent?: boolean; heals?: number; card?: Card; build?: { what: Module; grows: boolean; done: number; cost: number } }

/** What a world gives on average, in units. */
const income = () => (N.loads + TRAITS.length * N.flawChance * N.flawLoads) * N.load
/** What the ship has now, counted once for each view. */
interface Base { has: Record<Module, number>; manned: Record<Module, number>; works: Record<Module, number>; hexes: number; hungry: number; jobs: { what: Module | 'hull'; grows: boolean; done: number }[] }
const bases = new WeakMap<View, Base>()
function baseOf(v: View): Base {
  let b = bases.get(v)
  if (b) return b
  const none = () => ({ homes: 0, farm: 0, reactor: 0, workshop: 0, telescope: 0, antenna: 0 })
  bases.set(v, b = { has: none(), manned: none(), works: none(), hexes: v.hexes.length, hungry: v.log.filter((l) => l.hungry).length, jobs: v.extra ? [{ ...v.extra, grows: true }] : [] })
  for (const h of v.hexes) {
    if (h.job) b.jobs.push({ ...h.job, grows: false })
    if (h.module) { b.has[h.module]++; if (h.crew) b.manned[h.module]++; if (h.works) b.works[h.module]++ }
  }
  return b
}
/** The rest of the run, if a careful player goes on from here through average worlds. Every crew works. Loads first keep people fed and the lights on,
 *  then a container flies home from each world where children would be lost otherwise. From the other worlds it flies to a struggling colony. healed: how many got one.
 *  taken: points of colonies that Earth takes from at the worst step. */
function ahead(v: View, plan: Plan, x: Change): { children: number; taken: number; healed: number; crews: number; units: number } {
  const card = x.card ?? v.focus, every = N.birth - (card === 'grow' ? N.cardGrow : 0), was = N.birth - (v.focus === 'grow' ? N.cardGrow : 0)
  const b = baseOf(v), jobs = x.build ? [...b.jobs, x.build] : b.jobs, end = edge(v), now = lastStop(v)
  const rest = v.stores.materials - (x.build?.cost ?? 0) // what a building needs more comes out of the loads
  const gifts = [...v.colonies.flatMap((c) => c.thanksAt ?? []), ...(x.gifts ?? [])]
  let sealed = v.containers + (x.sealed ?? 0)
  const others = b.has.antenna + b.has.telescope + Math.min(1, b.has.workshop)
  let { farm: farms, reactor: reactors, homes } = b.has, { hexes, hungry } = b, crews = v.crews + (x.crews ?? 0), { food, energy } = v.stores
  let pool = (v.stop ? v.stop.loads * N.load : 0) + (x.units ?? 0) + Math.min(0, rest), beds = v.beds, stop = now
  let growth = v.year.birthIn === null ? every / 2 : Math.max(0, was - v.year.birthIn), f = 0, r = 0
  const use = () => homes + f + others + Math.ceil(hexes / N.perEngine) * N.engine
  /** Farms first, then reactors. With too few crews, a reactor instead of a farm if the lights would go out and nobody would starve. */
  const work = () => {
    f = Math.min(farms, crews); r = Math.min(reactors, crews - f)
    if (r < reactors && f > 0 && energy + r * N.reactor - use() < 0 && food + (f - 1) * N.farm - crews >= 0) { f--; r++ }
  }
  // Earth
  const fly = [...v.home.flying, ...planned(v, plan, x.skip ?? []), ...(x.more ?? [])].map(({ arrives, steps }) => ({ arrives, steps }))
  const unsent = v.colonies.filter((c) => c.state !== 'dead' && !c.sent && !x.skip?.includes(c.id))
  let need = v.home.step || -v.home.stored, children = v.home.children, taken = 0, healed = 0
  let heals = plan.help === 'never' ? 0 : v.colonies.filter((c) => c.state === 'struggling').length + (x.heals ?? 0)
  const landed = (turn: number) => fly.reduce((n, d) => n + (d.arrives > v.places[stop].turn && d.arrives <= turn ? d.steps : 0), 0)
  /** The loads of this world: what is missing until the next stop, and one container: for Earth if children would be lost there, or for a colony. */
  const spend = (turn: number, send: boolean) => {
    const next = v.places[stop + 1].turn, turns = next - turn
    work()
    const eat = Math.min(pool, Math.max(0, turns * (crews - f * N.farm) - food)); food += eat; pool -= eat
    const burn = Math.min(pool, Math.max(0, turns * (use() - r * N.reactor) - energy)); energy += burn; pool -= burn
    const fill = pool >= N.container
    if (!send || stop < 1 || !(fill || sealed > 0)) return
    const earth = plan.send !== 'never' && N.lost[Math.max(0, Math.min(WORST, need + worseAt(stop)) - landed(next))] > 0
    if (!earth && heals <= 0) return
    if (fill) pool -= N.container; else sealed--
    if (!earth) { heals--; healed++; return }
    fly.push({ arrives: turn + travelFrom(v, stop), steps: N.containerSteps })
  }
  if (v.stop) spend(v.turn, !v.stop.send.given && !x.sent)
  for (let t = v.turn; t < end && crews > 0; t++) {
    for (const j of jobs) if (j.done === t) { if (j.grows) hexes++; if (j.what === 'farm') farms++; else if (j.what === 'reactor') reactors++; else if (j.what === 'homes') { homes++; beds += N.room } }
    work()
    food += f * N.farm - crews; energy += r * N.reactor - use()
    const starving = food < 0, dark = energy < 0
    if (starving) { food = 0; if (++hungry > N.freeHungry) crews-- }
    if (dark) energy = 0
    food = Math.min(food, Math.max(0, hexes * N.hold - energy)) // the hold is full: energy goes in first
    if (!starving && !dark && crews < beds && ++growth >= every) { crews++; growth = 0 }
    const turn = t + 1
    for (const g of gifts) if (g === turn) sealed++
    if (turn < v.places[stop + 1].turn) continue
    // a world, or the edge: Earth counts the children
    need = Math.max(-N.storedSteps, (stop > now || (v.stop && stop > 0) ? Math.min(WORST, need + worseAt(stop)) : need) - landed(turn)); stop++
    const step = Math.max(0, need), c = step === WORST ? unsent.shift() : undefined
    children = Math.max(0, children - N.lost[step])
    if (c) { taken += c.state === 'strong' ? N.points[0] - N.points[1] : N.points[1]; fly.push({ arrives: turn + travelFrom(v, stop), steps: sendsOf(c) }) }
    if (turn < end) { pool += income(); spend(turn, true) }
  }
  return { children, taken, healed, crews: Math.max(0, crews), units: Math.max(0, pool + Math.max(0, rest) + sealed * N.container) } // food and energy that are left over buy nothing
}
/** What units that nobody needs to survive are worth: sending, helping and building. Only so many can be used at each stop. */
const valueOf = (v: View, plan: Plan, units: number) => { const use = 15 * (v.places.length - lastStop(v) - 1); return plan.unit * (Math.min(units, use) + 0.1 * Math.max(0, units - use)) }

const nothing: Change = {}, plain = new WeakMap<View, Map<Plan, number>>()
/** How good the end of the run looks, in stars as this person counts them. */
function worth(v: View, plan: Plan, x: Change = nothing): number {
  if (x !== nothing) return judge(v, plan, x)
  let known = plain.get(v)
  if (!known) plain.set(v, known = new Map())
  let value = known.get(plan)
  if (value === undefined) known.set(plan, value = judge(v, plan, x))
  return value
}
function judge(v: View, plan: Plan, x: Change): number {
  const w = plan.weight, end = ahead(v, plan, x)
  if (end.crews <= 0) return -10
  return w.class * smooth('class', end.children) + w.worlds * smooth('worlds', v.sides.worlds.count + (x.points ?? 0) + end.healed * (N.points[0] - N.points[1]) - end.taken) + w.ship * smooth('ship', end.crews) + valueOf(v, plan, end.units)
}
const plus = (a: Change, b: Change): Change => ({
  ...a, ...b, crews: (a.crews ?? 0) + (b.crews ?? 0), points: (a.points ?? 0) + (b.points ?? 0), units: (a.units ?? 0) + (b.units ?? 0),
  sealed: (a.sealed ?? 0) + (b.sealed ?? 0), gifts: [...(a.gifts ?? []), ...(b.gifts ?? [])],
  heals: (a.heals ?? 0) + (b.heals ?? 0), more: [...(a.more ?? []), ...(b.more ?? [])], skip: [...(a.skip ?? []), ...(b.skip ?? [])],
})

/** A world as it is now, or as it may be. natives: crews who live there already. */
interface Place { stop: number; turn: number; traits: boolean[]; natives: number }
/** The best number of crews to leave there, and how good the end looks then. One crew alone may get a container later. */
function settle(v: View, plan: Plan, p: Place, x: Change = {}): { crews: number; value: number } {
  const kills = deadly(p.traits), here = v.colonies.find((c) => c.stop === p.stop), had = here && here.state !== 'dead' ? here.alive : 0
  const old = had >= 2 ? N.points[0] : had ? N.points[1] : 0, crews = v.crews + (x.crews ?? 0)
  const people = [0, ...[1, 2].map((alive) => alive - p.natives + kills)].filter((k, i) => i === 0 || (k > 0 && crews - k >= Math.max(plan.keep, N.mustStay)))
  let best = { crews: 0, value: -Infinity }
  for (const k of people) {
    const alive = p.natives + Math.max(0, k - kills), strong = alive >= 2, ready = p.stop + N.readyAfter
    const sends = strong ? N.sends[wantedBy(v, p.traits) ? 'wanted' : 'strong'] : N.sends.struggling
    const value = worth(v, plan, plus(x, {
      crews: -k, points: (strong ? N.points[0] : alive ? N.points[1] : 0) - old, skip: here ? [here.id] : [],
      heals: alive === 1 ? 1 : 0, gifts: strong && p.turn + N.thanksAfter < edge(v) ? Array(N.thanks).fill(p.turn + N.thanksAfter) : [],
      more: alive && ready <= N.worlds && plan.ask !== 'never' ? [from(v, ready, sends)] : [],
    }))
    if (value > best.value + 1e-9) best = { crews: k, value }
  }
  return best
}

/** How good the end looks after Yes and after No. Only what the rules allow there is counted. */
function answers(v: View, plan: Plan, offer: Offer, p: Place, loads: number, base: Change = {}): [yes: number, no: number] {
  const o = N.offers, load = N.load, best = (x: Change, natives = p.natives, traits = p.traits) => settle(v, plan, { ...p, natives, traits }, plus(base, x)).value
  const step = (steps: number) => ({ more: [{ arrives: Math.max(v.turn, p.turn) + travelFrom(v, p.stop), steps }] })
  const can = (n: number) => loads >= n
  switch (offer) {
    case 'wreck': return [can(o.wreck.loads) ? best({ crews: o.wreck.crews, units: -o.wreck.loads * load }) : -Infinity, best({ sealed: o.wreck.containers })]
    case 'sleepers': return [best({ crews: o.sleepers.crews }), best(step(o.sleepers.steps))]
    case 'mine': return [best({ ...step(o.mine.steps), crews: -o.mine.crews }), best({})]
    case 'valley': return [can(o.valley.loads) && v.crews < v.beds ? best({ crews: o.valley.crews, units: -o.valley.loads * load }) : -Infinity, best({})]
    case 'village': return [can(o.village.loads) ? best({ units: -o.village.loads * load }, o.village.alive) : -Infinity, best({ crews: o.village.crews })]
    case 'settlers': return [best({ crews: o.settlers.crews }), can(o.settlers.loads) ? best({ units: -o.settlers.loads * load }, o.settlers.alive) : -Infinity]
    case 'freighter': return [can(o.freighter.loads) ? best({ ...step(o.freighter.steps), units: -o.freighter.loads * load }) : -Infinity, best({})]
    case 'garden': {
      const repaired = mends(p.traits)
      return [repaired.length ? best({ units: -o.garden.materials }, p.natives, p.traits.map((x, t) => x && !repaired.includes(t))) : -Infinity, best({})]
    }
  }
}

/** How good the end looks if you fly there: the average over the traits that you cannot see. */
function flight(v: View, plan: Plan, w: Glimpse): number {
  const hidden = w.traits.flatMap((x, i) => (x === null ? [i] : [])), stop = lastStop(v) + 1
  let sum = 0
  for (let bits = 0; bits < 1 << hidden.length; bits++) {
    const traits = w.traits.map((x, i) => x ?? !!((bits >> hidden.indexOf(i)) & 1)), p = { stop, turn: nextTurn(v), traits, natives: 0 }, loads = loadsOf(traits)
    const base: Change = { units: loads * N.load - income() } // it gives more or less than a world on average
    const [yes, no] = w.offer ? answers(v, plan, w.offer, p, loads, base) : [-Infinity, settle(v, plan, p, base).value]
    sum += Math.max(yes, no)
  }
  return sum / (1 << hidden.length)
}

// ------------------------------------------------------------------------------------------------ the ship
interface Staff { farm: number; reactor: number; workshop: number }
interface Flow { food: number; energy: number; lowFood: number; lowEnergy: number } // stores when the next loads come, and the lowest point on the way
/** The next turns until loads come, or the edge, with the crews like this. A crew makes nothing on its first turn. */
function until(v: View, s: Staff, turns = nextTurn(v) - v.turn): Flow {
  const { has, works, hexes, jobs: [job] } = baseOf(v), base = has.homes + has.antenna + has.telescope, every = N.birth - (v.focus === 'grow' ? N.cardGrow : 0)
  let food = v.stores.food, energy = v.stores.energy, lowFood = food, lowEnergy = energy, crews = v.crews, growth = v.year.birthIn === null ? 0 : every - v.year.birthIn
  for (let i = 0; i < turns; i++) {
    const t = v.turn + i, extra = job && t > job.done && s.farm + s.reactor + s.workshop < crews ? job.what : null // a new module takes an idle crew by itself
    const now = (m: 'farm' | 'reactor' | 'workshop') => (i ? s[m] : Math.min(s[m], works[m])) + (extra === m ? 1 : 0), farms = now('farm')
    food += farms * N.farm - crews
    energy += now('reactor') * N.reactor - base - farms - now('workshop') - Math.ceil((hexes + (job?.grows && t >= job.done ? 1 : 0)) / N.perEngine) * N.engine - (job?.what === 'homes' && t >= job.done ? 1 : 0)
    lowFood = Math.min(lowFood, food); lowEnergy = Math.min(lowEnergy, energy)
    if (crews < v.beds && ++growth >= every) { crews++; growth = 0 }
  }
  return { food, energy, lowFood, lowEnergy }
}
/** How the crews should work until the next loads. loads: units that can still come aboard now. */
function staff(v: View, loads: number, building: boolean): Staff {
  const { has, manned } = baseOf(v), last = lastStop(v) >= N.worlds
  let best: Staff = { farm: 0, reactor: 0, workshop: 0 }, top = -Infinity
  const rest = (x: number) => Math.min(x, last ? 0 : 20) - Math.max(0, x - 20) * 0.02 // more than that only fills the hold
  for (let farm = Math.min(v.crews, has.farm); farm >= 0; farm--) for (let reactor = Math.min(v.crews - farm, has.reactor); reactor >= 0; reactor--) for (let workshop = Math.min(v.crews - farm - reactor, has.workshop, 1); workshop >= 0; workshop--) {
    const s = { farm, reactor, workshop }, f = until(v, s), moved = Math.max(0, farm - manned.farm) + Math.max(0, reactor - manned.reactor)
    const value = -Math.max(0, 3 * Math.max(0, -f.lowFood) + 2 * Math.max(0, -f.lowEnergy) - 2 * loads) + 0.3 * (rest(f.food) + rest(f.energy)) + (building && workshop ? 3 : 0) - 0.2 * moved
    if (value > top + 1e-9) { top = value; best = s }
  }
  return best
}
/** Put the crews to work like this. Crews that already work stay where they are. */
export function setCrews(run: Run, want: Staff): void {
  for (const on of [false, true]) for (const what of ['farm', 'reactor', 'workshop'] as const) for (;;) {
    const here = run.hexes.filter((h) => h.module === what), now = here.filter((h) => h.crew).length
    if (on ? now >= Math.min(want[what], here.length) : now <= want[what]) break
    const h = here.filter((x) => x.crew !== on).sort((a, b) => (Number(b.steady) - Number(a.steady)) * (on ? 1 : -1))[0]
    act(run, `crew ${h.q},${h.r} ${on ? 'on' : 'off'}`)
  }
}

const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
const places = new Map<string, string | null>() // the best hex for each shape of the hull
/** The best hex for a module: nothing loud next to homes, and the quiet rooms stay free for homes. */
export function bestPlace(run: Run, what: Module | 'hull'): string | null {
  const key = `${what} ${run.jobs.map((j) => `${j.q},${j.r}`)} ${run.hexes.map((h) => `${h.q},${h.r}${h.module ?? ''}`)}`
  let at = places.get(key)
  if (at === undefined) { if (places.size > 5000) places.clear(); places.set(key, at = findPlace(run, what)) }
  return at
}
function findPlace(run: Run, what: Module | 'hull'): string | null {
  const inside = run.hexes.filter((h) => !h.module && typeof price(run, h.q, h.r, what) !== 'string')
  const outside = run.hexes.flatMap((h) => AROUND.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))).filter((p) => !run.hexes.some((h) => h.q === p.q && h.r === p.r))
  const near = (p: { q: number; r: number }, ms: Module[]) => run.hexes.filter((h) => h.module && ms.includes(h.module) && touches(h, p)).length
  const loud = what === 'reactor' || what === 'workshop'
  const bad = (p: { q: number; r: number }) => (loud ? near(p, ['homes']) * 5 : what === 'homes' ? near(p, ['reactor', 'workshop']) * 5 : -near(p, ['homes'])) + (what === 'hull' ? 0 : 0.1 * Math.abs(p.r))
  const list = what !== 'hull' && inside.length ? inside : outside.filter((p) => typeof price(run, p.q, p.r, what) !== 'string')
  const best = [...list].sort((a, b) => bad(a) - bad(b) || a.q - b.q || a.r - b.r)[0]
  return best ? `${best.q},${best.r}` : null
}
const costAt = (run: Run, at: string, what: Module) => { const p = price(run, ...(at.split(',').map(Number) as [number, number]), what); return typeof p === 'string' ? Infinity : p.cost }

interface Wish { what: Module; at: string; cost: number; value: number }
const wishes = new WeakMap<View, Wish | null>()
/** What it would like to build next. Null: nothing pays any more. */
function wish(run: Run, v: View, plan: Plan): Wish | null {
  const known = wishes.get(v)
  if (known !== undefined) return known
  const look = (what: Module): Wish[] => {
    const card = what === 'homes' && plan.card === 'wise' ? 'grow' : v.focus, base = worth(v, plan, { card }) // homes pay together with children who come sooner
    const at = bestPlace(run, what), p = at && price(run, ...(at.split(',').map(Number) as [number, number]), what)
    if (!at || !p || typeof p === 'string') return []
    const start = Math.max(v.turn, v.extra?.done ?? 0, ...v.hexes.map((h) => h.job?.done ?? 0)) // after the job that runs now
    return [{ what, at, cost: p.cost, value: worth(v, plan, { card, build: { what, grows: p.grows, cost: p.cost, done: start + p.turns } }) - base }]
  }
  const best = plan.first !== 'wise' && !v.log.some((l) => l.bought.length) ? look(plan.first)[0] : (['farm', 'reactor', 'homes'] as Module[]).flatMap(look).filter((w) => w.value > 0.03).sort((a, b) => b.value - a.value)[0]
  wishes.set(v, best ?? null)
  return best ?? null
}

// ------------------------------------------------------------------------------------------------ one turn
/** Play one turn, up to and including "end". once: choices for this turn that somebody else makes. */
export function playTurn(run: Run, plan: Plan, once: Once = {}): void {
  if (plan.careless) return careless(run, plan)
  let v = view(run)
  const see = () => { v = view(run) }, now = lastStop(v), last = now >= N.worlds
  const here = (): Place => ({ stop: now, turn: v.turn, traits: v.stop!.world.traits, natives: v.colonies.find((c) => c.here && c.state !== 'dead')?.alive ?? 0 })

  let team = staff(v, v.stop ? v.stop.loads * N.load : 0, false)
  const room = () => v.capacity - v.stored
  /** The lowest point of each store before the next loads. */
  const low = () => { const f = until(v, team); return { food: f.lowFood, energy: f.lowEnergy, materials: v.stores.materials } }
  const load = (what: Store, amount: number, must = false) => {
    while (v.stop?.loads && amount > 0) {
      if (must && room() < N.load) { // throw away what the ship has most of, and does not need
        const l = low(), [s, n] = STORES.filter((x) => x !== what).map((x) => [x, Math.floor(l[x] - 5)] as const).sort((a, b) => b[1] - a[1])[0]
        const drop = Math.min(N.load - room(), n)
        if (drop > 0) { act(run, `drop ${s} ${drop}`); see() }
      }
      if (room() <= 0) return
      act(run, `load ${what}`); amount -= N.load; see()
    }
  }
  /** Have so much of this store: load it, or open a sealed container. */
  const pay = (what: Store, n: number) => { load(what, n - v.stores[what]); if (v.stores[what] < n && v.containers && room() >= N.container) { act(run, `open ${what}`); see() } return v.stores[what] >= n }

  // the bonus: Build makes the next buildings cheaper, Grow brings children sooner. Until the next world, then it may change again
  if (v.stop && !v.stop.turned) {
    const share = (nextTurn(v) - v.turn) / (edge(v) - v.turn), builds = wish(run, v, plan) ? (nextTurn(v) - v.turn > N.moduleTurns ? 2 : 1) : 0
    const grow = (worth(v, plan, { card: 'grow' }) - worth(v, plan, { card: 'build' })) * share, cheaper = builds * N.cardBuild * plan.unit
    const card = once.card ?? (plan.card === 'wise' ? (grow > cheaper ? 'grow' : 'build') : plan.card)
    if (card !== v.focus) { act(run, `focus ${card}`); see() }
  }
  // the offer. A second time after people have left, because then a child may have a free bed
  const answer = (must = false) => {
    const o = v.stop?.offer
    if (!o || o.answer || (must && !o.asks)) return
    const [yes, no] = answers(v, plan, o.what, here(), v.stop!.loads), can = { yes: !o.yes, no: !o.no }
    const want = once.offer ?? (plan.offers === 'wise' ? (yes > no ? 'yes' : 'no') : plan.offers), other = want === 'yes' ? 'no' : 'yes'
    if (o.what === 'garden' && want === 'yes' && !can.yes) can.yes = pay('materials', N.offers.garden.materials)
    const say = can[want] ? want : v.stop!.offer!.asks && can[other] ? other : null
    if (say) { act(run, `offer ${say}`); see() }
  }
  answer()
  // leave people
  if (v.stop && now > 0) {
    const kills = v.stop.deadly, joinable = !v.colonies.some((c) => c.here && (c.sent || c.helped))
    let n = plan.leave === 'wise' ? settle(v, plan, here()).crews : kills <= plan.flaws && v.crews - plan.leave >= Math.max(plan.keep, N.mustStay) ? plan.leave : 0
    n = once.leave ?? n
    if (n > 0 && joinable && v.crews - n >= N.mustStay) { act(run, `leave ${n}`); see(); answer() }
  }
  // the colonies: ask what is ready, and hurry one if that is worth it
  for (const { id } of v.colonies) {
    const c = v.colonies[id - 1], a = c.ask
    if (a.problem || c.state === 'dead') continue
    const need = v.home.ahead.step || -v.home.ahead.stored
    const wanted = once.ask?.includes(c.id) ? true
      : plan.ask === 'never' ? false : plan.ask === 'now' ? !(a.hurried && plan.wait?.includes(c.id))
      : plan.ask === 'lost' ? v.home.ahead.lost > 0 && a.arrives <= nextTurn(v)
      : a.hurried ? plan.ask === 'wise' && !plan.wait?.includes(c.id) && hurry(v, plan, c) > 0.05
      : need - a.steps >= -N.storedSteps || last
    if (wanted) { act(run, `ask ${c.id}`); see() }
  }
  // the ship: build what pays, feed the people, then the container of this world
  const build = () => {
    const w = v.hexes.some((h) => h.job) || v.extra ? null : wish(run, v, plan)
    if (!w) return
    if (pay('materials', w.cost)) { act(run, `build ${w.at} ${w.what}`); see() }
  }
  build()
  team = staff(v, v.stop ? v.stop.loads * N.load : 0, !!wish(run, v, plan))
  setCrews(run, team); see()
  const lack = low()
  load('food', 2 - lack.food, true); load('energy', 2 - lack.energy, true)
  /** Units of this store that can go without hunger or darkness before the next loads, also with loads that are still there. */
  const spare = (what: Store) => {
    const l = low(), others = (['food', 'energy'] as const).filter((s) => s !== what).reduce((n, s) => n + Math.max(0, -l[s]), 0)
    return l[what] + Math.max(0, Math.min(room(), (v.stop?.loads ?? 0) * N.load - others))
  }
  const home = v.stop && !v.stop.send.given && now > 0 ? v.stop.send : null
  /** A strong colony sends more than a struggling one, once it is ready. */
  const later = (c: ColonyView) => { const at = c.stop + N.readyAfter; return c.sent || at > N.worlds ? [] : [from(v, Math.max(at, now), N.sends[c.wanted ? 'wanted' : 'strong'] - N.sends.struggling)] }
  /** The container of this world for a colony, if that is better than for Earth, and better than keeping it. */
  const heal = () => {
    const weak = v.colonies.filter((c) => c.state === 'struggling' && !plan.unaided?.includes(c.id) && (!once.help || once.help.includes(c.id)))
    const c = weak.sort((a, b) => Number(!!a.sent) - Number(!!b.sent) || Number(b.wanted) - Number(a.wanted))[0] // first whoever still sends something, and more of it
    if (!c || plan.help === 'never' || (once.send && once.send !== 'no')) return false
    const hold: Store | undefined = STORES.filter((s) => spare(s) >= N.container).sort((a, b) => spare(b) - spare(a))[0], ways: (Store | 'container')[] = [...(hold ? [hold] : []), ...(v.containers ? ['container' as const] : [])]
    const paid = (way: Store | 'container') => (way === 'container' ? { sealed: -1 } : { units: -N.container }), step = [{ arrives: v.turn + v.travel, steps: N.containerSteps }]
    const gains = ways.map((way) => worth(v, plan, { points: N.points[0] - N.points[1], heals: -1, ...paid(way), sent: true, more: later(c) })), gain = Math.max(...gains), what = ways[gains.indexOf(gain)]
    if (!what) return false
    const earth = [...(v.containers ? ['container' as const] : []), ...(spare(v.home.store) >= N.container ? [v.home.store] : [])].map((way) => worth(v, plan, { more: step, ...paid(way), sent: true }))
    const other = Math.max(worth(v, plan, { sent: true }), ...(plan.send === 'never' ? [] : earth))
    if (!once.help && (once.send === 'no' || !(plan.help === 'always' || gain > other))) return false
    if (what !== 'container' && !pay(what, N.container)) return false
    answer(true)
    if (v.colonies[c.id - 1].help || (what === 'container' ? !v.containers : v.stores[what] < N.container)) return false
    act(run, `help ${c.id} ${what}`); see()
    return true
  }
  if (home && !heal()) {
    const store = v.home.store, step = [{ arrives: v.turn + v.travel, steps: N.containerSteps }]
    const can = { container: v.containers > 0, hold: spare(store) >= N.container }
    const good = { container: worth(v, plan, { more: step, sealed: -1, sent: true }), hold: worth(v, plan, { more: step, units: -N.container, sent: true }) }, none = worth(v, plan, { sent: true })
    const pays = (from: 'container' | 'hold') => can[from] && (plan.send === 'always' || (plan.send === 'lost' ? v.home.ahead.lost > 0 : plan.send === 'wise' && good[from] > none))
    const choice = once.send ?? (pays('container') && (!pays('hold') || good.container >= good.hold) ? 'container' : pays('hold') ? 'hold' : 'no')
    if (choice === 'container' && v.containers) act(run, 'home container')
    else if (choice === 'hold' && pay(store, N.container)) act(run, 'home hold')
    see()
  }
  build()
  // what is left: the next building, then what runs out first
  for (let w = wish(run, v, plan); v.stop?.loads && room() > 0;) {
    const f = until(v, team, nextTurn(v) - v.turn + 3), jobs = run.jobs.length
    const pays = w && v.stores.materials < w.cost && v.stores.materials + Math.min(v.stop.loads * N.load, room()) >= w.cost // never for a building that has to wait for the next world
    act(run, `load ${pays ? 'materials' : f.food <= f.energy ? 'food' : 'energy'}`); see()
    if (w && v.stores.materials >= w.cost && !run.jobs.length) build()
    if (run.jobs.length !== jobs) w = wish(run, v, plan)
  }
  if (v.stop?.next) {
    const [a, b] = v.stop.next.worlds.map((w) => (plan.route === 'good' ? -w.traits.filter((x) => x).length : plan.route === 'left' ? 0 : flight(v, plan, w)))
    act(run, `route ${(once.route ?? (b > a ? 1 : 0)) ? 'right' : 'left'}`)
  }
  see()
  team = staff(v, 0, !!wish(run, v, plan))
  setCrews(run, team)
  see()
  answer(true)
  act(run, 'end')
}

/** How much better the end looks if this colony is hurried now. Then it waits for a container. */
function hurry(v: View, plan: Plan, c: ColonyView): number {
  const a = c.ask, more = [{ arrives: a.arrives, steps: a.steps }], base = worth(v, plan), drop = c.state === 'strong' ? N.points[0] - N.points[1] : N.points[1]
  return worth(v, plan, { skip: [c.id], more, points: -drop, heals: c.state === 'strong' ? 1 : -1 }) - base
}

export function playRun(run: Run, plan: Plan): Run {
  while (!run.over) playTurn(run, plan)
  return run
}

// ------------------------------------------------------------------------------------------------ a careless newcomer
/** Understands the buttons and reads the warnings, but does not plan ahead. It looks home only when the ship is about to fly on.
 *  Of the plan it knows only two things: never send, and never help. */
function careless(run: Run, plan: Plan): void {
  let v = view(run)
  const see = () => { v = view(run) }, room = () => v.capacity - v.stored, most = () => [...STORES].sort((a, b) => v.stores[b] - v.stores[a])[0]
  const lowest = () => {
    const soon = (['food', 'energy'] as const).filter((s) => v.short[s] !== null && v.short[s]! < nextTurn(v)).sort((a, b) => v.short[a]! - v.short[b]!)[0]
    return soon ?? [...STORES].sort((a, b) => v.stores[a] - v.stores[b])[0]
  }
  const reply = () => {
    const o = v.stop?.offer
    if (!o?.asks) return
    const nice = o.what !== 'mine' && (o.what !== 'freighter' || v.home.ahead.lost > 0) && (o.what !== 'garden' || v.stop!.deadly <= 2) // it sounds nice
    act(run, `offer ${(nice && !o.yes) || o.no ? 'yes' : 'no'}`); see()
  }
  if (v.stop) {
    reply()
    if (v.stop.number > 0 && v.stop.deadly <= 1 && v.crews >= 7 && !v.colonies.some((c) => c.here)) { act(run, 'leave 2'); see() }
    while (v.stop.loads && room() > 0) { act(run, `load ${lowest()}`); see() }
    if (v.stop.next) { const [a, b] = v.stop.next.worlds.map((w) => w.traits.filter((x) => x === false).length); act(run, `route ${b > a ? 'right' : 'left'}`); see() }
  }
  if (!v.hexes.some((h) => h.job) && !v.extra) {
    const what: Module = v.crews >= v.beds - 1 ? 'homes' : v.short.food !== null && (v.short.energy === null || v.short.food <= v.short.energy) ? 'farm' : 'reactor'
    const free = v.hexes.find((h) => !h.module), at = free ? `${free.q},${free.r}` : bestPlace(run, what)
    if (at && v.stores.materials >= costAt(run, at, what)) { act(run, `build ${at} ${what}`); see() }
  }
  for (const h of v.hexes) if (v.idle > 0 && !h.job && !h.crew && (h.module === 'farm' || h.module === 'reactor' || h.module === 'workshop')) { act(run, `crew ${h.q},${h.r} on`); see() }
  reply()
  if (plan.help !== 'never' && !v.home.ahead.lost) for (const { id } of v.colonies) { const c = v.colonies[id - 1]; if (!c.help && v.stores[most()] >= N.container + 10) { act(run, `help ${c.id} ${most()}`); see() } }
  if (v.stop && v.home.ahead.lost > 0) {
    if (plan.send === 'never') { /* no container */ } else if (!v.stop.send.container) act(run, 'home container')
    else if (!v.stop.send.hold) act(run, 'home hold')
    see()
    for (const ready of [true, false]) for (const { id } of v.colonies) { const c = v.colonies[id - 1]; if (v.home.ahead.lost > 0 && !c.ask.problem && c.ask.hurried !== ready && c.ask.arrives <= nextTurn(v)) { act(run, `ask ${c.id}`); see() } }
  }
  act(run, 'end')
}

// ------------------------------------------------------------------------------------------------ a very strong player
/** A run that could be true: what the player has seen, and new dice for everything it has not. */
export function imagine(run: Run, d: Dice): Run {
  const copy = structuredClone(run), v = view(run), now = lastStop(v)
  const seen = v.stop?.next ? v.stop.next.worlds : v.flight?.world ? [v.flight.world, null] : []
  for (let i = now + 1; i <= N.worlds; i++) copy.setup.worlds[i] = run.setup.worlds[i].map((w, side) => {
    const s = i === now + 1 ? (v.flight ? (side === (run.route ?? 0) ? seen[0] : null) : seen[side]) : null
    for (;;) {
      const flaws = TRAITS.map((_, t) => s?.traits[t] ?? d() < N.flawChance)
      if (!s?.offer || fits(s.offer, flaws)) return { ...w, flaws, look: s ? w.look : shuffled(d, [0, 1, 2, 3, 4]) }
    }
  })
  const known = Math.min(copy.pile.length, Math.max(0, now - 1)) // the offers that you flew past lie at the bottom, and you know them
  copy.pile = [...shuffled(d, copy.pile.slice(0, copy.pile.length - known)), ...copy.pile.slice(copy.pile.length - known)]
  return copy
}

/** Other ways to weigh things. At every world the search asks which of them fits best. */
const STYLES: Partial<Plan>[] = [{}, { weight: only('class') }, { weight: only('worlds') }, { weight: only('ship') }, { unit: PLAN.unit / 2 }, { unit: PLAN.unit * 2 }, { keep: PLAN.keep - 1 }, { keep: PLAN.keep + 2 }, { ask: 'ready' }]
export interface Search { futures: number; perfect?: boolean } // perfect: it knows every hidden trait and offer
/** Play a whole run and look far ahead at every world. */
export function search(run: Run, d: Dice, { futures, perfect }: Search): Run {
  let plan = PLAN
  while (!run.over) {
    const v = view(run)
    if (!v.stop) { playTurn(run, plan); continue }
    const worlds = perfect ? [run] : Array.from({ length: futures }, () => imagine(run, d))
    const value = (p: Plan, once: Once) => worlds.reduce((sum, w) => { const copy = structuredClone(w); playTurn(copy, p, once); return sum + score(playRun(copy, p)) }, 0) / worlds.length
    let once: Once = {}, top = -Infinity
    for (const s of STYLES) { const p = { ...PLAN, ...s }, x = value(p, {}); if (x > top + 1e-9) { top = x; plan = p } }
    for (const more of tries(run, plan)) { const x = value(plan, { ...once, ...more }); if (x > top + 0.01) { top = x; once = { ...once, ...more } } }
    playTurn(run, plan, once)
  }
  return run
}
/** One-time choices that could be better than what the plan would do on this turn. */
function tries(run: Run, plan: Plan): Once[] {
  const copy = structuredClone(run), v = view(run), before = run.commands.length
  playTurn(copy, plan)
  const did = copy.commands.slice(before), has = (x: string) => did.some((c) => c.startsWith(x)), left = Number(did.find((c) => c.startsWith('leave '))?.split(' ')[1] ?? 0)
  const out: Once[] = []
  if (v.stop!.offer) out.push({ offer: has('offer yes') ? 'no' : 'yes' })
  if (v.stop!.number > 0) {
    const kills = v.stop!.deadly
    for (const n of [0, 1, 2, 3].map((k) => (k ? k + kills - 1 : 0))) if (n !== left && v.crews - n >= N.mustStay) out.push({ leave: n })
    for (const s of ['container', 'hold', 'no'] as const) if (s === 'no' ? has('home') : !has(`home ${s}`)) out.push({ send: s })
  }
  for (const c of v.colonies) {
    if (!c.ask.problem && !has(`ask ${c.id}`)) out.push({ ask: [c.id] })
    if (!c.help && !has(`help ${c.id}`)) out.push({ help: [c.id] })
  }
  if (v.stop!.next) out.push({ route: has('route right') ? 0 : 1 })
  for (const card of ['build', 'grow', 'scout'] as const) if (card !== copy.focus) out.push({ card })
  return out
}
