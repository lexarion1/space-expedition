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

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, second: 2, third: 3, fourth: 4 }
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
const SHIPS = ['known', 'long', 'full'], TRAITS = ['air', 'water', 'soil', 'temperature', 'gravity']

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

const stars = (side: string) => [2, 3, 4].map((column) => cell(RULES, side, column))

function readAll() {
  const [crewSize] = say('city-ship', /shown as crews of (\d+)/)
  const energy = (name: string) => cell('city-ship', name, 2)
  const layout = rows('city-ship').filter((r) => /^-?\d+, -?\d+$/.test(r[0]))
    .map(([at, what]) => ({ q: Number(at.split(',')[0]), r: Number(at.split(',')[1]), module: what === 'Empty' || what === 'Lab' ? null : what.toLowerCase() })) // no tech here, so there is no lab
  if (!layout.length) missing.push('no ship at launch in city-ship.md')
  const extra = layout.find((h) => h.q === cell(RULES, 'One more reactor at launch') && h.r === cell(RULES, 'One more reactor at launch', 1, 1))
  if (extra && extra.module === null) extra.module = 'reactor'
  else missing.push('no empty hex for one more reactor at launch')
  const [worseFrom] = say(RULES, /Steps worse with each flight, from world (\d+) on/)
  const crews = cell('city-ship', 'Crews at launch'), food = cell('economy', 'Food at launch')
  return {
    // one run
    worlds: cell(RULES, 'Worlds in a run'),
    flawChance: cell(RULES, 'Chance that a trait is a flaw') / 100,
    freeHungry: cell(RULES, 'Hungry turns that cost nobody'),
    mustStay: cell(RULES, 'Crews that must stay aboard'),
    worse: cell(RULES, 'Steps worse with each flight'),
    worseLate: cell(RULES, `Steps worse with each flight, from world ${worseFrom} on`),
    worseFrom,
    stars: { class: stars('The class'), worlds: stars('The worlds'), ship: stars('The ship') },
    points: say(RULES, /(\d+) points for each strong colony, (\d+) for each struggling one/),
    // the need at home
    needs: needs(),
    startStep: { first: cell(RULES, 'First campaign'), full: cell(RULES, 'Later campaign') },
    storedSteps: say('the-need', /at most (\d+) steps/)[0],
    children: say('the-need', /knows (\d+) children by name/)[0],
    lost: [0, 1, 2, 3, 4, 5].map((k) => Number(rows('the-need').find((r) => r[0] === String(k) && r.length === 5)?.[4] ?? NaN)),
    containerSteps: say('the-need', /That takes (\d+) step off, once at each stop/)[0],
    // colonies
    sends: { struggling: cell('the-need', 'Struggling'), strong: cell('the-need', 'Strong'), wanted: cell('the-need', 'Strong, on a world that has what Earth looks for') },
    readyAfter: say('the-need', /ready when you arrive at the (\w+) stop after it/)[0],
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
    uses: { homes: energy('Homes'), farm: energy('Farm'), reactor: 0, workshop: energy('Workshop'), antenna: energy('Antenna'), telescope: energy('Telescope') },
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
    cardGrow: say(RULES, /every new crew comes (\d+) turn sooner/)[0],
    cardScout: cell(RULES, 'Traits that Scout shows'),
    // the way
    jumpMin: cell('star-map', 'Jump'),
    jumpMax: cell('star-map', 'Jump', 1, 1),
    seen: cell('star-map', 'Traits you see before you choose a route'),
    delay: cell('messages-and-satellites', 'No satellites'),
    firstSlowStop: say('messages-and-satellites', /Until you reach stop (\d+),\*\* messages arrive at once/)[0],
    firstSlow: say('messages-and-satellites', /From stop \d+ on,\*\* they take (\d+) turn/)[0],
    firstFullStop: say('messages-and-satellites', /From the Middle zone on,\*\* which is stop (\d+)/)[0],
    // offers
    offers: {
      wreck: { crews: cell(RULES, 'The broken ship'), loads: cell(RULES, 'The broken ship', 1, 1), containers: cell(RULES, 'The broken ship', 2) },
      sleepers: { crews: cell(RULES, 'The sleepers'), steps: cell(RULES, 'The sleepers', 2) },
      mine: { steps: cell(RULES, 'The mine'), crews: cell(RULES, 'The mine', 1, 1) },
      valley: { crews: cell(RULES, 'The quiet valley'), loads: cell(RULES, 'The quiet valley', 1, 1) },
      village: { loads: cell(RULES, 'The hungry village'), crews: cell(RULES, 'The hungry village', 2), alive: say(RULES, /The village has (\d+) crews, the settlers (\d+)/)[0] },
      settlers: { crews: cell(RULES, 'The lost settlers'), loads: cell(RULES, 'The lost settlers', 2), alive: say(RULES, /The village has (\d+) crews, the settlers (\d+)/)[1] },
      freighter: { steps: cell(RULES, 'The slow freighter'), loads: cell(RULES, 'The slow freighter', 1, 1) },
      garden: { flaws: cell(RULES, 'The old garden'), materials: cell(RULES, 'The old garden', 1, 1) },
    },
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
