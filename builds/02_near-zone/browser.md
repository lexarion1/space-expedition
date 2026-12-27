# Stage 2 in the browser - ten AI actors

Played on 2026-12-25, after Alexander tried the game and said: too complicated, no tutorial, a messy screen, and empty turns before a landing. Each actor played one person with a mouse, a keyboard and a picture of the screen, and said what they thought at every click. **An actor can show where a screen is unclear or a turn is empty. It cannot show that the game is fun.**

- **Four played the version Alexander had seen:** a nurse who plays phone games, a strategy fan, a story lover, an interface designer.
- **Six played the repaired version** and did not know the old one: a fan of hard short runs, a board gamer, a teenager, a retired librarian, a man with simple English, a reviewer.

## Before and after

| | Old screen, 4 actors | New screen, 6 actors |
|---|---|---|
| Lost for the first time | All on turn 1 | One on turn 1, the others on turns 3 to 5 |
| Clear, from 1 to 5 | 1, 2, 2, 2 | 2, 3, 3, 3, 3, 4 |
| Tidy, from 1 to 5 | 2, 2, 2, 3 | 3 from everybody |
| Fun, from 1 to 5 | 2, 2, 2, 3 | 2, 2.5, 3, 3, 3, 3 |
| Would open it again tomorrow | 1 of 4 | 3 of 6, all three "once more" |
| Result | 2 behind or lost, 1 draw, 1 won | 3 won, 3 stopped while far ahead |

Different people played, and in different worlds. So small differences mean nothing. The first two rows are the ones to trust.

## The empty turns

A pause is empty when the flight stops and the player can only press on. Three rules for stopping, counted on the same recorded games:

| When does a flight stop? | Browser, 5 games | Text, 12 games |
|---|---|---|
| Old: at every message | 38 of 58 pauses empty | 101 of 179 |
| First repair, the one the six actors played | 24 of 44 | 75 of 152 |
| **Now:** only when there is something new to do, for the letter from a colony, and for the first container | **14 of 33** | **35 of 108** |

- **The price:** on 15 of the 88 turns on which a text player did something, the flight would not have stopped by itself. The key for one single turn is still there.
- **If there is nothing to do before the first landing,** the ship now flies there in one go.

## What was repaired

| Complaint | Repair |
|---|---|
| No tutorial | A guide leads through the first stop, one thing at a time, and speaks up again only when something is new. The first page says how you win |
| No "How to play" | One page with six pictures, always at the top right. All rules are one click further |
| Too much at once | A stop is five steps, and one is open at a time. Orders, storage and messages stay hidden until the guide needs them |
| Messy screen | Stars for grades, one yellow button for the next thing, a person on every room with a crew. The ship no longer jumps when it grows |
| "Why did my energy drop?" (4 of 6) | A click on food, energy or crews shows the sum, line by line. The price of a new room is explained too |
| An empty room looked like a place outside the ship. Two built homes by mistake (4 of 6 confused) | Empty rooms are filled and labelled |
| A message was "at once" and "4 turns old" (4 of 6) | Orders from the start say "given at launch" |
| The right side was cut off late in a run (3 of 6) | Fixed, and checked in three window sizes |
| A claim promised a container it could not win | The card now says that it cannot win, and why |
| People could be left behind for an order that was already claimed | The stop now says that it would change nothing |

The last six rows were repaired after the six had started, so they never saw them. **No new player has seen the final version yet.**

## What a better screen cannot repair

All six said it in some form, and it is about the rules:

| Problem | Said by |
|---|---|
| **Every stop is the same.** Supplies, the same three bonuses, a room, a world | 4 of 6 |
| **Ostara is no danger.** Every one of the six was far ahead by turn 18 | 5 of 6 |
| **The next world is no real choice.** Before the colony you take the greenest one. After it you take the worst one, because it gives more supplies | 5 of 6 |
| From about turn 12 on there are long stretches with nothing to want | 6 of 6 |

**What was done:** since 2026-12-25 every world from the second stop on makes [one offer with a price](rules-race.md#offers), and Ostara builds faster. That is meant for the first three rows. Six new actors played that: see [stage 2 with offers](browser-offers.md). The next world became a choice, Ostara did not become a danger, and the long stretches stayed.

In that round the guided run always used the same worlds, and Ostara may have been weak in them. But the [rounds by text](actors.md) say the same about other worlds.

**What they loved:** "They planted a tree for each of them" (the best moment for three, noticed by five), Captain Oss and the warm coffee, the first container, and "claim now or wait" the first time.

## How to repeat it

`game/play/browser.ts` holds the seats, and its first lines say how. Every click and every thought is in `game/play/rounds/browser/`.
