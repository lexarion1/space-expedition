---
type: system
title: "War: allies, weapons and fights"
description: Which colonies join you, how the ship is armed, and how a fight on the map is resolved
status: proposal
chapter: 2
stage: 4
---

# War: allies, weapons and fights

Fights are resolved on the map as in Civilization. This is [settled](../decisions/settled.md). Every number here is a starting point for tests.

## Which colonies join you?

| How you left it | What it does now |
|---|---|
| Strong, and you answered its calls | **Joins you.** It repairs the ship, can raise a squadron, and sends [convoys](economy.md#chapter-2-and-the-finale) after you |
| Strong, but you ignored it | **Stays neutral.** It asks for supplies before it helps |
| Struggling or abandoned | **Stays loyal to Cradle.** Enemy units repair there. Taking it by force costs your crew's trust |

## Arming the ship

Hull space is limited, so every weapon replaces something your people need. Changing a module takes materials and time. Prices are in [economy](economy.md), and so is the limit of [one building and one unit at a time](economy.md#building-takes-time).

| War module | Made from | Gives you | You lose |
|---|---|---|---|
| Cannon | Any module | +5 strength | Energy every turn, and what stood there |
| Drone bay | Workshop | Raise [a few squadrons](economy.md#chapter-2-and-the-finale) without a colony. Each later one costs more people | Cheap building and repairs |
| Jammer | Antenna | Stops enemy messages within 2 hexes | You cannot send messages either |
| Barracks | Homes | Crews that can land and claim | Your crew's trust |
| Shield | Shield | Softer damage, already useful in Chapter 1 | Nothing new |

## Fights

- **One unit per hex.** You have the city-ship and **at most 4 squadrons**.
- **Every unit moves up to 3 hexes a turn:** the city-ship, your squadrons and Cradle's units.
- **A squadron costs 1 crew.** If it is destroyed, 100 people die.
- **To attack,** move next to an enemy. The game shows the expected damage for both sides, then resolves the attack at once. There is no separate battle screen.
- **Units have 100 health,** so most fights take 2 to 4 turns. You can retreat, bring help or repair.
- **A destroyed enemy unit leaves [salvage](economy.md#chapter-2-and-the-finale)** for whoever is next to it. **On trial,** like the convoys: see [open](../decisions/open.md).
- **The ship's health is its hull.** Every 10 health lost breaks a real module on the side facing the enemy.
- **Repairs are fast:** pay for the broken modules, and they [work again next turn](economy.md#building-takes-time). Whether that is allowed during a fight is [open](../decisions/open.md).

| Your strength compared to the enemy | You deal | You take | Attacks needed |
|---|---|---|---|
| 10 weaker | 20 | 45 | You lose |
| Equal | 30 | 30 | About 4, and nobody is safe |
| 10 stronger | 45 | 20 | About 3 |
| 20 stronger | 67 | 13 | About 2 |

*Import note: all four rows fit one formula, damage = 30 × e^(0.04 × strength difference), rounded. The brief gives only the table.*

| Unit | Strength to start testing with |
|---|---|
| Your city-ship | 40, plus 5 for each cannon |
| Your squadron | 50 |
| Cradle's units | 45 in the Far zone, 48 in the Middle, 51 in the Near |

**Already on the map when the war starts:** 1 of Cradle's units in the Far zone, 2 in the Middle and 2 in the Near. The [hunter](companies-and-rivals.md#rivals-in-chapter-2) and the [new fleets](war-outrun-the-news.md#the-signal-as-a-weapon) come on top of these.

## An easier war

At the start of a campaign, the player may choose an easier war. This is [settled](../decisions/settled.md). The numbers are a proposal: 1 of Cradle's units waits in each zone, and [Cradle itself is weaker](war-taking-cradle.md).

- **It is an open choice.** The game never makes the war easier or harder by itself.
- **Nothing is held back:** the same endings and the same unlocks.

## Position matters

- **Asteroids:** +5 strength for the defender, slower movement.
- **Nebula:** units inside are hidden until you are next to them.
- **Next to a friendly colony:** +5 strength, and 10 health repaired per turn.
- **Two of your units next to the same enemy:** +5 strength.

## Known problems

From the [war simulation](../research/balance-simulations.md): the jump from 2 to 3 squadrons decides the war. A player with too few colonies needs a way to recover, such as winning over a neutral one.

From the [campaign simulation](../research/campaign-simulation.md): with a squadron at 45 and [Cradle](war-taking-cradle.md) at 70, nobody could take Cradle, and supplies could replace every friend. The numbers here and in [economy](economy.md) now answer both. Whether the two strengths are right is still [open](../decisions/open.md). If you change how many units wait on the map or how far they move, tune the strengths again: these two change the war most.

## Touches

[Planets and colonies](planets-and-colonies.md), [city-ship](city-ship.md), [economy](economy.md), [outrun the news](war-outrun-the-news.md), [taking Cradle](war-taking-cradle.md)
