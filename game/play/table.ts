/* The game as text, for AI actors. PLAYERS MUST NOT READ THIS FILE.
 *
 *   node play/table.ts setup DIR ROUND     a table outside the project: actors get a copy and never see the design
 *   node DIR/play/table.ts SEAT rules | look | "load food; load food; focus build" | fly | new | leave
 *   node play/table.ts count DIR           replay every run in DIR/seats and count it again
 *
 * A seat keeps only the seeds and the commands. The run is played again from them every time.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, containersOf, Refusal, replay, undo, type Run, type Start } from '../src/rules/run.ts'
import { flyOn, nothingLeft, options, rim, seeEnd, view, type Glimpse, type View } from '../src/rules/view.ts'
import { TRAITS } from '../src/rules/world.ts'
import { CARD, choice, comingText, containers, crews, energyUse, foodUse, howTo, lasts, MODULE, noBirth, OFFER, offerNow, ORDER, review, shipLine, sight, tell, worldLine } from '../src/text/words.ts'

type Game = { seed: number; start: Start; commands: string[]; refused: string[]; answers: Record<string, string> }
type Seat = { start: Start; seeds: number[]; games: Game[]; left: boolean }

const HOME = fileURLToPath(new URL('..', import.meta.url)), SEATS = join(HOME, 'seats')
/** Four people, each twice: once with the full delay, once with a first campaign. Each pair has its own worlds. */
const ROUNDS: Record<string, { seats: Record<string, [Start, number[]]> }> = {
  2: { seats: {
    'newcomer-a': ['first', [111, 211, 311]], 'newcomer-b': ['full', [112, 212, 312]], 'veteran-a': ['full', [111, 211, 311]], 'veteran-b': ['first', [112, 212, 312]],
    'explorer-a': ['first', [113, 213, 313]], 'explorer-b': ['full', [114, 214, 314]], 'breaker-a': ['full', [113, 213, 313]], 'breaker-b': ['first', [114, 214, 314]],
  } },
  1: { seats: {
    'newcomer-a': ['first', [101, 201, 301]], 'newcomer-b': ['full', [102, 202, 302]], 'veteran-a': ['full', [101, 201, 301]], 'veteran-b': ['first', [102, 202, 302]],
    'explorer-a': ['first', [103, 203, 303]], 'explorer-b': ['full', [104, 204, 304]], 'breaker-a': ['full', [103, 203, 303]], 'breaker-b': ['first', [104, 204, 304]],
  } },
}
const QUESTIONS: Record<string, string> = {
  fun: '1 to 5. 1 is a waste of time, 3 is an average game, 5 is one you would tell friends about',
  hard: 'the hardest decision: which turn, what were the choices, and what decided it',
  obvious: 'what was obvious, or something you did again and again without thinking',
  best: 'the best moment', worst: 'the worst or most boring moment',
  news: 'did old news ever change what you did? When?', unclear: 'what was unclear, or felt wrong',
  again: 'yes or no: would this person start another run right now? And why',
}

const say = (...lines: string[]) => console.log(lines.join('\n'))
const load = (seat: string): Seat => JSON.parse(readFileSync(join(SEATS, `${seat}.json`), 'utf8'))
const save = (seat: string, s: Seat) => writeFileSync(join(SEATS, `${seat}.json`), `${JSON.stringify(s, null, 1)}\n`)
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const traits = (w: Glimpse) => TRAITS.map((t, i) => `${t} ${w.traits[i] === null ? '?' : w.traits[i] ? 'FLAWED' : 'good'}`).join(', ')

function news(v: View, since: number): string[] {
  const list = v.news.filter((m) => m.arrives > since)
  return list.reverse().map((m) => { const t = tell(v, m); return `  ${t.from}, ${t.age ? `${t.age} ${t.age === 1 ? 'turn' : 'turns'} old` : 'new'}: ${t.text}` })
}

