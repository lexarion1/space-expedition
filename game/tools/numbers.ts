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
const SHIPS = ['known', 'long', 'full'], KINDS: Record<string, string> = { 'Found a colony': 'colony', 'Build big': 'build', Grow: 'grow', 'Settle a heavy world': 'heavy' }

/** The ships that a run can start with: what is not "as at launch" stands in the table of the rules. */
function ships(layout: Hex[], crews: number, food: number) {
  return Object.fromEntries(SHIPS.map((ship) => {
    const row = rows(RULES).find((r) => r[0].toLowerCase() === ship && r.length === 4) ?? (missing.push(`no ship "${ship}" in ${RULES}.md`), ['', '', '', ''])
    const number = (x: string, usual: number) => (/^\d+$/.test(x) ? Number(x) : x === 'As at launch' ? usual : (missing.push(`"${x}" is no number for the ${ship} ship in ${RULES}.md`), 0))
    const more = row[3].match(/one more empty hex on (-?\d+), (-?\d+)/), less = row[3].match(/the hex on (-?\d+), (-?\d+) is empty/)
    if (ship !== 'known' && !more && !less) missing.push(`the hull of the ${ship} ship in ${RULES}.md names no hex`)
    const hexes = layout.map((h) => (less && h.q === Number(less[1]) && h.r === Number(less[2]) ? { ...h, module: null } : h))
    return [ship, { layout: more ? [...hexes, { q: Number(more[1]), r: Number(more[2]), module: null }] : hexes, crews: number(row[1], crews), food: number(row[2], food) }]
  }))
}

/** Which ship goes with which orders. The last order of a start comes later than the others. */
function starts() {
  const found = rows(RULES).filter((r) => r.length === 3 && /^known\b/i.test(r[2])).map(([open, later, list]) => ({
    orders: [...open.matchAll(/"([^"]+)"/g), ...later.matchAll(/"([^"]+)"/g)].map((m) => KINDS[m[1]] ?? (missing.push(`no order "${m[1]}" for a start in ${RULES}.md`), '')),
    ships: list.toLowerCase().split(', '),
  }))
  if (!found.length || found.some((s) => s.orders.length !== 3 || s.ships.some((x) => !SHIPS.includes(x)))) missing.push(`cannot read the starts in ${RULES}.md`)
  return SHIPS.flatMap((ship) => found.filter((s) => s.ships.includes(ship)).map(({ orders }) => ({ ship, orders })))
}

function readAll() {
  const [prize1, prize2, prize3] = say('orders', /(\d+) sealed container for a valid claim, (\d+) for a good one, (\d+) for a perfect one/)
  const [colonyCrews, colonyFlaws] = say('orders', /Found a colony \| (\d+) crews on a world with (\d+) flaws or fewer/)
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
    last: cell(RULES, 'Last turn'),
    atLaunch: cell(RULES, 'Orders at launch'),
    starts: starts(),
    flawChance: cell(RULES, 'Chance that a trait is a flaw') / 100,
    freeHungry: cell(RULES, 'Hungry turns that cost nobody'),
    colonyNews: cell(RULES, 'News from a colony'),
    mustStay: cell(RULES, 'Crews that must stay aboard'),
    shiftMax: cell(RULES, 'Ostara sets out', 1, 1),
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
    workshop: cell('city-ship', 'Workshop'),
    uses: { homes: energy('Homes'), farm: energy('Farm'), reactor: 0, workshop: energy('Workshop'), lab: 0, antenna: energy('Antenna'), telescope: energy('Telescope') },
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
    cardBuild: cell('focus-cards', 'Build'),
    cardGrow: cell('focus-cards', 'Grow'),
    cardScout: say('focus-cards', /See (one|two|\d+) more trait/)[0],
    // the way
    jumpMin: cell('star-map', 'Jump'),
    jumpMax: cell('star-map', 'Jump', 1, 1),
    seen: cell('star-map', 'Traits you see before you choose a route'),
    delay: cell('messages-and-satellites', 'No satellites'),
    firstSlowStop: say('messages-and-satellites', /Until you reach stop (\d+),\*\* messages arrive at once/)[0],
    firstSlow: say('messages-and-satellites', /From stop \d+ on,\*\* they take (\d+) turn/)[0],
    firstFullStop: say('messages-and-satellites', /From the Middle zone on,\*\* which is stop (\d+)/)[0],
    // orders
    countdown: say('orders', /starts a (\d+)-turn countdown/)[0],
    first: say('orders', /first company to claim gets (\d+) container/)[0],
    rise: say('orders', /1 more for every (\d+) turns/)[0],
    riseMax: say('orders', /at most (\d+) more/)[0],
    prize: [0, prize1, prize2, prize3],
    colonyCrews,
    colonyFlaws,
    hullFor: [0, 1, 2].map((k) => cell(RULES, '"Build big" asks for', 1, k)),
    crewsFor: [1, 2, 3].map((k) => cell('orders', 'Grow', k) / crewSize),
    heavyFor: [0, 1, 2].map((k) => cell(RULES, '"Settle a heavy world" asks for', 1, k)),
    // offers
    offers: {
      freighter: { crews: cell(RULES, 'The broken ship'), containers: cell(RULES, 'The broken ship', 2) },
      sleepers: { crews: cell(RULES, 'The sleepers'), ostara: cell(RULES, 'The sleepers', 1, 1), until: cell(RULES, 'The sleepers', 3) },
      bet: { stake: cell(RULES, 'The bet') },
      mine: { containers: cell(RULES, 'The mine'), crews: cell(RULES, 'The mine', 1, 1) },
      valley: { crews: cell(RULES, 'The quiet valley'), loads: cell(RULES, 'The quiet valley', 1, 1), later: cell(RULES, 'The quiet valley', 1, 2), until: cell(RULES, 'The quiet valley', 3) },
      village: { containers: cell(RULES, 'The hungry village'), loads: cell(RULES, 'The hungry village', 1, 1), birth: cell(RULES, 'The hungry village', 1, 2) },
      settlers: { containers: cell(RULES, 'The stranded settlers'), ostara: cell(RULES, 'The stranded settlers', 1, 1), until: cell(RULES, 'The stranded settlers', 3) },
    },
    betSteps: say(RULES, /A missing hex counts (\d+), a missing crew (\d+), a missing colony (\d+)/),
    // Ostara
    patience: say('companies-and-rivals', /Ostara Life \| (\d+) turns \| Hurries/)[0],
    whim: say('companies-and-rivals', /shorter or longer by up to (\d+) turns/)[0],
    rivalCrewEvery: say('companies-and-rivals', /Ostara Life \| (\d+) turns \| \d+ crews/)[0],
    rivalRoom: say('companies-and-rivals', /Ostara Life \| \d+ turns \| (\d+) crews/)[0],
    rivalHexEvery: cell(RULES, 'Ostara gains a hull hex every'),
    rivalHexSoon: cell(RULES, 'While "Build big" is open for Ostara, every'),
    rivalKeeps: cell(RULES, 'Ostara keeps aboard at least'),
  }
}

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
