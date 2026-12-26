# Map: the design after the rivals

Label: `wayfinder:map`

## Destination

Chapters 1 and 2 have every rule and number written in `design/`, so that a simulation can play both without guessing. Chapter 3 is an outline: who you meet, what they ask, and how it can end. The old files about rivals and the war are rewritten or gone.

## Notes

**The game in one line:** you command one company's city-ship for Earth. The people you leave behind don't disappear. They decide how your story ends.

**The shape,** chosen on 2026-12-26. The rows with that date in [settled](../../decisions/settled.md) hold the choices and the reasons. Read them before any ticket.

| Chapter | What you do | What pushes back |
|---|---|---|
| 1. Earth's ship | Missions, research, first colonies. Earth pays first and expects results | Its need can't wait, and your people pay for the hurry |
| 2. Your own people | Colonies grow, and you become a small civilization | Earth wants more than they can give |
| 3. First contact | You meet the ones we left | They live better than the colonies you kept |

**How to work here**

- Skills for every session: `grilling` and `domain-modeling`. For a rough simulation: `prototype`, and [tools](../../_tools/CONTEXT.md).
- **This map also writes the design.** When a ticket is resolved, put the rules into `design/` in the same session, as `proposal`. The ticket keeps the choice and the reason, the design file keeps the rules and the numbers.
- Follow the [decisions](../../decisions/CONTEXT.md) and [design](../../design/CONTEXT.md) rules: only a person settles, one home for each number, then run `index.py`, `links.py` and `guide.py`.
- Words come from the [glossary](../../_shared/glossary.md). Say Earth, not Cradle.
- **Ask Alexander with a scenario:** what happens in the game, what each option looks like, then a recommendation. Plain words, few questions at a time, no simulator terms.
- **Nobody tests on paper.** Evidence comes from simulations and AI actors, and Alexander decides from their reports.
- **Design only.** No code in `game/`. The build of stage 2 is paused with the verdict "change", and stage 3 waits until a build passes.
- `links.py` does not check this folder.

## Decisions so far

<!-- one line per closed ticket -->

- [How do games without an enemy keep the pressure on?](issues/01-pressure-without-an-enemy.md): waiting may help first and hurt later, but its cost must be seen, fair and answerable, and the player needs a way to push the need back.
- [How do games make you care about named crew you can lose?](issues/02-named-crew-you-can-lose.md): give each person a job in the rules, show their opinion before the choice, and give their story a middle. No game found where somebody stays behind and writes for years.
- [How does Earth's need grow, and how does the player see it?](issues/03-the-need-at-home.md): one step worse each time you fly on, shown as a classroom with chairs that empty. A colony helps once: claim at once and you weaken it, or let it settle while Earth gets worse. Earth can't be lost, but at the worst step it takes.
- [Which kinds of teams leave the ship, and what can go wrong?](issues/04-teams-that-leave-the-ship.md): medics, builders, scouts and envoys. The ship lacks something while they are away. A team can't ask you when it is in trouble, so you tell it before it leaves: come home, finish it, or stay. Proposal, Alexander has not gone through it point by point.
- [What happens on the way to a mutiny, and after it?](issues/05-mutiny-and-losing.md): first a talk with three answers, then half the crew gets off at a world you choose, with half the stores. Why they leave decides what their colony does. The ship recovers. Proposal, not gone through point by point.
- [Do the three pillars and the "never" list still hold?](issues/06-do-the-pillars-hold.md): yes, in new words. You talk to a colony, give to it and ask of it, but never run it. No fights at all, calm in every chapter, no loss out of nowhere, and at most one new verb for each later chapter.
- [Which old design files stay, change or go?](issues/07-sort-the-old-files.md): six files go, seven need a real rewrite, the rest mostly holds. Nobody had asked how Chapter 1 ends. The old files can't just be deleted, because the playable game reads numbers from them.
- [What does Earth ask for, pay in advance, and take back?](issues/08-missions-and-debt.md): the office pays one container before you start, and good work brings more. What you never pay back, your colonies pay in Chapter 2. An opened container can be filled again and sent home. Earth's trust goes. Proposal, not gone through point by point.
- [Does the growing need keep "claim now or wait?" hard?](issues/10-does-the-need-make-waiting-hard.md): yes, after two changes that Alexander chose. A colony is ready at the third stop, and a hurried colony sends the missing step later. It stays hard only if the hurry also costs something in Chapter 2.

## Not yet specified

- **How the old AI shows itself before Chapter 3.** The ruins stay. But its offer in the war, "I can blind Cradle for 5 turns", has no war any more. Clearer once Chapter 2 has a loop.
- **What the empty chairs at home change later:** how Earth treats you after a break, the ending, or both.
- **How Chapter 3 can end,** and which endings the whole game has. Hangs on who the ones we left are, and on how a break with Earth goes.
- **What the ship itself becomes in Chapter 2.** Cannons, barracks and drone bays are gone. Does the hull still change its meaning?
- **How long each chapter is.** The old plan was about 110 turns with a war in it.
- **Which numbers the simulations have to tune,** and what replaces the old targets about wars won.
- **Whether there are levels of difficulty.** The easier war was the only one, and it went with the war. The speed of the need could do that job.
- **Captain Oss.** Players liked him. He may come back as another captain you meet, not as a competitor.
- **What a new player learns first,** now that officers can explain things in their own voice.

## Out of scope

- **Building anything.** Code, screens and the next stage come after this map.
- **The biologists and the AI-run ship in full.** Only the engineers are designed in full. The other two get an outline.
- **Numbers for Chapter 3.** They would be guesses until the first two chapters work.
- **Art, sound, the Steam page, and checking the names** of the game and the company. They belong to stage 8 of the [roadmap](../../builds/roadmap.md).
- **Other galaxies.** If the ship never comes back, the people you left behind stop mattering.
