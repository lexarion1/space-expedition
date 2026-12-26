---
type: system
title: Economy
description: What each resource is for, what everything costs, and what a healthy economy looks like
status: in-build
chapter: all
stage: 2
---

# Economy - what flows in, what flows out

The player decides what to carry, what to build and whom to leave behind. There is no money, no shop and no trading: see [pillars](../_shared/pillars.md). **Crews are the scarcest thing in the game.** Everything else exists to make the choice about them harder.

## One question per resource

**There are four resources: food, energy, materials and knowledge.** Only the first three are stored on the ship. Crews and the two kinds of trust are not resources, but you spend them too, so they are in the same table.

If a resource stops asking its question, cut it or merge it.

| Resource | The question it asks | Comes in | Goes out |
|---|---|---|---|
| Crews | Work here, or stay behind? | Births | Colonies, mines, squadrons, deaths |
| Food | How many people can I keep aboard? | Farms, stops | 1 per crew each turn, colony calls |
| Energy | How big can my ship be? | Reactors, stops | Modules, engines, colony calls. In the war: cannons |
| Materials | Build now, or save? | Stops, mines, letters. In the war: salvage, convoys | Modules, hull, repairs, satellites, colony calls, defending a claim. In the war: weapons |
| Knowledge | Which room gets better first? | Labs | [Improvements](tech-and-scientists.md#improvements). It has no weight and takes no room in the hold. The probes, ruins and tech levels of the full game come later |
| [Trust](trust.md), two kinds | Whom do I disappoint? | Orders won, promises kept | Forced containers, hunger, broken promises |

## Rules

1. **Few loads, three wishes.** A stop gives a fixed number of loads, so every load of food is a load of materials you leave behind. All three share one hold, and what does not fit is lost.
2. **The worse the world, the more you load.** Good worlds are for settling, bad worlds are for harvesting. You choose what each load is.
3. **A new hull hex costs as many materials as the hull has hexes.** The price rises by itself, so hardly anybody meets the limit of the [hull](city-ship.md).
4. **An idle crew still eats.** Build it a workplace, or leave it somewhere.
5. **Leaving people is free.** It must stay free: it is how a hungry ship saves itself. See [the simulation](../research/economy-simulation.md).
6. **Every strong colony calls for help once,** 6 to 14 turns after you leave it. You pay in any one resource. Each call costs more than the last, so you cannot keep every promise. An answered call decides [who joins you](war-fights.md). Halden pays [extra](companies-and-rivals.md) here, not when it leaves people.
7. **Short of energy:** you switch off one module for each missing unit. You choose which.
8. **Short of food:** your crew's trust drops by 1 each turn, and people die if it lasts.

## Prices

One price to remember: **12 materials is one module, and one container is worth the same.**

| What | Price or size | Note |
|---|---|---|
| Any module | 12 materials | One price for all, so the choice is which, not what is cheap |
| Satellite | 4 materials | A third of a module, like a repair |
| Repair one broken hex | 4 materials | A third of a module |
| Loads at a stop | 3 | On a perfect world |
| Loads for each flaw | 1 more | Fixed or not |
| One load | 5 units | Food, energy or materials |
| Mine | 12 materials | For 1 crew left behind. The crew does not come back |
| One sealed container | 12 units | Takes no room until you open it |
| Force one open | 2 of Cradle's trust | The same as in the paper test. In the new design it is a debt: see [missions](missions.md#what-you-owe) |
| Defend a claim | 8 materials | Your claim becomes one grade better: see [orders](orders.md) |
| Each later defence | 4 more than the last | Whichever order it is for |
| First colony call | 10 units | |
| Each later call | 3 more than the last | |
| Good letters | 2 from each strong colony | Each offers 1 load. See [planets and colonies](planets-and-colonies.md#letters) |
| Food for a team | 5 units for each flight it is away | Paid when it leaves, and the void counts as two flights. See [teams](teams.md) |
| Better farms | 1 more food per farm | From Life tech |
| Probe a planet | 3 knowledge | |
| Tech level | 15 knowledge × the level | 150 for a whole branch |
| Hunger kills | 1 crew each turn, from hungry turn 3 in a row | |
| Food at launch | 15 | |
| Energy at launch | 15 | |
| Materials at launch | 12 | One module, so turn 1 starts with a choice |

**Discounts add up, but nothing ever costs less than 2.** Satellites and squadrons get no discount. Without this rule a workshop with better tools could make a repair free.

## Building takes time

**The ship makes one building and one unit at a time.** A unit is something that leaves the ship: a satellite, later a squadron. **Repairs are fast:** they need no slot, and every broken hex you pay for works again next turn. This is [settled](../decisions/settled.md). The turns below are a proposal.

| Job | Turns | Slot |
|---|---|---|
| Build or change a module | 2 | Building |
| Add a hull hex | 1 | Building |
| Build a satellite | 1 | Unit |
| Raise a squadron | 2 | Unit. Only for a drone bay: a colony raises its own |
| Repair broken hexes | 1 | None. All at once, if you can pay |

- **Start a job on any turn, and pay when it starts.** A module started on turn 10 is ready on turn 12. If it needs a crew, somebody without work starts there on that turn, and it makes something from turn 13 on.
- **A module on a full hull needs the hull hex first,** so it keeps the building slot for both jobs.
- **Stage 2 has no units,** so there it is simply one building at a time.

## Chapter 2 and the finale

The same resources, with new uses. **These prices are a first guess. Only the two targets about 3 squadrons, below, touch them.**

| What | Price or size | Note |
|---|---|---|
| Change a module | 12 materials | The same as a new one |
| Cannon in use | 2 energy each turn | |
| Squadron from a colony | Free | The colony gives its own crew |
| Squadron from a drone bay | 12 materials | And 1 of your crews. It must stay the expensive way: colonies decide the war |
| Each later one from the drone bay | 1 more crew than the last | So the third costs 3 crews. A ship full of people can fight without friends, but it pays in people |
| Squadrons from the drone bay | 3 at most | In the whole war, lost ones included. So supplies cannot replace every friend |
| Salvage | 2 loads | From every enemy unit you destroy. A fight feeds the ship, so near Cradle, where no stop is left, you do not starve |
| Convoy | 1 load every 8 turns | From each colony that joined you, for the rest of the war |
| Neutral colony | 40 units | To win over one whose call you ignored. This is the way back for a player with few friends |
| Colony that joined you | Gives 20 units | Once, when you return |

**In the finale** the last stores have one more use: a better offer to a colony that wants to leave. See [first contact](first-contact.md).

## What healthy looks like

`python3 -I _tools/economy.py` plays Chapter 1 with the numbers above and checks these targets, except the last. That one needs the war: `python3 -I _tools/campaign_tables.py target`.

| Check | Target | Why |
|---|---|---|
| Planners who lose the ship | At most 5% | Planning must be enough |
| Newcomers who lose the ship | At most 15% | A first run should reach the last order |
| Newcomers who go hungry | At least 25% | Scarcity must be felt |
| Stops with nothing worth building | At most 20% | More means materials are dead weight |
| Stops where you can afford nothing | At most 35% | More means the player only watches. Paying for a repair counts as affording something |
| Supplies that come from containers | 10% to 25% | Less, and orders do not matter. More, and winners run away |
| Colony calls a Settler can answer | 50% to 85% | You must have to break some promise |
| Play styles that are best at something | At least 3 | No obvious best way to play |
| Food and energy per turn in the Far zone | At most 0 | The ship must never feed itself for free |
| With 2 friends, can field 3 squadrons | At least 80% | The war needs 3: see [the war simulation](../research/balance-simulations.md) |
| With no friends, wins the war | 15% to 50% | A way back, but a hard one |

**From the first build on, write a log line every turn:** turn, food, energy, materials, crews, hull, what was bought, what was wanted but too expensive. Then compare real players with the table.

## On trial in stage 2

Both are [settled](../decisions/settled.md) for the first build only. The turn log answers them.

- **Food and energy as two resources.** Merge them into supplies if players never choose between them.
- **The limit on the hold.** Cut it if players rarely fill it, or do not care when they do.

## Touches

[City-ship](city-ship.md), [missions](missions.md), [teams](teams.md), [orders](orders.md), [planets and colonies](planets-and-colonies.md), [tech and scientists](tech-and-scientists.md), [focus cards](focus-cards.md), [star map](star-map.md), [messages and satellites](messages-and-satellites.md), [companies and rivals](companies-and-rivals.md), [trust](trust.md), [crises](crises.md), [war: fights](war-fights.md)

## Not tested yet

What the [economy simulation](../research/economy-simulation.md) left out, and whether any of these choices are fun.
