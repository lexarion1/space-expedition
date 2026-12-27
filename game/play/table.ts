/* The game as text, for AI actors. PLAYERS MUST NOT READ THIS FILE.
 *
 *   node play/table.ts setup DIR ROUND     a table outside the project: actors get a copy and never see the design
 *   node DIR/play/table.ts SEAT rules | look | "load food; load food; route left" | fly | new | leave
 *   node play/table.ts count DIR           replay every run in DIR/seats and count it again
 *
 * A seat keeps only the seeds and the commands. The run is played again from them every time.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { N } from '../src/rules/numbers.ts'
import { act, CREWED, Refusal, replay, STORES, undo, type Run, type Start } from '../src/rules/run.ts'
import { flyOn, options, rim, view, type Glimpse, type View } from '../src/rules/view.ts'
import { TRAITS } from '../src/rules/world.ts'
import { askWords, better, cap, colonyNote, comingText, count as amount, crews, dangerLine, energyUse, flightLine, foodUse, helpsWhen, homeAhead, HOLE, howTo, improvementLine, kinds, lastLetter, lasts, lastWord, list, MODULE, NEED, nextStar, nextTime, noBirth, OFFER, offerGains, offerNow, review, shipLine, shortage, SIDE, SIDES, sight, STATE, stepName, steps, story, SUN, sunLine, sunSight, supplies, tell, turns, verdict, wantedLine } from '../src/text/words.ts'

type Game = { seed: number; start: Start; commands: string[]; refused: string[]; answers: Record<string, string> }
type Seat = { start: Start; seeds: number[]; games: Game[]; left: boolean }

const HOME = fileURLToPath(new URL('..', import.meta.url)), SEATS = join(HOME, 'seats')
/** Four people, each twice: once in a first campaign, once in a later one. Each pair has its own worlds. Rounds 1 to 3 were played under other rules. */
const ROUNDS: Record<string, Record<string, [Start, number[]]>> = {
  4: {
    'newcomer-a': ['first', [141, 241, 341]], 'newcomer-b': ['full', [142, 242, 342]], 'veteran-a': ['full', [141, 241, 341]], 'veteran-b': ['first', [142, 242, 342]],
    'explorer-a': ['first', [143, 243, 343]], 'explorer-b': ['full', [144, 244, 344]], 'breaker-a': ['full', [143, 243, 343]], 'breaker-b': ['first', [144, 244, 344]],
  },
}
const QUESTIONS: Record<string, string> = {
  fun: '1 to 5. 1 is a waste of time, 3 is an average game, 5 is one you would tell friends about',
  hard: 'the hardest decision: which turn, what were the choices, and what decided it',
  obvious: 'what was obvious, or something you did again and again without thinking',
  empty: 'on which turns did you have nothing to do, or nothing worth doing?',
  best: 'the best moment', worst: 'the worst or most boring moment',
  sides: 'the class, the new worlds and your ship: did they pull at each other? Which one did you give up, and when?',
  news: 'did a letter ever change what you did? When?', unclear: 'what was unclear, or felt wrong',
  again: 'yes or no: would this person start another run right now? And why',
}

const say = (...lines: string[]) => console.log(lines.join('\n'))
const load = (seat: string): Seat => JSON.parse(readFileSync(join(SEATS, `${seat}.json`), 'utf8'))
const save = (seat: string, s: Seat) => writeFileSync(join(SEATS, `${seat}.json`), `${JSON.stringify(s, null, 1)}\n`)
const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
const traits = (w: Glimpse) => TRAITS.map((t, i) => `${t} ${w.traits[i] === null ? '?' : w.traits[i] ? '✕' : '✓'}`).join(', ')
const world = (v: View, w: Glimpse) => `${w.name}${w.rock ? ', an asteroid' : ''}: ${traits(w)}.${w.loads === null ? '' : ` ${supplies(w.loads)}.`}${w.offer ? ` ${OFFER[w.offer].far}.` : ''}${w.wanted === null ? '' : w.wanted ? ` Earth looks for such a world.` : ` It is not what Earth looks for (${NEED[v.need].looks}).`}`
/** The way to this world, and what waits at home then. */
const way = (v: View, w: Glimpse) => [`${flightLine(w)}, you land on turn ${w.land}. ${w.newSun ? sunLine(w.sun) : ''}`.trim(), `    on Earth then: “${stepName(v.need, w.home.step)}”, step ${w.home.step}${w.home.stored ? `, and ${w.home.stored} in store` : ''}. ${homeAhead(v, w).text}${w.ready.length ? ` Ready for Earth by then: ${list(w.ready)}.` : ''}`]

