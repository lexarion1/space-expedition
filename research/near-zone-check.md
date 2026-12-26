# Near zone check - is stage 2 a game on its own?

Run on 2026-12-25 for the [plan of stage 2](../builds/02_near-zone/plan.md). **This is not a playtest.** It shows whether waiting can pay, not whether the choice is fun.

## Question

Stage 2 of the [roadmap](../builds/roadmap.md) has two orders, "Grow" and "Build big", and one rival, in the four stops of the Near zone. Without colonies, satellites, tech, trust and crises:

1. Is "claim now or wait" still a choice for each order?
2. Does a run fit into the Near zone?

**Corrected on the same day.** The first version of this report said it played without tech, but the lab still gave some, and tech makes farms and reactors better. The tables below are new. The conclusion about the roadmap's pair got stronger, and hunger is no longer rare. Alexander chose three orders with the old numbers in hand.

## Method

- `_tools/near_zone.py` plays `campaign.py` with everything else switched off. All numbers come from the design.
- A plan says how good a claim must be before it is sent, for each order. Every combination was played. If a rival is first, the player sends only a better claim, or anything in the last turn that still counts.
- Each plan first looks for the building habits that suit it best, in 100 other games. So a clumsy player does not make a good plan look bad.
- 150 runs for each plan, and all of it twice with other dice. A run earns the containers of the orders it won, and the bonus for being first.
- To repeat: `python3 -I _tools/near_zone.py --turns 30 --delay 2`, then again with `--from 90000`. Each takes about a minute.

## Result 1: "Grow" has an obvious answer, "Found a colony" does not

What a run earns if you never send less than this grade, in % of the best plan. Runs of 30 turns with the full delay. The range covers both dice and both rivals, Ostara and Quorum.

| Orders | Order | Valid | Good | Perfect |
|---|---|---|---|---|
| Grow and Build big, as in the roadmap | Grow | 100 | 1 to 2 | 1 to 2 |
| | Build big | 88 to 93 | 99 to 100 | 96 to 100 |
| Grow from 1,100 people, and Build big | Grow | 60 to 75 | 100 | 2 to 22 |
| | Build big | 87 to 89 | 98 to 100 | 97 to 100 |
| Found a colony, and Build big | Found a colony | 100 | 82 to 97 | 44 to 49 |
| | Build big | 53 to 64 | 88 to 90 | 100 |
| Found a colony, and Grow | Found a colony | 100 | 81 to 97 | 64 to 66 |
| | Grow | 81 to 87 | 100 | 35 to 57 |
| **Found a colony and Build big, then Grow** | Found a colony | 100 | 85 to 91 | 56 to 64 |
| | Build big | 92 to 96 | 100 | 89 to 96 |
| | Grow | 87 to 100 | 100 | 66 to 70 |

- **In the roadmap's pair, waiting with "Grow" costs nearly everything.** 1,200 people come by themselves. More people need a third homes module, and that takes the materials that food and "Build big" need too.
- **With three orders the second-best answer is always close.** The third order comes with the first claim, as the [design](../design/orders.md) already says. The 3 crews you leave behind are missing when "Grow" arrives.

## Result 2: a run needs about 30 turns

With a last turn 30, where open orders are decided with the claims that have reached Cradle, the last result of three orders is known around turn 32. The Near zone of the roadmap ends at about turn 21.

## Result 3: the delay hardly shows for a simulated player

News of the rival comes before your own claim in 0.4 to 0.8 orders of a run against Ostara, and in about 0.3 against Quorum, with three orders. So Ostara is the better rival for this stage. AI actors used old news more than that: see [what they said](../builds/02_near-zone/actors.md).

## Result 4: nobody loses the ship, but people go hungry

No ship was lost in 30 turns. In the pairs with "Grow" a run had 2 to 3 hungry turns. With all three orders it had less than one.

## The rules that were built

The numbers of Ostara, the hull that "Build big" asks for, the third reactor and the dark modules changed after the first actors had played: see [the rules](../builds/02_near-zone/rules-race.md#different-from-the-design-on-purpose). Since 2026-12-25 worlds also make [offers](world-offers-check.md), and with the full delay each run has [one of 16 starts](starts-check.md). This is the same question again, with the program of the game itself, and with everything that it has now.

| 200 runs for each plan, against Ostara | Order | Valid | Good | Perfect |
|---|---|---|---|---|
| Full delay, all starts, two sets of dice | Found a colony | 96 to 98 | 100 | 96 |
| | Build big | 90 to 93 | 100 | 95 to 96 |
| | Grow | 93 to 94 | 100 | 96 to 98 |
| | Settle a heavy world | 95 to 97 | 95 to 97 | 100 |
| First campaign, one set | Found a colony | 98 | 100 | 89 |
| | Build big | 95 | 100 | 94 |
| | Grow | 95 | 100 | 98 |

- **No order has an obvious answer.** The second-best answer earns 95% or more, everywhere, and the worst one 89% or more. That is the average of all starts. In a single start an order that comes third can have one clear aim: see the [starts check](starts-check.md#result-3-what-to-aim-for).
- **No answer to the offers is always right.** With the full delay the five best plans beat Ostara in 51% to 58% of their runs if they think about each offer, in 45% or 46% if they always say yes, and in 40% if they always say no. In a first campaign it is 67%, 55% and 63%.
- **Good plans beat Ostara in about half of their runs,** and in two of three in a first campaign. They go hungry less than once in a run and never lose the ship. Before the repairs a careless player had 5 hungry turns.
- **News of Ostara comes first in about one order of a run.**
- **Two programs agree.** `near_zone.py` and the game were written apart. 40 runs of the first are played again in the second, with every start among them, and every store, crew and claim is the same on every turn.
- To repeat, in `game/`: `node play/bots.ts`, then with `--from 50000`, and `--first --from 20000`. Each takes less than a minute.

## Not tested

- **Whether any of it is fun.** The [actors](../builds/02_near-zone/actors.md) say: good for one or two runs.
- **Players who change their plan in the middle.** Every simulated player follows one plan. The experts among the actors did better: they won every run of round 2.
- **The focus card Scout.** Neither the simulated player nor the experts wanted it.
