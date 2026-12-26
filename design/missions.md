---
type: system
title: Missions
description: What Earth's office asks for and pays in advance, what you owe, and how you fill a container again and send it home
status: proposal
chapter: 1
stage: 3
---

# Missions - Earth pays first

Earth has two voices. **The office** gives missions and pays for them before you start. **The class** needs [deliveries](the-need.md#what-a-colony-sends) and pays nothing. The player decides whom to work for, and who pays if it goes wrong.

**What is chosen:** you are the only company, and Earth gives the tasks, pays first and expects results. That is [settled](../decisions/settled.md). Everything else below is a proposal, and nobody has played it. It takes the place of the race in [orders](orders.md), which is still what the playable game does.

## A mission

1. **Two missions always wait for you.** You can work on one at a time. You may also take none, and that costs nothing.
2. **You take one, and say what you will need:** food, energy or materials. Your yes flies to Earth, and a code comes back that opens one [sealed container](economy.md#prices). That takes as long as a [question and its answer](messages-and-satellites.md). So ask for what you will need then, not for what you lack today.
3. **You do the work, and send a claim** on any turn. There is no date. But the next pay only comes with the next mission.
4. **The claim says how well you did it.** What is true on that turn counts:

| Your claim | What Earth pays |
|---|---|
| Enough | Nothing more. The advance is yours |
| Good | 1 more container |
| Great | 2 more containers |

5. **On the same turn you may take the next one.** No mission comes twice in the same zone.

## The eight missions

Each one costs you something else. That is the test for a new one: if it asks for something you want anyway, Earth pays you for nothing.

| Mission | Enough | Good | Great | What it costs |
|---|---|---|---|---|
| Let us hear you | You placed 2 satellites since you took it | 3 | 4 | Materials |
| Measure the worlds | At 2 stops you take 1 load less, because the boats are out | 3 stops | 4 stops | Supplies |
| Can people live there? | You leave 3 crews on a world with high gravity | 4 crews | 6 crews | Crews. Some of them die, because tech can't fix gravity |
| Samples | Your [medics](teams.md) collect them on a world where the trip is safe | Risky | Dangerous | The medics are away for 2 stops, and an officer may get hurt |
| Raise our flag | 1 strong colony signs that it belongs to Earth | 2 | 3 | Nothing today. If you ever break with Earth, these colonies stay with Earth |
| Names | You tell Earth who speaks against it aboard | Their friends too | Everybody who listened | 1, 2 or 3 of your crew's [trust](trust.md) |
| Read the ruin | Not set | Not set | Not set | Not set |
| Take the shortcut | Not set | Not set | Not set | The hull |

- **"Names" comes only from the Middle zone on,** when many people aboard were born on the ship.
- **A colony counts for one mission.** It can still send its delivery to the class.
- **From the ten old orders,** "Found a colony" is the delivery now. "Build big" and "Grow" are gone, because you want both anyway. "Stay quiet" is gone, because nobody else is listening.

## What you owe

A **debt** is one container that Earth paid for and got nothing back.

| You | What happens now |
|---|---|
| Force a container open | You have it at once, without a code |
| Give up a mission | You keep the advance, and your crew likes it: 1 more trust, but never above 5 |
| End the chapter with a mission open | Nothing yet |

Each of these leaves 1 debt.

- **With 2 debts Earth stops.** It sends no mission and no code, and you can't force a container either.
- **You can pay a debt back** at a stop, with one full container of any store.
- **What you never pay, your colonies pay.** When Chapter 1 ends, Earth calls in each debt from one of them. The screen names that colony as soon as you owe: "If you don't pay this back, Corvane will." It is the strong colony you left first, then the next one.

## An empty container goes home

**An opened container can be filled again.** At each stop you may fill one and send it off. Then you say for whom:

| For | What you put in | What it does |
|---|---|---|
| The class | As much as a container holds, of what Earth is short of: food for food, energy for medicine, materials for room to live | 1 [step](the-need.md#the-steps) off, when it reaches Earth |
| The office | The same amount of any store | 1 debt less |

- **You need an empty one.** At launch all of them are sealed. So who works for the office can also help the class.
- **One for each stop** only holds the line, because each flight adds a step. To get ahead, Earth needs your colonies.

This is where the three sides meet: your ship is hungry, the new colony needs time, and the class can't wait. You can hurry the colony, lose a child, or pay it from your own stores.

## Two questions with one answer each

- **May you lie to Earth?** No. A claim is always true. The promise you can't keep is the advance for a mission that you can't finish.
- **What is Earth's trust for?** Nothing any more, so it goes. The need shows how Earth is, and your debts show what it thinks of you.

## Which answer is right, and when

| Question | The first is right when | The second is right when |
|---|---|---|
| Claim "enough" now, or wait? | An easy mission is waiting, or you need supplies soon | The next world fits this mission, and your stores are full |
| Fill the empty container, or keep the supplies? | A child would be lost on the next flight | The void is ahead, or a colony is nearly ready |
| Force one open, or go hungry? | It is the third hungry turn | You owe one already, and your best colony would pay |
| Raise the flag, or not? | You will stay loyal | You will not |

## Example

1. **Turn 28, a stop in the Middle zone.** You have no satellites. "Raise our flag" and "Can people live there?" are waiting. You take the second one and ask for food, because the hold will be empty around turn 32.
2. **Turn 32.** The code arrives. You have 12 more food, and one empty container.
3. **Turn 33, the next stop.** The world has high gravity and no other flaw. 3 crews would be enough, 4 would be good. You leave 4, and 3 of them live. You claim "good" and ask for materials.
4. **Earth is hungry.** If you fly on, it is starving, and one chair will be empty. You could put 12 food into the empty container. But you harvested little, and the next flight takes 6 turns.
5. **You send it,** and on turn 37 the food runs out. The code for the materials arrives on the same turn, and it is the wrong help. You force a container open. The screen says: "If you don't pay this back, Corvane will."

## Touches

[Orders](orders.md), [the need at home](the-need.md), [economy](economy.md), [trust](trust.md), [messages and satellites](messages-and-satellites.md), [teams](teams.md), [planets and colonies](planets-and-colonies.md), [mutiny](mutiny.md), [voices](voices.md), [city-ship](city-ship.md)

## Not tested yet

A [rough check](../.scratch/game-design/research/missions-rough-check.py) put the missions into the economy simulation of Chapter 1, without the ruin and the shortcut, and without officers who get hurt.

- **The pay is right.** 14% to 17% of all supplies come from containers. The [target](economy.md#what-healthy-looks-like) is 10% to 25%. With two missions at once it would be about 26%.
- **"Enough now" and "wait for great" bring the same in the end.** So the situation decides.
- **Sending containers home helps a lot.** Planners lose about 17 children instead of 22. The one who founds the most colonies loses 7 instead of 15. So the need is hard, and no longer hopeless.
- **It has a price.** That same player goes hungry in more than 1 of 3 campaigns. Without sending anything it is 1 in 8.
- **Newcomers who send food away while they are hungry** get into trouble: about 1 in 3 has [the talk](mutiny.md#the-talk) with the crew. About 3 in 100 lose the ship.
- **"Room to live" is the hardest need for the ship,** because it takes the materials for farms.

## Still missing

- What the ruin and the shortcut ask for.
- What exactly a colony pays when Earth calls in a debt, and what it thinks of you then.
- Whether a container can also hold ready-made tech from the company's scientists.
