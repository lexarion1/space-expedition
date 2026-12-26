/** What a player may change about the screen: how big, how fast, how still, and which keys. No rule changes. */

export type Action = 'next' | 'end' | 'undo' | 'ship' | 'map' | 'help'
/** Every key of the game that can be changed, with its first letter and what it does. */
export const ACTIONS: Record<Action, { key: string; what: string }> = {
  next: { key: 'f', what: 'The bright button: your next step, or fly' },
  end: { key: 'e', what: 'End exactly one turn' },
  undo: { key: 'u', what: 'Take back' },
  ship: { key: 'b', what: 'Go to your ship, to build' },
  map: { key: 'm', what: 'Change the view: your ship, the flight, the whole system' },
  help: { key: 'h', what: 'How to play' },
}
/** Keys that stay as they are, because every desktop game has them there. */
export const FIXED: [string, string][] = [
  ['1 to 5', 'Open one of the five questions at a world'], ['Arrows', 'Move between rooms, questions and choices'], ['Tab', 'Go to the next part of the screen'], ['Enter', 'Choose'], ['Esc', 'Go back, or open the menu'],
]

/** text: how big, 1 is normal. pace: milliseconds for one turn of a flight. calm: less movement, or null for what the computer says. */
export interface Settings { text: number; pace: number; calm: boolean | null; keys: Record<Action, string> }
export const TEXT: [string, number][] = [['Normal', 1], ['Large', 1.15], ['Larger', 1.3]]
export const PACE: [string, number][] = [['Slow', 650], ['Normal', 330], ['Fast', 140], ['At once', 0]]

const names = Object.keys(ACTIONS) as Action[]
const first = () => Object.fromEntries(names.map((a) => [a, ACTIONS[a].key])) as Record<Action, string>
export const settings: Settings = { text: 1, pace: 330, calm: null, keys: first() }

/** Take over what was kept. Whatever is broken or unknown stays as it was at first. */
export function load(kept: string | null) {
  let x: Partial<Settings> = {}
  try { x = Object(JSON.parse(kept ?? '{}')) } catch { /* not ours */ }
  settings.text = TEXT.some(([, n]) => n === x.text) ? x.text! : 1
  settings.pace = PACE.some(([, n]) => n === x.pace) ? x.pace! : 330
  settings.calm = typeof x.calm === 'boolean' ? x.calm : null
  const keys = Object.fromEntries(names.map((a) => [a, x.keys?.[a] ?? ACTIONS[a].key])) as Record<Action, string>, all = Object.values(keys) // an action that is new since then gets its first letter
  settings.keys = all.every((k) => /^[a-z]$/.test(k)) && new Set(all).size === names.length ? keys : first()
}

/** The letter or digit of a key, also on a keyboard that writes other letters: there the place of the key counts. */
export function letterOf(e: { key: string; code: string }): string {
  const key = e.key.toLowerCase()
  return /^[a-z0-9]$/.test(key) ? key : /^(Key[A-Z]|Digit\d|Numpad\d)$/.test(e.code) ? e.code.at(-1)!.toLowerCase() : key
}
export const actionOf = (letter: string) => names.find((a) => settings.keys[a] === letter) ?? null

/** Give an action another letter. If the letter was taken, the two change places, so no action is ever without a key. */
export function rebind(action: Action, letter: string): boolean {
  if (!/^[a-z]$/.test(letter)) return false
  const other = actionOf(letter)
  if (other) settings.keys[other] = settings.keys[action]
  settings.keys[action] = letter
  return true
}
export function firstKeys() { settings.keys = first() }

/** The key of an action, as it is printed on a button. */
export const kbd = (a: Action) => `<kbd>${settings.keys[a].toUpperCase()}</kbd>`
