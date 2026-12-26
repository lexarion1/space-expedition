---
type: system
title: Messages and satellites
description: The fixed message delay, how a satellite chain shortens it, and why a first campaign starts with fast messages
status: in-build
chapter: all
stage: 2
---

# Messages and satellites - the delay

Every message has a fixed delay: orders, claims, news and unlock codes. **It is never more than 2 turns.** This part is [settled](../decisions/settled.md). Only [your first campaign](#your-first-campaign) starts with faster messages.

| | One way | Question and answer | Time left to answer a rival's claim |
|---|---|---|---|
| No satellites | 2 turns | 4 turns | 6 turns |
| With a satellite chain | 1 turn | 2 turns | 8 turns |

The last column follows from the 10-turn countdown in [orders](orders.md). If the countdown changes, it changes too.

- **Place a satellite** at a stop, on an asteroid or a planet. It costs [materials](economy.md), but no people. Build it before you arrive, because it [takes time](economy.md#building-takes-time).
- **The chain works** if there are never two stops in a row without a satellite. Only your last 4 stops count: each needs a satellite, or the stop before it does. So a gap heals after a few stops.
- **A working chain also tells you how good a rival's claim is.** Cradle reads you its file. Without a chain, the news says only who claimed what. So a chain tells you which claims are worth [defending](orders.md), and which are lost.
- **It makes [teams](teams.md#what-can-go-wrong) safer.** Younger news from a colony means less danger for the people you send there.
- **You need one antenna** on the ship. [Improvements](tech-and-scientists.md) make it better.
- **Your satellites stay there.** In Chapter 2 you meet them again, and they decide who gets news fast. See [outrun the news](war-outrun-the-news.md).
- **Every message shows how many turns old it is.** See [interface](interface.md).

## Your first campaign

**In your first campaign messages start fast, and slow down as the ship flies away.** This is [settled](../decisions/settled.md). So a new player learns first what Earth needs, and the delay second. The steps and the rest of this section are a proposal, and nobody has played them:

1. **Until you reach stop 4,** messages arrive at once. That is about turn 16.
2. **From stop 4 on,** they take 1 turn.
3. **From stop 5 on,** the table above counts: 2 turns, or 1 with a satellite chain.

- **Cradle announces each step** in one message, for example: "From here on, our words need a turn to reach you."
- **Satellites get their reason at the right moment.** If you build a chain in the Near zone, messages do not get slower again at stop 5.
- **Why stop 4?** In the [simulation](../research/first-campaign-check.md) more than 8 in 10 new players have heard a rival's claim by then. At stop 3 it is only half of them.
- **You may switch it off** at the start of the campaign. Every later campaign has the full delay from turn 1.

## Touches

[Orders](orders.md), [economy](economy.md), [companies and rivals](companies-and-rivals.md), [outrun the news](war-outrun-the-news.md)

## Known problem

In the [campaign simulation](../research/campaign-simulation.md#result-4-satellites-give-very-little-in-chapter-1), one gap switched the chain off for good, and satellites gave very little. Now only the last 4 stops count, and a satellite is cheaper. The gain was still small. **On trial since 2026-12-25:** the chain also tells you how good a rival's claim is. On [paper](../builds/01_paper-test/simulated-playtest.md) that made antennas the favourite tool of the experts. In the [campaign](../research/paper-rules-in-the-campaign.md) players with satellites now win half an order more. See [open](../decisions/open.md).
