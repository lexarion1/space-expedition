/* Thousands of runs without a screen: is every choice a question, and does no side, and no simple recipe, win?
 *
 *   node play/bots.ts                                    every table for a later campaign (--full), in about a minute
 *   node play/bots.ts --first                            the same for a first campaign
 *   node play/bots.ts --games 600 --from 50000           more runs, other dice
 *   node play/bots.ts --try stars.class.2=22 tree.tall-farms.price=10    other numbers, without editing the design (names: src/rules/numbers.json)
 *   node play/bots.ts --only people                      one part: people, tree, way, choices, recipes, or only the comparison with the targets
 *   node play/bots.ts --log 7 --who careless             read one run, turn by turn. Without --who it is the balanced planner
 *   node play/bots.ts --threads 4                        how many threads it may use
 *
 * The players are in player.ts, and what they score is smooth(): stars with linear steps between the thresholds.
 */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { N } from '../src/rules/numbers.ts'
import { ask, newRun, result, travel, ways, type Run, type Side, type Start } from '../src/rules/run.ts'
import { reasons, view, type View } from '../src/rules/view.ts'
import { dice, OFFERS, SUNS } from '../src/rules/world.ts'
import { canPay, CARELESS, copyOf, imagine, PLAN, PLANS, playRun, playTurn, score, search, SIDES, smooth, type Once, type Plan } from './player.ts'

const args = process.argv.slice(2)
const num = (name: string, or: number) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or)
for (const x of args.filter((a) => /^[\w.-]+=/.test(a))) {
  const [path, value] = x.split('='), keys = path.split('.'), last = keys.pop()!
  const at = keys.reduce<Record<string, unknown> | undefined>((o, k) => (Array.isArray(o) ? o.find((y) => y.key === k) ?? o[k as never] : o?.[k]) as never, N as never)
  if (!at || typeof at[last] !== 'number' || Number.isNaN(Number(value))) throw new Error(`no number ${path} in src/rules/numbers.json`)
  at[last] = Number(value)
}
const start: Start = args.includes('--first') ? 'first' : 'full', games = num('--games', 200), from = num('--from', 0)

// ------------------------------------------------------------------------------------------------ what the workers do
type Sum = Record<string, number>
type Job = { kind: 'play'; plan: Plan } | { kind: 'search'; futures: number } | { kind: 'tree' } | { kind: 'choices' } | { kind: 'flights' }
const add = (sum: Sum, key: string, n = 1) => { sum[key] = (sum[key] ?? 0) + n }
const EVEN = 0.01
/** The improvements that a ship has not learned before the launch, in the order in which it bought them. */
const bought = (run: Run) => run.learned.slice(N.ships[run.setup.ship].learned.length)

