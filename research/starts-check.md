# Starts check - can each run of stage 2 start differently, and still be fair?

Run on 2026-12-25. [AI actors](../builds/02_near-zone/browser-offers.md) closed their second run on turn 1: "Same ship, same orders". Alexander asked to try different starting ships and the fourth order, "Settle a heavy world", in a simulation, until the game is balanced, and to see the result before any rule changes. **Taken on the same day:** Alexander saw this result and chose it. The rules now stand in the [rules of the race](../builds/02_near-zone/rules-race.md#what-changes-from-run-to-run). Below, "before" is the game until then, and "on trial" is the game now.

## Question

1. Can the ship and the orders change from run to run, so that no start is much easier or harder than another?
2. Does the player then need another plan?

## The rules on trial

| What | Before | On trial |
|---|---|---|
| **The ship** | Always the same | One of three. **Known:** as before. **Long:** one more empty room, 2 crews fewer. **Full:** 1 crew more, but an empty room instead of the telescope, and 5 food instead of 15 |
| **The orders** | "Found a colony", "Build big", "Grow" | Three of four. The new one: **"Settle a heavy world": leave 3, 5 or 8 crews on a world with high gravity, for 1, 2 or 3 stars.** One colony counts for one order |
| **What is dealt** | One of 2 starts | One of 16. The long ship comes only with "Build big", the full ship only with "Grow". An order about people and one about the ship are open at launch |
| **A first campaign** | | As before: the known ship and the three known orders |
| **Ostara's hull** | A hex every 3 turns | Every 2 turns while "Build big" is open for it, otherwise every 3 |
| **Ostara's crews** | One every 4 turns. It keeps 6 when it settles | One every 5 turns. It keeps 5 |
| **Ostara's settlers** | Do not mind any one flaw | Do not mind bad air, like yours |

The new order asks for more than in the [design](../design/orders.md#first-ten-orders), which has 3, 4 and 6 crews. Result 4 says why.

## Method

- `_tools/starts.ts` plays the rules and the simulated player of the [game](../game/CONTEXT.md). During the trial it put the new rules on a copy of the game. When they went into the game itself, it gave the same tables again, number for number, and 6,000 single runs were the same too.
- The targets were written down before the first run. They are the first column of result 1. They speak of an "ordinary" player.
- **Two players stand for that one.** The *skilled* one plays the 4 best of up to 243 plans for each start, found in other runs than the ones that count. The *beginner* has one of six plans, whatever the start is. "Half way" is the average of the two. This split came during the work, because six plans alone said too little about a new ship. So the first tries in result 4 were judged with six plans only.
- Every number comes from two sets of dice. Where one number stands, it is their average.
- To repeat, from the workspace root: `node _tools/starts.ts`, then with `--stars`, `--first` or `--plans`. Each takes less than a minute. The columns "before" cannot be repeated: the game no longer has those rules.

## Result 1: every start is fair enough

Full delay, if nothing else is said.

| Target | Before | On trial | Met? |
|---|---|---|---|
| Half way between skilled and beginner, 50% to 62% are won with every ship | 58% | 55%, 61%, 60% | Yes |
| The same with every set of orders | 58%, 59% | 55% to 62% | Yes |
| In a first campaign 60% to 70% | 69% | 66% | Yes |
| No order is a gift or a wall: a skilled player wins each in 30% to 65% of its runs | Colony 38, Build **74**, Grow 30 | Colony 48, Build 45, Grow 42, heavy world 47 | Yes. **For a beginner no:** the heavy world is won in 15% |
| Always yes, or always no, to offers wins 5 points less | 12 and 6 less | 10 and 5 less | On average yes. In 7 of 16 starts "always no" comes within 3 points of thinking |
| No number of stars is the obvious aim: the second best earns 95% of the best, the worst 80% | "Build big" fails when it comes third | See result 3 | For most. **Not for an order that comes third, after "Grow"** |
| One plan for all starts does clearly worse than the right plan for each | See result 2 | See result 2 | **Partly** |
| No ship is lost, less than one hungry turn in a run | 0%, 0.1 | 0%, 0.3 | Yes |

**Single starts still differ.** Half way, the hardest are won in 51%, the easiest in 69%: the long ship with the heavy world, "Build big" and "Grow".

## Result 2: the ships have a character, and one good plan still goes far

How often a skilled player wins each order:

| Ship | Colony | Build big | Grow | Heavy world |
|---|---|---|---|---|
| Known | 49% | 33% | 47% | 46% |
| Long | 54% | **73%** | 10% | 32% |
| Full | 42% | 24% | **63%** | **63%** |

How often a player wins who, before the first turn, knows:

| | Before | On trial |
|---|---|---|
| Nothing: one plan for every start | 68%, 63% | 64%, 63% |
| Only the ship | The same | 69%, 69% |
| Only the orders | 70%, 65% | 67%, 67% |
| The ship and the orders | The same | 68%, 67% |

- **Planning for your start is worth about 4 wins in 100 runs,** and 2 in the game before. In containers it is 0.6 against 0.2.
- **One of the two is enough.** Who knows the ship gains little by knowing the orders too.
- **So one good plan still wins 6 of 10 runs.** 14 of the 16 starts have their own best plan, but the one plan for all of them is only a little worse.

## Result 3: what to aim for

Containers you earn when you aim for one, two or three stars, in % of the best aim:

| Orders, the last one comes later | First | Second | Third |
|---|---|---|---|
| Colony, Build, Grow | 96 / 100 / 93 | 87 / 100 / 99 | 98 / 100 / 98 |
| Colony, Build, heavy | 100 / 99 / 91 | 83 / 100 / 100 | 89 / 100 / 99 |
| Colony, Grow, Build | 98 / 100 / 96 | 100 / 95 / 94 | **78 / 83 / 100** |
| Colony, Grow, heavy | 94 / 100 / 98 | 98 / 100 / 98 | **78 / 86 / 100** |
| Heavy, Build, Grow | 100 / 92 / 95 | 85 / 100 / 98 | 97 / 98 / 100 |
| Heavy, Grow, Build | 92 / 92 / 100 | 100 / 89 / 91 | 84 / 93 / 100 |

After "Colony" and "Grow", three stars are the clear aim for the order that comes third. The game before had the same weakness: 80 / 85 / 100 for a late "Build big". The last row misses the target by a little, with 91% to 93% for the second-best aim.

How often the order is yours, with that aim:

| | One star | Two | Three |
|---|---|---|---|
| Colony | 49% | 52% | 31% |
| Build big | 5% | 32% | 58% |
| Grow | 41% | 43% | 44% |
| Heavy world | 6% | 39% | 57% |

## Result 4: what did not work

| Idea | Why not |
|---|---|
| The heavy world as in the design, for 3, 4 and 6 crews, with Ostara as it was | Ostara won it in 85% of the runs. With a weaker Ostara, three stars were always right, because 6 crews hardly hurt. With 8 it is a question |
| Any three of the four orders, in any order | With "Build big" and "Grow" both open at launch the player won only 27% to 40% |
| Ostara as it was, with the fourth order | The sets of orders went from 45% to 80%. It has to work for the orders that are open, as the player does |
| A ship with a third farm, less food and no materials | Fair, but it won the same orders as the known ship, so it was only another picture |
| A ship with 12 crews or 14 rooms | One star of "Grow" or "Build big" is there on turn 1 |
| A ship with fewer reactors | Too weak, and hungry for energy |
| A higher goal for an order that comes third | It helped "Build big", but it is one more rule to explain |

## Limits

- **Whether a second run feels new was not tested.** A simulation cannot say that. Only actors or people can.
- **One star hardly ever wins the heavy world,** because Ostara answers with more. "Build big" is the same. A person must be able to see that, or it will feel unfair. So the claim button and "Claim now or wait?" say it.
- The simulated players follow one plan to the end. Good players change theirs.
- They use the telescope only to choose the next world. For a person the full ship may feel blinder than these numbers say.
- The numbers were tuned on this one rival, 30 turns and seven offers. Another change of the rules needs another run.
- **Two programs agree on the rules.** `near_zone.py` was taught them from the text alone. 40 of its runs, with all 16 starts among them, are played again in the game, and every store, crew and claim is the same on every turn.
