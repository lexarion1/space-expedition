/** One run on the screen. The screen gets the view and the list of actions from here, and never the run itself. */
import { N } from '../rules/numbers.ts'
import { act, capacity, newRun, Refusal, replay, stored, undo, type Run, type Start, type Store } from '../rules/run.ts'
import { canDo, flyOn, inWords, options, reasons, rim, tryOut, view, type Option, type Reason, type View } from '../rules/view.ts'
import type { Passed } from './system.ts'

export interface Saved { seed: number; start: Start; commands: string[] }

/** Nothing is left to ask of this colony, or to do for it. */
export const settled = (c: View['colonies'][number]) => c.state === 'dead' || (!!c.sent && (c.state === 'strong' || !!c.help))

export class Session {
  #run: Run
  #view!: View
  #can!: ReturnType<typeof canDo>
  #turn = 0
  #why: Reason[] = []
  /** What the cheapest room with something in it costs now: in a room that is empty, and outside, where the ship gets bigger. null: there is no such place. */
  room: { inside: number | null; outside: number | null } = { inside: null, outside: null }
  /** What was possible at some moment of this turn, in the order in which it came up, and after how many commands. So a line about it can stay where it was when it is done, and what is new comes last. */
  could = new Map<string, number>()
  /** The colonies in the order of this turn: first whoever can do something for Earth now, then whoever needs you. It stays like this while you act, so that nothing moves under the mouse. */
  order: number[] = []
  /** The colonies about which nothing was left to decide when this turn began. The others keep their card until the turn is over. */
  settled = new Set<number>()
  /** The steps of this stop that the player has seen. */
  looked = new Set<string>()
  /** The worlds that you did not choose, by the number of their stop, as you saw them when you left. */
  passed: (Passed | undefined)[] = []
  /** News after this turn is new to the player. */
  since = 0
  /** Why the last action was refused. '': it was done. */
  note = ''

  constructor(saved: { seed: number; start: Start; commands?: string[] }) {
    this.#run = newRun(saved.seed, saved.start)
    for (const c of saved.commands ?? []) { if (c === 'end' && this.#run.atStop) this.#leave(view(this.#run)); act(this.#run, c) }
    this.#look()
  }

  get view(): View { return this.#view }
  get can() { return this.#can }
  /** Why the flight stops on this turn. What the player has dealt with is not in it any more. */
  get why(): string { return inWords(this.#run, this.#why, this.#view) }
  get saved(): Saved { return { seed: this.#run.seed, start: this.#run.start, commands: [...this.#run.commands] } }
  get canUndo(): boolean { return !this.#view.over && undo(this.#run) !== null }
  /** The last command, as long as it can be taken back. */
  get last(): string { return this.canUndo ? this.#run.commands.at(-1)! : '' }
  options(q: number, r: number): Option[] { return options(this.#run, q, r) }
  rim(): { q: number; r: number }[] { return rim(this.#run) }
  /** How everything would be after these commands, or why they cannot be done. For the words on a button. */
  after(...commands: string[]): View | string { return tryOut(this.#run, ...commands) }

  /** Do one command. False if the rules refuse it, and then nothing has changed. What is picked already is not picked again, so that every "Undo" takes something back. */
  do(command: string): boolean {
    const to = this.#view.stop?.route ?? null
    if (to !== null && command === `route ${to ? 'right' : 'left'}`) return true
    return this.#try(() => { const was = this.#view; act(this.#run, command); if (command === 'end') this.#why = reasons(this.#run, was) })
  }

  /** End one turn of a flight. Says why the flight stops here, or null if it goes on. False if the ship may not leave. */
  step(from: number): string | null | false {
    if (!this.do('end')) return false
    this.since = from
    return this.why || null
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
      const v = view(run), wants = N.needs[v.need].store, spare = wants === 'materials' ? v.stores.materials : v.low[wants]
      const early = (['food', 'energy'] as const).find((x) => v.low[x] < 0) // hunger kills, the dark does not
      const send = v.stop!.number > 0 && !v.stop!.send.given && spare < N.container && spare + N.load * run.loads >= N.container
      out.push(early ?? (send ? wants : 'materials'))
      act(run, `load ${out.at(-1)}`)
    }
    return out
  }
  pack(): boolean {
    return this.#try(() => { for (const x of this.packing()) act(this.#run, `load ${x}`) })
  }

  undo(): boolean {
    const back = undo(this.#run)
    if (!back) return false
    this.#run = back
    for (const [what, after] of this.could) if (after > back.commands.length) this.could.delete(what) // it came up only with what is taken back now
    this.note = ''
    this.#look()
    return true
  }

  #look() {
    const v = (this.#view = view(this.#run)), can = (this.#can = canDo(this.#run, v)), could = (what: string) => { if (!this.could.has(what)) this.could.set(what, this.#run.commands.length) }
    const rank = (c: View['colonies'][number]) => (c.state === 'dead' ? 4 : !c.ask.problem && !c.ask.hurried ? 0 : c.state === 'struggling' ? 1 : c.ask.problem ? 3 : 2)
    if (v.turn !== this.#turn) { this.could.clear(); this.looked.clear(); this.order = [...v.colonies].sort((a, b) => rank(a) - rank(b) || a.id - b.id).map((c) => c.id); this.settled = new Set(v.colonies.filter(settled).map((c) => c.id)) }
    else this.order = [...this.order.filter((id) => v.colonies.some((c) => c.id === id)), ...v.colonies.map((c) => c.id).filter((id) => !this.order.includes(id))]
    this.#turn = v.turn
    const least = (all: { q: number; r: number }[]) => { const x = all.flatMap((h) => this.options(h.q, h.r)).filter((o) => o.what !== 'hull').map((o) => o.cost); return x.length ? Math.min(...x) : null }
    this.room = { inside: least(v.hexes.filter((h) => !h.module && !h.job)), outside: least(this.rim()) }
    if (can.build) could('build')
    if (can.staff) could('staff')
    if (v.containers > 0 && (v.short.food !== null || v.short.energy !== null || !v.hexes.some((h) => h.job))) could('open')
  }

  #leave(v: View) { const st = v.stop; if (st?.next && st.route !== null) this.passed[st.number + 1] = { ...st.next.worlds[1 - st.route], side: st.route ? 0 : 1 } }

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
