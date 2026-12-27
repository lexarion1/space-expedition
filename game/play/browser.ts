/**
 * Playtests in a real browser. Every AI actor has a seat: one window, a mouse, a keyboard, and a picture after every action.
 *
 *   node play/browser.ts setup DIR URL NAME...     make a folder with a seat for everybody. It must not exist yet. NAME=1280x720 gives a seat another window
 *   node DIR/seat.ts NAME open|look                what an actor uses, and nothing else. It prints the path of a picture
 *                    NAME click X Y | hover X Y | scroll X Y DOWN | key F     and after it, in quotes, what they think
 *   node play/browser.ts count DIR                 play every run again: its stars, and the pauses on which a player could only press on.
 *                                                DIR: the seats, or a round in play/rounds/ with a runs.json, as long as the rules have not changed since
 *
 * Needs a Chrome without a window: Chrome --headless=new --remote-debugging-port=9333 --user-data-dir=SOME_EMPTY_FOLDER about:blank
 * Freeze the game for a round (npx vite build --outDir ...) and serve that copy: the seats must all play the same version.
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Saved } from '../src/screen/session.ts'

const ME = fileURLToPath(import.meta.url), CHROME = 'http://127.0.0.1:9333'
/** runs: every run of this seat, as far as it got. */
interface Seat { url: string; size: [number, number]; target?: string; start: number; n: number; runs: Saved[] }
/** What the page showed after an action. asks: the open question at the bottom. next: what the big button does now. view: how far you look. open: the panels that are open. */
interface Seen { sides: string; dialog: string; asks: string; next: string; strip: string; coach: string; view: string; open: string }
interface Line extends Seen { n: number; s: number; what: string; at: unknown; hit: string; turn: number; say: string }
/** Is this still the run from before? One press on Undo can take back a whole pack of loads, but never the end of a turn. So up to there everything stays the same. */
const goesOn = (was: Saved | undefined, now: Saved | undefined) => !!was && !!now && was.seed === now.seed && was.start === now.start
  && was.commands.slice(0, was.commands.lastIndexOf('end') + 1).every((c, i) => now.commands[i] === c)
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function connect(url: string) {
  const ws = new WebSocket(url), wait = new Map<number, (d: any) => void>()
  let id = 0
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id) } }
  return {
    send: (method: string, params: object = {}) => new Promise<any>((ok, no) => { wait.set(++id, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result))); ws.send(JSON.stringify({ id, method, params })) }),
    close: () => ws.close(),
  }
}

function setup([dir, url, ...names]: string[]) {
  const seats = names.map((n) => n.match(/^([a-z]+)(?:=(\d+)x(\d+))?$/))
  if (!dir || !url || !names.length || seats.some((m) => !m)) throw new Error('Say a folder, the address of the game, and names in small letters.')
  mkdirSync(dir) // stops if it is there: old seats are never written over
  copyFileSync(ME, join(dir, 'seat.ts'))
  for (const [, n, w = 1440, h = 900] of seats as RegExpMatchArray[]) {
    mkdirSync(join(dir, n))
    writeFileSync(join(dir, n, 'seat.json'), JSON.stringify({ url, size: [Number(w), Number(h)], start: 0, n: 0, runs: [] } satisfies Seat))
  }
  console.log(`An actor plays with: node ${join(dir, 'seat.ts')} ${seats[0]![1]} open "what you think"`)
}

/** What the page says, for the log. Runs inside the page. */
const READ = `(() => {
  const there = (e) => !!e && e.checkVisibility({ visibilityProperty: true }), t = (s) => { const e = document.querySelector(s); return there(e) ? e.innerText.replace(/\\s+/g, ' ').trim() : '' }
  const sides = [...document.querySelectorAll('#goals .goal')].map((e) => (e.querySelector('b')?.innerText ?? '?') + ' ' + '★'.repeat(+(e.querySelector('.stars')?.getAttribute('aria-label')?.[0] ?? 0))).join(', ')
  return { run: window.run(), sides, dialog: document.querySelector('dialog')?.open ? t('dialog h1') : '', asks: t('#console h2'), next: [t('#says'), t('#dial .note')].filter(Boolean).join(': '), strip: t('#strip'), coach: t('#coach'),
    view: document.querySelector('#views [aria-pressed=true][data-view]')?.dataset.view ?? '', open: ['earth', 'goals', 'colonies', 'chart', 'letters', 'console', 'tree', 'word'].filter((id) => there(document.getElementById(id))).join(' ') }
})()`