function look(run: Run, since = run.turn - 1): string {
  const v = view(run), y = v.year, out: string[] = []
  if (v.over) return [`=== The run is over, on turn ${v.turn}. ${v.over === 'lost' ? 'Nobody is left aboard, so Ostara won the run. ' : v.winner === 'you' ? 'YOU WON THE RUN. ' : v.winner === 'both' ? 'A draw. ' : 'Ostara won the run. '}You: ${containers(v.score.you)}. Ostara: ${v.score.ostara}.`, ...(v.over === 'time' ? review(v).map((x) => `- ${x}`) : []), ...v.colonies.map((c) => `- ${c.name}: you left ${crews(c.left)}, ${c.alive} alive.`)].join('\n')
  out.push(`=== Turn ${v.turn} of ${v.last}   food ${v.stores.food} (${sign(y.food)})   energy ${v.stores.energy} (${sign(y.energy)})   materials ${v.stores.materials}   hold ${v.stored}/${v.capacity}   crews ${v.crews} (${v.idle} idle), beds ${v.beds}   sealed containers with a code: ${v.containers}`)
  out.push(`  Food: ${foodUse(v)}${lasts(v, 'food') && `. It ${lasts(v, 'food').replace('not enough', 'is not enough')}`}.   Energy: ${energyUse(v)}${lasts(v, 'energy') && `. It ${lasts(v, 'energy').replace('not enough', 'is not enough')}`}.`)
  if (y.hungry) out.push('!! Your people go hungry at the end of this turn.')
  if (noBirth(v)) out.push(`!! ${noBirth(v)}.`)
  if (y.dark.length) out.push(`!! These go dark for this turn, because there is not enough energy: ${y.dark.map((h) => h.module).join(', ')}.`)
  if (shipLine(v)) out.push(shipLine(v))
  const fresh = news(v, since)
  if (fresh.length) out.push('NEWS', ...fresh)
  out.push('SHIP', `  ${v.hexes.map((h) => `${h.q},${h.r} ${h.job ? `(${h.job.what === 'hull' ? 'hull' : h.job.what}, ready on turn ${h.job.done})` : h.module ? h.module + (['farm', 'reactor', 'workshop'].includes(h.module) ? (h.dark ? ' [GOES DARK]' : h.crew ? (h.works ? ' [crew]' : ' [crew, starts next turn]') : ' [NO CREW]') : h.module === 'homes' ? ` [${h.beds} beds]` : '') : 'EMPTY'}`).join(' | ')}`)
  if (v.extra) out.push(`  In work outside the hull, on ${v.extra.q},${v.extra.r}: ${MODULE[v.extra.what]}, ready on turn ${v.extra.done}`)
  out.push('ORDERS', ...v.orders.map((o) => `  ${ORDER[o.kind]} (${o.kind}): ${choice(v, o).join(' ')}`))
  out.push(`OSTARA  ${v.ostara ? `${crews(v.ostara.crews)}, ${v.ostara.hull} hexes on turn ${v.ostara.at}` : 'no report yet'}`)
  if (v.stop) {
    const s = v.stop
    out.push(`STOP ${s.number}: ${s.world.name}. ${sight(v)}`, `  ${worldLine(v)}`, ...(s.offer ? [`  OFFER: ${OFFER[s.offer.what].name}. ${OFFER[s.offer.what].story(s.offer.order ? ORDER[s.offer.order] : '')} ${s.offer.answer ? `You said ${s.offer.answer}.` : s.offer.problem ?? offerNow(v)}`] : []), `  Loads left: ${s.loads}. ${s.left ? `You leave ${crews(s.left)} here. ` : ''}Focus card: ${s.focus ? CARD[s.focus].name : 'not picked'}.`)
    if (s.next) out.push(`  Routes, both reach the next world on turn ${s.next.turn}:`, ...s.next.worlds.map((w, i) => `    ${i ? 'right' : 'left'}: ${w.name}. ${traits(w)}.${w.offer ? ` ${OFFER[w.offer].far}.` : ''}${s.route === i ? '   <- your route' : ''}`))
    else out.push('  No other stop before the end.')
  } else if (v.flight) out.push(`FLYING to ${v.flight.world.name}, there on turn ${v.flight.turn}. ${traits(v.flight.world)}.${v.flight.world.offer ? ` ${OFFER[v.flight.world.offer].far}.` : ''} Card: ${CARD[v.flight.focus!].name}`)
  out.push(`COMING  ${v.coming.map((c) => `turn ${c.turn}: ${comingText(c)}`).join(' | ')}`)
  out.push(...commands(run, v))
  return out.join('\n')
}

