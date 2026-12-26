/** Simulated players for the rules of stage 2. They know only what stands on the page, like a person, and act through commands.
 *
 *  PLAN is a careful planner who wants all three sides. PLANS are people who love one side, or have one habit. CARELESS is a newcomer
 *  who reads the page but does not plan. search() is a very strong player: whenever there is something to decide it plays many ways on
 *  to the end, each through several futures that could be true, and takes the best.
 *
 *  How PLAN thinks: look() notes what it knows. dream() goes through the rest of the run in big steps, one for each flight, with average worlds.
 *  Every question is answered by dreaming with each answer. What has to be exact, food and energy until the next landing, is counted turn by turn.
 */
import { N, type Module, type Store, type Sun, type SunNumbers } from '../src/rules/numbers.ts'
import { act, ask, beds, BUILDABLE, capacity, colonyHere, counting, CREWED, dangers, deadly, fits, helpProblem, idle, improvement, known, lastStop, mends, offerAsks, offerProblem, price, result, sendProblem, served, STORES, stored, touches, travel, wantedStore, ways, type Run, type Side, type Way } from '../src/rules/run.ts'
import { view } from '../src/rules/view.ts'
import { between, shuffled, SUNS, sure, TRAITS, type Dice, type Offer, type System, type World } from '../src/rules/world.ts'

export interface Plan {
  weight: Record<Side, number> // what a star of each side is worth to this person
  unit: number // what 10 units that nobody needs to survive are worth at the launch, in stars. Later they are worth less
  know: number // the same for 10 knowledge
  ship: number // how good it thinks its dream of the ship is: above 1 it leaves fewer people behind
  bold: number // a decision that hurts a colony has to bring so much more, in stars
  leave: 'wise' | number // wise: as few as pay. A number: so many shall live there, wherever that costs at most `flaws` lives
  flaws: number
  ask: 'wise' | 'now' | 'ready' | 'never'
  send: 'wise' | 'always' | 'never' // a container for Earth
  help: 'wise' | 'always' | 'never' // a container for a colony
  offers: 'wise' | 'yes' | 'no'
  route: 'wise' | 'left' | 'good' // good: the world with the fewest flaws that it can see
  aim: string[] // improvements that it buys first, in this order
  never: string[] // improvements that it never buys
  rooms: Module[] // what it builds first
  careless?: boolean
}
export const PLAN: Plan = {
  weight: { class: 1, worlds: 1, ship: 1 }, unit: 0.1, know: 0.5, ship: 1.33, bold: 0.02, leave: 'wise', flaws: 1,
  ask: 'wise', send: 'wise', help: 'wise', offers: 'wise', route: 'wise', aim: [], never: [], rooms: [],
}
const love = (side: Side): Record<Side, number> => ({ class: 1, worlds: 1, ship: 1, [side]: 3 })
/** People who love one side, or have one habit. */
export const PLANS: Record<string, Plan> = {
  balanced: PLAN,
  teacher: { ...PLAN, weight: love('class') },
  founder: { ...PLAN, weight: love('worlds') },
  captain: { ...PLAN, weight: love('ship') },
  engineer: { ...PLAN, know: 3 * PLAN.know, rooms: ['lab'] }, // improvements first
  still: { ...PLAN, never: N.tree.map((x) => x.key) }, // never buys one
  impatient: { ...PLAN, ask: 'now' },
  patient: { ...PLAN, ask: 'ready' },
  giver: { ...PLAN, send: 'always', help: 'always' },
  miser: { ...PLAN, send: 'never', help: 'never' },
  'yes-sayer': { ...PLAN, offers: 'yes' },
  'no-sayer': { ...PLAN, offers: 'no' },
}
export const CARELESS: Plan = { ...PLAN, careless: true }

/** Answers for this turn that the plan does not find itself. For the search and the tables. learn, build: null: nothing. */
export interface Once { offer?: 'yes' | 'no'; alive?: number; ask?: number[]; wait?: number[]; send?: 'container' | 'hold' | 'no'; help?: number; route?: 0 | 1; learn?: string | null; build?: Module | null }

export const SIDES: Side[] = ['class', 'worlds', 'ship']
/** Stars with linear steps between the thresholds: 0 at a natural zero, and a little more above three. */
export const smooth = (side: Side, n: number): number => {
  const [a, b, c] = N.stars[side], zero = side === 'worlds' ? 0 : Math.max(0, 2 * a - b)
  return n >= c ? 3 + (n - c) / (c - b) / 4 : n >= b ? 2 + (n - b) / (c - b) : n >= a ? 1 + (n - a) / (b - a) : Math.max(0, (n - zero) / (a - zero))
}
/** The smooth score of a run, over all three sides. A lost ship brings nothing. */
export const score = (run: Run): number => { const r = result(run); return run.over === 'lost' ? 0 : SIDES.reduce((sum, s) => sum + smooth(s, r[s].count), 0) }
export const stars = (run: Run): number => { const r = result(run); return SIDES.reduce((sum, s) => sum + r[s].stars, 0) }

// ------------------------------------------------------------------------------------------------ what the player knows
/** What the rooms and the engines can do now, without the sun: the numbers of the design, and what has been learned. */
interface Tech { room: number; birth: number; sleep: boolean; farm: number; robots: boolean; reactor: number; core: boolean; tools: number; hands: number; press: number; mirror: boolean; probes: number; maps: number; ready: number; advice: number; school: number; lab: number; field: number; seeds: number; quick: number; cold: boolean }
const LEARN: Record<string, (t: Tech, n: number) => void> = {
  'double-decks': (t, n) => { t.room += n }, nursery: (t, n) => { t.birth = n }, 'sleeping-hall': (t) => { t.sleep = true },
  'tall-farms': (t, n) => { t.farm += n }, 'harvest-robots': (t) => { t.robots = true }, 'night-harvest': (t, n) => { t.farm += n },
  'hot-core': (t, n) => { t.reactor += n }, 'self-running-core': (t) => { t.core = true }, 'twin-core': (t, n) => { t.reactor += n },
  'big-tools': (t, n) => { t.tools += n }, 'fast-hands': (t, n) => { t.hands = n }, 'container-press': (t, n) => { t.press = n },
  'big-mirror': (t) => { t.mirror = true }, 'survey-probes': (t, n) => { t.probes = n }, 'landing-maps': (t, n) => { t.maps = n },
  'clear-line': (t, n) => { t.ready -= n }, 'good-advice': (t, n) => { t.advice = n }, 'radio-school': (t, n) => { t.school = n },
  'second-bench': (t, n) => { t.lab += n }, 'field-lab': (t, n) => { t.field = n }, 'seed-boxes': (t, n) => { t.seeds = n },
  'ion-engines': (t, n) => { t.quick += n }, 'star-engines': (t, n) => { t.quick += n }, 'cold-engines': (t) => { t.cold = true },
}
const VALUE = new Map(N.tree.map((x) => [x.key, x]))
const teach = (t: Tech, key: string): Tech => { const next = { ...t }; LEARN[key](next, VALUE.get(key)!.value); return next }
const techOf = (run: Run): Tech => {
  const t: Tech = { room: N.room, birth: N.birth, sleep: false, farm: N.farm, robots: false, reactor: N.reactor, core: false, tools: N.workshop, hands: 0, press: 0, mirror: false, probes: 0, maps: 0, ready: N.readyAfter, advice: 0, school: 0, lab: N.lab, field: 0, seeds: 0, quick: run.drift, cold: false }
  for (const key of run.learned) LEARN[key](t, VALUE.get(key)!.value)
  return t
}
/** People on a world who are alive. many: 2 crews or more. want: how sure it is that Earth looks for their world. since: when you left them, in time outside. spoiled: hurried, so nothing makes them strong again. */
interface People { id: number; many: boolean; strong: boolean; want: number; since: number; sent: boolean; spoiled: boolean; helped: boolean }
/** What an offer brings. here: crews who live on the world already. */
interface Gift { crews: number; units: number; sealed: number; steps: number; know: number; quick: number; here: number; late: number }
/** A flight, and the world where it begins. fixed: the ship is on it. sun: what counts on the way. loads, kills, want: what is known of the world, or the average. go, live: so many people leave the ship there, and so many live there then. */
interface Leg { turns: number; fixed: boolean; pace: number; sun: SunNumbers | null; loads: number; kills: number; want: number; gift?: Gift; go?: number; live?: number }
interface Job { what: Module | 'hull'; grows: boolean; left: number }
export interface Ship {
  turn: number; out: number; stop: number; landed: boolean; legs: Leg[]
  crews: number; growth: number; hungry: number; homes: number; noise: number; farms: number; reactors: number; labs: number; shop: number; scope: number; hexes: number; job: Job | null
  steady: { farm: number; reactor: number; lab: number; workshop: number }
  food: number; energy: number; materials: number; sealed: number; know: number; units: number; may: number // units: what the loads that are left here hold. may: containers that may still leave
  need: number; kids: number; fly: { due: number; steps: number }[]; people: People[]; tech: Tech; wish: Store; delay: number
}
/** What the planner guesses about everything that its dream leaves out. All of it was tried out in many runs, and the best stayed.
 *  kills, sharp: flaws that kill on a world that you pick from two, with some traits seen and with all of them. hope: crews who will come aboard in a whole run besides the births, by offers and better homes.
 *  store: materials that it still finds a use for. rest: what a unit of food or energy is worth that is left when the next loads come. pain: what a missing unit costs, in stars. room: a room has to bring more than this.
 *  reserve: only so many units of each are worth that. late: in this last part of the run a lab gives up its crew before a farm does. want: how often Earth looks for a world of which nothing is known. much: knowledge beyond this is worth nothing more. */
