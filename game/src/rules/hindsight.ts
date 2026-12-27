/** What one other decision would have brought. A run is only its seed and its commands, so after the end it can be played again with one of them changed, and everything else as it was. */
import { N } from './numbers.ts'
import { act, ask, colonyHere, dangers, helpProblem, newRun, Refusal, result, sendProblem, STORES, type Run, type Side, type Store } from './run.ts'
import type { Offer } from './world.ts'

/**
 * One decision, on this turn, and how the three sides would have ended with the other one. name: the world or the colony.
 * ask: you ask this colony for its delivery on this turn, and not later or never. hurried: it is not ready yet. wait: you asked on this turn, and ask on the turn until, or never at all.
 * send: a container more for Earth from this world, sealed or from the storage. help: the same for a colony that struggles, to is its name, store is what it gets.
 * stay: n crews more on this world, and dead of them would have died. less: n crews fewer than all whom you left there. all: nobody at all. answer: what you said to the offer.
 */
export interface Missed { what: 'ask' | 'wait' | 'send' | 'help' | 'stay' | 'less' | 'answer'; name: string; turn: number; until: number | null; hurried: boolean; n: number; dead: number; all: boolean; sealed: boolean; to: string; store: Store | null; offer: Offer | null; answer: 'yes' | 'no' | null; sides: Record<Side, { count: number; stars: number }> }
/** say: the command that comes before the one with the number at. out: the numbers of those that are left out. */
type Change = Omit<Missed, 'sides'> & { at: number; say: string | null; out: readonly number[] }
const none = { until: null, hurried: false, n: 0, dead: 0, all: false, sealed: false, to: '', store: null, offer: null, answer: null, out: [] }

const SIDES: Side[] = ['class', 'worlds', 'ship']
const stars = (r: Missed['sides']) => SIDES.reduce((n, x) => n + r[x].stars, 0)
/** Stars, with linear steps between them: to compare two ends with the same stars. */
const near = (r: Missed['sides']) => SIDES.reduce((sum, x) => { const n = r[x].count, k = N.stars[x].filter((y) => n >= y).length, [a, b] = [N.stars[x][k - 1] ?? 0, N.stars[x][k]]; return sum + k + (b ? (n - a) / (b - a) : 0) }, 0)

const tries = (run: Run, command: string) => { try { act(run, command); return true } catch (e) { if (!(e instanceof Refusal)) throw e; return false } }

