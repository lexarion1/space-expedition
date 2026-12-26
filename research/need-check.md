# Need check - is "who goes short?" a real question on every world?

Run on 2026-12-26, on the [rules](../builds/02_near-zone/rules.md) of the second version of stage 2, in which the need of Earth takes the place of the race. A simulation can say whether a choice has two good answers. It cannot say whether the choice is fun: for that see [what the actors made of it](../builds/02_near-zone/actors-need.md).

**These numbers are from the version before this one:** one sun with six worlds, four bonus cards, and on Earth it got worse with each flight. The rules behind the link are newer. They have many suns, the black hole, five ships and [improvements](../design/tech-and-scientists.md#improvements).

## Question

1. Does the program do what the text says?
2. Is every choice a question, so that both answers are right for some ship?
3. Does thinking pay, and may a player love one side without losing?
4. Is there a trick that always wins?

## Method

- **Two programs, written apart from the same text:** the [game](../game/CONTEXT.md) and the simulation in `_tools/need.py`. Both get the same commands on the same worlds, and after every turn both must have the same ship, the same colonies and the same class.
- **Twelve simulated players** in `game/play/bots.ts`. The *balanced* one compares plans and takes the best for all three sides. The *teacher* loves the class, the *founder* the worlds, the *captain* the ship. The *careless* one stands for a newcomer: it looks at nothing before it flies. The *searcher* tries many plans to the end of the run, which no person could do.
- **Each choice is played twice.** The balanced player stops there, gives one answer, and plays on. Then the same with the other answer, on the same worlds. The better answer is the one with more stars at the end. For this the stars have steps in between, because one crew more often changes no whole star.
- **Targets come first.** The design says for most choices how often each answer should be right: between 20 and 80 of 100 cases, and the choice has to matter in half of them.
- All numbers are from 600 runs for each player: 200 with dice from 0, and 400 from 50000. **The first 200 alone would have fooled us:** in them "yes" to the freighter was right in 95 of 100 cases, in the other 400 in 84.
- To repeat, in `game/`: `node play/bots.ts --games 200`, then with `--games 400 --from 50000`, and both again with `--first`. One to two minutes each.

## Result 1: the two programs agree

| Check | How much | Differences |
|---|---|---|
| The game against the simulation, the last rules of that version | 8,000 runs, 269,000 turns. 616,000 commands were legal, and 816,000 had to be refused | 0 |
| The same before the last repairs | 27,400 runs, 874,000 turns | 0 |
| A third program, which an AI wrote from the text alone | 7,800 runs, 243,000 turns | 0 |

**Would the check notice a mistake?** 215 rules in copies of the game were broken on purpose. The tests found 208, and the other 7 change nothing that a player could ever see. In copies of the simulation, 206 of 207 broken rules were found, and 206 of 216 numbers that were wrong by one.

**The words were checked too.** 14,000 states of the page were drawn and read by a program. What the page says about the next landing, about hunger, and about the price of a delivery comes true each time if the player only flies on.

**What this found:** four mistakes in "Fly on" and in the bonus Scout, and about 180 sentences that were wrong, or said something at the wrong time. All of them are repaired.

## Result 2: thinking pays, and each side can be loved

Stars of nine, on average. In brackets: the class, the worlds, the ship.

| Player | A later campaign | A first campaign |
|---|---|---|
| Searcher | 6.5 (2.1, 1.8, 2.7) | 7.2 (2.5, 1.9, 2.8) |
| Balanced | 5.9 (1.9, 1.5, 2.5) | 6.5 (2.4, 1.7, 2.5) |
| Teacher | 5.7 (2.8, 0.9, 2.0) | 6.6 (3.0, 1.4, 2.2) |
| Founder | 5.3 (1.9, 2.5, 0.8) | 6.0 (2.5, 2.6, 0.8) |
| Captain | 4.5 (1.0, 0.6, 3.0) | 4.9 (1.3, 0.6, 3.0) |
| Asks every colony at once | 5.6 | 6.0 |
| Asks only when a colony is ready | 5.7 | 6.3 |
| Always says yes to an offer | 6.0 | 6.5 |
| Always says no | 5.1 | 5.5 |
| Never sends a container | 3.9 | 4.2 |
| Careless | 3.0 | 4.0 |

- **Nobody loses the ship,** not even the careless player. In a later campaign that one has 1.2 hungry turns and 5 dark ones in a run, and 8 of 24 children are lost.
- **A run without any care ends at 3 stars, a good one at 6 to 7.** Nine stars are rare: only the searcher got them, in 1 of 100 first campaigns, and never in a later one.
- **A recipe that never looks at the ship** ends 2.2 stars behind the balanced player. 192 of them were tried.
- **One side alone costs a little.** Who loves the class or the worlds ends less than one star behind. Who loves only the ship ends more than one star behind.

## Result 3: most choices are questions

How often each answer is the better one, in 100 cases. The rest made no difference. A later campaign, then a first one.

| Choice | Yes, later | No, later | Yes, first | No, first |
|---|---|---|---|---|
| The broken ship | 61 | 22 | 58 | 22 |
| The sleepers | 61 | 30 | 68 | 23 |
| The mine | 51 | 37 | 34 | 58 |
| The quiet valley | 72 | 16 | 70 | 14 |
| The hungry village | 77 | 16 | 72 | 20 |
| The lost settlers | 24 | 66 | 31 | 60 |
| The slow freighter | 71 | 10 | 60 | 13 |
| The old garden | 34 | 8 | 36 | 5 |
| The left world and not the right one | 38 | 37 | 37 | 36 |
| Ask a colony now, and not later | 21 | 67 | 19 | 65 |
| A container for Earth from the hold | 81 | 6 | 73 | 10 |
| The container for a colony, and not for Earth | 67 | 19 | 74 | 13 |

- **What works:** left or right, the broken ship, the sleepers, the mine and the settlers. Good players answer each of them in both ways. The two worlds of a choice differ by 0.4 stars, and the greener one is right in 7 of 10 cases that matter.
- **What is a little too easy:** the slow freighter, the quiet valley, and the hungry village. Of the cases that matter, "yes" is right in 88, 82 and 83 of 100 in a later campaign. **What was done:** the valley costs 5 supplies now and no longer 4, which brings "yes" down to about 70 of 100. A higher price did little for the freighter, so its help now arrives 4 turns later: see the [rules](../builds/02_near-zone/rules.md).
- **What matters too rarely:** the garden. In more than half of the cases nothing changes, because nobody wants to live there anyway.
- **"Ask a colony now, or wait?"** Now is right in about 1 of 4 cases, and it matters in almost 9 of 10. On the day when they land it is 1 of 3. Before this version it was 1 of 7.
- **A container** is nearly always better than none. The question is who gets it.
- **The bonus is a weak question.** Who keeps Grow for the whole run does as well as somebody who chooses at every world. Build and Scout cost 0.3 stars.

**How many people to leave?** 0 is best in 70 of 100 cases, but that depends on the world:

| Dangers that kill | 0 is best | 2 are best | 3 are best | 4 are best |
|---|---|---|---|---|
| None | 15 | 83 | 16 | 1 |
| One | 49 | 31 | 28 | 4 |
| Two | 79 | 3 | 14 | 9 |
| Three or more | 94 | 3 | 0 | 4 |

These are from a later campaign. Two answers can be equally good, so a line can have more than 100.

## Result 4: what was changed because of it

Fifteen AI actors had played the version before, and [their report](../builds/02_near-zone/actors-need.md) names what bored them. Each change was tried in a simulation first.

| Before | Now | Why |
|---|---|---|
| 10 units healed a hurried colony on the same turn, on any turn | It costs the one container that leaves from a world | All 15 found the trick. In a run a simulated player hurried 1.74 colonies and healed 1.71 of them, so a hurry cost nothing |
| Each flight makes it 2 steps worse on Earth | The last two make it 3 steps worse | In the last third nothing was left to decide |
| A workshop saves 2 | 4 | Tearing it down was always the best opening |
| Scout shows 1 more trait, and none without a telescope | 2 more, also without a telescope | Nobody took it |
| The full ship starts with 5 food | 10 | Hungry before the first world, with nothing to do about it |
| The broken ship: 1 crew, or 2 containers | 1 crew for 3 supplies, or 3 containers | The crew was nearly always right |
| The freighter: 3 supplies | 5 supplies | "Yes" was nearly always right. It still is |
| The garden takes 1 danger away | 2 | Nobody wanted it |

**The game became harder by half a star:** the balanced player had 6.4 stars in a later campaign and has 5.9 now, the careless one 3.4 and now 3.0. The targets of the design are 7 for the best and 3 for a newcomer.

## Targets that are not reached

| Target | Result |
|---|---|
| "Yes" is right in 20 to 80 of 100 cases that matter | In a later campaign the freighter has 88, the village 83, the valley 82. In a first one the valley has 83 and the freighter 82 |
| An offer matters in half of the cases | The garden: 42 |
| Asking now is right in 25 to 75 of 100 | 24 in a later campaign, 22 in a first one |
| A newcomer ends at about 3 stars | 4 in a first campaign, which is meant to be gentle |

## What was guessed

- How a newcomer plays. The careless player makes mistakes in every turn, and a person learns.
- That a player who thinks compares the same plans as the balanced one. The searcher finds 0.6 to 0.7 stars more, so there are better plans that the balanced one does not see.
- Steps between the stars. A player sees whole stars only.

## What was not tested

- **Whether it is fun, and whether the letters touch anybody.**
- Whether a person sees the good answer. The simulated players know every rule from the start.
- Two runs in a row by the same player: what they learn, and whether the second one feels new.
- The full game. These numbers count for six worlds and an end with stars.
