/* Thousands of runs without a screen: is every choice a question, and does no side, and no simple recipe, win?
 *
 *   node play/bots.ts                                    every table for a later campaign (--full), in about half a minute
 *   node play/bots.ts --first                            the same for a first campaign
 *   node play/bots.ts --games 400 --from 50000           more runs, other dice
 *   node play/bots.ts --try stars.class.2=22 thanks=0    other numbers, without editing the design (names: src/rules/numbers.json)
 *   node play/bots.ts --only people                      one part: people, choices, recipes, or only the comparison with the targets
 *   node play/bots.ts --log 7 --who careless             read one run, turn by turn. Without --who it is the balanced planner
 *
 * The players are in player.ts, and what they score is smooth(): stars with linear steps between the thresholds.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { N } from '../src/rules/numbers.ts'
import { newRun, result, type Run, type Start } from '../src/rules/run.ts'
import { view } from '../src/rules/view.ts'
import { dice, OFFERS } from '../src/rules/world.ts'
import { CARELESS, PLAN, PLANS, playRun, playTurn, score, search, SIDES, type Once, type Plan } from './player.ts'

const args = process.argv.slice(2)
const num = (name: string, or: number) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or)
for (const x of args.filter((a) => /^[\w.]+=/.test(a))) {
  const [path, value] = x.split('='), keys = path.split('.'), last = keys.pop()!
  const at = keys.reduce<Record<string, unknown> | undefined>((o, k) => o?.[k] as never, N as never)
  if (!at || typeof at[last] !== 'number' || Number.isNaN(Number(value))) throw new Error(`no number ${path} in src/rules/numbers.json`)
  at[last] = Number(value)
}
const start: Start = args.includes('--first') ? 'first' : 'full', from = num('--from', 0), games = num('--games', 200)

// ------------------------------------------------------------------------------------------------ what the workers do
type Sum = Record<string, number>
type Job = { kind: 'play'; plan: Plan } | { kind: 'search'; futures: number; perfect?: boolean } | { kind: 'choices' } | { kind: 'compare'; plans: Plan[] }
const add = (sum: Sum, key: string, n = 1) => { sum[key] = (sum[key] ?? 0) + n }
const EVEN = 0.01

function measure(run: Run, sum: Sum) {
  const r = result(run), stars = SIDES.reduce((n, s) => n + r[s].stars, 0)
  add(sum, 'runs'); add(sum, 'score', score(run)); add(sum, 'stars', stars); add(sum, `= ${stars}`)
  for (const s of SIDES) add(sum, s, r[s].stars)
  for (const c of run.colonies) add(sum, c.state)
  add(sum, 'children lost', N.children - run.children); add(sum, 'crews', run.crews); add(sum, 'hungry turns', run.hungry)
  add(sum, 'dark turns', run.log.filter((l) => l.dark).length); add(sum, 'ship lost', Number(run.over === 'lost')); add(sum, 'sent home', run.commands.filter((c) => c.startsWith('home')).length)
}
/** Two answers to one question, played on to the end. */
function pair(sum: Sum, key: string, a: number, b: number, right?: 'a' | 'b') {
  add(sum, `${key}|n`); add(sum, `${key}|diff`, a - b); add(sum, `${key}|${Math.abs(a - b) <= EVEN ? 'even' : a > b ? 'a' : 'b'}`)
  if (right) add(sum, `${key}|right`, Number(Math.abs(a - b) <= EVEN || (a > b) === (right === 'a')))
}
/** At every world: what happens if the balanced planner answers one question in each way, and then goes on as before? */
function choices(seed: number, sum: Sum) {
  const run = newRun(seed, start)
  while (!run.over) {
    const v = view(run)
    if (v.stop) {
      const on = (once: Once, plan = PLAN) => { const copy = structuredClone(run); playTurn(copy, plan, once); return score(playRun(copy, plan)) }
      const own = structuredClone(run)
      playTurn(own, PLAN)
      const did = own.commands.slice(run.commands.length), said = (x: string) => did.some((c) => c === x || c.startsWith(`${x} `))
      const { offer, number } = v.stop, w = view(own)
      const can = !offer?.yes || (offer.what === 'garden' && v.stores.materials + v.stop.loads * N.load >= N.offers.garden.materials) // its materials can still be loaded
      if (offer && !offer.answer && can && !offer.no) pair(sum, `offer ${offer.what}`, on({ offer: 'yes' }), on({ offer: 'no' }), said('offer yes') ? 'a' : 'b')
      if (number > 0) {
        // colonies that the planner has just founded here, and older ones that have sent nothing and are not ready
        const fresh = w.colonies.filter((c) => c.stop === number && c.state !== 'dead' && !c.ask.problem && c.ask.hurried), old = v.colonies.filter((c) => c.stop < number && !c.sent && !c.ask.problem && c.ask.hurried)
        for (const c of [...fresh, ...old]) {
          const key = c.stop + N.readyAfter > N.worlds ? 'ask, never ready' : c.stop === number ? 'ask, on the day' : 'ask, one or two worlds later'
          pair(sum, key, on({ ask: [c.id] }), on({}, { ...PLAN, wait: [c.id] }), said(`ask ${c.id}`) ? 'a' : 'b')
        }
        const people = [0, 2, 3, 4].filter((n) => v.crews - n >= N.mustStay), got = people.map((n) => on({ leave: n })), top = Math.max(...got)
        for (const key of ['leave', `leave, ${Math.min(3, v.stop.deadly)}${v.stop.deadly >= 3 ? ' or more' : ''} deadly flaws`]) {
          add(sum, `${key}|n`)
          people.forEach((n, i) => { add(sum, `${key}|${n}`, Number(top - got[i] <= EVEN)); add(sum, `${key}|lost ${n}`, top - got[i]) })
        }
        if (!v.stop.send.given && (!v.stop.send.hold || v.stop.loads * N.load + v.stores[v.home.store] >= N.container)) pair(sum, 'send from the hold', on({ send: 'hold' }), on({ send: 'no' }), said('home hold') ? 'a' : 'b')
        if (!v.stop.send.container) pair(sum, 'send a sealed container', on({ send: 'container' }), on({ send: 'no' }), said('home container') ? 'a' : 'b')
        for (const c of v.colonies.filter((x) => !x.help)) pair(sum, 'send it to a colony', on({ help: [c.id] }), on({}, { ...PLAN, unaided: [c.id] }), said(`help ${c.id}`) ? 'a' : 'b')
      }
      if (v.stop.next) {
        const got = [on({ route: 0 }), on({ route: 1 })], [l, r] = v.stop.next.worlds.map((g) => g.traits.filter((x) => x).length)
        pair(sum, 'left or right', got[0], got[1], said('route right') ? 'b' : 'a')
        add(sum, 'left or right|size', Math.abs(got[0] - got[1]))
        if (l !== r) { add(sum, 'left or right|fewer flaws n'); add(sum, 'left or right|fewer flaws', Number(Math.abs(got[0] - got[1]) <= EVEN || (got[0] > got[1]) === (l < r))) }
      }
    }
    playTurn(run, PLAN)
  }
}
/** Several plans in the same worlds: how good is each, and how often is it the best? */
function compare(plans: Plan[], seed: number, sum: Sum) {
  const got = plans.map((p) => score(playRun(newRun(seed, start), p))), top = Math.max(...got)
  got.forEach((x, i) => { add(sum, `${i}|score`, x); add(sum, `${i}|best`, Number(top - x <= EVEN)) })
  add(sum, 'n')
}
function work(job: Job, seeds: number[]): Sum {
  const sum: Sum = {}
  for (const seed of seeds) {
    if (job.kind === 'play') measure(playRun(newRun(seed, start), job.plan), sum)
    else if (job.kind === 'search') measure(search(newRun(seed, start), dice(seed, 'search'), job), sum)
    else if (job.kind === 'choices') choices(seed, sum)
    else compare(job.plans, seed, sum)
  }
  return sum
}
if (!isMainThread) parentPort!.on('message', ({ job, seeds, id }: { job: Job; seeds: number[]; id: number }) => parentPort!.postMessage({ id, sum: work(job, seeds) }))
else await main()