const bedNote = (run: Run) => (h: { q: number; r: number }) => {
  const o = options(run, h.q, h.r), b = (w: string) => o.find((x) => x.what === w)?.beds ?? 0
  return `${h.q},${h.r} (homes here: ${sign(b('homes'))} beds${b('reactor') ? `, a reactor or workshop here: ${b('reactor')}` : ''})`
}

function commands(run: Run, v: View): string[] {
  const out: string[] = []
  if (nothingLeft(v)) out.push('> finish   Every order is closed. This flies to the end at once.' + (v.missed.length ? ` You would miss the offer of ${v.missed.join(' and ')}.` : '') + ' Or play on, to see your people through.')
  if (!run.jobs.length) {
    const inside = v.hexes.filter((h) => !h.job && h.module !== 'antenna'), empty = inside.filter((h) => !h.module)
    const show = (h: { q: number; r: number }) => options(run, h.q, h.r)
    const costs = (list: ReturnType<typeof show>) => list.map((o) => `${o.what} ${o.cost}`).join(', ')
    const beds = bedNote(run)
    if (empty.length) out.push(`> build HEX MODULE   on an empty hex: ${empty.map(beds).join(' ')}. Materials: ${costs(show(empty[0]))}`)
    out.push(`> build HEX MODULE   to change a module into another one, the same price: ${MODULE.farm}, ${MODULE.homes}, ... The lab and the telescope too, not the antenna`)
    const edge = rim(run)
    const quiet = edge.filter((h) => (show(h).find((x) => x.what === 'reactor')?.beds ?? 0) === 0)
    if (edge.length) out.push(`> build HEX hull, or a module together with a new empty room: ${edge.length} places touch the ship, for example ${quiet.slice(-3).map(beds).join(' ')}. Materials: ${costs(show(edge[0]))}   (places: list them all)`)
  }
  out.push(`> crew HEX on | crew HEX off   ${v.idle} idle`)
  for (const o of v.orders) if (!o.problem) out.push(`> claim ${o.kind}`)
  if (v.stop) {
    if (v.stop.offer?.asks) for (const a of ['yes', 'no'] as const) out.push(`> offer ${a}   ${OFFER[v.stop.offer.what][a].join(': ')}`)
    if (v.stop.loads) out.push('> load food | load energy | load materials   (add a number for more loads)')
    if (v.stop.number > 1) out.push('> leave N   N crews stay here for good')
    if (!v.stop.focus) out.push('> focus build | focus grow | focus scout')
    if (v.stop.next) out.push('> route left | route right')
  }
  if (v.containers) out.push('> open food | open energy | open materials   one container')
  out.push('> end   one turn     > fly   end turns until something needs you     > any time: look, news (all of it), undo, drop STORE N, rules')
  return out
}

const asking = (g: Game) => ['The run is over. Answer as the person you play, then decide what this person does next:',
  ...Object.entries(QUESTIONS).filter(([k]) => !g.answers[k]).map(([k, q]) => `> answer ${k} = ...   ${q}`)].join('\n')