export const GUESS = { kills: 1.5, sharp: 1.5, hope: 2.25, store: 24, rest: 0.7, reserve: 12, pain: 0.05, room: 0.08, late: 0.33, want: 0.2, much: 130 }
const average = (from: readonly number[]) => (from[0] + from[1]) / 2
const wild = () => N.loads + TRAITS.length * N.flawChance * N.flawLoads

/** The rest of the run: this flight, and one more from each world that is still to come. side: the route, as long as it is open. */
function legsOf(run: Run, side: 0 | 1 | null): Leg[] {
  const all = ways(run), way: Way | null = all?.[run.route ?? side ?? 0] ?? null, here = run.sun && N.suns[run.sun], out: Leg[] = []
  const none = { loads: 0, kills: 0, want: 0 }
  if (run.flight) out.push({ turns: run.flight.land - run.turn, fixed: true, pace: run.flight.hole ? N.holeTime : 1, sun: here, ...none })
  else if (!way) out.push({ turns: N.flight.edge, fixed: false, pace: 1, sun: here, ...none })
  else out.push({ turns: way.length, fixed: false, pace: way.hole ? N.holeTime : 1, sun: here, ...none })
  for (let stop = run.stop + 1; stop <= N.worlds && way; stop++) {
    const next = stop === run.stop + 1, first = stop % 2 === 1, sun = next || (stop === run.stop + 2 && way.newSun) ? N.suns[way.sun] : null
    let loads = wild() + (sun?.loads ?? 0), kills = GUESS.kills + (sun?.rays ?? 0), want = GUESS.want
    if (next) {
      const seen = known(run, way), open = seen.filter((x) => x === null).length, bad = seen.filter((x) => x).length
      loads = N.loads + (bad + open * N.flawChance) * N.flawLoads + (sun?.loads ?? 0)
      kills = seen.reduce((n: number, x, i) => n + (TRAITS[i] === 'air' ? 0 : x === null ? N.flawChance : Number(x)), sun?.rays ?? 0)
      want = N.needs[run.setup.need].wants.reduce((p, i) => p * (seen[i] === null ? 1 - N.flawChance : seen[i] ? 0 : 1), 1)
    }
    out.push({ turns: stop === N.worlds ? N.flight.edge : first ? average(N.flight.world) + (sun?.flight ?? 0) : average(N.flight.sun), fixed: false, pace: 1, sun, loads, kills, want })
  }
  return out
}

/** Everything that the player goes by. Hidden traits, later suns and the pile of offers are not in it: the tests change them and look again. */
export function look(run: Run, side: 0 | 1 | null = null): Ship {
  const n = { homes: 0, farm: 0, reactor: 0, workshop: 0, telescope: 0, antenna: 0, lab: 0 }, steady = { farm: 0, reactor: 0, workshop: 0, lab: 0 }
  for (const h of run.hexes) if (h.module) { n[h.module]++; if (h.crew && h.steady && h.module in steady) steady[h.module as keyof typeof steady]++ }
  const tech = techOf(run), sun = run.sun ? N.suns[run.sun] : null, job = run.jobs[0], room = tech.room + (sun?.beds ?? 0)
  return {
    turn: run.turn, out: run.outside, stop: run.stop, landed: run.atStop, legs: legsOf(run, side),
    crews: run.crews, growth: run.growth, hungry: run.hungry, homes: n.homes, noise: n.homes * room - beds(run), farms: n.farm, reactors: n.reactor, labs: n.lab, shop: n.workshop, scope: n.telescope, hexes: run.hexes.length,
    job: job ? { what: job.what, grows: job.grows, left: job.done - run.turn } : null, steady,
    food: run.stores.food, energy: run.stores.energy, materials: run.stores.materials, sealed: run.containers, know: run.knowledge, units: run.atStop ? run.loads * N.load : 0,
    may: run.atStop && run.stop > 0 ? Math.max(0, (tech.press && served(run, 'workshop') ? tech.press : 1) - run.visited.at(-1)!.given.length) : 0,
    need: run.need, kids: run.children, fly: run.flying.map((f) => ({ due: f.due, steps: f.steps })),
    people: run.colonies.flatMap((c, i) => (c.state === 'dead' ? [] : [{ id: i + 1, many: c.alive > 1, strong: c.state === 'strong', want: Number(c.wanted), since: c.out, sent: !!c.sent, spoiled: !!c.sent?.hurried, helped: c.helped }])),
    tech, wish: wantedStore(run), delay: travel(run),
  }
}

// ------------------------------------------------------------------------------------------------ the dream
const NO_SUN = { farm: 0, reactor: 0, lab: 0, beds: 0, loads: 0, rays: 0, flight: 0 }
/** The length of a run at the launch, in turns. */
const whole = () => (N.worlds / 2) * (average(N.flight.sun) + average(N.flight.world)) + N.flight.edge
const lengthOf = (leg: Leg, quick: number) => (leg.fixed ? leg.turns : Math.max(N.flight.min, leg.turns - quick))
/** Children who are lost at this step, also for a step between two. */
const losses = (need: number, school: number) => { if (need <= 0) return 0; const k = Math.min(N.lost.length - 1, Math.floor(need)), a = N.lost[k], b = N.lost[Math.min(N.lost.length - 1, k + 1)]; return Math.max(0, a + (b - a) * (need - k) - school) }

