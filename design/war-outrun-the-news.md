---
type: system
title: "War: outrun the news"
description: "The key mechanic of Chapter 2: Cradle reacts only when a message reaches it"
status: proposal
chapter: 2
stage: 4
---

# War: outrun the news - the key mechanic

1. When you attack or are seen, **a message leaves for Cradle**. You see it travelling on the map.
2. Until it arrives, **Cradle acts as if nothing happened**.
3. Its answer needs the same time to come back.

| Your satellites | Cradle reacts after | Your own news |
|---|---|---|
| Switched on | 2 turns | Fast, 1 turn old |
| Switched off | 4 turns | Slow, 2 turns old |

**Near Cradle** its own relay stations do the work, so it always reacts after 2 turns there, until you destroy them. The war gets harder by itself as you come closer.

## The signal as a weapon

- **Strike several targets** before the first message lands.
- **Jam** a relay station so that the message never arrives.
- **Send one fake order per zone** to move an enemy fleet away. Needs Signal [tech](tech-and-scientists.md).

**Do not wait too long:** Cradle builds a new fleet every 5 turns.

**But at first it does not believe the news.** For each point of [Cradle's trust](trust.md) you had left when the last order came, no new fleet comes for 2 turns. With 6 points that is 12 turns, so the first one comes on turn 15 of the war.

## Example: one strike

1. **Turn 75, Middle zone.** You switch off your own satellites. From now on, news needs 2 turns.
2. **Turn 76.** You destroy a patrol. The message will reach Cradle on turn 78, and its answer comes back on turn 80.
3. **You have 4 turns.** Two targets are in reach: a supply depot, or the colony where the hunter repairs.
4. **Turn 78.** You take the colony. But your own news is slow too, so you do not know where the hunter is now.
5. **Turn 80.** Cradle's fleet reaches the place where you were four turns ago.

## Known problem

In the [war simulation](../research/balance-simulations.md), switching satellites off changed almost nothing. On a real map it must give a clear advantage, or the choice is empty. Stage 4 has to answer this. The [campaign simulation](../research/campaign-simulation.md#result-5-late-news-still-does-not-help-in-the-war) has a map and found the same, but its players never plan two strikes at once. The [war rhythm check](../research/war-rhythm-check.md#result-3-late-news-still-does-nothing-in-the-war) tried one more rule: units that have not heard yet ignore you and are easy to surprise. Nobody won more with it, so it is not in the design.

## Touches

[Messages and satellites](messages-and-satellites.md), [war: fights](war-fights.md), [taking Cradle](war-taking-cradle.md), [enemy AI](enemy-ai.md), [trust](trust.md)
