/**
 * Playtests in a real browser. Every AI actor has a seat: one window, a mouse, a keyboard, and a picture after every action.
 *
 *   node play/browser.ts setup DIR URL NAME...     make a folder with a seat for everybody. It must not exist yet
 *   node DIR/seat.ts NAME open|look                what an actor uses, and nothing else. It prints the path of a picture
 *                    NAME click X Y | hover X Y | scroll X Y DOWN | key F     and after it, in quotes, what they think
 *   node play/browser.ts count DIR                 pauses of a flight on which a player could only press on
 *
 * Needs a Chrome without a window: Chrome --headless=new --remote-debugging-port=9333 --user-data-dir=SOME_EMPTY_FOLDER about:blank
 * Freeze the game for a round (npx vite build --outDir ...) and serve that copy: the seats must all play the same version.
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ME = fileURLToPath(import.meta.url), CHROME = 'http://127.0.0.1:9333', W = 1440, H = 900
interface Seat { url: string; target?: string; start: number; n: number }
interface Line { n: number; s: number; what: string; at: unknown; hit: string; turn: string; score: string; dialog: string; note: string; strip?: string; stop: string; say: string }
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
  if (!dir || !url || !names.length || names.some((n) => !/^[a-z]+$/.test(n))) throw new Error('Say a folder, the address of the game, and names in small letters.')
  mkdirSync(dir) // stops if it is there: old seats are never written over
  copyFileSync(ME, join(dir, 'seat.ts'))
  for (const n of names) {
    mkdirSync(join(dir, n))
    writeFileSync(join(dir, n, 'seat.json'), JSON.stringify({ url, start: 0, n: 0 } satisfies Seat))
  }
  console.log(`An actor plays with: node ${join(dir, 'seat.ts')} ${names[0]} open "what you think"`)
}

/** What the page says, for the log. Runs inside the page. */
const READ = `(() => {
  const t = (s) => document.querySelector(s)?.innerText?.replace(/\\s+/g, ' ').trim() ?? ''
  return { turn: t('#top .turn b'), score: t('#top .score b'), dialog: document.querySelector('dialog')?.open ? t('dialog h1') : '', note: t('#bottom .note'), strip: t('#strip'), stop: t('#now h2') }
})()`

async function play([name, what = 'look', ...rest]: string[]) {
  const dir = join(dirname(ME), name ?? ''), file = join(dir, 'seat.json')
  if (!/^[a-z]+$/.test(name ?? '') || !existsSync(file)) return console.log('There is no such seat.')
  const seat = JSON.parse(readFileSync(file, 'utf8')) as Seat
  if (!seat.target) {
    const chrome = await connect((await (await fetch(`${CHROME}/json/version`)).json() as { webSocketDebuggerUrl: string }).webSocketDebuggerUrl)
    const { browserContextId } = await chrome.send('Target.createBrowserContext')
    seat.target = (await chrome.send('Target.createTarget', { url: seat.url, browserContextId, width: W, height: H })).targetId as string
    seat.start = Date.now()
    chrome.close()
    await sleep(1500)
  }
  const page = await connect(`${CHROME.replace('http', 'ws')}/devtools/page/${seat.target}`)
  await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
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
  for (let i = 0; i < 60 && await js(`!!document.querySelector('#game.flying')`); i++) await sleep(200)
  const shot = join(dir, `${String(++seat.n).padStart(3, '0')}.png`)
  writeFileSync(shot, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  appendFileSync(join(dir, 'log.jsonl'), JSON.stringify({ n: seat.n, s: Math.round((Date.now() - seat.start) / 1000), what, at: what === 'key' ? rest[0] : at, hit, ...await js(READ), say } satisfies Line) + '\n')
  writeFileSync(file, JSON.stringify(seat))
  await page.send('Page.setWebLifecycleState', { state: 'frozen' }) // the window sleeps while the player thinks
  page.close()
  console.log(`${hit === 'nothing' ? 'You clicked on something that is not a button.\n' : ''}Look at the picture: ${shot}`)
}

/** A pause is a turn on which a flight stopped. It is empty if the player did nothing there but press on. */
export function pauses(log: Pick<Line, 'turn' | 'stop' | 'hit'>[], last: string): { all: string[]; empty: string[] } {
  const all: string[] = [], empty: string[] = []
  let turn = ''
  log.forEach((l, i) => {
    if (turn && l.turn && l.turn !== turn && l.turn !== last && !/^Stop \d/.test(l.stop)) {
      all.push(l.turn)
      const next = log.findIndex((x, j) => j > i && x.turn !== l.turn), here = log.slice(i + 1, next < 0 ? log.length : next)
      if (next > 0 && !here.some((x) => /^(build|crew|claim|open|drop) /.test(x.hit))) empty.push(l.turn)
    }
    turn = l.turn || turn
  })
  return { all, empty }
}

function count([dir]: string[]) {
  const sum = [0, 0]
  for (const name of readdirSync(dir).filter((n) => existsSync(join(dir, n, 'log.jsonl')))) {
    const log = readFileSync(join(dir, name, 'log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Line), { all, empty } = pauses(log, 'Turn 30'), end = log.at(-1)!
    sum[0] += all.length
    sum[1] += empty.length
    console.log(`${name.padEnd(8)}${log.length} actions, stopped on ${end.turn} at ${end.score}. ${empty.length} of ${all.length} pauses empty${empty.length ? `: ${empty.join(', ')}` : ''}`)
  }
  console.log(`Together ${sum[1]} of ${sum[0]} pauses of a flight were empty.`)
}

if (process.argv[1] && fileURLToPath(import.meta.url).endsWith(process.argv[1].split('/').at(-1)!)) {
  const [what, ...rest] = process.argv.slice(2)
  if (ME.endsWith('/seat.ts')) await play([what, ...rest])
  else if (what === 'setup') setup(rest)
  else if (what === 'count') count(rest)
  else console.log('setup DIR URL NAME... | count DIR')
}
