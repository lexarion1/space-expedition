/** A simulated player for the rules of stage 2. It sees only the view, like a person, and follows one plan all the way. */
import { N, type Module } from '../src/rules/numbers.ts'
import { act, nextStop, price, STORES, touches, type Kind, type Run, type Store } from '../src/rules/run.ts'
import { view, type Glimpse, type View } from '../src/rules/view.ts'
import type { Offer } from '../src/rules/world.ts'

export interface Plan {
  want: Record<Kind, number> // the lowest grade it sends while nobody was first
  greed: number // it keeps a claim back until being first pays this much
  lead: 'life' | 'goal' // what gets materials first: farms and reactors, or the order
  leak: number // how much food and energy it is ready to lose each turn
  keep: number // crews that stay aboard when it leaves people
  offers: 'wise' | 'always' | 'never' // wise: one short rule for each offer
  open?: Module | 'hull' // its first building, whatever it needs
  growFirst?: boolean // it leaves nobody behind before its claim for "Grow" is sent
}
export const PLAN: Plan = { want: { colony: 1, build: 2, grow: 2, heavy: 1 }, greed: 0, lead: 'life', leak: 3, keep: 6, offers: 'wise' }

const AROUND = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
const gradeOfWorld = (flaws: number) => Math.max(0, N.colonyFlaws + 1 - flaws)

/** The lowest grade it sends. After a bet only speed counts for that order. */
const wants = (v: View, plan: Plan, kind: Kind) => (v.bet?.kind === kind && v.bet.won === null ? 1 : plan.want[kind])

const openOrder = (v: View, k: Kind) => v.orders.find((o) => o.kind === k && !o.mine && !o.result && v.turn + v.travel <= (o.ends ?? v.last))
/** It waits with leaving people, because "Grow" is still to be claimed. */
const waits = (v: View, plan: Plan, kind: Kind) => { const g = openOrder(v, 'grow'), o = openOrder(v, kind); return !!plan.growFirst && !!g && !!o && v.turn + 7 < Math.min(o.lastToSend, g.lastToSend) }
/** How many people it leaves on a heavy world, or 0. */
function heavies(v: View, plan: Plan): number {
  const o = openOrder(v, 'heavy')
  if (!o || waits(v, plan, 'heavy')) return 0
  const late = v.turn + 5 > o.lastToSend
  for (let g = Math.max(o.first && !late ? 2 : 1, wants(v, plan, 'heavy')); g > 0; g--) {
    if (v.crews - N.heavyFor[g - 1] >= (late ? Math.min(plan.keep, 5) : plan.keep)) return g > o.now ? N.heavyFor[g - 1] : 0
    if (!late) return 0
  }
  return 0
}
/** Crews are missing for a heavy world. */
const needs = (v: View, plan: Plan) => !!openOrder(v, 'heavy') && !openOrder(v, 'heavy')!.now && v.crews < plan.keep + N.heavyFor[Math.max(0, wants(v, plan, 'heavy') - 1)]
/** Would it take this offer? The rules are from research/world-offers-check.md. at: the turn on which it stands there. */
function takes(v: View, plan: Plan, offer: Offer, at = v.turn): boolean {
  if (plan.offers !== 'wise') return plan.offers === 'always'
  const order = (k: Kind) => v.orders.find((o) => o.kind === k), done = (k: Kind) => (!order(k) && v.orders.length === 3) || !!order(k)?.mine || !!order(k)?.result || at > (order(k)?.lastToSend ?? N.last)
  const missing = done('grow') ? Infinity : (N.crewsFor.find((n) => n > v.crews) ?? Infinity) - v.crews, bet = v.stop?.offer?.order
  switch (offer) {
    case 'freighter': return (v.beds > v.crews && missing <= 4) || needs(v, plan)
    case 'sleepers': return missing <= N.offers.sleepers.crews || needs(v, plan)
    case 'bet': return at <= 9 || (!!bet && !order(bet)!.problem)
    case 'mine': return v.beds - v.crews <= 4
    case 'valley': return v.hexes.length > 15
    case 'village': return !!order('build')?.theirs || at > 21
    case 'settlers': return !(order('colony') ?? order('heavy'))?.mine || at > 20
  }
}

/** Would it send this claim now? */
function sends(v: View, plan: Plan, kind: Kind, grade: number): boolean {
  const o = v.orders.find((x) => x.kind === kind)
  if (!o || o.mine || o.result || !grade || v.turn + v.travel > (o.ends ?? v.last)) return false
  if (o.first) return grade > 1 || v.turn >= o.lastToSend // Ostara was first: only a better claim helps
  if (v.turn >= o.lastToSend) return true
  if (kind !== 'colony' && kind !== 'heavy' && grade < wants(v, plan, kind)) return false
  return o.bonus >= Math.min(plan.greed, grade > 1 ? 9 : N.first) || v.bet?.kind === kind
}

