# Psychology check - does the design respect players and keep them motivated?

Done on 2026-12-24 by reading the design against a general brief about player psychology, with extra runs of `campaign.py`. **This is not a playtest.** It shows where a feeling is at risk, not what a real player feels.

**The design has changed since.** Alexander settled the three questions of this check the same day. Results 1 and 2 show the design before that. To make their tables again, add `lossy=0` after `--try`. The design now is in [After the change](#after-the-change).

## Question

Does the game give players control, a sense of getting better, and people to care about? And does it hold them because it is good, or because it is hard to stop?

## Method

- Every file in `design/`, `decisions/` and `builds/`, read against three needs: control, skill, connection.
- `campaign.py`, 300 campaigns for each of 7 play styles, twice with different dice.
- A small script on top of it, not kept, 200 to 400 campaigns for each style, also twice. It counted when a war is lost, how many settlers die, and the crew's trust at the end of Chapter 1.
- A difference under 6 points in wars won may be noise.

## What already works

- **No pressure tricks:** no daily rewards, no real-time limits, no money, and the game can be saved at any moment.
- **Real choices:** two routes, refusing orders, and "no obvious best move" as a [pillar](../_shared/pillars.md).
- **Fair feedback:** [the late answer names its decision](../design/mechanics.md), and [no crisis comes from bad luck alone](../design/crises.md).

## Result 1: a lost war takes the whole ending away

If the ship falls in the war, the only ending is [Lost ship](../design/last-order-and-endings.md). The player never meets the first expedition and is never judged. That is half of the main hook.

| The Newcomer, before the change | First dice | Other dice |
|---|---|---|
| Campaigns won | 24% | 23% |
| Turn of a typical loss | 102 | 101 |
| Losses that come after reaching Cradle | 66% | 65% |

At 2 to 3 minutes a turn, that is about 3.5 to 5 hours of play. The [economy](../design/economy.md) has a target for newcomers in Chapter 1, but none for the war.

**An easier setting could use numbers that already exist.** The first row is the normal war, with 1 enemy unit waiting in the Far zone, 2 in the Middle and 2 in the Near.

`campaign.py --games 300 --from 60000 --try lossy=0 cradle_str=51 patrols_mid=1 patrols_near=1`, and again `--from 90000`

| Wars won | Newcomer | Average of the six planners |
|---|---|---|
| Normal war, Cradle 57 | 23%, 20% | 51%, 47% |
| 1 enemy unit in each zone, Cradle 57 | 41%, 42% | 61%, 60% |
| **1 enemy unit in each zone, Cradle 51** | 62%, 60% | 78%, 75% |

## Result 2: the crew does not mind when settlers die

In [trust](../design/trust.md), a strong colony where people died changed the crew's trust by 0. The same file said that the crew is not pleased when 200 people die there. One crew lost to sickness costs 1.

About two thirds of all strong colonies lose people, for every style except the Turtle. The careless Newcomer loses about 360 settlers in a campaign, and still ends Chapter 1 with the highest trust of all. From 9 on, the crew is Devoted and gives a bonus.

| A strong colony, but people died | Newcomer's trust at the end of Chapter 1 | Builder's ships lost in Chapter 1 | Newcomer's wars won |
|---|---|---|---|
| 0, before the change | 9.9, 9.6 | 3.0%, 3.2% | 23%, 20% |
| **-1** | 8.4, 8.4 | 3.8%, 3.8% | 19%, 17% |
| -2 | 7.6, 7.5 | 6.8%, 6.5% | not run the same way |

- **At -1 every planner stays under the 5% target** for lost ships. At -2 the Builder does not.
- **It is only part of the answer.** At -1 the Newcomer still has the highest trust, because it answers so many calls.
- **It does not bring unrest to Chapter 1.** The Newcomer spends 2% to 3% of its turns there, with or without it.

## Result 3: the paper test can mislead

- **Game 1 always comes first,** so learning and tiredness mix with the effect of the delay. A second person could play Game 2 first.
- **The rival is a die,** and its quality is rolled after you commit. Losing may feel like bad luck on paper, even if the rivals of the full game are fair.
- **Two questions are missing:** "Did losing feel like my mistake or like bad luck?" and "Did late news feel like old news, or just like waiting?"

## Result 4: people have no faces, and good news is rare

- **A crew is only a number.** With a name, the crew you left on turn 28 could come back as a squadron that you know.
- **A colony calls only to ask for help.** Actions show their cost now and their gain later, so most moments feel like a loss. Good news from a colony would need no new rule, and could fill some of the third of turns that ask nothing.

## Smaller gaps

| Gap | Stage |
|---|---|
| Nothing says what a new player learns, and in what order | 2 |
| [Interface](../design/interface.md) says nothing about text size, changing keys, or signals beyond light and colour | 2 |
| No planned place to stop playing. The end of a zone fits, with a short recap when a save is loaded | 2 |
| Does the player know what is in a [container](../design/orders.md) before forcing it? On paper it is random, in the simulation it is what the ship needs | 2 |
| Ignoring a call counts as a broken promise, but the player never promised anything | 3 |
| In stage 3, refusing the last order leads only to the short backup ending. In the full game it leads to a whole war. So the gate of stage 3 cannot fully test "obey or refuse" | 5 |

## What came of it

Three choices are [settled](../decisions/settled.md): dead settlers cost 1 trust, a lost war gets [its own ending](../design/last-order-and-endings.md#when-the-war-is-lost), and the player may choose [an easier war](../design/war-fights.md#an-easier-war). The [paper test](../builds/01_paper-test/CONTEXT.md) got the two questions and a second player who starts with Game 2. Its rules and its gate did not change. The gap about text size, keys and signals is closed by the [interface rules](../design/interface-rules.md). The rest is only written down here.

## After the change

`campaign.py --games 300 --from 60000`, and again `--from 90000`. For the easier war, add `--try cradle_str=51 patrols_mid=1 patrols_near=1`.

| Wars won | Newcomer | Average of the six planners |
|---|---|---|
| Normal war | 19%, 17% | 50%, 45% |
| Easier war | 60%, 57% | 77%, 74% |

- **All targets in [economy](../design/economy.md) are met.** A player with no friends wins 34% of their wars instead of 40%. The target is 15% to 50%.
- **The normal war may have become a little harder,** by 1 to 4 points. That is within the noise, so Cradle's strength stays as it is.

## What was not tested

- **Any feeling.** All of this is reasoning about rules, plus simulated players.
- **Learning.** The Newcomer never gets better and never loads an old save, so a real first player may win more often.
- An ending for a lost war, names for crews, and good news from colonies. The simulation has none of them.

## What was left out of the brief on purpose

- **Difficulty that adjusts itself:** the player is meant to count on fixed rules, such as the clocks of the rivals and the damage shown before an attack. A setting chosen at the start does not break that.
- **Random rewards, daily and weekly loops, leaderboards, and everything about groups of players:** they do not fit a single-player game with an ending.
