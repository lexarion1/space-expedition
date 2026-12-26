---
type: build
title: "02 Near zone"
description: Does "who gets it: the class, the new worlds or your ship?" make you want to play again, on a screen?
status: testing
stage: 2
---

# 02 Near zone - the first part of Chapter 1 on a screen

**It must prove:** deciding who goes short makes you want to play again. A class at home, new worlds and your own ship want the same people and the same supplies, and it is never enough for all three.

**This is the second version.** The first one was a race against a rival. Alexander's [verdict](playtest.md#verdict-on-the-first-version) on it was "change": the growing need at home takes the place of the race, and the ship, the stops, the offers and the letters stay. On 2026-12-26 Alexander asked to build it, in Phaser, with graphics that look deep, made with Higgsfield. What the race was like stands in [rules-race](rules-race.md). Later on the same day Alexander asked for more: other suns than ours, asteroids and black holes, faster engines, rooms that get better, a ship that lives, and a page where the world fills the window and every panel closes. All of that is in.

## Inputs
- Working (this build): `rules.md`, what counts here and what differs from the design
- Working (this build): `../../design/the-need.md`
- Working (this build): `../../design/planets-and-colonies.md`
- Working (this build): `../../design/city-ship.md`
- Working (this build): `../../design/economy.md`
- Working (this build): `../../design/star-map.md`
- Working (this build): `../../design/tech-and-scientists.md`
- Working (this build): `../../design/messages-and-satellites.md`
- Working (this build): `../../design/voices.md`
- Working (this build): `../../design/technical.md`
- Working (this build): `../../design/interface.md`
- Working (this build): `../../design/interface-rules.md`, when you change the screen
- Working (this build): `../../design/look-and-mood.md`, and `../../game/art/CONTEXT.md`, when you change a picture
- Reference (every session): `../roadmap.md`
- Reference (every session): `../../_shared/pillars.md`

Do NOT load: design files that are not in this list, older builds, `rules-race.md` and `plan.md` unless you ask about the race.

## Scope
**In:** everything in `rules.md`: three suns with two worlds each, six kinds of suns, asteroids, a black hole, five ships, three needs, offers, the class, colonies that send a delivery, late letters, knowledge and 24 improvements, the end of a run with stars, a new run with one key.
**Out:** the list at the end of `rules.md`. Most of it comes in stage 3.
**Different from the design on purpose:** the table in `rules.md`.

## Process
1. Written rules: `rules.md`, the technical plan, the interface.
2. The rules as code, without graphics. A second program, written from the text alone, has to agree with it.
3. Simulated players try every plan: no answer may be right all the time. See the [need check](../../research/need-check.md).
4. The pictures, and the screen.
5. AI actors play in the browser and by text. Report and repair.
6. Alexander plays when they like, answers the gate, and sets `status` above. Alexander answers in the chat, and an agent may write it down.

## Outputs
- The game in `../../game/`. The [README](../../README.md) says how to start it
- `actors-need.md`, what AI actors made of this version in several rounds, and what was repaired after each
- `playtest.md`, filled in
- About the first version, the race: `plan.md`, `actors.md`, `browser.md`, `browser-offers.md`, `browser-screen.md`

## Check
You start a second run without being asked. A person confirms it. An agent never writes `passed`.
