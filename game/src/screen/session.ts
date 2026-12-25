/** One run on the screen. The screen gets the view and the list of actions from here, and never the run itself. */
import { act, capacity, Refusal, replay, stored, undo, type Run, type Start, type Store } from '../rules/run.ts'
import { canDo, flyOn, needsYou, options, ready, rim, seeEnd, view, type Option, type View } from '../rules/view.ts'

export interface Saved { seed: number; start: Start; commands: string[] }

export class Session {
  #run: Run
  #view!: View
  #can!: ReturnType<typeof canDo>
  #turn = 0
  /** Everything that was possible at some moment of this turn, in the order in which it came up, and after how many commands. So a line about it can stay where it was when it is done, and what is new comes last. */
  could = new Map<string, number>()
  /** News after this turn is new to the player. */
  since = 0
  /** Why the last action was refused, or why the flight stopped. */
  note: { text: string; bad: boolean } | null = null

  constructor(saved: { seed: number; start: Start; commands?: string[] }) {
    this.#run = replay(saved.seed, saved.start, saved.commands ?? [])
    this.#look()
  }

  get view(): View { return this.#view }
  get can() { return this.#can }
  get saved(): Saved { return { seed: this.#run.seed, start: this.#run.start, commands: [...this.#run.commands] } }
  get canUndo(): boolean { return !this.#view.over && undo(this.#run) !== null }
  /** The last command, as long as it can be taken back. */
  get last(): string { return this.canUndo ? this.#run.commands.at(-1)! : '' }
  options(q: number, r: number): Option[] { return options(this.#run, q, r) }
  rim(): { q: number; r: number }[] { return rim(this.#run) }

  /** Do one command. False if the rules refuse it, and then nothing has changed. A world that is picked already is not picked again, so that every "Undo" takes something back. */
  do(command: string): boolean {
    const to = this.#view.stop?.route ?? null
    if (to !== null && command === `route ${to ? 'right' : 'left'}`) return true
    return this.#try(() => { act(this.#run, command); return null })
  }

  /** End one turn of a flight. Says why the flight stops here, or null if it goes on. False if the ship may not leave. */
  step(from: number): string | null | false {
    const was = this.#view
    let why: string | null = null
    if (!this.#try(() => { act(this.#run, 'end'); return (why = needsYou(this.#run, was)) && `Turn ${this.#run.turn}: ${why}.` })) return false
    this.since = from
    return why
  }

  /** End turns until something needs the player, without showing the way. */
  fly(): boolean {
    return this.#try(() => { const why = flyOn(this.#run); return `Turn ${this.#run.turn}: ${why}.` })
  }

  /** What would fill the storage: enough food and energy to arrive, and materials with the rest. */
  packing(): Store[] {
    const { seed, start, commands } = this.saved, run = replay(seed, start, commands), next = this.#view.stop?.next?.turn ?? this.#view.last, out: Store[] = []
    while (run.loads && stored(run) < capacity(run)) {
      const { short } = view(run), early = (['food', 'energy'] as const).filter((x) => short[x] !== null && short[x] <= next).sort((a, b) => short[a]! - short[b]!)
      out.push(early[0] ?? 'materials')
      act(run, `load ${out.at(-1)}`)
    }
    return out
  }
  pack(): boolean {
    return this.#try(() => { for (const x of this.packing()) act(this.#run, `load ${x}`); return null })
  }

  /** Fly to the end at once, when nothing is left to claim. */
  finish(): boolean {
    return this.#try(() => { seeEnd(this.#run); return null })
  }

  undo(): boolean {
    const back = undo(this.#run)
    if (!back) return false
    this.#run = back
    for (const [what, after] of this.could) if (after > back.commands.length) this.could.delete(what) // it came up only with what is taken back now
    this.note = null
    this.#look()
    return true
  }

  #look() {
    const v = (this.#view = view(this.#run)), can = (this.#can = canDo(this.#run, v)), could = (what: string) => { if (!this.could.has(what)) this.could.set(what, this.#run.commands.length) }
    if (v.turn !== this.#turn) this.could.clear()
    this.#turn = v.turn
    for (const o of ready(v)) could(`claim ${o.kind}`)
    if (can.build) could('build')
    if (can.staff) could('staff')
    if (v.containers > 0 && (v.short.food !== null || v.short.energy !== null || !v.hexes.some((h) => h.job))) could('open')
  }

  #try(change: () => string | null): boolean {
    const turn = this.#run.turn
    try {
      const text = change()
      this.note = text ? { text, bad: false } : null
    } catch (e) {
      if (!(e instanceof Refusal)) throw e
      this.note = { text: e.message, bad: true }
      return false
    } finally {
      if (this.#run.turn > turn) this.since = turn
      this.#look()
    }
    return true
  }
}
