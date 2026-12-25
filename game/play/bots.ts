/* Thousands of runs without a screen: is every order still a choice?
 *
 *   node play/bots.ts                    the tables below, with 200 runs for each plan
 *   node play/bots.ts --games 400 --from 50000    more runs, other dice
 *   node play/bots.ts --first            with the start for a first campaign
 *   node play/bots.ts --try rivalHexEvery=6    another number, without editing the design (names: src/rules/numbers.json)
 *   node play/bots.ts --short            only the best plans, to compare rules quickly
 *   node play/bots.ts --log 7            read one run, turn by turn
 *
 * Every plan first looks for the habits that suit it, in other runs. What was learned is in research/near-zone-check.md.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { N } from '../src/rules/numbers.ts'
import { containersOf, newRun, type Kind, type Start } from '../src/rules/run.ts'
import { PLAN, playRun, type Plan } from './player.ts'

const KINDS: Kind[] = ['colony', 'build', 'grow', 'heavy']
type Job = { plan: Plan; from: number; games: number; start: Start }
type Sum = Record<string, number>

function measure({ plan, from, games, start }: Job): Sum {
  const sum: Sum = {}
  const add = (k: string, n: number) => { sum[k] = (sum[k] ?? 0) + n / games }
  for (let seed = from; seed < from + games; seed++) {
    const run = playRun(newRun(seed, start), plan), you = containersOf(run, 'you'), ostara = containersOf(run, 'ostara')
    add('you', you); add('ostara', ostara); add('wins', Number(you > ostara)); add('even', Number(you === ostara)); add('lost', Number(run.over === 'lost'))
    add('hungry', run.hungry); add('dark', run.log.filter((l) => l.dark).length); add('crews', run.crews); add('hull', run.hexes.length)
    for (const o of run.orders) {
      add(`${o.kind} asked`, 1)
      const mine = o.claims.find((c) => c.who === 'you'), theirs = o.claims.find((c) => c.who === 'ostara')
      add(`${o.kind} sent`, Number(!!mine)); add(`${o.kind} won`, Number(o.decided?.winner === 'you')); add(`${o.kind} first`, Number(o.first?.who === 'you'))
      add(`${o.kind} theirs`, Number(!!theirs)); add('late', Number(!!theirs && (!mine || mine.sent >= theirs.arrives + 2)))
    }
  }
  return sum
}

const args = process.argv.slice(2)
for (const x of args.filter((a) => /^\w+=/.test(a))) {
  const [name, value] = x.split('=')
  if (typeof (N as never)[name] !== 'number') throw new Error(`no number ${name}`)
  Object.assign(N, { [name]: Number(value) })
}
if (!isMainThread) parentPort!.postMessage((workerData as Job[]).map(measure))
else {
  const num = (name: string, or: number) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or)
  const kinds = args.includes('--first') ? KINDS.slice(0, 3) : KINDS // a first campaign has no heavy world
  const games = num('--games', 200), from = num('--from', 0), start: Start = args.includes('--first') ? 'first' : 'full'
  if (args.includes('--log')) {
    const run = playRun(newRun(num('--log', 0), start), PLAN)
    console.log(run.commands.join('\n'))
    console.table(run.log)
    console.log(run.orders.map((o) => JSON.stringify(o)).join('\n'), containersOf(run, 'you'), containersOf(run, 'ostara'))
  } else {
    const pool = async (jobs: Job[]): Promise<Sum[]> => {
      const n = Math.max(1, Math.min(8, availableParallelism() - 3)), parts = Array.from({ length: n }, (_, i) => jobs.filter((_, k) => k % n === i))
      const done = await Promise.all(parts.map((part) => new Promise<Sum[]>((ok, bad) => new Worker(new URL(import.meta.url), { workerData: part, argv: args }).once('message', ok).once('error', bad))))
      return jobs.map((_, k) => done[k % n][Math.floor(k / n)])
    }
    const HABITS = (['life', 'goal'] as const).flatMap((lead) => [2, 4, 7].flatMap((leak) => [5, 7].map((keep) => ({ lead, leak, keep }))))
    const tune = async (plans: Plan[]) => {
      const tries = await pool(plans.flatMap((p) => HABITS.map((h) => ({ plan: { ...p, ...h }, from: from + 500000, games: 48, start }))))
      const best = plans.map((p, i) => ({ ...p, ...HABITS[HABITS.map((_, j) => tries[i * HABITS.length + j].you).reduce((b, x, j, a) => (x > a[b] ? j : b), 0)] }))
      return { plans: best, sums: await pool(best.map((plan) => ({ plan, from, games, start }))) }
    }
    const grades = [1, 2, 3], plans: Plan[] = []
    for (const colony of grades) for (const build of grades) for (const grow of grades) for (const heavy of kinds.length > 3 ? grades : [1]) for (const greed of args.includes('--short') ? [0] : kinds.length > 3 ? [0, 2] : [0, 2, 3]) if (!args.includes('--short') || colony < 3 && build > 1) plans.push({ ...PLAN, want: { colony, build, grow, heavy }, greed })
    const { plans: tuned, sums } = await tune(plans)
    const order = sums.map((_, i) => i).sort((a, b) => sums[b].you - sums[a].you), top = sums[order[0]].you
    const best = (test: (p: Plan) => boolean) => Math.max(...sums.filter((_, i) => test(tuned[i])).map((s) => s.you))
    const share = (test: (p: Plan) => boolean) => `${Math.round((100 * best(test)) / top)}%`
    console.log(`${games} runs for each plan, ${start === 'full' ? 'full delay' : 'first campaign'}, from ${from}. What a run earns in % of the best plan (${top.toFixed(2)} containers)\n`)
    console.table(Object.fromEntries(kinds.map((k) => [k, { valid: share((p) => p.want[k] === 1), good: share((p) => p.want[k] === 2), perfect: share((p) => p.want[k] === 3) }])))
    console.table({ 'keep a claim back': { 'send at once': share((p) => p.greed === 0), 'until first pays 2': share((p) => p.greed === 2), ...(kinds.length > 3 ? {} : { 'until first pays 3': share((p) => p.greed === 3) }) } })
    const round = (x = 0) => Math.round(x * 100) / 100
    const styles = ['wise', 'always', 'never'] as const, five = order.slice(0, 5).map((i) => tuned[i])
    const answers = await pool(styles.flatMap((offers) => five.map((p) => ({ plan: { ...p, offers }, from, games, start }))))
    const mean = (k: number, x: string) => Math.round((100 * answers.slice(5 * k, 5 * k + 5).reduce((n, s) => n + s[x], 0)) / 5) / 100
    console.log('Offers: the five best plans, with three ways to answer. If "always" is as good as "wise", an offer is no question')
    console.table(Object.fromEntries(styles.map((x, k) => [x, { you: mean(k, 'you'), ostara: mean(k, 'ostara'), 'beats it': mean(k, 'wins') }])))
    console.log('The five best plans')
    console.table(order.slice(0, 5).map((i) => ({ plan: kinds.map((k) => tuned[i].want[k]).join(''), greed: tuned[i].greed, habits: `${tuned[i].lead} ${tuned[i].leak} ${tuned[i].keep}`, you: round(sums[i].you), ostara: round(sums[i].ostara), 'beats it': round(sums[i].wins), even: round(sums[i].even), hungry: round(sums[i].hungry), dark: round(sums[i].dark), lost: round(sums[i].lost), 'news first': round(sums[i].late), hull: round(sums[i].hull), crews: round(sums[i].crews) })))
    console.log('The best plan. asked: how often a run has this order. The rest is for the runs that have it')
    console.table(Object.fromEntries(kinds.map((k) => { const s = sums[order[0]], asked = s[`${k} asked`]; return [k, { asked: round(asked), ...Object.fromEntries(['sent', 'won', 'first', 'theirs'].map((x) => [x, round(s[`${k} ${x}`] / asked)])) }] })))
  }
}