function measure(run: Run, sum: Sum) {
  const r = result(run), stars = SIDES.reduce((n, s) => n + r[s].stars, 0)
  add(sum, 'runs'); add(sum, 'score', score(run)); add(sum, 'stars', stars); add(sum, `= ${stars}`)
  for (const s of SIDES) add(sum, s, r[s].stars)
  for (const c of run.colonies) add(sum, c.state)
  add(sum, 'children lost', N.children - run.children); add(sum, 'points', r.worlds.count); add(sum, 'crews', run.crews); add(sum, 'turns', run.turn); add(sum, 'ship lost', Number(run.over === 'lost'))
  add(sum, 'hungry turns', run.hungry); add(sum, 'dark turns', run.log.filter((l) => l.dark).length); add(sum, 'hurried', run.colonies.filter((c) => c.sent?.hurried && !c.sent.taken).length); add(sum, 'taken', run.colonies.filter((c) => c.sent?.taken).length)
  for (const s of ['food', 'energy', 'materials'] as const) add(sum, `left ${s}`, run.stores[s])
  add(sum, 'left sealed', run.containers); add(sum, 'left knowledge', run.knowledge); add(sum, 'learned', bought(run).length)
  bought(run).forEach((key, i) => { add(sum, `${key}|got`); add(sum, `${key}|turn`, run.log.find((l) => l.bought.includes(N.tree.find((x) => x.key === key)!.name.toLowerCase()))!.turn); if (!i) add(sum, `${key}|first`) })
  for (const x of N.tree) if (!N.ships[run.setup.ship].learned.includes(x.key)) add(sum, `${x.key}|could`)
  // the way: what was offered, and what was picked
  run.picks.forEach((side, i) => {
    const pair = run.setup.systems[i]
    pair.forEach((s, k) => { add(sum, `sun ${s.sun}|offered`); add(sum, `sun ${s.sun}|picked`, Number(k === side)); if (s.hole) { add(sum, 'hole|offered'); add(sum, 'hole|picked', Number(k === side)) } })
    const [first, ...inner] = pair[side].worlds
    for (const [two, at] of [[pair.map((s) => s.worlds[0]), first], [inner, inner.find((w) => w.name === run.visited[2 * i + 2]?.name)]] as const) if (at && two.some((w) => w.rock)) { add(sum, 'rock|offered'); add(sum, 'rock|picked', Number(at.rock)) }
  })
}
/** Two answers to one question, played on to the end. */
function pair(sum: Sum, key: string, a: number, b: number, right?: 'a' | 'b') {
  add(sum, `${key}|n`); add(sum, `${key}|diff`, a - b); add(sum, `${key}|square`, (a - b) ** 2); add(sum, `${key}|${Math.abs(a - b) <= EVEN ? 'even' : a > b ? 'a' : 'b'}`)
  if (right) add(sum, `${key}|right`, Number(Math.abs(a - b) <= EVEN || (a > b) === (right === 'a')))
}
/** What this person thinks of the end of a run, in stars. */
const likes = (run: Run, p: Plan) => { const r = result(run); return run.over === 'lost' ? 0 : SIDES.reduce((n, s) => n + p.weight[s] * smooth(s, r[s].count), 0) }
/** The same worlds with each improvement forbidden, and with each one bought as soon as it can be paid. */
function tree(seed: number, sum: Sum) {
  const { ship, need } = newRun(seed, start).setup, known = N.ships[ship].learned, end = (more: Partial<Plan>, p = PLAN) => likes(playRun(newRun(seed, start), { ...p, ...more }), p), own = end({}), first: Record<string, number> = {}
  for (const x of N.tree) {
    if (known.includes(x.key)) continue
    const without = end({ never: [x.key] })
    for (const who of ['with, without', ship, need]) pair(sum, `${x.key}|${who}`, own, without)
    pair(sum, `${x.key}|first, own way`, first[x.key] = end({ aim: [x.key] }), own)
  }
  for (const x of N.tree) if (x.level === 'a') { const y = N.tree.find((o) => o.room === x.room && o.level === 'b')!; pair(sum, `${x.key}|against ${y.key}`, first[x.key], first[y.key]) }
  for (const who of ['teacher', 'founder', 'captain'] as const) {
    const p = PLANS[who], own = end({}, p)
    for (const x of N.tree) if (x.level === 2 && !known.includes(x.key)) pair(sum, `${x.key}|${who}`, own, end({ never: [x.key] }, p))
  }
}
/** Everywhere: what happens if the balanced planner answers one question in each way, and then goes on as before? */
function choices(seed: number, sum: Sum) {
  const run = newRun(seed, start)
  while (!run.over) {
    const v = view(run), on = (once: Once) => { const copy = copyOf(run); playTurn(copy, PLAN, once); return score(playRun(copy, PLAN)) }
    const own = copyOf(run)
    playTurn(own, PLAN)
    const said = (x: string) => own.commands.some((c) => c === x || c.startsWith(`${x} `))
    if (v.stop) {
      const { offer, number, deaths } = v.stop
      const can = !offer?.yes || canPay(run) // its materials can still be loaded
      if (offer && !offer.answer && can && !offer.no) pair(sum, `offer ${offer.what}`, on({ offer: 'yes' }), on({ offer: 'no' }), said('offer yes') ? 'a' : 'b')
      if (number > 0) {
        const live = [0, 1, 2].filter((n) => v.crews - (n && n + deaths) >= N.mustStay), got = live.map((n) => on({ alive: n })), top = Math.max(...got)
        for (const key of ['live here', `live here, ${Math.min(3, deaths)}${deaths >= 3 ? ' or more' : ''} would die`]) {
          add(sum, `${key}|n`)
          live.forEach((n, i) => { add(sum, `${key}|${n}`, Number(top - got[i] <= EVEN)); add(sum, `${key}|lost ${n}`, top - got[i]) })
        }
        const sealed = !v.stop.send.container, hold = !v.stop.send.hold || v.stop.loads * N.load + v.stores[v.home.store] >= N.container, weak = v.colonies.filter((c) => c.state === 'struggling' && !c.hurried), none = on({ send: 'no' }), home = sealed ? on({ send: 'container' }) : hold ? on({ send: 'hold' }) : null
        if (home !== null) pair(sum, 'a container for Earth, or none', home, none, said('home') ? 'a' : 'b')
        for (const c of weak) { const help = on({ help: c.id }); pair(sum, 'a container for a colony, or none', help, none, said(`help ${c.id}`) ? 'a' : 'b'); if (home !== null) pair(sum, 'a container for a colony, or for Earth', help, home, said(`help ${c.id}`) ? 'a' : 'b') }
      }
      if (v.stop.next) {
        const got = [on({ route: 0 }), on({ route: 1 })], [l, r] = v.stop.next.map((g) => g.traits.filter((x) => x).length), went = Number(own.commands.findLast((c) => c.startsWith('route')) === 'route right')
        pair(sum, 'left or right', got[0], got[1], went ? 'b' : 'a')
        add(sum, 'left or right|size', Math.abs(got[0] - got[1]))
        if (l !== r) { add(sum, 'fewer flaws|n'); add(sum, 'fewer flaws|right', Number(Math.abs(got[0] - got[1]) <= EVEN || (got[0] > got[1]) === (l < r))) }
        ways(run)!.forEach((w, i) => { for (const [key, yes] of [[`sun ${w.sun}`, w.newSun], ['hole', w.hole], ['rock', w.world.rock]] as const) if (yes) pair(sum, key, got[i], got[1 - i], went === i ? 'a' : 'b') })
      }
    }
    // the last moment for a hurry: what they send now is on Earth when you land, and on the next turn it would be too late
    const flight = run.flight ?? own.flight
    if (flight && run.turn + Math.ceil(travel(run) / (flight.hole ? N.holeTime : 1)) === flight.land) run.colonies.forEach((c, i) => {
      const a = ask(run, c)
      if (a.problem || !a.hurried) return
      const now = on({ ask: [i + 1] }), later = on({ wait: [i + 1] }), did = said(`ask ${i + 1}`)
      for (const key of ['hurry a colony', `hurry, ${v.home.ahead?.lost ? 'children would be lost' : 'nobody would be lost yet'}`, ...(did ? ['hurry, where the planner did it'] : [])]) pair(sum, key, now, later, did ? 'a' : 'b')
    })
    playTurn(run, PLAN)
  }
}
/** What stops a flight, and does the planner do anything there? */
function flights(seed: number, sum: Sum) {
  const run = newRun(seed, start)
  add(sum, 'runs')
  for (let was: View | undefined; !run.over;) {
    const why = run.atStop ? [] : reasons(run, was), at = run.commands.length
    was = view(run)
    playTurn(run, PLAN)
    if (!run.over || run.over === 'time') add(sum, 'turns')
    if (was.stop) continue
    const idle = run.commands.length === at + 1
    add(sum, 'in flight')
    if (why.length) for (const key of ['all', why[0]]) { add(sum, `${key}|n`); add(sum, `${key}|nothing`, Number(idle)) } else if (!idle) add(sum, 'without a stop')
  }
}
/** Nobody may use what the page does not show: in another world that could be true, the same turn has to be played in the same way. */
function honest(seed: number) {
  const run = newRun(seed, start), d = dice(seed, 'honest'), list = Object.values({ ...PLANS, careless: CARELESS }), plan = list[seed % list.length]
  while (!run.over) {
    const other = imagine(run, d), at = run.commands.length
    playTurn(run, plan); playTurn(other, plan)
    const [a, b] = [run.commands.slice(at), other.commands].map((c) => c.slice(0, c.includes('improve big-mirror') ? c.indexOf('improve big-mirror') + 1 : c.length).join('; ')) // a better telescope shows more at once
    if (a !== b) throw new Error(`a simulated player knows a secret, run ${seed}, turn ${run.turn}:\n${a}\n${b}`)
  }
}
function work(job: Job, seeds: number[]): Sum {
  const sum: Sum = {}
  for (const seed of seeds) {
    if (job.kind === 'play') measure(playRun(newRun(seed, start), job.plan), sum)
    else if (job.kind === 'search') measure(search(newRun(seed, start), dice(seed, 'search'), job), sum)
    else if (job.kind === 'tree') tree(seed, sum)
    else if (job.kind === 'choices') choices(seed, sum)
    else { flights(seed, sum); if (seed < from + 60) honest(seed) }
  }
  return sum
}
if (!isMainThread) parentPort!.on('message', ({ job, seeds, id }: { job: Job; seeds: number[]; id: number }) => parentPort!.postMessage({ id, sum: work(job, seeds) }))
else await main()

