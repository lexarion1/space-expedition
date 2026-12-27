/* Reads every number of the game out of the design files and writes src/rules/numbers.json.
 *
 *   node tools/numbers.ts           write the file
 *   node tools/numbers.ts --check   write nothing, stop if the file is behind the design
 *
 * A number has one home, in design/ or in the rules of this build. If a row or a sentence was renamed, this stops
 * and names it. Then fix the label here, and never type the number in.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = new URL('../../', import.meta.url)
const OUT = fileURLToPath(new URL('../src/rules/numbers.json', import.meta.url))
const RULES = 'builds/02_near-zone/rules'
const files = new Map<string, string>()
const missing: string[] = []

function text(file: string): string {
  if (!files.has(file)) {
    const path = new URL(`${file.includes('/') ? file : `design/${file}`}.md`, ROOT)
    files.set(file, readFileSync(path, 'utf8').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'))
  }
  return files.get(file)!
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3 }
const toNumber = (s: string) => WORDS[s.toLowerCase()] ?? Number(s.replace(/,/g, ''))

function rows(file: string): string[][] {
  return text(file).split('\n').filter((l) => l.startsWith('|'))
    .map((l) => l.replace(/^\||\|\s*$/g, '').split('|').map((c) => c.trim().replace(/\*\*/g, '')))
}

/** A number in a table: the row that starts with this label, the column, and which number in the cell. */
function cell(file: string, label: string, column = 1, nth = 0): number {
  const row = rows(file).find((r) => r[0] === label && /\d/.test(r[column] ?? ''))
  const found = row?.[column].match(/\d[\d,]*/g)?.[nth]
  if (found === undefined) missing.push(`no number for "${label}" (column ${column + 1}) in ${file}.md`)
  return toNumber(found ?? '0')
}

/** Numbers in a sentence: one for each pair of brackets. */
function say(file: string, pattern: RegExp): number[] {
  const m = text(file).match(pattern)
  if (!m) missing.push(`cannot find ${pattern} in ${file}.md`)
  return (m ?? []).slice(1).map(toNumber)
}

type Hex = { q: number; r: number; module: string | null }
const SHIPS = ['known', 'long', 'full', 'fast', 'learned'], TRAITS = ['air', 'water', 'soil', 'temperature', 'gravity']
const ROOMS = ['homes', 'farm', 'reactor', 'workshop', 'telescope', 'antenna', 'lab', 'engines']
/** What run.ts knows how to do. An improvement with another name needs a rule there first. */
const KEYS = ('double-decks nursery sleeping-hall tall-farms harvest-robots night-harvest hot-core self-running-core twin-core big-tools fast-hands container-press '
  + 'big-mirror survey-probes landing-maps clear-line good-advice radio-school second-bench field-lab seed-boxes ion-engines star-engines cold-engines').split(' ')
const kebab = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-')

/** The improvements, in the order of the table. value: the first number in what it does. */
function tree() {
  const seen: Record<string, number> = {}
  const all = rows('tech-and-scientists').filter((r) => r.length === 5 && ROOMS.includes(r[0].toLowerCase()) && /^[23]$/.test(r[1])).map(([room, level, name, price, says]) => ({
    key: kebab(name), name, room: room.toLowerCase(), level: level === '2' ? 2 : (seen[room] = (seen[room] ?? 0) + 1) === 1 ? 'a' : 'b', price: Number(price), value: Number(says.match(/\d+/)?.[0] ?? 0), says,
  }))
  if (all.map((x) => x.key).join() !== KEYS.join() || all.some((x) => !(x.price > 0))) missing.push(`the improvements in tech-and-scientists.md are not the ones that src/rules/run.ts knows: ${all.map((x) => x.key).filter((x) => !KEYS.includes(x)).join(', ')}`)
  return all
}