/** Would it leave people here? */
function settles(v: View, plan: Plan, flaws: number): boolean {
  const o = v.orders.find((x) => x.kind === 'colony'), grade = gradeOfWorld(flaws)
  if (!o || o.mine || o.result || v.crews - N.colonyCrews < plan.keep || v.turn + v.travel > (o.ends ?? v.last)) return false
  if (grade <= o.now || waits(v, plan, 'colony')) return false
  return o.first ? grade > 1 || v.turn + 5 > o.lastToSend : grade >= wants(v, plan, 'colony')
}

/** What an offer that it would take is worth, in loads: a perfect colony is worth 12. */
const LIKES = 3
function worth(v: View, plan: Plan, w: Glimpse): number {
  const hidden = w.traits.flatMap((x, i) => (x === null ? [i] : []))
  let sum = 0
  for (let bits = 0; bits < 1 << hidden.length; bits++) {
    const flaws = w.traits.map((x, i) => x ?? !!((bits >> hidden.indexOf(i)) & 1))
    const bad = flaws.filter((x, i) => x && i > 0).length
    const people = flaws[4] ? heavies(v, plan) : 0
    sum += Math.max(settles(v, plan, bad) ? 4 * gradeOfWorld(bad) : 0, 4 * N.heavyFor.filter((x) => people >= x).length) + flaws.filter(Boolean).length
  }
  return sum / (1 << hidden.length) + (w.offer && takes(v, plan, w.offer, v.stop!.next!.turn) ? LIKES : 0)
}

interface Flow { farm: number; reactor: number; workshop: number; food: number; energy: number; idle: number }
/** How it would spread its crews over this ship, and what comes out each turn. */
function spread(v: View, ship: Record<string, number>, hull: number, gap: number): Flow {
  const use = { farm: 0, reactor: 0, workshop: 0 }, always = ship.homes + ship.antenna + ship.telescope + Math.ceil(hull / N.perEngine)
  const flow = () => ({ food: use.farm * N.farm - v.crews, energy: use.reactor * N.reactor - always - use.farm - use.workshop })
  const best = Math.min(v.crews, ship.farm + ship.reactor)
  const saving = !v.stop && v.stores.energy + (Math.max(0, best - ship.farm) * N.reactor - always - ship.farm - ship.workshop) * gap < 0
  for (let left = v.crews; left > 0; left--) {
    const f = flow()
    if (f.food < 0 && use.farm < ship.farm && (f.food <= f.energy || use.reactor >= ship.reactor)) use.farm++
    else if (f.energy < 0 && use.reactor < ship.reactor) use.reactor++
    else if (!saving && use.workshop < Math.min(1, ship.workshop)) use.workshop++
    else break
  }
  return { ...use, ...flow(), idle: v.crews - use.farm - use.reactor - use.workshop }
}
const shipOf = (v: View, planned = false) => {
  const ship: Record<string, number> = { homes: 0, farm: 0, reactor: 0, workshop: 0, lab: 0, antenna: 0, telescope: 0 }
  for (const h of v.hexes) if (h.module) ship[h.module]++
  if (planned) for (const j of [...v.hexes.flatMap((h) => (h.job ? [h.job] : [])), ...(v.extra ? [v.extra] : [])]) if (j.what !== 'hull') ship[j.what]++
  return ship
}

/** The best hex for a module: it costs no beds, and does not use up a quiet place for something loud. */
export function bestPlace(run: Run, what: Module | 'hull'): string | null {
  const inside = run.hexes.filter((h) => !h.module || h.module === 'lab').filter((h) => typeof price(run, h.q, h.r, what) !== 'string')
  const outside = run.hexes.flatMap((h) => AROUND.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))).filter((p) => !run.hexes.some((h) => h.q === p.q && h.r === p.r))
  const near = (p: { q: number; r: number }, ms: string[]) => run.hexes.filter((h) => h.module && ms.includes(h.module) && touches(h, p)).length
  const bad = (p: { q: number; r: number }) => (what === 'reactor' || what === 'workshop' ? near(p, ['homes']) * 5 : what === 'homes' ? near(p, ['reactor', 'workshop']) * 5 : 0) + (what === 'farm' || what === 'hull' ? 0 : 0.1 * Math.abs(p.r))
  const list = what !== 'hull' && inside.length ? inside : outside.filter((p) => typeof price(run, p.q, p.r, what) !== 'string')
  const best = [...list].sort((a, b) => bad(a) - bad(b) || a.q - b.q || a.r - b.r)[0]
  return best ? `${best.q},${best.r}` : null
}

