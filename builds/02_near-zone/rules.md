# Rules of stage 2 - everything the code needs, and nothing else

The full design is bigger. This file says which part of it counts here, fills the gaps, and names every place where this build differs. **The program reads its numbers from the design, and from this file wherever this build needs its own.**

**What is chosen, and what is not:** Alexander decided that the [need at home](../../design/the-need.md) takes the place of the race, that the ship, the stops, the offers and the letters stay, that rooms get better like a tree of talents, and that you fly through several suns: see [settled](../../decisions/settled.md). How it is done here is a proposal. The rules of the race are kept in [rules-race](rules-race.md), because older reports speak about them.

## A run

You command one city-ship of the company Halden. You leave Earth, fly to three suns, and stop at two worlds of each. The run ends when you pass the edge of the Near zone. At home a class of 24 children lives on what you send. **Three sides want the same people and the same supplies: the class, the worlds and the ship.** At the end each side gets up to 3 stars.

| What | Number | Note |
|---|---|---|
| Worlds in a run | 6 | Two worlds at each of three suns. The launch does not count. After the last one comes one more flight, to the edge |
| Chance that a trait is a flaw | 50% | The same guess as in the [simulations](../../research/economy-simulation.md). An [asteroid](../../design/star-map.md#asteroids) and some [suns](../../design/star-map.md#suns) have their own rule |
| Turns until it gets 1 step worse on Earth | 2 | From the launch to the edge, also in flight |
| Hungry turns that cost nobody | 2 | In the whole run. Each later one costs a crew |
| News from a colony | 3 turns | After you left it. It says how many live |
| Thanks from a strong colony | 8 turns | After you left it. It sends 1 sealed container, once |
| A colony is ready | 12 turns | After you left it |
| Crews that must stay aboard | 1 | |
| One more reactor at launch | On hex 1, 1 | So the ship starts with three reactors, and with one empty hex |
| What a workshop saves | 4 | On everything you build |

| Side | What counts | One star | Two stars | Three stars |
|---|---|---|---|---|
| The class | Children who still sit in the class | 12 | 18 | 23 |
| The worlds | 2 points for each strong colony, 1 for each struggling one | 2 | 4 | 7 |
| The ship | Crews aboard | 8 | 12 | 16 |

If nobody is left aboard, the run ends on that turn, and no side gets a star. Otherwise it would pay to let the ship die before it gets worse at home. A run that is over takes no commands, and one key starts a new one.

## The way

The [flights, the suns, the asteroids and the black hole](../../design/star-map.md) are as in the design.

- **Stop 1 is Earth.** From there two routes lead to two suns. You land at the first world of the sun that you pick. From there two routes lead to two other worlds of the same sun. From that second world two routes lead to two new suns, and so on. After the sixth world there is only the edge.
- **The six kinds of sun are shuffled before the run.** The first two are the ones you see from Earth, the next two the ones you see from the second world, the last two the ones you see from the fourth. Each sun has three worlds: the one on which you land first, and the two that you choose between there.
- **The traits are rolled one by one,** each with the chance from the first table. On the worlds of a yellow sun the temperature is always good, on those of a red sun always bad.
- **Pairs.** Every two worlds between which you choose are a pair. In each pair, one of the two worlds is an asteroid with the chance from the [design](../../design/star-map.md#asteroids), and which one is a coin toss. All its traits are bad, whatever the sun says.
- **The length of each route is rolled on its own,** with the same chance for both numbers. Then the sun changes it, for the flight to its second world. Then better engines change it. It never goes below the shortest flight.
- **The [black hole](../../design/star-map.md#the-black-hole)** lies on one of the four routes to the second and the third sun. In a first campaign it is always one of the two to the third sun. That route has the length from the table of flights, and better engines make it shorter too.
- **A sun counts** from the turn on which you land at its first world, for as long as you have not landed at the next sun, or passed the edge.

**What you see from afar:** which sun it is, whether a world is an asteroid, the length of the flight, the black hole, and what the worlds offer. Of the traits you see as many as the design says, if a telescope on your ship works. Without one you see none of them. But what is sure you always know: all traits of an asteroid, and the temperature at a yellow and a red sun. Those that are sure do not count as seen. **At a young sun a telescope shows nothing:** what you know of its first world before you land there, and of its other two before you land on them, is only what is sure.

Which traits a telescope shows first is rolled for each world. What you have already read stays known until you land. In flight, a telescope that works also shows the world you fly to.

## Two clocks

**The ship counts turns.** Food, energy, births, knowledge and building go by them.

**Outside time passes too,** normally 1 turn in each turn of the ship. On each turn of a flight past the black hole, it is as many as the [design](../../design/star-map.md#the-black-hole) says. Everything that is not aboard goes by the time outside: when it gets worse on Earth, how old a colony is, and how long letters and deliveries fly. So **"3 turns after" means time outside, whenever it is about a colony, a letter, a delivery or Earth.** If two turns pass outside at once, they come one after the other.

## What changes from run to run

**Other suns, another need and another ship.** A run has one of the three needs and one of five ships, so there are fifteen starts.

| Ship | Crews | Food | Hull | It has already learned |
|---|---|---|---|---|
| Known | As at launch | As at launch | The [ship at launch](../../design/city-ship.md#the-ship-at-launch), with the reactor from the first table | Nothing |
| Long | 8 | As at launch | The same, and one more empty hex on 2, 2 and one on 3, 2 | Nothing |
| Full | 11 | 10 | The same, but the hex on 3, 1 is empty, so there is no telescope | Nothing |
| Fast | 9 | As at launch | The same, but the hex on 2, -1 is empty, so there is no workshop | Ion engines |
| Learned | 9 | 10 | The same | Second bench |

- **The need** decides which store Earth wants from you, and which worlds it looks for: see [the need](../../design/the-need.md#what-earth-looks-for) and [containers](../../design/missions.md#an-empty-container-goes-home).
- **A [first campaign](#the-two-starts)** is always about food, with the known ship.
- **A new run brings something new:** on the screen it never has the need or the ship of the run before it, and never the known ship together with food. Of many ways it takes the one that has least in common with your last two runs: other offers, other suns, other worlds. A first campaign and the same worlds again are what they are.

## One turn

1. **Time passes outside.** For each turn that passes there: first it gets worse on Earth, if it is time for that. Then what flies to Earth and is due arrives, and steps come off.
2. **Finished jobs are ready.** A new room that needs a crew takes one without work by itself, if there is one. That is a new job, so this crew starts on the next turn.
3. **Your mail arrives,** and so do the containers that colonies send. The letter that was written first comes first, also if two turns have passed outside. Of letters that are equally old, the one that says how many live in a new colony comes first. The others keep the order in which they were written.
4. **You arrive,** if this turn is a stop or the edge. First the children are counted who are lost at this step. Then, at the worst step, Earth takes a delivery, but not at the edge.
5. **You act,** in any order and as often as you like. At the edge the run is over instead.
6. **The year passes:** energy, then food, then births, then knowledge.
7. **If you were at a world, you fly on now.** Then the length of the flight is fixed.

So something that reaches Earth on the turn on which you arrive still helps in time.

**On Earth it gets worse** for the first time as many turns after the launch as the first table says, and then again each time as many turns later. The launch is turn 1, so with 2 turns that is on turns 3, 5, 7 and so on, until you fly past the black hole.

**Fly on** is one key that ends turns until there is something new for you to do, as in [mechanics](../../design/mechanics.md#one-turn). It stops when:

- you land,
- a job is done, and you can pay for another room with something in it,
- a room is ready or a crew has grown up, and now a free crew could start in a room that has none,
- you can pay for an improvement that helps, and one turn before you could pay for none of its level that helps. It stops for the same one again only after you have bought something: what you could pay for before, and now not any more, is new again. It never stops for one that costs less than the one you have just bought, as long as another one is open that costs as much. It never stops after the last world, and not for an improvement that does nothing for the ship as it is or in the rest of the run: a room that you do not have, a big mirror on the way to the last world, or faster engines if the last flight is already as short as it can be,
- a colony has become ready that has sent nothing yet, and what it sends now would reach Earth before the run ends,
- food or energy runs out next turn, and something on the ship helps against it before you land: a sealed container, a room without its crew, one that would be ready in time, or an improvement that you can pay for. It stops once, and again if it gets worse: more rooms go dark, the first crew would starve on this turn, or a new container could help. What runs out only on the turn on which you land can wait for the world,
- it is the last turn on which a colony can still save a child: what you ask for now is there when you land,
- a crew has starved, or the teacher writes that a child is lost.

If several of these come on one turn, you read the most urgent one, and also the last moment to ask a colony, because that does not come back.

All other letters wait until the flight stops, and are marked there as new. A container that comes in flight is aboard at once, but it does not stop you either, unless food or energy is short, or your people are free and can start a room only with the materials in it. What a shortage will cost stands on the screen before you leave a world.

## The need at home

As in [the need](../../design/the-need.md#the-steps), but it gets worse by the turn and not with each flight: it never goes above step 5, and at most 2 steps are stored. At which step it starts depends on the [campaign](#the-two-starts).

- **You always see two things:** how it is now, and how it will be when you arrive if you change nothing. What is on its way is counted in. If children would be lost, the screen says how many before you fly on. As long as you choose between two routes, you see it for both.
- **At step 5 Earth takes a delivery itself,** when you arrive at a world. It takes it from the colony you left first that is alive and has sent nothing yet. For the colony this is the same as if you had hurried it, also if it was ready. The delivery flies from there on this turn, like one that you asked for. The screen names that colony before you fly on.
- **At the edge** the children are counted one last time. Earth takes nothing there, because the run is over.

## What goes home

**One container leaves from each world, and you decide who gets it:** Earth, or one of your struggling colonies. You fill it with 12 units from your hold, or you send a sealed one as it is. From Earth itself you send nothing.

- **For Earth** the 12 units are of what Earth needs. The container takes 1 step off when it arrives.
- **For a colony** they are of any one store. The colony is strong from that turn on. A colony that was hurried cannot be helped any more.
- **With a [container press](../../design/tech-and-scientists.md#improvements)** as many leave from each world as the improvement says, as long as a workshop works. Each one goes where you want.

**You may also open a sealed container,** on any turn, if anything fits into the hold. Then you have 12 units more of one store that you choose, and what does not fit is lost. At launch you have no sealed container.

**Everything flies to Earth as long as a message,** but never less than 1 turn.

## Colonies

- **You leave crews at any world,** as many as you like. Not on Earth. Each flaw kills one crew, once. Only bad air kills nobody, because the people of Halden build domes. The world still gives a load for it. At a dead sun one crew more dies. With landing maps one danger less kills: the first of the flaws that kill in the order water, soil, temperature, gravity, or else the rays of the dead sun.
- **How many live decides,** as in [planets and colonies](../../design/planets-and-colonies.md): nobody, and the colony is dead. 1 crew, and it is struggling. 2 or more, and it is strong. If you leave more people at the same stop, all of them are counted together, and the flaws only once.
- **After you have asked or helped a colony, nobody can join it any more.** From then on only a hurry, a container or seed boxes change it.
- **A colony that Earth looks for** has both traits of the [need](../../design/the-need.md#what-earth-looks-for) without a flaw. Here even bad air counts as a flaw, because people from Earth do not want to live under a dome. A flaw that landing maps make harmless is still a flaw.
- **You may ask a colony for its delivery on any turn,** also at the stop where you left it. Only what would reach Earth after the end of the run you cannot ask for. Each colony sends once.
- **How much it sends depends on how many live there,** and not on whether you hurry it: see [the need](../../design/the-need.md#what-a-colony-sends), in the column for a colony that is ready. 1 crew sends what a struggling colony sends, also if a container has made it strong. 2 or more send what a strong one sends, and more on a world that Earth looks for.
- **Ready** is a colony when it is as old as the first table says. How old it is counts from the stop where you left it, in time outside. So a flight past the black hole makes your colonies ready sooner, and faster engines leave them less time.
- **Hurried** is a colony that you ask before that. It sends just as much, but it has to pay for it: a strong one is struggling from that turn on, and a struggling one is dead. **A hurry stays:** no container and no seed boxes make this colony strong again.
- **A struggling colony that you have only just left, or that just began here, has nothing to send yet.** You can ask it from the next turn on. A strong one can send something at once.
- **A strong colony thanks you** with a container, on the turn from the first table. If it is not strong on that turn, or if you had to help it with a container, it sends none.
- **Seed boxes** make each colony strong that is struggling, was never hurried and is old enough, at step 3 of a turn, before the mail, if a lab works. That is no help from you: it can still be asked, and it thanks you if it is strong in time.

| Letter | Arrives |
|---|---|
| A new colony: how many live | On the turn from the first table |
| A colony that you asked: what it thinks about it. Not if you help it after that, before the letter has come | As many turns after that |
| A colony that you helped, and the last one from a colony that died because it was hurried | As many turns after that |
| The people of an [offer](#offers): what became of them, or of what you did. Not if a colony comes out of it, because that writes itself, and not if nothing changed | As many turns after your answer |
| A colony that sends a container to thank you | With the container |
| The teacher: what has reached Earth, or that children were lost | As old as every message |
| The office: Earth has taken a delivery | At once |
| Your ship: a job is ready, a crew grew up, people were hungry, rooms were dark, the seed boxes have grown, or messages are slower from now on | At once |
| Everything that is still on its way | At the edge |

## The ship

- **Hull, rooms and neighbours** as in [city-ship](../../design/city-ship.md), with the [ship at launch](../../design/city-ship.md#the-ship-at-launch). A reactor and a workshop are loud, with or without a crew.
- **You can build** homes, a farm, a reactor, a workshop, a telescope and a lab. **One workshop and one telescope are enough:** a second one would not help, so you cannot build it as long as there is one, also if it is not ready yet.
- **A new hex must touch the hull,** and here the size that the [design](../../design/city-ship.md) names is a hard limit. You may build a room on a new hex in one job: then you pay for both and wait for both, and every discount counts for each of the two.
- **You may change any room** into another one, except the antenna. It is gone when the work starts, and its crew has nothing to do. You pay first, so a workshop still makes its own change cheaper, and with fast hands also faster.
- **A crew in a new job starts on the next turn.** Until then its room makes nothing and makes nothing cheaper, but it uses its energy already. On turn 1 every crew has worked there before.
- **A room works** if it is ready, was not dark in the year before this turn, and has a crew that did not start there on this turn. Homes, the antenna and the telescope need no crew. What a room makes when the year passes hangs only on the light of that year: a farm that was dark last time makes food again.
- **Leaving people or losing them:** crews without work go first. Then the workshops lose theirs, then the labs, then farms and reactors together. Each time the newest goes first. If two are equally new, the farm goes before the reactor, and of two that are alike the one goes that stands first in the table of the ship. You can move crews again on the same turn. Crews have no names: whoever goes to a post that had a crew when the turn began loses nothing.

## Better rooms

The [improvements](../../design/tech-and-scientists.md#improvements) are the ones of the design, all 24 of them. They take the place of the focus cards.

- **You buy an improvement on any turn,** if you have enough knowledge. It counts at once, but faster engines count from the next start on, so at a world for the flight you pick there, and Fast hands from the next job on. Knowledge at launch is 0.
- **More beds, food, energy or knowledge, and what a workshop saves,** count for each such room, and add up with what the sun does. Homes never hold less than nobody.
- **A room that needs no crew any more** lets its crew go at once, and works without one. It uses its energy on every turn, like a telescope. A job that builds such a room takes no crew when it is ready.
- **The nursery** counts like the time for a new crew in the design. If the clock is already past it, the crew comes at the end of this turn, if the clock runs on it.
- **In a sleeping hall** a crew eats nothing if it has no post in a room when the year passes. A crew in a new job has a post. If all homes are dark in this year, everybody eats.
- **Fast hands and big tools** need a workshop that works when you start the job, like every discount. A room on a new hex is one job. A job takes at least 1 turn.
- **A big mirror** shows what it shows as soon as you buy it, if a telescope works. The telescope and what Earth or a sun hides follow the rules of [the way](#the-way).
- **Survey probes, landing maps and the field lab** work on the turn on which you land, if their room works then. If you buy probes or maps at a world and the telescope works, they count at once for this world too, and people who stay here already are counted again, as long as you have not asked or helped them. What probes and maps bring stays until you leave, also if you tear down the telescope. The field lab brings something only when you land, not at the edge.
- **A clear line** makes each colony ready sooner that is not ready yet.
- **Good advice** adds to each delivery of a colony that leaves after you have bought it, also if Earth takes it. It does not add to containers and offers.
- **Radio school** saves children each time they are counted, at the edge too.
- **Better engines** count from the next flight on, and add up with each other.

## Too little energy or food

- **Energy.** One room goes dark for each missing unit, for this turn only: workshops, then labs, telescopes, homes and farms, of each kind the newest first, and of two equally new ones the one that stands first in the table of the ship. The antenna never does. If more is missing than rooms can go dark, the energy is simply at 0.
- **A dark room is of no use.** A dark farm makes no food, a dark lab no knowledge, and in dark homes nobody grows up. On the next turn a dark workshop makes nothing cheaper, and a dark telescope shows nothing new. So whoever lands with a dark telescope picks the next world without seeing it.
- **To choose for yourself,** take a crew off a farm, a lab or a workshop before the turn ends: without a crew it uses no energy.
- **Food.** If there is less than the crews eat, the turn is hungry. A turn that ends with exactly 0 food is not. The free hungry turns are in the first table. A lab that loses its crew to hunger makes no knowledge in this year, because knowledge comes last.
- **Births.** The clock runs on every turn that is not hungry, if there are more beds with light than crews aboard. Otherwise it waits, but it does not start again. The new crew is there at the end of the turn on which the clock is full, and then the clock starts from 0.
- **A full hold** loses what does not fit. What is made and what is used in a year are counted together, and only what is left over has to fit. Energy goes in first, while the food for this turn still lies there.

## At a stop

Turn 1 is a stop too: Earth, on the day of the launch. There you load, build and pick the first sun. Nobody stays there, and nothing goes home from there. Earth has no flaws, so it gives as many loads as a perfect world, and no sun changes that.

1. **Answer the offer,** from the second world on. See [offers](#offers).
2. **Load.** The number of loads is in [economy](../../design/economy.md#prices), and the sun and probes change it. Loads that you do not take are gone when you fly on. You may throw stores away to make room, on any turn. You can only take a load if at least a part of it fits, and the rest of it is lost.
3. **Leave people,** or not.
4. **Send your container,** or not: to Earth, or to a colony. And ask your colonies.
5. **Pick the next world,** one of two. You can change it until you leave. After the sixth world there is nothing to pick.

**Only the offer and the next world have to be decided.** The rest you may skip.

## Offers

From the second world on, a world makes you **one offer. Two sides want it, and you decide who gets it.**

| Offer | Yes | No | Which worlds have it |
|---|---|---|---|
| The broken ship | 1 crew comes aboard, for 3 loads of this stop | 3 sealed containers, and 1 step less for Earth | Any |
| The sleepers | 2 crews come aboard | 3 steps less for Earth | Any |
| The mine | 2 steps less for Earth, and 1 crew stays here for good | Nothing | Any |
| The silent station | 20 knowledge | 1 step less for Earth | Any |
| The drifting engine | Each flight takes 1 turn less, for 12 materials | 15 energy | Any |
| The slow freighter | 1 step less for Earth, 4 turns later, for 5 loads of this stop | Nothing | With that many loads, but not the sixth |
| The quiet valley | 1 crew is born at once, for 5 loads of this stop | 1 step less for Earth | With that many loads, and no asteroid |
| The hungry village | It becomes a strong colony of yours, for 5 loads of this stop | 3 crews come aboard | With that many loads and a flaw that kills, and no asteroid |
| The lost settlers | 2 crews come aboard | They stay as a struggling colony of yours, for 2 loads of this stop | With a flaw that kills, and no asteroid |
| The old garden | 2 flaws of this world less, for 15 materials | Nothing | With bad water, bad soil or a bad temperature, and no asteroid |

- **They are dealt like cards.** The ten are shuffled before the run. When you land on a world, the offer that you flew past goes under the pile. Then each of the two next worlds gets the top one that fits it, first the left world, then the right one. Very rarely nothing fits, and then that world offers nothing. For what fits, the loads of a world are counted with its sun, but without probes.
- **You see both at once,** also without a telescope.
- **No offer comes twice in a run.** The one you fly to is used up.
- **You answer before you fly on,** and before you ask or help the people who live here. If only one side is possible, you still have to choose it. You need no answer if Yes is not possible and No changes nothing. Then you may still say Yes later on this turn, if it becomes possible, or No, and then the offer is gone.
- **What makes a side impossible:** loads or materials that are not there any more. For the quiet valley also no free bed, where a bed in dark homes is a bed too, and for the mine nobody who could stay aboard. The garden also needs that you have not asked or helped the people here yet.
- **Crews who come aboard** need no free bed. Only a birth needs one, and the birth in the valley does not touch the clock.
- **"Steps less for Earth"** fly home like a container, and do not count as the one of this stop. The freighter arrives as many turns after your answer as the table says, but never sooner than a container. 
- **The drifting engine** adds up with better engines. Its energy goes into the hold, and what does not fit is lost.
- **A colony from an offer** is a colony like any other: it writes, it can be asked, and it can be helped. The village has 4 crews, the settlers 1, and they live there already, so nothing kills them. If you also leave crews at this stop, the flaws kill from yours, and all who live are counted together.
- **The crew in the mine** is no colony: it brings no point, it cannot be asked, and it writes only once, like all people of an offer.
- **The old garden** takes away the first two flaws in this order: water, soil, temperature. If there is only one, it takes that. The world counts as it is then, also for what Earth looks for, and people who stay here already are counted again. Its loads stay as they were when you landed.

## The end of a run

The flight after the sixth world ends at the edge. Then the class is counted one last time, and you see all three sides with their stars. A message without a name arrives there, as in [voices](../../design/voices.md#the-message-at-the-end-of-chapter-1). It knows one thing that you did, and it changes no number. One key starts a new run.

## The two starts

You choose before turn 1.

| Start | At home it starts at step | Messages | Need and ship |
|---|---|---|---|
| First campaign | 2 steps are stored | They begin fast and slow down, as in [messages](../../design/messages-and-satellites.md#your-first-campaign). The launch counts as stop 1, so the fourth world is stop 5 | Food, and the known ship |
| Later campaign | 1 step is stored | Every message takes 2 turns from the start | Any of the fifteen |

## Different from the design on purpose

| Here | In the design | Why |
|---|---|---|
| Fly on stops only if you can do something about it, or lose somebody | [Also](../../design/mechanics.md#one-turn) for a letter from people you left, for the first container, and for every shortage | AI actors in a browser could do nothing at 53 of 76 stops of a flight |
| Only the Near zone: 6 worlds and an end with stars | Three zones, and the need goes on | One run has to fit into an evening, and has to ask "again?" |
| On Earth it gets worse by the turn | [1 step](../../design/the-need.md#the-steps) with each flight | Only then does a faster ship help anybody, and only then is a black hole a question. The speed is about the same: 5 turns are 2 or 3 steps, because the run is half as long and a colony sends as much |
| A colony is ready after a number of turns | At the [third stop](../../design/the-need.md#what-a-colony-sends) after it | The same reason. Time is one thing here, not two |
| A hurried colony sends everything at once, and stays struggling for good | One step [is missing](../../design/the-need.md#what-a-colony-sends), and comes later if somebody helps the colony | Five of seven AI actors found the same way out: hurry a colony, and heal it with the next container. Then the hardest question cost nothing. Three of them wished for a hurry that hurts |
| How much a colony sends depends on how many live there | On whether it is strong | A container that makes 100 people strong for a moment brought 3 steps out of nothing |
| Improvements for each kind of room | [Focus cards](../../design/focus-cards.md), and three branches of tech | 17 of 18 runs ended with the same card. The design says: then delete the cards |
| A danger that landing maps make harmless is still there for Earth | It counts as good if your tech [has fixed it](../../design/the-need.md) | The maps show a way around it. The ground is as poor as before |
| Knowledge waits until you pay with it | It goes into the next level [at once](../../design/economy.md#one-question-per-resource) | One thing less to choose in advance, and nothing gets lost |
| A later campaign starts with less in store at home | Every campaign [starts at step 1](../../design/the-need.md#the-steps) | The first colony is a question from the start, and only a first campaign is gentle |
| What Earth needs can be sent home straight from the hold | You need an [empty container](../../design/missions.md#an-empty-container-goes-home) | There are no missions here, so nobody would have empty ones |
| A sealed container can go home as it is | You open it first and fill it again | One step less to explain. It is worth the same |
| A strong colony sends one container | Two [letters](../../design/planets-and-colonies.md#letters) that offer one load each | About the same supplies, and one thing less to learn |
| Help is the one container that leaves from a world, so Earth gets none from there | A colony calls once, and you [answer](../../design/economy.md#prices) with 10 units, and 3 more for each later call | A hundred people more who live well, or one step for Earth: that is the question at every world |
| Halden pays nothing extra for help | It pays [more for a call](../../design/companies-and-rivals.md) | There is only one company here |
| The teacher writes when something arrives or when children are lost | [Each time a step changes](../../design/the-need.md#what-you-see-of-home) | The step always stands on the screen, so half of the letters would say nothing new |
| Hungry turns are counted over the whole run | Only three in a row kill | Without trust, two hungry turns out of three would be free |
| New crews also grow up when the last food was just enough | Only [with food in the hold](../../design/city-ship.md#the-ship-itself) | Nobody is hungry then, so there would be nothing to see that explains it |
| Three reactors at launch | Two | With two, a careless simulated player was hungry on 5 turns of a run |
| You get one of five ships | Always the [ship at launch](../../design/city-ship.md#the-ship-at-launch) | The first turns are not the same moves again. The actors asked for it after the race, and again after round 5 |
| Almost every world from the second on has one offer | Nothing like it | Players of the first version said that every stop is the same. Whether the full game has offers too is decided after this build |
| The crew in the mine digs for Earth | A [mine](../../design/planets-and-colonies.md#mines) gives materials | So it is a question between the ship and the class. For materials nobody gave a crew |
| A workshop saves 4 | [2](../../design/city-ship.md#modules) | With 2 the best opening was always to tear it down. With 4 it is one of several good ones |
| The ship picks what goes dark, and farms go last | You pick | You pick earlier, by moving crews. Fewer questions at the end of a turn |
| Bad air counts for what Earth looks for | Tech can fix it | Otherwise "room to live" would be the easiest need, not the hardest |
| The turn log says what was bought | It also says [what was too expensive](../../design/economy.md#what-healthy-looks-like) | The screen shows every price before you can press the button |
| Mines for materials are not in this build | You may leave a crew in a [mine](../../design/planets-and-colonies.md#mines) on any world | One question less at every stop |
| The screen shows at once how many people will live on a world | You learn it with their first letter | Every danger and its reason can be seen before you choose, as the [pillars](../../_shared/pillars.md) ask |
| What you send home needs at least 1 turn | A message can arrive at once | It has to be on its way before it can help |
| The office writes at once | Every message has its delay | It only names what the screen said before the last flight |

## Not in this build

Missions and debt, both kinds of trust, mutiny, officers and teams, satellites, the probes of the full game, crises and shields, ruins, focus cards, sound.