// ------------------------------------------------------------------------------------------------ the tables
async function main() {
  const people: Record<string, Plan> = { ...PLANS, careless: CARELESS }
  if (args.includes('--log')) return log(num('--log', 0), args.includes('--who') ? people[args[args.indexOf('--who') + 1]] ?? PLAN : PLAN)
  const team = Array.from({ length: num('--threads', Math.max(1, Math.min(9, availableParallelism() - 3))) }, () => new Worker(new URL(import.meta.url), { argv: args }))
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

  if (part('people') || part('tree') || part('way')) {
    const got = await pool([...Object.values(people).map((plan) => ({ job: { kind: 'play', plan } as Job, games, part: 10 })), { job: { kind: 'search', futures: 3 }, games: num('--searches', Math.ceil(games / 4)), part: 1 }])
    ;[...Object.keys(people), 'searcher'].forEach((name, i) => { sums[name] = got[i] })
  }
  const rows = Object.entries(sums).map(([name, s]) => [name, (k: string) => (s[k] ?? 0) / s.runs] as const)
  if (part('people')) {
    say('\n1. Who does well? Stars of each side and in total, and what became of the run')
    show(Object.fromEntries(rows.map(([name, s]) => [name, { stars: round(s('stars')), class: round(s('class')), worlds: round(s('worlds')), ship: round(s('ship')), smooth: round(s('score')), 'children lost': round(s('children lost'), 1), points: round(s('points'), 1), crews: round(s('crews'), 1), turns: round(s('turns'), 1), learned: round(s('learned'), 1), strong: round(s('strong'), 1), struggling: round(s('struggling'), 1), dead: round(s('dead'), 1), 'hungry turns': round(s('hungry turns'), 1), 'dark turns': round(s('dark turns'), 1), 'ships lost %': pct(s('ship lost')) }])))
    say('Share of the runs with so many stars, in %')
    show(Object.fromEntries(rows.map(([name, s]) => [name, Object.fromEntries(Array.from({ length: 10 }, (_, k) => [k, pct(s(`= ${k}`))]))])))
    say('What nobody needed any more at the edge, and the colonies that were asked too early')
    show(Object.fromEntries(rows.map(([name, s]) => [name, { food: round(s('left food'), 1), energy: round(s('left energy'), 1), materials: round(s('left materials'), 1), sealed: round(s('left sealed'), 1), knowledge: round(s('left knowledge'), 1), 'hurried by you': round(s('hurried')), 'taken by Earth': round(s('taken')) }])))
  }
  const share = (who: string, key: string, a: string, b: string) => (sums[who][`${key}|${a}`] ?? 0) / (sums[who][`${key}|${b}`] || 1)
  if (part('tree')) {
    const [s] = await pool([{ job: { kind: 'tree' }, games, part: 2 }]), one = (k: string, x: string) => (s[`${k}|${x}`] ?? 0) / (s[`${k}|n`] || 1)
    sums.tree = s
    say('\n2. The improvements. How often the balanced planner and the searcher buy each one, on which turn, and how often as the very first.\n   Then the smooth stars that it brings: the planner against one who may not have it, and one who buys it as soon as possible against the planner')
    show(Object.fromEntries(N.tree.map((x) => [`${x.room} ${x.level} ${x.name}`, {
      ...Object.fromEntries(['balanced', 'searcher'].flatMap((who) => [[`${who} %`, pct(share(who, x.key, 'got', 'could'))], [`turn, ${who}`, round(share(who, x.key, 'turn', 'got'), 0)], [`first, ${who} %`, pct(share(who, x.key, 'first', 'could'))]])),
      'with, not without': round(one(`${x.key}|with, without`, 'diff')), 'first, not later': round(one(`${x.key}|first, own way`, 'diff')), 'first is better %': pct(one(`${x.key}|first, own way`, 'a')),
    }])))
    say('What level 2 brings to people who love one side (their own stars, a star of their side counts 3), and which one of level 3 is better if both come first')
    show(Object.fromEntries(N.tree.filter((x) => x.level === 2).map((x) => {
      const [a, b] = N.tree.filter((y) => y.room === x.room && y.level !== 2), k = `${a.key}|against ${b.key}`
      return [x.name, { teacher: round(one(`${x.key}|teacher`, 'diff')), founder: round(one(`${x.key}|founder`, 'diff')), captain: round(one(`${x.key}|captain`, 'diff')), 'level 3': `${a.name} or ${b.name}`, 'first %': pct(one(k, 'a')), 'same %': pct(one(k, 'even')), 'second %': pct(one(k, 'b')), 'searcher buys': `${sums.searcher[`${a.key}|got`] ?? 0} : ${sums.searcher[`${b.key}|got`] ?? 0}` }]
    })))
  }
  if (part('choices') || part('way')) [sums.choices] = await pool([{ job: { kind: 'choices' }, games, part: 2 }])
  const c = sums.choices, one = (k: string, x: string) => (c[`${k}|${x}`] ?? 0) / (c[`${k}|n`] || 1), matter = (k: string) => (c[`${k}|a`] ?? 0) / ((c[`${k}|a`] ?? 0) + (c[`${k}|b`] ?? 0) || 1)
  if (part('way')) {
    say('\n3. The way. How often each kind is picked when it is one of the two, and in how many of the cases that matter it is the better one')
    show(Object.fromEntries([...SUNS.map((x) => `sun ${x}`), 'hole', 'rock'].map((k) => [k === 'hole' ? 'past the black hole' : k === 'rock' ? 'an asteroid' : N.suns[k.slice(4) as typeof SUNS[number]].name, {
      'balanced %': pct(share('balanced', k, 'picked', 'offered')), 'teacher %': pct(share('teacher', k, 'picked', 'offered')), 'founder %': pct(share('founder', k, 'picked', 'offered')), 'captain %': pct(share('captain', k, 'picked', 'offered')), 'searcher %': pct(share('searcher', k, 'picked', 'offered')), cases: c[`${k}|n`], 'right %': pct(matter(k)), 'same %': pct(one(k, 'even')), brings: round(one(k, 'diff')),
    }])))
    say(`   The two worlds differ by ${round(one('left or right', 'size'))} stars. The one with fewer flaws that you can see is right in ${pct(one('fewer flaws', 'right'))}% of the cases where they differ`)
    const [f] = await pool([{ job: { kind: 'flights' }, games, part: 5 }]), per = (k: string) => round((f[k] ?? 0) / f.runs, 1)
    sums.flights = f
    say(`What stops a flight, for one run, and how often the planner then changes nothing. ${per('in flight')} of ${per('turns')} turns are in flight, and on ${per('without a stop')} of them it did something without being stopped`)
    show(Object.fromEntries(['all', 'starved', 'food', 'energy', 'ask', 'teacher', 'ready', 'learn', 'build', 'gift', 'staff'].filter((k) => f[`${k}|n`]).map((k) => [k, { stops: per(`${k}|n`), 'nothing to do %': pct((f[`${k}|nothing`] ?? 0) / f[`${k}|n`]) }])))
  }
  if (part('choices')) {
    const table = (names: string[], [a, b]: string[]) => show(Object.fromEntries(names.filter((k) => c[`${k}|n`]).map((k) => [k, { cases: c[`${k}|n`], [`${a} better %`]: pct(one(k, 'a')), 'same %': pct(one(k, 'even')), [`${b} better %`]: pct(one(k, 'b')), [`${a}, of those that matter %`]: pct(matter(k)), [`${a} brings`]: round(one(k, 'diff')), 'planner right %': pct(one(k, 'right')) }])))
    say('\n4. Is each choice a question? The balanced planner answers in both ways and plays on. "brings": smooth stars more, on average')
    table(OFFERS.map((o) => `offer ${o}`), ['yes', 'no'])
    table(['hurry a colony', 'hurry, children would be lost', 'hurry, nobody would be lost yet', 'hurry, where the planner did it'], ['hurry', 'wait'])
    table(['a container for Earth, or none', 'a container for a colony, or none', 'a container for a colony, or for Earth'], ['the first', 'the second'])
    table(['left or right'], ['left', 'right'])
    say('How many shall live on a world: how often each number is the best (or as good), and the stars it costs on average compared with the best')
    show(Object.fromEntries([...new Set(Object.keys(c).filter((k) => k.startsWith('live here')).map((k) => k.split('|')[0]))].sort().map((k) => [k, { cases: c[`${k}|n`], ...Object.fromEntries([0, 1, 2].flatMap((n) => [[`${n} best %`, pct(one(k, `${n}`))], [`${n} costs`, round(one(k, `lost ${n}`))]])) }])))
  }
  if (part('recipes')) {
    const lists: Record<string, string[]> = { nothing: [], farms: ['tall-farms', 'double-decks', 'hot-core', 'nursery', 'ion-engines', 'night-harvest'], engines: ['ion-engines', 'star-engines', 'clear-line', 'tall-farms', 'good-advice', 'double-decks'], labs: ['second-bench', 'double-decks', 'nursery', 'clear-line', 'good-advice', 'field-lab', 'tall-farms', 'ion-engines', 'star-engines'] }
    const recipes: (Plan & { list: string })[] = []
    for (const leave of [0, 1, 2]) for (const ask of ['now', 'ready', 'never'] as const) for (const send of ['always', 'never'] as const) for (const offers of ['yes', 'no'] as const) for (const help of ['always', 'never'] as const) for (const [list, aim] of Object.entries(lists)) recipes.push({ ...PLAN, leave, flaws: 1, ask, send, offers, help, aim, never: N.tree.map((x) => x.key).filter((k) => !aim.includes(k)), route: 'left', list })
    const few = Math.min(30, games), first = await pool(recipes.map((plan) => ({ job: { kind: 'play', plan } as Job, games: few, part: 10 })))
    const top = first.map((s, i) => ({ i, x: s.score / s.runs })).sort((a, b) => b.x - a.x).slice(0, 5)
    const got = await pool([...top.map(({ i }) => ({ job: { kind: 'play', plan: recipes[i] } as Job, games, part: 10 })), { job: { kind: 'play', plan: PLAN }, games, part: 10 }])
    const planner = got.at(-1)!, name = (p: typeof recipes[number]) => `${p.leave} live, ask ${p.ask}, send ${p.send}, offers ${p.offers}, help ${p.help}, learns ${p.list}`
    say(`\n5. Simple recipes that never look at the situation: the best 5 of ${recipes.length}, and the balanced planner`)
    show(Object.fromEntries([...top.map(({ i }, k) => [name(recipes[i]), got[k]] as const), ['the balanced planner', planner] as const, ...(sums.searcher ? [['the searcher', sums.searcher] as const] : [])].map(([k, s]) => [k, { smooth: round(s.score / s.runs), stars: round(s.stars / s.runs), 'behind the planner': round((planner.score - s.score * (planner.runs / s.runs)) / planner.runs), 'ships lost %': pct((s['ship lost'] ?? 0) / s.runs) }])))
    sums.recipe = got[0]
    sums.balanced ??= planner
  }
  for (const w of team) await w.terminate()
  if (!only || only === 'targets') targets(sums)
}