/** How good the end of the run looks, in stars as this person counts them. found: it leaves people on so many of the worlds to come, the next ones first. hurry: it hurries a colony when so many children would be lost. */
function dream(s: Ship, p: Plan, found: number, hurry: number): number {
  const t = s.tech, legs = s.legs, end = legs.length, all = whole(), people: People[] = [], due: number[] = [], steps: number[] = []
  for (const c of s.people) people.push({ ...c })
  for (const f of s.fly) { due.push(f.due); steps.push(f.steps) }
  let { crews, growth, hungry, food, energy, materials, sealed, units, may, need, kids, out, farms, reactors, labs, homes, hexes, job } = s, quick = t.quick, made = 0, extra = 0, togo = 0
  for (let i = 0; i < end; i++) togo += lengthOf(legs[i], quick)
  let knows = 0 // knowledge that is still to come. The best improvements are bought first, so each unit more is worth less
  const study10 = (n: number, left: number) => { extra += (p.know / 10) * n * left * Math.max(0, 1 - (knows + n / 2) / GUESS.much); knows += n }
  study10(s.know, togo / all)
  extra += (p.unit / 10) * Math.min(materials, GUESS.store) * (togo / all)
  for (let i = 0; i < end; i++) {
    const leg = legs[i], turns = lengthOf(leg, quick), ticks = turns * leg.pace, sun = leg.sun ?? NO_SUN, last = i === end - 1, until = out + ticks
    if (i > 0) { // a world that the ship has not reached yet
      units = (leg.loads + (s.scope ? t.probes : 0)) * N.load
      if (labs) study10(t.field, togo / all)
      may = t.press && s.shop ? t.press : 1
      let live = 0, go = 0
      if (leg.gift) {
        const g = leg.gift
        crews += g.crews; units += g.units; sealed += g.sealed; live = g.here; study10(g.know, togo / all); quick += g.quick
        if (g.steps) { due.push(out + Math.max(g.late, s.delay)); steps.push(g.steps) }
      }
      if (leg.go !== undefined) { go = leg.go; live = leg.live! } else if (made < found) {
        const kills = t.mirror ? leg.kills - GUESS.kills + GUESS.sharp : leg.kills, seeds = t.seeds > 0 && labs > 0 && togo > t.seeds
        go = (seeds ? 1 : 2) + Math.max(0, s.scope ? kills - t.maps : kills)
        if (crews - go >= N.mustStay + 1) { live = seeds ? 1 : 2; made++ } else go = 0
      }
      crews -= go
      if (live) people.push({ id: 0, many: live > 1, strong: live > 1, want: leg.want, since: out, sent: false, spoiled: false, helped: false })
    }
    // the ship: who works where, what they make, and who grows up
    let f = farms, r = reactors, l = labs, shop = s.shop
    const F = t.robots ? 0 : 1, R = t.core ? 0 : 1
    let lack = F * f + R * r + l + shop - crews
    if (lack > 0 && shop) { shop = 0; lack-- }
    while (lack > 0 && l > 0 && togo < all * GUESS.late) { l--; lack-- }
    while (lack > 0 && (F * f > 0 || R * r > 0)) { if (F * f > 0 && (food >= energy || !(R * r > 0))) f--; else r--; lack-- }
    while (lack > 0 && l > 0) { l--; lack-- }
    const free = homes * (t.room + sun.beds) - s.noise - crews, born = free > 0 ? Math.min(free, Math.floor((growth + turns) / t.birth)) : 0
    if (free > 0) growth = born < free ? growth + turns - born * t.birth : 0
    const use = homes + (F ? f : farms) + l + shop + s.scope + 1 + (t.cold ? 0 : Math.ceil(hexes / N.perEngine) * N.engine), eat = t.sleep ? Math.min(crews, F * f + R * r + l + shop) : crews + born / 2
    let bake = (F ? f : farms) * (t.farm + sun.farm) - eat, burn = (R ? r : reactors) * (t.reactor + sun.reactor) - use, study = l * (t.lab + sun.lab)
    if (job) {
      const late = job.left - turns, share = Math.max(0, -late - 1) / turns, hands = crews > F * f + R * r + l + shop
      if (job.what === 'farm') { if (hands || !F) { bake += share * (t.farm + sun.farm); burn -= share } } else if (job.what === 'reactor') { if (hands || !R) burn += share * (t.reactor + sun.reactor) } else if (job.what === 'lab') { if (hands) { study += share * (t.lab + sun.lab); burn -= share } } else if (job.what === 'homes') burn -= share
      if (late <= 0) { if (job.grows) hexes++; if (job.what === 'farm') farms++; else if (job.what === 'reactor') reactors++; else if (job.what === 'lab') labs++; else if (job.what === 'homes') homes++; job = null } else job = { ...job, left: late }
    }
    food += turns * bake; energy += turns * burn; crews += born + (GUESS.hope * turns) / all
    if (food < 0) {
      const eatNow = Math.min(units, -food); food += eatNow; units -= eatNow
      while (food < 0 && sealed >= 1) { sealed--; food += N.container }
      if (food < 0) { const was = hungry; hungry -= food / Math.max(1, crews); crews -= Math.max(0, hungry - N.freeHungry) - Math.max(0, was - N.freeHungry); food = 0 }
    }
    if (energy < 0) {
      const burnNow = Math.min(units, -energy); energy += burnNow; units -= burnNow
      while (energy < 0 && sealed >= 1) { sealed--; energy += N.container }
      if (energy < 0) { study = Math.max(0, study + (energy / turns) * 2); extra += 0.01 * energy; energy = 0 }
    }
    study10(study * turns, Math.max(0, togo - turns / 2) / all)
    // Earth and the colonies
    const ups = i ? ticks / N.worseEvery : Math.floor(until / N.worseEvery) - Math.floor(out / N.worseEvery)
    let landing = 0
    for (let k = due.length - 1; k >= 0; k--) if (due[k] <= until + 1e-9) { landing += steps[k]; due.splice(k, 1); steps.splice(k, 1) }
    let coming = 0
    for (const c of people) {
      const age = until - c.since
      if (t.seeds && labs && !c.strong && !c.spoiled && age >= t.seeds) c.strong = true
      if (c.strong && !c.helped && age >= N.thanksAfter && out - c.since < N.thanksAfter) sealed += N.thanks
      if (c.sent || p.ask === 'never') continue
      const wait = Math.max(0, c.since + t.ready - out), n = (c.many ? N.sends.strong + c.want * (N.sends.wanted - N.sends.strong) : N.sends.struggling) + t.advice
      if (wait + s.delay <= ticks && (last || need + ups - landing - n >= -N.storedSteps)) { landing += n; c.sent = true } else if (wait + s.delay <= ticks + togo - turns) coming += n
    }
    for (; may > 0; may--) { // the container of this world: for Earth if children would be lost later, or for a colony
      const rest = units >= N.container ? 0 : s.wish === 'food' && food >= N.container ? 1 : s.wish === 'energy' && energy >= N.container ? 2 : materials >= N.container && s.wish === 'materials' ? 3 : -1
      if (sealed < 1 && rest < 0) break
      let later = 0
      for (const x of steps) later += x
      const gap = need + (ticks + togo - turns) / N.worseEvery - landing - later - coming - 2, weak = p.help === 'never' ? undefined : people.find((c) => !c.strong && !c.spoiled)
      const home = p.send !== 'never' && (gap > (weak && !last ? 1 : 0) || p.send === 'always')
      if (!home && !weak) break
      if (rest === 0) units -= N.container; else if (sealed >= 1) sealed--; else if (rest === 1) food -= N.container; else if (rest === 2) energy -= N.container; else materials -= N.container
      if (home) { if (s.delay <= ticks) landing += N.containerSteps; else { due.push(out + s.delay); steps.push(N.containerSteps) } } else { weak!.strong = weak!.helped = true }
    }
    if (hurry < 9 && s.delay <= ticks) for (;;) {
      if (losses(need + ups - landing, t.school) < hurry) break
      let best: People | null = null
      for (const c of people) if (!c.sent && (c.id || out > c.since || c.strong) && (!best || (c.strong && !best.strong) || (c.strong === best.strong && c.want > best.want))) best = c
      if (!best) break
      landing += (best.many ? N.sends.strong + best.want * (N.sends.wanted - N.sends.strong) : N.sends.struggling) + t.advice
      best.sent = best.spoiled = true
      if (best.strong) best.strong = false; else people.splice(people.indexOf(best), 1)
    }
    need = Math.max(-N.storedSteps, Math.min(N.lost.length - 1, need + ups) - landing)
    kids -= Math.min(kids, losses(need, t.school))
    if (need > N.lost.length - 1.5 && !last) {
      const c = people.find((x) => !x.sent)
      if (c) { due.push(until + s.delay); steps.push((c.many ? N.sends.strong + c.want * (N.sends.wanted - N.sends.strong) : N.sends.struggling) + t.advice); c.sent = c.spoiled = true; if (c.strong) c.strong = false; else people.splice(people.indexOf(c), 1) }
    }
    // what is left over: some of it for the next flight, and the rest for rooms
    if (!last) {
      const next = legs[i + 1], keep = Math.max(0, Math.min(units, (Math.max(0, -bake) + Math.max(0, -burn)) * lengthOf(next, quick) - food - energy - next.loads * N.load))
      food += keep; units -= keep
      extra += (p.unit / 10) * units * (togo / all)
    }
    out = until; togo -= turns
    if (crews < 0.5) return -10
  }
  let points = 0
  for (const c of people) points += c.strong ? N.points[0] : N.points[1]
  return p.weight.class * smooth('class', kids) + p.weight.worlds * smooth('worlds', points) + p.weight.ship * p.ship * smooth('ship', crews) + extra
}

/** How many of the next worlds get people, and when it hurries somebody: what looked best the last time. */
interface Habit { found: number; hurry: number }
/** The best dream of this ship. With a habit it looks only near it. */
function worth(s: Ship, p: Plan, habit?: Habit): number {
  const most = s.legs.filter((l, i) => i > 0 && l.go === undefined).length
  if (habit) {
    let m = Math.min(most, habit.found), top = dream(s, p, m, habit.hurry)
    for (const by of [-1, 1]) for (let moved = false; m + by >= 0 && m + by <= most; moved = true) { const x = dream(s, p, m + by, habit.hurry); if (x <= top) { if (moved) return top; break } top = x; m += by }
    return top
  }
  return settleOn(s, p).value
}
function settleOn(s: Ship, p: Plan): Habit & { value: number } {
  const most = s.legs.length - 1, best = { found: 0, hurry: 9, value: -Infinity }
  for (const hurry of p.ask === 'now' ? [-9] : p.ask === 'wise' ? [9, 1, 2] : [9]) for (let found = 0; found <= most; found++) { const value = dream(s, p, found, hurry); if (value > best.value) Object.assign(best, { found, hurry, value }) }
  return best
}

