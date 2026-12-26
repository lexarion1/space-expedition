# Plan for stage 2 - the first version you can play on a screen

**This was the plan for the first version, a race against a rival.** On 2026-12-26 the need at home took the place of the race: see the [scope](CONTEXT.md) and the [rules](rules.md) of today. The plan stays here because the older reports speak about it.

**Agreed on 2026-12-25,** with all four suggestions below: see [settled](../../decisions/settled.md). What the code followed is in the [rules of the race](rules-race.md). If this plan says something else, those rules count.

## What it is

A small game of 30 turns that you play in a browser window, with plain shapes instead of art. You fly the first stretch away from Cradle, race one rival for three orders, and see at the end who won. Then one key starts a new run with other worlds.

**It must prove:** the race makes you want to play again, now that a computer does the counting and the ship is yours to build.

## One run, as you would play it

1. **Turn 1, launch.** Your ship has 12 hexes, 2 of them empty, and 10 crews of 100 people. Two orders are waiting: "Found a colony" and "Build big". You have materials for one module. What do you build first?
2. **Turn 6, a stop.** You chose this world because 3 of its 5 traits looked good. It has 1 flaw. Leave 3 crews here, and you can send a good claim today. Or fly on and hope for a perfect world, while your rival Ostara is looking too?
3. **Turn 8.** You left them. Your claim reaches Cradle, and it opens the next order: "Grow", for 1,200 people aboard. You read that on turn 10, with only 8 crews left. **The colony that won you one race makes the next one harder.**
4. **Turn 17.** News, 2 turns old: Ostara claimed "Build big". You do not hear how good its claim is. Your hull has 14 hexes, which is a valid claim. One more hex makes it good, but costs 14 materials that you wanted for a farm.
5. **Turn 30, the last turn.** Every open order is decided with the claims that have reached Cradle. You see the containers you won, the ones Ostara won, and the two or three decisions that made the difference.

## What is in it

