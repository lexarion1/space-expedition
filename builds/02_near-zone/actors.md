# Stage 2 played by AI actors - two rounds of eight

Played on 2026-12-25 for step 3 of the [plan](plan.md). Each actor played a person: an impatient newcomer, a calm explorer, a strategy veteran or a rule breaker, twice each. They played the real rules as text, answered questions after each run, and were free to leave. **An actor can show where a game is unclear, unfair or empty. It cannot show that it is fun.**

## The result: the check is missed, twice

The plan asks for 6 of 8 actors who want a second run.

| | Round 1 | Round 2, after repairs |
|---|---|---|
| Started a second run | **4 of 8** | **4 of 8** |
| Started a third run | 0 | 0 |
| Fun, first run, from 1 to 5 | 2 to 3 | 2 to 4 |
| Hungry turns in a first run | 0 to 5 | 0 to 1 |
| First runs won against Ostara | 5 of 8 | 5 of 8 |
| Second runs won | 4 of 4 | 4 of 4 |
| Last claim of a run, the middle value | Turn 21 | Turn 19 |

- **The same four stayed both times:** the two veterans and the two rule breakers. All of them left after the second run for the same reason: the same plan had won again.
- **Newcomers and explorers left after one run.** Newcomers lost and had nothing to do for long stretches. Explorers won or lost calmly, but "the worlds never became places".

## What works

- **Old news changes decisions.** All four experts of round 2 (the veterans and the rule breakers) named turns on which an old report decided when they claimed. One read a report of 10 crews, counted forward, and sent a safe claim instead of waiting.
- **"Claim now, or wait for a better claim"** was the hardest decision in most runs.
- **The first 15 turns** are a tight puzzle. Two runs of round 2 came down to one missing load.
- **The people left behind.** The best moment of one explorer was the news that two of three crews lived and had planted a tree for each settler.
- **Captain Oss** was liked by both explorers of round 2.

## What is wrong

| Problem | Seen by | State |
|---|---|---|
| People starved. Five of the eight first runs had three or more hungry turns | Round 1 | Repaired: one more reactor, farms go dark last. In round 2 no first run had more than one |
| "Build big" was finished by turn 12, before Ostara could answer | Round 1, three actors | Repaired: it asks for a bigger hull |
| A player could win early and let the ship die, to freeze the result | Round 1, one rule breaker | Repaired: a ship with nobody aboard has lost |
| Nothing left to do once all claims are sent | Both rounds, nearly everybody | Half repaired: one button now shows the end at once. The last third is still empty |
| **One plan always wins:** build, then grow, and let Ostara have the colony | Round 2, all four experts | **Open** |
| **Nobody wants the colony order.** In every run of round 2 Ostara claimed it first, on turns 6 to 9. Three crews are worth more in "Grow" | Round 2, all | **Open** |
| **Ostara never frightens an expert.** In round 2 every expert won every run | Round 2, all four experts | **Open** |
| People are worth nothing after "Grow" is claimed. Three left hundreds behind on the same turn | Both rounds, the rule breakers and a veteran | **Open** |
| The worlds are only five words | Both rounds, all explorers | Each world now has a line of its own. It was not enough |
| Taking the crew off the workshop between two jobs saves energy, and is a chore | Round 2, both rule breakers | **Open**, small |
| Unclear texts: which claim is first on a tie, "loud", full homes that stop births, a decision "on turn 34" of 30 | Both rounds | Repaired after the round |
| Traits already read were gone when the telescope was removed | Round 2, three actors | Repaired after the round |

## What this means

**Stage 2 is a good puzzle for one or two evenings, and not yet a game you come back to.** Small numbers will not change that: round 2 fixed the numbers, and the answer stayed the same.

What is missing is a reason to play differently the next time. The experts named three: another start, other orders, or an Ostara that reacts and can hurt you.

## What could change that

Three ideas, none of them in the build. The first two need no new system.

1. **A deck of four orders, three in each run.** The fourth is "Settle a heavy world", already in the [design](../../design/orders.md#first-ten-orders) with all its grades.
2. **A ship that starts a little different each time,** for example with another module on one of its hexes. Then the first turns are not the same moves again.
3. **An Ostara that can hurt you,** once you have beaten it. Faster crews, or a claim that answers what you did.

**Only the first was tried,** in a rough simulation with a guess for how Ostara handles a heavy world: 80 runs for each plan, twice with other dice.

| What came out both times | So |
|---|---|
| "Grow" has another answer in another hand. It pays to wait when it comes last, after a colony and a big hull. In the other hands you claim as soon as you can | One plan no longer fits every run |
| For a colony and for a heavy world, every grade earns nearly the same, if both are in the hand | A real choice, or no difference at all. Only players can tell |
| With a heavy world and "Grow" first, waiting with "Grow" earns only 63 to 70% of the best plan | An obvious answer again. The numbers would need work |

**More orders are not the answer.** With four to six orders in 30 turns the last claim came on turn 23 instead of 21.

## How to repeat it

The runs and answers are in `game/play/rounds/`. `count.txt` there shows every claim and every answer. How a round is played: `game/CONTEXT.md`.

**What changed between the rounds** is in the last table of the [rules](rules-race.md#different-from-the-design-on-purpose). The runs of round 1 were played with the older rules, so the program of today cannot replay them.

**The actors:** the veterans and rule breakers ran on a stronger AI model than the explorers, and the newcomers on the smallest. So "experts stay, newcomers leave" may partly come from the models.
