/** What a player may change about the screen: how big, how fast, how still, and which keys. No rule changes. */

export type Action = 'next' | 'end' | 'undo' | 'ship' | 'map' | 'hide' | 'earth' | 'goals' | 'colonies' | 'tree' | 'letters' | 'names' | 'help'
/** Every key of the game that can be changed, with its first letter and what it does. */
export const ACTIONS: Record<Action, { key: string; what: string }> = {
  next: { key: 'f', what: 'The bright button: your next step, or fly' },
  end: { key: 'e', what: 'End exactly one turn' },
  undo: { key: 'u', what: 'Take back' },
  ship: { key: 'b', what: 'Go to the rooms of your ship' },
  map: { key: 'm', what: 'Change the view: your ship, this sun, all suns' },
  hide: { key: 'x', what: 'Hide all panels, and show them again' },
  tree: { key: 't', what: 'Better rooms: what your labs can learn' },
  earth: { key: 'r', what: 'The class on Earth, on or off' },
  goals: { key: 'g', what: 'The stars of the three sides, on or off' },
  colonies: { key: 'c', what: 'Your people on other worlds, on or off' },
  letters: { key: 'l', what: 'Go to the letters, or close them' },
  names: { key: 'n', what: 'A name on every room, on or off' },
  help: { key: 'h', what: 'How to play' },
}
/** Keys that stay as they are, because every desktop game has them there. */
export const FIXED: [string, string][] = [
  ['1 to 5', 'The five round buttons around the bright one'], ['Arrows', 'Move between rooms and choices, and scroll what is long'], ['Tab', 'Go to the next part of the screen'], ['Enter', 'Choose'], ['Esc', 'Go back, or open the menu'],
]

/** text: how big, 1 is normal. pace: milliseconds for one turn of a flight. calm: less movement, or null for what the computer says. names: a name on every room, and not only where the mouse is. */
export interface Settings { text: number; pace: number; calm: boolean | null; names: boolean; keys: Record<Action, string> }
export const TEXT: [string, number][] = [['Normal', 1], ['Large', 1.15], ['Larger', 1.3]]
export const PACE: [string, number][] = [['Slow', 1700], ['Normal', 1000], ['Fast', 140], ['At once', 0]]

const names = Object.keys(ACTIONS) as Action[]
const first = () => Object.fromEntries(names.map((a) => [a, ACTIONS[a].key])) as Record<Action, string>
export const settings: Settings = { text: 1, pace: 1000, calm: null, names: false, keys: first() }
/** How long each turn of a flight is seen, in milliseconds. A long flight takes no more time than one of five turns. past: how many turns the whole way past the black hole has: that way is one picture of four to five seconds. */
export const turnTime = (turns: number, past = 0) => Math.round(settings.pace * (past ? 4.6 / past : Math.min(1, 5 / Math.max(1, turns))))

/** Take over what was kept. Whatever is broken or unknown stays as it was at first. */
export function load(kept: string | null) {
  let x: Partial<Settings> = {}
  try { x = Object(JSON.parse(kept ?? '{}')) } catch { /* not ours */ }
  settings.text = TEXT.some(([, n]) => n === x.text) ? x.text! : 1
  settings.pace = PACE.some(([, n]) => n === x.pace) ? x.pace! : 1000
  settings.calm = typeof x.calm === 'boolean' ? x.calm : null
  settings.names = x.names === true
  const mine = names.map((a) => x.keys?.[a]).filter(Boolean), free = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((k) => !mine.includes(k) && !names.some((a) => ACTIONS[a].key === k))
  const keys = Object.fromEntries(names.map((a) => [a, x.keys?.[a] ?? (mine.includes(ACTIONS[a].key) ? free.shift() : ACTIONS[a].key)])) as Record<Action, string>, all = Object.values(keys) // an action that is new since then gets its first letter, or a free one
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