// ------------------------------------------------------------------------------------------------ the tables
async function main() {
  const who = { ...PLANS, careless: CARELESS } as Record<string, Plan | undefined>
  if (args.includes('--log')) return log(num('--log', 0), args.includes('--who') ? who[args[args.indexOf('--who') + 1]] ?? PLAN : PLAN)
  const team = Array.from({ length: Math.max(1, Math.min(9, availableParallelism() - 3)) }, () => new Worker(new URL(import.meta.url), { argv: args }))
  /** Every job plays its seeds, in small parts, so that no thread waits for the last one. */
  const pool = async (jobs: { job: Job; games: number; part: number }[]): Promise<Sum[]> => {
    const tasks = jobs.flatMap(({ job, games, part }, k) => Array.from({ length: Math.ceil(games / part) }, (_, i) => ({ k, job, seeds: Array.from({ length: Math.min(part, games - i * part) }, (_, j) => from + i * part + j) })))
    const out: Sum[] = jobs.map(() => ({}))
    let next = 0
    await Promise.all(team.map((w) => new Promise<void>((done, bad) => {
      const give = () => { if (next < tasks.length) w.postMessage({ ...tasks[next], id: next++ }); else { w.off('message', take); w.off('error', bad); done() } }
      const take = ({ id, sum }: { id: number; sum: Sum }) => { for (const k in sum) add(out[tasks[id].k], k, sum[k]); give() }
      w.on('message', take); w.on('error', bad); give()
    })))
    return out
  }
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '', part = (name: string) => !only || only === name || only === 'targets', print = only !== 'targets'
  const say = (...x: unknown[]) => { if (print) console.log(...x) }, show = (x: unknown) => { if (print) console.table(x) }
  const round = (x = 0, k = 2) => Math.round(x * 10 ** k) / 10 ** k, pct = (x = 0) => Math.round(100 * x)
  const tried = args.filter((a) => a.includes('='))
  console.log(`${start === 'full' ? 'A later campaign' : 'A first campaign'}, ${games} runs from ${from}${tried.length ? `, with ${tried.join(' ')}` : ''}`)
  const sums: Record<string, Sum> = {}

  if (part('people')) {
    const people: Record<string, Plan> = { ...PLANS, careless: CARELESS }
    const got = await pool([...Object.values(people).map((plan) => ({ job: { kind: 'play', plan } as Job, games, part: 10 })), { job: { kind: 'search', futures: 3 }, games: Math.ceil(games / 4), part: 1 }])
    ;[...Object.keys(people), 'searcher'].forEach((name, i) => { sums[name] = got[i] })
    const rows = Object.entries(sums).map(([name, s]) => [name, (k: string) => (s[k] ?? 0) / s.runs] as const)
    say('\n1. Who does well? Stars of each side and in total, and what became of the run')
    show(Object.fromEntries(rows.map(([name, s]) => [name, { total: round(s('stars')), class: round(s('class')), worlds: round(s('worlds')), ship: round(s('ship')), smooth: round(s('score')), 'children lost': round(s('children lost'), 1), strong: round(s('strong'), 1), struggling: round(s('struggling'), 1), dead: round(s('dead'), 1), crews: round(s('crews'), 1), 'hungry turns': round(s('hungry turns'), 1), 'dark turns': round(s('dark turns'), 1), 'ships lost %': pct(s('ship lost')), 'sent home': round(s('sent home'), 1) }])))
    say('Share of the runs with so many stars, in %')
    show(Object.fromEntries(rows.map(([name, s]) => [name, Object.fromEntries(Array.from({ length: 10 }, (_, k) => [k, pct(s(`= ${k}`))]))])))
  }
  if (part('choices')) {
    const [s] = await pool([{ job: { kind: 'choices' }, games, part: 4 }]), one = (k: string, x: string) => (s[`${k}|${x}`] ?? 0) / (s[`${k}|n`] ?? 1)
    sums.choices = s
    const keys = (x: string) => [...new Set(Object.keys(s).filter((k) => k.startsWith(x)).map((k) => k.split('|')[0]))].sort()
    const table = (names: string[], [a, b]: string[]) => show(Object.fromEntries(names.filter((k) => s[`${k}|n`]).map((k) => [k, { cases: s[`${k}|n`], [`${a} better %`]: pct(one(k, 'a')), 'same %': pct(one(k, 'even')), [`${b} better %`]: pct(one(k, 'b')), [`${a} brings`]: round(one(k, 'diff')), 'planner right %': pct(one(k, 'right')) }])))
    say('\n2. Is each choice a question? The balanced planner answers in both ways and plays on. "brings": smooth stars more, on average')
    table(OFFERS.map((o) => `offer ${o}`), ['yes', 'no'])
    table(['ask, on the day', 'ask, one or two worlds later', 'ask, never ready'], ['ask now', 'wait'])
    table(['send from the hold', 'send a sealed container', 'send it to a colony'], ['yes', 'no'])
    table(['left or right'], ['left', 'right'])
    say(`  The two worlds differ by ${round(one('left or right', 'size'))} stars. The world with fewer flaws that you can see is right in ${pct((s['left or right|fewer flaws'] ?? 0) / (s['left or right|fewer flaws n'] ?? 1))}% of the cases where they differ`)
    say('How many people to leave: how often each number is the best (or as good), and the stars it costs on average compared with the best')
    show(Object.fromEntries(keys('leave').map((k) => [k, { cases: s[`${k}|n`], ...Object.fromEntries([0, 2, 3, 4].flatMap((n) => [[`${n} best %`, pct(one(k, `${n}`))], [`${n} costs`, round(one(k, `lost ${n}`))]])) }])))
    const cards = ['wise', 'build', 'grow', 'scout'] as const, plans = cards.map((card) => ({ ...PLAN, card }))
    const [c] = await pool([{ job: { kind: 'compare', plans }, games, part: 10 }])
    say('The bonus: one card kept for the whole run, or chosen at every world')
    show(Object.fromEntries(cards.map((card, i) => [card, { smooth: round(c[`${i}|score`] / c.n), 'best or as good %': pct(c[`${i}|best`] / c.n) }])))
  }
  if (part('recipes')) {
    const recipes: Plan[] = []
    for (const leave of [0, 2, 3, 4]) for (const ask of ['now', 'ready', 'never'] as const) for (const send of ['always', 'never'] as const) for (const offers of ['yes', 'no'] as const) for (const help of ['always', 'never'] as const) for (const card of ['build', 'grow'] as const) recipes.push({ ...PLAN, leave, flaws: 5, ask, send, offers, help, card, route: 'left' })
    const few = Math.min(30, games), first = await pool(recipes.map((plan) => ({ job: { kind: 'play', plan } as Job, games: few, part: 10 })))
    const top = first.map((s, i) => ({ i, x: s.score / s.runs })).sort((a, b) => b.x - a.x).slice(0, 5)
    const got = await pool([...top.map(({ i }) => ({ job: { kind: 'play', plan: recipes[i] } as Job, games, part: 10 })), { job: { kind: 'play', plan: PLAN }, games, part: 10 }])
    const planner = got.at(-1)!, name = (p: Plan) => `leave ${p.leave}, ask ${p.ask}, send ${p.send}, offers ${p.offers}, help ${p.help}, ${p.card}`
    say(`\n3. Simple recipes that never look at the situation: the best 5 of ${recipes.length}, and the balanced planner`)
    show(Object.fromEntries([...top.map(({ i }, k) => [name(recipes[i]), got[k]] as const), ['the balanced planner', planner] as const, ...(sums.searcher ? [['the searcher', sums.searcher] as const] : [])].map(([k, s]) => [k, { smooth: round(s.score / s.runs), stars: round(s.stars / s.runs), 'behind the planner': round((planner.score - s.score * (planner.runs / s.runs)) / planner.runs), 'ships lost %': pct((s['ship lost'] ?? 0) / s.runs) }])))
    sums.recipe = got[0]
    sums.balanced ??= planner
  }
  for (const w of team) await w.terminate()
  if (!only || only === 'targets') targets(sums)
}

