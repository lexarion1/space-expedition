# Tools - indexes, checks and simulations

One job: small programs that check the workspace and try the rules before anyone builds them. None of this is the game's code.

Run everything from the workspace root. The Python scripts need only Python 3.9 or newer. `paper_test.c` needs a C compiler. `offers.ts` and `starts.ts` are old: they need Node, and the [game of that day](#the-race-is-gone).

## Which one do I need?

| Question | Tool | Takes | What it showed |
|---|---|---|---|
| Do all links and indexes work? | `links.py`, `index.py` | 1 second | |
| Is the page that shows the whole game up to date? | `guide.py`, `guide.py --check` | 1 second | [guide](../guide/CONTEXT.md) |
| I changed a price, an output, a building time or a flight length. Does Chapter 1 still hold together? | `economy.py` | 10 seconds | [economy simulation](../research/economy-simulation.md) |
| Can a whole campaign be won? What does a rule do to orders, rivals or the war? | `campaign.py` | 10 seconds | [campaign simulation](../research/campaign-simulation.md) |
| Does a player with no friends still have a way back in the war? | `campaign_tables.py target` | 10 seconds | The last target in [economy](../design/economy.md) |
| What do trust, neighbours, crises and the growth of rivals change? Is each answer to a crisis right for somebody? What did 2 routes, refusing and trust that buys time change? | `campaign_tables.py systems answers choices forcing` | 2 minutes | [systems check](../research/systems-check.md) |
| Do the rules that worked on paper fit the full game? | `campaign_tables.py paper prizes` | 2 minutes | [paper rules in the campaign](../research/paper-rules-in-the-campaign.md) |
| When should messages slow down in a first campaign? | `campaign_tables.py newcomers` | 20 seconds | [first campaign check](../research/first-campaign-check.md) |
| Does the game follow its rules? It is the rules of stage 2 a second time, written from the text alone. `--record` writes runs down, and the tests of the game play them again | `need.py` | Seconds | [game](../game/CONTEXT.md) |
| Was the race of stage 2 a game on its own, and with which orders? `--built` uses the [rules of the race](../builds/02_near-zone/rules-race.md) | `near_zone.py --turns 30 --delay 2` | 1 minute | [near zone check](../research/near-zone-check.md) |
| Is an offer on a world, with a price, a real question for the player? Tried with the race | `offers.ts`, [old](#the-race-is-gone) | Half a minute for each table | [world offers check](../research/world-offers-check.md) |
| Was every start of the race fair: each ship with each set of orders? | `starts.ts`, [old](#the-race-is-gone) | Less than a minute for each table | [starts check](../research/starts-check.md) |
| Does the game itself still offer a choice, after a change of its rules? | `npm run bots`, in `game/` | Less than a minute | [game](../game/CONTEXT.md) |
| Does a war feed itself, and does good news come often enough? | `campaign_tables.py rhythm` | 1 minute | [war rhythm check](../research/war-rhythm-check.md) |
| The same as a comparison: many rows, one table | `campaign_tables.py` | 5 to 60 seconds for each table | [campaign simulation](../research/campaign-simulation.md) |
| How many jobs may the ship do at a time? | `building_limits.py` | 10 seconds | [mechanics check, part 4](../research/mechanics-check.md) |
| Is "claim now or wait" a real choice, for one order? | `claims.py` | 15 seconds | [mechanics check, part 2](../research/mechanics-check.md) |
| What would a change of the paper rules do? | `paper_test.c` | 2 seconds for 200 games | [simulated playtest, round 3](../builds/01_paper-test/simulated-playtest.md) |
| What do AI actors make of the paper test? Can a finished round be counted again? | `table/table.py`, `table/check.py` | A round of 8 actors takes minutes, a check seconds | [simulated playtest, from round 4 on](../builds/01_paper-test/simulated-playtest.md) |
| Is there suspense, good news and a hard choice in a finished round? | `table/check.py ROUND pulse` | Seconds | The same |
| Does a blind recipe win the paper test, and is a trial rule worth using? | `table/plans.py` | 5 to 20 seconds for each table | The same |

Every file starts with how to run it. `campaign.py --names` lists every number and rule you can change.

### The race is gone

Until 2026-12-26 stage 2 was a race against a rival. `offers.ts` and `starts.ts` play that game, and the program in `game/` no longer has it. They still run in the last version with the race, in a folder of its own next to this one:

```bash
git worktree add ../space-expedition-race 88e0011
```

```bash
node ../space-expedition-race/_tools/offers.ts
```

## Try a number without editing the design

```bash
python3 -I _tools/campaign.py --try cradle_str=60 squad_str=45
```

```bash
python3 -I _tools/campaign_tables.py friends --try next=decided
```

```bash
python3 -I _tools/economy.py --try "Farm=4"
```

```bash
cc -O2 -o /tmp/paper_test _tools/paper_test.c -lm && /tmp/paper_test name="no raise" raise=0
```

**Old reports stay repeatable.** `campaign_tables.py` starts from the design as it is now. With `--before` it starts from the design that the [campaign simulation](../research/campaign-simulation.md) was written about, without the rules of the [systems check](../research/systems-check.md). With `--old-war` it leaves out only the war rules of 2026-12-25, and with `--old-orders` only the order rules of that day. The tables in the systems check need both. After a big change, do the same: keep the old numbers in `BEFORE`, and say so in the report.

## Where the numbers come from

| Tool | Reads the design? | Written inside the script |
|---|---|---|
| `economy.py` | Yes, every price and time | Habits of the players, a few guesses named in its report |
| `campaign.py` | Yes: `TABLES` finds table rows, `TEXT` finds sentences | `ASSUMED`: what the design does not say. `PACE`: how fast rivals are. `STYLES`: habits of the players |
| `need.py` | Yes, and the rules of the build | Nothing. Where the text leaves something open, a comment says "Guess" |
| `offers.ts` | It plays the game of the race itself, and changes nothing there. Its trial leaves out the offers that the game has now, and gives it the ship, the orders and the slower Ostara of that day | The offers and their prices, in `OFFERS` |
| `starts.ts` | It plays the game of the race itself, and changes nothing there. The starts come from the rules of that build | The plans of its two players |
| `building_limits.py` | Prices and outputs | Slots and building times, in `RULES` |
| `claims.py` | No | Delay, countdown, worlds and rivals, at the top |
| `paper_test.c`, `table/table.py` | No. The other way round: the text of the paper rules is made from `table/players-rules.md` and `ROUNDS` | Every rule and card of the [paper test](../builds/01_paper-test/rules.md), and in `ROUNDS` the rules that a round tried. `paper_test.c` still has the old rule, where later news can make the rival first |

**If you rename a row or a sentence in the design,** `economy.py` or `campaign.py` stops and names what it cannot find. Fix the label in the script. Never copy the number into it.

**Minus signs are dropped.** A row that says -1 is read as 1, and the script knows that it is a loss. If a number may go up or down, add its name to `SIGNED` in both scripts, or a loss turns into a gain.

## Add a rule to the campaign

1. Add it to `RULES` in `campaign.py`. The default is the rule as the design has it now.
2. Use `self.rules["name"]` where the rule acts. `Game` is Chapter 1, `Campaign` is the war. Each method is named after what it does.
3. If the design gives a number for it, read that number through `TABLES` or `TEXT`. If not, add it to `ASSUMED`.
4. **Teach the players to use it.** A rule that no simulated player uses will look useless.
5. Run `campaign_tables.py check`, then compare: `campaign.py` against `campaign.py --try name=value`.
6. To keep the comparison, add an `@experiment` to `campaign_tables.py`. The comment at its top says how.

If a guess in `ASSUMED` gets a number in the design, move it to `TABLES` or `TEXT`.

## Play a round with AI actors

1. Add the rules on trial to `ROUNDS` in `table/table.py`, with a new number. Try them with `table/plans.py` first.
2. Run `python3 -B -I _tools/table/check.py random`. For switches that only the simple plans use, run `check.py ideas` too.
3. Make a table outside the project: `python3 -B -I _tools/table/table.py setup DIR ROUND`. The actors use only the copy in `DIR`, so they cannot see the design.
4. Four personalities play, twice each: seat `a` starts with Game 1, seat `b` with Game 2. **Swap the cards too.** Game 1 and Game 2 have different cards, so a second round with `mirror` has to give each game the cards of the other. Without it, "liked Game 1 more" may only mean "had better cards": see [round 17](../builds/01_paper-test/simulated-playtest.md#rounds-17-and-18-a-fair-test-of-the-delay).
5. Copy `DIR/play/` to `table/rounds/ROUND/`. Then `check.py ROUND games`, `answers` and `claims` read the round. Rounds 5 to 16 kept the cards of round 4. For new cards, set `deal` in `ROUNDS`. How good each set of cards is, `plans.py cards` tells.
6. Write the report in `../builds/01_paper-test/simulated-playtest.md`. `check.py ROUND pulse` counts what a player looks forward to, and the report has the targets.

**The text of the rules is `table/players-rules.md`.** Its numbers come from `ROUNDS`. Copy the `rules.txt` of a finished round to `table/rounds/ROUND/`, because the text changes later. `ROUNDS[19]` holds the [paper rules](../builds/01_paper-test/rules.md) that Alexander chose on 2026-12-25, and no actor has played it. A new round starts from there. If Alexander takes new rules, print them and put them into `rules.md`:

```bash
python3 -B -I _tools/table/table.py text 19
```

## How to read a result

- **Run it twice, with other dice** (`--from`, `--dice` or `seed=`). A difference that does not come back was luck.
- **Blame the player before the rule.** If nobody wins, run `campaign_tables.py search`, which looks for better habits, and read one game with `campaign.py --log Steady 7`.
- **Change the guesses too.** A conclusion that turns around with one guess is not a conclusion.
- **It never says whether something is fun.**

## Inputs
- Working (this run): a question from `../decisions/open.md`, or a rule somebody wants to change
- Reference (every run): `../design/`

## Process
1. Pick the tool in the first table.
2. Run it as the design is, then with the change, then both with other dice.
3. Write what you learned in `../research/`, following its [CONTEXT](../research/CONTEXT.md). Say what was guessed.
4. Do not change the design from a result alone. A person decides, in `../decisions/open.md`.

## Outputs
- A table on the screen. No tool here changes a design file. Only two write files: `index.py` the indexes, and `guide.py` the page in `../guide/`.

## Check
Another person can run the command in the report and get the same table.
