---
type: system
title: City-ship
description: The hull, the modules and what each one makes and uses, and the people aboard
status: in-build
chapter: all
stage: 2
---

# City-ship - one city, one hull

**Hull:** a hex grid that can grow to about 24 hexes. What stands next to what matters: see [neighbours](#neighbours). Lost hexes leave a visible hole.

**People:** you start with 1,000, shown as crews of 100. With enough food and homes, new crews grow up.

**Generations:** each year more people are ship-born. They care less about Cradle, and more about having a home. By the last order, they are the majority.

## Modules

One module fills one hex. **One crew runs one working module.** A working module without a crew makes nothing and uses no energy. What a module costs is in [economy](economy.md), and so is the rule that [the ship makes one building at a time](economy.md#building-takes-time).

**You may move crews on any turn, but a crew makes nothing on its first turn in a new job.** So staff the workshop a turn before you build. This is [settled](../decisions/settled.md).

| Module | Gives each turn | Energy it uses | Crew |
|---|---|---|---|
| Homes | Room for 6 crews | 1 | none |
| Farm | 3 food | 1 | 1 |
| Reactor | 3 energy | none | 1 |
| Workshop | Building and repairs cost 2 less | 1 | 1 |
| Lab | 2 knowledge | 1 | 1 |
| Antenna | Messages | 1 | none |
| Telescope | A look at the next planets. Without it you see only those [traits](star-map.md) that are sure before you choose a route | 1 | none |
| Shield | Half the hull damage, rounded up | 1 | none |

**Every kind of room but the shield can get better, twice:** see [improvements](tech-and-scientists.md#improvements). Then all rooms of that kind change, and you see it on the ship.

In Chapter 2 some modules become weapons: see [war: fights](war-fights.md).

## Neighbours

**Loud** modules are the reactor and the workshop, and in the war the cannon and the drone bay.

| Where a module stands | What it changes |
|---|---|
| Homes next to a loud module | Room for 1 crew less, for each loud neighbour. Nobody wants to sleep there |
| A working lab next to the antenna | Every probe brings 2 times the knowledge |
| Anything on the edge | [Meteors](crises.md) and enemies hit the side that faces them |
| Anything next to a reactor | It may break when the [reactor fails](crises.md). An empty hex there is a firebreak |

- **A module never moves.** To correct a mistake, you change it for [the price of a new one](economy.md).
- **The game shows the beds and the bonus before you build,** on every hex you point at.
- **At launch no module has a bad neighbour.** The mistakes are the player's own.
- **Neighbours never change food or energy.** One unit more from each farm or reactor and [the ship feeds itself](../research/economy-simulation.md#which-numbers-are-fragile).
- **In the war this bites.** Each cannon is loud, so a weapon next to homes costs beds too.

A random layout of the launch ship loses 2 of its 12 beds, and only 1 in 40 has no fault with homes or lab. A layout without any fault always exists: see the [systems check](../research/systems-check.md).

## The ship itself

| What | Number | Note |
|---|---|---|
| Hull at launch | 12 hexes | 10 are filled: 2 homes, 2 farms, 2 reactors, and 1 each of workshop, lab, antenna and telescope |
| Crews at launch | 10 | 6 have a module to run, 4 do not |
| New crew | Every 6 turns | Only with food in the hold and a free place in the homes |
| Engines | 1 energy per 4 hexes | Each turn, rounded up. A bigger ship burns more |
| Hold | 5 units per hex | Shared by food, energy and materials: see [economy](economy.md) |

## The ship at launch

Six hexes in a row from back to front, and three on each side. Everything loud is at the back, so nobody loses a bed.

```
              Workshop   Farm     Antenna
back   Reactor   Reactor   Farm    Lab    Homes   Homes   front
              (empty)   (empty)   Telescope
```

The program reads this table. The first number counts along the ship, the second across it. A hex touches the ones where both numbers differ by at most 1 and their sum does too.

| Hex | Module |
|---|---|
| 0, 0 | Reactor |
| 1, 0 | Reactor |
| 2, 0 | Farm |
| 3, 0 | Lab |
| 4, 0 | Homes |
| 5, 0 | Homes |
| 2, -1 | Workshop |
| 3, -1 | Farm |
| 4, -1 | Antenna |
| 1, 1 | Empty |
| 2, 1 | Empty |
| 3, 1 | Telescope |

- **The two empty hexes are not equal.** The one at 1, 1 touches a reactor, so homes there lose a bed. At 2, 1 they do not, until something loud stands next to them.
- **New hexes at the front** are quiet, but a reactor there costs beds at once.

## Touches

[Economy](economy.md), [focus cards](focus-cards.md), [trust](trust.md), [tech and scientists](tech-and-scientists.md), [threats](threats.md), [crises](crises.md), [war: fights](war-fights.md)
