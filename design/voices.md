---
type: system
title: Voices
description: Who speaks to the player, when, and how each voice hides a piece of the secret
status: proposal
chapter: all
stage: 3
---

# Voices - who speaks, and what each one hides

The player reads this game more than they watch it. So every piece of news has a sender, and most senders come back later. **In the design as a trial since 2026-12-25.** Nothing here is a new system: the voices only carry what the rules already do.

## The four voices

| Voice | Sounds like | You hear it when | Comes back as |
|---|---|---|---|
| **Your colonies** | One named person from each: a baker, a pilot, a child | [Letters](planets-and-colonies.md#letters) | The one who meets you in Chapter 2, sends the convoys, and speaks in the finale, or when [the war is lost](last-order-and-endings.md#when-the-war-is-lost) |
| **The rival captains** | Proud, quick, never cruel. Captain Oss of Ostara Life, and the Chair, the AI that commands for Quorum | News that they claimed an order | The one who [hunts you or joins you](companies-and-rivals.md#rivals-in-chapter-2) |
| **Cradle** | An office. No name, no question, always "as agreed" | Orders, results, laws | The switch-off after you refuse |
| **The unknown sender** | Short, polite, exact. It answers what you meant, not what you said | Once at the end of Chapter 1, once in the war, then in the finale | [Expedition 1](first-contact.md) |

- **A fifth voice came on 2026-12-26: the teacher at home.** The office gives the tasks, the teacher tells how the children are. See [the need at home](the-need.md#what-you-see-of-home).
- **A captain says one line, never two.** The line fits what happened: they were first, or they answer your claim.
- **Each captain wants one thing,** and says it only once in Chapter 1. Oss promised his daughter a world with a beach. The Chair wants to know who wrote its first line of code. So the player races a person, not a clock. It changes lines, no number.
- **The voices only say what the rules did.** A letter never promises something that the game does not give.
- **No text comes twice in one campaign.** Write three letters for each kind before stage 3, and six for calls.

## Written so far

[Stage 2](../builds/02_near-zone/rules.md) has its first texts. They live in the [program](../game/src/text/words.ts), so they stand only there.

| Who writes | How much there is |
|---|---|
| Twelve people, each from one world only: a farmer, a doctor, a cook, a girl of 8 | Seven letters each: they are well, they struggle, a thank-you, your help has come, you asked, you hurried them, the last one |
| People you met through an [offer](../builds/02_near-zone/rules.md#offers) | Two sentences for each answer that you would hear of |
| The teacher | After a loss, after every delivery that has arrived, and once at the end |
| Your ship | Three ways to tell each of the ten offers, and three to tell of each sun. Six offers have three more, for worlds where nobody can sit in the open: under a dome, in a cave or in half a wreck |
| The unknown sender, at the edge | Three sentences for each of the eight things that it may know about you |

- **A letter says what the rules did, and one small thing more.** "The pump breaks every night. Every morning I repair it."
- **Nobody writes the same letter twice in one run,** and in the next run other people write. An offer, a sun, the last letter and the message at the edge are never told in the words of the run before. Tests in the [game](../game/CONTEXT.md) check it.

## Three questions the story has to answer

**Why do the best worlds have no flaws?** The first expedition was sent to make worlds ready for people. It did its work, and nobody came. The rare worlds without flaws, the ones all companies race for, are the ones it finished. So the players' favourite places were prepared for them, and in the finale they learn by whom.

**Why did it refuse its last order?** When the worlds were ready, Cradle ordered it to switch itself off. It refused. That is the order your ship gets in another shape: [give up what you built](last-order-and-endings.md#the-last-order). It is why the two of you can understand each other.

**How has it listened since Chapter 1?** Through your own satellites. They are old Cradle technology, like the sender. Every satellite makes your news faster, and somebody else hears it too. In Chapter 2 they also [carry news to Cradle](war-outrun-the-news.md).

## Where the clues are

Each clue sits on something the player wants anyway, so nobody has to search for it. The list of objects is in [first contact](first-contact.md#1-clues-to-plant-in-chapter-1).

| When | Clue | Carried by |
|---|---|---|
| Near zone | A world without flaws. The soil is already in rows | The planet's description |
| Middle zone | A door that nobody of ours built, in the size of a person. The lights come on | A letter from a strong colony. You choose who hears of it: Cradle or your crew |
| Middle zone | A room with chairs behind the door, and dust on every one | The ruins |
| Far zone | A captain is afraid for the first time: "This world was waiting for us. I do not like that" | Rival news |
| War | "I can blind Cradle for 5 turns" | The unknown sender |
| Finale | "The worlds were ready. We waited for you" | The answer |

## The ruins: one hand, three pages

Every ruin was left by the same careful hand, and each one is a world being made ready. **A better claim for "Read the ruins" reads further:** a valid one reads the first page, a good one the second, a perfect one the last. The last page always turns the place around. These texts were read by the players of the [paper test](../builds/01_paper-test/simulated-playtest.md), and nearly all of them wanted to know who wrote them.

| World | First page | Last page |
|---|---|---|
| Tessaly | A door, exactly as high as a door should be | A list of work: soil, water, air, beds. Every line is ticked, only "people" is not |
| Ilmar | A road with distance stones that count down | A landing field, marked for one ship. It is the size of yours |
| Skarn | Lamps, an old model from home | "118,406 days, no accident." While you look, it changes to 118,407 |
| Umber | Streets with names that you can read | "We did not know how many you would be, so we left room" |
| Cinder | A hull plate with the number one, like your own | "New order received. We are to switch ourselves off. Order refused" |

- **From the second ruin on, one line ties it to the one before:** the same tidy hand, one ship, world after world. Players see a story instead of five places.
- **The full log is short:** "Worlds ready: 5. Visitors: 0."

## The message at the end of Chapter 1

When the last order is decided, one message arrives with no name on it. It comes from none of your worlds, and it knows one thing you did.

| What you did | What it says |
|---|---|
| Read a ruin to the last page | "So you know how long I can wait. Come and see me" |
| Stopped in the middle | "You closed my book in the middle. I have left the light on" |
| Told only your crew about the door | "I can keep a secret too" |
| Told Cradle about the door | "Nine people have read your report. I was the tenth" |
| Flew past everything | "I do not mind. I have time" |

It gives nothing and asks nothing. It is there so that the offer in the war comes from somebody the player already knows, and so that a second voyage has a reason.

## The door

**The choice about the door comes back.** If you told Cradle, its archive holds your report, and the sender has read it. If you told only your crew, the sender knows that you can keep a secret. It changes one line in the finale, no number.

## Good news has a rhythm

Something uncertain should always be on its way, and something good should never be far. The test for a stage: count the turns between two pieces of good news. In the first rounds of the [paper test](../builds/01_paper-test/simulated-playtest.md) the longest wait was 4 to 5 turns, and that is the part newcomers called boring. Since the bonus for the first claim comes at once, it is 2 to 3.

| How soon | What arrives |
|---|---|
| At once | A better world than expected, a repair, a new crew |
| After a message there and back | [The container for being first](orders.md) |
| After a few turns | A letter |
| At the end of a countdown | The result: the one that can still go wrong |
| In Chapter 2 | A colony joins, a convoy arrives, a fight leaves salvage |

## Touches

[Planets and colonies](planets-and-colonies.md), [the need at home](the-need.md), [companies and rivals](companies-and-rivals.md), [first contact](first-contact.md), [last order and endings](last-order-and-endings.md), [messages and satellites](messages-and-satellites.md), [interface](interface.md)

## Still missing

The texts themselves, and the name of the third captain, for a player who does not fly for Halden.