/** What the design wants, and what came out. */
function targets(sums: Record<string, Sum>) {
  const at = (who: string, k: string) => (sums[who][k] ?? 0) / sums[who].runs, one = (x: number) => x.toFixed(1), percent = (x: number) => `${Math.round(100 * x)}%`, rows: [want: string, got: string, ok: boolean][] = []
  const worst = Object.keys(PLANS).sort((a, b) => at(b, 'ship lost') - at(a, 'ship lost'))[0], lost = (who: string) => `${percent(at(who, 'ship lost'))} (${who})`
  rows.push(['Planners lose the ship in at most 5% of the runs', lost(worst), at(worst, 'ship lost') <= 0.05], ['Newcomers in at most 15%', lost('careless'), at('careless', 'ship lost') <= 0.15])
  const between = (want: string, x: number, low: number, high: number) => rows.push([want, one(x), x >= low - 0.05 && x <= high + 0.05])
  between('A careless newcomer ends at 3 to 4 of 9 stars', at('careless', 'stars'), 3, 4)
  between('A careful player at about 6', at('balanced', 'stars'), 5.6, 6.4)
  between('The best at 7 to 7.5', at('searcher', 'stars'), 7, 7.5)
  rows.push(['All 9 stars in less than 5% of the runs', percent(Math.max(at('searcher', '= 9'), at('balanced', '= 9'))), Math.max(at('searcher', '= 9'), at('balanced', '= 9')) < 0.05])
  const sides = [...SIDES].sort((a, b) => at('balanced', b) - at('balanced', a)), side = (s: Side) => `${s} ${one(at('balanced', s))}`
  rows.push(['No side is a gift or out of reach: 1.3 to 2.6 stars for the careful player', `${side(sides[0])}, ${side(sides[2])}`, at('balanced', sides[0]) <= 2.6 && at('balanced', sides[2]) >= 1.3])
  const fan = ['teacher', 'founder', 'captain'].sort((a, b) => at(b, 'stars') - at(a, 'stars'))[0], ahead = at(fan, 'stars') - at('balanced', 'stars')
  rows.push(['Nobody who loves one side wins clearly', `${fan} ${ahead < 0 ? '' : '+'}${ahead.toFixed(2)} against balanced`, ahead <= 0.3])
  // improvements
  const t = sums.tree, brings = (k: string, x: string) => (t[`${k}|${x}|diff`] ?? 0) / (t[`${k}|${x}|n`] || 1), names = (l: { name: string }[]) => l.map((x) => x.name).join(', ')
  // for somebody: for a love, a ship or a need. Most gains are small, so each one has to be larger than chance: 2.5 times its own error
  const doubt = N.tree.filter((x) => x.level === 2 && !['with, without', 'teacher', 'founder', 'captain', ...Object.keys(N.ships), ...Object.keys(N.needs)].some((who) => {
    const k = `${x.key}|${who}`, n = t[`${k}|n`] ?? 0, mean = brings(x.key, who)
    return n > 1 && mean > 2.5 * Math.sqrt((t[`${k}|square`] / n - mean ** 2) / n)
  }))
  rows.push(['Every improvement of level 2 is worth its price for somebody', doubt.length ? `not proven with so few runs: ${names(doubt)}` : 'all of them', !doubt.length])
  for (const who of ['balanced', 'searcher']) { const top = N.tree.map((x) => ({ x, n: at(who, `${x.key}|first`) })).sort((a, b) => b.n - a.n)[0]; rows.push([`No improvement comes first in more than a third of the runs: ${who}`, `${percent(top.n)} (${top.x.name})`, top.n <= 1 / 3]) }
  const uneven = N.tree.filter((x) => x.level === 'a').flatMap((x) => { const y = N.tree.find((o) => o.room === x.room && o.level === 'b')!, k = `${x.key}|against ${y.key}`, a = (t[`${k}|a`] ?? 0) / ((t[`${k}|a`] ?? 0) + (t[`${k}|b`] ?? 0) || 1); return a > 0.75 ? [`${x.name} ${percent(a)}`] : a < 0.25 ? [`${y.name} ${percent(1 - a)}`] : [] })
  rows.push(['Of two improvements of level 3 neither wins more than 75%', uneven.join(', ') || 'none does', !uneven.length])
  /** Of the cases where the answer matters: how often is the first one right? */
  const split = (k: string, low: number, high: number): [string, boolean] => {
    const [n, a, b] = ['n', 'a', 'b'].map((x) => sums.choices[`${k}|${x}`] ?? 0), share = a / (a + b || 1)
    return [`${percent(share)}, and it matters in ${percent((a + b) / (n || 1))} of ${n} cases`, share >= low && share <= high && a + b >= n / 2]
  }
  rows.push(['The black hole is right in 25 to 60%', ...split('hole', 0.25, 0.6)], ['A hurry is right in 15 to 50%', ...split('hurry a colony', 0.15, 0.5)])
  for (const o of OFFERS) rows.push([`Yes is right in 20 to 80%: ${o}`, ...split(`offer ${o}`, 0.2, 0.8)])
  for (const who of ['balanced', 'searcher']) { const s = sums[who], out = SUNS.map((x) => ({ x, n: (s[`sun ${x}|picked`] ?? 0) / (s[`sun ${x}|offered`] || 1) })).filter(({ n }) => n > 0.75 || n < 0.25); rows.push([`Every kind of sun is picked in 25 to 75%: ${who}`, out.map(({ x, n }) => `${N.suns[x].name} ${percent(n)}`).join(', ') || 'all of them', !out.length]) }
  const behind = at('balanced', 'score') - at('recipe', 'score')
  rows.push(['No blind recipe comes close to the planner', `${behind.toFixed(1)} smooth stars behind`, behind >= 1])
  console.log('\n6. The targets. A choice counts as reached only if it also matters in half of its cases')
  console.table(Object.fromEntries(rows.map(([want, got, ok]) => [want, { result: got, reached: ok ? 'yes' : 'NO' }])))
}

