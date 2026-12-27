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

1. **The world has the attention.** It fills the window. Everything over it competes with it, so every panel can be closed, and every word and every line has to earn its place.
2. **What you do often must be fast.** Nobody dies here while they look for a button, because the turns wait. But there are many turns, so a quiet one costs one key, and the next step always stands in the same corner.
3. **To answer is the first job of a screen.** If a crew dies because the player misread it, the screen was wrong.

## What earns a place

Ask what happens to a player who misses it.

| Level | Who misses it | Where it stands | In stage 2 |
|---|---|---|---|
| 1. To survive | Loses people | In the top bar, which is always there, and in the panel of Earth. If that is closed, a warning about it stands at the bright button | Food, energy, crews and beds, materials, storage: how much there is, how it changes, and when it ends. How bad it is at home, and how many children will be lost when you land |
| 2. To choose well | Chooses badly | In a panel of its own. The player opens and closes it | The three sides and their stars, the small map, the questions of this world, your people on other worlds, the letters, better rooms |
| 3. To understand | Has to guess | Only when the player asks, one click away | The sum behind a store, prices, all rules, the run turn by turn |

**Level 3 never moves onto the home screen** just in case. If something new needs a place in the top bar, something else leaves it.

## Where everything stands

| Place | The question it answers | What stands there |
|---|---|---|
| Behind everything | Where am I, and how does my ship look? | The world: your ship, one sun, or all suns. It is one place, and the camera moves between them |
| Top, in the middle | How is my ship? | The stores, the crews, knowledge, the turn, and below them one line about this moment |
| Top left | What can I open? | A round button for the menu, for help, and for every panel |
| Left | How are the people far away, and what counts at the end? | The class at home and the need, the three sides with their stars, your people on other worlds |
| Right | Where am I on the whole way, and what is new? | The three views, the small map, the letters |
| Bottom right | What comes next, and what can I do now? | One bright button, and around it what this moment allows |
| Bottom, in the middle | What have I opened? | One question of a world, one room, or one sum. Never two at once |

- **Every panel has a × and a round button with a key.** Both do the same. Only a question of a world is different: its round button closes it only if you have opened it with that button. One more key hides everything but the world, and any key brings it back.
- **A panel never covers the thing that it speaks about.** The ship stays where it is and keeps its size. Only if the open room would be covered, it glides just far enough. The map moves into the part that is still free.
- **What must be answered cannot be missed.** If its panel is closed, the bright button opens it.
- **Nothing moves under the mouse.** What is new appears inside its own part, and buttons keep their places. So buttons stand above the text that changes, an open question never gets shorter, a line that is done stays where it was, with a ✓, and every room has its own place in the list of prices.
- **Always the same five questions, with the same numbers.** One that does not exist here is grey and says why.
- **One thing is bright: the next step.** If the choice that comes next is open already, nothing is bright: the button points at the choice.
- **What ends something for good is never bright,** and it never takes the place of another button.
- **Questions, prices and worlds never scroll** at the normal text size. Long texts do, each inside its own part: letters and rules. So does the list of your people when it gets long. With larger text any part may scroll.
- **A picture never pushes a button out of view.** When a page gets long, its picture gets lower, or it goes.
- **Where something goes on below, the edge fades,** so nobody misses it.
- **Nothing is ever cut off.** Where room is short, words go first and numbers stay.

## On the ship, or next to it

What is simple shows on the ship itself. What has a number or a reason stands next to it in words.

| You see it on the ship and on the map | You read it next to them |
|---|---|
| A room goes dark, and a dark one looks dark | How much energy is made and used this turn |
| Every chair with a child, every empty chair | How many children are left, and how many will be lost |
| A + stands where a room fits, and it is pale while you cannot pay | The price, the time, and what the room will do |
| The ship moves along its way, and a container flies back to Earth | On which turn each of them arrives |
| Dark worlds, bright worlds, lamps on a world where people live | What is known of each world |

## What comes and goes