function play(seat: string, words: string[]) {
  const s = load(seat), text = words.join(' ').trim()
  if (text === 'rules') return say(howTo(load(seat).start))
  if (s.left) return say('You have left the table. You are finished.')
  if (!s.games.length) s.games.push({ seed: s.seeds[0], start: s.start, commands: [], refused: [], answers: {} })
  const g = s.games.at(-1)!
  let run = replay(g.seed, g.start, g.commands)
  if (run.over) {
    const answers = text.split(/;\s*(?=answer \w+\s*=)/).map((x) => x.match(/^answer (\w+)\s*=\s*([\s\S]+)$/))
    if (answers[0]) {
      for (const m of answers) if (m && QUESTIONS[m[1]]) g.answers[m[1]] = m[2]
      save(seat, s)
    } else if ((text === 'new' || text === 'leave') && Object.keys(QUESTIONS).every((k) => g.answers[k])) {
      if (text === 'leave' || s.games.length >= s.seeds.length) {
        s.left = true
        save(seat, s)
        return say('Thank you for playing. You are finished.')
      }
      s.games.push({ seed: s.seeds[s.games.length], start: s.start, commands: [], refused: [], answers: {} })
      save(seat, s)
      return say('A new run, with other worlds.', look(replay(s.seeds[s.games.length - 1], s.start, []), 0))
    }
    if (Object.keys(QUESTIONS).some((k) => !g.answers[k])) return say(look(run), asking(g))
    return say('> new     start another run, with other worlds', '> leave   stop playing. Both are fine: do what this person would do now')
  }
  const from = run.turn
  let all = false
  for (const command of text.split(';').map((x) => x.trim()).filter(Boolean)) {
    if (command === 'look') continue
    if (command === 'news') { all = true; continue }
    if (command === 'places') { say(`Places for a new room: ${rim(run).map(bedNote(run)).join(' ')}`); continue }
    try {
      if (command === 'fly') {
        const n = run.commands.length, why = flyOn(run)
        say(`You fly on to turn ${run.turn}: ${why}.`)
        g.commands.push(...run.commands.slice(n))
      } else if (command === 'finish') {
        if (!nothingLeft(view(run))) { say('NO: you still have something to claim.'); break }
        const n = run.commands.length
        seeEnd(run)
        g.commands.push(...run.commands.slice(n))
      } else if (command === 'undo') {
        const back = undo(run)
        if (!back) { say('NO: there is nothing to take back, or you have learned something since.'); break }
        run = back
        g.commands.pop()
      } else {
        act(run, command)
        g.commands.push(run.commands.at(-1)!)
      }
    } catch (e) {
      if (!(e instanceof Refusal)) throw e
      g.refused.push(`${run.turn}: ${command}: ${e.message}`)
      say(`NO, "${command}" did not work: ${e.message} Everything before it counts, nothing after it.`)
      break
    }
    if (run.over) break
  }
  save(seat, s)
  const again = run.turn === from && text !== 'look' // the same turn: its news has been read
  say(look(run, all ? 0 : again ? run.turn : Math.min(from, run.turn - 1)))
  if (run.over) say(asking(g))
}

function count(dir: string) {
  for (const file of readdirSync(join(dir, 'seats')).sort()) {
    const s: Seat = JSON.parse(readFileSync(join(dir, 'seats', file), 'utf8'))
    for (const [i, g] of s.games.entries()) {
      const run = replay(g.seed, g.start, g.commands)
      say(`\n${file.replace('.json', '')}, run ${i + 1}, seed ${g.seed}, ${g.start}: ${run.over ? `you ${containersOf(run, 'you')}, Ostara ${containersOf(run, 'ostara')}` : `not finished, turn ${run.turn}`}, hungry ${run.hungry}, crews ${run.crews}, hull ${run.hexes.length}, ${g.commands.length} commands, ${g.refused.length} refused`)
      for (const o of run.orders) say(`  ${o.kind}: ${o.claims.map((c) => `${c.who} ${c.grade} on ${c.sent}`).join(', ')} -> ${o.decided?.winner ?? 'nobody'}, first ${o.first?.who ?? '-'} +${o.first?.bonus ?? 0}`)
      for (const [k, a] of Object.entries(g.answers)) say(`  ${k}: ${a}`)
    }
    say(s.left ? '  left the table' : '  still sitting')
  }
}

const [first = '', ...rest] = process.argv.slice(2)
if (first === 'setup') {
  const [dir, round] = rest
  if (!dir || !ROUNDS[round]) throw new Error('setup DIR ROUND')
  if (existsSync(join(dir, 'seats'))) throw new Error(`${dir} has a table already`)
  mkdirSync(join(dir, 'seats'), { recursive: true })
  for (const part of ['src/rules', 'src/text', 'play/table.ts', 'package.json']) cpSync(join(HOME, part), join(dir, part), { recursive: true })
  for (const [seat, [start, seeds]] of Object.entries(ROUNDS[round].seats)) writeFileSync(join(dir, 'seats', `${seat}.json`), `${JSON.stringify({ start, seeds, games: [], left: false }, null, 1)}\n`)
  say(`Round ${round}: ${Object.keys(ROUNDS[round].seats).join(', ')} in ${dir}`)
} else if (first === 'count') count(rest[0])
else if (/^[a-z]+-[a-z]$/.test(first) && existsSync(join(SEATS, `${first}.json`))) play(first, rest.length ? rest : ['look'])
else say('Say your seat and a command, for example: newcomer-a look')
