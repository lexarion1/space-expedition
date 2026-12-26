# 02 Near zone results - fill in right after each session

This table is for people. What the AI actors did in two rounds, with their answers, is in [actors](actors.md): 4 of 8 started a second run, both times. Ten more played [in the browser](browser.md), and six [with offers](browser-offers.md): two opened a second run, and nobody played it. The same six then played the [new screen](browser-screen.md): three opened a second run, and one played it to the end.

| | Session 1 | Session 2 | Session 3 |
|---|---|---|---|
| Date and version | 2026-12-25, the first version on a screen | | |
| Who played, and had they seen it before? | Alexander. Knows the design, first time on a screen | | |
| How long, and where did they stop? | "A bit". Not a whole run, as far as we know | | |
| Fun, from 1 to 5 | | | |
| Did they want to play again without being asked? | | | |
| Best moment | | | |
| Most boring moment | The turns before landing on a world, with nothing to do | | |
| A choice that was hard | | | |
| A choice that was obvious | | | |
| What they said, word for word | "Very complicated, no how to play, no tutorials, UI looks messy, and I felt that I have some empty turns, where doing nothing before landing on colony." | | |

## The gate

You start a second run without being asked. What we saw that says yes or no:

Not judged. The race that this gate asks about is no longer the game: see [settled](../../decisions/settled.md).

## Verdict

- [ ] **Passed:** start the next stage
- [x] **Change:** change something and test again. What? Cradle's growing need takes the place of the race against Ostara, once Chapter 1 is redesigned. The ship, the stops, the offers with a price and the letters stay. Until then this build is paused
- [ ] **Stopped**

Why, in one sentence: it tests a race against a rival company, and the game has no rivals any more. Alexander decided this in the chat on 2026-12-26.

## What changes because of this

| Learned | File to change | Done |
|---|---|---|
| Nobody finds the first moves alone | [Interface](../../design/interface.md): a guide, and a page "How to play" | Yes |
| Too much on the screen at once | [Interface](../../design/interface.md): a stop is a list of steps, one open at a time | Yes |
| Empty turns before a landing | [Mechanics](../../design/mechanics.md#one-turn): "Fly on" stops only when there is something new to do | Yes |
| Every stop is the same, and Ostara is no danger | [Rules](rules-race.md#offers): one offer with a price on every world, and an Ostara that builds faster. Alexander decided it | Yes: the next world is [a choice](browser-offers.md) now, and Ostara is [a danger](browser-screen.md): 3 runs won, 1 draw, 3 lost |
| The screen is full, its words are small, and parts of it move | [Interface rules](../../design/interface-rules.md): a guide for game screens, for desktop only. The screen was built again after it. Alexander gave the guide | Twice. The actors [no longer scrolled for a choice](browser-screen.md#what-became-of-the-old-mistakes), but still named grey text and moving buttons. Those are [repaired too](browser-screen.md#after-the-repair), and nobody has played that version yet |
| The last third of a run is empty | [Rules](rules-race.md#the-end-of-a-run): you may jump to the end as soon as your last order is closed, and no new offers come after that. Alexander decided it | Half: five of seven runs [ended with the jump](browser-screen.md#what-became-of-the-four-changes). The turns are gone, but [nothing has taken their place](browser-screen.md#the-second-half-is-still-empty) |
