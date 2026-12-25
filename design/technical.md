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
**Engine:** TypeScript with Phaser, [settled](../decisions/settled.md) on 2026-12-25. Phaser draws the ship and the map. News, orders and everything else with text are web pages around it.
**Where:** `game/` in this workspace. Its `CONTEXT.md` has the commands.

## Four parts that stay apart

| Part | Knows | Never does |
|---|---|---|
| Numbers | The tables in `design/` and in the rules of the build | Hold a number of its own |
| Rules | The whole truth of a run, also what Ostara does | Draw, or ask the clock or the dice of the computer |
| View | Only what the player may know, taken from the rules | Pass on anything that has not arrived yet |
| Screen, text game, simulated players | The view, and the list of actions | Read or change the truth |

So the same rules serve a person, thousands of simulated runs and AI actors. And the screen cannot show news too early by mistake, because it never gets it.

## A run is a starting number and a list of actions

- **The same start and the same actions give the same run,** always. A fault can be replayed, and every game of a test can be counted again.
- **Undo** plays the list again without the last action. It stops where the player has learned something new: the end of a turn, and the Scout card.
- **The dice are cut into streams:** worlds, what you see of them, Ostara. So a change in one does not shuffle the others.

## One turn

The steps are in the [rules of stage 2](../builds/02_near-zone/rules.md#one-turn). Three of them may never swap:

- **Claims reach Cradle before your mail arrives,** or a message without delay would come a turn late.
- **Jobs are ready before you act,** so a hull hex counts on the turn it is done.
- **Ostara acts after you,** and hears of your claim only when a message has reached it.

## Messages

Each message keeps the turn it was sent, the turn it arrives and what it says. The arrival is fixed when it is sent, so a slower network later never delays an older message. What it says is copied at that moment. Old news stays old.

## Numbers

A small program reads the design tables into one file before the game starts. It names every row that it cannot find and stops. **Nobody types a number into the code.** Change it in `design/`, start again, and the game follows.

## Saving

A run is short in stage 2, so there is no save file yet. Only the [settings](interface-rules.md#settings) of the screen are kept. Later a save is the starting number, the actions and the version of the rules. When a rule changes, an old save plays on with a copy of its last state, because the replay would give another run.

## What would change our mind about Phaser

A ship in fake 3D that needs real light, or a war map that is too slow with 40 units. Both can be tried in stage 4 with plain shapes. The rules and the view would stay, and only the drawing would move.

## Touches

[Interface](interface.md), [interface rules](interface-rules.md), [mechanics](mechanics.md), [messages and satellites](messages-and-satellites.md)
