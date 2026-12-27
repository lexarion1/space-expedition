# Need check - is "who goes short?" a real question on every world?

Run on 2026-12-27, on the [rules](../builds/02_near-zone/rules.md) of stage 2 with many suns, the black hole, five ships and [improvements](../design/tech-and-scientists.md#improvements). A simulation can say whether a choice has two good answers. It cannot say whether the choice is fun: for that see [what the actors made of it](../builds/02_near-zone/actors-need.md).

The version before, with one sun and four bonus cards, was checked on 2026-12-26. What was learned there stands in [the last table](#result-4-what-was-changed-because-of-it).

## Question

1. Does the program do what the text says?
2. Is every choice a question, so that both answers are right for some ship?
3. Does thinking pay, and may a player love one side without losing?
4. Is there a trick that always wins?

## Method

- **Two programs, written apart from the same text:** the [game](../game/CONTEXT.md) and the simulation in `_tools/need.py`. Both get the same commands on the same worlds, and after every turn both must have the same ship, the same colonies and the same class.
- **Fourteen simulated players** in `game/play/bots.ts`. The *balanced* one compares plans and takes the best for all three sides. The *teacher* loves the class, the *founder* the worlds, the *captain* the ship. The *careless* one stands for a newcomer: it looks at nothing before it flies. The *searcher* tries many plans to the end of the run, which no person could do.
- **Each choice is played twice.** The balanced player stops there, gives one answer, and plays on. Then the same with the other answer, on the same worlds. The better answer is the one with more stars at the end. For this the stars have steps in between, because one crew more often changes no whole star.
- **Targets come first.** The design says for most choices how often each answer should be right: between 20 and 80 of 100 cases, and the choice has to matter in half of them.
- **How many runs:** the choices of a later campaign are from 600 runs, those of a first one from 400. The stars are from 400 and 300 runs for each player, and from 60 and 40 for the searcher. **Fewer would fool us:** in the first 200 runs "yes" to the freighter was right in 91 of 100 cases that matter, in all 600 in 59.
- To repeat, in `game/`: `node play/bots.ts --only choices --games 600`, and `--only people --games 400`, both again with `--first`. One to two minutes each.

## Result 1: the two programs agree

| Check | How much | Differences |
|---|---|---|
| The game against the simulation, before the numbers changed | 3,000 runs. 147,000 commands were legal, and about 1,220,000 more were tried | 0 |
| The same with odd worlds | 1,000 runs | 0 |
| The same with the numbers of today | 1,600 runs, 43,000 turns. 195,000 commands, and 125,000 of them had to be refused | 0 |

**Would the check notice a mistake?** 130 rules in copies of the game were broken on purpose, and all 130 were found. A machine made about 1,500 more. Those that nobody found were read one by one: the real holes have tests now, and the others change nothing that a player could see.

**The words were checked too.** 340 random runs made 3,006,000 promises on the page: what happens at the next landing, what a room costs, what a delivery saves. After the last repairs none of them was wrong.

**Is there a trick?** 172,000 pairs and triples of commands were tried. One gave something for nothing: load all supplies of a world, and only then repair its old garden. It is closed, see [the last table](#result-4-what-was-changed-because-of-it).

## Result 2: thinking pays, and each side can be loved

Stars of nine, on average. In brackets: the class, the worlds, the ship.

| Player | A later campaign | A first campaign |
|---|---|---|
| Searcher | 7.3 (2.9, 2.3, 2.1) | 7.7 (3.0, 2.4, 2.3) |
| Balanced | 6.4 (2.4, 1.8, 2.1) | 6.9 (2.7, 2.0, 2.2) |
| Teacher | 6.3 (2.8, 1.8, 1.8) | 7.0 (2.9, 2.0, 2.1) |
| Founder | 6.1 (2.2, 2.8, 1.0) | 6.7 (2.5, 2.9, 1.3) |
| Captain | 5.5 (1.7, 0.8, 2.9) | 6.2 (2.1, 1.2, 2.9) |
| Improvements first | 6.1 | 6.6 |
| Never an improvement | 5.4 | 5.9 |
| Asks every colony at once | 5.5 | 5.7 |
| Asks only when a colony is ready | 6.3 | 6.8 |
| Always says yes to an offer | 6.0 | 6.6 |
| Always says no | 6.0 | 6.4 |
| Always sends a container | 6.5 | 6.9 |
| Never sends a container | 5.3 | 5.8 |
| Careless | 3.1 | 3.5 |

- **Nobody loses the ship,** not even the careless player.
- **A run without any care ends at 3 stars, a good one at 6 to 7.** Nobody got all nine.
- **One side alone costs a little.** Who loves the class or the worlds ends close to the balanced player. Who loves only the ship ends almost one star behind.
- **Improvements are worth about one star,** and always buying them first is no better than buying them when they help.
- **"Always send a container" is as good as thinking about it.** The question at each world is who gets it, and not whether one leaves.
- **A recipe that never looks at the ship** ends 0.7 stars behind the balanced player, if the stars are counted with steps in between. 288 of them were tried. That is closer than the design wants.

## Result 3: most choices are questions

How often each answer is the better one, in 100 cases. The rest made no difference. A later campaign, then a first one.

| Choice | Yes, later | No, later | Yes, first | No, first |
|---|---|---|---|---|
| The broken ship | 62 | 32 | 65 | 27 |
| The sleepers | 70 | 28 | 76 | 20 |
| The mine | 36 | 56 | 33 | 61 |
| The silent station | 13 | 45 | 16 | 37 |
| The drifting engine | 28 | 45 | 34 | 51 |
| The slow freighter | 29 | 20 | 47 | 18 |
| The quiet valley | 68 | 25 | 70 | 19 |
| The hungry village | 49 | 46 | 46 | 48 |
| The lost settlers | 35 | 55 | 32 | 60 |
| The old garden | 55 | 15 | 55 | 13 |
| The left world and not the right one | 46 | 45 | 46 | 44 |
| Ask a colony now, and not later | 19 | 79 | 14 | 85 |
| A container for Earth, or none | 56 | 10 | 50 | 11 |
| The container for a colony, and not for Earth | 29 | 28 | 22 | 33 |

- **Every offer is a question now.** Of the cases that matter, "yes" is right in 22 to 78 of 100 in a later campaign. In a first one it is 30 to 81.
- **Left or right** is the best question of all. The two worlds differ by about half a star. The one with fewer dangers that you can see is right in only 2 of 3 cases.
- **"Ask a colony now, or wait?"** Waiting is right in 4 of 5 cases. If children would be lost at the next landing, now is right in 28 of 100.
- **What matters too rarely:** the slow freighter, in 48 of 100 cases. It is also the rarest offer.

**How many shall live on a world?** That depends on the world. How often each number is best, in 100 worlds:

| Crews that would die | Nobody stays | 1 crew lives | 2 crews live |
|---|---|---|---|
| None | 5 | 52 | 48 |
| One | 25 | 45 | 40 |
| Two | 59 | 35 | 30 |
| Three or more | 85 | 20 | 17 |

These are from a later campaign. Two answers can be equally good, so a line can have more than 100.

## Result 4: what was changed because of it

Each change was tried in a simulation first. The [numbers of today](../builds/02_near-zone/rules.md) stand in the rules.

| Before | Since 2026-12-27 | Why |
|---|---|---|
| Stars of the worlds: 3, 6, 9 points | 2, 4, 7 | A careful player ended with 4 points, so this side gave 0.9 of 3 stars |
| Stars of the ship: 10, 12, 14 crews | 8, 12, 16 | It gave 2.8 of 3 stars almost by itself |
| Stars of the class: 15, 19, 23 children | 12, 18, 23 | A newcomer loses about 9 children, and just missed the first star |
| The hungry village, No: 1 crew | 3 crews | Yes was right in 93 of 100 cases that matter |
| The silent station: 10 knowledge, or 2 steps for Earth | 20 knowledge, or 1 step | Yes was right in 12 of 100 |
| The lost settlers, Yes: 1 crew | 2 crews | Yes was right in 20 of 100 |
| The sleepers, No: 2 steps | 3 steps | With the new stars of the ship, Yes would have been right in 82 of 100 |
| The broken ship and the quiet valley: No does nothing for Earth | No helps Earth by 1 step | Yes was right in 85 and 89 of 100, and no other number changed that |
| Every improvement of level 2 costs 8 | The lab costs 10, the engines 12 | They were the first purchase in up to 43 of 100 runs |
| Nursery: a new crew every 4 turns | Every 5 turns | It was better than the Sleeping hall in 80 of 100 cases |
| The old garden takes the supplies of its dangers with it | The supplies stay | Who loaded first and repaired then won 2 supplies |
| A flight stops for each improvement that you can pay | Only the first time, and not if one turn before you could pay for another one of its level | With three prices it would stop on three turns, one after the other. In 200 simulated runs the stops for knowledge fell from 4.4 to 2.1 per run, and the empty ones from 1.1 to 0.3 |

What the version before had taught, on 2026-12-26: a hurry must not be healed at the same stop, help has to cost the one container of a world, and tearing down the workshop must not be the best opening.

## Targets that are not reached

| Target | Result |
|---|---|
| "Yes" is right in 20 to 80 of 100 cases that matter | Reached in a later campaign. In a first one the garden has 81 |
| An offer matters in half of the cases | The freighter: 48 |
| Asking now is right in 15 to 50 of 100 | 19 in a later campaign, 14 in a first one |
| No blind recipe comes closer than 1 star, with steps in between | 0.7 |
| Every improvement of level 2 is worth its price for somebody | Hot core pays only when Earth needs medicine, and Second bench only just |

## What was guessed

- How a newcomer plays. The careless player makes mistakes in every turn, and a person learns.
- That a player who thinks compares the same plans as the balanced one. The searcher finds about 0.9 stars more, so there are better plans that the balanced one does not see.
- Steps between the stars. A player sees whole stars only.

## What was not tested

- **Whether it is fun, and whether the letters touch anybody.**
- Whether a person sees the good answer. The simulated players know every rule from the start.
- Two runs in a row by the same player: what they learn, and whether the second one feels new.
- The full game. These numbers count for six worlds and an end with stars.
