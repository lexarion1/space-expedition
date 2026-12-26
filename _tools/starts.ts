/* Three ships, a fourth order and an Ostara that works for the orders that are open: is every start fair, and is it a new game each time?
 *
 * OLD: it plays the race that stage 2 was until 2026-12-26, and the program in ../game/ no longer has it. To run it, take the last version with the race:
 *   git worktree add ../space-expedition-race 88e0011 && node ../space-expedition-race/_tools/starts.ts
 *
 *   node _tools/starts.ts                who wins, for each ship, each set of orders and each start. 40 seconds
 *   node _tools/starts.ts --stars        the same, and what it is worth to aim at one, two or three stars
 *   node _tools/starts.ts --first        a first campaign: the known ship, and no heavy world
 *   node _tools/starts.ts --plans        does a player who knows the ship and the orders do better than one with a single plan for all starts? 50 seconds
 *
 * It plays the rules and the simulated player of the game, from ../game/, and changes neither. The starts are the table in
 * ../builds/02_near-zone/rules.md of that version. Try another table or another number there, then run "npm run numbers" in ../game/ and this again.
 *
 * Two players, and every number twice, with other dice (runs from 0 and from 90000):
 *   skilled   for each start it plays the 4 best of 162 or 243 plans. They were found in other runs than the ones that count
 *   beginner  has one of six plans, whatever the start is
 * What was learned is in research/starts-check.md.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { PLAN, playTurn } from '../game/play/player.ts'
import { N } from '../game/src/rules/numbers.ts'
import { containersOf, newRun, ordersClosed } from '../game/src/rules/run.ts'
import { makeSetup, type Setup } from '../game/src/rules/world.ts'

type Sum = Record<string, number>
interface Job { at: string; plan: any; from: number; games: number }

if (!isMainThread) play()
else await main()

/** One thread: play jobs, send back averages. */
function play() {
  const { first } = workerData
  parentPort!.on('message', ({ i, job }: { i: number; job: Job }) => {
    const s: Sum = {}, add = (k: string, x: number) => { s[k] = (s[k] ?? 0) + x / job.games }, [ship, ...orders] = job.at.split(' ')
    for (let seed = job.from; seed < job.from + job.games; seed++) {
      const start = first ? 'first' : 'full', run = newRun(seed, start, { ...makeSetup(seed, start), ship, orders } as Setup); let closed = 0
      while (!run.over) { if (!closed && ordersClosed(run)) closed = run.turn; playTurn(run, { ...PLAN, ...job.plan }) }
      const you = containersOf(run, 'you'), ostara = containersOf(run, 'ostara')
      add('win', Number(run.over === 'time' && you > ostara)); add('you', you); add('ostara', ostara); add('lost', Number(run.over === 'lost')); add('hungry', run.hungry); add('closed', closed || N.last)
      for (const o of run.orders) add(`${o.kind} won`, Number(o.decided?.winner === 'you'))
    }
    parentPort!.postMessage({ i, sum: s })
  })
}

