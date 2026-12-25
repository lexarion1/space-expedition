# Paper rules in the campaign - do they fit the full game too?

Run on 2026-12-25 for [orders](../design/orders.md), [messages and satellites](../design/messages-and-satellites.md) and [companies and rivals](../design/companies-and-rivals.md). **This is not a playtest.** It shows who wins and what the containers bring. It cannot show whether the race feels better.

## Question

Four rules made the race for an order a real choice in the [paper test](../builds/01_paper-test/simulated-playtest.md). The full game is longer and has its own economy. Does any of them break it?

| Rule | On paper | In the full design, on trial |
|---|---|---|
| The bonus for the first claim grows, and it is paid at once | After 1, 3 and 6 turns | 1 more for every 8 turns, and only for a good or perfect claim |
| Nobody can work out when the rival comes | A die on every turn, and he may turn aside | Its patience is longer or shorter by up to 2 turns |
| Antennas tell how good his claim is | A file that is some turns behind | A working satellite chain tells it. Without one, you hear only who claimed |
| Defend a claim | Supplies, each time more | Materials, each time more |

## Method

- `campaign.py` reads the new numbers from the design. With all of them off, it gives the same campaigns as before.
- 200 games of Chapter 1 and 130 whole campaigns for each of 6 planners and each row, twice with other dice. A difference under 6 points in one column may be noise.
- To repeat: `python3 -I _tools/campaign_tables.py paper`, then again with `--from 90000`. To make tables of older reports, add `--old-orders`.

## Result 1: the war does not notice, and the economy stays in its target

Wars won by the six planners, and what they got out of containers in Chapter 1. First dice, second dice.

| Rules, added one by one | Wars won, % | Units from containers |
|---|---|---|
| Before | 58, 61 | 57, 59 |
| The bonus grows | 64, 67 | 93, 97 |
| A valid claim gets only 1 | 60, 62 | 71, 73 |
| The patience of a rival varies | 60, 60 | 70, 73 |
| Grades only through satellites | 60, 60 | 69, 72 |
| **Defend a claim: the design now** | **60, 59** | **69, 72** |

**"A valid claim gets only 1" is needed.** Without it the containers bring 60% more, and being first pays more than winning, as it did on paper. With it, 17% to 25% of all supplies come from containers. The target in [economy](../design/economy.md) is 10% to 25%, so there is no room for a bigger bonus.

## Result 2: satellites get a reason

| Orders won in Chapter 1, of 6 | Without satellites | With satellites |
|---|---|---|
| Before | 2.2, 2.2 | 2.3, 2.3 |
| **The design now** | 2.3, 2.3 | **2.9, 2.9** |

[The old problem](campaign-simulation.md#result-4-satellites-give-very-little-in-chapter-1) was that satellites gave almost nothing. Faster news alone did not help. Knowing which claim is worth defending does: half an order more in each campaign, and about 15 units from containers.

## Result 3: letting the bonus grow is a gamble, not a habit

A player who always waits until the bonus has grown by 1 is first less often, and ends with fewer containers, at any speed from 4 to 10 turns (`campaign_tables.py prizes`). So waiting pays only with a reason: a better world ahead, or a rival who is busy.

## Not tested

- **Whether it feels good.** On paper the AI players named the file and the defence as the best new tools. No person has played either.
- **Players who defend without knowing the grade.** The simulated ones never do. On paper people did it often, and it was their hardest choice.
- **Rivals who defend.** They do not, in the design and here. If experts win too much, try that first.
- **The numbers 8, 3, 2 and 8 materials** are one point each. Only the speed of the bonus was varied.
