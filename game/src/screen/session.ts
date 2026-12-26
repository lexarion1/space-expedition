/** One run on the screen. The screen gets the view and the list of actions from here, and never the run itself. */
import { N } from '../rules/numbers.ts'
import { act, capacity, newRun, Refusal, replay, stored, undo, type Run, type Start, type Store } from '../rules/run.ts'
import { canDo, flyOn, inWords, options, reasons, rim, tryOut, view, type Option, type Reason, type View } from '../rules/view.ts'
import type { Passed } from './system.ts'

/** packs: where a press on "Pack for me" began and ended in the list of commands, so that one Undo takes all of it back. */
export interface Saved { seed: number; start: Start; commands: string[]; packs?: [number, number][] }

/** Nothing is left to ask of this colony, or to do for it. */
export const settled = (c: View['colonies'][number]) => c.state === 'dead' || (!!c.sent && (c.state === 'strong' || c.hurried || !!c.help))

export class Session {
  #run: Run
  #view!: View
  #can!: ReturnType<typeof canDo>
  #turn = 0
  #why: Reason[] = []
  #later = new Map<number, View | null>()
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
  get canUndo(): boolean { return !this.#view.over && undo(this.#run) !== null }
  /** The last thing that was done, as long as it can be taken back. "pack": the press on "Pack for me". */
  get last(): string { return !this.canUndo ? '' : this.#packs.at(-1)?.[1] === this.#run.commands.length ? 'pack' : this.#run.commands.at(-1)! }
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
    if (!this.#later.has(turn)) {
      const v = this.#view, run = structuredClone(this.#run), next = v.stop?.next
      try {
        if (next && v.stop!.route === null) act(run, `route ${next[1].land > next[0].land ? 'right' : 'left'}`) // the longer way counts, like everywhere on the page
        if (v.stop?.offer?.asks) act(run, 'offer no')
        while (run.turn < Math.min(turn, v.land) && !run.over) act(run, 'end')
      } catch (e) { if (!(e instanceof Refusal)) throw e }
      this.#later.set(turn, run.turn === turn && !run.over ? view(run) : null)
    }
    return this.#later.get(turn)!
  }
  /** Stores that last for the flight, but not for the turn on which you land, if you load nothing there. The rules only count the flight. */
  get dry(): Record<'food' | 'energy', boolean> {
    const v = this.#view, there = v.over || v.stop?.last || (v.flight && !v.flight.world) ? null : this.at(v.land), ends = (x: 'food' | 'energy') => v.short[x] === null && there?.short[x] === v.land // nobody flies on from the edge
    return { food: ends('food'), energy: ends('energy') }
  }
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

  /** What would fill the storage: enough food and energy to arrive, then a container for Earth, and materials with the rest. */
  packing(): Store[] {
    const { seed, start, commands } = this.saved, run = replay(seed, start, commands), out: Store[] = []
    while (run.loads && stored(run) < capacity(run)) {
      const v = view(run), wants = v.home.store, spare = wants === 'materials' ? v.stores.materials : v.low[wants]
      const early = (['food', 'energy'] as const).find((x) => v.low[x] < 0) // hunger kills, the dark does not
      const send = v.stop!.number > 0 && v.stop!.send.left > 0 && spare < N.container && spare + N.load * run.loads >= N.container
      out.push(early ?? (send ? wants : 'materials'))
      act(run, `load ${out.at(-1)}`)
    }
    return out
  }
  pack(): boolean {
    const from = this.#run.commands.length, done = this.#try(() => { for (const x of this.packing()) act(this.#run, `load ${x}`) })
    if (this.#run.commands.length > from) this.#packs.push([from, this.#run.commands.length])
    return done
  }

  undo(): boolean {
    const pack = this.last === 'pack' ? this.#packs.pop() : null, to = pack ? pack[0] : this.#run.commands.length - 1
    let back: Run | null = null
    do { back = undo(this.#run); if (back) this.#run = back } while (back && this.#run.commands.length > to)
    if (!back) return false
    this.note = ''
    this.#look()
    return true
  }

  #look() {
    const v = (this.#view = view(this.#run))
    this.#later.clear()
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