// ------------------------------------------------------------------------------------------------ people, offers and routes
const NONE: Gift = { crews: 0, units: 0, sealed: 0, steps: 0, know: 0, quick: 0, here: 0, late: 0 }
/** What each answer brings to the ship. What the garden does to the world is not in it. */
function gifts(offer: Offer): [yes: Gift, no: Gift] {
  const o = N.offers, g = (x: Partial<Gift>): Gift => ({ ...NONE, ...x })
  switch (offer) {
    case 'wreck': return [g({ crews: o.wreck.crews, units: -o.wreck.loads * N.load }), g({ sealed: o.wreck.containers, steps: o.wreck.steps })]
    case 'sleepers': return [g({ crews: o.sleepers.crews }), g({ steps: o.sleepers.steps })]
    case 'mine': return [g({ steps: o.mine.steps, crews: -o.mine.crews }), NONE]
    case 'station': return [g({ know: o.station.knowledge }), g({ steps: o.station.steps })]
    case 'engine': return [g({ quick: o.engine.turns, units: -o.engine.materials }), g({ units: o.engine.energy })]
    case 'freighter': return [g({ steps: o.freighter.steps, late: o.freighter.turns, units: -o.freighter.loads * N.load }), NONE]
    case 'valley': return [g({ crews: o.valley.crews, units: -o.valley.loads * N.load }), g({ steps: o.valley.steps })]
    case 'village': return [g({ here: o.village.alive, units: -o.village.loads * N.load }), g({ crews: o.village.crews })]
    case 'settlers': return [g({ crews: o.settlers.crews }), g({ here: o.settlers.alive, units: -o.settlers.loads * N.load })]
    case 'garden': return [g({ units: -o.garden.materials }), NONE]
  }
}
/** An offer that costs materials: how many, and are they here, with the supplies that can still be loaded? */
const materialsFor = (run: Run) => (run.offer === 'garden' ? N.offers.garden.materials : run.offer === 'engine' ? N.offers.engine.materials : 0)
export const canPay = (run: Run): boolean => { const n = materialsFor(run); return n > 0 && run.stores.materials + Math.min(run.loads * N.load, capacity(run) - stored(run)) >= n && !(run.offer === 'garden' && (colonyHere(run)?.sent || colonyHere(run)?.helped)) }
/** The ship after this gift, here and now. */
const take = (s: Ship, g: Gift): Ship => {
  const lack = Math.min(0, s.units + g.units)
  return { ...s, crews: s.crews + g.crews, units: Math.max(0, s.units + g.units), materials: Math.max(0, s.materials + lack), sealed: s.sealed + g.sealed, know: s.know + g.know, tech: g.quick ? { ...s.tech, quick: s.tech.quick + g.quick } : s.tech, fly: g.steps ? [...s.fly, { due: s.out + Math.max(g.late, s.delay), steps: g.steps }] : s.fly }
}
/** How many to leave so that `live` of them live here, if `here` live here already and the world kills `kills`. */
const cost = (live: number, here: number, kills: number) => (live > here ? live - here + kills : 0)
/** The ship after people have left. here: who lives here already. */
const settled = (s: Ship, live: number, here: number, kills: number, want: number): Ship => (Math.max(live, here) ? {
  ...s, crews: s.crews - cost(live, here, kills), people: [...s.people.filter((c) => c.since !== s.out), { id: 0, many: Math.max(live, here) > 1, strong: Math.max(live, here) > 1, want, since: s.out, sent: false, spoiled: false, helped: false }],
} : s)
/** The best number of people who shall live here, and how good the end looks then. */
function colony(s: Ship, p: Plan, h: Habit, here: number, kills: number, want: number): { live: number; value: number } {
  let best = { live: here, value: worth(settled(s, here, here, kills, want), p, h) }
  for (const live of [1, 2]) if (live > here && s.crews - cost(live, here, kills) >= N.mustStay) {
    const value = worth(settled(s, live, here, kills, want), p, h) - p.bold
    if (value > best.value) best = { live, value }
  }
  return best
}
const chance = (n: number, k: number) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c * N.flawChance ** k * (1 - N.flawChance) ** (n - k) }
const wants = (run: Run, flaws: readonly boolean[]) => Number(N.needs[run.setup.need].wants.every((i) => !flaws[i]))

/** How good the end looks if you fly there: the average over the traits that you cannot see, each time with the best answer to its offer and the best number of people. */
function goal(run: Run, p: Plan, side: 0 | 1, h: Habit): number {
  const s = look(run, side), way = ways(run)![side], seen = known(run, way), sun = N.suns[way.sun], offer = run.ahead[side] ?? null, [now, next, ...rest] = s.legs
  const open = seen.filter((x, i) => x === null && TRAITS[i] !== 'air').length, sureKills = deadly(seen.map((x) => x === true)).length, air = seen[0] === null ? N.flawChance : Number(seen[0]), maps = s.scope ? s.tech.maps : 0
  let sum = 0
  for (let k = 0; k <= open; k++) {
    const loads = N.loads + (sureKills + k + air) * N.flawLoads + sun.loads, kills = Math.max(0, sureKills + k + sun.rays - maps)
    const want = N.needs[run.setup.need].wants.reduce((x, i) => x * (seen[i] === null ? (TRAITS[i] === 'air' ? 1 - N.flawChance : (open - k) / open) : seen[i] ? 0 : 1), 1)
    let top = -Infinity
    for (const [i, gift] of (offer ? gifts(offer) : [NONE]).entries()) {
      if ((loads + (s.scope ? s.tech.probes : 0)) * N.load + gift.units < 0 || (offer === 'valley' && !i && s.crews >= beds(run))) continue
      const fewer = offer === 'garden' && !i ? Math.min(N.offers.garden.flaws, kills) : 0, dead = kills - fewer
      for (const live of [0, 1, 2]) {
        const go = cost(live, gift.here, dead)
        if (live && (live <= gift.here || s.crews + gift.crews - go < N.mustStay + 1)) continue
        const x = worth({ ...s, legs: [now, { ...next, loads: loads - fewer, kills: dead, want, gift, go, live: Math.max(live, gift.here) }, ...rest] }, p, h)
        if (x > top) top = x
      }
    }
    sum += chance(open, k) * top
  }
  return sum
}

