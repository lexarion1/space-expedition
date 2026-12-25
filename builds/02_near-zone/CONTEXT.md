---
type: build
title: "02 Near zone"
description: Does the race make you want to play again, on a screen, with a ship you build yourself?
status: testing
stage: 2
---

# 02 Near zone - the first version on a screen

**It must prove:** the race makes you want to play again, now that a computer does the counting and the ship is yours to build.

## Inputs
- Working (this build): `rules.md`, what counts here and what differs from the design
- Working (this build): `plan.md`, the steps Alexander agreed to on 2026-12-25
- Working (this build): `../../design/technical.md`
- Working (this build): `../../design/interface.md`
- Working (this build): `../../design/interface-rules.md`, when you change the screen
- Working (this build): `../../design/city-ship.md`
- Working (this build): `../../design/economy.md`
- Working (this build): `../../design/orders.md`
- Working (this build): `../../design/star-map.md`
- Working (this build): `../../design/focus-cards.md`
- Working (this build): `../../design/messages-and-satellites.md`
- Working (this build): `../../design/companies-and-rivals.md`
- Working (this build): `../01_paper-test/playtest.md`
- Reference (every session): `../roadmap.md`
- Reference (every session): `../../_shared/pillars.md`

Do NOT load: design files that are not in this list, older builds.

## Scope
**In:** everything in `rules.md`: three ships, stores, stops, offers, three of four orders in a run, Ostara, late news, three focus cards, the end of a run, a new run with one key.
**Out:** the list at the end of `rules.md`. Most of it comes in stage 3.
**Different from the design on purpose:** the table in `rules.md`.

## Process
1. Written rules: `rules.md`, the technical plan, the interface, the ship at launch.
2. The rules as code, without graphics. Compare them with the [simulation](../../research/near-zone-check.md).
3. Eight AI actors play by text. Report and repair.
4. The screen.
5. Comfort: fly on, the end of a run, a new run, a log line for every turn.
6. Alexander plays when they like, answers the gate, and sets `status` above. Alexander answers in the chat, and an agent may write it down.

## Outputs
- The game in `../../game/`. The [README](../../README.md) says how to start it
- `actors.md`, what the AI actors found in two rounds. **Their check was missed:** 4 of 8 started a second run, and the [plan](plan.md#the-steps) asks for 6. Steps 4 and 5 were built anyway, so that a person can play and judge
- `browser.md`, what ten more actors found in a real browser, before and after the screen was repaired
- `browser-offers.md`, what six actors found there after offers and a faster Ostara were added
- `browser-screen.md`, what the same six found on the new screen, what was repaired after it, and what Alexander has to decide
- `playtest.md`, filled in

## Check
You start a second run without being asked. A person confirms it. An agent never writes `passed`.
