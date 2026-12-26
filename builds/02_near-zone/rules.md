# Rules of stage 2 - everything the code needs, and nothing else

The full design is bigger. This file says which part of it counts here, fills the gaps, and names every place where this build differs. **The program reads its numbers from the design, and from this file wherever this build needs its own.**

**What is chosen, and what is not:** Alexander decided that the [need at home](../../design/the-need.md) takes the place of the race, and that the ship, the stops, the offers and the letters stay: see the [verdict](playtest.md#verdict). How it is done here is a proposal. The rules of the race are kept in [rules-race](rules-race.md), because older reports speak about them.

## A run

You command one city-ship of the company Halden. You leave Earth, stop at 6 worlds, and the run ends when you pass the edge of the Near zone. At home a class of 24 children lives on what you send. **Three sides want the same people and the same supplies: the class, the worlds and the ship.** At the end each side gets up to 3 stars.

| What | Number | Note |
|---|---|---|
| Worlds in a run | 6 | The launch does not count. After the last one comes one more flight, to the edge |
| Chance that a trait is a flaw | 50% | The same guess as in the [simulations](../../research/economy-simulation.md) |
| Steps worse with each flight | 2 | From the first world on. The launch costs nothing |
| Steps worse with each flight, from world 5 on | 3 | The last two flights. The office says so when you land there |
| Hungry turns that cost nobody | 2 | In the whole run. Each later one costs a crew |
| News from a colony | 3 turns | After you left. It says how many live |
| Thanks from a strong colony | 8 turns | After you left. It sends 1 sealed container, once |
| Crews that must stay aboard | 1 | |
| One more reactor at launch | On hex 1, 1 | So the ship starts with three reactors, and with two empty hexes |
| What a workshop saves | 4 | On everything you build |
| Traits that Scout shows | 2 | Of both next worlds, on top of what a telescope shows |

| Side | What counts | One star | Two stars | Three stars |
|---|---|---|---|---|
| The class | Children who still sit in the class | 15 | 19 | 23 |
| The worlds | 2 points for each strong colony, 1 for each struggling one | 3 | 6 | 9 |
| The ship | Crews aboard | 10 | 12 | 14 |

If nobody is left aboard, the run ends on that turn, and no side gets a star. Otherwise it would pay to let the ship die before it gets worse at home. A run that is over takes no commands, and one key starts a new one.

## What changes from run to run

**Earth needs something else, and you get another ship.** A run has one of the three needs and one of three ships, so there are nine starts.

| Ship | Crews | Food | Hull |
|---|---|---|---|
| Known | As at launch | As at launch | The [ship at launch](../../design/city-ship.md#the-ship-at-launch), with the reactor from the table above |
| Long | 8 | As at launch | The same, and one more empty hex on 2, 2 |
| Full | 11 | 10 | The same, but the hex on 3, 1 is empty, so there is no telescope |

- **The need** decides which store Earth wants from you, and which worlds it looks for: see [the need](../../design/the-need.md#what-earth-looks-for) and [containers](../../design/missions.md#an-empty-container-goes-home).
- **A [first campaign](#the-two-starts)** is always about food, with the known ship.
- **A new run brings something new:** on the screen it never has the need or the ship of the run before it. A first campaign and the same worlds again are what they are.
- **The flights** differ in length: see the [jump](../../design/star-map.md). You see from turn 1 on which turns you land, and when you reach the edge. What waits there you do not see.

## One turn

1. **What flies to Earth arrives.** Steps come off.
2. **Finished jobs are ready.** A new module takes a crew without work by itself, if there is one. That is a new job, so this crew starts on the next turn.
3. **Your mail arrives,** oldest first, and so do the containers that colonies send. Of letters that are equally old, the one that says how many live in a new colony comes first. The others keep the order in which they were written.
4. **You arrive,** if this turn is a stop or the edge. First the children are counted who are lost at this step. Then, at the worst step, Earth takes a delivery, but not at the edge.
5. **You act,** in any order and as often as you like. At the edge the run is over instead.
6. **The year passes:** energy, then food, then births.
7. **If you were at a world, you fly on now,** and at home it gets worse by the steps in the first table.

So something that reaches Earth on the turn on which you arrive still helps in time.

**Fly on** is one key that ends turns until there is something new for you to do, as in [mechanics](../../design/mechanics.md#one-turn). It stops when:

- you land,
- a job is done, and you can pay for another room with something in it,
- a room is ready or a crew has grown up, and now a free crew could start in a room that has none,
- food or energy runs out next turn, and something on the ship helps against it before you land: a sealed container, a room without its crew, or one that would be ready in time. It stops once, and again if it gets worse: more rooms go dark, the first crew would starve on this turn, or a new container could help. What runs out only on the turn on which you land can wait for the world,
- it is the last turn on which a colony can still save a child: what you ask for now is there when you land,
- a crew has starved, or the teacher writes that a child is lost.

If several of these come on one turn, you read the most urgent one, and also the last moment to ask a colony, because that does not come back.

All other letters wait until the flight stops, and are marked there as new. A container that comes in flight is aboard at once, but it does not stop you either, unless food or energy is short. What a shortage will cost stands on the screen before you leave a world.

## The need at home

As in [the need](../../design/the-need.md#the-steps): it never goes above step 5, and at most 2 steps are stored. At which step it starts depends on the [campaign](#the-two-starts), and it gets worse faster towards the end: see the first table.

- **You always see two things:** how it is now, and how it will be when you arrive if you change nothing. What is on its way is counted in. If children would be lost, the screen says how many before you fly on.
- **At step 5 Earth takes a delivery itself,** when you arrive at a world. It takes it from the colony you left first that is alive and has sent nothing yet. For the colony this is the same as if you had hurried it, also if it was ready. The delivery flies from there on this turn, like one that you asked for. The screen names that colony before you fly on.
- **At the edge** the children are counted one last time. Earth takes nothing there, because the run is over.

## What goes home

**One container leaves from each world, and you decide who gets it:** Earth, or one of your struggling colonies. You fill it with 12 units from your hold, or you send a sealed one as it is. From Earth itself you send nothing.

- **For Earth** the 12 units are of what Earth needs. The container takes 1 step off when it arrives.
- **For a colony** they are of any one store. The colony is strong from that turn on.

**You may also open a sealed container,** on any turn, if anything fits into the hold. Then you have 12 units more of one store that you choose, and what does not fit is lost. At launch you have no sealed container.

**Everything flies to Earth as long as a message,** but never less than 1 turn.

## Colonies

- **You leave crews at any world,** as many as you like. Not on Earth. Each flaw kills one crew, once. Only bad air kills nobody, because the people of Halden build domes. The world still gives a load for it.
- **How many live decides,** as in [planets and colonies](../../design/planets-and-colonies.md): nobody, and the colony is dead. 1 crew, and it is struggling. 2 or more, and it is strong. If you leave more people at the same stop, all of them are counted together, and the flaws only once.
- **After you have asked or helped a colony, nobody can join it any more.** From then on only a hurry or a container changes it.
- **A colony that Earth looks for** has both traits of the [need](../../design/the-need.md#what-earth-looks-for) without a flaw. Here even bad air counts as a flaw, because people from Earth do not want to live under a dome.
- **You may ask a colony for its delivery on any turn,** also at the stop where you left it. Only what would reach Earth after the end of the run you cannot ask for. How many steps it takes off stands in [the need](../../design/the-need.md#what-a-colony-sends), in the column for a colony that is ready. Each colony sends once.
- **Ready** is a colony when you arrive at the third stop after it, and the edge is no stop. So the colonies on the first three worlds can be ready in time, and the later ones can only be hurried.
- **Hurried,** a colony sends just as much, but it has to pay for it: a strong one is struggling from that turn on, and a struggling one is dead. A [container](#what-goes-home) makes a struggling one strong again, as often as you like, but only from a world, and then Earth gets none from there.
- **A strong colony thanks you** with a container, on the turn from the first table. If it is not strong on that turn, or if you had to help it, it sends none.

| Letter | Arrives |
|---|---|
| A new colony: how many live. Not if you hurried it to its end on the turn on which you left it | On the turn from the first table |
| A colony that you asked: what it thinks about it. Not if you help it after that, before the letter has come | As many turns after that |
| A colony that you helped, and the last one from a colony that died because it was hurried | As many turns after that |
| The people of an [offer](#offers): what became of them, or of what you did. Not if a colony comes out of it, because that writes itself, and not if nothing changed | As many turns after your answer |
| A colony that sends a container to thank you | With the container |
| The teacher: what has reached Earth, or that children were lost | As old as every message |
| The office: Earth has taken a delivery, or from now on it gets worse faster | At once |
| Your ship: a job is ready, a crew grew up, people were hungry, rooms were dark, or messages are slower from now on | At once |
| Everything that is still on its way | At the edge |

## The ship

- **Hull, modules and neighbours** as in [city-ship](../../design/city-ship.md), with the [ship at launch](../../design/city-ship.md#the-ship-at-launch). A reactor and a workshop are loud, with or without a crew.
- **You can build** homes, a farm, a reactor, a workshop and a telescope. A second workshop gives no second discount, and a second telescope sees nothing more.
- **A new hex must touch the hull,** and here the size that the [design](../../design/city-ship.md) names is a hard limit. You may build a module on a new hex in one job: then you pay for both and wait for both, and every discount counts for each of the two.
- **You may change any module** into another one, except the antenna. It is gone when the work starts, and its crew has nothing to do. You pay first, so a workshop still makes its own change cheaper.
- **A crew in a new job starts on the next turn.** Until then its module makes nothing and makes nothing cheaper, but it uses its energy already. On turn 1 every crew has worked there before.
- **Without a telescope** you see no traits of the next worlds, or only those that Scout shows. What you have already read stays known until you land. In flight, a telescope that works also shows the world you fly to.
- **There is no lab,** because this build has no tech. Its hex is empty at launch.
- **Leaving people or losing them:** crews without work go first. Then the workshops lose theirs, then farms and reactors together. Each time the newest goes first. If two are equally new, the farm goes before the reactor, and of two that are alike the one goes that stands first in the table of the ship. You can move crews again on the same turn. Crews have no names: whoever goes to a post that had a crew when the turn began loses nothing.

## Too little energy or food

- **Energy.** One module goes dark for each missing unit, for this turn only: workshops, then telescopes, homes and farms, of each kind the newest first, and of two equally new ones the one that stands first in the table of the ship. The antenna never does. If more is missing than rooms can go dark, the energy is simply at 0.
- **A dark module is of no use.** A dark farm makes no food, and in dark homes nobody grows up. On the next turn a dark workshop makes nothing cheaper, and a dark telescope shows nothing new. So whoever lands with a dark telescope picks the next world without seeing it.
- **To choose for yourself,** take a crew off a farm or a workshop before the turn ends: without a crew it uses no energy.
- **Food.** If there is less than the crews eat, the turn is hungry. A turn that ends with exactly 0 food is not. The free hungry turns are in the first table.
- **Births.** The clock runs on every turn that is not hungry, if there are more beds with light than crews aboard. Otherwise it waits, but it does not start again. The new crew is there at the end of the turn on which the clock is full, and then the clock starts from 0.
- **A full hold** loses what does not fit. Energy goes in first, while the food for this turn still lies there.

## At a stop

Turn 1 is a stop too: Earth, on the day of the launch. There you load, build, pick a bonus and pick the first world. Nobody stays there, and nothing goes home from there. Earth has no flaws, so it gives the fewest loads.

1. **Answer the offer,** from the second world on. See [offers](#offers).
2. **Load.** The number of loads is in [economy](../../design/economy.md#prices). Loads that you do not take are gone when you fly on. You may throw stores away to make room, on any turn. You can only take a load if at least a part of it fits, and the rest of it is lost.
3. **Leave people,** or not.
4. **Send your container,** or not: to Earth, or to a colony. And ask your colonies.
5. **Pick the next world,** one of two. You can change it until you leave. You see the length of the flight, some traits of both worlds, and what each of them offers. Both flights are equally long. After the sixth world there is nothing to pick.

**Only the offer and the next world have to be decided.** The rest you may skip.

**The bonus.** You always have one of three [focus cards](../../design/focus-cards.md): Build, Grow or Scout. A run starts with Build, and the card stays until you change it. You may change it once at each stop, and it counts at once. As long as you have Grow, every new crew comes 1 turn sooner. If the clock is already past that, the crew comes at the end of this turn. Scout shows its traits at once and on every landing, also without a telescope. Scout alone shows the first traits, and with a telescope also the ones after those, whichever of the two comes first. What you have seen cannot be taken back.

## Offers

From the second world on, a world makes you **one offer. Two sides want it, and you decide who gets it.**

| Offer | Yes | No | Which worlds have it |
|---|---|---|---|
| The broken ship | 1 crew comes aboard, for 3 loads of this stop | 3 sealed containers | Any |
| The sleepers | 2 crews come aboard | 2 steps less for Earth | Any |
| The mine | 2 steps less for Earth, and 1 crew stays here for good | Nothing | Any |
| The quiet valley | 1 crew is born at once, for 4 loads of this stop | Nothing | With that many loads |
| The hungry village | It becomes a strong colony of yours, for 4 loads of this stop | 2 crews come aboard | With that many loads |
| The lost settlers | 1 crew comes aboard | They stay as a struggling colony of yours, for 2 loads of this stop | Any |
| The slow freighter | 1 step less for Earth, for 5 loads of this stop | Nothing | With that many loads |
| The old garden | 2 flaws of this world less, for 10 materials | Nothing | With a flaw that kills |

- **They are dealt like cards.** The eight are shuffled before the run. When you land on a world, the offer that you flew past goes under the pile. Then each of the two next worlds gets the top one that fits it, first the left world, then the right one. Very rarely nothing fits, and then that world offers nothing.
- **You see both at once,** also without a telescope.
- **No offer comes twice in a run.** The one you fly to is used up.
- **You answer before you fly on,** and before you ask or help the people who live here. If only one side is possible, you still have to choose it. You need no answer if Yes is not possible and No changes nothing. Then you may still say Yes later on this turn, if it becomes possible, or No, and then the offer is gone.
- **What makes a side impossible:** loads or materials that are not there any more. For the quiet valley also no free bed, and for the mine nobody who could stay aboard. The garden also needs that you have not asked or helped the people here yet.
- **Crews who come aboard** need no free bed. Only a birth needs one, and the birth in the valley does not touch the clock.
- **"Steps less for Earth"** fly home like a container, and do not count as the one of this stop.
- **A colony from an offer** is a colony like any other: it writes, it can be asked, and it can be helped. The village has 2 crews, the settlers 1, and they live there already, so no flaw kills them. If you also leave crews at this stop, the flaws kill from yours, and all who live are counted together.
- **The crew in the mine** is no colony: it brings no point, it cannot be asked, and it writes only once, like all people of an offer.
- **The old garden** takes away the first two flaws that kill in this order: water, soil, temperature, gravity. If there is only one, it takes that. The world counts as it is then, also for what Earth looks for, and people who stay here already are counted again. The loads stay as they were.

## The end of a run

The flight after the sixth world ends at the edge. Then the class is counted one last time, and you see all three sides with their stars. One key starts a new run.

## The two starts

You choose before turn 1.

| Start | At home it starts at step | Messages | Need and ship |
|---|---|---|---|
| First campaign | 1 | They begin fast and slow down, as in [messages](../../design/messages-and-satellites.md#your-first-campaign). The launch counts as stop 1, so the fourth world is stop 5 | Food, and the known ship |
| Later campaign | 2 | Every message takes 2 turns from the start | Any of the nine |

## Different from the design on purpose

| Here | In the design | Why |
|---|---|---|
| Fly on stops only if you can do something about it, or lose somebody | [Also](../../design/mechanics.md#one-turn) for a letter from people you left, for the first container, and for every shortage | AI actors in a browser could do nothing at 53 of 76 stops of a flight |
| Only the Near zone: 6 worlds and an end with stars | 12 stops, and the need goes on | One run has to fit into an evening, and has to ask "again?" |
| Each flight makes it 2 steps worse at home, and the last two make it 3 | [1 step](../../design/the-need.md#the-steps) | The run is half as long, and a colony sends as much. With 1 step careful simulated players lost nobody, and "claim now, or wait?" had one answer. The last two are worse because 15 AI actors had nothing left to decide in the last third |
| A hurried colony sends everything at once | One step [is missing](../../design/the-need.md#what-a-colony-sends), and comes later if somebody helps the colony | One thing less to learn, and "claim now, or wait?" is a question again. Simulated players were right to claim now in 1 of 7 cases. How often it is right now stands in the [check](../../research/need-check.md). The design [expects](../../design/the-need.md#claim-now-or-wait) 3 of 10 |
| A later campaign starts at step 2 at home | Every campaign [starts at step 1](../../design/the-need.md#the-steps) | The first colony is a question from the start, and only a first campaign is gentle |
| What Earth needs can be sent home straight from the hold | You need an [empty container](../../design/missions.md#an-empty-container-goes-home) | There are no missions here, so nobody would have empty ones |
| A sealed container can go home as it is | You open it first and fill it again | One step less to explain. It is worth the same |
| A strong colony sends one container | Two [letters](../../design/planets-and-colonies.md#letters) that offer one load each | About the same supplies, and one thing less to learn |
| Help is the one container that leaves from a world, so Earth gets none from there | A colony calls once, and you [answer](../../design/economy.md#prices) with 10 units, and 3 more for each later call | All 15 AI actors found the same trick: hurry a colony, and heal it on the same turn for 10 units. It took the pain out of the hardest question. Now a hurry costs a point, or a step |
| Halden pays nothing extra for help | It pays [more for a call](../../design/companies-and-rivals.md) | There is only one company here |
| The teacher writes when something arrives or when children are lost | [Each time a step changes](../../design/the-need.md#what-you-see-of-home) | The step always stands on the screen, so half of the letters would say nothing new |
| Hungry turns are counted over the whole run | Only three in a row kill | Without trust, two hungry turns out of three would be free |
| New crews also grow up when the last food was just enough | Only [with food in the hold](../../design/city-ship.md#the-ship-itself) | Nobody is hungry then, so there would be nothing to see that explains it |
| Three reactors at launch | Two | With two, a careless simulated player was hungry on 5 turns of a run |
| You get one of three ships | Always the [ship at launch](../../design/city-ship.md#the-ship-at-launch) | The first turns are not the same moves again. The actors asked for it after the race |
| Almost every world from the second on has one offer | Nothing like it | Players of the first version said that every stop is the same. Whether the full game has offers too is decided after this build |
| The crew in the mine digs for Earth | A [mine](../../design/planets-and-colonies.md#mines) gives materials | So it is a question between the ship and the class. For materials nobody gave a crew |
| The bonus stays until you change it | You pick one at every jump | One forced step less at every stop |
| Grow brings every new crew 1 turn sooner | [The next one 2 turns](../../design/focus-cards.md) | The card stays here. With 2 turns it was always the right one |
| Scout shows 2 more traits, also without a telescope | [1 more](../../design/focus-cards.md) | Nobody took it. Without a telescope it showed nothing, and the card did not say so |
| A workshop saves 4 | [2](../../design/city-ship.md#modules) | With 2 the best opening was always to tear it down |
| The ship picks what goes dark, and farms go last | You pick | You pick earlier, by moving crews. Fewer questions at the end of a turn |
| Bad air counts for what Earth looks for | Tech can fix it | Otherwise "room to live" would be the easiest need, not the hardest |
| The turn log says what was bought | It also says [what was too expensive](../../design/economy.md#what-healthy-looks-like) | The screen shows every price before you can press the button |
| Mines for materials are not in this build | You may leave a crew in a [mine](../../design/planets-and-colonies.md#mines) on any world | One question less at every stop |
| The screen shows at once how many people will live on a world | You learn it with their first letter | Every danger and its reason can be seen before you choose, as the [pillars](../../_shared/pillars.md) ask |
| What you send home needs at least 1 turn | A message can arrive at once | It has to be on its way before it can help |
| The office writes at once | Every message has its delay | It only names what the screen said before the last flight |

## Not in this build

Missions and debt, both kinds of trust, mutiny, officers and teams, satellites, tech and probes, crises and shields, ruins, the cards Research and Rest, sound, saving in the middle of a run.
