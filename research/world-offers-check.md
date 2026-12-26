# World offers check - does one offer on every world make a stop a real choice?

Run on 2026-12-25, after ten AI actors had played stage 2 in a [browser](../builds/02_near-zone/browser.md). Alexander asked for about eight offers, tried in a simulation, before deciding. **The same day Alexander chose the seven of result 2 and a stronger Ostara.** They are in the [rules of the race](../builds/02_near-zone/rules-race.md#offers) and in the game. Results 1 to 5 are the trial, played on the game without them.

## Question

Four of six actors said that every stop is the same. Five of six said that the next world is no real choice, and that Ostara is no danger. So: a world may have **one offer with a price. You take it or you leave it.**

1. Which offers are a real question, where both answers are right for some ship?
2. Does a player who thinks do better than one who always says yes?
3. Does the next world become a choice, if you can see from afar what it offers?

## Method

- `_tools/offers.ts` plays the rules and the simulated players of the [game](../game/CONTEXT.md) as they are, and changes neither.
- **One offer at a time.** At every stop from the second on, the run is copied. One copy takes the offer, the other leaves it. Both play on with the same dice, each with six plans. The result is the difference in containers, yours minus Ostara's, at the end.
- **Two players are read from that.** The *ordinary* one has a plan and stays with it: the average of the six. The *lucky* one always finds the plan that fits: the best of the six. An offer counts as a choice only if it is one for both.
- **Whole runs.** One offer on every world. Five players: the game as it is, never, always, a coin, and a *wise* one who follows one short rule for each offer, such as "take it with more than 4 free beds". The rules were learned in other runs than the ones that count.
- Everything twice, with other dice. The numbers below are from the first dice, unless there are two.
- To repeat, from the workspace root: `node _tools/offers.ts`, then with `--best`, `--runs`, `--routes` or `--worth`, and each again with `--from 90000`. Half a minute each. Result 4 used `--runs --games 1600`, results 2 and 5 `--best --games 320` and `--routes`.

## Result 1: only crews and containers have a price

What a gift is worth, in containers at the end, for the ordinary player:

| Gift | Worth |
|---|---|
| One crew for you | 1.0 to 1.5 |
| One crew for Ostara | -0.9 to -1.0 |
| An empty room for you | 0.2 |
| An empty room for Ostara | -0.4 |
| 10 materials | 0.1. Before turn 11: 0.3 |
| 10 food, or 10 energy | Less than 0.1 |
| Ostara reaches its next stops 2 turns sooner | 0.1, so it does not hurt you at all |

**So the first idea fails.** It was "10 materials from an old depot, and Ostara claims 2 turns sooner". Taking it is wrong in only 14% of the cases, with 30 materials as with 10. An offer becomes a question when it trades crews against containers, or when it helps Ostara grow.

## Result 2: seven offers that are a question

Containers from an offer count at once, like those you win.

| Offer | You take it | You leave it | Take it when |
|---|---|---|---|
| **The broken ship.** A freighter lies on the plain, with one hundred people and a sealed container | 1 crew comes aboard | You get the container instead | You have free beds, and the next star of "Grow" is at most 4 crews away |
| **The sleepers.** Four hundred people sleep in an old hall. Half would come with you, the others would call Ostara | 2 crews for you, 2 for Ostara | Nothing | The two crews bring you to the next star of "Grow" |
| **A bet with Captain Oss.** He bets that his claim for an order reaches Cradle first | You win or lose 2 containers | Nothing | It is early, or you can send that claim now |
| **The mine.** One crew would stay for good and dig | 1 container, and 1 crew less | Nothing | You have 4 free beds or fewer, so new crews would soon find no place |
| **The quiet valley.** Your people want to rest here | 1 crew is born at once. They eat 5 supplies, and the next stop comes 2 turns later | Nothing | Your ship has more than 15 rooms |
| **The hungry village.** It needs food and your doctors | 1 container, for 4 supplies, and your next crew is born 6 turns later | Nothing | Ostara has already claimed "Build big", or it is late |
| **The stranded settlers.** People of Ostara are lost here. They pay you to tell Oss where they are | 2 containers for you, 3 crews for Ostara | Nothing | You have no colony yet, or Ostara's "Grow" is already sent |

How often each answer is the better one, for the ordinary player who meets this offer. The rest made no difference. With the other dice each number moves by 8 points at most.

| Offer | Turn 5 to 10: take / leave | Turn 11 to 17 | Turn 18 to 22 | Turn 23 to 29 |
|---|---|---|---|---|
| The broken ship | 27% / 71% | 26 / 74 | 33 / 67 | 15 / 79 |
| The sleepers | 39 / 57 | 31 / 61 | 57 / 34 | 64 / **0** |
| A bet with Oss | 77 / 23 | 34 / 65 | 24 / 76 | 20 / 80 |
| The mine | 54 / 44 | 56 / 44 | 63 / 37 | 75 / 25 |
| The quiet valley | 20 / 74 | 41 / 38 | 60 / 8 | 59 / **2** |
| The hungry village | 42 / 53 | 49 / 50 | 62 / 38 | 81 / 19 |
| The stranded settlers | 46 / 51 | 40 / 57 | 62 / 38 | 99 / **1** |

- **Three offers must stop after turn 22,** because then nobody would leave them: the sleepers, the valley and the settlers. The valley is already close to that from turn 18 on.
- **No offer may come twice in one run.** A price hurts only once. In a first version the settlers stood on every world, and a player who always said yes won every run.

## Result 3: six offers that are not

| Offer | Why not |
|---|---|
| **Cradle's store:** 1 or 2 containers now, and your next claim has one star less | With 1 container no clear situation makes it right. With 2, no clear situation makes it wrong |
| **The depot:** materials, and Ostara is faster | See result 1 |
| **The vein:** a crew stays for good, for 10 to 30 materials | Wrong or the same in 9 of 10 cases. The design has this as [mines](../design/planets-and-colonies.md#mines), so look at it again before stage 3 |
| **The old yard:** 1 to 3 rooms for you, as many for Ostara | In about half of the cases nothing changes |
| **The wreck:** rooms at once, but the next stop comes later | In more than half of the cases nothing changes |
| **The current:** energy for a shorter flight | The same |

## Result 4: thinking pays, always saying yes does not

1,600 runs for each player, with the full delay. Both numbers are given where the other dice differ.

| Player | Your containers | Ostara's | You win |
|---|---|---|---|
| The game as it is, no offers | 6.1, 6.0 | 5.0 | 57% |
| Never takes an offer | 7.0 | 4.9, 5.0 | 65%, 64% |
| Tosses a coin | 7.9, 7.7 | 5.4, 5.5 | 68%, 63% |
| Always takes it | 8.8 | 5.9 | 69%, 67% |
| **Wise** | 8.7, 8.6 | 4.9, 5.0 | **75%, 73%** |

- **The wise player beats the one who always says yes by 0.8 to 0.9 containers,** the coin by 1.4 to 1.5, and the one who always says no by 1.6 to 1.7. In a first campaign, with short delays, the order is the same.
- **The offers make the game easier.** Even a player who takes none of them wins more often, because the broken ship pays on both sides. A wise player wins 3 of 4 runs instead of 4 of 7. So the offers do not answer "Ostara is no danger". They make you think about Ostara, but it loses more often. It would have to become stronger with them.

## Result 5: the next world becomes a choice

How often it makes no difference to which world you fly, and how often the simple habit "the greener world, and after the colony the one with more supplies" picks the wrong one. The ordinary player, both dice, 870 choices each.

| | No difference | The habit is wrong |
|---|---|---|
| Before your colony, as it is | 59%, 55% | 16%, 14% |
| Before your colony, with offers | 22%, 18% | 38%, 38% |
| After your colony, as it is | **99%, 99%** | 0%, 0% |
| After your colony, with offers | 55%, 51% | 23%, 27% |

- **As it is, the actors were right.** After your colony it does not matter where you fly.
- **With offers that you can see from afar** it matters about half of the time after the colony, and 4 of 5 times before it.
- The comparison is a little too kind: it lets the player give the better answer to each offer afterwards.

## Result 6: how strong Ostara has to be

The seven offers are in the game now, dealt from one pile. The question: which number of Ostara brings the player back to 57% of the runs? 1,600 runs each, full delay, both dice where they differ.

| Ostara gains | A player who thinks wins | "Build big" is yours in | "Grow" is yours in |
|---|---|---|---|
| A crew every 4 turns, a hex every 6, no offers: the old game | 57% | 98% | 37%, 38% |
| The same, with the offers | 76%, 73% | 98%, 97% | 36%, 35% |
| A hex every 4 turns | 70%, 66% | 85%, 86% | 35%, 34% |
| **A hex every 3 turns** | **59%, 57%** | 61%, 62% | 35%, 34% |
| A crew every 3 turns instead of 4 | 68% | 98% | 20% |

- **"Build big" was no race.** The player won it nearly always. That was the best place to make Ostara stronger, and it is one number.
- **More crews for Ostara are the wrong way.** They take "Grow" away from the player, which was hard already, and "Build big" stays a gift.
- **Who does not think about the offers now loses more often than before:** the player who always says yes wins 50% and 48%, the one who always says no 46% and 44%.
- **In a first campaign** the thinking player wins 67%, with 59% before.
- **No order got an obvious answer:** see the [near zone check](near-zone-check.md#the-rules-that-were-built).
- **Until turn 22 every world has an offer.** After that about one in four had none. Now it is more: see result 7.
- To repeat: `HEX=3 CREW=4 node _tools/offers.ts --now --games 1600`, with other numbers, and with `--from 90000` or `--first`. A few seconds each. **The numbers now come out about 7 points higher for the player:** since the [starts check](starts-check.md) Ostara's settlers mind every flaw except bad air, so it wins "Found a colony" less often. The other numbers of Ostara in this report have changed too, and the tool sets them back.

## Result 7: no offers after the last order

Later the same day the [actors](../builds/02_near-zone/browser-offers.md#the-last-third-is-empty) showed that late offers are no question: crews are worth nothing by then, so every "yes" is easy. Alexander decided that no new offer is dealt once every order is closed. 1,600 runs each, both dice where they differ.

| Player | Won before | Wins now |
|---|---|---|
| Thinks about each offer | 59%, 57% | 57%, 55% |
| Always says yes | 50%, 48% | 49%, 46% |
| Always says no | 46%, 44% | 45%, 44% |
| Thinks, in a first campaign | 67% | 65% |

- **It costs about 2 wins in 100 runs,** and the player who thinks wins as often as in the old game without offers. So Ostara's numbers stay.
- **A player who thinks still gains most:** 8 to 9 wins in 100 runs more than one who always says yes, 11 to 12 more than one who always says no.
- **From turn 23 on nearly half of the worlds have no offer.** Before that every world has one.
- **The end comes sooner.** In the middle run every order is closed on turn 22 or 23, and the button is there on the same turn. Before, it came 4 to 5 turns later.

## What was guessed

- Ostara never gets offers itself, and never reacts to yours.
- Crews that go to Ostara arrive at once. In the game news and people need years.
- The order of a bet is the one where you are closest to a claim, and Oss never bets on an order he has already claimed.
- The wise player knows one or two facts for each offer. A person sees more, and also makes mistakes.
- Every world from the second stop on has an offer. In the game many of the late ones have none: see result 7.

## What was not tested

- **Whether it is fun, or whether the texts touch anybody.** A simulation cannot say that.
- The long empty stretches from turn 12 on. Offers come only at a stop, so they do not shorten a flight.
- Whether a person understands the price in a few seconds. AI actors could show that.
- More than one offer on a world.
