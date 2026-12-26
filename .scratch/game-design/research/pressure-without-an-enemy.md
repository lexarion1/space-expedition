# Pressure without an enemy

Ticket: [01](../issues/01-pressure-without-an-enemy.md). Researched on 2026-12-26. This file offers patterns. It does not choose one.

## The question

Which rules make players hurry, hesitate or give something up in games where no opponent races or attacks them? How does the player see it coming, what does waiting cost, and what did people complain about?

## In short

1. **Seedship asks our exact question without a rival.** "Settle here, or fly on for a better planet?" Waiting first makes the next offers better. Later it makes the ship break down more and more often.
2. **A need can grow with days, or with your own size.** The Wandering Village has both and lets the player pick. The studio says growth by days is there to add pressure, and growth by size is there to let you build at your own pace.
3. **A rising bar needs a way to push it back.** In Against the Storm, doing well lowers the Queen's impatience. Players complained about the missions where that stopped working.
4. **Constant wear drew the strongest reaction.** IXION's hull always loses points. The studio wrote that many players wanted a less punishing game, and it moved its difficulty options forward.
5. **Too calm fails too.** One reviewer of The Wandering Village almost never worried about his village and played long stretches at 4x speed.

## The games

| Game | The rule | How you see it coming | What waiting costs | Complaint |
|---|---|---|---|---|
| **Seedship** | At each planet you settle or fly on. Every third flight improves one scanner, so later planets are better. From the 6th flight a breakdown has a 10% chance. It grows by 10 points per flight and stops at 50% ([game code](https://philome.la/johnayliff/seedship/play)) | The state of every system is always on screen. I found no text that tells you the chance grows. Once breakdowns start, the text says the ship is ageing | Colonists, scanners or landing gear. In some breakdowns you choose which system to lose | Damage by [pure chance](https://game-solver.com/seedship/) annoyed a reviewer. One player found a fixed answer: [land within the first 10 planets](https://itch.io/t/499137/easy-decisions) |
| **The Wandering Village** | Your village rides an animal that keeps walking. In Survival mode needs grow with villagers and with days. In Relaxed mode they grow only with villagers ([patch notes](https://store.steampowered.com/news/app/1121640/view/6146943657174025290)) | You see far ahead on the map, so you can choose a road by what lies on it (same patch notes) | In Survival, a village that stands still falls behind. In Relaxed, almost nothing | [Flat rhythm](https://www.thegamesmachine.it/the-wandering-village-pc-ps4-ps5-xbox-one-series-x-s-switch/recensione/), and harder settings did not fix it. Waiting for buildings is [tedious](https://gamingfurever.com/news/reviews/the-wandering-village-review) |
| **Against the Storm** | The Queen's impatience [rises by itself](https://www.pcgamer.com/against-the-storm-review/) and [jumps](https://mssv.net/2024/01/20/against-the-storm/) when villagers die or leave. Reputation [lowers it](https://store.steampowered.com/news/app/1336490/view/5141476355657856068). About 0.255 points a minute, lost at 14 ([wiki](https://wiki.hoodedhorse.com/Against_the_Storm/Queen%27s_Impatience), see the last section) | One bar, always on screen, beside the bar for doing well | A full bar ends the expedition as a failure. The forest also grows more hostile the longer you stay | On some missions reputation was [already full](https://steamcommunity.com/app/1336490/discussions/0/3884974596971607759), so nothing could lower the bar any more |
| **Slipways** | 25 years in all. Each action costs time: 3 months to colonize, 1 for a route or a probe, 2 for most others. Happiness multiplies the final score ([quickstart](https://slipways.net/quickstart)) | The price is known before you act. A later update can show [the time left](https://store.steampowered.com/news/app/1264280/view/4474904295730376795) | Nothing rots. You lose the other thing those months could buy | Many players asked for [no time limit](https://krajzeg.itch.io/slipways/comments?after=55), others defended it. The developer added an [endless mode](https://krajzeg.itch.io/slipways/devlog/233579/slipways-pc-final-release-date-and-roadmap) |
| **Frostpunk** | People complain and you may promise a fix by a date. [Breaking a promise](https://www.pcgamer.com/frostpunk-review/) costs their faith. If hope or discontent hits its limit, one way out is to move it by 15% in [two days](https://www.gamepressure.com/frostpunk/what-happens-when-discontent-or-hope-reach-critical-values/zfad7c), or you are banished | [Forecast marks](https://pixeltwelve.com/guides/frostpunk-beginner-guide-workers-heat-map-screen) for the coming days. A promise shows its terms and its date before you accept | Hope falls or discontent rises. At the end, you lose the city | Everything is [scripted](https://torns-games.blogspot.com/2018/07/frostpunk.html), so there is little reason to replay. A [fixed fall in hope](https://steamcommunity.com/app/323190/discussions/0/1638669204749586199) made one player ask if the game forces you to fail |
| **IXION** | The [hull](https://www.pcgamer.com/ixion-review/) keeps breaking down and repair eats metal. Players also report [-1 stability](https://steamcommunity.com/app/1113120/discussions/0/3720566578374031389) for staying long in one system, until you jump. No trust left means [game over](https://store.steampowered.com/news/app/1113120/view/5059268099251089837) | Players say the numbers are in tooltips, but a reviewer felt the end came [suddenly](https://www.gamesasylum.com/?p=60846) | Metal, then trust, then the game | Slow slides nobody notices: [PC Gamer](https://www.pcgamer.com/ixion-review/) says this "makes reloading preferable to redesigning". One player [quit](https://steamcommunity.com/app/1113120/discussions/0/3735205432024128058/) over the endless hull work |

**What IXION's studio did.** It brought the difficulty options forward because of [requests from players](https://store.steampowered.com/news/app/1113120/view/5121196841288979029). The [custom mode](https://store.steampowered.com/news/app/1113120/view/5138087875094624094) can turn hull decay off.

**Dropped.** *Outer Wilds*: the world resets, but you [keep what you learned](https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system), so being late costs only that trip. *Suzerain*: a [very small budget](https://www.vice.com/en/article/suzerain-game-review/) forces you to give things up, but I found no rule that makes waiting cost something.

## Patterns we could use

The examples about Earth are mine, to show the idea. They are not proposals.

| Pattern | What it could look like for us | The danger for a calm game |
|---|---|---|
| **Waiting helps first, then hurts** (Seedship) | The first turns of waiting show you more about a world. After that, the need at home grows | If the turning point is always the same, players learn it once and stop thinking. Loss by pure chance feels unfair |
| **You choose what to lose** (Seedship) | Earth is short of two things, and one delivery can fix only one | If both choices only hurt, each crisis feels like a punishment |
| **The need grows by days, or by your size** (The Wandering Village) | By days: Earth needs more each turn. By size: each new colony asks for more | By days, no turn is truly quiet. By size, a player can stop growing and nothing happens |
| **A rising bar you can push back** (Against the Storm) | Each delivery lowers Earth's need | A bar that always moves is never calm. If the player runs out of ways to lower it, the end is decided before it comes |
| **Time is the price of each action** (Slipways) | A better claim costs two more turns, and you see that before you choose | It needs a fixed end, and many players dislike that. It also invites [long planning](https://torns-games.blogspot.com/2024/08/slipways.html) |
| **A promise with a date** (Frostpunk) | Earth asks for medicine by turn 20. You may promise, or say no | Several promises can fall due together, which breaks "one crisis per flight". Fixed dates are known on the second run |
| **A last warning with a way out** (Frostpunk) | "Two turns left, and this is what would be enough" | It is stress by design. It feels unfair when a script caused the problem, not the player |

**Quiet turns.** I found no game here that limits itself to one crisis per journey. The closest is Seedship's code, which controls the mix: a flight where nothing happens can't follow another one, and a rare event can't follow a rare event. The same kind of rule could protect quiet turns instead.

**What the complaints share (my reading):** in most of these games people did not complain that waiting had a cost. They complained when the cost was hidden, random, endless, or impossible to answer. Slipways is the exception: there, players disliked the time limit itself.

## Not found or not checked

- **No studio explains why its clock works.** I found no talk or interview on that. The makers of Against the Storm say only that the game needed [a figure who judges the player](https://www.gamedeveloper.com/road-to-igf-2023/how-against-the-storm-managed-to-mix-city-building-and-roguelite-play), and that one streamer shouted at the Queen, not at the timer behind her.
- **The Against the Storm wiki refused to open.** Its two numbers come from search results that quoted the page. They may be old.
- **IXION's penalty for staying too long** comes from players, not from the studio. Some of them said one building cancels it.
- **Frostpunk's rules** come from guides and a review. Its own wiki did not open. I did not check how early the final storm is announced.
- **The Wandering Village:** the reviews do not say which mode was played, except that The Games Machine writes about the story mode and says the harder modes are flat too.
- **Complaints are examples, not counts.** Most are one reviewer or one forum thread. Only IXION's studio speaks of many players itself.
- Nothing in this file comes from memory alone.