function log(seed: number, plan: Plan) {
  const run = newRun(seed, start)
  console.log(`need ${run.setup.need}, ship ${run.setup.ship}`)
  while (!run.over) {
    const v = view(run), n = run.commands.length, s = v.stop
    if (s) console.log(`--- ${s.number ? `World ${s.number}, ${s.world.name}, ${N.suns[v.sun!].name.toLowerCase()}` : 'Earth'}: ${s.world.rock ? 'an asteroid' : `flaws ${s.world.traits.map(Number).join('')}`}, ${s.deaths} would die${s.world.wanted ? ', what Earth looks for' : ''}, ${s.loads} supplies${s.offer ? `, offer: ${s.offer.what}` : ''}${s.next ? `. Next: ${s.next.map((g) => `${N.suns[g.sun].name.toLowerCase()} ${g.rock ? 'asteroid' : g.traits.map((x) => (x === null ? '?' : Number(x))).join('')} in ${g.turns}${g.hole ? ' past the black hole' : ''}${g.offer ? `, ${g.offer}` : ''}`).join(' or ')}` : ''}`)
    playTurn(run, plan)
    console.log(`${String(v.turn).padStart(2)}  food ${v.stores.food} energy ${v.stores.energy} materials ${v.stores.materials} sealed ${v.containers} knowledge ${v.knowledge.have}  crews ${v.crews}/${v.beds}  home ${v.home.step - v.home.stored}, children ${v.home.children} | ${run.commands.slice(n, -1).join('; ')}`)
  }
  const r = result(run)
  console.log(`\n${run.over === 'lost' ? 'The ship is lost. ' : ''}${SIDES.map((s) => `${s} ${r[s].count} (${r[s].stars} stars)`).join(', ')}, smooth ${Math.round(score(run) * 100) / 100}`)
  console.log(`At home on arrival: ${run.counts.map((c) => `step ${c.step}${c.lost ? ` -${c.lost}` : ''}`).join(', ')}. Colonies: ${run.colonies.map((c) => `world ${c.stop} ${c.state}`).join(', ') || 'none'}. Learned: ${run.learned.join(', ') || 'nothing'}`)
}
