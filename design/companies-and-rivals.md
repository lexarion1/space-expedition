---
type: system
title: Companies and rivals
description: The three companies, how rivals act on old news, and which one hunts you later
status: in-build
chapter: all
stage: 2
---

# Companies and rivals - three ways to bend a contract

**Out of date since 2026-12-26:** there are no rival companies and no war of conquest any more, and home is Earth: see [settled](../decisions/settled.md). This file stays until Chapter 2 has a new design, because the simulations of the whole game read it.

You play one company, and the other two are your rivals. Cradle's contract asks for **living people** on a **habitable** world under a **captain**. Each company bends one word.

| Company | Direction | Word it bends | Price |
|---|---|---|---|
| Halden Works, engineers | Asteroid belts: rich in materials, few planets | "Habitable": domes count, so bad air is never a flaw | Each colony costs extra: 3 more materials when it calls for help, on top of the [normal price](economy.md) |
| Ostara Life, biologists | Young stars: many planets, many dangers | "People": settlers can be changed to ignore one flaw, even gravity | Your crew's trust drops |
| Quorum, run by an AI | Ancient ruins | "Captain": the AI commands and gives one extra action per turn. What that means is [open](../decisions/open.md) | It refuses orders that would kill people |

Halden Works is playable first: this is [settled](../decisions/settled.md). The names and the number of companies are [open](../decisions/open.md).

## Rivals in Chapter 1

- **You do not meet them yet.** They fly in other directions, and you only hear about them.
- **Each rival is a few numbers:** its zone, crews, hull, tech, trust and patience.
- **You see their last known position,** and how many turns old that news is.
- **You can influence them.** Once per stop you may broadcast a report, true or false. Rivals hurry or wait because of it. They remember lies, and that decides who hunts you in Chapter 2. (Lies are still [open](../decisions/open.md).)

### How a rival decides

One rule and one number, so that a player can learn each rival's habit.

1. **At each of its own stops,** a rival looks at the best claim it could send, and compares it with its standard.
2. **Its standard starts at perfect.** It drops one grade, to good and then to valid, each time its patience runs out.
3. **When it hears of someone else's claim,** it takes good or better. At its last stop in time, it takes anything valid.
4. **It hears everything as late as you do.** So for a few turns it acts on a race that has already changed.
5. **A broadcast moves its standard one grade,** down if it now hurries, up if it now waits.
6. **Its patience is a habit, not a clock.** For each order it is shorter or longer by up to 2 turns, and nobody tells you which. So you know that Ostara hurries, but never that you are safe until turn 34.

| Company as a rival | Patience | Habit to learn |
|---|---|---|
| Ostara Life | 4 turns | Hurries, and claims early with less |
| Halden Works | 6 turns | In between |
| Quorum | 8 turns | Waits for a perfect world |

### How a rival grows

It starts like you, with the same [crews and hull](city-ship.md). After that it follows two clocks, and pays for its colonies with people, like you.

| Company as a rival | New crew every | Room for | New hull hex every |
|---|---|---|---|
| Ostara Life | 5 turns | 14 crews | 9 turns |
| Halden Works | 7 turns | 12 crews | 6 turns |
| Quorum | 7 turns | 12 crews | 7 turns |

- **A colony costs it 3 crews,** and more on a heavy world if it wants a better claim. It keeps at least 6 crews aboard.
- **News of a rival shows its crews and hull,** as old as the news. The clocks are steady: every 5 turns means turns 5, 10, 15 and so on. So you can count what it has today.

**Example:** turn 32. You read that Ostara claimed "Found a colony". It sent that on turn 28, with 8 crews left aboard. Its new crews come on turns 30, 35, 40 and 45, and "Grow" needs 12. So Ostara cannot claim "Grow" before turn 45, and you have time to wait for a better claim.

In [a rough check](../research/mechanics-check.md) with the poor worlds of the Near zone, a patience of 4 gave a first claim after about 8 turns, and 8 after about 11.

**Rule 6 is on trial since 2026-12-25.** In the [paper test](../builds/01_paper-test/simulated-playtest.md) every rule that let players work out when the rival would come made waiting free, and they found it each time.

**Watch for:** rivals that feel like a hidden timer. Broadcasts must visibly change what they do.

## Rivals in Chapter 2

- **The rival you deceived or beat most often hunts you.** Its ship is as strong as yours.
- **The other one may join you** if you never lied to it. It then counts as one of your squadrons.

## When each part is built

One rival in stage 2, two rivals in stage 3, the other two companies as playable in stage 7. See the [roadmap](../builds/roadmap.md).

## Touches

[Mechanics](mechanics.md), [orders](orders.md), [planets and colonies](planets-and-colonies.md), [war: fights](war-fights.md), [economy](economy.md), [laws and secret orders](laws-and-secret-orders.md)

## Still missing

How fast a rival places satellites, probes planets and decodes ruins. Stage 3 needs it, for the orders about them.