/** What the design wants, and what came out. */
function targets(sums: Record<string, Sum>) {
  const at = (who: string, k: string) => (sums[who][k] ?? 0) / sums[who].runs, one = (x: number) => x.toFixed(1), rows: [want: string, got: string, ok: boolean][] = []
  const worst = Object.keys(PLANS).sort((a, b) => at(b, 'ship lost') - at(a, 'ship lost'))[0], lost = (who: string) => `${Math.round(100 * at(who, 'ship lost'))}% (${who})`
  rows.push(['Planners lose the ship in at most 5% of the runs', lost(worst), at(worst, 'ship lost') <= 0.05], ['Newcomers in at most 15%', lost('careless'), at('careless', 'ship lost') <= 0.15])
  rows.push(['The newcomer ends at about 3 of 9 stars', one(at('careless', 'stars')), Math.abs(at('careless', 'stars') - 3) <= 0.7], ['The best at about 7', one(at('searcher', 'stars')), Math.abs(at('searcher', 'stars') - 7) <= 0.7])
  const fan = ['teacher', 'founder', 'captain'].sort((a, b) => at(b, 'stars') - at(a, 'stars'))[0], ahead = at(fan, 'stars') - at('balanced', 'stars')
  rows.push(['Nobody who loves one side wins clearly', `${fan} ${ahead < 0 ? '' : '+'}${ahead.toFixed(2)} against balanced`, ahead <= 0.3])
  /** Of the cases where the answer matters: how often is the first one right? */
  const split = (keys: string[], low: number): [string, boolean] => {
    const all = (x: string) => keys.reduce((n, k) => n + (sums.choices[`${k}|${x}`] ?? 0), 0), n = all('n'), matters = all('a') + all('b'), share = all('a') / (matters || 1)
    return [`${Math.round(100 * share)}%, and it matters in ${Math.round((100 * matters) / (n || 1))}% of ${n} cases`, share >= low && share <= 1 - low && matters >= n / 2]
  }
  rows.push(['Ask now is right in 25 to 75%', ...split(['ask, on the day', 'ask, one or two worlds later', 'ask, never ready'], 0.25)])
  for (const o of OFFERS) rows.push([`Yes is right in 20 to 80%: ${o}`, ...split([`offer ${o}`], 0.2)])
  const behind = at('balanced', 'score') - at('recipe', 'score')
  rows.push(['No blind recipe comes close to the planner', `${behind.toFixed(1)} smooth stars behind`, behind >= 1])
  console.log('\n4. The targets of the design. A choice counts as reached only if it also matters in half of its cases')
  console.table(Object.fromEntries(rows.map(([want, got, ok]) => [want, { result: got, reached: ok ? 'yes' : 'NO' }])))
}

