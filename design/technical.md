---
type: system
title: Technical plan
description: "Engine, structure of the code, one turn, messages, numbers and saving"
status: in-build
chapter: all
stage: 2
---

# Technical plan - how the game is made

**Platform:** desktop only, [settled](../decisions/settled.md) on 2026-12-25. The plan is Steam, for Windows, macOS and Linux. Until then it runs in a browser.
**Engine:** TypeScript with Phaser, [settled](../decisions/settled.md) on 2026-12-25. Phaser draws the ship, the suns and all pictures, on one canvas that fills the window. Panels, letters, questions and everything else with words are a web page over it.
**Where:** `game/` in this workspace. Its `CONTEXT.md` has the commands.

## Four parts that stay apart

| Part | Knows | Never does |
|---|---|---|
| Numbers | The tables in `design/` and in the rules of the build | Hold a number of its own |
| Rules | The whole truth of a run, also what is wrong on a world that nobody has seen yet | Draw, or ask the clock or the dice of the computer |
| View | Only what the player may know, taken from the rules | Pass on anything that has not arrived yet |
| Screen, text game, simulated players | The view, and the list of actions | Read or change the truth |

So the same rules serve a person, thousands of simulated runs and AI actors. And the screen cannot show news too early by mistake, because it never gets it.

## A run is a starting number and a list of actions

- **The same start and the same actions give the same run,** always. A fault can be replayed, and every game of a test can be counted again.
- **Undo** plays the list again without the last action. It stops where the player has learned something new: the end of a turn.
- **The dice are cut into streams:** the suns and the ways between them, the worlds, what the telescope sees of them, the offers, how a run starts. So a change in one does not shuffle the others. How a world looks has a stream of its own too, and it never reads anything that the player may not know.

## One turn

The steps are in the [rules of stage 2](../builds/02_near-zone/rules.md#one-turn). Three of them may never swap:

- **What flies to Earth arrives before the children are counted,** so help that comes on the turn of a landing is still in time.
- **Jobs are ready before you act,** so a hull hex counts on the turn it is done.
- **You act before the year passes,** so what you load, open or switch on still helps on this turn.

## Messages

Each message keeps the turn it was sent, the turn it arrives and what it says. The arrival is fixed when it is sent, so a slower network later never delays an older message. What it says is copied at that moment. Old news stays old.

## Numbers

A small program reads the design tables into one file before the game starts. It names every row that it cannot find and stops. **Nobody types a number into the code.** Change it in `design/`, start again, and the game follows.

## Saving

The browser keeps three things on this computer: the [settings](interface-rules.md#settings), which panels are open, and the run. **A kept run is only its starting number and the list of actions,** written down after each of them. To go on, the game plays the list again.

Next to the list stand a few numbers of the last moment: the turn, the children, the stores. If a rule has changed since then, the replay ends somewhere else. Then the numbers do not fit, and the run is not offered any more. That is enough for a run of less than an hour. In a long campaign an old save must play on, so from stage 3 it also needs a copy of its last state.

## What would change our mind about Phaser

Pictures that need real 3D, or a page that is too slow on an ordinary laptop. The rules and the view would stay, and only the drawing would move. So far two things are enough: a picture with a depth map, see [how it gets deep](../game/art/CONTEXT.md#how-it-gets-deep), and small programs for the graphics card that draw the suns, the worlds, the black hole and the lines around a sun. The people who walk through the ship are small pictures from a table, eight steps for each direction. Where every sun and every world stands is worked out in one file that draws nothing, `system.ts`. So a test can check that no name covers another one.

## Touches

[Interface](interface.md), [interface rules](interface-rules.md), [mechanics](mechanics.md), [messages and satellites](messages-and-satellites.md)
