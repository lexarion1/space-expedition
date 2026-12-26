# Does the growing need keep "claim now or wait?" hard?

Label: `wayfinder:prototype`
Type: prototype
Status: resolved
Blocked by: 08
Map: [the design after the rivals](../map.md)

## Question

Before, a rival made waiting risky. In the [campaign simulation](../../../research/campaign-simulation.md#result-3-claiming-should-open-the-next-order-and-being-first-should-pay), waiting for a perfect world always paid best as long as being first paid nothing.

Make a rough simulation of one mission with the need at home, in the way of `_tools/claims.py`. Show Alexander in which situations each answer is right, and how it changes when the need grows faster or slower.

**Start from** the rules in [the need at home](../../../design/the-need.md#claim-now-or-wait) and the [rough check](../research/need-rough-check.py) beside this map. It left out trust, hunger, calls and letters. Look first at these:

- **Is hurrying a colony ever worth it?** In the [check of the missions](../research/missions-rough-check.py) it saves about 1 child of 24, and the colony pays for it. Then "claim now" is hardly ever right. This is the most important one.
- **Does sending containers home make it too easy?** The player with the most colonies loses only about 5 children now.
- **Is the need too heavy?** In the economy simulation nearly all children are lost, 18 to 24 of 24, also with planners: see the [check of a mutiny](../research/mutiny-rough-check.py). Those players keep many crews aboard and leave only 2 or 3 strong colonies. Teach them to play for Earth first. If they still fail, make the need milder.
- Does the anger about lost children bring too many ships to a mutiny? With the present numbers about 1 in 10 newcomers and 1 in 100 planners. `economy.py` still ends the game at trust 0, which is the old rule.
- **Does anger feed itself?** Lost children make the crew angry, an angry crew leaves a module dark, a poorer ship helps Earth less, and more children are lost. Is there always a way out?
- Is the Rest card now the obvious pick, because it gives trust?
- Is "settle only good worlds, then wait" too safe with better players?

**A pass:** there are ordinary situations where claiming now is right, and ordinary ones where waiting is. **If not,** the rules of the need go back to their ticket.

## Answer

Resolved on 2026-12-26. **No, not with the rules as they are.** Waiting is right almost every time. No rule was changed: the suggestion below is a question in [open](../../../decisions/open.md) for Alexander.

Two simulations, both in the folder beside this one:

- **[A perfect player](../research/claim-now-or-wait.py)** who counts only children and hurt colonies. It is worked out exactly, without dice.
- **[The real prices](../research/claim-now-or-wait-economy.py)** with hunger, trust and mutiny. Each campaign is played twice, the same up to one new colony: claimed at once, or left to wait. Two sets of dice gave the same picture.

**Why waiting wins:** a hurried delivery loses one step for good. Claiming at once helps for two flights, and every later flight pays for it. In the first four stops it even costs about 1.5 children.

| | As it is | With the two changes |
|---|---|---|
| Claiming at once is right, for a perfect player | 12% to 15% of the choices | 25% to 34% |
| Both answers are nearly the same | 4% to 7% | 11% to 35% |
| Children that claiming one colony at once saves, with the real prices | None, it costs 0.2 to 0.3 | About 1 |
| The same player never hurries, or hurries early | 5 or 4 children lost | 9 or 2 |

The ranges come from how much a hurt colony matters to the player: as much as 1, 2 or 3 children.

**The suggested changes,** and neither breaks a settled row:

1. **A hurried colony sends the missing step later,** once it has recovered. So waiting still sends more at once, but the hurry is no longer a loss for ever.
2. **A colony is ready at the third stop after it,** not at the second.

Then hurrying a colony saves about 2 children and hurts one colony. When Earth is hungry in the first four stops, the perfect player is split in half.

**Does speed help?** No. With a slower need waiting is right even more often. With a faster one claiming is right a little more often, but nearly twice as many children are lost.

**The other questions of this ticket:**

- **Is the need too heavy?** No. A player who was taught to play for Earth loses about 4 of 24 children. Players who don't care lose about 16.
- **Do containers sent home make it too easy?** They are the strongest help there is: without them the same player loses 18. The price is hunger, in 1 of 3 campaigns instead of 1 in 11. Worth watching.
- **Does anger feed itself?** No. When unrest stops no module, almost the same number of children is lost.
- **Too many mutinies?** Planners have the talk in 1 of 100 campaigns, careless newcomers in about 1 of 3. About 3 in 100 newcomers lose the ship.
- **Is the Rest card the obvious pick?** No. Always taking it means less hunger, but fewer strong colonies.
- **Is "settle only good worlds" too safe?** No. It loses twice as many children.

**Guessed:** how much a hurt colony matters, how often a stop offers a colony, and that 2 of 3 hurried colonies recover. Teams were left out.

**Accepted on 2026-12-26:** Alexander chose both changes. They are in [the need](../../../design/the-need.md#what-a-colony-sends) and in [settled](../../../decisions/settled.md). So the answer is yes now, with one condition: the hurry has to cost something in Chapter 2 too. If a player counts only children, claiming at once is right in 6 of 10 cases.

Measured again with the new rules: planners lose about 17 children and newcomers 16, nearly as before. The player who founds the most colonies loses 7 instead of 5.
