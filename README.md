# Every Sun We Leave

A turn-based strategy game in the making (working title). You leave Earth with a city-ship. A class of 24 children stays behind and lives on what you send, new worlds want your people, and your ship needs both. It is rarely enough for all three.

This folder holds the design, the simulations that try the rules, and the first part of the game that can be played: see [where it stands](builds/_index.md).

## Play it

You need [Node](https://nodejs.org) 24 or newer, and `make`. On a Mac, `make` comes with Apple's command line tools: `xcode-select --install`.

In this folder:

```bash
make play
```

The first time, this also installs what the game needs into `game/node_modules/`, so you have to be online. Then your browser opens the game at `http://127.0.0.1:5173`. It runs only on this computer. **Ctrl+C** in the terminal stops it.

**Without `make`:** the same in three steps.

```bash
cd game
```

```bash
npm install
```

```bash
npm run dev
```

### In the game

| Button | What you get |
|---|---|
| Learn by playing | A guide points at one thing at a time on Earth, and helps when something new happens. Start here |
| Play without a guide | The same start: Earth needs food, and letters get slower as you fly away. New worlds every time. After your first run it is called "First run again" |
| A harder run | Earth needs food, medicine or a place to live, you get one of five ships, and letters are slow from the first turn. After your first run it is called "New run" and stands on top |
| Go on | Back to the run you left, also after you closed the page |

**How to play** is one page with six pictures, and a link to all rules and numbers. You find it on the first screen and at the top left.

**The world fills the window, and panels lie over it.** Every panel closes with its ×. The round buttons at the top left open and close them, and X hides all of them at once.

The mouse does everything, and so does the keyboard. The key stands on its button:

| Key | What it does |
|---|---|
| F | The bright button: your next step, or fly. On the way any key or click makes it faster |
| E | End one turn |
| U | Take back |
| B | Go to the ship, to build |
| M | Change the view: your ship, this sun, all suns. The mouse wheel does it too, and brings your ship nearer |
| 1 to 5 | The five round buttons around the bright one |
| T | Better rooms: what your labs can learn |
| R, G, C, L | Open or close a panel: Earth, goals, your people, letters |
| X | Hide all panels and signs. Any key brings them back, and M still changes the view |
| N | Show a name on every room |
| Arrows, Tab, Enter | Move inside a part of the screen, go to the next part, choose |
| H | How to play |
| Esc | Go back, or open the menu. On the way it stops the ship |

**Settings** are in the menu: bigger text, the speed of a flight, less movement, full screen, and other keys.

The game is made for a desktop computer, not for a phone. How its screen is made, and why: [interface rules](design/interface-rules.md). The pictures look like photos, and the game gives them depth: they move with the mouse. How they are made: see [art](game/art/CONTEXT.md). In a browser without WebGL they stay flat, the worlds are plain discs, and you can still play.

### Play the same worlds again

A number decides the worlds, their offers, the ship and what Earth needs. The same number gives the same run, so two people can compare.

```bash
make play SEED=101 START=full
```

`START` is `first` or `full`. Or add it to the address yourself: `?seed=101&start=full`.

### If it does not start

| What you see | What to do |
|---|---|
| `Unknown file extension ".ts"`, or a warning about `engines` | Your Node is too old. `node --version` must say 24 or more |
| `The game is already running` | It runs in another terminal. `make play` opens that one |
| `Found another Vite dev process` | The same, on another port. The message names the address |
| `Port 5173 is already in use` | Another program has that port: `make play PORT=5174` |
| No browser opens | Open the address in the terminal yourself |

## All commands

`make` alone lists every command with its settings. The ones you need most:

| Command | What it does |
|---|---|
| `make play` | Starts the game |
| `make build` | Makes a finished version for any web server, in `game/dist/` |
| `make preview` | Makes that version and shows it in the browser |
| `make check` | Tests the game, the links and the guide, in a few seconds. Run it before you commit |
| `make bots` | Simulated players try every plan in the game |
| `make docs` | After a change in the documents: rebuilds the indexes and the guide, checks the links |
| `make guide-open` | Shows the whole design on one page |

The other commands are simulations, and rounds with AI actors. They take their settings in `ARGS`:

```bash
make economy ARGS='--try "Farm=4"'
```

`make economy` ends with `Error 1` if the economy misses one of its targets. That is a result, not a broken command. Which simulation answers which question: [tools](_tools/CONTEXT.md).

## Read on

| You want to | Go to |
|---|---|
| See the whole game on one page | `make guide-open` |
| Know how the program is made | [game](game/CONTEXT.md) |
| Read how one system works | [design](design/_index.md) |
| See what is planned, and what is still open | [roadmap](builds/roadmap.md), [open questions](decisions/open.md) |
| Work here with an AI agent | [AGENTS.md](AGENTS.md) |
