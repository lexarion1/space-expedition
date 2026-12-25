# War rhythm check - why wars ended in a mutiny, and what brings good news

Run on 2026-12-25 for [taking Cradle](../design/war-taking-cradle.md), [economy](../design/economy.md), [trust](../design/trust.md) and [letters](../design/planets-and-colonies.md#letters). **This is not a playtest.** It shows who wins, why others lose, and how often something happens. It cannot show whether that feels good.

## Question

The [campaign simulation](campaign-simulation.md) left three weak spots. Most careful play styles lost the war, a third of the turns in Chapter 1 asked nothing, and late news did not matter in the war. Can a few small rules fix them without a new system?

## What went wrong before

| What | Before |
|---|---|
| Wars won by the six planners | 28% to 69%, depending on the style |
| Wars that ended in a mutiny | 33%. For a Scholar, about half |
| Turns in Chapter 1 that ask nothing | 33% |

**The mutiny was hunger, not politics.** Ships loaded supplies at every stop on the way back. After the last stop nothing comes in any more, but the fight for the relay stations and Cradle still takes many turns. The stores ran out, and [hunger](../design/economy.md) costs trust every turn. In one logged war (`campaign.py --log Scholar 7`, with the old rules) the ship had destroyed every enemy fleet and stood next to Cradle. It starved there, and lost to its own crew.

**The gap between styles was squadrons.** A ship with many people and few friends could raise only 2 squadrons, and the [war needs 3](balance-simulations.md).

## Method

- Five rules, each read from the design by `campaign.py`. With all of them off it gives the same campaigns as before, game for game (280 compared).
- 150 campaigns for each of 7 play styles and each row, twice with different dice. A difference under 6 points may be noise.
- To repeat: `python3 -I _tools/campaign_tables.py rhythm`, then again with `--from 90000`. To make tables of older reports, add `--old-war`. The orders changed later the same day: for exactly these numbers add `--old-orders`, which takes out the rules of [paper rules in the campaign](paper-rules-in-the-campaign.md).

## Result 1: five small rules, and Cradle at 62

| Rule | What it answers |
|---|---|
| A destroyed enemy unit leaves salvage | The siege can feed itself. A fight pays, so avoiding every fight is no longer free |
| Colonies that joined you send convoys | What you left behind comes back, also after you flew past it |
| The third squadron from the drone bay, at a rising price in crews | A way for a ship full of people and without friends |
| The first victory in each zone lifts the crew | The war had only one source of trust: friends |
| Good letters, on turns without other news | Quiet turns, and news from a colony that is not a bill |

| Wars won, % (first dice, second dice) | Steady | Settler | Builder | Scholar | Turtle | Rusher | Newcomer | Planners |
|---|---|---|---|---|---|---|---|---|
| Before | 67, 65 | 65, 61 | 38, 36 | 38, 34 | 29, 28 | 51, 49 | 26, 16 | 48, 46 |
| **Now, Cradle 62** | 75, 76 | 70, 73 | 54, 55 | 43, 48 | 51, 55 | 59, 59 | 28, 26 | 59, 61 |
| Easier war, before | 91, 91 | 84, 90 | 66, 64 | 56, 55 | 71, 67 | 83, 83 | 60, 57 | 75, 75 |
| Easier war, now with Cradle 56 | 97, 99 | 93, 95 | 73, 75 | 75, 72 | 98, 93 | 90, 93 | 69, 74 | 88, 88 |

| Average of the planners | Before | Now |
|---|---|---|
| Wars that end in a mutiny | 33%, 33% | 14%, 17% |
| Turns in Chapter 1 that ask nothing | 33%, 33% | 25%, 25% |
| Gap between the best and the worst planner | 39, 37 points | 31, 28 points |

- **All targets in [economy](../design/economy.md) are met.** With no friends, 29% of wars are won, and the target is 15% to 50%. So friends still decide: with 3 friends it is about 70%.
- The first plan was a gap of 20 points between the best and the worst planner. **That was missed.** A Scholar still wins least.

## Result 2: which rule does what

Wars won by the planners when one rule is left out, and Cradle stays at 62:

| Left out | Planners | Who misses it most |
|---|---|---|
| Nothing | 59, 61 | |
| Salvage | 46, 47 | Turtle and Builder. Mutiny goes back up to 22% to 25% |
| Convoys | 47, 50 | Settler: friends are worth much less |
| Third squadron | 50, 52 | Turtle: 23% and 22% instead of 51% and 55% |
| First victories | 53, 54 | Everybody a little |
| Letters | 54, 55 | Nobody in the war. But quiet turns go back to 33% |

No rule is decoration, and none does all the work. **If one has to go, take out first victories.**

## Result 3: late news still does nothing in the war

The design says that Cradle acts as if nothing happened until the message arrives. So units that had not heard yet were made to ignore you, and to be easy to surprise (5 or 10 strength more for the first strike). Even with news that needed 8 turns, no style won more, with satellites on or off. **The rule was not added.** Simulated players never plan two strikes at once, so this can only be answered by somebody who does: a person or an AI actor in stage 4. The question stays in [outrun the news](../design/war-outrun-the-news.md#known-problem).

## Limits

- **What was guessed:** the same map and habits as in the [campaign simulation](campaign-simulation.md#what-was-guessed). A simulated player always takes the load from a letter, unless its crew's trust is below 5.
- **Not tested:** whether letters are nice to read, whether salvage makes players look for fights they should avoid, and whether five new rules are too many to explain.
- `economy.py` does not know letters. In `campaign.py` they change neither the orders won nor the ships lost in Chapter 1.
- Cradle is sensitive: each point of strength moves the wars won by 5 to 8 points.
