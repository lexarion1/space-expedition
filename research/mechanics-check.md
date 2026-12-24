# Mechanics check - does each turn, and each claim, ask a real question?

Run on 2026-12-24 for [mechanics](../design/mechanics.md). **This is not a playtest.** It counts moments where a choice exists, not whether the choice is fun. Part 2 is `_tools/claims.py` and part 4 is `_tools/building_limits.py`: see [tools](../_tools/CONTEXT.md). The script of part 1 was not kept. `_tools/campaign.py` now counts the turns that ask nothing.

## Part 1: turns

**Question:** how many turns give the player something new to decide?

**Method:** a changed copy of `_tools/economy.py`, 1,500 campaigns for each of its 8 play styles. A turn "asks" if it has a stop, a birth, finished research, a crisis, a colony call, news of a rival's claim, or a result. That is generous: a birth counts even if the new crew's job is obvious.

| | As designed | With one building job at a time |
|---|---|---|
| Turns between stops that ask something | 33% to 48% | 49% to 60% |
| Turns with something due within 3 turns | 87% to 96% | 93% to 98% |
| Planners' ships lost, worst style | 1.6% | 2.1% |
| Targets in [economy](../design/economy.md) met | 11 of 11 | 11 of 11 |

"One job at a time" means that a module takes 2 turns, and a hull hex or a repair takes 1. All materials were still paid at the stop, so the choice "what next?" was not simulated here. [Part 4](#part-4-how-many-jobs-at-a-time) does that.

- **More than half of the turns between stops are silent.** Builders and Turtles have the most. The AI players in the [paper test](../builds/01_paper-test/simulated-playtest.md) named the same problem.
- **The pillar "something is always coming" is nearly met, not fully.**
- **A stop asks about 1.5 things at once,** so stops are not overloaded.

## Part 2: claims

**Question:** is "claim now or wait" decided by the situation, or only by the world you found?

**Method:** one "Found a colony" order, against 1 or 2 rivals, with the delay and countdown of the design. A learning program played 6,000 to 8,000 orders in each round of learning and found the better answer for each situation. 96 setups with one claim per order: poor to rich worlds, patient and hasty rivals, the rival's quality shown or hidden, and a reward for the first claim of 0, 1/4, 1/2 or 1 container. 24 more setups allowed a second, better claim. Everything ran twice with different dice.

| Finding | Numbers |
|---|---|
| A perfect world: always claim | In every setup, both times |
| A good world, before any news: one answer nearly always fits | 89 of 96 setups in the second run |
| If you may claim again, claim a good world at once | Right in 47 of 48 runs |
| Two rivals, first claim earns 1 container | "Claim now" was right at 62% to 94% of the choices |
| Two rivals, first claim earns nothing | 22% to 55% |
| When one rival claims, on poor worlds | Patience 4: after 8 turns on average. Patience 6: 10. Patience 8: 11 |

- **One claim per order is needed.** Without it, waiting almost never makes sense. The paper test has the rule and the design did not say it. Now it does: see [orders](../design/orders.md).
- **The world decides, not the moment.** Within one setup, players would learn one rule, such as "never send less than good", and stop thinking. This fits the simulated playtest, where the hardest choices were how many crews or supplies to spend.
- **A whole container for being first may be too much with two rivals.** It turns waiting into rushing. This belongs to an [open](../decisions/open.md) question.

## Part 3: grades for the two orders of stage 2

**Method:** the same campaigns as part 1, without the building change. How many had reached each size by turn 21, about the end of the Near zone, and by turn 30?

| Hull | Builder, turn 21 | Builder, turn 30 | All play styles, turn 21 |
|---|---|---|---|
| 14 | 62% | 75% | 2% to 100% |
| 15 | 39% | 69% | 0% to 98% |
| 16 | 5% | 55% | 0% to 96% |

- **"Grow" had no better claim that anyone reached.** No style had 13 crews by turn 21, because the homes at launch are full at 12. A third homes module opens the way, so a better claim costs materials and turns. That makes it a real choice.

## Part 4: how many jobs at a time

**Question:** should the ship build many things at once, one at a time, or one building and one unit?

**Method:** another changed copy of `_tools/economy.py`. Players may now start a job on any turn, and pay when it starts. A module takes 2 turns, a hull hex, a repair or a satellite 1. With **fast repairs**, repairs need no slot and all run at once. A **unit** is something that leaves the ship: a satellite now, a squadron in the war. 1,000 campaigns for each of the 7 planning styles and each rule, in two halves with different dice. Both halves agree.

| Rule | Turns between stops with a job to start | "Which one now?" choices in a campaign | Turns when you can pay but must wait |
|---|---|---|---|
| Many at once, instant (the old design) | 10% | 5 | 0% |
| Many at once, each takes its time | 13% | 7 | 0% |
| Two at a time, of any kind | 16% | 8 | 0% |
| One, and a second with a staffed workshop | 18% | 11 | 1% |
| One building and one unit | 21% | 10 | 2% |
| **One building and one unit, fast repairs** ([chosen](../decisions/settled.md)) | 15% | 8 | 1% |
| One at a time | 24% | 13 | 7% |
| One at a time, slower: a module 3 turns, a hull hex 2 | 23% | 13 | 17% |

- **A limit does more than building time alone.** Time without a limit adds almost nothing.
- **One at a time gives the most choices, but also the most waiting.**
- **Fast repairs trade choices for speed.** A broken hex waits about 2.3 turns instead of 3.1, and most of that wait is for materials. But repairs no longer compete with buildings, so fewer turns ask "what comes first?"
- **In Chapter 1 the unit slot is nearly empty:** 4 or 5 satellites in about 65 turns. So "one building and one unit" plays almost like "one at a time", with less waiting.
- **Starting the wrong job first costs little:** about 2 more ships in 100 lost under these rules, and 5 with slower building. If players do not care about the order in stage 2, make modules slower before adding rules.
- **No rule breaks the economy.** Hull, crews and tech at the end stay within one point of each other. The worst planner loses 1% to 3% of its ships, and up to 5% with slower building.

**The start of the war,** worked out by hand from [war: fights](../design/war-fights.md). It assumes that a squadron takes 2 turns.

| Rule | Drone bay, 2 cannons and 2 squadrons ready after | 3 repairs and 1 squadron after an even fight |
|---|---|---|
| Many at once | 4 turns | 2 turns |
| One building and one unit | 6 turns | 3 turns |
| **One building and one unit, fast repairs** | 6 turns | 2 turns |
| Two at a time | 6 turns | 3 turns |
| One at a time | 10 turns | 5 turns |

Cradle builds a new fleet [every 5 turns](../design/war-outrun-the-news.md). With one job at a time, a player is still repairing when the next one comes. Paying for all of it takes 60 materials, so supplies may slow the player down more than the limit does.

## Limits

- The players in part 4 have a short list of wishes, so real players will find more to choose from. For the same reason they ran out of wishes at up to a third of their stops once they could build ahead.
- One author wrote the rules, the rivals and the counting.
- How often a choice was close swung between 0% and 48% from setup to setup, so this check cannot say how hard the choice feels, or which reward for being first is right.
- Part 2 leaves out the crews a claim costs, the second open order, and what the player learns about a rival over time. These may make the choice harder than it looks here.
- The rivals followed the [patience rule](../design/companies-and-rivals.md), which nobody has played against.
- Part 4 is not the same model as `_tools/economy.py`: its players buy on any turn, while `economy.py` pays for everything at the stop. Compare its rows with each other, not with the targets.
- The higher grades of "Grow" were worked out from the birth rate, not simulated.

## What was left out of the brief on purpose

The mechanics started from a general brief for all genres. These parts do not fit a slow single-player strategy game: response within 100 milliseconds as a design goal, heavy animations, leaderboards and speed records, catch-up help for the player who is behind, and rewards for every small risk. Growth in raw power is out too: see "Unlocks add variety, not power" in [pillars](../_shared/pillars.md).
