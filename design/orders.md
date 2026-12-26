---
type: system
title: Orders from Cradle
description: How the race for an order works, the first ten orders, and what winning gives you
status: in-build
chapter: 1
stage: 2
---

# Orders from Cradle - the race

**Out of date since 2026-12-26:** there is no race any more, neither in the design nor in the game that can be played. Earth pays first: see [missions](missions.md). This file stays until it is rewritten, because the simulations read its numbers.

Cradle works like the Senate in Rome: Total War. It gives the same order to all three companies.

1. **An order arrives,** already 1 or 2 turns old. Two orders always wait for their first claim, so you choose which one to chase.
2. **You get one claim per order.** What counts is what is true when you send it. Afterwards your people are free again, but one colony never counts for two orders.
3. **The first valid claim** to reach Cradle starts a 10-turn countdown. Cradle also sends the next order at once.
4. **Others can still beat it.** The best claim wins. If two are equal, the earlier one wins.
5. **Better claims earn more:** 1 sealed container for a valid claim, 2 for a good one, 3 for a perfect one. The code comes with the result.
6. **Being first pays at once, and more if you dared to wait.** The first company to claim gets 1 container, even if it loses in the end. If that claim is good or perfect, it gets 1 more for every 8 turns that the order has been open, at most 3 more. This code comes with Cradle's answer to your claim.
7. **You may defend a claim.** Has a rival answered with a better one? Send Cradle more work for [materials](economy.md#prices), and your claim becomes one grade better, at most perfect. It must arrive before the countdown ends. The rival does not answer again.
8. **Everyone flies on.** If nobody claims within 30 turns, the order expires and all three lose Cradle's trust.

**You may refuse an order** that you have not claimed. Cradle likes you less and your crew likes you more: the price is in [trust](trust.md#numbers), and it is [settled](../decisions/settled.md). You cannot claim that order any more, and the others race on.

A campaign uses 6 orders, 2 per zone, so aim for about 15 in the end.

**[Settled](../decisions/settled.md) on 2026-12-25:** the next order comes at the first claim, being first pays, the bonus grows, and the first claim stays first for good. They come from the [campaign simulation](../research/campaign-simulation.md#result-3-claiming-should-open-the-next-order-and-being-first-should-pay) and the [paper test](../builds/01_paper-test/simulated-playtest.md), and they [fit the full game](../research/paper-rules-in-the-campaign.md). **On trial:** defending a claim. See [open](../decisions/open.md).

**Why the bonus grows:** without it, claiming at once was nearly always right, and waiting was never a real question.

## First ten orders

| Order | Valid claim | Good | Perfect | Suits |
|---|---|---|---|---|
| Found a colony | 3 crews on a world with 2 flaws or fewer | 1 flaw | No flaws | Halden |
| Build big | A hull of the ordered size: 14 hexes in the Near zone | 15 | 16 | Halden |
| Satellite chain | 1 satellite in this zone | More satellites | Not set | Halden |
| Settle a heavy world | 3 crews on a high-gravity world | 4 crews | 6 crews | Ostara |
| Grow | 1,200 people aboard | 1,300 | 1,400 | Ostara |
| Study the microbes | 1 crew stays 3 turns on a living world | Fewer deaths | Not set | Ostara |
| Read the ruins | 1 alien find decoded | More finds | Not set | Quorum |
| Survey | 3 planets fully probed | More planets | Not set | Quorum |
| Take the shortcut | Fly past a black hole | Less hull damage | Not set | Quorum |
| Stay quiet | No broadcasts for 8 turns | More quiet turns | Not set | Anyone |

- **"Grow" above 1,200 needs a third homes module,** because the [homes at launch](city-ship.md) are full. So a better claim costs materials and turns.
- **Where the grades come from:** "Build big" and "Grow" from [the mechanics check](../research/mechanics-check.md), the two colony orders from the paper test. Flaws count only if you have not fixed them.

**Test for a new order:** it must create a choice, not a shopping list.

## Rewards: supplies, not money

There is no money. There is nobody out there to buy from, and supplies do the same job.

- **Sealed containers** have been on your ship since launch. Winning an order makes Cradle send an **unlock code**, which arrives after the normal message delay.
- **Inside:** [12 units](economy.md) of food, energy or materials, a star map of the next planets, or extra votes for the next law. All of it is **used up once**. Permanent bonuses would make the winner unstoppable. See [the simulation](../research/balance-simulations.md).
- **You can force a container open.** You get the supplies now, and lose Cradle's trust when it finds out.

## Example: one order

1. **Turn 25, Middle zone.** You placed no satellites, so every message takes 2 turns. An order arrives: "Found a colony."
2. **Turn 28, a stop.** A planet with 2 flaws. It would be a valid claim, but the telescope shows something better ahead. You wait.
3. **Turn 32.** News, 2 turns old: Ostara's claim reached Cradle on turn 30, so the bonus is gone. You do not hear how good that claim is, because you have [no satellites](messages-and-satellites.md). The countdown ends on turn 40.
4. **Turn 34, the next stop.** A planet with 1 flaw. You leave 3 of your 6 crews. Your good claim will reach Cradle on turn 36, in time. Is it good enough?
5. **Turn 40.** Cradle decides, but you will not know until turn 42. Your food runs out on turn 41.

**The choice:** force a container open now and anger Cradle, or go hungry for a turn and trust that you won?

## Touches

[Mechanics](mechanics.md), [messages and satellites](messages-and-satellites.md), [trust](trust.md), [planets and colonies](planets-and-colonies.md), [companies and rivals](companies-and-rivals.md)

## Still missing

The grades marked "Not set", before stage 3.
