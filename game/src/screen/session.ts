/** One run on the screen. The screen gets the view and the list of actions from here, and never the run itself. */
import { N } from '../rules/numbers.ts'
import { pastOf } from '../rules/fresh.ts'
import { act, capacity, newRun, Refusal, replay, stored, undo, type Run, type Start, type Store } from '../rules/run.ts'
import { canDo, flyOn, inWords, options, reasons, rim, tryOut, view, type Option, type Reason, type View } from '../rules/view.ts'
import type { Passed } from './system.ts'

/** packs: where a press that does several things began and ended in the list of commands ("Pack for me", or a crew that changes its room), so that one Undo takes all of it back. */
export interface Saved { seed: number; start: Start; commands: string[]; packs?: [number, number][] }

/** The question of a world where a command is done. */
export const QUESTION: Record<string, string> = { offer: 'offer', load: 'load', pack: 'load', leave: 'stay', home: 'send', ask: 'send', help: 'send', route: 'next' }

/** A ship on a turn up to the next landing, if the player only flies on. */
function ahead(now: Run, v: View, turn: number): View | null {
  const run = structuredClone(now), next = v.stop?.next
  try {
    if (next && v.stop!.route === null) act(run, `route ${next[1].land > next[0].land ? 'right' : 'left'}`) // the longer way counts, like everywhere on the page
    if (v.stop?.offer?.asks) run.offer = null // you have not answered yet, so nothing of it is counted, not even what a no would bring
    while (run.turn < Math.min(turn, v.land) && !run.over) act(run, 'end')
  } catch (e) { if (!(e instanceof Refusal)) throw e }
  return run.turn === turn && !run.over ? view(run) : null
}
/** Which store lasts for the flight, but not for the turn when you land. there: the ship on that turn. */
function dries(v: View, there: () => View | null): Record<'food' | 'energy', boolean> {
  const then = v.over || v.stop?.last || (v.flight && !v.flight.world) ? null : there(), ends = (x: 'food' | 'energy') => v.short[x] === null && then?.short[x] === v.land // nobody flies on from the edge
  return { food: ends('food'), energy: ends('energy') }
}

export class Session {
  #run: Run
  #less: (Run | null)[] = [] // the run without its last command, without its last two, and so on
  #view!: View
  #can!: ReturnType<typeof canDo>
  #turn = 0
  #why: Reason[] = []
  #later = new Map<number, View | null>()
  #packing: Store[] | null = null
  #packs: [number, number][]
  /** What the cheapest room with something in it costs now: in a room that is empty, and outside, where the ship gets bigger. null: there is no such place. */
  room: { inside: number | null; outside: number | null } = { inside: null, outside: null }
  /** The colonies in the order of this turn: first whoever can do something for Earth now, then whoever needs you. It stays like this while you act, so that nothing moves under the mouse. */
  order: number[] = []
  /** The questions of this world that the player has seen. */
  looked = new Set<string>()
  /** The worlds that you did not choose, by the number of their stop, as you saw them when you left. */
  passed: (Passed | undefined)[] = []
  /** News after this turn is new to the player. */
  since = 0
  /** The letters that the player has read since then, by their number: the first one of the run is 0. */
  read = new Set<number>()
  /** Why the last action was refused. '': it was done. */
  note = ''

