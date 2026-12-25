# Campaign simulation - does the whole game hold together?

Run on 2026-12-24 with two scripts that read their numbers from the design files. `campaign.py` plays the game, `campaign_tables.py` makes the tables below. How to use and extend them: [tools](../_tools/CONTEXT.md).

**This is not a playtest,** and it does not start stage 2. It plays the rules with simple, simulated players. It shows whether the numbers can work, not whether the game is fun.

**The design has changed since.** Alexander applied the suggestions in [What to change](#what-to-change) the same day, as proposals. "As written" below means the design before that. To make these tables again, add `--before` to `campaign_tables.py`. The result with the new design is in [After the change](#after-the-change).

**Rules came later too.** Trust, neighbours, crises and the growth of rivals got rules in the [systems check](systems-check.md). `--before` leaves them out. To make the tables in [After the change](#after-the-change) again, add this to the command: `--try lossy=1 strike_at=0 devoted_at=99 near_antenna=1 lost_beds=0 crises=dice rivals=pace routes=arrival refusing=no grace=0 cradle_str=55`

**And the war changed on 2026-12-25:** salvage, convoys, letters and a third squadron, in the [war rhythm check](war-rhythm-check.md). `--before` leaves them out too. For the later tables, add `--old-war --old-orders`.

## Question

From launch to the fall of Cradle, can each way of playing win, and do the design's main ideas change who wins?

- The race for orders, with late news
- Kept promises to colonies
- The war on a map

## Method

- Whole campaigns, turn by turn: 12 stops, 6 orders against Ostara and Quorum, claims and news that arrive 1 or 2 turns late, crises, colony calls, the last order, then the way back to Cradle on a hex map.
- Seven play styles. Six plan ahead. The **Newcomer** does not. All play Halden.
- The planners fight the war with the same habits: arm first, rest when hurt, look for friends, bring up to 4 squadrons. These habits came out of a search through several hundred random mixes.
- 400 campaigns for each style in the first table, 130 for each style and row in the other war tables, 1,000 in the Chapter 1 tables.
- Every comparison was run twice with different dice. The findings came back each time.
- In every table of wins, a difference under 6 points may be noise.

**Checks:** `campaign_tables.py check`. No news arrived early in 4,969 messages. The best claim won every order, and the damage matches the table in [war: fights](../design/war-fights.md). The same dice give the same game.

## Result 1: as written, nobody can win the war

`campaign.py --games 400 --from 60000 --try cradle_str=70 squad_str=45 neutral=20 sat_price=6 chain_last=99 bay_max=9 first=0 next=decided`, then the same with `--try sat_price=6 chain_last=99`

| | Steady | Settler | Builder | Scholar | Turtle | Rusher | Newcomer |
|---|---|---|---|---|---|---|---|
| Lost the ship before the war | 1% | 1% | 3% | 4% | 1% | 2% | 5% |
| Orders decided, of 6 | 4.7 | 5.0 | 4.4 | 4.6 | 4.3 | 5.1 | 4.6 |
| Reached Cradle | 69% | 71% | 46% | 32% | 89% | 48% | 27% |
| **Won the war, as written** | **0%** | **0%** | **1%** | **1%** | **1%** | **0%** | **0%** |
| **Won the war, with the changes in "What to change"** | **67%** | **66%** | **31%** | **28%** | **32%** | **45%** | **25%** |

Cradle has strength 70 and a squadron 45. So a squadron deals about 11 damage and takes about 82, and dies in two shots. Every change below was tried with the other changes in place, except the price of a neutral colony: `campaign_tables.py strength`.

| Cradle | Squadron | Wars won, average of the six planners |
|---|---|---|
| 70 | 45 | 0% |
| 65 | 50 | 6% |
| 60 | 45 | 3% |
| 60 | 50 | 25% |
| 55 | 45 | 9% |
| **55** | **50** | **50%** |
| 50 | 50 | 62% |

Weaker relay stations, a shorter landing and fewer new fleets barely helped while Cradle stayed at 70.

## Result 2: kept promises do not decide the war yet

`campaign_tables.py friends`

The same ships went to war with exactly 0, 2 or 4 colonies whose calls they had answered. Cradle 55, squadrons 50, three play styles (Steady, Settler, Rusher), and only games with 4 strong colonies or more.

| Squadrons the drone bay may raise | A neutral colony costs | 0 friends | 2 friends | 4 friends |
|---|---|---|---|---|
| No limit | 20 (as written) | 60% | 72% | 69% |
| **2 in the whole war** | **40** | **21%** | **48%** | **65%** |
| 1 in the whole war | 40 | 7% | 22% | 58% |
| None | 40 | 3% | 9% | 45% |

- **As written, supplies replace friends.** A player who ignored every call wins almost as often.
- **With 2 squadrons and a price of 40, each friend counts,** and a player with none still has a chance. It also turns the old jump from 2 to 3 squadrons into a slope.
- **The price is a trade.** Builder and Turtle make few friends, so they win about a third of their wars.

## Result 3: claiming should open the next order, and being first should pay

`campaign_tables.py orders`

| Next order comes | First to claim gets | Orders decided, of 6 | Containers if you claim anything / wait for good / wait for perfect |
|---|---|---|---|
| After the decision (as written) | Nothing | 4.2 to 4.9 | 3.1 / 4.5 / **4.8** |
| After the decision | 1 container | 4.2 to 5.0 | 6.4 / **6.6** / 5.5 |
| At the first claim | Nothing | 5.7 to 6.0 | 3.2 / 5.5 / **6.5** |
| **At the first claim** | **1 container** | **5.7 to 6.0** | 6.8 / **7.9** / 7.4 |

- **As written, Chapter 1 ends with 1 or 2 orders undecided.**
- **Without a reward for being first, waiting for a perfect world always pays best,** so there is nothing to weigh. With it, no plan is far behind.

## Result 4: satellites give very little in Chapter 1

`campaign_tables.py satellites`

One gap in the chain switches it off for good, because nobody flies back. With a satellite planned at every second stop, it worked on 0% to 24% of turns.

| Steady player, next order at the first claim | The chain works | Orders won | Calls answered |
|---|---|---|---|
| No satellites | 1% of turns | 2.19 | 2.03 |
| As written: price 6, every stop back to launch counts | 16% | 2.22 | 1.89 |
| Price 6, only the last 4 stops count | 53% | 2.29 | 1.89 |
| **Price 4, only the last 4 stops count** | **56%** | **2.34** | **2.00** |

As written, the materials for satellites are missing when a colony calls. Settler, Rusher and Turtle show the same pattern. Even the best row is a small gain: one more order in every 6 to 11 campaigns.

## Result 5: late news still does not help in the war

`campaign_tables.py news`

| | Wars won, average of the six planners |
|---|---|
| Cradle reacts after 0 / 2 / 4 / 8 turns | 54% / 55% / 51% / 59% |
| Your satellites switched on / off | 61% / 59% |

The [older war simulation](balance-simulations.md) found the same without a map. **Careful:** the simulated player avoids fleets, but it never plans two strikes before the first message lands. A person might. So this shows that late news does not help by itself, not that it cannot.

## Result 6: repairs during a fight

`campaign_tables.py repairs`

| Repairs | Cradle | Wars won, average of the six planners |
|---|---|---|
| Always allowed | 55 | 50% |
| Not on a turn with a fight | 55 | 31% |
| Not on a turn with a fight | 50 | 47% |
| Allowed, but they use the building slot | 55 | 44% |

Both rules can work. Without repairs in a fight, Cradle must be about 5 weaker.

## Other findings

- **The length is right:** 99 to 111 turns from launch to the end of the war, with the changes below. The finale comes on top.
- **Players almost never answer a rival's claim:** at most once in 5 campaigns for most styles, once in 2 for the Turtle, who waits. Usually they have claimed already, or have nothing better.
- **30% to 40% of turns in Chapter 1 ask nothing.** The [mechanics check](mechanics-check.md) counted only the turns between stops, so its number is higher.
- **Mutiny ends more wars than the enemy** for Builder, Scholar and Turtle. Part of that is my guess: see below.

## What to change

Applied to the design on 2026-12-24, as proposals. What still has to be confirmed is in [open](../decisions/open.md).

| Change | From | To |
|---|---|---|
| Cradle's strength | 70 | 55 |
| Squadron's strength | 45 | 50 |
| Squadrons from the drone bay | No limit | 2 in the whole war |
| Price of a neutral colony | 20 | 40 |
| Next order comes | After the decision | At the first claim |
| First company to claim | Nothing | 1 container |
| Satellite chain | Every stop back to launch | The last 4 stops |
| Satellite | 6 materials | 4 materials |

The last two were tested in Chapter 1 only, so they are not in the table of Result 1.

## After the change

The new design with all eight changes together. `campaign.py --games 400 --from 60000`, and again `--from 100000`

| | Steady | Settler | Builder | Scholar | Turtle | Rusher | Newcomer |
|---|---|---|---|---|---|---|---|
| Orders decided, of 6 | 6.0 | 6.0 | 5.9 | 5.9 | 5.8 | 6.0 | 6.0 |
| Won the war | 79% | 65% | 34% | 27% | 33% | 58% | 25% |
| Won the war, other dice | 81% | 68% | 28% | 28% | 32% | 62% | 26% |

`campaign_tables.py friends`, the row with 2 squadrons and a price of 40

| Colonies you helped | 0 | 1 | 2 | 4 |
|---|---|---|---|---|
| Won the war (Steady, Settler and Rusher) | 25% | 38% | 52% | 69% |

- **Each friend now counts,** and there is no jump.
- **A player with no friends still has a way back,** and wins a quarter of the wars. It cannot have 3 squadrons at the start, so the old economy target about that was missed. The [new target](../design/economy.md) is about winning: `campaign_tables.py target`.
- **Steady is now the safest plan,** clearly ahead of Builder, Scholar and Turtle. Those three make few friends. Watch whether that feels fair.
- **The other results came out the same** when the experiments started from the new design.
- **The reward for being first is big.** Players were first at about half of the orders, so containers are now 18% of all supplies instead of 13%.

## What was guessed

The design did not give these numbers. **The first two are in the design now:** Alexander [settled](../decisions/settled.md) them later on 2026-12-24, with the same values, so no result here changes. The rest are in `ASSUMED` in the script. The wars won are averages of the six planners. The starting point is 50%, with neutral colonies at 20. `campaign_tables.py guesses`

| Guess | Wars won if it changes |
|---|---|
| **1 enemy unit waits in the Far zone, 2 in the Middle, 2 in the Near** | None: 77%. 3 in each: 22% |
| **Units move 3 hexes a turn** | 2 hexes: 35%. 4 hexes: 66% |
| Cradle has 100 health and does not heal | 150 health: 31%. Heals 10 a turn: 44% |
| A lost squadron costs 1 of the crew's trust | 0: 53%. 2: 42% |
| Cradle sends 2 fleets to where it last saw you | 1: 57%. 4: 44% |
| A squadron gets back 10 health a turn at rest | 5: 40% |
| Stops are 4 hexes apart | 3: 54% |

**So 55 and 50 are a starting point, not an answer.** The first two rows matter most, also with the new design: there the planners win 48%, and 79% with no units waiting, 16% with 3 in each zone, 34% with 2 hexes and 60% with 4.

Also guessed: how fast rivals build and grow (taken from simulated player ships), what each tech level gives, and that rivals see the same worlds as you.

## What was not tested

- **Fun,** and whether a person finds better plans than these players. A good person probably wins more often.
- The finale, and playing as Ostara or Quorum.
- Laws, secret orders, neighbours in the hull, ruins, microbes, the black hole shortcut and the quiet order.
- Asteroids that slow units down. In the simulation they only protect the defender.
- The Scout card's telescope, nebulas, jammers, and Cradle switching off your technology after you refuse.
- A rival's quality hidden from the player, and paying to raise a claim.