async function main() {
  const has = (x: string) => process.argv.includes(x), first = has('--first')
  const starts = first ? ['known colony build grow', 'known colony grow build'] : N.starts.map((s) => [s.ship, ...s.orders].join(' '))

  const team = Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 2)) }, () => new Worker(new URL(import.meta.url), { workerData: { first } }))
  const work = (jobs: Job[]) => new Promise<Sum[]>((ok, bad) => {
    const out: Sum[] = []; let next = 0, left = jobs.length
    for (const w of team) {
      const give = () => { if (next < jobs.length) w.postMessage({ i: next, job: jobs[next++] }) }
      w.removeAllListeners(); w.on('error', bad); w.on('message', ({ i, sum }) => { out[i] = sum; if (--left) give(); else ok(out) }); give(); give()
    }
  })
  const mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length, pc = (x: number) => Math.round(100 * x), lead = (s: Sum) => s.you - s.ostara, all = starts.map((_, i) => i)
  const shipOf = (s: string) => s.split(' ')[0], ordersOf = (s: string) => s.split(' ').slice(1)

  if (has('--plans')) await plans(); else await fair()
  for (const w of team) void w.terminate()

  async function fair() {
    const some = (at: string) => { const [x, y, z] = ordersOf(at), grow = at.includes('grow'), out: any[] = []
      for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) for (const c of [1, 2, 3]) for (const open of ['farm', 'reactor', 'hull']) for (const v of [{ keep: 5, greed: 2 }, { keep: 3, leak: 4 }, ...(grow ? [{ keep: 5, growFirst: true }] : [])]) out.push({ want: { colony: 1, build: 2, grow: 2, heavy: 1, [x]: a, [y]: b, [z]: c }, leak: 2, greed: 0, lead: 'life', open, ...v })
      return out }
    // choose: 10 runs for every plan, then 24 more for the best 70 and for the best plan of every set of goals
    const goals = (p: any) => JSON.stringify(p.want), rank = (lists: any[][], s: Sum[]) => { let k = 0; return lists.map((l) => l.map((p) => ({ p, v: lead(s[k++]) })).sort((x, y) => y.v - x.v).map((x) => x.p)) }
    const jobs = (lists: any[][], from: number, games: number) => starts.flatMap((at, i) => lists[i].map((plan) => ({ at, plan, from, games })))
    let lists = starts.map(some)
    lists = rank(lists, await work(jobs(lists, 500000, 10))).map((l) => l.filter((p, i) => i < 70 || l.findIndex((q) => goals(q) === goals(p)) === i))
    lists = rank(lists, await work(jobs(lists, 500010, 24)))
    // count
    const list: Job[] = [], key = new Map<string, number[]>(), add = (k: string, j: Job) => { key.set(k, [...(key.get(k) ?? []), list.length]); list.push(j) }
    const SIX = [[1, 3, 2, 1], [1, 2, 2, 2], [1, 2, 3, 1], [2, 3, 2, 2], [1, 2, 1, 1], [2, 2, 2, 3]].map(([colony, build, grow, heavy]) => ({ want: { colony, build, grow, heavy }, lead: 'life', leak: 2, keep: 5 }))
    starts.forEach((at, i) => {
      for (const from of [0, 90000]) { lists[i].slice(0, 4).forEach((plan, j) => add(`skilled${from} ${i}`, { at, plan, from: from + 100 * j, games: 100 })); SIX.forEach((plan, j) => add(`beginner${from} ${i}`, { at, plan, from: from + 60 * j, games: 60 })) }
      for (const offers of ['always', 'never']) lists[i].slice(0, 4).forEach((plan, j) => add(`${offers} ${i}`, { at, plan: { ...plan, offers }, from: 100 * j, games: 100 }))
      if (has('--stars')) for (const k of ordersOf(at)) for (const g of [1, 2, 3]) lists[i].filter((p) => p.want[k] === g).slice(0, 2).forEach((plan, j) => add(`${k}${g} ${i}`, { at, plan, from: 30000 + 100 * j, games: 100 }))
    })
    const r = await work(list), get = (k: string, is = all) => is.flatMap((i) => (key.get(`${k} ${i}`) ?? []).map((x) => r[x])), win = (k: string, is: number[]) => pc(mean(get(k, is).map((x) => x.win)))
    const row = (is: number[]) => { const a = [win('skilled0', is), win('skilled90000', is)], b = [win('beginner0', is), win('beginner90000', is)]; return { 'skilled wins %': a.join(' / '), 'beginner wins %': b.join(' / '), 'half way': Math.round(mean([...a, ...b])), 'skilled, always yes to offers': win('always', is), 'always no': win('never', is) } }
    const table: Record<string, unknown> = { 'every start': row(all) }
    for (const s of new Set(starts.map(shipOf))) table[`${s} ship`] = row(all.filter((i) => shipOf(starts[i]) === s))
    for (const o of new Set(starts.map((s) => ordersOf(s).join(', ')))) table[o] = row(all.filter((i) => ordersOf(starts[i]).join(', ') === o))
    if (starts.length > 2) starts.forEach((s, i) => (table[s] = row([i])))
    console.log(`${first ? 'First campaign' : 'Full delay'}. The third order comes later than the other two`); console.table(table)
    const won = (l: Sum[]) => ['colony', 'build', 'grow', 'heavy'].map((k) => { const q = l.filter((x) => `${k} won` in x); return q.length ? `${k} ${pc(mean(q.map((x) => x[`${k} won`])))}%` : '' }).filter(Boolean).join(', ')
    if (starts.length > 2) for (const s of new Set(starts.map(shipOf))) { const is = all.filter((i) => shipOf(starts[i]) === s); console.log(`${s} ship, skilled: orders won ${won([...get('skilled0', is), ...get('skilled90000', is)])}`) }
    for (const who of ['skilled', 'beginner']) { const l = [...get(`${who}0`), ...get(`${who}90000`)]; console.log(`${who}: orders won ${won(l)}`, `| containers ${mean(l.map((x) => x.you)).toFixed(1)} to ${mean(l.map((x) => x.ostara)).toFixed(1)}, hungry turns ${mean(l.map((x) => x.hungry)).toFixed(2)}, ships lost ${(100 * mean(l.map((x) => x.lost))).toFixed(2)}%, last order closed on turn ${mean(l.map((x) => x.closed)).toFixed(0)}`) }
    if (has('--stars')) for (const k of ['colony', 'build', 'grow', 'heavy']) if (starts.some((x) => x.includes(k))) console.log(`${k}: the order is yours when you aim at 1 / 2 / 3 stars, in %:`, [1, 2, 3].map((g) => pc(mean(get(`${k}${g}`).map((x) => x[`${k} won`])))).join(' / '))
    if (has('--stars')) { console.log('Containers you earn when you aim at 1 / 2 / 3 stars, in % of the best aim:')
      for (const o of new Set(starts.map((s) => ordersOf(s).join(', ')))) { const is = all.filter((i) => ordersOf(starts[i]).join(', ') === o); console.log('  ', o.padEnd(22), o.split(', ').map((k) => { const v = [1, 2, 3].map((g) => mean(get(`${k}${g}`, is).map((x) => x.you))); return `${k} ${v.map((x) => pc(x / Math.max(...v))).join(' / ')}` }).join('   ')) } }
  }

  /** What a player knows when it makes its plan: everything, only the orders, only the ship, nothing. */
  async function plans() {
    const some: any[] = []
    for (const colony of [1, 2]) for (const build of [1, 2, 3]) for (const grow of [1, 2, 3]) for (const heavy of [1, 2, 3]) for (const open of ['farm', 'reactor', 'hull']) for (const v of [{ keep: 5, greed: 0 }, { keep: 3, leak: 4, greed: 0 }, { keep: 5, growFirst: true, greed: 0 }]) some.push({ want: { colony, build, grow, heavy }, leak: 2, lead: 'life', open, ...v })
    const s = await work(starts.flatMap((at) => some.map((plan) => ({ at, plan, from: 600000, games: 10 })))), at = (c: number, p: number) => lead(s[c * some.length + p])
    const LOOKS: Record<string, (x: string) => string> = { 'the ship and the orders': (x) => x, 'only the orders': (x) => ordersOf(x).join(), 'only the ship': shipOf, nothing: () => '' }
    const groups = Object.entries(LOOKS).flatMap(([look, f]) => [...new Set(starts.map(f))].map((g) => ({ look, is: all.filter((i) => f(starts[i]) === g) })))
    const tops = groups.map((g) => some.map((_, p) => p).sort((x, y) => g.is.reduce((n, c) => n + at(c, y) - at(c, x), 0)).slice(0, 16)), need = new Map<string, number>(), list: Job[] = []
    groups.forEach((g, k) => g.is.forEach((c) => tops[k].forEach((p) => { if (!need.has(`${c} ${p}`)) { need.set(`${c} ${p}`, list.length); list.push({ at: starts[c], plan: some[p], from: 620000, games: 80 }) } })))
    const t = await work(list), best = groups.map((g, k) => tops[k].map((p) => ({ p, v: g.is.reduce((n, c) => n + lead(t[need.get(`${c} ${p}`)!]), 0) })).sort((x, y) => y.v - x.v)[0].p)
    const last = groups.flatMap((g, k) => g.is.flatMap((c) => [0, 90000].map((from) => ({ look: g.look, at: starts[c], plan: some[best[k]], from, games: 300 })))), r = await work(last), table: Record<string, unknown> = {}
    for (const look of Object.keys(LOOKS)) { const f = (k: (x: Sum) => number, d: number) => mean(r.filter((_, i) => last[i].look === look && last[i].from === d).map(k)); table[`it knows ${look}`] = { 'wins %': [0, 90000].map((d) => (100 * f((x) => x.win, d)).toFixed(0)).join(' / '), 'containers ahead of Ostara': [0, 90000].map((d) => f(lead, d).toFixed(1)).join(' / ') } }
    console.table(table); console.log(`${new Set(groups.map((g, k) => (g.look === 'the ship and the orders' ? JSON.stringify(some[best[k]]) : '')).filter(Boolean)).size} different best plans for ${starts.length} starts`)
  }
}
