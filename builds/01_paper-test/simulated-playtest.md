# Simulated playtest - four AI personas, two rounds, 2026-12-24

**This is not the playtest.** AI players cannot feel fun or tension. Use this to find broken rules and dead turns before a person plays. The verdict still comes from [playtest.md](playtest.md), which nobody has filled in yet.

## In short

- **Both rounds fail the pass criteria.** Nobody hesitated twice in Game 1, and only one persona ever preferred it.
- **Round 2 fixed the ending, not the core problem.** In Game 1 you claim, and then you wait 10 to 14 turns with nothing to do.
- **What happened next:** Alexander adopted both changes the same day, plus a third: turn over a new order as soon as you claim one. No persona has played with the third.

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

## Rules that still need a sentence

- Both RESULTs on the same turn: who was first?
- May you settle without an open order, or after claiming it? More than one colony per stop, or per order?
- "3 crews" on a heavy world: left there, or surviving?
- After you claim Grow the city, may those crews leave the ship?
- A rival you hear about up to 3 turns after your own claim still counts as first in Game 1. Say so, because it surprises people.
- What does the Star map do with fewer than 5 cards in the pile?

## Limits

- All personas run on the same AI model, so they are not independent opinions. A change of 1 in fun between rounds may be noise.
- One shuffle per persona and game, and Game 1 always came first.
- The referee skipped quiet turns and did the counting. Bookkeeping on paper may feel worse.
- In round 1 the referee once allowed a claim before the work at a stop (breaker, Game 2, turn 5). Round 2 did not.
