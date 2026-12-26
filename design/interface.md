---
type: system
title: Interface
description: "The screens, and what the player must see at a glance"
status: in-build
chapter: all
stage: 2
---

# Interface - what the player sees at a glance

How a screen is made, from the size of its words to its keys and menus, stands in [interface rules](interface-rules.md). This file says what is on it.

## Rules for every screen

- **One home screen.** Ship, stores, news and orders are always in view. Nothing important hides in a menu.
- **Every message shows how many turns old it is.** The war depends on this.
- **Old news looks old:** the older, the paler, and its age stands next to it in words.
- **A rival is shown as it was,** with the age of that news, never as it is.
- **Every action answers now and later.** A button says what it costs and what it brings before you press it. The later answer names the decision: see [mechanics](mechanics.md#every-action-answers-twice).
- **Maps, news and orders are flat** and easy to read. One key switches the ship to a flat view, once it has another one.

## The home screen in stage 2

It reads from left to right: what others want from you, your ship, what you do now.

| Part | Where | Shows | You can |
|---|---|---|---|
| Top line | Top | The three stores with the change of this turn and the turn on which they end, crews and beds, the storage, the turn, containers won and how many results are still to come | See the sum behind food, energy or crews, open a container |
| Orders | Left | What each order asks for one, two or three stars and what they pay, how far you are, and what Ostara had. A decided order shrinks to one line | Claim, or ask "Claim now or wait?" |
| News | Left, below | Every message with its age, the newest on top, and a new letter from your people above it. What came since you last looked is marked as new. The heading says how long words from Cradle and from Ostara need | Scroll back to the first one |
| Route | Middle | Where you are, both next worlds, claims on their way, and when a job or a new crew is due | Pick the next world |
| One line | Middle | Why the flight stopped, as long as it is still true, or what you see from the window. On turn 1, which ship you have this time | |
| Ship | Middle | Every room with what it makes, work in progress, a missing crew. An empty room is filled and labelled, so nobody takes it for a place outside. A **+** stands only where you can build now | Click a + to build, a room to move its crew or change it |
| At a stop | Right | Always the same six steps: the offer of this world, supplies, bonus, a room, people, the next world. One is open, done ones have a ✓, and one that is not possible says why. "Leave people here?" opens only with a click | Every step, in any order |
| In flight | Right | What you can do on this turn, and what comes next. If there is nothing to do, it says so | Open a container, or go to an order that you can claim |

**One bright button** at the bottom right is always the next step. It never moves, and nothing else ever stands in its place. If the step that comes next is open already, the button is not bright and says where to look: "Pick a world above".

**Above it stands what you should not miss:** an order for which Ostara was first, with what you need to beat it and until when. At a stop also what you would leave undone.

**The score counts what both of you have, as far as you know.** That includes the bonus for being first, which is paid at once. For Ostara it says "at least" until Cradle tells how good its claim was. Under it stands how many results are still to come.

**The claim button says what is at stake:** its stars, the bonus for being first, and that there is only one claim for each order. A key sends the topmost one that is ready. If a claim cannot win any more, the button says so. If it has one star and one star seldom wins that order, the line under the button says that. "Claim now or wait?" opens three short lines next to its order: what you get now, what waiting may bring, and the last turn to send.

**Before you build,** the menu says how many materials you have and how long it takes. Each choice shows its price, what the room makes, whether it needs a crew, the energy it uses, and the beds you gain or lose. There is one price, and below the choices stand the discounts that are in it already. The menu opens below the steps, so the steps stay in view. After you have built, the step says when the room is ready, and "Take it back" stands there.

**An offer** is a few sentences, one line with the numbers that matter for it now, and two buttons. Each button says what it brings and what it costs. The cards of the next worlds name their offers in one line.

**Leaving people** shows what they would count for. On a heavy world, while that order is open, there are three buttons, one for each number of stars. If the world fits two orders, a sentence says that one colony counts for one of them. Stars stand there only if you could still claim them: if a claim would come too late or cannot win, the step says so before you leave anybody. As soon as more people would bring nothing, the buttons rest.

**"Pack for me"** fills the storage with enough food and energy to arrive, and materials with the rest. It says before what it will take.

**Flying shows every turn as it passes** and stops as in [mechanics](mechanics.md#one-turn). A click or a key makes it faster. A second button ends exactly one turn. As soon as your last order is closed, a third one shows the end at once. It stands next to the bright "Fly on", never in its place. The line above them says which results are still to come and who has sent a claim there, and which offer you would miss.

**At the end** the screen shows the containers of both companies and where each of them came from, what really happened to each order, what offers and a bet brought, and the people you left behind. If crews that you gave to Ostara made its claim better, one line says so. If you did not win, one line says what would have helped, and if you did, what was still possible. A table shows the run turn by turn. One key starts a new run, always with the full delay, because only there the ship and the orders change.

## Learning the game

- **Learn by playing** is the first button for a new player. After your first run "New run" stands there. A guide points at one thing at a time in the first stop, and the rest of the screen waits in the dark: ship, food, supplies, bonus, a farm, orders, the next world. After that it speaks only when something happens for the first time: the first offer, old news, a claim that could be sent, people to leave behind, a container.
- The guide always flies the same worlds, chosen so that these lessons come early. It changes no rule, and one click ends it.
- **How to play** is one page with six pictures. All rules and numbers stand behind a link on it.

## Words on the screen

The design needs exact words, a new player needs everyday ones. The screen uses these:

| In the design | On the screen |
|---|---|
| hex, hull, module | room |
| hold | storage |
| load | supplies |
| focus card | bonus |
| route | the next world |
| valid, good, perfect | ★☆☆, ★★☆, ★★★ |
| flaw | danger |
| trait | one of five things about a world, ✓ or ✕ |
| claim | claim, explained above the first order: "it tells Cradle that you did it" |
| idle | free |
| closed order | you can do no more for it |

## Later

| Stage | Needs |
|---|---|
| 3 | The faster and slower news of satellites, letters, both kinds of trust. In a first campaign the player sees [when messages get slower](messages-and-satellites.md#your-first-campaign), already in stage 2 |
| 4 | The war map. Before an attack, the expected damage for both sides |

## Touches

[Interface rules](interface-rules.md), [mechanics](mechanics.md), [messages and satellites](messages-and-satellites.md), [technical plan](technical.md), [look and mood](look-and-mood.md)
