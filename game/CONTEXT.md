# Game - the program that can be played

One job: the current [build](../builds/_index.md) as a program. It decides no rule and holds no number of its own: rules live in `../design/` and in the `rules.md` of the build. Why it is made this way: [technical plan](../design/technical.md).

## Play it

`make play` in the folder above. Settings, keys, and what to do if it does not start: [README](../README.md).

## Where things are

| Folder | What it holds |
|---|---|
| `tools/numbers.ts` | Reads the tables of the design into `src/rules/numbers.json`. It stops and names a row it cannot find |
| `src/rules/` | `world.ts` the dice, `run.ts` everything that is true, `view.ts` what the player may know |
| `src/text/words.ts` | Every sentence of the game, for the screen and for the text game |
| `src/screen/` | `session.ts` one run, `panels.ts` the page, `pages.ts` the menu and every other page over the game, `settings.ts` text size, speed and keys, `style.css` the look, `guide.ts` the guide of a first run, `howto.ts` the page with six pictures, `main.ts` clicks, keys and the flight. The solar system: `system.ts` works out where every world, orbit, name and camera is, and draws nothing. The pictures: `stage.ts` draws all of them and the solar system on one canvas behind the page, `shaders.ts` gives them depth, `art.ts` says which picture belongs to what |
| `art/` | How the pictures are made, and how to make a new one: see its [CONTEXT](art/CONTEXT.md) |
| `public/art/` | The pictures that the game loads. `art/cut.py` writes them |
| `play/` | `player.ts` a simulated player, `bots.ts` thousands of runs, `table.ts` the text game for AI actors, `browser.ts` seats for actors in a real browser, `rounds/` what the actors did |
| `test/` | The tests, and 40 runs recorded from `../_tools/need.py`. `rules`: the rules. `replay`: the recorded runs. `screen`: every sentence, picture and button of the page. `system`: the map. `guide`: the guide |

## Inputs
- Working (this change): the `rules.md` of the current build
- Working (this change): the design file of the rule that changes
- Working (a change of the screen): `../design/interface-rules.md`, what earns a place, where it stands, and the limits
- Working (a new or changed picture): `art/CONTEXT.md`
- Reference (every change): `../design/technical.md`

## Process
1. **A rule or a number changes in the documents first.** `npm run numbers` brings numbers over.
2. Change `src/rules/`, and the same rule in `../_tools/need.py`. The two are written apart on purpose: each one checks the other.
3. Record the runs again: `python3 -B -I ../_tools/need.py --record 40 test/fixtures/simulated-runs.json`
4. `npm test`, then `npm run bots` if a rule or a price changed. It takes less than a minute and shows whether an offer, or "ask now, or wait?", now has an obvious answer.
5. Look at it in the browser. After a change of the screen, go through [the list](../design/interface-rules.md#before-a-screen-is-done) at the end of the interface rules: smallest window, largest text, keys alone.

## Play a round with AI actors

1. Add the worlds to `ROUNDS` in `play/table.ts`, with a new number.
2. Make a table outside the project: `node play/table.ts setup DIR ROUND`. The actors use only the copy in `DIR`.
3. Four personalities play, twice each. What a seat can do is in the comment at the top of `play/table.ts`.
4. `node play/table.ts count DIR` counts the round. Copy the seats to `play/rounds/ROUND/`, and write the report into the folder of the build.

**In a real browser:** the same, with `play/browser.ts`. It shows whether the screen is clear, and the text game shows whether the rules are good. The steps are in the comment at its top. Its logs are in `play/rounds/browser/`, `browser2/` and `browser3/`.

## Outputs
- A game that runs with one command. `npm run build` puts a version for any web server into `dist/`

## Check
`npm test` says that nothing failed.