/** Play one turn, up to and including "end". */
export function playTurn(run: Run, plan: Plan): void {
  let v = view(run)
  const see = () => { v = view(run) }
  const answer = () => { if (v.stop?.offer?.asks) { act(run, `offer ${takes(v, plan, v.stop.offer.what) ? 'yes' : 'no'}`); see() } }
  answer()
  const gap = Math.max(1, (nextStop(run) ?? N.last) - v.turn)
  if (v.stop && v.stop.number > 1) {
    const people = v.stop.world.traits[4] ? heavies(v, plan) : 0, colony = settles(v, plan, v.stop.flaws) ? gradeOfWorld(v.stop.flaws) : 0
    if (people && N.heavyFor.filter((x) => people >= x).length >= colony) { act(run, `leave ${people}`); see() }
    else if (colony) { act(run, `leave ${N.colonyCrews}`); see() }
  }
  answer() // whoever left people has free beds now
  for (const o of v.orders) { const now = view(run).orders.find((x) => x.kind === o.kind)!; if (!now.problem && sends(v, plan, o.kind, now.now)) act(run, `claim ${o.kind}`) }
  see()
  let flow = spread(v, shipOf(v), v.hexes.length, gap)
  const lack = (k: Store, turns: number) => (k === 'materials' ? 0 : Math.max(0, -flow[k]) * turns - run.stores[k])
  const room = () => v.capacity - run.stores.food - run.stores.energy - run.stores.materials
  while (run.containers && room() >= N.container) {
    const k = lack('food', gap + 2) > 0 || lack('energy', gap + 2) > 0 ? (lack('food', gap + 2) > lack('energy', gap + 2) ? 'food' : 'energy') : 'materials'
    act(run, `open ${k}`)
  }
  const growing = v.orders.some((o) => o.kind === 'grow' && !o.mine && !o.result && v.crews < N.crewsFor[wants(v, plan, 'grow') - 1]) || needs(v, plan)
  if (v.stop) {
    act(run, `focus ${growing ? 'grow' : 'build'}`)
    see()
  }
  const targets = () => {
    const ship = shipOf(v, true), hull = v.hexes.length + (v.extra ? 1 : 0), f = spread(v, ship, hull, gap), leak = Math.min(0, f.food) + Math.min(0, f.energy)
    const life: Module = f.food <= f.energy ? 'farm' : 'reactor', goals: (Module | 'hull')[] = [], out: (Module | 'hull')[] = []
    for (const o of v.orders) {
      if (o.mine || o.result || v.turn + v.travel > (o.ends ?? v.last)) continue
      const goal = Math.max(wants(v, plan, o.kind), o.first ? 2 : 1)
      if (o.kind === 'build' && hull < N.hullFor[goal - 1]) goals.push('hull')
      if (o.kind === 'grow' && N.crewsFor[goal - 1] > ship.homes * N.room) goals.push('homes')
    }
    if (f.idle && leak < -plan.leak) out.push(life)
    const all = plan.lead === 'life' ? [...out, ...goals] : [...goals, ...out]
    if (f.idle && leak < 0) all.push(life)
    if (plan.open && !run.log.some((l) => l.bought.length)) return [plan.open]
    return [...new Set(all)]
  }
  const goalPrice = () => { const what = targets()[0], at = what && bestPlace(run, what), p = at && price(run, ...(at.split(',').map(Number) as [number, number]), what); return p && typeof p !== 'string' ? p.cost : N.module }
  const buy = () => {
    if (run.jobs.length) return
    let kept = 0
    for (const what of targets()) {
      const at = bestPlace(run, what)
      if (!at) continue
      const p = price(run, ...(at.split(',').map(Number) as [number, number]), what)
      if (typeof p === 'string') continue
      if (run.stores.materials >= kept + p.cost) { act(run, `build ${at} ${what}`); return see() }
      kept += p.cost
    }
  }
  setCrews(run, flow)
  if (v.stop) {
    buy()
    while (run.loads && room() > 0) {
      const short = STORES.filter((k) => lack(k, gap) > 0).sort((a, b) => lack(b, gap) - lack(a, gap))
      const spare = STORES.filter((k) => lack(k, gap + 2) > 0).sort((a, b) => lack(b, gap + 2) - lack(a, gap + 2))
      const what = short[0] ?? (run.stores.materials < goalPrice() ? 'materials' : spare[0] ?? 'materials')
      act(run, `load ${what}`)
      if (!run.jobs.length) buy()
    }
    see()
    if (v.stop!.next) {
      const [a, b] = v.stop!.next.worlds.map((w) => worth(v, plan, w))
      act(run, `route ${b > a ? 'right' : 'left'}`)
    }
  } else buy()
  see()
  flow = spread(v, shipOf(v), v.hexes.length, gap)
  setCrews(run, flow)
  answer()
  act(run, 'end')
}

export function setCrews(run: Run, want: { farm: number; reactor: number; workshop: number }): void {
  for (const on of [false, true]) for (const what of ['farm', 'reactor', 'workshop'] as const) for (;;) {
    const here = run.hexes.filter((h) => h.module === what), now = here.filter((h) => h.crew).length
    if (on ? now >= Math.min(want[what], here.length) : now <= want[what]) break
    const h = here.filter((x) => x.crew !== on).sort((a, b) => (Number(b.steady) - Number(a.steady)) * (on ? 1 : -1))[0]
    act(run, `crew ${h.q},${h.r} ${on ? 'on' : 'off'}`)
  }
}

export function playRun(run: Run, plan: Plan): Run {
  while (!run.over) playTurn(run, plan)
  return run
}