/** The six suns. What one of them changes stands in its row, and 0 in all the others. */
function suns() {
  const none = { loads: 0, flight: 0, farm: 0, reactor: 0, lab: 0, beds: 0, rays: 0, cold: null as boolean | null, dust: false } // cold: the temperature is always a flaw, or never. null: it is rolled
  const row = (sun: string, label: string, change: Partial<typeof none>) => {
    const r = rows('star-map').find((x) => x[0] === label && x.length === 3)
    if (!r) missing.push(`no "${label}" in star-map.md`)
    return [sun, { name: label, good: r?.[1] ?? '', bad: r?.[2] ?? '', ...none, ...change }]
  }
  const number = (pattern: RegExp) => say('star-map', pattern)[0]
  say('star-map', /The temperature is right on its worlds/)
  say('star-map', /It is too cold on its worlds/)
  say('star-map', /Dust hides its worlds/)
  return Object.fromEntries([
    row('yellow', 'Yellow sun', { loads: -number(/(\d+) supply less on each of its worlds/), cold: false }),
    row('red', 'Red sun', { flight: -number(/The flight to its second world takes (\d+) turn less/), cold: true }),
    row('blue', 'Blue sun', { reactor: number(/Each reactor makes (\d+) energy more/), flight: number(/The flight to its second world takes (\d+) turn more/) }),
    row('two', 'Two suns', { farm: number(/Each farm makes (\d+) food more/), beds: -number(/each (?:room of )?homes holds (\d+) crew less/) }),
    row('dead', 'Dead sun', { loads: number(/(\d+) supplies more on each of its worlds/), rays: number(/Its rays kill (\d+) crew more/) }),
    row('young', 'Young sun', { lab: number(/Each lab makes (\d+) knowledge more/), dust: true }),
  ])
}

/** The ships that a run can start with: what is not "as at launch" stands in the table of the rules. */
function ships(layout: Hex[], crews: number, food: number) {
  return Object.fromEntries(SHIPS.map((ship) => {
    const row = rows(RULES).find((r) => r[0].toLowerCase() === ship && r.length === 5) ?? (missing.push(`no ship "${ship}" in ${RULES}.md`), ['', '', '', '', ''])
    const number = (x: string, usual: number) => (/^\d+$/.test(x) ? Number(x) : x === 'As at launch' ? usual : (missing.push(`"${x}" is no number for the ${ship} ship in ${RULES}.md`), 0))
    const places = (pattern: RegExp) => [...row[3].matchAll(pattern)].map((m) => ({ q: Number(m[1]), r: Number(m[2]), module: null }))
    const more = places(/(?:one more empty hex|and one) on (-?\d+), (-?\d+)/g), less = places(/the hex on (-?\d+), (-?\d+) is empty/g)
    if (more.length !== (ship === 'long' ? 2 : 0) || less.length !== (ship === 'full' || ship === 'fast' ? 1 : 0)) missing.push(`the hull of the ${ship} ship in ${RULES}.md`)
    const learned = row[4] === 'Nothing' ? [] : [kebab(row[4])]
    if (learned.some((x) => !KEYS.includes(x))) missing.push(`"${row[4]}", which the ${ship} ship has learned, is no improvement`)
    return [ship, { layout: [...layout.map((h) => less.find((x) => x.q === h.q && x.r === h.r) ?? h), ...more], crews: number(row[1], crews), food: number(row[2], food), learned }]
  }))
}

/** What Earth can be short of: the words for its steps, the traits it looks for, and the store that goes home for it. */
function needs() {
  const steps = rows('the-need').filter((r) => /^\d$/.test(r[0]) && r.length === 5)
  if (steps.length !== 6) missing.push('the six steps in the-need.md')
  return Object.fromEntries(([['food', 'Food', 1], ['medicine', 'Medicine', 2], ['room', 'Room to live', 3]] as const).map(([need, label, column]) => {
    const traits = rows('the-need').find((r) => r[0] === label && r.length === 3)?.[1].toLowerCase().split(', ') ?? []
    const store = text('missions').match(new RegExp(`(food|energy|materials) for ${label.toLowerCase()}`))?.[1]
    if (traits.length !== 2 || traits.some((t) => !TRAITS.includes(t))) missing.push(`what Earth looks for with "${label}" in the-need.md`)
    if (!store) missing.push(`which store goes home for "${label}" in missions.md`)
    return [need, { store, wants: traits.map((t) => TRAITS.indexOf(t)), words: steps.map((r) => r[column].toLowerCase()) }]
  }))
}