function log(seed: number, plan: Plan) {
  const run = newRun(seed, start)
  console.log(`need ${run.setup.need}, ship ${run.setup.ship}, stops ${run.setup.stops.join(' ')}`)
  while (!run.over) {
    const v = view(run), n = run.commands.length, s = v.stop
    if (s) console.log(`--- ${s.number ? `World ${s.number}, ${s.world.name}` : 'Earth'}: flaws ${s.world.traits.map(Number).join('')}${s.world.wanted ? ', what Earth looks for' : ''}, ${s.loads} loads${s.offer ? `, offer: ${s.offer.what}` : ''}`)
    playTurn(run, plan)
    console.log(`${String(v.turn).padStart(2)}  food ${v.stores.food} energy ${v.stores.energy} materials ${v.stores.materials} sealed ${v.containers}  crews ${v.crews}/${v.beds}  home ${v.home.step - v.home.stored}, then ${v.home.ahead.step} | ${run.commands.slice(n, -1).join('; ')}`)
  }
  const r = result(run)
  console.log(`\n${run.over === 'lost' ? 'The ship is lost. ' : ''}${SIDES.map((s) => `${s} ${r[s].count} (${r[s].stars} stars)`).join(', ')}, smooth ${Math.round(score(run) * 100) / 100}`)
  console.log(`At home on arrival: ${run.counts.map((c) => `step ${c.step}${c.lost ? ` -${c.lost}` : ''}`).join(', ')}. Colonies: ${run.colonies.map((c) => `world ${c.stop} ${c.state}`).join(', ') || 'none'}`)
}
