# Simulated playtest - two rounds of AI personas, one round of a program, 2026-12-24

**This is not the playtest.** AI players cannot feel fun or tension. Use this to find broken rules and dead turns before a person plays. The verdict still comes from [playtest.md](playtest.md), which nobody has filled in yet.

## In short

- **Both rounds fail the pass criteria.** Nobody hesitated twice in Game 1, and only one persona ever preferred it.
- **Round 2 fixed the ending, not the core problem.** In Game 1 you claim, and then you wait 10 to 14 turns with nothing to do.
- **What happened next:** Alexander adopted both changes the same day, plus a third: turn over a new order as soon as you claim one. No persona has played with the third.
- **Round 3 tested the rules and the choices that were still open.** One new rule helped, and it is now in the rules: pay 4 supplies to raise a claim one grade. See [round 3](#round-3-the-current-rules-and-the-open-choices).

## The two rounds

| | Round 1 | Round 2 |
|---|---|---|
| Rules | The paper rules before these changes, 10-turn countdown | The same, with two changes |
| Rival's quality | Told with the news | Hidden until the order is decided |
| Last turn | 30 | 20, then every RESULT on the track is decided |

Each round had four new players with the same four personalities, shuffles and dice. They knew the rules, but not the pass criteria or that there was another round. A referee program did the shuffling, rolling and counting. All 16 games were replayed from their logs, every score matched, and no player opened the hidden cards.

## Results

| Persona | Score, round 1 (G1 / G2) | Score, round 2 | Fun, round 1 | Fun, round 2 |
|---|---|---|---|---|
| Strategy veteran | 20 / 29 | 23 / 22 | 3 / 3 | 3 / 2 |
| Calm explorer | 25 / 28 | 25 / 28 | 2 / 3 | 3 / 4 |
| Impatient newcomer | 23 / 35 | 23 / 29 | 2 / 3 | 3 / 4 |
| Rule breaker | 25 / 33 | 20 / 30 | 3 / 3 | 2 / 3 |

| Pass criteria from [CONTEXT.md](CONTEXT.md) | Round 1 | Round 2 |
|---|---|---|
| Hesitated at least twice in Game 1 | 0 of 4 | 0 of 4 |
| Game 1 was more fun than Game 2 | 0 of 4 | 1 of 4, the veteran |
| Want to play Game 1 again | 2 of 4, once | 4 of 4, once |

| Measured from the logs | Round 1 (G1 / G2) | Round 2 (G1 / G2) |
|---|---|---|
| Turns with nothing left to claim | 38% / 30% | 57% / 24% |
| "Claim or wait" answers less than 65% sure | 3 of 46 / 4 of 39 | 3 of 19 / 5 of 35 |

## What the two changes did

- **Stop after turn 20: keep.** The dead last third is gone, and the fifth order card no longer turns up when it is useless.
- **Hide the rival's quality: keep, with less certainty.** Always waiting for the rival now costs about 3 points in Game 1, where it cost about 1 before. But the veteran lost two perfect claims to a hidden perfect and could do nothing about it.

## What is still wrong

1. **The middle of Game 1 is empty.** With two orders open and 14 turns until a RESULT, both are soon locked. All four personas named these turns as the most boring in Game 1.
2. **The delay feels like a longer wait,** not like old news. That is the explorer's description, and the others said similar things.
3. **"Claim or wait" is still rarely hard.** The hardest choices were how many crews or supplies to spend.
4. **Forcing a container was never used** in 16 games. Losing the ship was never close.

**Before changing the design because of point 1:** the paper test leaves out building, research and focus cards, which would fill these turns in the real game. The emptiness may belong to the paper version only.

## The third change

**When you claim an order, turn over the next at once,** so two orders are always waiting for your claim. It is now in the [rules](rules.md).

| 4,000 simulated games each, claiming good results | Round 2 rules | Current rules |
|---|---|---|
| Game 1: turns with nothing to claim | 40% | 18% |
| Game 2: turns with nothing to claim | 34% | 13% |
| Orders decided, Game 1 / Game 2 | 3.3 / 3.7 | 4.8 / 4.9 |
| Average score, Game 1 / Game 2 | 18.1 / 22.6 | 18.0 / 22.4 |
| Ship lost in Game 1 | 1% | 4% |

**The score bands stay.** With these rules and careful play in Game 1, about 20% of games score under 15 and about 20% score 23 or more.

## Tricks that did not hold up

Tested with simple strategies over thousands of games.

- **Never claim a colony order, settle it again and again** (breaker, veteran, explorer): 3 to 10 points worse when done all game. Done only at the end, it added about 2 points in round 1 and at most half a point in round 2.
- **Let the rival claim, then answer with perfect** (breaker): 4 to 7 points worse.

## Round 3: the current rules, and the open choices

A program played the paper test, not a persona. Before each choice it tried every option 150 times on the same dice, and took the best. A claim choice counts as **close** if claiming, waiting or raising end within half a point of each other, and the result still matters. That is the nearest a program gets to "I really cannot decide".

1,200 games for each row. Differences under 3 points may be noise.

| Rules | Game 1s with 2 or more close claims | Close claims in Game 1 / Game 2 | Turns with no order left to claim | Average score, Game 1 / Game 2 |
|---|---|---|---|---|
| **Rules before the raise** | 20% | 0.9 / 0.7 | 9% | 22 / 27 |
| **Raise a claim:** pay 4 supplies when you claim, for one grade more | **35%** | 1.2 / 1.0 | 8% | 24 / 29 |
| Raise, and forcing a container costs 1 trust | 35% | 1.3 / 1.0 | 8% | 24 / 29 |
| Raise, and late claims count: the track runs to box 34 | 31% | 1.2 / 1.0 | 2% | 25 / 29 |
| Late claims count, nothing else | 20% | 0.9 / 0.7 | 2% | 24 / 27 |
| Colony graded by survivors, not by flaws | 11% | 0.6 / 0.7 | 9% | 22 / 27 |
| No reward for being first | 19% | 0.8 / 0.8 | 8% | 22 / 25 |
| Rival's grade told with the news | 24% | 1.0 / 0.7 | 10% | 23 / 28 |
| The next order opens only when one is decided | 2% | 0.3 / 0.3 | 35% | 21 / 25 |
| One job on each turn without a stop, instead of the printed gifts | 23% | 0.9 / 0.7 | 11% | 25 / 28 |

- **Without the raise there was about one close claim in a game.** The gate asks for two marks. A person may hesitate more often than a program, so this is a warning and not a verdict.
- **The delay does make the choice a little harder.** Game 1 has more close claims than Game 2.
- **Raising a claim is the only rule that clearly helped.** It held with four sets of dice. A price of 3 works as well as 4, and from 5 up the effect fades.
- **Grading a colony by its survivors made the choice easier,** not harder. This was the earlier suggestion in [open](../../decisions/open.md), and it is corrected there.
- **Opening the next order at once is right.** It is the third change from above.
- **The jobs filled the turns, but hardly mattered.** The job was +2 supplies, a third of a crew or a third of a fix. In 82% of cases the two best jobs were within half a point.
- **Forcing a container never pays at 2 trust,** because 2 trust are 2 points. At 1 trust it was used about once in 3 games.
- **From turn 17 a claim in Game 1 no longer counts,** unless the rival claimed first: its RESULT would fall after box 30. Letting late claims count fixes that, but does not make choices harder.

Also tried in 400 to 500 games each, with no gain: a rival that claims faster, 3 orders open at once, a shorter or longer time to answer, bigger rewards for better claims, 2 containers for being first, 1 trust lost for a beaten claim, and a rival whose grade grows with time.

**What the program assumed:** you settle only for an open order, once per stop. Crews may leave after you claim "Grow the city". If the rival's RESULT falls on the same turn as yours, you were first. The Star map shows 4 planets instead of 2 at the next two stops. The program is `_tools/paper_test.c`: see [tools](../../_tools/CONTEXT.md). Run it with `raise=0` for the rules before the raise.

**What happened next:** Alexander added the raise to the [rules](rules.md) the same day. The row "Raise a claim" now shows what to expect from the current rules.

## Rules that still need a sentence

- Both RESULTs on the same turn: who was first?
- May you settle without an open order, or after claiming it? More than one colony per stop, or per order?
- "3 crews" on a heavy world: left there, or surviving?
- After you claim Grow the city, may those crews leave the ship?
- A rival you hear about up to 3 turns after your own claim still counts as first in Game 1. Say so, because it surprises people.
- What does the Star map do with fewer than 5 cards in the pile?

## Limits

- Round 3 counts close choices, not fun. Its player knows the odds better than any person does.
- All personas run on the same AI model, so they are not independent opinions. A change of 1 in fun between rounds may be noise.
- One shuffle per persona and game, and Game 1 always came first.
- The referee skipped quiet turns and did the counting. Bookkeeping on paper may feel worse.
- In round 1 the referee once allowed a claim before the work at a stop (breaker, Game 2, turn 5). Round 2 did not.
