---
type: system
title: Interface rules
description: "How every screen is made and checked: what earns a place, where it stands, how it answers, and the limits that a test measures"
status: in-build
chapter: all
stage: 2
---

# Interface rules - the best screen is one you never think about

These rules hold for every screen, now and in later stages. What each screen shows stands in [interface](interface.md). The source is a guide for game screens that Alexander gave on 2026-12-25. It also covers shooters, consoles and phones, so [some of it is changed or left out](#what-was-changed-and-why).

**Desktop only** is [settled](../decisions/settled.md). So there is one kind of player: at a desk, with a mouse and a keyboard. One layout grows with the window, and there is none for a phone.

## Three ideas

1. **The ship has the attention.** Everything around it competes with it, so every word and every line has to earn its place.
2. **What you do often must be fast.** Nobody dies here while they look for a button, because the turns wait. But there are many turns, so a quiet one costs one key, and the next step always stands in the same corner.
3. **To answer is the first job of a screen.** If a crew dies because the player misread it, the screen was wrong.

## What earns a place

Ask what happens to a player who misses it.

| Level | Who misses it | Where it stands | In stage 2 |
|---|---|---|---|
| 1. To survive | Loses people | Always in view, in the top line | Food, energy, crews and beds, materials, storage: how much there is, how it changes, and when it ends |
| 2. To choose well | Chooses badly | In view during play, in its own part | The orders, how far you are and what each star pays, the route, the steps of this stop, the news, who is ahead and what is still to come |
| 3. To understand | Has to guess | Only when the player asks, one click away | The sum behind a store, prices, "Claim now or wait?", all rules, the run turn by turn |

**Level 3 never moves onto the home screen** just in case. If something new needs a place in the top line, something else leaves it.

## Where everything stands

| Place | The question it answers | What stands there |
|---|---|---|
| Top | How is my ship, and who is ahead? | The stores, the turn, the score, help and the menu |
| Left | What is going on far away? | The orders from Cradle, and below them the news |
| Middle | Where am I, and how does my ship look? | The route, one line about this moment, the ship |
| Right | What can I do now? | The steps of a stop, or what a flight lets you do. The menu of a room opens below the steps, never over them or over the ship |
| Corner at the bottom right | What comes next? | One bright button |

- **Nothing moves under the mouse.** What is new appears inside its own part, and buttons keep their places. So buttons stand above the text that changes, an open step never gets shorter, and a line that is done stays where it was, with a ✓.
- **Always the same six steps, with the same numbers.** One that is not possible is a quiet line that says why.
- **One thing is bright: the next step.** Only a claim that you can send may shine next to it. If the choice that comes next is open already, nothing is bright: the button points at the choice.
- **What ends something for good is never bright,** and it never takes the place of another button. So the jump to the end stands next to "Fly on".
- **An answer that you ask for lies next to its question.** "Claim now or wait?" opens over the edge of the ship and goes with the next click, so no order moves.
- **Orders, steps, prices and worlds never scroll** at the normal text size. Long texts do, each inside its own part: news and rules. With larger text any part may scroll.
- **Nothing is ever cut off.** Where room is short, words go first and numbers stay.

## On the ship, or next to it

What is simple shows on the ship itself. What has a number or a reason stands next to it in words.

| You see it on the ship and the route | You read it next to them |
|---|---|
| A room goes dark | How much energy is made and used this turn |
| A small person stands in every room with a crew | How many crews are free |
| A + stands where you can build now | The price, the time, and what the room will do |
| The ship moves along the route, and a claim flies back to Cradle | On which turn each of them arrives |

## What comes and goes

- **Warnings come when they matter.** A store gets a yellow frame when it ends soon, and a red one when it is too little this turn.
- **The right side follows the moment:** the steps at a stop, what you can do in a flight, the prices after a click on a room.
- **What costs you an order is said where you look:** right above the bright button, with what is missing and until when.
- **A line goes when its reason goes.** "You can send a claim now" is wrong as soon as it is sent.
- **Free places around the ship** show only while you can build there.
- **Numbers for planning always stay.** A shooter hides them in quiet moments. Here the quiet moments are for planning.

## Menus

| Page | You get there | It leads to |
|---|---|---|
| First screen | At the start, and from the menu | A new run, or back into the one you left. How to play, settings |
| Menu | Esc | Go on, how to play, settings, the same run again, first screen |
| How to play | H, the top line, the menu and the first screen | All rules and numbers |
| Settings | From the menu and the first screen | Keys |
| End of a run | By itself | A new run |

- **The first button is what most players want:** "Go on" in the menu, "Continue" on the first screen. It is bright and has the focus, so Enter is enough.
- **Every page has a way back,** on a button and on Esc. Only the first screen and the end of a run have none, because nothing lies under them.
- **The game waits behind a page.** It is dark there, and no turn passes. Esc in a flight stops the flight first.
- **A page is there at once:** nothing to load, no logo, no advert.
- **Before a run is given up, the game asks once,** and the safe answer has the focus. Closing the page in the browser still loses a run: see [parked](../decisions/parked.md).

## Settings

| Setting | Choices | When |
|---|---|---|
| Text and buttons | Normal, large, larger | Now |
| Speed of a flight | Slow, normal, fast, at once | Now |
| Movement | Full or less. Until you choose, it follows the computer | Now |
| Window | Window or full screen | Now |
| Keys | Every letter. If another action has it, the two change places | Now |
| Sound | All, music, effects, voices | Stage 8, with the sound |
| Resolution, frame rate, brightness | | With the version for Steam. Until then the browser decides |

They are kept on this computer, and none of them changes a rule of the game.

## Teaching

**If something needs a lesson, first make it clearer.** Go one step down this list only when the step above is not enough:

1. **The screen shows it.** Only what you can do looks like a button, and one button is bright.
2. **A hint at the place,** when the mouse rests there or the keys reach it.
3. **The guide:** a light on one thing, a few words, one thing to do.
4. **A page to read:** six pictures, and all rules behind a link.

For the guide:

- **One new thing at a time,** at the moment when it is needed, and only once.
- **First only the ship and its food.** The rest of the screen waits.
- **Never after the fact.** If the player has done it already, or its reason is gone, the note never comes.
- **At most three notes on one turn,** the most important first. The others wait for the next one.
- **Never before an answer.** If the game has asked something, the player answers first.
- **One click ends it,** and the first screen offers a run without it.

## Every action answers

| Weight | For example | What the player sees |
|---|---|---|
| Light | Taking supplies | The number changes, and the gain rises out of it |
| Middle | Picking a bonus, building a room | The answer stands there for a moment before the next step opens. A new room lights up |
| Heavy | Sending a claim, an order is decided, a crew dies | The card glows or the score jumps, and words about it stay in view |

- **The bigger the event, the bigger the answer.** Nothing shakes, and nothing flies in front of a number that you need.
- **After a loss the screen says three things:** what happened, why, and what helps. At the end of a run these are the winner, the reason for each order, and one line that begins with "Next time".
- **A button that cannot be pressed says why,** in words next to it.
- **Leaving people behind takes two clicks.** After that, and after a claim, "Take it back" stands right there.
- **A double click answers once.** The next step opens only after a short moment, and the second click never reaches another button.
- **Everything works without sound.** Later, sound is one more answer and never the only one.

## Mouse and keyboard

- **Each of them can do everything alone,** also in the menus.
- **The key stands on the button,** and it is the one that counts now, also after the player has changed it.
- **A key does what its button says.** It never only points at the button. A button that has nothing to do shows no key.
- **The same everywhere:** arrows move inside a group, Tab goes to the next part, Enter chooses, Esc goes back, numbers open the steps.
- **The player always sees where the keys are.** When a button disappears, the focus goes to the next one near it.
- **Keyboards with other letters work too.** If a key writes no Latin letter, its place counts.
- **A hint only adds.** What you must know stands on the screen without one.
- **A hint comes when the mouse moves,** never because the page moved under it. It lies over nothing that you could choose, and it goes with its thing.

## News without noise

- **Nothing pops up over the game.** All messages arrive in one place, the newest on top.
- **A letter from people you left behind comes first,** above all other new messages. It is what many players remember of a run.
- **The age stands there in words** that fit next to "new": "sent 4 turns ago".
- **The ship counts what it repeats:** "3 times", not three lines.
- **A flight stops only for something new,** and one line over the ship says what it is.
- **No sentence twice in one run,** when it describes a world or comes from a person.

## One sign, one meaning

| Sign | It means, on every page |
|---|---|
| ✓ | Good, or done |
| ✕ | A danger for people, or not working |
| – | Not possible now |
| ? | Not known yet |
| ★ | How good a claim is |
| ● ○ | You must do this before you fly. You may do this |
| ◆ ▲ ► ◐ | Cradle, Ostara, your ship, a world |
| Yellow | Yours, or something you can do |
| Pink | Ostara |
| Green, red | Good, bad |

**Color never works alone.** Everything it says also has a sign or a word.

## The limits

The first five are read by `npm test` in `game/`, so a limit changes here first.

| Limit | Number | Note |
|---|---|---|
| Smallest window | 1280 × 720 | The bright button is always in view, and the page itself never scrolls. Only a much smaller window makes it scroll |
| Smallest words | 18 px | In a window of 1920 × 1080, and they shrink with it. Only the letter on a key is smaller, and words in a room that is very small |
| Contrast of words | 7 : 1 | Against each of the three backgrounds, also for old news. 3 : 1 is enough for a button that cannot be pressed |
| Largest text | 130% | Of the normal one |
| Pages on top of each other | 3 | |
| Smallest thing to click | 29 px high | In the smallest window. In a window of 1920 × 1080 it is 38 px |
| Time until a page is there | 0.2 seconds | |

## Before a screen is done

1. Look at it for three seconds. Can you say what to do next?
2. Play a whole run with the keys alone.
3. Play in the smallest window, and once with the largest text. Can you reach every step and every price?
4. Think the color away. Does everything still have a sign or a word?
5. Let a message arrive. Does a button move?
6. Press every key that stands on a button. Does it do what the button says?
7. Run `npm test`.

## What was changed, and why

| In the guide | Here | Why |
|---|---|---|
| Health and ammunition | Food, energy, crews, storage | They decide here whether people live |
| Health at the bottom left, ammunition at the bottom right | Stores on top, orders on the left, actions on the right | Those corners are a habit of shooters. In strategy games players look at the top for their stores |
| Alarms in the middle of the screen | One line over the ship | The turns wait, so nothing is urgent enough to cover the ship |
| A small map | The route | There is one way and two next worlds. A real map comes with the war, in stage 4 |
| The screen empties in quiet moments | Only warnings and steps come and go | Quiet moments are for planning |
| Hints stop after a few times | A note of the guide comes once. Keys stay on the buttons | Players come back after days, and a small letter disturbs nobody |
| A mode for color-blind players | None | Every color also has a sign or a word, so one screen fits all |
| Load, quit | Not yet | A run is [not saved](technical.md#saving) in stage 2, and a browser closes the page. Both come later |
| Sound | Stage 8 | It is [not in this build](../builds/02_near-zone/rules.md#not-in-this-build) |
| Controller, vibration, wheel menus, text for a TV | Left out | Desktop only. If that ever changes: arrows, Enter and Esc already reach everything |
| View angle, mouse speed, help with aiming, screen shake | Left out | Nothing here is aimed or shaken |

## Touches

[Interface](interface.md), [look and mood](look-and-mood.md), [art and sound](art-and-sound.md), [technical plan](technical.md), [messages and satellites](messages-and-satellites.md)
