# Simulated playtest - four rounds of AI personas, one round of a program, 2026-12-24

**No person plays this test. Alexander decides from this report,** and writes the verdict in [playtest.md](playtest.md). AI players cannot feel fun or tension, so trust this most about broken rules, dead turns and moves that always win, and least about fun.

## In short

- **Rounds 1 and 2 fail the pass criteria.** Nobody hesitated twice in Game 1, and only one persona ever preferred it.
- **Round 2 fixed the ending, not the core problem.** In Game 1 you claim, and then you wait 10 to 14 turns with nothing to do.
- **What happened next:** Alexander adopted both changes the same day, plus a third: turn over a new order as soon as you claim one.
- **Round 3 tested the rules and the choices that were still open.** One new rule helped, and it is now in the rules: pay 4 supplies to raise a claim one grade. See [round 3](#round-3-the-current-rules-and-the-open-choices).
- **Round 4 played the current rules with 8 new personas: better, but not a clear yes.** 5 of 8 hesitated twice in Game 1 by their own count, and 3 of 8 liked it more than Game 2. The empty middle is mostly gone. The last third is empty again. See [round 4](#round-4-eight-personas-with-the-current-rules).
- **Round 5 tried three new rules: the first claim stays first, antennas beat the delay, and hunger is a choice.** Again 3 of 8 liked Game 1 more, but not the same three. Antennas won over three of the four casual players. The veterans and rule breakers found the delay too easy to solve, and their game was over by turn 11. See [round 5](#round-5-first-stays-first-antennas-and-hunger).

## Rounds 1 and 2

| | Round 1 | Round 2 |
|---|---|---|
| Rules | The paper rules before these changes, 10-turn countdown | The same, with two changes |
| Rival's quality | Told with the news | Hidden until the order is decided |
| Last turn | 30 | 20, then every RESULT on the track is decided |

Each round had four new players with the same four personalities, shuffles and dice. They knew the rules, but not the pass criteria or that there was another round. A referee program did the shuffling, rolling and counting. All 16 games were replayed from their logs, every score matched, and no player opened the hidden cards.

## Results

| Persona | Score, round 1 (G1 / G2) | Score, round 2 | Fun, round 1 | Fun, round 2 |
|---|---|---|---|---|
| Strategy veteran | 20 / 29 | 23 / 22 | 3 / 3 | 3 / 2 |
| Calm explorer | 25 / 28 | 25 / 28 | 2 / 3 | 3 / 4 |
| Impatient newcomer | 23 / 35 | 23 / 29 | 2 / 3 | 3 / 4 |
| Rule breaker | 25 / 33 | 20 / 30 | 3 / 3 | 2 / 3 |

| Pass criteria from [CONTEXT.md](CONTEXT.md) | Round 1 | Round 2 |
|---|---|---|
| Hesitated at least twice in Game 1 | 0 of 4 | 0 of 4 |
| Game 1 was more fun than Game 2 | 0 of 4 | 1 of 4, the veteran |
| Want to play Game 1 again | 2 of 4, once | 4 of 4, once |

| Measured from the logs | Round 1 (G1 / G2) | Round 2 (G1 / G2) |
|---|---|---|
| Turns with nothing left to claim | 38% / 30% | 57% / 24% |
| "Claim or wait" answers less than 65% sure | 3 of 46 / 4 of 39 | 3 of 19 / 5 of 35 |

## What the two changes did

- **Stop after turn 20: keep.** The dead last third is gone, and the fifth order card no longer turns up when it is useless.
- **Hide the rival's quality: keep, with less certainty.** Always waiting for the rival now costs about 3 points in Game 1, where it cost about 1 before. But the veteran lost two perfect claims to a hidden perfect and could do nothing about it.

## What was still wrong after round 2

1. **The middle of Game 1 is empty.** With two orders open and 14 turns until a RESULT, both are soon locked. All four personas named these turns as the most boring in Game 1.
2. **The delay feels like a longer wait,** not like old news. That is the explorer's description, and the others said similar things.
3. **"Claim or wait" is still rarely hard.** The hardest choices were how many crews or supplies to spend.
4. **Forcing a container was never used** in 16 games. Losing the ship was never close.

**Before changing the design because of point 1:** the paper test leaves out building, research and focus cards, which would fill these turns in the real game. The emptiness may belong to the paper version only.

## The third change

**When you claim an order, turn over the next at once,** so two orders are always waiting for your claim. It is now in the [rules](rules.md).

| 4,000 simulated games each, claiming good results | Round 2 rules | Current rules |
|---|---|---|
| Game 1: turns with nothing to claim | 40% | 18% |
| Game 2: turns with nothing to claim | 34% | 13% |
| Orders decided, Game 1 / Game 2 | 3.3 / 3.7 | 4.8 / 4.9 |
| Average score, Game 1 / Game 2 | 18.1 / 22.6 | 18.0 / 22.4 |
| Ship lost in Game 1 | 1% | 4% |

**The score bands stay.** With these rules and careful play in Game 1, about 20% of games score under 15 and about 20% score 23 or more.

## Tricks that did not hold up

Tested with simple strategies over thousands of games.

- **Never claim a colony order, settle it again and again** (breaker, veteran, explorer): 3 to 10 points worse when done all game. Done only at the end, it added about 2 points in round 1 and at most half a point in round 2.
- **Let the rival claim, then answer with perfect** (breaker): 4 to 7 points worse.

## Round 3: the current rules, and the open choices

A program played the paper test, not a persona. Before each choice it tried every option 150 times on the same dice, and took the best. A claim choice counts as **close** if claiming, waiting or raising end within half a point of each other, and the result still matters. That is the nearest a program gets to "I really cannot decide".

1,200 games for each row. Differences under 3 points may be noise.

| Rules | Game 1s with 2 or more close claims | Close claims in Game 1 / Game 2 | Turns with no order left to claim | Average score, Game 1 / Game 2 |
|---|---|---|---|---|
| **Rules before the raise** | 20% | 0.9 / 0.7 | 9% | 22 / 27 |
| **Raise a claim:** pay 4 supplies when you claim, for one grade more | **35%** | 1.2 / 1.0 | 8% | 24 / 29 |
| Raise, and forcing a container costs 1 trust | 35% | 1.3 / 1.0 | 8% | 24 / 29 |
| Raise, and late claims count: the track runs to box 34 | 31% | 1.2 / 1.0 | 2% | 25 / 29 |
| Late claims count, nothing else | 20% | 0.9 / 0.7 | 2% | 24 / 27 |
| Colony graded by survivors, not by flaws | 11% | 0.6 / 0.7 | 9% | 22 / 27 |
| No reward for being first | 19% | 0.8 / 0.8 | 8% | 22 / 25 |
| Rival's grade told with the news | 24% | 1.0 / 0.7 | 10% | 23 / 28 |
| The next order opens only when one is decided | 2% | 0.3 / 0.3 | 35% | 21 / 25 |
| One job on each turn without a stop, instead of the printed gifts | 23% | 0.9 / 0.7 | 11% | 25 / 28 |

- **Without the raise there was about one close claim in a game.** The gate asks for two marks. A person may hesitate more often than a program, so this is a warning and not a verdict.
- **The delay does make the choice a little harder.** Game 1 has more close claims than Game 2.
- **Raising a claim is the only rule that clearly helped.** It held with four sets of dice. A price of 3 works as well as 4, and from 5 up the effect fades.
- **Grading a colony by its survivors made the choice easier,** not harder. This was the earlier suggestion in [open](../../decisions/open.md), and it is corrected there.
- **Opening the next order at once is right.** It is the third change from above.
- **The jobs filled the turns, but hardly mattered.** The job was +2 supplies, a third of a crew or a third of a fix. In 82% of cases the two best jobs were within half a point.
- **Forcing a container never pays at 2 trust,** because 2 trust are 2 points. At 1 trust it was used about once in 3 games.
- **From turn 17 a claim in Game 1 no longer counts,** unless the rival claimed first: its RESULT would fall after box 30. Letting late claims count fixes that, but does not make choices harder.

Also tried in 400 to 500 games each, with no gain: a rival that claims faster, 3 orders open at once, a shorter or longer time to answer, bigger rewards for better claims, 2 containers for being first, 1 trust lost for a beaten claim, and a rival whose grade grows with time.

**What the program assumed:** you settle only for an open order, once per stop. Crews may leave after you claim "Grow the city". If the rival's RESULT falls on the same turn as yours, you were first. The Star map shows 4 planets instead of 2 at the next two stops. The program is `_tools/paper_test.c`: see [tools](../../_tools/CONTEXT.md). Run it with `raise=0` for the rules before the raise.

**What happened next:** Alexander added the raise to the [rules](rules.md) the same day. The row "Raise a claim" now shows what to expect from the current rules.

## Round 4: eight personas with the current rules

The same four personalities, twice each. Seat A played Game 1 first, seat B played Game 2 first, with the same cards and dice. The players ran on three different AI models. They knew the rules, but not the pass criteria, the other players or what was tested.

A new referee program ran the games. All 16 games were replayed and counted a second time by separate code, and every score matched. The logs show that no player opened a hidden card.

### Results

| Persona and seat | Score, Game 1 / Game 2 | Fun | Hesitated, own count | Liked more |
|---|---|---|---|---|
| Strategy veteran A | 24 / 24 | 3 / 3 | 1 / 1 | Game 1, slightly |
| Strategy veteran B | 24 / 24 | 3 / 3 | 0 / 2 | Game 1 |
| Calm explorer A | 12 / 17 | 3 / 3 | 2 / 2 | Game 2 |
| Calm explorer B | 13 / 11 | 3 / 3 | 3 / 2 | Game 2 |
| Impatient newcomer A | 16 / 20 | 3 / 4 | 4 / 3 | Game 2 |
| Impatient newcomer B | 8 / 10 | 1 / 2 | 0 / 1 | Game 2 |
| Rule breaker A | 20 / 31 | 3 / 3 | 2 / 2 | Game 2 |
| Rule breaker B | 22 / 24 | 4 / 3 | 3 / 3 | Game 1 |
| **Average** | **17.4 / 20.1** | **2.9 / 3.0** | **1.9 / 2.0** | **3 of 8 liked Game 1 more** |

| Pass criteria from [CONTEXT.md](CONTEXT.md) | Round 4 |
|---|---|
| Hesitated at least twice in Game 1 | 5 of 8 by their own count. During play, all 8 together made only 1 mark in Game 1 |
| Game 1 was more fun than Game 2 | 3 of 8 |
| Want to play Game 1 again | 6 yes, 1 maybe, 1 no |
| All three | 1 of 8, rule breaker B |

| Measured from the logs | Round 2 (G1 / G2) | Round 4 (G1 / G2) |
|---|---|---|
| Turns with nothing left to claim | 57% / 24% | 14% / 6% |
| "Claim or wait" answers less than 65% sure | 3 of 19 / 5 of 35 | 7 of 38 / 5 of 45 |

### What got better

- **The middle of Game 1 is no longer empty of orders.** Opening the next order at once did that.
- **The delay can make "claim or wait" hard.** Rule breaker B held a ready relay claim for three stops and called it "a real gamble". But this one player gave 4 of the 7 unsure answers, two of them about that order. Veteran B "never had a good reason to hold a ready claim".
- **Taste mattered more than order.** Both veterans liked Game 1 more, and all explorers and newcomers liked Game 2 more, whichever came first. Only the breakers split, and each liked their second game. In all, 5 of 8 liked their second game more, so practice may play a part.
- **No blind recipe wins.** Veteran A and rule breaker A suspected that you should claim at once, raise and go broke. Played without thinking in 2,000 games, it loses the ship in 58% of Game 1s. In Game 1, claiming at once and waiting for a good claim score about the same: 14.4 and 14.8, without raising.

### What is still wrong in round 4

1. **The last third is empty.** In Game 1, 6 of 8 players made no claim after turn 14. Supplies, crews and fixes are then worth nothing. In round 3, letting late claims count cut the turns with nothing to claim from 8% to 2%, but did not make choices harder.
2. **Hunger is not a choice.** Ships went hungry on about 4 turns in a game. Missing 1 supply costs the same trust as missing 3, so a broke player stays broke. Five players asked for another price, or for something to do about it.
3. **First place can flip after your claim.** In 5 of 8 Game 1s, news that came after the player's claim still made the rival first, 8 times in all. The rule is consistent, but it felt unfair or unclear to four players. After this round the rules said so in one sentence, and after round 5 the rule itself [changed](#first-stays-first-keep).
4. **"Grow the city" hardly works.** It turned up in 15 games and was claimed once. The other orders take the crews it needs, and skipping it costs only 1 trust.
5. **A perfect claim that is first cannot lose.** Three players said that going for perfect is always the best answer.
6. **News is one dry sentence.** Both explorers wanted to hear from the people they left behind.

### The empty ship

Rule breaker A left 6 of 7 crews on a heavy world on turn 14 of Game 2, for a perfect claim, and flew on with one. **It pays,** because crews aboard score nothing at the end. Simple strategies that leave all but 1 crew behind from turn 12, in 2,000 games each:

| Rule, keeping 5 crews aboard before turn 12 | Gain in Game 1 / Game 2 |
|---|---|
| As written | +2.4 / +2.7 |
| At least 3 crews must stay aboard | +1.7 / +2.3 |
| 1 point for every 2 crews aboard at the end | +1.1 / +1.4 |
| 1 point for every crew aboard at the end | −0.2 / +0.2 |

**No fix is free.** Only the last one stops the trick, but it pays for doing nothing: newcomer B claimed nothing in Game 1 and would go from 8 points to 22. In the full game the trick should be weaker, because Chapter 2 still needs those crews. That is not tested.

### Faults of the referee, not of the rules

- It took upkeep on quiet turns without printing it. Both newcomers thought that supplies had gone missing.
- It asked about a claim again only when something had changed. Rule breaker B wanted to claim on turn 7 of Game 2 and was not asked.
- It offered a relay with 1 crew aboard, without a warning that this loses the ship. Nobody did it.
- Its commands were hard to type. Newcomer B's low scores and low fun are partly about that.

## Round 5: first stays first, antennas, and hunger

Three rules on trial. Alexander added the first one to the [rules](rules.md) after this round. The other two are not in them.

| Rule | How it worked | Where it came from |
|---|---|---|
| **First stays first** | The first claim you know of stays first. Later news never changes that. A better claim can still win the order | Alexander: "you claim, it's yours, and Cradle knows this" |
| **Antennas,** only in Game 1 | 2 supplies at any stop. Each makes messages 1 turn faster, so 2 make them instant. A relay for the relay order counts as one too | Alexander: more antennas, faster messages, maybe even instant |
| **Hunger is a choice** | You cannot pay the upkeep: lose 1 of your crew's trust, or 1 crew leaves | Round 4 |

The same four personalities, seats, AI models, cards and dice as round 4. The referee was better: it shows the upkeep, and it explains its commands. All 16 games were counted twice, and no player opened a file.

### Results of round 5

| Persona and seat | Score, Game 1 / Game 2 | Fun | Hesitated, own count | Liked more | In round 4 |
|---|---|---|---|---|---|
| Strategy veteran A | 19 / 23 | 2 / 3 | 1 / 2 | Game 2 | Game 1 |
| Strategy veteran B | 22 / 24 | 2 / 3 | 0 / 0 | Game 2 | Game 1 |
| Calm explorer A | 24 / 15 | 3 / 2 | 2 / 2 | Game 1 | Game 2 |
| Calm explorer B | 16 / 23 | 2 / 3 | 1 / 1 | Game 2 | Game 2 |
| Impatient newcomer A | 22 / 18 | 3 / 2 | 0 / 1 | Game 1 | Game 2 |
| Impatient newcomer B | 28 / 19 | 4 / 3 | 4 / 3 | Game 1 | Game 2 |
| Rule breaker A | 24 / 37 | 3 / 4 | 3 / 3 | Game 2 | Game 2 |
| Rule breaker B | 23 / 32 | 3 / 3 | 3 / 2 | Game 2 | Game 1 |
| **Average** | **22.2 / 23.9** | **2.8 / 2.9** | **1.8 / 1.8** | **3 of 8 liked Game 1 more** | 3 of 8 |

| Pass criteria from [CONTEXT.md](CONTEXT.md) | Round 4 | Round 5 |
|---|---|---|
| Hesitated at least twice in Game 1, own count | 5 of 8 | 4 of 8 |
| Game 1 was more fun than Game 2 | 3 of 8 | 3 of 8 |
| Want to play Game 1 again | 6 yes, 1 maybe, 1 no | 5 yes, 2 maybe, 1 no |
| All three | 1 of 8 | 1 of 8, impatient newcomer B |

| Measured from the logs | Round 4 (G1 / G2) | Round 5 (G1 / G2) |
|---|---|---|
| "Claim or wait" answers less than 65% sure | 7 of 38 / 5 of 45 | 9 of 31 / 9 of 55 |
| Turns with nothing left to claim | 14% / 6% | 14% / 8% |
| Players without a claim after turn 14 | 6 / 6 | 4 / 0 |

### First stays first: keep

- **Nobody felt cheated.** The old rule would have made the rival first 9 times in these eight Game 1s. Four players complained about it in round 4, and none in round 5.
- **It does no harm.** With simple strategies Game 1 gets about 1 point better.
- **It also takes some doubt away.** Veteran B: "If you can be first, claim at once. If you are second, waiting until LAST is free."
- **The first claim should not win the whole order.** With that rule, 9 of 20 turns would have no order left to claim.

### Antennas: loved by casual players, too easy for experts

- **Both newcomers loved them.** Newcomer B: "the antennas made the wait feel like a thing I could fix instead of a thing that happened to me".
- **They can save a late claim.** Explorer A built a relay on turn 20, and it brought the last claim home in time.
- **The experts shrugged.** Veteran A never wanted one. Veteran B called the first "an easy buy" and the second "never worth it". Rule breaker B lost the delay by turn 8, because the relay order gives an antenna for free.
- **Why:** faster news never changed what they did. They had claimed all they could reach by turn 11, on turns 7, 7, 8 and 11.

### Hunger as a choice: not worth a rule

- **It was rarely a choice.** Ships went hungry 59 times. 16 times there was only 1 crew aboard, so nothing to choose. In the other 43 cases players lost trust 35 times.
- **It felt like a toll.** Three players used that word or said there was no real choice. Veteran A did like it, as long as there were crews to lose.
- **It makes going broke safer.** For simple strategies, "claim at once, raise, go broke, and let crews leave" scores 19 in Game 1, as much as careful play. With trust as the only price it scores 10, and loses the ship in 56% of the games.

### Two tricks that work

Both rule breakers used them in Game 2, and scored 37 and 32. From 23 on a score is excellent.

1. **Two colonies for one order.** Leave the order unclaimed, settle twice, then claim. The second strong colony gives 2 points and 1 trust. Simple strategies gain nothing from doing it always, so it needs a good moment.
2. **Once the rival is first, waiting is free.** You keep a finished claim until LAST and lose nothing. Rule breaker A: "his news should scare me and it relaxed me."

### What is still wrong after round 5

1. **The end is empty for good players.** All four veterans and rule breakers asked for more orders, or for a use for leftovers. Rule breaker B finished with 12 useless supplies.
2. **The delay changes no choice for experts.** It costs a few turns, and then it is gone.
3. **"Grow the city" is still a tax.** It was claimed in 5 of 16 games, more than in round 4, but five players called it hopeless or out of reach.

### Faults of the referee in round 5

- **It hid a legal move.** On turn 17 of Game 1, explorer B wanted to settle and leave an antenna at the same stop. The antenna would have brought the claim home in time, but the table did not offer the colony. With that move they score 24 instead of 16. The program is fixed, and nobody else lost a move.
- It did not say that "wait" always asks again on the last turn that counts. Two players were not sure.

## Rules that still need a sentence

- Both RESULTs on the same turn: who was first?
- May you claim between two stops? The rules say so only for Grow the city.
- May you settle without an open order, or after claiming it? More than one colony per stop, or per order? Two colonies for one order is now a [real trick](#two-tricks-that-work).
- "3 crews" on a heavy world: left there, or surviving?
- After you claim Grow the city, may those crews leave the ship?
- From turn 17 a claim in Game 1 does not count, unless the rival claimed first. Say so on the page.
- What does the Star map do with fewer than 5 cards in the pile?

## Limits

- Round 3 counts close choices, not fun. Its player knows the odds better than any person does.
- In rounds 1 and 2 all personas ran on the same AI model, and Game 1 always came first. Round 4 used three models and both orders, but 8 players are still few, and a personality never changed its model.
- One shuffle per persona and game. In round 4 both seats of a personality shared it. A difference of 1 in fun may be noise.
- Round 4 is not a clean comparison with round 2: the rules, the referee and the models all changed.
- The strategies in round 4 are simple and do not adapt to a new rule.
- The referees skipped quiet turns and did the counting. Bookkeeping on paper may feel worse.
- In round 1 the referee once allowed a claim before the work at a stop (breaker, Game 2, turn 5). Round 2 did not.
- Round 5 changed three rules at once, so it cannot say for certain which one did what. The clearer referee may explain part of the higher scores too: Game 2 went up almost as much as Game 1.
- Six of the eight players changed their favourite between rounds 4 and 5. Some of that is the rules, and some may be chance.
- Rounds 4 and 5 can be counted again: the program and every game are in `_tools/table/`. See [tools](../../_tools/CONTEXT.md).
- **Corrected on 2026-12-24:** round 4 first said 8 of 38 unsure answers in Game 1. It was 7.