/** The step at which it starts at home. Below 0: so many are stored. */
const startStep = (label: string) => cell(RULES, label) * (/stored/.test(rows(RULES).find((r) => r[0] === label)?.[1] ?? '') ? -1 : 1)
const stars = (side: string) => [2, 3, 4].map((column) => cell(RULES, side, column))

function readAll() {
  const [crewSize] = say('city-ship', /shown as crews of (\d+)/)
  const energy = (name: string) => cell('city-ship', name, 2)
  const layout = rows('city-ship').filter((r) => /^-?\d+, -?\d+$/.test(r[0]))
    .map(([at, what]) => ({ q: Number(at.split(',')[0]), r: Number(at.split(',')[1]), module: what === 'Empty' ? null : what.toLowerCase() }))
  if (!layout.length) missing.push('no ship at launch in city-ship.md')
  const extra = layout.find((h) => h.q === cell(RULES, 'One more reactor at launch') && h.r === cell(RULES, 'One more reactor at launch', 1, 1))
  if (extra && extra.module === null) extra.module = 'reactor'
  else missing.push('no empty hex for one more reactor at launch')
  const crews = cell('city-ship', 'Crews at launch'), food = cell('economy', 'Food at launch')
  return {
    // one run
    worlds: cell(RULES, 'Worlds in a run'),
    flawChance: cell(RULES, 'Chance that a trait is a flaw') / 100,
    freeHungry: cell(RULES, 'Hungry turns that cost nobody'),
    mustStay: cell(RULES, 'Crews that must stay aboard'),
    worseEvery: cell(RULES, 'Turns until it gets 1 step worse on Earth'), // turns outside
    stars: { class: stars('The class'), worlds: stars('The worlds'), ship: stars('The ship') },
    points: say(RULES, /(\d+) points for each strong colony, (\d+) for each struggling one/),
    // the need at home
    needs: needs(),
    startStep: { first: startStep('First campaign'), full: startStep('Later campaign') }, // below 0: stored,
    storedSteps: say('the-need', /at most (\d+) steps/)[0],
    children: say('the-need', /knows (\d+) children by name/)[0],
    lost: [0, 1, 2, 3, 4, 5].map((k) => Number(rows('the-need').find((r) => r[0] === String(k) && r.length === 5)?.[4] ?? NaN)),
    containerSteps: say('the-need', /That takes (\d+) step off, once at each stop/)[0],
    // colonies
    sends: { struggling: cell('the-need', 'Struggling'), strong: cell('the-need', 'Strong'), wanted: cell('the-need', 'Strong, on a world that has what Earth looks for') },
    readyAfter: cell(RULES, 'A colony is ready'),
    colonyNews: cell(RULES, 'News from a colony'),
    thanksAfter: cell(RULES, 'Thanks from a strong colony'),
    thanks: cell(RULES, 'Thanks from a strong colony', 2),
    // the ship
    layout,
    ships: ships(layout, crews, food),
    crewSize,
    crews,
    birth: cell('city-ship', 'New crew'),
    perEngine: cell('city-ship', 'Engines', 1, 1),
    engine: cell('city-ship', 'Engines'),
    hold: cell('city-ship', 'Hold'),
    maxHull: say('city-ship', /grow to about (\d+) hexes/)[0],
    room: cell('city-ship', 'Homes'),
    loud: say('city-ship', /Room for (\d+) crew less/)[0],
    farm: cell('city-ship', 'Farm'),
    reactor: cell('city-ship', 'Reactor'),
    workshop: cell(RULES, 'What a workshop saves'),
    lab: cell('city-ship', 'Lab'),
    uses: { homes: energy('Homes'), farm: energy('Farm'), reactor: 0, workshop: energy('Workshop'), telescope: energy('Telescope'), antenna: energy('Antenna'), lab: energy('Lab') },
    tree: tree(),
    // stores and prices
    food,
    energy: cell('economy', 'Energy at launch'),
    materials: cell('economy', 'Materials at launch'),
    module: cell('economy', 'Any module'),
    loads: cell('economy', 'Loads at a stop'),
    flawLoads: cell('economy', 'Loads for each flaw'),
    load: cell('economy', 'One load'),
    container: cell('economy', 'One sealed container'),
    cheapest: say('economy', /nothing ever costs less than (\d+)/)[0],
    moduleTurns: cell('economy', 'Build or change a module'),
    hexTurns: cell('economy', 'Add a hull hex'),
    // the way
    suns: suns(),
    flight: { sun: both('To another sun'), world: both('To the second world of a sun'), edge: cell('star-map', 'To the edge of the Near zone'), hole: cell('star-map', 'Past a black hole'), min: cell('star-map', 'Shortest flight') },
    holeTime: cell('star-map', 'Turns that pass outside in each turn of this flight'),
    rockChance: cell('star-map', 'Pairs with an asteroid') / 100,
    seen: cell('star-map', 'Traits you see before you choose a route'),
    delay: cell('messages-and-satellites', 'No satellites'),
    firstSlowStop: say('messages-and-satellites', /Until you reach stop (\d+),\*\* messages arrive at once/)[0],
    firstSlow: say('messages-and-satellites', /From stop \d+ on,\*\* they take (\d+) turn/)[0],
    firstFullStop: say('messages-and-satellites', /From stop (\d+) on,\*\* the table above counts/)[0],
    // offers
    offers: {
      wreck: { crews: cell(RULES, 'The broken ship'), loads: cell(RULES, 'The broken ship', 1, 1), containers: cell(RULES, 'The broken ship', 2), steps: cell(RULES, 'The broken ship', 2, 1) },
      sleepers: { crews: cell(RULES, 'The sleepers'), steps: cell(RULES, 'The sleepers', 2) },
      mine: { steps: cell(RULES, 'The mine'), crews: cell(RULES, 'The mine', 1, 1) },
      station: { knowledge: cell(RULES, 'The silent station'), steps: cell(RULES, 'The silent station', 2) },
      engine: { turns: cell(RULES, 'The drifting engine'), materials: cell(RULES, 'The drifting engine', 1, 1), energy: cell(RULES, 'The drifting engine', 2) },
      freighter: { steps: cell(RULES, 'The slow freighter'), turns: cell(RULES, 'The slow freighter', 1, 1), loads: cell(RULES, 'The slow freighter', 1, 2) },
      valley: { crews: cell(RULES, 'The quiet valley'), loads: cell(RULES, 'The quiet valley', 1, 1), steps: cell(RULES, 'The quiet valley', 2) },
      village: { loads: cell(RULES, 'The hungry village'), crews: cell(RULES, 'The hungry village', 2), alive: say(RULES, /The village has (\d+) crews, the settlers (\d+)/)[0] },
      settlers: { crews: cell(RULES, 'The lost settlers'), loads: cell(RULES, 'The lost settlers', 2), alive: say(RULES, /The village has (\d+) crews, the settlers (\d+)/)[1] },
      garden: { flaws: cell(RULES, 'The old garden'), materials: cell(RULES, 'The old garden', 1, 1) },
    },
  }
}

const both = (flight: string) => [0, 1].map((n) => cell('star-map', flight, 1, n))

const numbers = readAll()
if (missing.length) {
  console.error(`The design changed its words:\n- ${missing.join('\n- ')}\nFix the label in game/tools/numbers.ts.`)
  process.exit(1)
}
const json = `${JSON.stringify(numbers, null, 1)}\n`
const old = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
if (process.argv.includes('--check')) {
  if (old !== json) {
    console.error('src/rules/numbers.json is behind the design. Run: npm run numbers')
    process.exit(1)
  }
} else if (old !== json) {
  writeFileSync(OUT, json)
  console.log(`numbers.json: ${Object.keys(numbers).length} numbers from the design`)
}