// ------------------------------------------------------------------------------------------------ the ship, turn by turn
type Team = Ship['steady']
const unitNow = (s: Ship, p: Plan) => (p.unit / 10) * Math.max(0.1, togo(s) / whole())
const togo = (s: Ship) => s.legs.reduce((sum, l) => sum + lengthOf(l, s.tech.quick), 0)
/** What is left of food and energy when the next loads come, with the crews like this. A crew makes nothing on its first turn. */
function until(s: Ship, team: Team, turns = lengthOf(s.legs[0], s.tech.quick)): { food: number; energy: number } {
  const t = s.tech, sun = s.legs[0].sun ?? NO_SUN, posts = team.farm + team.reactor + team.lab + team.workshop, farms = t.robots ? s.farms : team.farm, reactors = t.core ? s.reactors : team.reactor
  const first = (m: 'farm' | 'reactor', alone: boolean) => (alone ? 0 : Math.max(0, team[m] - s.steady[m])) // new in their jobs
  let crews = s.crews, growth = s.growth, eat = 0
  const free = s.homes * (t.room + sun.beds) - s.noise
  for (let i = 0; i < turns; i++) { eat += t.sleep ? Math.min(crews, posts) : crews; if (crews < free && ++growth >= t.birth) { crews++; growth = 0 } }
  const job = s.job && s.job.left < turns ? s.job : null, on = job ? turns - job.left : 0, hand = s.crews > posts ? Math.max(0, on - 1) : 0
  const use = s.homes + farms + team.lab + team.workshop + s.scope + 1
  let engines = 0
  for (let i = 0; i < turns; i++) engines += t.cold ? 0 : Math.ceil((s.hexes + (job?.grows && i >= job.left ? 1 : 0)) / N.perEngine) * N.engine
  let food = s.food + (farms * turns - first('farm', t.robots)) * (t.farm + sun.farm) - eat, energy = s.energy + (reactors * turns - first('reactor', t.core)) * (t.reactor + sun.reactor) - use * turns - engines
  if (job?.what === 'farm') { food += (t.robots ? on : hand) * (t.farm + sun.farm); energy -= t.robots ? on : hand } else if (job?.what === 'reactor') energy += (t.core ? on : hand) * (t.reactor + sun.reactor)
  else if (job?.what === 'homes' || job?.what === 'telescope') energy -= on
  else if (job && hand) energy -= hand
  return { food, energy }
}
/** What has to be loaded for this. On the last flight nobody minds the free hungry turns, or a dark telescope. */
const lacks = (s: Ship, end: { food: number; energy: number }) => {
  const last = s.legs.length === 1, lean = last ? Math.max(0, N.freeHungry - s.hungry) * (s.crews - 1) : 0
  return { food: Math.max(0, -end.food - lean), energy: Math.max(0, -end.energy - (last ? s.scope * lengthOf(s.legs[0], s.tech.quick) : 0)) }
}
/** How the crews should work until the next loads. */
function staff(s: Ship, p: Plan, building: boolean): Team {
  const t = s.tech, turns = lengthOf(s.legs[0], t.quick), last = s.legs.length === 1, unit = unitNow(s, p), F = t.robots ? 0 : s.farms, R = t.core ? 0 : s.reactors, all = F + R + s.labs + s.shop, hands = Math.min(s.crews, all)
  const learn = (p.know / 10) * (togo(s) / whole()) * (t.lab + (s.legs[0].sun?.lab ?? 0)), press = t.press && !last ? 0.05 : 0
  let best: Team = { farm: 0, reactor: 0, lab: 0, workshop: 0 }, top = -Infinity
  const rest = (x: number) => (last ? 0 : GUESS.rest * Math.min(x, GUESS.reserve) + 0.05 * Math.max(0, x - GUESS.reserve))
  for (let farm = F; farm >= 0; farm--) for (let reactor = R; reactor >= 0; reactor--) for (let lab = s.labs; lab >= 0; lab--) for (let workshop = s.shop; workshop >= 0; workshop--) {
    const n = farm + reactor + lab + workshop
    if (n > hands || n < hands - 2) continue
    const team = { farm, reactor, lab, workshop }, end = until(s, team), lack = lacks(s, end), need = lack.food + lack.energy, there = s.units + s.sealed * N.container
    const value = -unit * need - GUESS.pain * Math.max(0, need - there) + unit * (rest(Math.max(0, end.food)) + rest(Math.max(0, end.energy))) + (lab * turns - Math.max(0, lab - s.steady.lab)) * learn + workshop * ((building ? N.workshop * unit * 1.5 : 0) + press) + 0.001 * n
    if (value > top + 1e-9) { top = value; best = team }
  }
  return best
}
/** Put the crews to work like this. Crews that already work stay where they are. */
export function setCrews(run: Run, want: Partial<Team>): void {
  for (const on of [false, true]) for (const what of CREWED as (keyof Team)[]) for (;;) {
    const here = run.hexes.filter((h) => h.module === what), now = here.filter((h) => h.crew).length, n = want[what] ?? 0
    if (on ? now >= Math.min(n, here.length) || idle(run) < 1 : now <= n) break
    const h = here.filter((x) => x.crew !== on).sort((a, b) => (Number(b.steady) - Number(a.steady)) * (on ? 1 : -1))[0]
    act(run, `crew ${h.q},${h.r} ${on ? 'on' : 'off'}`)
  }
}

const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], LOUD: (Module | null)[] = ['reactor', 'workshop']
/** A place for a room. gone: what stands there now. noise: beds that loud neighbours cost in the whole ship when it is ready. */
interface Site { at: string; q: number; r: number; grows: boolean; gone: Module | null; noise: number }
const sites = new Map<string, Site[]>() // for each room and shape of the hull
const noiseIn = (hexes: { q: number; r: number; module: Module | null }[]) => hexes.reduce((n, h) => n + (h.module === 'homes' ? hexes.filter((x) => LOUD.includes(x.module) && touches(x, h)).length * N.loud : 0), 0)
/** The best place of each sort: an empty room, a new one outside, and one instead of each kind of room. */
function sitesOf(run: Run, what: Module): Site[] {
  let key = what as string
  for (const h of run.hexes) key += `|${h.q},${h.r}${h.module ?? ''}`
  let out = sites.get(key)
  if (out) return out
  if (sites.size > 20000) sites.clear()
  const all: (Site & { bad: number })[] = [], loud = LOUD.includes(what), homes = run.hexes.filter((h) => h.module === 'homes')
  const add = (q: number, r: number, gone: Module | null, grows: boolean) => {
    const hexes = [...run.hexes.filter((h) => h.q !== q || h.r !== r), { q, r, module: what }], noise = noiseIn(hexes), quiet = !loud && what !== 'homes' && homes.length ? -0.01 * homes.filter((h) => touches(h, { q, r })).length : 0
    all.push({ at: `${q},${r}`, q, r, grows, gone, noise, bad: noise + quiet + 0.001 * Math.abs(r) })
  }
  for (const h of run.hexes) if (h.module !== what && h.module !== 'antenna') add(h.q, h.r, h.module, false)
  if (run.hexes.length < N.maxHull) for (const h of run.hexes) for (const [q, r] of AROUND) { const x = h.q + q, y = h.r + r; if (!run.hexes.some((o) => o.q === x && o.r === y) && !all.some((o) => o.q === x && o.r === y)) add(x, y, null, true) }
  all.sort((a, b) => a.bad - b.bad || a.q - b.q || a.r - b.r)
  out = all.filter((x, i) => all.findIndex((y) => y.gone === x.gone && y.grows === x.grows) === i).map(({ bad: _, ...x }) => x)
  sites.set(key, out)
  return out
}
/** The best hex for a room, an empty one first. */
export const bestPlace = (run: Run, what: Module): string | null => { const all = sitesOf(run, what); return (all.find((x) => !x.gone && !x.grows) ?? all.find((x) => x.grows))?.at ?? null }

const COUNT = { homes: 'homes', farm: 'farms', reactor: 'reactors', lab: 'labs', workshop: 'shop', telescope: 'scope' } as const
interface Wish { what: Module; site: Site; cost: number; value: number; pay: number; open: number }
/** The room that it would like to build now. later: also one that it cannot pay for on this turn. Null: nothing pays. */
function room(run: Run, s: Ship, p: Plan, h: Habit, later = false, only?: Module): Wish | null {
  if (run.jobs.length) return null
  const base = worth(s, p, h), first = only ?? p.rooms.find((m) => !run.log.some((l) => l.bought.some((b) => b.endsWith(m)))), full = run.hexes.every((x) => x.module)
  let best: Wish | null = null
  for (const what of first ? [first] : BUILDABLE) {
    if ((what === 'telescope' && s.scope) || (what === 'workshop' && s.shop)) continue
    for (const site of sitesOf(run, what)) {
      if (full ? site.gone === 'homes' : site.gone || site.grows) continue
      const x = price(run, site.q, site.r, what)
      if (typeof x === 'string') continue
      const loads = Math.max(0, Math.ceil((x.cost - s.materials) / N.load)), short = Math.max(0, loads * N.load - s.units), open = Math.ceil(short / N.container)
      if (!later && open > s.sealed) continue
      const paid: Ship = { ...s, noise: site.noise, job: { what, grows: x.grows, left: x.turns }, units: Math.max(0, s.units - loads * N.load), materials: s.materials + Math.min(loads * N.load, s.units) + open * N.container - x.cost, sealed: Math.max(0, s.sealed - open), steady: s.steady }
      if (site.gone) { const k = COUNT[site.gone as keyof typeof COUNT]; paid[k]-- }
      const value = worth(paid, p, h) - base - GUESS.room
      if ((value > 0 || first) && (!best || value > best.value)) best = { what, site, cost: x.cost, value, pay: loads, open }
    }
  }
  return best
}

/** The next improvement: a key, or null if it saves its knowledge or wants none. It compares how much each one brings for its price, and for level 3 the way through level 2 counts. */
function lesson(run: Run, s: Ship, p: Plan, h: Habit): string | null {
  const open = N.tree.filter((x) => { const { state } = improvement(run, x); return (state === 'open' || state === 'later') && !p.never.includes(x.key) }), before = (x: typeof N.tree[number]) => (x.level === 2 || run.learned.some((k) => VALUE.get(k)!.room === x.room) ? null : N.tree.find((y) => y.room === x.room && y.level === 2)!)
  if (!open.length || s.know < Math.min(...open.filter((x) => x.level === 2 || !before(x)).map((x) => x.price))) return null
  const pay = (x: typeof N.tree[number]) => (improvement(run, x).problem ? null : x.key)
  const aim = p.aim.map((k) => VALUE.get(k)!).find((x) => open.includes(x))
  if (aim) return pay(before(aim) ?? aim)
  const base = worth(s, p, h), left = togo(s), each = Math.max(1, s.labs * (s.tech.lab + (s.legs[0].sun?.lab ?? 0)))
  let best: string | null = null, top = 0
  for (const x of open) {
    const first = before(x)
    if (first && p.never.includes(first.key)) continue
    const known = first ? teach(s.tech, first.key) : s.tech, tech = teach(known, x.key), full = x.price + (first?.price ?? 0), wait = Math.max(0, full - s.know) / each
    if (wait >= left) continue
    const value = ((worth(learnt(s, tech), p, h) - base) * (1 - wait / left)) / full
    if (value > top) { top = value; best = pay(first ?? x) ?? '' }
  }
  return best || null
}
/** The ship with better rooms. Maps and probes count at once for the world below. */
const learnt = (s: Ship, tech: Tech): Ship => ({ ...s, tech, units: s.units + (s.landed && s.stop > 0 && s.scope ? (tech.probes - s.tech.probes) * N.load : 0) })

