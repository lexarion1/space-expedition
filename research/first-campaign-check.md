# First campaign check - when should messages slow down?

Run on 2026-12-25 for [messages and satellites](../design/messages-and-satellites.md#your-first-campaign). **This is not a playtest.** It shows when a new player meets each part of the race, and whether the rule breaks the balance. It cannot show whether the rule teaches well, or feels good.

## Question

In the [fair paper test](../builds/01_paper-test/simulated-playtest.md#rounds-17-and-18-a-fair-test-of-the-delay) only 1 of 4 newcomers liked the game with the delay more, against 9 of the 12 other players. So Alexander decided: in a first campaign messages start fast, and slow down as the ship flies away. Two things were open:

1. At which stop should they slow down, so that the player has seen the race first?
2. Does the easier start break the rest of the campaign?

## Method

- `campaign.py` has a switch for it, `novice=yes`. It is off in every other table. With it off, 1,260 campaigns were exactly the same as before.
- 800 games of Chapter 1 for each row, by three play styles, with and without satellites, and 130 whole campaigns for each style. All of it twice, with other dice.
- To repeat: `python3 -I _tools/campaign_tables.py newcomers --size 2`, then again with `--from 90000`. It takes about half a minute.

## Result 1: slow down at stop 4, not earlier

What the player has already heard while messages were still instant, in % of campaigns. First dice, second dice.

| Messages slow down from | On turn | Heard a rival's claim | Heard a result |
|---|---|---|---|
| Stop 2 | 6 | 25, 24 | 0, 0 |
| Stop 3 | 11 | 57, 57 | 4, 3 |
| **Stop 4** | 16 | **85, 87** | 42, 43 |
| Stop 5, and then the full delay at once | 21 | 99, 100 | 67, 68 |

The first guess was stop 3. Then almost half of the players would get slower news before they had met a rival. With stop 4 the simulated newcomer alone has heard a claim in 81% to 84% of the campaigns.

**The price:** before the full delay comes at stop 5, there is only one flight with a delay of 1 turn.

## Result 2: it helps a little and breaks nothing

| Slower from stop 4, against the full delay from the start | Full delay | First campaign |
|---|---|---|
| Orders the newcomer wins, of 6, no satellites | 0.79, 0.83 | 0.90, 0.93 |
| Units the newcomer gets out of containers | 30, 31 | 30, 31 |
| Newcomers who lose the ship in Chapter 1, % | 2, 2 | 1, 2 |
| Wars won by the newcomer, % | 29, 26 | 30, 25 |
| Wars won by four styles together, % | 57, 56 | 56, 56 |

So it is no hidden easy mode. A first campaign is as hard as any other, and only its news is faster for 15 turns.

## Not tested

- **Whether a new player learns more, or likes the delay better.** No actor and no person has played it. The paper test always had the full delay.
- **Whether the change of pace annoys.** Something the player had is taken away twice.
- **The Near zone alone.** In stage 2 of the [roadmap](../builds/roadmap.md) a first campaign shows the delay for one flight only.