async function play([name, what = 'look', ...rest]: string[]) {
  const dir = join(dirname(ME), name ?? ''), file = join(dir, 'seat.json')
  if (!/^[a-z]+$/.test(name ?? '') || !existsSync(file)) return console.log('There is no such seat.')
  const seat = JSON.parse(readFileSync(file, 'utf8')) as Seat, [width, height] = seat.size
  if (!seat.target) {
    const chrome = await connect((await (await fetch(`${CHROME}/json/version`)).json() as { webSocketDebuggerUrl: string }).webSocketDebuggerUrl)
    const { browserContextId } = await chrome.send('Target.createBrowserContext')
    seat.target = (await chrome.send('Target.createTarget', { url: seat.url, browserContextId, width, height })).targetId as string
    seat.start = Date.now()
    chrome.close()
    await sleep(1500)
  }
  const page = await connect(`${CHROME.replace('http', 'ws')}/devtools/page/${seat.target}`)
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await page.send('Page.setWebLifecycleState', { state: 'active' })
  const js = async (expression: string) => (await page.send('Runtime.evaluate', { expression, returnByValue: true })).result.value
  const mouse = (type: string, x: number, y: number, more = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, ...more })
  const isNumber = (r: string) => /^-?\d+$/.test(r), at = rest.filter(isNumber).map(Number), [x, y, down = 300] = at
  const say = rest.filter((r) => !isNumber(r)).slice(what === 'key' ? 1 : 0).join(' ')
  let hit = ''
  if (what === 'click') {
    hit = await js(`(() => { const e = document.elementFromPoint(${x}, ${y})?.closest('button, summary, a'); return e ? (Object.values(e.dataset)[0] || e.innerText || '').slice(0, 60) + (e.disabled ? ' (disabled)' : '') : 'nothing' })()`)
    await mouse('mouseMoved', x, y)
    for (const type of ['mousePressed', 'mouseReleased']) await mouse(type, x, y, { button: 'left', clickCount: 1 })
  } else if (what === 'hover') await mouse('mouseMoved', x, y)
  else if (what === 'scroll') await mouse('mouseWheel', x, y, { deltaX: 0, deltaY: down })
  else if (what === 'key') {
    const named: Record<string, [string, number]> = { escape: ['Escape', 27], esc: ['Escape', 27], enter: ['Enter', 13], tab: ['Tab', 9], space: [' ', 32], up: ['ArrowUp', 38], down: ['ArrowDown', 40], left: ['ArrowLeft', 37], right: ['ArrowRight', 39] }
    const k = (rest[0] ?? '').toLowerCase(), [key, code] = named[k] ?? [k, k.toUpperCase().charCodeAt(0)]
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : key.length === 1 ? key : undefined })
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code })
  } else if (what !== 'open' && what !== 'look') { page.close(); return console.log('open | look | click X Y | hover X Y | scroll X Y DOWN | key F') }
  await sleep(450)
  for (let i = 0; i < 60 && await js(`!!document.querySelector('#game.flying, #game.moving')`); i++) await sleep(200)
  for (let i = 0; i < 20 && await js(`document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime < 9e4)`); i++) await sleep(100) // no picture in the middle of a movement
  const shot = join(dir, `${String(++seat.n).padStart(3, '0')}.png`)
  writeFileSync(shot, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  const { run, ...seen } = await js(READ) as Seen & { run: Saved }
  if (goesOn(seat.runs.at(-1), run)) seat.runs[seat.runs.length - 1] = run
  else if (run.commands.length) seat.runs.push(run)
  appendFileSync(join(dir, 'log.jsonl'), JSON.stringify({ n: seat.n, s: Math.round((Date.now() - seat.start) / 1000), what, at: what === 'key' ? rest[0] : at, hit, turn: 1 + run.commands.filter((c) => c === 'end').length, ...seen, say } satisfies Line) + '\n')
  writeFileSync(file, JSON.stringify(seat))
  await page.send('Page.setWebLifecycleState', { state: 'frozen' }) // the window sleeps while the player thinks
  page.close()
  console.log(`${hit === 'nothing' ? 'You clicked on something that is not a button.\n' : ''}Look at the picture: ${shot}`)
}

/** Every run again. A pause is a turn on which a flight stopped. It is empty if the player did nothing there but press on. */
async function count([dir]: string[]) {
  const { act, newRun } = await import('../src/rules/run.ts'), { needsYou, view } = await import('../src/rules/view.ts'), sum = [0, 0]
  const read = (...file: string[]) => readFileSync(join(dir, ...file), 'utf8')
  const seats: [string, Saved[], number][] = existsSync(join(dir, 'runs.json'))
    ? Object.entries(JSON.parse(read('runs.json')) as Record<string, Saved[]>).map(([n, runs]) => [n, runs, read(`${n}.jsonl`).trim().split('\n').length])
    : readdirSync(dir).filter((n) => existsSync(join(dir, n, 'seat.json'))).map((n) => { const s = JSON.parse(read(n, 'seat.json')) as Seat; return [n, s.runs, s.n] })
  for (const [name, kept, actions] of seats) {
    const runs = kept.filter((g, i) => !goesOn(g, kept[i + 1])) // up to round 6 a seat kept a run twice after such an Undo
    for (const [i, g] of runs.entries()) {
      const run = newRun(g.seed, g.start), all: number[] = [], empty: number[] = []
      let stopped = false, did = false
      for (const c of g.commands) {
        const was = view(run), turn = run.turn
        act(run, c)
        if (c !== 'end') { did = true; continue }
        if (stopped) { all.push(turn); if (!did) empty.push(turn) }
        stopped = !run.atStop && !run.over && !!needsYou(run, was)
        did = false
      }
      const v = view(run), sides = (['class', 'worlds', 'ship'] as const).map((x) => `${x} ${v.sides[x].count} (${v.sides[x].stars})`).join(', ')
      sum[0] += all.length
      sum[1] += empty.length
      console.log(`${name.padEnd(8)}run ${i + 1}, seed ${g.seed} ${g.start}: ${v.over || `stopped on turn ${v.turn}`}, ${sides}, ${g.commands.length} commands. ${empty.length} of ${all.length} pauses empty${empty.length ? `: turn ${empty.join(', ')}` : ''}`)
    }
    console.log(`${name.padEnd(8)}${actions} actions`)
  }
  console.log(`Together ${sum[1]} of ${sum[0]} pauses of a flight were empty.`)
}

if (process.argv[1] && fileURLToPath(import.meta.url).endsWith(process.argv[1].split('/').at(-1)!)) {
  const [what, ...rest] = process.argv.slice(2)
  if (ME.endsWith('/seat.ts')) await play([what, ...rest])
  else if (what === 'setup') setup(rest)
  else if (what === 'count') await count(rest)
  else console.log('setup DIR URL NAME... | count DIR')
}