- **Warnings come when they matter.** A store gets a yellow frame when it ends soon, and a red one when it is too little this turn.
- **The ring follows the moment:** the questions at a world, what you can do in a flight. The panel in the middle shows what you opened there, or the prices after a click on a room.
- **What you would leave undone is said where you look:** right next to the bright button, and only when it would really fly.
- **A line goes when its reason goes.** "You can open a container" is wrong as soon as it is open.
- **Free places around the ship** stay in view, so that the ship never jumps. They are bright only while you can build there. A place behind an engine or the bridge shows its + only when you point at it, and then this part moves aside.
- **Numbers for planning always stay.** A shooter hides them in quiet moments. Here the quiet moments are for planning.

## Menus

| Page | You get there | It leads to |
|---|---|---|
| First screen | At the start, and from the menu | A new run, or back into the one you left, also after the window was closed. How to play, settings |
| Menu | Esc | Go on, how to play, settings, the same run again, first screen |
| How to play | H, its round button, the menu and the first screen | All rules and numbers |
| Settings | From the menu and the first screen | Keys |
| End of a run | By itself, after a look at the whole system | A new run, or back to that look |

- **The first button is what most players want:** "Go on", in the menu and on the first screen. It is bright and has the focus, so Enter is enough.
- **Every page has a way back,** on a button and on Esc. Only the first screen and the end of a run have none, because nothing lies under them.
- **The game waits behind a page.** It is dark there, and no turn passes. Esc in a flight stops the flight first.
- **A page is there at once:** nothing to load, no logo, no advert.
- **Before a run is given up, the game asks once,** and the safe answer has the focus.
- **A run is kept after every action.** Close the window whenever you like: the first screen offers to go on. How it works stands in the [technical plan](technical.md#saving).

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
2. **A hint:** at the place when the mouse rests there, and in one quiet corner when the keys reach it.
3. **The guide:** a light on one thing, a few words, one thing to do.
4. **A page to read:** six pictures, and all rules behind a link.

For the guide:

- **One new thing at a time,** at the moment when it is needed, and only once.
- **First only the ship and its food.** The rest of the screen waits.
- **Never after the fact.** If the player has done it already, or its reason is gone, the note never comes.
- **It never opens a question for the player.** A note about a question waits until that question is open, and it leaves with it. There is one exception, because it is the choice that nobody can take back: the first time that people can stay on a world, the guide opens "Who stays here?".
- **At most two notes on one turn,** the most important first. The others wait for the next one.
- **Never before an answer.** If the game has asked something, the player answers first.
- **One click ends it,** and the first screen offers a run without it.

## Every action answers

| Weight | For example | What the player sees |
|---|---|---|
| Light | Taking supplies | The number changes, and the gain rises out of it |
| Middle | Answering an offer, building a room | The answer stands there for a moment before the next question opens. A new room lights up |
| Heavy | A child or a crew is lost, a side gets a star, a colony sends its delivery | The number jumps and says how much, and words about it stay in view |

- **The bigger the event, the bigger the answer.** Nothing shakes, and nothing flies in front of a number that you need.
- **After a loss the screen says three things:** what happened, why, and what helps. At the end of a run these are the stars of each side, one sentence for each, and one decision that would have brought one more, or the sentence that no single one would have.
- **A button that cannot be pressed says why,** in words next to it.
- **Leaving people behind takes two clicks.** After that, and after everything else that weighs much, "Take it back" stands right there until the turn ends. If more was done after it, the button says how much goes with it.
- **A double click answers once.** The next question opens only after a short moment, and the second click never reaches another button. Only on + and − every click counts.
- **Everything works without sound.** Later, sound is one more answer and never the only one.

## Mouse and keyboard

- **Each of them can do everything alone,** also in the menus.
- **The key stands on the button,** and it is the one that counts now, also after the player has changed it.
- **A key does what its button says.** It never only points at the button. A button that has nothing to do shows no key.
- **The map can be left alone.** Every world on it is also a card in the panel below, so nobody has to aim at a planet or to reach it with the keys.
- **The same everywhere:** arrows move inside a group, Tab goes to the next part, Enter chooses, Esc goes back, numbers open the questions. While a note of the guide stands there, all of them stay with the note and with what it speaks about.
- **The player always sees where the keys are.** When a button disappears, the focus goes to the next one near it, or to the next question that is still open. It never goes by itself to something that hurts somebody for good. After a page is closed it goes back to the button that opened it, and one key too many after a letter never ends a turn.
- **Keyboards with other letters work too.** If a key writes no Latin letter, its place counts.
- **A hint only adds.** What you must know stands on the screen without one.
- **A hint comes when the mouse moves or the keys reach a thing,** never because the page moved under it. With the keys it says nothing that the page says already. It lies over nothing that you could choose, and it goes with its thing.

## Letters without noise

- **Only a letter from a person lies over the ship,** once and whole, after a landing. Enter or a click closes it, and it never stops the bright button. If several are new, the oldest comes first, and one Enter too many never flies. All messages stay in one place, the newest on top.
- **A letter from a person comes first,** above what the ship reports: the teacher, and the people you left behind. It is what many players remember of a run.
- **Everybody who writes has a face and a name,** and writes from one world only.
- **The age stands there in words** that fit next to "new": "4 turns ago".
- **The ship counts what it repeats:** "3 times", not three lines.
- **A flight stops only for something new,** and one line over the ship says what it is.
- **No sentence twice in one run,** when it describes a world or comes from a person.

## One sign, one meaning

| Sign | It means, on every page |
|---|---|
| ✓ | Good, or done |
| ✕ | A danger for people, or not working |
| ↓ | The bad side of a sun |
| – | Not possible now |
| ? | Not known yet |
| ★ | How well one of the three sides does. Three are the most |
| ● | You must do this before you fly |
| + | A room fits here, or more help is possible |
| ! | A colony that struggles, or something that needs you |
| Gold | The one thing to do now, what you have picked, or what Earth looks for |
| Light blue | The frame, and what you can press |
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
3. Play in the smallest window, and once with the largest text. Can you reach every question and every price?
4. Think the color away. Does everything still have a sign or a word?
5. Let a message arrive. Does a button move?
6. Press every key that stands on a button. Does it do what the button says?
7. Run `npm test`.

## What was changed, and why

| In the guide | Here | Why |
|---|---|---|
| Health and ammunition | Food, energy, crews, storage | They decide here whether people live |
| Health at the bottom left, ammunition at the bottom right | Stores on top, home on the left, actions at the bottom right | Those corners are a habit of shooters. In strategy games players look at the top for their stores |
| Alarms in the middle of the screen | One line over the ship | The turns wait, so nothing is urgent enough to cover the ship |
| A small map in a corner | A small one in a corner and a big one behind everything | Alexander asked for it with the new screen. The small one shows the whole way at every moment, and a click opens the big one |
| The screen empties in quiet moments | Only warnings and questions come and go | Quiet moments are for planning |
| Hints stop after a few times | A note of the guide comes once. Keys stay on the buttons | Players come back after days, and a small letter disturbs nobody |
| A mode for color-blind players | None | Every color also has a sign or a word, so one screen fits all |
| Load, quit | "Go on" on the first screen | There is only one run at a time, and a browser closes the page |
| Sound | Stage 8 | It is [not in this build](../builds/02_near-zone/rules.md#not-in-this-build) |
| Controller, vibration, wheel menus, text for a TV | Left out | Desktop only. If that ever changes: arrows, Enter and Esc already reach everything |
| View angle, mouse speed, help with aiming, screen shake | Left out | Nothing here is aimed or shaken |

## Touches

[Interface](interface.md), [look and mood](look-and-mood.md), [art and sound](art-and-sound.md), [technical plan](technical.md), [messages and satellites](messages-and-satellites.md)