/** Everything that could have been done in another way, one thing at a time: what is not in this list, nextTime() in words.ts may not speak of. names: the colony that each command speaks to, because its number may be another one then. null: the commands do not lead to this end. */
function changes(end: Run): { all: Change[]; names: (string | null)[] } | null {
  const run = newRun(end.seed, end.start, end.setup), all: Change[] = [], names: (string | null)[] = [], asked = new Map<string, { turn: number; out: number[] }>() // asked: when you asked a colony, and with which command
  let left: number[] = [], more: [number, number][] = [] // on this world. left: the commands that left people here, because several of them are one decision. more: where somebody more could have stayed, and how many were aboard then: an answer, or a delivery, can make that impossible
  for (const [at, command] of end.commands.entries()) {
    const [verb, a = ''] = command.split(' '), turn = run.turn, here = colonyHere(run), name = run.world.name
    names.push(['ask', 'help'].includes(verb) ? run.colonies[Number(a) - 1]?.name ?? null : null)
    if (verb === 'leave') left.push(at)
    if (['offer', 'ask', 'help', 'end'].includes(verb) && run.atStop && run.stop > 0) more.push([at, run.crews])
    if (verb === 'ask') { asked.set(names[at]!, { turn, out: [at] }); all.push({ ...none, what: 'wait', name: names[at]!, turn, at, out: [at], say: null }) }
    if (verb === 'offer') all.push({ ...none, what: 'answer', name, turn, at, out: [at], say: `offer ${a === 'yes' ? 'no' : 'yes'}`, offer: run.offer, answer: a === 'yes' ? 'yes' : 'no' })
    if (command === 'end') {
      for (const [i, c] of run.colonies.entries()) {
        const was = asked.get(c.name), x = ask(run, was ? { ...c, sent: null, state: 'strong' } : c), hurried = x.hurried // if you have asked already, the other run says if you still can
        if (!x.problem) all.push({ ...none, name: c.name, at, say: `ask ${i + 1}`, hurried, ...(was ? { what: 'wait', turn: was.turn, until: turn, out: was.out } : { what: 'ask', turn }) })
      }
      if (run.atStop && run.stop > 0) {
        for (const from of ['container', 'hold'] as const) if (!sendProblem(run, from)) all.push({ ...none, what: 'send', name, turn, at, say: `home ${from}`, sealed: from === 'container' })
        for (const [i, c] of run.colonies.entries()) if (c.state === 'struggling') for (const gift of ['container', ...STORES] as const) if (!helpProblem(run, c, gift)) all.push({ ...none, what: 'help', name, turn, at, say: `help ${i + 1} ${gift}`, sealed: gift === 'container', store: gift === 'container' ? null : gift, to: c.name })
        const deaths = dangers(run).deaths, before = here?.left ?? 0
        for (const [i, crews] of more.reverse()) for (let n = 1; n <= crews - N.mustStay; n++) all.push({ ...none, what: 'stay', name, turn, at: i, say: `leave ${n}`, n, dead: Math.min(before + n, deaths) - Math.min(before, deaths) })
        for (let n = 1; n <= before; n++) all.push({ ...none, what: 'less', name, turn, at: left[0], out: left, say: n < before ? `leave ${before - n}` : null, n, all: n === before })
      }
      [left, more] = [[], []]
    }
    if (!tries(run, command)) return null
  }
  return JSON.stringify(result(run)) === JSON.stringify(result(end)) ? { all: [...all.filter((x) => !x.hurried), ...all.filter((x) => x.hurried)], names } : null // of two that bring the same, the one that hurries nobody
}
const BIG = ['end', 'route', 'leave', 'offer', 'home', 'ask', 'help']
/** The run with this change. What a colony cannot do any more is left out, and so is a room or a supply that the ship cannot pay for. null: then another of the big decisions would not be possible, so the two ends cannot be compared. */
function other(end: Run, names: (string | null)[], x: Change): Run | null {
  const run = newRun(end.seed, end.start, end.setup), id = (name: string) => run.colonies.findIndex((c) => c.name === name)
  for (const [i, command] of end.commands.entries()) {
    if (run.over) break
    if (i === x.at && x.say && !tries(run, x.say)) return null
    if (x.out.includes(i)) continue
    const name = names[i], here = name === null ? command : id(name) < 0 ? null : command.replace(/\d+/, `${id(name) + 1}`)
    if (here && !tries(run, here) && BIG.includes(command.split(' ')[0]) && !(name && [x.name, x.to].includes(name))) return null
  }
  return run.over ? run : null
}
/** The one decision that would have changed the most, if it would have cost no side a star. null: there is none that would have made the end better. */
export function hindsight(end: Run): Missed | null {
  if (end.over !== 'time') return null
  const was = result(end), could = changes(end)
  let best: Missed | null = null
  for (const x of could?.all ?? []) {
    const run = other(end, could!.names, x)
    if (run?.over !== 'time') continue
    const sides = result(run), { at: _, say: __, out: ___, ...said } = x
    if (SIDES.some((y) => sides[y].stars < was[y].stars) || (stars(sides) === stars(was) && near(sides) <= near(was) + 0.01)) continue // a star more counts, whatever it costs
    if (!best || stars(sides) > stars(best.sides) || (stars(sides) === stars(best.sides) && near(sides) > near(best.sides) + 0.001)) best = { ...said, sides }
  }
  return best
}
