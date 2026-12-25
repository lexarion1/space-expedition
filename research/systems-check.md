# Systems check - do trust, neighbours, crises and rivals work as systems?

Run on 2026-12-24 for the [system web](../design/system-web.md), [trust](../design/trust.md), [crises](../design/crises.md), [neighbours](../design/city-ship.md#neighbours) and [how a rival grows](../design/companies-and-rivals.md#how-a-rival-grows). **This is not a playtest.** It shows that the rules hold together and that no answer is always right, not that they are fun.

**Results 1 to 6 are older than Result 7.** To make their tables again, add this to the command: `--try routes=arrival refusing=no grace=0 cradle_str=55`. For `grace`, leave out `grace=0`.

**Later the same day, dead settlers began to cost trust.** So add `lossy=0` too, for every table here, Result 7 included. What that rule changed is in the [psychology check](psychology-check.md#after-the-change).

## Question

Four systems had names but no rules, or rules but no numbers. Trust was the worst case: most systems feed it, and its numbers existed only as guesses inside the simulation. Which rules fill the gaps without breaking what was already tuned?

## Method

- `campaign.py` got the new rules, each with a switch. With all of them off it gives the same tables as before, number for number.
- Each rule alone, then all together: 150 campaigns for each of 7 play styles, twice with different dice.
- Neighbours: 4,000 random layouts of the launch ship and of three bigger ones, compared with the best layout a search could find. That script was not kept.
- **Written before the [war rhythm check](war-rhythm-check.md).** To make these tables again, add `--old-war --old-orders` to `campaign_tables.py`. It takes out salvage, convoys, letters and the rest.
- A difference under 6 points in wars won may be noise. A row here has fewer games than in the [campaign simulation](campaign-simulation.md), so be more careful, not less.

## Result 1: the whole game still holds

`campaign_tables.py systems`, and again `--from 90000`

| Average of the six planners | Without the new rules | With all of them |
|---|---|---|
| Ships lost in Chapter 1 | 0.9%, 0.2% | 0.7%, 1.1% |
| Orders won | 2.2, 2.3 | 2.3, 2.4 |
| Tech levels, of 12 | 4.6 | 5.6 |
| Wars won | 49%, 47% | 49%, 45% |

- All targets in [economy](../design/economy.md) were met at this point. Result 7 changed that. With no friends, 32% of wars are won: the target is 15% to 50%.
- **Three styles need watching.** Builder loses 3% to 4% of its ships, and the target is at most 5%. Rusher wins 47% of its wars instead of 53% and 56%. The Newcomer wins 21% instead of 25% and 28%.

## Result 2: a rule that sounded right was a fake choice

Sickness first kept 3 crews from working. Players who weighed both answers let them rest **every time**, because 3 crews for 2 turns can never cost more than a dead crew. With 6, the people of one homes module, the same players rest in 48% to 89% of the cases.

`campaign_tables.py answers`, and again `--from 90000`

| Wars won | Builder | Turtle | Average of the six |
|---|---|---|---|
| Always rests, always shuts the reactor down | 36%, 35% | 36%, 34% | 49%, 48% |
| Always works, always runs the reactor | 40%, 40% | 33%, 36% | 48%, 49% |

Neither answer wins: no gap is larger than noise. That is what a choice needs, but it also means that a wrong answer costs little.

## Result 3: a lab next to the antenna is easy to make too strong

| What the lab brings | Tech levels, Scholar | Wars won, Builder |
|---|---|---|
| Nothing | 8.7 | 32% |
| 1 more knowledge each turn | 10.9 | 59% |
| **Every probe counts twice** | 9.6 | 49% |

The first two rows are from one run and the last from another with the same dice. One more knowledge for **each** lab gave a Scholar 11.9 of 12 levels in `economy.py`.

## Result 4: the hull is a puzzle that can be solved

| Ship | Beds a random layout loses | Random layouts with no bad homes and no lab apart | Best layout |
|---|---|---|---|
| Launch, 12 hexes | 2.1 of 12 | 2% | No fault |
| Middle, 15 | 2.4 of 12 | Under 1% | No fault |
| Late, 18 | 3.7 of 18 | Under 0.1% | No fault |
| War, 18 with 3 cannons and a drone bay | 5.9 of 18 | Under 0.1% | No fault |

A ship that starts well and always takes the best free hex, without planning ahead, ends 6 modules later with less than one bed lost, and a lab apart from the antenna in about half of the cases. So a careful player does well, and a careless one pays.

## Result 5: rivals can follow the player's own rules

Rivals used to draw their speed at random from a table of player ships. Now they have clocks that a player can count. The first clocks were too slow: players won 0.3 to 0.5 more orders. With the clocks in the design the race is as close as before.

## Result 6: Cradle's trust could buy time

`campaign_tables.py grace`, and again `--from 90000`. It was an open question then. Two turns for each point is [settled](../decisions/settled.md) now.

| Turns without a new fleet, for each point of trust | Wars won, average of the six planners |
|---|---|
| 0, as in the design | 49%, 46% |
| 1 | 53%, 51% |
| 2 | 56%, 58% |

## Result 7: the three choices settled on 2026-12-24

`campaign_tables.py choices forcing`, and again `--from 90000`. The choices are 2 routes, a price for refusing, and trust that buys time. All three are [settled](../decisions/settled.md).

| Wars won, average of the six planners | First dice | Other dice |
|---|---|---|
| None of the three, Cradle 55 | 49% | 45% |
| Only 2 routes | 47% | 47% |
| Only refusing | 50% | 46% |
| Only trust that buys time | 56% | 57% |
| All three, Cradle 55 | 57% | 56% |
| **All three, Cradle 57: the design now** | 49% | 47% |
| All three, Cradle 58 | 43% | 40% |

- **Cradle needs 2 more strength.** At 57 the war is as hard as before. One point more or less moves it by about 4 to 7 points, so this number is sensitive.
- **A player with no friends** wins 40% of their wars. The target is 15% to 50%.
- **Two routes halve the meteors,** from 3.8 to 1.8 in Chapter 1. How many traits you see (1, 2, 3 or all 5) hardly matters, so the [Scout card](../design/focus-cards.md) may be too weak.
- **Refusing is a way out, not a plan.** The simulated planners refuse only when the crew is in unrest. Builder then loses 2.8% of its ships instead of 3.8%, and with the old routes 2.2% instead of 3.6%, in 1,200 campaigns each. That is a small help. A ship that refuses everything has no trust left, goes hungry on 5 turns instead of 2, and wins 47% of its wars instead of 59%. That row was played with Cradle at 55.
- **Forcing a container open was never always right, and still is not.** Now those who never force win 51% and 48% of their wars, and those who do win 48% and 47%. Before, it was 49% and 46% against 48% and 47%. None of these gaps is clear, so trust that buys time did not change this choice much.

### One target is missed

`economy.py` allowed planners to afford nothing at 30% of their stops at most. Since there are 2 routes, Scholar has 32% and Turtle 31%.

- **Why:** the check counts paying for a repair as affording something. Ships that fly around meteors pay 8 materials for repairs in Chapter 1 instead of 20. Their worlds are also a little poorer, because they choose them for the safe route.
- **Nobody is poorer for it.** They spend about as much on new things as before, and end with the same crews, hull and tech. If repairs do not count, the share even falls, for Scholar from 41% to 38%.
- **What came of it:** the target is 35% now, because a person [settled](../decisions/settled.md) it that way.

## Weak spots

- **In Chapter 1 the crew is almost never unhappy:** 0% to 3% of turns in unrest. Before, the careless Newcomer ended with the highest trust of all, 11.5 of 12. Now it is 9.7, and still the highest.
- **Crises come on about half of the jumps,** 6 or 7 in Chapter 1. That is a little more than before, but each has a cause.
- **About a third of all turns still ask nothing.** These rules did not change that.

## What was not tested

- **Whether a person sees the corridor of [crises](../design/crises.md)** without being told. That needs a screen.
- The position of modules in whole campaigns: the simulated planners always build a good layout, the Newcomer always loses 2 beds.
- Lies, laws, and taking a loyal colony by force. All of them should move trust.
- Refusing an order out of conviction. The simulated ships refuse only to calm the crew.
- Stage 2 alone, where nobody can found a colony. Ships will be full more often there.
