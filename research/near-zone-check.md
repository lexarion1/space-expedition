# Near zone check - is stage 2 a game on its own?

Run on 2026-12-25 for the [plan of stage 2](../builds/02_near-zone/plan.md). **This is not a playtest.** It shows whether waiting can pay, not whether the choice is fun.

## Question

Stage 2 of the [roadmap](../builds/roadmap.md) has two orders, "Grow" and "Build big", and one rival, in the four stops of the Near zone. Without colonies, satellites, tech, trust and crises:

1. Is "claim now or wait" still a choice for each order?
2. Does a run fit into the Near zone?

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
| Grow and Build big, as in the roadmap | Grow | 100 | 27 to 32 | 26 to 30 |
| | Build big | 62 to 65 | 97 to 100 | 98 to 100 |
| Grow from 1,100 people, and Build big | Grow | 74 to 93 | 100 | 17 to 42 |
| | Build big | 71 | 97 to 98 | 100 |
| Found a colony, and Build big | Found a colony | 94 to 100 | 88 to 100 | 64 to 71 |
| | Build big | 54 to 65 | 88 to 92 | 100 |
| Found a colony, and Grow | Found a colony | 100 | 79 to 97 | 41 to 58 |
| | Grow | 51 to 69 | 100 | 24 to 50 |
| **Found a colony and Build big, then Grow** | Found a colony | 100 | 82 to 89 | 63 to 70 |
| | Build big | 81 to 84 | 100 | 93 to 100 |
| | Grow | 80 to 92 | 100 | 64 to 70 |

- **In the roadmap's pair, waiting with "Grow" costs two thirds of everything.** 1,200 people come by themselves. More people need a third homes module, and that takes the materials that "Build big" needs too.
- **With three orders the second-best answer is always close.** The third order comes with the first claim, as the [design](../design/orders.md) already says. The 3 crews you leave behind are missing when "Grow" arrives.

## Result 2: a run needs about 30 turns

- **Played to the end,** with the full delay, the last result of two orders is known on turn 28 to 39 on average, and of three orders on turn 40 to 42. The Near zone ends at about turn 21.
- **With a last turn 30,** where open orders are decided with the claims that have reached Cradle, the results above hold. The last result is known around turn 32.

## Result 3: the delay hardly shows yet

- **News of the rival seldom comes before your own claim:** 0.4 orders in a run against Ostara, and 0.1 to 0.2 against Quorum, with three orders.
- **The best plan is nearly the same with and without delay.** This was compared only in runs without a last turn, with one set of dice.

So stage 2 can say little about the delay. Ostara is the better rival for it.

## Result 4: nobody loses the ship

No ship was lost in 30 turns, and hungry turns were rare: 0.1 to 0.2 in a run. The pressure has to come from the rival.

## Not tested

- **Whether any of it is fun,** and whether a real player sees the choice.
- **Players who change their plan in the middle.** Every simulated player follows one plan, so the news may be worth more than it looks here.
- **The first campaign with slower news,** and the focus card Scout.
- **The closed lab.** In the simulation the lab still takes a crew and energy.
