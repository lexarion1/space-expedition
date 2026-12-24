---
type: system
title: Messages and satellites
description: The fixed message delay, and how a satellite chain shortens it
status: proposal
chapter: all
stage: 2
---

# Messages and satellites - the delay

Every message has a fixed delay: orders, claims, news and unlock codes. **It is never more than 2 turns.** This part is [settled](../decisions/settled.md).

| | One way | Question and answer | Time left to answer a rival's claim |
|---|---|---|---|
| No satellites | 2 turns | 4 turns | 6 turns |
| With a satellite chain | 1 turn | 2 turns | 8 turns |

The last column follows from the 10-turn countdown in [orders](orders.md). If the countdown changes, it changes too.

- **Place a satellite** at a stop, on an asteroid or a planet. It costs [materials](economy.md), but no people. Build it before you arrive, because it [takes time](economy.md#building-takes-time).
- **The chain works** if there are never two stops in a row without a satellite. Only your last 4 stops count: each needs a satellite, or the stop before it does. So a gap heals after a few stops.
- **You need one antenna** on the ship. It has no levels.
- **Your satellites stay there.** In Chapter 2 you meet them again, and they decide who gets news fast. See [outrun the news](war-outrun-the-news.md).
- **Every message shows how many turns old it is.** See [interface](interface.md).

## Touches

[Orders](orders.md), [economy](economy.md), [companies and rivals](companies-and-rivals.md), [outrun the news](war-outrun-the-news.md)

## Known problem

In the [campaign simulation](../research/campaign-simulation.md#result-4-satellites-give-very-little-in-chapter-1), one gap switched the chain off for good, and satellites gave very little. Now only the last 4 stops count, and a satellite is cheaper. The gain is still small, so this stays [open](../decisions/open.md) until people have played it.