// ------------------------------------------------------------------------------------------------ one turn
/** Play one turn, up to and including "end". once: answers that somebody else has given. */
export function playTurn(run: Run, p: Plan, once: Once = {}): void {
  if (p.careless) return careless(run, p)
  let s = look(run), h: Habit = settleOn(s, p)
  const go = (command: string) => { act(run, command); s = look(run) }
  const free = () => capacity(run) - stored(run), last = lastStop(run)
  const pick = () => { if (run.atStop && !last) { const side = once.route ?? (goal(run, p, 1, h) > goal(run, p, 0, h) ? 1 : 0); if (run.route !== side) go(`route ${side ? 'right' : 'left'}`) } }
  const learn = () => {
    if (once.learn !== undefined) { if (once.learn && !improvement(run, VALUE.get(once.learn)!).problem) go(`improve ${once.learn}`); return }
    for (let x = lesson(run, s, p, h); x; x = lesson(run, s, p, h)) go(`improve ${x}`)
  }
  pick()
  const before = run.learned.length
  learn()
  if (run.learned.length > before) { h = settleOn(s, p); pick() }

  // the offer, and who stays here. A second time after people have left, because then a child may have a free bed
  const here = () => colonyHere(run)?.alive ?? 0, deaths = () => (colonyHere(run)?.left ? 0 : dangers(run).deaths), want = () => wants(run, run.world.flaws)
  const mended = () => { const flaws = run.world.flaws.map((x, i) => x && !mends(run.world.flaws).includes(i)); return { flaws, deaths: Math.max(0, deadly(flaws).length + (run.sun ? N.suns[run.sun].rays : 0) - (run.maps ? 1 : 0)) } }
  const answer = (must = false) => {
    if (!run.offer || run.answer || (must && !offerAsks(run))) return
    const both = gifts(run.offer).map((g, i) => {
      if (offerProblem(run, i ? 'no' : 'yes') && !(!i && canPay(run))) return -Infinity
      const repaired = run.offer === 'garden' && !i ? mended() : null, then = take(s, g)
      return colony(then, p, h, here() + g.here, repaired ? repaired.deaths : deaths(), repaired ? wants(run, repaired.flaws) : want()).value
    })
    const wish = once.offer ?? (p.offers === 'wise' ? (both[0] > both[1] ? 'yes' : 'no') : p.offers), side = both[wish === 'yes' ? 0 : 1] > -Infinity ? wish : wish === 'yes' ? 'no' : 'yes'
    if (side === 'yes' && canPay(run)) pay('materials', materialsFor(run))
    if (!offerProblem(run, side)) go(`offer ${side}`)
  }
  /** Have so much of this store: load it, and open sealed containers if that is said. */
  const pay = (what: Store, n: number, open = false) => {
    while (run.atStop && run.loads && run.stores[what] < n && free() > 0) go(`load ${what}`)
    while (open && run.stores[what] < n && run.containers && free() > 0) go(`open ${what}`)
    return run.stores[what] >= n
  }
  if (run.atStop) answer()
  if (run.atStop && run.stop > 0) {
    const c = colonyHere(run)
    if (!c?.sent && !c?.helped) {
      const live = once.alive ?? (p.leave === 'wise' ? colony(s, p, h, here(), deaths(), want()).live : deaths() <= p.flaws ? p.leave : 0), n = live > here() ? live - here() + deaths() : 0
      if (n > 0 && run.crews - n >= N.mustStay) { go(`leave ${n}`); answer() }
    }
  }

  // the colonies: ask what is ready and still counts, and hurry one if that is worth it
  const landing = run.turn + lengthOf(s.legs[0], s.tech.quick)
  for (let i = 0; i < run.colonies.length; i++) {
    const c = run.colonies[i], a = ask(run, c), wanted = once.ask?.includes(i + 1), wait = once.wait?.includes(i + 1)
    if (a.problem || (wait && !wanted)) continue
    let yes = wanted || p.ask === 'now'
    if (!yes && p.ask !== 'never') {
      if (!a.hurried) yes = counting(run, a.steps) >= a.steps || (last && a.arrives >= landing)
      else if (p.ask === 'wise' && a.arrives === landing) yes = hurry(s, p, h, i + 1, a.steps) > p.bold
    }
    if (yes) go(`ask ${i + 1}`)
  }

  // the ship: people have to eat, then the container of this world and the rooms
  let team = staff(s, p, false)
  const feed = () => { // load what is missing before the next landing. Too full: throw away what the ship has most of
    for (const what of ['food', 'energy'] as const) for (;;) {
      const lack = lacks(s, until(s, team))
      if (lack[what] <= 0 || !run.atStop || !run.loads) break
      const over = Math.min(N.load, Math.ceil(lack[what])) - free()
      if (over > 0) { const end = until(s, team), spare = { food: Math.min(run.stores.food, Math.floor(end.food)), energy: Math.min(run.stores.energy, Math.floor(end.energy)), materials: run.stores.materials }, x = STORES.filter((y) => y !== what).sort((a, b) => spare[b] - spare[a])[0]; if (spare[x] < over) break; go(`drop ${x} ${over}`) }
      go(`load ${what}`)
    }
  }
  feed()
  const spare = () => { const end = until(s, team), lack = lacks(s, end); return { food: Math.min(run.stores.food, Math.floor(end.food)), energy: Math.min(run.stores.energy, Math.floor(end.energy)), materials: run.stores.materials, units: Math.max(0, Math.min(free(), s.units) - lack.food - lack.energy) } }
  const send = (): boolean => {
    if (!run.atStop || s.may < 1 || once.send === 'no') return false
    const have = spare(), can = (x: Store) => Math.max(0, have[x]) + have.units >= N.container, cheap = [...STORES].filter(can).sort((a, b) => have[b] - have[a])[0]
    const paid = (from: Store | 'container', more: Partial<Ship>): Ship => {
      const t: Ship = { ...s, may: s.may - 1, ...more }
      if (from === 'container') t.sealed--; else { const own = Math.min(N.container, Math.max(0, have[from])); t[from] -= own; t.units = Math.max(0, t.units - (N.container - own)) }
      return t
    }
    const list: { say: string; from: Store | 'container'; ship: Ship; to: number }[] = [], home = { fly: [...s.fly, { due: s.out + s.delay, steps: N.containerSteps }] }
    if (p.send !== 'never' && (once.help === undefined)) { if (run.containers) list.push({ say: 'home container', from: 'container', ship: paid('container', home), to: 0 }); if (can(s.wish)) list.push({ say: 'home hold', from: s.wish, ship: paid(s.wish, home), to: 0 }) }
    if (p.help !== 'never' && !once.send) for (const [i, c] of run.colonies.entries()) {
      if (c.state !== 'struggling' || c.sent?.hurried || (once.help !== undefined && once.help !== i + 1)) continue
      const more = { people: s.people.map((x) => (x.id === i + 1 ? { ...x, strong: true, helped: true } : x)) }
      if (run.containers) list.push({ say: `help ${i + 1} container`, from: 'container', ship: paid('container', more), to: i + 1 })
      if (cheap) list.push({ say: `help ${i + 1} ${cheap}`, from: cheap, ship: paid(cheap, more), to: i + 1 })
    }
    const none = worth({ ...s, may: 0 }, p, h), all = list.filter((x) => !once.send || x.say === `home ${once.send}`).map((x) => ({ ...x, value: worth(x.ship, p, h) - none + ((x.to ? p.help : p.send) === 'always' ? 9 : 0) })).sort((a, b) => b.value - a.value)
    const best = all[0]
    if (!best || (best.value <= 0 && !once.send && once.help === undefined)) return false
    if (best.from !== 'container' && !pay(best.from, N.container)) return false
    if (best.to ? helpProblem(run, run.colonies[best.to - 1], best.from) : sendProblem(run, best.from === 'container' ? 'container' : 'hold')) { answer(true); if (best.to ? helpProblem(run, run.colonies[best.to - 1], best.from) : sendProblem(run, best.from === 'container' ? 'container' : 'hold')) return false }
    go(best.say)
    return true
  }
  const build = (): boolean => {
    if (once.build === null) return false
    const have = spare(), w = room(run, { ...s, units: have.units, materials: have.materials }, p, h, false, once.build)
    if (!w || !pay('materials', w.cost, true)) return false
    go(`build ${w.site.at} ${w.what}`)
    return true
  }
  for (let n = 0; n < 4 && send(); n++);
  if (build()) { team = staff(s, p, false); feed() }

  // what is left here: the next room, then what runs out first
  const wish = run.atStop && run.loads ? room(run, s, p, h, true, once.build ?? undefined) : null
  while (run.atStop && run.loads && free() > 0) {
    const end = until(s, team), saving = wish && !run.jobs.length && run.stores.materials < wish.cost && run.stores.materials + Math.min(free(), s.units) >= wish.cost - N.load
    go(`load ${last ? (end.food < 0 ? 'food' : 'materials') : saving ? 'materials' : end.food + 1 < end.energy ? 'food' : end.energy < 15 ? 'energy' : 'materials'}`)
  }
  pick()
  team = staff(s, p, !run.jobs.length && !last && !!room(run, s, p, h, true))
  setCrews(run, team)
  s = look(run)
  if (!run.atStop || !run.loads) for (const what of ['food', 'energy'] as const) while (run.containers && free() > 0 && lacks(s, until(s, team))[what] > 0 && until(s, team, 1)[what] < 0) go(`open ${what}`)
  answer(true)
  act(run, 'end')
}

