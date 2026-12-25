# Rules of stage 2 - everything the code needs, and nothing else

The full design is bigger. This file says which part of it counts here, fills the gaps, and names every place where this build differs. **A number stands here only if no design file has it.** The program reads its numbers from the design and from the tables below.

## A run

You command the ship of Halden Works for 30 turns. Ostara Life races you for three orders. **Who has won more containers at the end wins the run.** If nobody is left aboard your ship, the run ends there and you have lost it, whatever you won before.

| What | Number | Note |
|---|---|---|
| Last turn | 30 | When it begins, Cradle decides every open order with the claims that have arrived. So nobody acts on it |
| Orders at launch | 2 | Which ones: see [what changes from run to run](#what-changes-from-run-to-run) |
| Orders that follow | 1 | The third one. Cradle sends it when the first claim for any order arrives |
| Chance that a trait is a flaw | 50% | For every world here, yours and Ostara's. The same guess as in the [simulations](../../research/economy-simulation.md) |
| Hungry turns that cost nobody | 2 | In the whole run. Each later one costs a crew |
| News from a colony | 3 turns | After you left. It says how many lived |
| Crews that must stay aboard | 1 | |
| One more reactor at launch | On hex 1, 1 | So the ship starts with three, and with one empty hex |
| "Build big" asks for | 14, 16 or 18 hexes | Valid, good, perfect |
| "Settle a heavy world" asks for | 3, 5 or 8 crews | Valid, good, perfect. You leave them on one world with high gravity |
| Ostara sets out | 0 to 3 turns | Later than you. Its flights are as long as yours |
| Ostara gains a hull hex every | 3 turns | Faster than in the design: see the last table |
| While "Build big" is open for Ostara, every | 2 turns | From the turn it reads the order until it has claimed it, or has read who won. Work that it has begun is not lost when the pace changes |
| Ostara keeps aboard at least | 5 crews | When it leaves people on a world |

## What changes from run to run

Every run has one of three ships, and three of four orders. The dice deal one of the 16 starts below. In a [simulation](../../research/starts-check.md) each of them was fair, and other mixes were not.

| Ship | Crews | Food | Hull |
|---|---|---|---|
| Known | As at launch | As at launch | The [ship at launch](../../design/city-ship.md#the-ship-at-launch), with the reactor from the table above |
| Long | 8 | As at launch | The same, and one more empty hex on 2, 2 |
| Full | 11 | 5 | The same, but the hex on 3, 1 is empty, so there is no telescope |

| Open at launch | Comes later | Ships |
|---|---|---|
| "Found a colony" and "Build big" | "Grow" | Known, long, full |
| "Found a colony" and "Build big" | "Settle a heavy world" | Known, long |
| "Found a colony" and "Grow" | "Build big" | Known, long, full |
| "Found a colony" and "Grow" | "Settle a heavy world" | Known, full |
| "Settle a heavy world" and "Build big" | "Grow" | Known, long, full |
| "Settle a heavy world" and "Grow" | "Build big" | Known, long, full |

- **The long ship** is good for "Build big", so it never comes without that order. **The full ship** is good for "Grow", and never comes without it.
- **Ostara always starts like the known ship.**
- **A [first campaign](#the-two-starts) has the known ship,** and not the heavy world. There the first or the third row is dealt.
- **One sentence on turn 1** says which ship you have. Nothing else on the screen is new.

## One turn

The order in [mechanics](../../design/mechanics.md#one-turn), step by step as the code runs it:

1. **Claims reach Cradle.** The first valid claim for an order starts the countdown. An order whose countdown ends now is decided, with the claims that arrive on this turn.
2. **Finished jobs are ready.** A new module takes an idle crew by itself, if there is one.
3. **Your mail arrives.** Oldest first.
4. **You arrive,** if this turn is a stop.
5. **You act,** in any order and as often as you like.
6. **Ostara acts,** if it is at one of its own stops.
7. **The year passes:** energy, then food, then births.

## The ship

- **Hull, modules and neighbours** as in [city-ship](../../design/city-ship.md), with the [ship at launch](../../design/city-ship.md#the-ship-at-launch).
- **You can build** homes, a farm, a reactor, a workshop and a telescope. A second workshop gives no second discount.
- **A new hex must touch the hull.** You may build a module on it in one job: then you pay for both and wait for both.
- **You may change any module** into another one, except the antenna. It is gone when the work starts, and its crew has nothing to do.
- **Without a telescope** you see no traits of the next worlds. What you have already read stays known.
- **The lab is closed,** because this build has no tech. It uses no energy and no crew, and you may change it.
- **Leaving people or losing them:** crews without work go first. Then the workshop loses its crew, then farms and reactors, the newest first. You can move crews again on the same turn, and a crew that goes back to its old post loses nothing.

## Too little energy or food

- **Energy.** One module goes dark for each missing unit, for this turn only: workshop, telescope, homes, farms. The antenna never does. In dark homes nobody grows up, but a dark farm would feed nobody. To choose for yourself, take a crew off its module before the turn ends: a module without a crew uses no energy.
- **Food.** On a hungry turn no birth comes closer, and nobody grows up while the homes are full. The clock waits, it does not start again. The free hungry turns are in the first table.
- **A full hold** loses what does not fit. Energy goes in first.

## At a stop

1. **Answer the offer,** from the second stop on. See [offers](#offers).
2. **Load.** The number of loads is in [economy](../../design/economy.md#prices). Loads that you do not take are gone when you fly on. You may throw stores away to make room.
3. **Leave people,** as many as you like, from the second stop on. Nobody settles next to Cradle. Each flaw kills one crew. For Halden, bad air is not a flaw, but the world still gives a load for it.
4. **Pick a focus card:** Build, Grow or Scout. It counts at once and until the next stop, and you cannot take it back. At the last stop you may leave without one.
5. **Pick a route.** Before or after the card, and you can change it until you leave. You see the length of the flight, some traits of both worlds, and what each of them offers. Both flights are equally long. The world of the first stop is known, because it lies next to Cradle.

## Offers

From the second stop on, a world makes you **one offer with a price. You take it or you leave it.** For each of them there are ships that should say yes and ships that should say no: see the [check](../../research/world-offers-check.md).

| Offer | You take it | You leave it | Which worlds have it |
|---|---|---|---|
| The broken ship | 1 crew comes aboard | 1 container | Any |
| The sleepers | 2 crews for you, and 2 for Ostara | Nothing | Until turn 22 |
| The bet | 2 containers, won or lost | Nothing | Any, while there is an order to bet on |
| The mine | 1 container, and 1 crew stays here for good | Nothing | Any |
| The quiet valley | 1 crew is born at once, for 5 loads of this stop. Every later stop comes 2 turns later | Nothing | Until turn 22, with that many loads |
| The hungry village | 1 container, for 4 loads of this stop. Your next crew is born 6 turns later | Nothing | With that many loads |
| The stranded settlers | 2 containers for you, and 3 crews for Ostara | Nothing | Until turn 22 |

- **They are dealt like cards.** The seven are shuffled before the run. When you land, also at the first stop, each of the two next worlds gets the top one that fits it, first the left world, then the right one. The turn in the table is the turn of that landing.
- **You see both at once,** also without a telescope. What you have seen stays, even if the flight gets longer. Only a world that you would reach on the last turn offers nothing, because nobody acts on it.
- **No offer comes twice in a run.** The one you fly to is used up. The other one goes under the pile. Late in a run a world may have none.
- **After your last order is closed, no new offer is dealt.** An order is closed when you have claimed it, when it is decided, or when it is too late for you. An offer that you have already seen stays.
- **You answer before you fly on.** If you cannot take the offer, you need no answer. The valley needs a free bed, the valley and the village need loads that are still there, and for the mine somebody must stay aboard.
- **A container from an offer** counts at once, and you open it like any other.
- **Crews who come aboard** need no free bed. Only a birth needs one. Crews for Ostara are there at once too, but it never has more than it has room for.
- **The bet** is about one order: Captain Oss says that his claim will reach Cradle first. When Cradle tells you who was first, you win or you lose. If nobody ever claims that order, nothing happens. A lost bet takes containers off your count and nothing out of your hold, so the count can fall below zero.
- **Which order he bets on:** one that you have not claimed, that nobody was first with as far as you know, and that he had not claimed when his words left. Of these it is the one where you are closest to a claim: one that you could send now, or the one where least is missing. A missing hex counts 1, a missing crew 2, a missing colony 3, for both orders about colonies. While you stand on a world that fits, a colony is only 1 away.

## Orders

As in [orders](../../design/orders.md), with the size for the Near zone. You cannot refuse an order or defend a claim here.

- **"Found a colony" counts the best world where you left enough crews.** You may claim on that turn or later. What counts is that the colony was founded.
- **"Settle a heavy world" counts how many crews you left on one world with high gravity,** not how many of them live. Other dangers do not matter for it. You may leave people there more than once during that stop.
- **One colony counts for one order.** If it fits both, you choose with your claim. A claim takes the best colony that you have for that order. People whom you add after the claim do not count any more.
- **The bonus for being first** counts the turns from the moment Cradle sent the order until your claim arrives. Orders at launch count from turn 1.
- **If both claims arrive on the same turn,** you are first.
- **A container** opens when you want, into one store that you choose. Opened or not, it counts at the end.

## The end of a run

- **You may jump to the end** as soon as each of the three orders is [closed](#offers) and the offer of this world has its answer. One button does it. On the way the ship loads what runs out first, and it leaves nobody behind. If the next world still has an offer, you miss it, and the game says so next to the button. Only the broken ship still gives you its container. Nothing else that you do changes who wins.
- **You may also play on,** if you want to see your people through.

## Ostara

It decides as in [companies](../../design/companies-and-rivals.md#how-a-rival-decides). Its crews grow as [there](../../design/companies-and-rivals.md#how-a-rival-grows) too, and its hull grows faster. At each of its stops it has two worlds to choose from, and it takes the better one. Like you, it has no tech.

- **At its first stop it claims nothing.** That world lies next to Cradle, like yours.
- **It works for the orders that are open.** Its hull grows faster while it still wants to claim "Build big". Both numbers are in the first table.
- **Its settlers do not mind bad air,** like yours. Every other flaw counts for "Found a colony".
- **On a heavy world it leaves as many crews as it can spare,** and claims with the best grade that they are enough for. They are gone, like the crews of any colony.
- **Its report:** at each of its stops it tells Cradle how many crews and hexes it has, and Cradle passes that on. So you know what it had some turns ago, and how fast it grows.
- **A claim comes without the report.** Otherwise the hull would tell you how good "Build big" is.

## The two starts

You choose before turn 1.

| Start | Messages | Ship and orders |
|---|---|---|
| First campaign | They begin fast and slow down, as in [messages](../../design/messages-and-satellites.md#your-first-campaign). The third step comes at stop 5 | Always the known ship. "Found a colony" and "Build big" at launch, then "Grow", or the last two the other way round |
| Full delay | Every message takes 2 turns from the start | One of the [16 starts](#what-changes-from-run-to-run) |

**After a first campaign, "New run" has the full delay.** The design says so for [every later campaign](../../decisions/settled.md), and only there the ship and the orders change. You can still choose a first campaign again on the first screen.

## Different from the design on purpose

| Here | In the design | Why |
|---|---|---|
| 30 turns, worlds of the Near zone only | Four stops in the Near zone | Shorter runs end before the results come: see the [check](../../research/near-zone-check.md) |
| Hungry turns are counted over the whole run | Only three in a row kill | Without trust, two hungry turns out of three would be free |
| Ostara's clocks start at a random point | A new crew on turns 5, 10, 15 | In the paper test players worked out every fixed pattern, and then waiting was free. The steps stay as long as they are |
| Nobody settles or claims at the first stop | Every stop is the same | In a third of the runs Ostara would have a perfect colony there before you have made one choice. And whoever leaves three crews at once, on any world, is first nearly always |
| Ostara gains a hex every 3 turns, and every 2 while "Build big" is open for it | Every 9 | It is the only rival here, and [offers](#offers) help you more than it. With a hex every 6 turns a simulated player won "Build big" in 98% of its runs: see the [offers check](../../research/world-offers-check.md#result-6-how-strong-ostara-has-to-be). With one pace for every run, some sets of orders were too easy and others too hard: see the [starts check](../../research/starts-check.md#result-4-what-did-not-work) |
| Ostara keeps 5 crews when it settles | 6 | So that it can also win the heavy world |
| Ostara's settlers ignore bad air | They ignore any one flaw, even gravity | It won "Found a colony" too often, and the heavy world would be free for it |
| Three ships, and three of four orders | One ship, and six orders in a campaign | [Actors](browser-offers.md) closed their second run on turn 1: "Same ship, same orders" |
| "Settle a heavy world" for 3, 5 or 8 crews | 3, 4 or 6 | With 6 crews three stars were nearly always right, because 6 crews hardly hurt here. With 8 it is a question |
| Every world from the second stop on has one offer | Nothing like it | Actors in the [browser](browser.md) said that every stop is the same, and that the next world is no real choice. The [check](../../research/world-offers-check.md) says that both get better. Whether the full game has offers too is decided after this build |
| A ship with nobody aboard has lost | Not said | An actor won a claim early and then let the ship die, to freeze the result |
| Three reactors at launch | Two | With two, a careless simulated player was hungry on 5 turns of a run, and four of the first eight actors starved before turn 14 |
| "Build big" at 14, 16 and 18 hexes | 14, 15 and 16 | Three actors had all 16 by turn 12, long before Ostara could. That was a sure win |
| Farms go dark last | You pick | Actors lost whole crews because the ship darkened a farm to save a home |
| A claim comes without crews and hull | All news of a rival shows them | They would give away the grade |
| The ship picks what goes dark | You pick | You pick earlier, by moving crews. Fewer questions at the end of a turn |

## Not in this build

Trust, forced containers, refusing, mutiny, calls and letters, mines as in the design (the [offer](#offers) of that name only pays once), satellites, tech and probes, crises and shields, broadcasts, other rivals, the cards Research and Rest, defending a claim, art, sound, saving in the middle of a run.
