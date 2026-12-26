---
type: system
title: Teams
description: The four kinds of teams that leave the ship, what each trip costs, and what happens when it goes wrong
status: proposal
chapter: all
stage: 3
---

# Teams - who goes, and what you tell them

A team is one crew that leaves the ship under an officer. The player decides whom to send away, how the ship does without them, and what they should do if it gets bad.

**What is chosen:** teams led by people you know replace the squadrons, and an officer can die, argue or stay behind for good. That is [settled](../decisions/settled.md). Everything else below is a proposal, and nobody has played it.

**Supplies keep a promise. A team changes a colony.** Supplies answer a [call](economy.md) at once and risk nobody. Only a team can save settlers, win time, make a weak colony strong, or go back to somebody you let down.

## The four kinds

| Team | The question it asks | What it can do | Work | While it is away |
|---|---|---|---|---|
| Medics | Who needs the doctors more, they or we? | On a new colony 1 crew less dies. Or answer a call about sickness | 2 stops | If [sickness](crises.md) comes, one crew dies, whichever answer you choose |
| Builders | Which colony is worth a head start? | A new colony is [ready](the-need.md#what-a-colony-sends) one stop sooner. Or a struggling one becomes strong. Or answer a call about damage | 2 stops | The ship builds nothing, and broken hexes stay broken |
| Scouts | Is it worth a crew to know more? | Fly ahead: for your next two choices of a route you see all 5 traits of both worlds. Or search a ruin | 1 stop | You see only 1 trait of each world |
| Envoys | Do I go back to somebody I let down? | A colony whose call you ignored counts as answered after all. Or answer a call about a quarrel | 1 stop | Your crew's trust can't go up |

- **Medics can also collect samples** for a [mission](missions.md#the-eight-missions).
- **Each call names its trouble:** sickness, damage or a quarrel, each as likely as the others. Supplies answer all three. A team answers only its own.
- **There is one team of each kind,** because there is one officer for it. So at most four are away, and that is the only limit.

## A trip

1. **Teams leave at a stop.** You need the officer aboard and one crew. The crew may come from a post, which then stands empty.
2. **You pay food for the whole trip** when they leave: see [prices](economy.md#prices).
3. **The help works when you arrive at the next stop.** You read about it later, like all news.
4. **They catch up with the ship.** Their boats are three times as fast. They are back after the stops in "Work", plus one for each stop that the colony lies behind you. Three stops behind is the farthest.
5. **A team needs no slot.** The unit slot is only for satellites now.

**Example of the count:** builders go to a colony one stop behind you. 2 stops of work and 1 for the way, so they are back at the third stop from now.

## What can go wrong

**You see the danger and its reasons before you send anybody.** Each of these adds one:

- The world has a [flaw](planets-and-colonies.md) that your tech can't fix.
- Your news is 2 turns old: the colony lies behind you, and you have no [satellite chain](messages-and-satellites.md).
- It is a ruin.

| Reasons | The screen says | Trouble comes |
|---|---|---|
| None | Safe | Never |
| 1 | Risky | 1 in 3 |
| 2 or more | Dangerous | 2 in 3 |

Most reasons can be removed: fix the flaw, or place satellites. A trip ahead is always safe.

## The parting word

The delay makes this decision different from other games. **When a team is in trouble, it can't ask you.** So you choose before it leaves:

| You say | No trouble | Trouble |
|---|---|---|
| "Come home if it gets bad" | The work is done | Nothing is done, and everybody is back on time. For a call this counts as neither answered nor ignored |
| "Finish it, whatever it costs" | The work is done | The work is done, and the officer is hurt |
| "Stay with them" | The work is done, and nobody comes back | The same. They have the time to deal with it |

- **Hurt the first time:** the officer comes home with a mark that stays for life, and can't lead a team for 2 more stops.
- **Hurt with a mark:** the officer dies there. The crew comes home alone, and it costs [trust](trust.md#numbers).
- **So nobody dies out of nowhere.** You saw the danger, you saw the mark, and you said "finish it".
- **"Stay with them" is for good.** The crew and the officer join the colony. It is strong from then on, and the officer writes its [letters](planets-and-colonies.md#letters).
- **An empty post is filled by a deputy** at the second stop after you lose an officer. Until then the ship does without that team, as if it were away.

## Example

1. **Turn 28, a stop.** You have 9 crews. The world has 2 flaws, and one of them your tech can fix. So 1 crew will die there. You want a strong colony, which takes 3 crews.
2. **With medics it takes only 2,** because nobody dies. But 1 crew goes along as the team, and the medics are away until the second stop.
3. **The screen says:** "Risky. This world has a flaw you can't fix." The doctor already has a mark.
4. **"Finish it"** may cost the doctor's life. **"Come home"** may leave you with a struggling colony. **No medics** means that 100 people die for certain.
5. **Turn 33, the next stop.** An older colony calls: sickness, and the news is 2 turns old. The doctor is still away. You pay supplies, or you leave the call open.

## Which answer is right, and when

| Send them | Keep them |
|---|---|
| You have a crew without a post | Every crew runs a module you need |
| The next flight is quiet | The route has meteors and the builders would be gone, or the beds are full and the medics would be gone |
| Earth is hungry, and the colony must be ready soon | Earth has enough, so the colony has time |
| Calls for supplies have become expensive | It is your first or second call, and the stores are full |

## Touches

[Missions](missions.md), [planets and colonies](planets-and-colonies.md), [the need at home](the-need.md), [economy](economy.md), [crises](crises.md), [trust](trust.md), [mutiny](mutiny.md), [messages and satellites](messages-and-satellites.md), [star map](star-map.md), [first contact](first-contact.md)

## Not tested yet

A [rough check](../.scratch/game-design/research/teams-rough-check.py) with simple players, without ruins, trust and hunger:

- **Each use pays in another way.** Medics and builders help the children at home. Answering calls with teams makes more strong colonies, but costs children, because those crews are missing.
- **The parting word matters.** Always "come home" leaves about 2 strong colonies, "finish it" nearly 4.
- **Officers are lost by choice.** Always "finish it" kills one in about 4 of 10 campaigns. Protecting those with a mark kills nobody.
- **Satellites help.** With a chain there is about a third less trouble.
- **Medics are the strongest team.** At 1 stop of work they were too good for their price. Watch them.

## Still missing

- Who the officers are, whether one can refuse your parting word, and who the deputies are.
- What an officer changes in a colony, next to the letters.
- What a searched ruin gives, now that no order asks for it.
- What teams do in Chapters 2 and 3. Envoys are made for it.