function news(v: View, since: number): string[] {
  const list = v.news.filter((m) => m.arrives > since)
  return list.reverse().map((m) => { const t = tell(v, m); return `  ${t.from}, ${t.age ? `${turns(t.age)} ago` : 'now'}: ${t.text}${t.gain ? ` (${t.gain})` : ''}` })
}

const sides = (v: View) => SIDES.map((x) => { const n = v.sides[x], next = nextStar(v, x); return `${SIDE[x].name}: ${SIDE[x].count(n.count)} ${stars(n.stars)}${next && x !== 'class' ? `, next star at ${next}` : ''}` }).join('   ')

function look(run: Run, since = run.turn - 1): string {
  const v = view(run), y = v.year, out: string[] = [], a = homeAhead(v), h = v.home
  if (v.over) return [`=== ${v.over === 'lost' ? 'Nobody is left aboard' : `You have reached the edge. ${SIDES.reduce((n, x) => n + v.sides[x].stars, 0)} of 9 stars`}, on turn ${v.turn}.`, verdict(v),
    ...SIDES.map((x) => `- ${SIDE[x].name}: ${SIDE[x].count(v.sides[x].count)} ${stars(v.sides[x].stars)}. ${review(v, x)}`), `The teacher: ${lastLetter(v)}`, ...(lastWord(v) ? [`A message without a name: ${lastWord(v)}`] : []), ...(nextTime(v) ? [`${v.over === 'lost' ? 'Next time' : 'What was still possible'}: ${nextTime(v)}`] : [])].join('\n')
  const at = v.stop ? (v.stop.number ? `at world ${v.stop.number} of ${N.worlds}, ${v.stop.world.name}` : 'on Earth') : v.flight?.world ? `on the way to ${v.flight.world.name}` : 'on the way to the edge'
  out.push(`=== Turn ${v.turn}, ${at}${v.sun ? `, ${SUN[v.sun].name}` : ''}`, sides(v))
  if (shipLine(v)) out.push(shipLine(v))
  out.push(`${NEED[v.need].name.toUpperCase()}   now “${stepName(v.need, h.step)}”, step ${h.step} of ${N.lost.length - 1}${h.stored ? `, and ${h.stored} in store` : ''}. It gets 1 step worse every ${turns(h.every)}, next in ${turns(h.next)}. ${h.ahead ? `${a.when}, on turn ${h.ahead.turn}: “${stepName(v.need, h.ahead.step)}”, step ${h.ahead.step}. ${a.text}` : 'How it is when you land depends on your route: see NEXT.'}`)
  out.push(`STORAGE   food ${v.stores.food} (${sign(y.food)}: ${foodUse(v)})${lasts(v, 'food') && `, ${lasts(v, 'food')}`}   energy ${v.stores.energy} (${sign(y.energy)}: ${energyUse(v)})${lasts(v, 'energy') && `, ${lasts(v, 'energy')}`}   materials ${v.stores.materials}   ${v.capacity - v.stored} of ${v.capacity} places free   sealed containers: ${v.containers}`)
  out.push(`CREWS   ${v.crews}, ${v.idle} without work, beds for ${v.beds}. ${noBirth(v) ? `${noBirth(v)}.` : `The next one grows up on turn ${v.bornAt}.`}`)
  out.push(`KNOWLEDGE   ${v.knowledge.have} (${sign(v.knowledge.each)})${v.tree.some((x) => x.state === 'learned') ? `. Learned: ${v.tree.filter((x) => x.state === 'learned').map((x) => x.name).join(', ')}` : ''}${v.engines.turns ? `. Every flight is ${turns(v.engines.turns)} shorter` : ''}`)
  if (shortage(v)) out.push(`!! ${shortage(v)}`)
  if (y.dark.length) out.push(`!! Not enough energy: ${kinds(y.dark.map((x) => x.module!))} will be dark at the end of this turn.`)
  const fresh = news(v, since)
  if (fresh.length) out.push('LETTERS', ...fresh)
  const work = (x: View['hexes'][number]) => (x.dark ? ' [GOES DARK]' : x.module === 'homes' ? ` [${x.beds} beds]` : !CREWED.includes(x.module!) || (!x.crew && !x.waits) ? '' : x.dim && x.module === 'workshop' ? ' [was dark, no use now]' : x.works ? ' [crew]' : x.crew ? ' [crew, starts next turn]' : ' [NO CREW]')
  out.push(`SHIP, room by room\n  ${v.hexes.map((x) => `${x.q},${x.r} ${x.job ? `(${x.job.what === 'hull' ? 'empty room' : x.job.what}, ready on turn ${x.job.done})` : x.module ? x.module + work(x) : 'EMPTY'}`).join(' | ')}`)
  if (v.extra) out.push(`  Your people are building outside, at ${v.extra.q},${v.extra.r}: ${v.extra.what === 'hull' ? 'a new empty room' : `a new room with ${v.extra.what === 'homes' ? '' : 'a '}${v.extra.what}`}, ready on turn ${v.extra.done}`)
  if (v.colonies.length) out.push('COLONIES', ...v.colonies.map((c) => `  ${c.id}. ${c.name}: ${c.state === 'dead' ? STATE.dead : `${STATE[c.state]}, ${crews(c.alive)}. ${colonyNote(c).text}.${c.wanted ? ` ${wantedLine(c)}` : ''}`}`))
  const s = v.stop
  if (s) {
    if (s.number) out.push(`${s.world.name.toUpperCase()}   ${[s.world.rock ? 'An asteroid.' : '', sunSight(v), sight(v)].filter(Boolean).join(' ')}`, `  ${TRAITS.map((t, i) => `${t} ${s.world.traits[i] ? '✕' : '✓'}`).join(', ')}. ${dangerLine(s.world.traits, s)}${s.world.wanted ? ` ${wantedLine(v.colonies.find((c) => c.here))}` : ''}`)
    else out.push(`EARTH   ${sight(v)}`)
    if (s.offer) { const o = OFFER[s.offer.what]; out.push(`  OFFER. ${o.name}. ${story(v)} ${s.offer.answer ? `You said: ${o[s.offer.answer].label}.` : s.offer.yes && s.offer.no ? s.offer.yes : offerNow(v)}`) }
    out.push(`  ${s.loads ? `${supplies(s.loads)} left to take` : 'No supplies left here'}.${s.send.given.length ? ` ${s.send.given.length === 1 ? 'A container has' : 'Containers have'} left for ${list(s.send.given)}.` : ''}`)
    if (s.next) out.push('NEXT', ...s.next.flatMap((w, i) => { const [first, ...rest] = way(v, w); return [`  ${i ? 'right' : 'left'}: ${world(v, w)}${s.route === i ? '   <- your choice' : ''}`, `    ${first}`, ...rest] }))
    else out.push(`NEXT   the edge, on turn ${s.edge!.land}. This is the last world.`)
  } else if (v.flight) out.push(v.flight.world ? `FLIGHT   ${turns(v.flight.left)} of ${v.flight.of} left, you land on turn ${v.flight.turn}.${v.flight.hole ? ` ${HOLE.name}: ${HOLE.story}` : ''} ${world(v, v.flight.world)}` : `FLIGHT   you are at the edge on turn ${v.flight.turn}.`)
  out.push(`COMING   ${v.coming.map((c) => `turn ${c.turn}: ${comingText(c)}`).join(' | ')}`, ...commands(run, v))
  return out.join('\n')
}

