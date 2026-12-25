---
type: build
title: "01 Paper test"
description: Is racing for an order through old news fun, on paper, in one evening?
status: passed
stage: 1
---

# 01 Paper test - prove the race is fun before writing code

**It must prove:** racing for an order through old news is fun, and "claim now or wait" is a hard choice.

## Inputs
- Working (this build): `rules.md`, the rules that are settled
- Reference (every session): `../roadmap.md`
- Reference (every session): `../../_shared/pillars.md`

AI actors play this test, and Alexander decides from the report: see [settled](../../decisions/settled.md). Nobody has to print anything. The [printable pages](https://claude.ai/artifact/Uocb3W1gozpXz6c29mZCSH) are older than the rules, and follow when a round has passed.

Do NOT load: `../../design/`. The paper rules are complete on their own, and simpler on purpose.

## Scope
**In:** 5 orders, one rival, crews, fixes, colonies, both kinds of trust, sealed containers.
**Out:** focus cards, laws, secret orders, satellites, war, a second rival. Food and energy are one number called supplies.

## Process
1. Check that no row in `../../decisions/open.md` blocks stage 1.
2. AI actors play Game 1, where every message takes 2 turns, and Game 2 with the same rules and no delay. Half of them play Game 2 first. They know the rules, not this gate.
3. Replay and recount every game, and check that nobody saw a hidden card.
4. Add the round to `simulated-playtest.md`: results, what is wrong, and what was not tested.
5. Alexander reads it, writes the verdict in `playtest.md` and sets `status` above.
6. Is the verdict "change"? Change the rule, then play a new round.

## Outputs
- `simulated-playtest.md`: the report, with every round since 2026-12-24
- `playtest.md`: the verdict, written by a person

## Check
Alexander compares the latest rounds with these three. Rounds 17 and 18 belong together: only the two of them test the delay fairly. An agent never writes `passed`.
- [ ] The players hesitated at least twice in Game 1
- [ ] Game 1 was more fun than Game 2
- [ ] They want to play again

AI players cannot feel fun, so the second answer is the weakest evidence. Dead turns, unclear rules and moves that always win are the strongest.

Compare the feeling, not the score. Simple strategies score about the same in both games, and players scored 5 points more in Game 2 of the [fair test](simulated-playtest.md#rounds-17-and-18-a-fair-test-of-the-delay).
