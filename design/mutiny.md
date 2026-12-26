---
type: system
title: Mutiny
description: The warnings before a mutiny, the three answers you have, who leaves, and how the ship goes on with half its people
status: proposal
chapter: all
stage: 3
---

# Mutiny - half of them want to get off

When your crew's [trust](trust.md) is gone, half of your people want to leave the ship. The player decides whether to give in, let them go, or keep them by force.

**What is chosen:** a mutiny costs half the crew and not the game. They found a colony of their own, and you meet them again. The game ends early only when nobody is left aboard. That is [settled](../decisions/settled.md). Everything else below is a proposal, and nobody has played it.

## The way there

| Crew's trust | What happens |
|---|---|
| It falls | One line says why: "The children had to wait again." The last three reasons stand next to the bar |
| 3 or less | [Unrest](trust.md#what-each-level-of-your-crews-trust-does): one module stands still, and an officer says what people are angry about |
| 0 | The talk. Nobody leaves yet |

**The talk leaves you time.** They wait until the end of the next flight that you start. So you always choose a route after you heard them, and never lose people in the same turn.

## The talk

| You | What happens now | What it costs later |
|---|---|---|
| **Give your word** | The last thing that cost trust won't happen again. Trust goes to 4, and everybody stays | Your word holds until the end of the chapter. Break it, and they leave after the next flight, without a talk |
| **Let them go** | Half of them get off at the next stop. Trust goes to 6, because those who stay chose you | You go on with half a ship |
| **Bar the doors** | Nobody leaves. One crew dies in the fight, and trust goes to 2 | Next time there is no talk. They leave as enemies, and your colonies hear of it |

- **While the [envoys](teams.md#the-four-kinds) are away, you can't give your word.** There is nobody to carry it.
- **With 3 crews or fewer aboard, nobody leaves.** They need each other. Trust stays at 1.

| This answer is right | When |
|---|---|
| Give your word | You can keep it |
| Let them go | Many mouths, little food, and a good world on one of the two routes |
| Bar the doors | Few crews, and two bad worlds or the void ahead |

## Who leaves, and why

The last thing that cost trust decides it.

| The reason | Who leaves | Their colony |
|---|---|---|
| Children were lost at [home](the-need.md#what-your-crew-feels) | The Earth-born | Sends Earth its delivery as soon as it is ready. You don't have to claim it |
| You hurried a colony | The ship-born | Never sends Earth anything, and Earth can't take it either |
| Hunger, deaths or a call you ignored | Some of both | Sends nothing. They only want to be safe from you |

- **They take half of everything:** half of the crews aboard, rounded down, and half of the food, energy and materials. Officers on their side go with them.
- **They take no part of the ship.** Their homes stay, with dark windows, until new people are born.
- **You choose the world through the route.** It treats them like any colony: 1 crew dies for each [flaw](planets-and-colonies.md) you can't fix. So they may become strong, struggle or die.
- **It isn't your colony.** It doesn't call, you can't claim it, and its fate doesn't change your crew's trust. It writes one letter, from somebody you knew.
- **You meet them again:** in Chapter 2 if they live, and in Chapter 3 perhaps if they don't.

## How the ship goes on

Fewer mouths, calmer people and empty beds help. Too few hands for the posts, half the stores and no crews to spare for new colonies hurt.

- **New people are born as always,** and there is room for them now.
- **Empty posts bring [breakdowns](crises.md).** You see each one coming.
- **It can happen again,** with the same rules and a new talk.

## When nobody is left

The game ends when the last crew has died, or has left the ship.

- **The empty ship.** It flies on with dark windows. Every colony speaks once, as [when the story ends early](last-order-and-endings.md#when-the-war-is-lost). In the last picture a light goes on aboard, and nobody of ours has switched it on.
- **You may get off too.** Leave your last crews on a world, and you stay with them. That is a quiet ending of its own, and the last letter is yours.

## Example

1. **Turn 33, a stop in the Middle zone.** Earth is starving, and one more child is lost. You have 9 crews, and trust falls from 1 to 0.
2. **The talk.** The Earth-born say: "After the next flight we get off, and we will help them ourselves."
3. **Give your word?** Then no child may be lost until the end of the chapter. Earth is starving, and no colony is ready. You could hurry one, but that makes the ship-born angry.
4. **You let them go,** and take the route to the better world.
5. **Turn 38, the next stop.** 4 crews get off with half of the stores. The world has 1 flaw, so 3 of them live, and their colony is strong.
6. **You fly on with 5 crews for 6 posts.** Trust is 6. Three stops later their colony helps Earth, and nobody asked you.

## Touches

[Trust](trust.md), [the need at home](the-need.md), [teams](teams.md), [crises](crises.md), [city-ship](city-ship.md), [last order and endings](last-order-and-endings.md), [planets and colonies](planets-and-colonies.md)

## Not tested yet

A [rough check](../.scratch/game-design/research/mutiny-rough-check.py) put the need and a mutiny into the economy simulation of Chapter 1. It has no teams, no letters, and only the first two answers of the talk.

- **The crew matters now.** A careless newcomer spends more than a quarter of all turns in unrest. Before the need it was 4%.
- **A mutiny stays rare in Chapter 1:** about 1 in 7 newcomers and 1 or 2 in 100 planners. Under the old rule about 1 in 4 newcomers would have lost the ship. With [missions](missions.md#not-tested-yet) the talk comes to about 1 in 3 newcomers, mostly because they send food home while they are hungry.
- **It is not a slow death.** When half of them leave at the fourth or the eighth stop, planners are back at about 10 crews at the end, and newcomers at 7. That is about as many as without a mutiny.
- **They must not take their homes with them.** When they did, up to a quarter of the newcomers lost the ship later: without free beds nobody is born, and sickness keeps coming back.

## Still missing

- Which officers are on which side.
- What your colonies do when they hear that you barred the doors.
- How a mutiny works in Chapter 2, where Earth asks for more.