const bedNote = (run: Run) => (h: { q: number; r: number }) => {
  const o = options(run, h.q, h.r), b = (w: string) => o.find((x) => x.what === w)?.beds ?? 0
  return `${h.q},${h.r} (homes here: ${sign(b('homes'))} beds${b('reactor') ? `, a reactor or workshop here: ${sign(b('reactor'))} beds` : ''})`
}

function commands(run: Run, v: View): string[] {
  const out: string[] = [], s = v.stop
  if (!run.jobs.length) {
    const empty = v.hexes.filter((h) => !h.job && !h.module), edge = rim(run), show = (h: { q: number; r: number }) => options(run, h.q, h.r).map((o) => `${o.what} ${o.cost}`).join(', '), beds = bedNote(run)
    if (empty.length) out.push(`> build PLACE WHAT   in an empty room: ${empty.map(beds).join(' ')}. Materials: ${show(empty[0])}. ${turns(N.moduleTurns)}`)
    out.push('> build PLACE WHAT   to turn a room into another kind, for the same price. Not the antenna')
    if (edge.length) out.push(`> build PLACE hull | WHAT   a new empty room on the outside of the ship (${turns(N.hexTurns)}), or one with something in it (${turns(N.hexTurns + N.moduleTurns)}). ${edge.length} places, for example ${edge.slice(-3).map(beds).join(' ')}. Materials: ${show(edge[0])}   (places: list them all)`)
  }
  out.push(`> crew PLACE on | crew PLACE off   ${v.idle} without work`)
  for (const c of v.colonies) {
    if (!c.ask.problem) { const w = askWords(v, c); out.push(`> ask ${c.id}   ${c.ask.hurried ? 'hurry' : 'ask'} ${c.name}: ${w.gain}. ${w.cost}`) }
  }
  const learn = v.tree.filter((x) => !x.problem), later = v.tree.filter((x) => x.state === 'open' && x.problem)
  for (const x of learn) out.push(`> improve ${x.key}   ${x.name}, for ${x.price} knowledge: ${doing(v, x)}`)
  if (later.length) out.push(`  Not enough knowledge yet: ${later.map((x) => `${x.name} ${x.price}`).join(', ')}   (tree: all improvements)`)
  if (s) {
    if (s.offer?.asks) for (const a of ['yes', 'no'] as const) { const x = OFFER[s.offer.what][a]; out.push(`> offer ${a}   ${x.label}: ${offerGains(v, a).map((g) => g.text).join(', ')}${s.offer[a] ? `. Not possible: ${s.offer[a]}` : ''}`) }
    if (s.loads) out.push(`> load food | load energy | load materials   ${N.load} each. Add a number for more: load food 2`)
    if (s.number) out.push('> leave NUMBER   so many crews stay here for good')
    if (s.number && s.send.left) {
      const weak = v.colonies.filter((c) => !c.help), ways = [...STORES.filter((x) => v.stores[x] >= N.container), ...(v.containers ? ['container'] : [])]
      if (!s.send.container || !s.send.hold || weak.length) out.push(`  ${cap(amount(s.send.left, 'container'))}${s.send.given.length ? ' more' : ''} can leave from this world, for Earth or for a colony:`)
      if (!s.send.container) out.push(`> home container   a sealed container for Earth: ${better(N.containerSteps, s.send.counts)}`)
      if (!s.send.hold) out.push(`> home hold   ${N.container} ${N.needs[v.need].store} from your storage for Earth: ${better(N.containerSteps, s.send.counts)}`)
      for (const c of weak) out.push(`${ways.length ? `> help ${c.id} ${ways.join(' | ')}` : `  help ${c.id} (you do not have enough now)`}   ${c.name} becomes strong, for ${N.container} food, energy or materials, or for a sealed container: ${N.points[0] - N.points[1]} point more`)
    }
    if (s.next) out.push('> route left | route right')
  }
  if (v.containers) out.push(`> open food | open energy | open materials   one sealed container: ${N.container} of it`)
  out.push('> end   one turn     > fly   end turns until something needs you     > any time: look, news (all letters), tree, undo, drop WHAT NUMBER, rules')
  return out
}

