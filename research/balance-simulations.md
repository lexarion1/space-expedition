# Balance simulations - what the numbers said

Two rough simulations, both run before this workspace existed. Their code is not here.

## Orders

40,000 campaigns per strategy, delays of 1, 2 and 3 turns, a 10-turn countdown, two rivals with random patience. It was run with 9 orders, before Chapter 1 was cut to 6. An equal share would be 33%.

| Strategy | Share of orders won | Share of rewards |
|---|---|---|
| Claim with any valid planet (2 flaws) | 41% | 36% |
| Wait for 1 flaw or fewer | 40% | 42% |
| Wait for a perfect planet | 19% | 23% |

- **Rushing is not the best plan,** because better claims earn more.
- **Rewards must be used up.** With permanent bonuses, one company won 6 or more of the 9 orders in 46% of campaigns. With rewards that last one order, it was 18%.
- **Being first needs a small reward.** In the paper version, waiting for a perfect claim was always best until the first company to claim got 1 extra container, even if it lost. The paper test uses this rule. It is not in the main rules yet: see [open](../decisions/open.md).
- **One order at a time is too slow,** about 20 turns each. That is why two are open at once.

## War

A much simpler simulation, 8,000 wars per setup, with 4 cannons on the ship. The numbers are win rates.

| Your units | Satellites on | Satellites off | If Cradle knew at once |
|---|---|---|---|
| Ship and 2 squadrons | 3% | 4% | 1% |
| Ship and 3 squadrons | 87% | 88% | 68% |
| Ship and 4 squadrons | 99% | 99% | 99% |

- **The ship alone always lost.** You need your colonies, which is what the story wants.
- **Late news helps the player, but its length did not matter here.** Switching satellites off changed almost nothing.
- **The jump from 2 to 3 squadrons is too big.** It must become smoother, or the war is decided before it starts.

**Left out:** a real map, terrain, the hunting rival and the final attack on Cradle.

## Not tested here

The [campaign simulation](campaign-simulation.md) came later. It covers satellites in Chapter 1, trust, the unknown signal, the length and the attack on Cradle.

Company abilities, focus cards, satellites in Chapter 1, laws, secret orders, trust, the unknown signal, the finale, the length of 110 turns, and whether any of this is fun.