/** How much better the end looks if this colony is hurried now, and not before you land. */
function hurry(s: Ship, p: Plan, h: Habit, id: number, steps: number): number {
  const calm: Habit = { ...h, hurry: 9 }, now: Ship = { ...s, fly: [...s.fly, { due: s.out + s.delay, steps }], people: s.people.flatMap((c) => (c.id !== id ? [c] : c.strong ? [{ ...c, sent: true, spoiled: true, strong: false }] : [])) }
  return worth(now, p, calm) - worth(s, p, calm)
}

export function playRun(run: Run, plan: Plan): Run {
  while (!run.over) playTurn(run, plan)
  return run
}

// ------------------------------------------------------------------------------------------------ a careless newcomer
/** Understands the buttons and reads the warnings, but does not plan ahead. It looks home only when the ship is about to fly on, and buys the first improvement that it can pay for.
 *  Of the plan it knows only three things: never send, never help, and never buy. */
function careless(run: Run, p: Plan): void {
  let v = view(run)
  const say = (command: string) => { act(run, command); v = view(run) }, room = () => v.capacity - v.stored, most = () => [...STORES].sort((a, b) => v.stores[b] - v.stores[a])[0]
  const lowest = () => (['food', 'energy'] as const).filter((x) => v.short[x] !== null && v.short[x]! < v.land).sort((a, b) => v.short[a]! - v.short[b]!)[0] ?? [...STORES].sort((a, b) => v.stores[a] - v.stores[b])[0]
  const lost = () => v.home.ahead?.lost ?? 0
  const reply = () => {
    const o = v.stop?.offer
    if (!o?.asks) return
    const nice = o.what !== 'mine' && (o.what !== 'freighter' || lost() > 0) && (o.what !== 'garden' || v.stop!.deaths <= 2) // it sounds nice
    say(`offer ${(nice && !o.yes) || o.no ? 'yes' : 'no'}`)
  }
  const can = v.tree.filter((x) => !x.problem && !p.never.includes(x.key))
  if (can.length) say(`improve ${can[(run.seed + run.learned.length) % can.length].key}`)
  if (v.stop) {
    reply()
    if (v.stop.next) { const [a, b] = v.stop.next.map((w) => w.traits.filter((x) => x === false).length); say(`route ${b > a ? 'right' : 'left'}`) }
    if (v.stop.number > 0 && v.stop.deaths <= 1 && v.crews >= 7 && !v.colonies.some((c) => c.here)) say('leave 2')
    while (v.stop!.loads && room() > 0) say(`load ${lowest()}`)
    for (const x of ['food', 'energy'] as const) if (v.stop!.loads && !room() && v.short[x] !== null && v.short[x]! < v.land && most() !== x) { say(`drop ${most()} ${Math.min(N.load, v.stores[most()])}`); say(`load ${x}`) } // it says that the storage is full, and that people will be hungry
  }
  if (!v.hexes.some((x) => x.job) && !v.extra) {
    const what: Module = v.crews >= v.beds - 1 ? 'homes' : v.short.food === null && v.short.energy === null ? (v.year.food < v.year.energy ? 'farm' : 'reactor') : v.short.energy === null || (v.short.food !== null && v.short.food <= v.short.energy) ? 'farm' : 'reactor'
    const free = v.hexes.find((x) => !x.module), at = free ? `${free.q},${free.r}` : bestPlace(run, what), x = at && price(run, ...(at.split(',').map(Number) as [number, number]), what)
    if (at && x && typeof x !== 'string' && v.stores.materials >= x.cost) say(`build ${at} ${what}`)
  }
  const hungry = v.hexes.find((x) => x.waits && x.module === 'farm'), spare = v.hexes.find((x) => x.crew && x.module === 'reactor')
  if (v.idle < 1 && hungry && spare && v.short.food !== null && v.short.energy === null) { say(`crew ${spare.q},${spare.r} off`); say(`crew ${hungry.q},${hungry.r} on`) }
  for (const x of v.hexes) if (v.idle > 0 && x.waits && !v.hexes.find((y) => y.q === x.q && y.r === x.r)!.crew) say(`crew ${x.q},${x.r} on`)
  reply()
  if (v.stop && lost() > 0) {
    const need = v.home.store
    if (p.send !== 'never' && v.stop.send.left && v.stop.send.container) while (v.stop!.loads && v.stores[need] < N.container && (room() || most() !== need)) { if (!room()) say(`drop ${most()} ${Math.min(N.load, v.stores[most()])}`); say(`load ${need}`) } // the page says what Earth needs, and that children will be lost
    if (p.send === 'never') { /* no container */ } else if (!v.stop.send.container) say('home container'); else if (!v.stop.send.hold) say('home hold')
    for (const ready of [true, false]) for (const { id } of v.colonies) { const c = v.colonies[id - 1]; if (lost() > 0 && !c.ask.problem && c.ask.hurried !== ready && c.ask.arrives <= v.land) say(`ask ${id}`) }
  } else if (v.stop) { // nobody is in danger. What the ship has too much of is a present, for a colony that is weak or for Earth
    if (p.help !== 'never') for (const { id } of v.colonies) if (!v.colonies[id - 1].help && v.stores[most()] >= N.container + 10) say(`help ${id} ${most()}`)
    if (p.send !== 'never' && !v.stop!.send.container && v.home.step > 0) say('home container'); else if (p.send !== 'never' && !v.stop!.send.hold && v.home.step > 0 && v.stores[v.home.store] >= N.container + 10) say('home hold')
  }
  for (const { id } of v.colonies) { const c = v.colonies[id - 1]; if (c.ready && !c.ask.problem && v.home.step > 0) say(`ask ${id}`) } // it is ready, and Earth needs it
  reply() // what it has loaded may have made a Yes possible
  act(run, 'end')
}

