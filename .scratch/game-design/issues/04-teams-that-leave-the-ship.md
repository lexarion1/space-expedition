# Which kinds of teams leave the ship, and what can go wrong?

Label: `wayfinder:grilling`
Type: grilling
Status: resolved
Blocked by: none
Map: [the design after the rivals](../map.md)

## Question

A team is one crew that leaves the ship under an officer. It replaces the squadron. Decide:

- Which kinds there are, and the one question each kind asks the player. Medics, builders and scouts are only examples.
- What a team costs, how long it is away, and whether it can come back to a ship that keeps flying.
- What can go wrong, and what the player sees before sending it.
- What a team can do that sending supplies cannot.

**Test:** the seven questions for a new mechanic in [mechanics](../../../design/mechanics.md#test-for-a-new-or-changed-mechanic).

**Read:** [economy](../../../design/economy.md#building-takes-time) for the unit slot, [planets and colonies](../../../design/planets-and-colonies.md), [crises](../../../design/crises.md), and the ship and its few units in [war: fights](../../../design/war-fights.md).

## Answer

Resolved on 2026-12-26. The rules and numbers are in [teams](../../../design/teams.md), as a proposal.

**All of this was chosen by Claude.** Alexander said "Go on with teams", after being asked whether Claude should answer its own questions and report at the end. So nothing here is in settled, and each point can still be turned around.

1. **Four kinds:** medics, builders, scouts and envoys. A fifth, for mining, was dropped: a mine already exists, and it asks nothing new. "About five officers" still leaves room for one who never leaves the ship.
2. **Each kind asks its question through its absence.** The ship lacks something while they are away: care for the sick, building, a look ahead, or a calm crew.
3. **They come back.** Boats are three times as fast as the ship, so one more stop for each stop that the colony lies behind. Everything is counted in stops, like the need at home.
4. **Price:** one crew, one load of food for each flight, and the officer. No slot, no materials.
5. **Danger has visible reasons:** a flaw you can't fix, old news, or a ruin. No reason means no danger. Satellites remove one of them.
6. **The parting word:** come home, finish it, or stay with them. Because of the delay a team can't ask you, so you decide before it leaves.
7. **First a mark, then death.** An officer dies only when hurt a second time, after you said "finish it". A loss out of nowhere makes players reload: see the [research](../research/named-crew-you-can-lose.md).
8. **Supplies keep a promise, a team changes a colony.** Supplies stay the fast and safe answer to a call.

**The test for a new mechanic,** from [mechanics](../../../design/mechanics.md#test-for-a-new-or-changed-mechanic):

| Test | Answer |
|---|---|
| One question? | Whom do I send away, and what do I tell them? |
| A turn where each answer is best? | Yes, the [last table](../../../design/teams.md#which-answer-is-right-and-when) has them |
| Shows something now, comes back later? | An empty post now, the officer or a letter later |
| Pulls on crews? | One crew and one officer for each trip |
| More than an old verb? | Yes: "leave" is for good, "send" comes back. It takes the place of "strike" |
| Still a question the 50th time? | Probably: the route, the beds and the need change each time. Not tried |
| Can be tried within a week? | Yes, a [rough check](../research/teams-rough-check.py) exists |

**How sure:** the check has simple players and leaves out trust, hunger and ruins. Medics may still be too good. [Ticket 16](16-is-a-team-ever-the-wrong-choice.md) tests it.