  constructor(saved: Saved) {
    this.#run = newRun(saved.seed, saved.start)
    this.#packs = [...(saved.packs ?? [])]
    for (const c of saved.commands ?? []) {
      const was = c === 'end' ? view(this.#run) : null
      if (was?.stop) this.#leave(was)
      act(this.#run, c)
      if (was) { this.since = was.turn; this.#why = reasons(this.#run, was); this.#look() }
    }
    this.#look()
  }

  get view(): View { return this.#view }
  get can() { return this.#can }
  /** Why the flight stops on this turn. What the player has dealt with is not in it any more. */
  get why(): string { return inWords(this.#run, this.#why, this.#view) }
  get saved(): Saved { return { seed: this.#run.seed, start: this.#run.start, commands: [...this.#run.commands], packs: this.#packs.map(([a, b]) => [a, b]) } }
  /** What the player will still know of this run when the next one begins. */
  get past() { return pastOf(this.#run) }
  /** Is this letter new, and has nobody read it? i: its place in the list, where the newest is 0. */
  fresh(i: number): boolean { const { news } = this.#view; return news[i].arrives > this.since && !this.read.has(news.length - 1 - i) }
  get canUndo(): boolean { return !this.#view.over && this.#before(1) !== null }
  /** The last thing that was done, as long as it can be taken back. "pack": the press on "Pack for me". "move A B": a crew went from room A to room B. */
  get last(): string { return this.canUndo ? this.#done[0].what : '' }
  /** What was done on this turn, the last thing first. from: how many commands there were before it. */
  get #done(): { what: string; from: number }[] {
    const all = this.#run.commands, out: { what: string; from: number }[] = []
    for (let to = all.length; to > 0 && all[to - 1] !== 'end'; to = out.at(-1)!.from) {
      const from = this.#packs.find(([, b]) => b === to)?.[0] ?? to - 1, [a, b] = [all[from], all[to - 1]].map((c) => c.split(' ')[1])
      out.push({ what: from === to - 1 ? all[from] : all[from].startsWith('crew') ? `move ${a} ${b}` : 'pack', from })
    }
    return out
  }
  /** What so many Undos take back last. '': so much was not done on this turn. */
  done(n: number): string { return this.canUndo ? this.#done[n - 1]?.what ?? '' : '' }
  /** How many times "Undo" has to be pressed, until the last of these things is taken back: all that came after it goes with it. 0: it cannot be taken back, or nobody did it on this turn. */
  back(...what: string[]): number {
    const all = this.#done, is = (x: string) => what.some((y) => x === y || x.startsWith(`${y} `) || (x.startsWith('move') && y.startsWith('crew') && x.split(' ').includes(y.split(' ')[1]))), i = all.findIndex((x) => is(x.what))
    return i >= 0 && !this.#view.over && this.#before(this.#run.commands.length - all[i].from) ? i + 1 : 0
  }
  options(q: number, r: number): Option[] { return options(this.#run, q, r) }
  rim(): { q: number; r: number }[] { return rim(this.#run) }
  /** How everything would be after these commands, or why they cannot be done. For the words on a button. */
  after(...commands: string[]): View | string { return tryOut(this.#run, ...commands) }

  /** Do one command. False if the rules refuse it, and then nothing has changed. What is picked already is not picked again, so that every "Undo" takes something back. */
  do(command: string): boolean {
    const to = this.#view.stop?.route ?? null
    if (to !== null && command === `route ${to ? 'right' : 'left'}`) { this.note = ''; return true }
    return this.#try(() => { const was = this.#view; act(this.#run, command); if (command === 'end') this.#why = reasons(this.#run, was) })
  }

  /** End one turn of a flight. Says why the flight stops here, or null if it goes on. False if the ship may not leave. */
  step(from: number): string | null | false {
    if (!this.do('end')) return false
    this.since = from
    return this.why || null
  }
  /** The ship on a turn up to the next landing, if the player only flies on. null: it does not get there. */
  at(turn: number): View | null {
    if (!this.#later.has(turn)) this.#later.set(turn, ahead(this.#run, this.#view, turn))
    return this.#later.get(turn)!
  }
  /** Stores that last for the flight, but not for the turn on which you land, if you load nothing there. The rules only count the flight. */
  get dry(): Record<'food' | 'energy', boolean> { return dries(this.#view, () => this.at(this.#view.land)) }
  /** In how many turns a flight that starts now would stop. Only for the camera: it says nothing about the reason. */
  leg(): number {
    const { seed, start, commands } = this.saved, run = replay(seed, start, commands)
    try { flyOn(run) } catch { return 0 }
    return run.turn - this.#run.turn
  }
  /** End turns until something needs the player, without showing the way. */
  fly(): boolean {
    const from = this.#view.turn
    for (;;) { const why = this.step(from); if (why !== null) return why !== false }
  }

  /** What would fill the storage: enough food and energy to arrive, and for the turn when you land, then a container for Earth, and materials with the rest. */
  packing(): Store[] {
    if (this.#packing) return this.#packing
    const { seed, start, commands } = this.saved, run = replay(seed, start, commands), out: Store[] = [], both = ['food', 'energy'] as const // hunger kills, the dark does not
    /** How many boxes are missing for the turn when you land. 0: none, or there are too few here to help. */
    const landing = (x: 'food' | 'energy') => {
      const more = structuredClone(run)
      for (let n = 0; ; n++) {
        const v = view(more)
        if (!dries(v, () => ahead(more, v, v.land))[x]) return n
        if (!more.loads || stored(more) >= capacity(more)) return 0
        act(more, `load ${x}`)
      }
    }
    const load = (x: Store) => { out.push(x); act(run, `load ${x}`) }, enough = (r: Run, v = view(r)) => { const dry = dries(v, () => ahead(r, v, v.land)); return both.filter((x) => v.low[x] >= 0 && !dry[x]) }
    while (run.loads && stored(run) < capacity(run)) {
      const v = view(run), wants = v.home.store, early = both.find((x) => v.low[x] < 0) ?? both.find(landing)
      if (early) { load(early); continue }
      const sends = v.stop!.number > 0 && v.stop!.send.left > 0, there = sends && !v.stop!.last ? ahead(run, v, v.land) : null
      const spare = wants === 'materials' ? v.stores.materials : Math.min(v.low[wants], there ? there.stores[wants] + Math.min(0, there.year[wants]) : Infinity) // what you need on the turn when you land does not leave either
      if (sends && spare < N.container && spare + N.load * run.loads >= N.container) { load(wants); continue }
      const full = structuredClone(run)
      act(full, 'load materials')
      const then = enough(full)
      load(enough(run, v).find((x) => !then.includes(x)) ?? 'materials') // in a full storage nothing new finds a place, and then food or energy can end
    }
    return (this.#packing = out)
  }
  pack(): boolean { return this.#several(this.packing().map((x) => `load ${x}`)) }
  /** A crew goes from one room to another. */
  move(from: string, to: string): boolean {
    const all = [`crew ${from} off`, `crew ${to} on`], no = this.after(...all)
    if (typeof no === 'string') { this.note = no; return false }
    return this.#several(all)
  }
  /** Several commands with one press. */
  #several(all: string[]): boolean {
    const from = this.#run.commands.length, done = this.#try(() => { for (const c of all) act(this.#run, c) }), to = this.#run.commands.length
    if (to > from + 1) this.#packs.push([from, to])
    return done
  }

  /** The run without its last n commands, or null if the player has learned something in them. */
  #before(n: number): Run | null {
    this.#less[0] = this.#run
    while (this.#less.length <= n) { const x = this.#less.at(-1)!; this.#less.push(x && undo(x)) }
    return this.#less[n]
  }
  /** n: so many things at once. A question that is open again is as good as new: the page asks it once more. */
  undo(n = 1): boolean {
    const all = this.#done.slice(0, n), back = all.length === n && !this.#view.over ? this.#before(this.#run.commands.length - all[n - 1].from) : null
    if (!back) return false
    for (const { what } of all) this.looked.delete(QUESTION[what.split(' ')[0]])
    this.#run = back
    this.#packs = this.#packs.filter(([, b]) => b <= back.commands.length)
    this.note = ''
    this.#look()
    return true
  }

  #look() {
    const v = (this.#view = view(this.#run))
    this.#later.clear()
    this.#less = []
    this.#packing = null
    this.#can = canDo(this.#run, v)
    const rank = (c: View['colonies'][number]) => (c.state === 'dead' ? 4 : !c.ask.problem && !c.ask.hurried ? 0 : c.state === 'struggling' ? 1 : c.ask.problem ? 3 : 2)
    if (v.turn !== this.#turn) { this.looked.clear(); this.order = [...v.colonies].sort((a, b) => rank(a) - rank(b) || a.id - b.id).map((c) => c.id) }
    else this.order = [...this.order.filter((id) => v.colonies.some((c) => c.id === id)), ...v.colonies.map((c) => c.id).filter((id) => !this.order.includes(id))]
    this.#turn = v.turn
    const least = (all: { q: number; r: number }[]) => { const x = all.flatMap((h) => this.options(h.q, h.r)).filter((o) => o.what !== 'hull').map((o) => o.cost); return x.length ? Math.min(...x) : null }
    this.room = { inside: least(v.hexes.filter((h) => !h.module && !h.job)), outside: least(this.rim()) }
  }

  #leave(v: View) { const st = v.stop; if (st?.next && st.route !== null) this.passed[st.number + 1] = { ...st.next[1 - st.route], side: st.route ? 0 : 1 } }

  #try(change: () => void): boolean {
    const turn = this.#run.turn, was = this.#view
    try {
      change()
      this.note = ''
    } catch (e) {
      if (!(e instanceof Refusal)) throw e
      this.note = e.message
      return false
    } finally {
      if (this.#run.turn > turn) { this.since = turn; this.#leave(was) }
      this.#look()
    }
    return true
  }
}