/** What an improvement does, and when it helps this ship. */
function doing(v: View, x: View['tree'][number]): string {
  const { text, off } = helpsWhen(v, x)
  return `${improvementLine(x)}${x.state === 'learned' || x.state === 'closed' ? '' : off ? ` It does nothing now: ${text}.` : ` ${cap(text)}.`}`
}
/** All improvements, room by room. */
const tree = (v: View) => ['BETTER ROOMS', ...v.tree.map((x) => `  ${cap(MODULE[x.room])}, level ${x.level === 2 ? 2 : 3}: ${x.name} (${x.key}), ${x.price} knowledge. ${doing(v, x)} ${x.state === 'learned' ? 'LEARNED' : x.problem ?? 'You can pay for it now.'}`)]

const asking = (g: Game) => ['The run is over. Answer as the person you play, then decide what this person does next:',
  ...Object.entries(QUESTIONS).filter(([k]) => !g.answers[k]).map(([k, q]) => `> answer ${k} = ...   ${q}`)].join('\n')

function play(seat: string, words: string[]) {
  const s = load(seat), text = words.join(' ').trim()
  if (text === 'rules') return say(howTo(s.start))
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
    if (command === 'tree') { say(...tree(view(run))); continue }
    if (command === 'places') { say(`Places for a new room: ${rim(run).map(bedNote(run)).join(' ')}`); continue }
    try {
      if (command === 'fly') {
        const n = run.commands.length, why = flyOn(run)
        say(`You fly on to turn ${run.turn}: ${why}.`)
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
  const again = run.turn === from && text !== 'look' // the same turn: its letters have been read
  say(look(run, all ? 0 : again ? run.turn : Math.min(from, run.turn - 1)))
  if (run.over) say(asking(g))
}

function count(dir: string) {
  for (const file of readdirSync(join(dir, 'seats')).sort()) {
    const s: Seat = JSON.parse(readFileSync(join(dir, 'seats', file), 'utf8'))
    for (const [i, g] of s.games.entries()) {
      const run = replay(g.seed, g.start, g.commands), v = view(run), n = (what: string) => g.commands.filter((c) => c.startsWith(what)).length
      say(`\n${file.replace('.json', '')}, run ${i + 1}, seed ${g.seed}, ${g.start}: ${v.over ? `${v.over === 'lost' ? 'lost the ship' : `${SIDES.reduce((x, y) => x + v.sides[y].stars, 0)} stars`}, ${SIDES.map((x) => `${x} ${v.sides[x].count} (${v.sides[x].stars})`).join(', ')}` : `not finished, turn ${v.turn}`}, hungry ${v.log.filter((l) => l.hungry).length} times, ${g.commands.length} commands, ${g.refused.length} refused`)
      say(`  containers home ${n('home')}, asked ${n('ask')}, helped ${n('help')}, built ${n('build')}, ends of a turn ${n('end')}`, `  suns: ${v.suns.map((x) => (x.pair && x.picked !== null ? SUN[x.pair[x.picked]].name : '-')).join(', ')}. ${turns(v.outside)} outside. Learned: ${run.learned.join(', ') || 'nothing'}`, ...v.colonies.map((c) => `  ${c.name}: left ${c.left}, ${c.state}${c.sent ? `, ${steps(c.sent.steps)} on turn ${c.sent.turn}${c.sent.hurried ? ', hurried' : ''}` : ''}`))
      for (const [k, a] of Object.entries(g.answers)) say(`  ${k}: ${a}`)
    }
    say(s.left ? '  left the table' : '  still sitting')
  }
}

const [first = '', ...rest] = process.argv.slice(2)
if (first === 'setup') {
  const [dir, round] = rest
  if (!dir || !ROUNDS[round]) throw new Error(`setup DIR ROUND, with one of these rounds: ${Object.keys(ROUNDS).join(', ')}`)
  if (existsSync(join(dir, 'seats'))) throw new Error(`${dir} has a table already`)
  mkdirSync(join(dir, 'seats'), { recursive: true })
  for (const part of ['src/rules', 'src/text', 'play/table.ts', 'package.json']) cpSync(join(HOME, part), join(dir, part), { recursive: true })
  for (const [seat, [start, seeds]] of Object.entries(ROUNDS[round])) writeFileSync(join(dir, 'seats', `${seat}.json`), `${JSON.stringify({ start, seeds, games: [], left: false }, null, 1)}\n`)
  say(`Round ${round}: ${Object.keys(ROUNDS[round]).join(', ')} in ${dir}`)
} else if (first === 'count') count(rest[0])
else if (/^[a-z]+-[a-z]$/.test(first) && existsSync(join(SEATS, `${first}.json`))) play(first, rest.length ? rest : ['look'])
else say('Say your seat and a command, for example: newcomer-a look')