| Part | In stage 2 |
|---|---|
| Ship | [Hull, modules, neighbours](../../design/city-ship.md), one building at a time, crews you move by hand |
| Stores | [Food, energy and materials](../../design/economy.md), the hold, loading at a stop, hunger |
| Map | Six stops on worlds of the Near zone. [Two routes](../../design/star-map.md) from each stop, with 3 of 5 traits visible |
| Orders | "Found a colony" and "Build big" at the start. "Grow" comes with the first claim |
| Rival | Ostara. It hurries, so you hear from it more often than from Quorum |
| Messages | The full delay of 2 turns, or the slower start of a [first campaign](../../design/messages-and-satellites.md#your-first-campaign). You choose when you start |
| Focus cards | Build, Grow and Scout |
| After a run | The score, the decisions that mattered, one key for a new run |

## What is not in it

| Left out | Why, and what that changes |
|---|---|
| Both kinds of trust | Stage 3. So you cannot force a container open or refuse an order, and there is no mutiny |
| Life of a colony | You leave 3 crews and later hear how many lived. No calls for help, no letters |
| Satellites, tech, crises, broadcasts, a second rival | Stage 3 |
| The focus cards Research and Rest | They would do nothing without tech and trust. For the same reason the lab is closed: its hex is there, and you may turn it into something else |
| Defending a claim | Stage 3, still [open](../../decisions/open.md) |
| Art, sound, a tutorial, saving in the middle of a run | Later. A run is short |

## Two changes to the roadmap, and why

The [roadmap](../roadmap.md) has two orders, "Grow" and "Build big", in the four stops of the Near zone. I tried exactly that in a [simulation](../../research/near-zone-check.md), and it is not a good game yet:

- **"Grow" has one obvious answer.** Claim as soon as you can. Players who wait for more people earn next to nothing.
- **Four stops are too short.** You know both results around turn 32, but the Near zone ends at about turn 21.

So I suggest three orders with a simple "Found a colony" among them, and 30 turns. Then no order has an obvious answer: for each of them, the second-best choice earns 85% to 100% of the best one. It also brings in leaving people behind, which is the heart of the game.

**What this does not fix:** the delay is still quiet. For most orders you send your own claim before you read of the rival's. Stage 2 shows whether the ship and the race are fun. The delay gets its real test in stage 3, with two rivals and satellites.

## What the screen shows

One screen, no menus to dig through.

```
+----------------------------------------------------------------+
| Turn 17 of 30    Food 14 (-2)   Energy 9 (-1)   Materials 22   |
+-------------------------------+--------------------------------+
|                               | NEWS                           |
|                               |  2 turns old: Ostara claimed   |
|        your ship,             |  "Build big"                   |
|        seen from above        |--------------------------------|
|                               | ORDERS                         |
|   click an empty hex: build   |  Build big: send by turn 23    |
|   click a module: move crews  |   now valid, good in 1 turn    |
|                               |   [ Claim now ]                |
+-------------------------------+--------------------------------+
| Route: 4 turns to the next stop      Coming: hull hex, turn 18 |
|                                                    [ Fly on ]  |
+----------------------------------------------------------------+
```

- **Old news looks old:** the older a message, the paler it is, and its age stands next to it.
- **"Claim now or wait" is one line:** what your claim is worth now, what it could become, and when.
- **Fly on** skips quiet turns until something needs you.
- **At a stop** a panel opens for loading, leaving people, the focus card and the route.

## How it is made

| Question | Suggestion | Why |
|---|---|---|
| Engine | TypeScript with Phaser for the ship and the map, plain web pages for news and orders | It runs in a browser with one command now, and can become a Steam game for all three systems later. Much of this game is text, and web pages show text best |
| Where | A new folder `game/` in this workspace | Design and code stay side by side |
| Rules | Their own part, without any graphics | The same rules then serve the screen, thousands of simulated runs, and AI actors who play by text |
| Numbers | Read from the tables in `design/` | A number keeps one home. Change it there, and the game follows |
| Messages | Each one keeps the turn it was sent and the turn it arrives. What is true and what you know are stored apart | The screen can never show news too early by mistake |
| A run | Is one starting number and the list of your actions | So any run can be replayed exactly, to check the counting or to find a fault |

## The steps

Each step ends with something you can look at. I go on to the next one only when its check is met.

| Step | What I make | It is done when |
|---|---|---|
| 1. Written rules | The scope file of this build, the [technical plan](../../design/technical.md), the [interface](../../design/interface.md), and the launch ship hex by hex | Every rule the code needs has one written answer |
| 2. Rules | The whole run without graphics, with tests | Simulated runs agree with the [simulation](../../research/near-zone-check.md), and every replay ends the same way |
| 3. AI actors | Eight actors play by text, like in the paper test. Then a report, and repairs | At least 6 of 8 want a second run, and no order has an obvious answer |
| 4. Screen | Ship, orders, news, routes, plain shapes | I can play a whole run with the mouse in the browser, and it ends like the same run without graphics |
| 5. Comfort | Fly on, the end screen, a new run with one key, a log line for every turn | A quiet turn costs one key, and a new run starts at once |
| 6. Verdict | The report and one yes or no question for you | You answer it |

## What could go wrong

| Risk | How I notice | What I do |
|---|---|---|
| It feels like menus | Actors or you click the same thing every turn | Cut or automate that part |
| You cannot really lose | In the simulation no ship was lost in 30 turns | Watch whether Ostara is pressure enough. If not, raise the prices |
| Food and energy are the same question twice | The log shows that players never choose between them | Merge them. This is already [on trial](../../design/economy.md#on-trial-in-stage-2) |
| It grows too big | Something is needed that is not in the first table | It goes to [parked ideas](../../decisions/parked.md), not into the build |

## What was asked

The first answer was the suggestion, and Alexander took all four.

1. **Three orders and 30 turns?** Or keep the roadmap's two orders and four stops, knowing that "Grow" is an easy answer.
2. **The race as in the paper test?** The first claim stays first for good, it opens the next order, and being first pays more if you dared to wait. Example: you claim "Build big" on turn 15 with a good claim. You keep the bonus for being first, even if Ostara later wins the order with a perfect one.
3. **TypeScript with Phaser?** It means installing Phaser and a few building tools from npm, the public package store, into `game/`.
4. **Who decides whether it is fun?** The roadmap says: you start a second run without being asked. AI actors play first and find the faults. Then you play on the screen when you feel like it. If you want to decide from reports only, the check must become something actors can answer, and it will say less about fun.

Three questions about antennas and satellites also have "stage 2" next to them. There are no satellites in this build, so they moved to stage 3.