// ------------------------------------------------------------------------------------------------ a very strong player
/** The same run, to play on without touching the first one. Nobody reads letters in it. */
export const copyOf = (run: Run): Run => ({
  ...run, commands: [], stores: { ...run.stores }, hexes: run.hexes.map((h) => ({ ...h })), jobs: [...run.jobs], learned: [...run.learned], picks: [...run.picks], flight: run.flight && { ...run.flight }, pile: [...run.pile], ahead: [...run.ahead], flying: [...run.flying], counts: [...run.counts],
  visited: run.visited.map((w) => ({ ...w, given: [...w.given] })), colonies: run.colonies.map((c) => ({ ...c })), mail: [], news: [], log: run.log.map((l) => ({ ...l, bought: [...l.bought] })),
})
/** A run that could be true: what the player has seen, and new dice for everything else. */
export function imagine(run: Run, d: Dice): Run {
  const next = copyOf(run), now = run.stop, seen = run.setup.systems.filter((_, i) => now >= 2 * i), hidden = run.setup.systems.length - seen.length
  const suns = shuffled(d, SUNS.filter((x) => !seen.some((pair) => pair.some((y) => y.sun === x)))), from = seen.length ? 2 * seen.length : 0
  const holes = seen.flat().some((x) => x.hole) || !hidden ? -1 : run.start === 'first' ? 2 * (run.setup.systems.length - 1) + Math.floor(d() * 2) : Math.max(2, from) + Math.floor(d() * (2 * run.setup.systems.length - Math.max(2, from)))
  const roll = (w: World, sun: Sun, rock: boolean): World => ({ ...w, rock, flaws: TRAITS.map((_, t) => rock || (sure(sun, t) ?? d() < N.flawChance)), look: shuffled(d, [0, 1, 2, 3, 4]) })
  const rocks = (): [boolean, boolean] => { const rock = d() < N.rockChance, left = d() < 0.5; return [rock && left, rock && !left] }
  const inner = (x: System): System => { const r = rocks(); return { ...x, worlds: [x.worlds[0], roll(x.worlds[1], x.sun, r[0]), roll(x.worlds[2], x.sun, r[1])], inner: [between(d, N.flight.world[0], N.flight.world[1]), between(d, N.flight.world[0], N.flight.world[1])] } }
  next.setup = { ...run.setup, systems: run.setup.systems.map((pair, i): [System, System] => {
    if (now > 2 * i) return pair // the sun where you are, or one behind you
    if (now === 2 * i) return pair.map(inner) as [System, System] // you see its first worlds from here
    const r = rocks()
    return pair.map((x, k) => { const sun = suns.pop()!, hole = 2 * i + k === holes; return inner({ ...x, sun, hole, turns: hole ? N.flight.hole : between(d, N.flight.sun[0], N.flight.sun[1]), worlds: [roll(x.worlds[0], sun, r[k]), x.worlds[1], x.worlds[2]] }) }) as [System, System]
  }) }
  // the two worlds ahead: what you have seen of them stays
  const all = ways(run)
  if (all) {
    const i = Math.floor(now / 2), pair = [...next.setup.systems[now % 2 ? (now - 1) / 2 : i]] as [System, System], fresh = all.map((w, side): World => {
      const traits = known(run, w), open = w.world.look.filter((t) => traits[t] !== null), offer = run.ahead[side]
      for (;;) {
        const world = { ...w.world, flaws: traits.map((x) => x ?? d() < N.flawChance), look: [...open, ...shuffled(d, w.world.look.filter((t) => traits[t] === null))] }
        if (!offer || fits(offer, world, w.sun, now + 1)) return world
      }
    })
    if (now % 2 === 0) for (const k of [0, 1]) pair[k] = { ...pair[k], worlds: [fresh[k], pair[k].worlds[1], pair[k].worlds[2]] }
    else { const k = run.picks[(now - 1) / 2]; pair[k] = { ...pair[k], worlds: [pair[k].worlds[0], fresh[0], fresh[1]] } }
    next.setup.systems = next.setup.systems.map((x, k) => (k === (now % 2 ? (now - 1) / 2 : i) ? pair : x))
  }
  const passed = Math.min(run.pile.length, Math.max(0, now - 1)) // the offers that you flew past lie at the bottom, and you know them
  next.pile = [...shuffled(d, run.pile.slice(0, run.pile.length - passed)), ...run.pile.slice(run.pile.length - passed)]
  return next
}

/** futures: how many it plays through for each answer. perfect: it knows everything that is hidden. base: whose habits it has. */
export interface Search { futures: number; perfect?: boolean; base?: Plan }
/** What it tries to get: stars, and a little for being near the next one. */
const aimAt = (run: Run) => stars(run) + 0.5 * score(run)
/** Other ways to weigh things. */
const STYLES: Partial<Plan>[] = [{ weight: love('class') }, { weight: love('worlds') }, { weight: love('ship') }, { weight: { class: 1, worlds: 1, ship: 0.2 } }, { weight: { class: 1, worlds: 0.2, ship: 1 } }, { unit: PLAN.unit * 2 }, { unit: PLAN.unit / 2 }, { know: PLAN.know * 2 }, { know: PLAN.know / 2 }, { bold: 0.2 }, { ask: 'ready' }, { send: 'always' }]
/** Play a whole run, and look far ahead whenever there is something to decide. */
export function search(run: Run, d: Dice, { futures, perfect, base = PLAN }: Search): Run {
  let plan = base
  while (!run.over) {
    const s = look(run), landing = run.turn + lengthOf(s.legs[0], s.tech.quick)
    const learn = N.tree.some((x) => !improvement(run, x).problem), rooms = !run.jobs.length && run.stores.materials + s.sealed * N.container + s.units >= N.module - s.tech.tools
    if (!s.landed && !learn && !rooms && !run.colonies.some((c) => { const a = ask(run, c); return !a.problem && (!a.hurried || a.arrives === landing) })) { playTurn(run, plan); continue }
    const worlds = Array.from({ length: futures }, () => (perfect ? run : imagine(run, d)))
    type Try = { plan: Plan; once: Once; sum: number; n: number }
    const play = (t: Try, upto: number) => { for (; t.n < upto; t.n++) { const copy = copyOf(worlds[t.n]); playTurn(copy, t.plan, t.once); t.sum += aimAt(playRun(copy, t.plan)) } return t.sum / t.n }
    let best: Try = { plan, once: {}, sum: 0, n: 0 }
    play(best, futures)
    /** Several answers at once: all of them see the first futures, and only the good ones the rest. */
    const race = (list: Omit<Try, 'sum' | 'n'>[]) => {
      let all: Try[] = list.map((x) => ({ ...x, sum: 0, n: 0 }))
      for (let n = Math.min(2, futures); all.length; n = Math.min(futures, 2 * n)) {
        for (const x of all) play(x, n)
        all.sort((a, b) => b.sum / b.n - a.sum / a.n)
        if (n >= futures) break
        all = all.slice(0, Math.max(2, Math.ceil(all.length / 2)))
      }
      if (all.length && all[0].sum / all[0].n > best.sum / best.n + 0.02) best = all[0]
    }
    for (const group of groups(run, s, base)) race(group(best.plan, best.once))
    plan = best.plan
    playTurn(run, plan, best.once)
  }
  return run
}
/** What it asks itself, one question after the other. Each one starts from the best answers to those before. */
function groups(run: Run, s: Ship, base: Plan): ((plan: Plan, once: Once) => { plan: Plan; once: Once }[])[] {
  const out: ReturnType<typeof groups> = [], open = N.tree.filter((x) => ['open', 'later'].includes(improvement(run, x).state) && !base.never.includes(x.key))
  if (s.landed) out.push((plan, once) => [plan, ...STYLES.map((x) => ({ ...base, ...x, aim: plan.aim }))].slice(1).map((p) => ({ plan: p, once })))
  if (open.length && togo(s) > 2) out.push((plan, once) => [...open.map((x) => ({ plan: { ...plan, aim: [x.key] }, once })), ...(plan.aim.length ? [{ plan: { ...plan, aim: [] }, once }] : [])], (plan, once) => [{ plan, once: { ...once, learn: null } }])
  if (s.landed && run.offer && !run.answer) out.push((plan, once) => (['yes', 'no'] as const).flatMap((offer) => (run.stop ? [0, 1, 2] : [0]).map((alive) => ({ plan, once: { ...once, offer, alive } }))))
  else if (s.landed && run.stop) out.push((plan, once) => [0, 1, 2].map((alive) => ({ plan, once: { ...once, alive } })))
  if (s.landed && run.stop < N.worlds) out.push((plan, once) => ([0, 1] as const).map((route) => ({ plan, once: { ...once, route } })))
  if (s.may) out.push((plan, once) => [...(['container', 'hold', 'no'] as const).map((send) => ({ plan, once: { ...once, send, help: undefined } })), ...run.colonies.flatMap((c, i) => (c.state === 'struggling' && !c.sent?.hurried ? [{ plan, once: { ...once, send: undefined, help: i + 1 } }] : []))])
  const asks = run.colonies.flatMap((c, i) => (ask(run, c).problem ? [] : [i + 1]))
  if (asks.length) out.push((plan, once) => asks.flatMap((id) => [{ plan, once: { ...once, ask: [...(once.ask ?? []), id] } }, { plan, once: { ...once, wait: [...(once.wait ?? []), id] } }]))
  if (!run.jobs.length) out.push((plan, once) => [null, ...BUILDABLE.filter((m) => !(m === 'telescope' && s.scope) && !(m === 'workshop' && s.shop))].map((build) => ({ plan, once: { ...once, build } })))
  return out
}
