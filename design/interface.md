---
type: system
title: Interface
description: "The world fills the window, and panels lie over it that open and close: what each of them shows, and what the player can do there"
status: in-build
chapter: all
stage: 2
---

# Interface - what the player sees at a glance

How a screen is made, from the size of its words to its keys and menus, stands in [interface rules](interface-rules.md). How its pictures look stands in [look and mood](look-and-mood.md). This file says what is on it.

## The world first, and panels over it

**The world fills the whole window, always.** Panels lie over it like the instruments of a ship. **Every panel can be closed, and one key hides all of them.** Then only the world is left. Alexander [asked for this](../decisions/settled.md) on 2026-12-26, with the map of a large strategy game as the example.

- **What you closed stays closed,** in this run and in the next one, until you open it again.
- **The ship and the maps move into the free part.** Close a panel, and they get bigger.
- **Closing a panel never hides a loss.** A warning also stands in the top bar or next to the bright button, and those two stay until you hide everything.

## Rules for every screen

- **The three sides are one look away,** with their numbers and stars: the class at home, the new worlds, your ship. Every offer and every choice shows with small pictures which of them gets something, and which one pays.
- **Say the price before the choice.** How it will be at home when you land stands there before you fly, and so do the crews who would die on a world. This is [settled](../decisions/settled.md) for every system.
- **Every letter shows how many turns old it is.** Old ones look old: the older, the paler, and their age stands next to them in words.
- **Every action answers now and later.** A button says what it costs and what it brings before you press it. The later answer names the decision: see [mechanics](mechanics.md#every-action-answers-twice).

## The home screen in stage 2

| Part | Where | Shows | You can |
|---|---|---|---|
| Top bar | Top, in the middle | Food and energy with the change of this turn and when they end, materials with the price of a new room, the turn and the world, crews and beds, the storage, knowledge with the price of the next improvement | Click a store to see the sum behind it, or to open a sealed container |
| Round buttons | Top left | Menu, how to play, hide everything, and one button for each panel. A lit one is open. One with a dashed edge is open, but there is no room for its panel now. A small number says what is new. If the panel of Earth is closed, a red number on its button says how many children are lost if you fly now | Open and close every panel |
| Earth | Left | A near view of the classroom, with faces and, when a child is lost, an empty chair. Below it one word for how it is now, one for how it will be at your next landing, the steps 0 to 5 as stairs with the children that each one costs, a clock with the turns until it gets worse, and what is on its way. In a low window the picture goes, and the words stay. What Earth takes from a colony is then a hint on the line about the loss | Click the room to see all names |
| Goals | Left, below | The three sides with their stars, and how much the next star needs. In a low window one short row with the numbers and stars | |
| Your people | Left, closed at first | Every colony with its face, its state, and when it is ready. It opens by itself when somebody there needs an answer | Hurry or help them |
| Views | Top right | Your ship, this sun, all suns: see [the maps](#the-maps) | Go nearer or farther away |
| Small map | Right | All suns of this run, your way, where you are, where you can go | Click it to open the big one |
| Letters | Right, below | Three groups that open and close: from your people, from Earth, on your ship. Each says how many are new, and one where something has come on this turn stands first. A letter that was read is not new any more. How far away Earth is | Scroll back to the first one, and click a letter to read it large |
| One line | Below the top bar | Why the flight stopped, or what you see from the window | |
| Your ship | The free part in the middle | Every room from above with the people in it, over the world where you are. A sign over a room that is dark, has no crew, or is being built. A **+** stands where a room fits, and it is pale while you cannot pay for one | Click a + to build, a room to move its crew, change it, or see how it gets better. Zoom in with the wheel, and drag |
| [The ring](#the-ring) | Bottom right | The bright button, and around it what you can do now | Everything of this turn |
| The desk | Bottom, in the middle | What you have opened: a question of this world, a room, a sum. Closed, you see the world | Choose |
| [Better rooms](#better-rooms) | Over the free part | The tree of improvements | Learn one |

## The ring

**The bright button in the middle is always the next step.** At a world it leads through every question that you have not seen yet, until a world is picked. Then it flies, and only an offer without an answer comes first. It never moves. If the choice that comes next is open already, the button is not bright and says where to look: "Pick a world". Before it flies, a line below it names the weightiest thing you would leave undone: a child that will be lost, a room without a crew while one is free, or supplies, a container, a delivery, and that nobody stays. If the panel of Earth is closed, this line first says how many children are lost, and when: at your next landing, if you fly now, when you land, or at the edge. On the last world it says on which turn the edge comes, and it names only what still helps before the edge.

| Around it | Buttons |
|---|---|
| At a world | Always the same five questions: the offer, the supplies, who stays, what goes home, where next. Done ones have a ✓, and a + beside it on "Send" says that nothing more can leave from here, but more help is possible. One with a gold point must be answered, and one that does not exist here is grey |
| In flight | Build, move crews, open a container, ask or help a colony, learn. What is not possible now is grey and says why |

Two small buttons stand below: take back, and end exactly one turn.

## The questions of a world

**An offer** is a few sentences with a picture, two buttons, and one line with the numbers that matter for it now. Each button says what it brings and what it costs, and whom, as things are now: people who would only join a colony of yours bring fewer points, and the button says how many. The cards of the next worlds name their offers in one line.

**Supplies** begin with the buttons, so that they never move. Below them stands what is missing until the turn when you land: "Food runs out on turn 4: take 10 more, enough until turn 6". **"Pack for me"** takes enough food and energy for the flight and for the turn when you land, then what is missing for a container for Earth, and materials with the rest. It says before what it will take, and in which order.

**Leaving people** shows them standing in the landscape before you leave them, and who of them would die is grey. A plus and a minus change how many, and they never move. Below them stands what comes of it: a strong or a struggling colony, how much it can send and when, or that it would be ready too late for Earth, and who is left aboard. At the last sun it also says when the next crew can grow up, or that none does before the edge. It takes two clicks.

**Who gets your container?** One container leaves each world: for Earth, or for a colony that struggles. Next to it stand your people on other worlds, and one of them is open at a time, first the one who can do something. A delivery that is ready has a button that says how many steps it brings, on which turn it arrives, and what it does to them. If Earth cannot store all of it, the button says so before you press it: "only 1 step better, because it can store no more".

**Where next** goes back to the map. Two cards stand side by side with the same lines: the sun and what it does, how long the flight is, what you know of the world, its offer, and how it will be on Earth when you land. What Earth looks for is gold, and if only a hurried delivery can still arrive in time, the line under the cards says so. A click on a world on the map does the same as a click on its card. A way past the [black hole](star-map.md#the-black-hole) says both times: the turns for you, and the turns for everybody else.

**Before you build,** the menu shows the price of each room, what it makes, whether it needs a crew, the energy it uses, and the beds you gain or lose. Below the choices stand the discounts that are in the price already. After you have built, it says when the room is ready, and "Take it back" stands there.

## Better rooms

What can be learned stands in [tech and scientists](tech-and-scientists.md).

- **Eight columns, one for each kind of room and one for the engines.** On top the name of the room, under it the first improvement, under that a choice of two. Each improvement has a picture of the room as it will look, its name, what it does in a few words, and its price.
- **What you can learn now and what helps now is gold.** What would do nothing now is pale and says why, what you have learned has a ✓, and what you cannot learn yet has a lock and says why.
- **You see what you pay for.** After you learn one, the panel stays open and shows it. When you close it, all rooms of that kind are rebuilt before your eyes.

## Flying, and the end

**Flying shows every turn as it passes:** the ship moves on its way between the suns. It stops as in [mechanics](mechanics.md#one-turn), and one line says why, the most urgent reason first. The last moment to ask a colony always stands there too, because it does not come back. It also says what it does to that colony. A click or a key makes it faster.

**At the end** the camera goes back until all suns can be seen, with your way as one line through them. After a moment, or at once with a click or a key, the result comes, with three pictures: the class with its empty chairs, the strongest of your colonies, your whole ship as it stands at the end. In a wide window they stand under each other at the left side, so that the picture behind can be seen. Each has its stars, and one sentence about what happened there, with the names of the children who are missing. Then one line names one decision of this run that would have won a star without losing another, and its price. If there is none, the line says what was tried and names the decision that mattered most. A table shows the run turn by turn: each line how it was when the turn began, and the last line the edge. One key starts a new run. Another one looks back at all suns, and at every world where you landed.

## The maps

What stands on them is in [star map](star-map.md#what-the-player-sees). There are three views, from near to far, and the camera moves between them without a cut:

| View | You see | It opens by itself |
|---|---|---|
| Your ship | Your ship over the world where you are, and its sun | Whenever nothing else is asked |
| This sun | One sun with its worlds and its asteroids, and where the way goes on | When the next world has the same sun, and while turns pass there, until two turns before you land. Then the camera is back at your ship |
| All suns | Everything, from the sun of Earth to the edge, and the black hole | When the next world has another sun, on the way there until two turns before you land, and for a moment at the start of a run. The way past the black hole is seen from the ship, with two clocks: yours, and the one outside |

- **The player can always choose another view:** with three buttons, with one key, or with the mouse wheel. The choice counts until something else happens.
- **Every world and every sun where you can go has its name next to it.** No name covers another one. In a small window the names that count less now go first.
- **The map stands still from the choice until you land.** Only the ship moves on it.
- **A hint on every world and every sun** says what you know about it.

## Learning the game

- **Learn by playing** is the first button for a new player. After your first run "New run" stands there. A guide points at one thing at a time on Earth, and the rest of the screen waits in the dark: the class, the three sides, the ship, supplies, a farm, the next world. After that it speaks only when something happens for the first time: a panel you can close, an improvement you can pay for, people to leave behind, the first container for Earth, the first offer, a letter, a colony that is ready, an empty chair.
- The guide always flies the same worlds, chosen so that these lessons come early. It changes no rule, and one click ends it.
- **How to play** is one page with six pictures. All rules and numbers stand behind a link on it.

## Words on the screen

The design needs exact words, a new player needs everyday ones. The screen uses these:

| In the design | On the screen |
|---|---|
| Cradle | Earth |
| the need, its steps | "Earth needs food". Each step has one word: hungry, starving, famine |
| colony | your people on other worlds, a strong or a struggling colony |
| hex, hull, module | room |
| improvement | better room |
| hold | storage |
| load | supplies |
| stop | world |
| flaw | danger, ✕ |
| trait | one of five things about a world, ✓ or ✕ |
| idle | free, without work |

## Later

| Stage | Needs |
|---|---|
| 3 | The faster and slower news of satellites, calls from colonies, both kinds of trust. In a first campaign the player sees [when messages get slower](messages-and-satellites.md#your-first-campaign), already in stage 2 |

## Touches

[Interface rules](interface-rules.md), [mechanics](mechanics.md), [the need](the-need.md), [tech and scientists](tech-and-scientists.md), [star map](star-map.md), [messages and satellites](messages-and-satellites.md), [technical plan](technical.md), [look and mood](look-and-mood.md)
