# Economy simulation - do the prices in the design hold together?

Run on 2026-12-24 with `python3 -I _tools/economy.py`, which reads its numbers from the design tables. Change a number there and run it again.

**This is not a playtest.** It shows whether the numbers can work, not whether the choices are fun. One author wrote the numbers, the targets and the simulated players, so passing every target proves less than it sounds.

## Question

With these numbers, does every way of playing Chapter 1 keep meeting real choices? There are two ways to fail: nothing worth buying, or nothing you can afford.

## Method

- 2,000 campaigns for each of 8 play styles, from launch to the last order: 12 stops, the void, 6 orders.
- Six styles plan ahead. The **Newcomer** picks worlds at random and does not see the void coming. **Anyone** gets a new random mix of habits in every game.

- **Building takes time,** as in [economy](../design/economy.md#building-takes-time): one building at a time, fast repairs. The simulated players still pay for everything at the stop, where a real player may pay later.

## Results

Run again on 2026-12-24, after building time was added. Bold is the best of the planning styles.

| | Steady | Settler | Builder | Scholar | Turtle | Miner | Newcomer | Anyone |
|---|---|---|---|---|---|---|---|---|
| Lost the ship | 1% | 1% | 1% | 1% | 2% | 0% | 3% | 2% |
| Hungry at least once | 23% | 30% | 33% | 28% | 49% | 8% | 66% | 35% |
| Stops where it could afford nothing | 14% | 16% | 17% | 22% | 26% | 6% | 5% | 22% |
| Crews at the end | 9.8 | 8.3 | **12.6** | 10.5 | 11.9 | 9.9 | 6.8 | 10.8 |
| Hull at the end | 14.7 | 13.1 | 19.4 | 14.7 | 14.8 | **24.0** | 12.4 | 15.0 |
| Tech levels, of 12 | 5.5 | 3.5 | 4.1 | **9.8** | 5.4 | 4.3 | 3.6 | 5.8 |
| Strong colonies | 3.8 | **5.3** | 0.8 | 2.8 | 0.8 | 0.1 | 3.3 | 2.3 |
| Colony calls answered | 1.9 | **2.3** | 0.3 | 1.3 | 0.4 | 0.1 | 2.4 | 1.1 |
| Can field 3 squadrons | 94% | 94% | 24% | 84% | 69% | 75% | 94% | 69% |

All 11 targets in [economy](../design/economy.md) were met. No style is best at everything.

## Run again after the campaign simulation

Later on 2026-12-24 the [campaign simulation](campaign-simulation.md#what-to-change) changed the design: cheaper satellites, a reward for being first, at most 2 squadrons from the drone bay, and neutral colonies for 40. The table above is from before that.

| | Before | Now |
|---|---|---|
| Supplies that come from containers | 13% | 18% |
| Colony calls a Settler can answer | 51% | 66% |
| Newcomers who go hungry | 67% | 60% |
| With no friends, can field 3 squadrons | 39% | 2% |

The other 7 targets hold, with little change. The last row missed its target of 15% to 50%, because the drone bay limit is meant to make friends matter. Alexander [replaced the target](../decisions/settled.md) with one about winning the war, which this script does not play. How often each style is first comes from `campaign.py`. For the Miner it is a guess.

## What it taught

Lessons 1 to 7 come from before building took time, so their numbers are from the older version.

1. **The first guess had no scarcity.** With slightly better reactors and cheaper modules, ships fed themselves, the hold stayed full and most loads were wasted.
2. **Leaving people must be free.** With a price of 12 materials to found a colony, 76% of newcomers lost the ship instead of 3%. And when planners never left people behind to save a hungry ship, up to 14% of them lost it instead of 1%.
3. **Halden's extra materials must come later.** 6 more materials when it founds a colony: 43% of newcomers lost the ship. 6 more when the colony calls: 2%, and a Settler keeps 38% of its promises. With 3 more it keeps 47%, with nothing extra 58%. The target is at least 50%, and Halden is the first company people play, so the design now uses 3.
4. **The rising hull price does real work.** With a flat price of 6, Builders ended with 67 materials to spare, instead of 10.
5. **Homes needed room for 6 crews, not 5.** With 5 they are full at launch, nobody is born, and the order "Grow" is out of reach in the Near zone. With 6, five of the eight styles have 12 crews by turn 12.
6. **An army must stay expensive without friends.** At half the price for a drone bay squadron, 60% of players with no friends had 3 squadrons instead of 43%, and colonies mattered less.
7. **A lost turn for a moved crew is cheap.** All targets held after the rule was added.
8. **Building time is felt, but it does not sink ships.** Farms and reactors come later, so a third of Builders go hungry instead of 14%, and half of the Turtles instead of a third. Ships lost barely change.
9. **Building time leaves less slack for promises.** A Settler can answer 51% of the calls instead of 55%, and the target is at least 50%. With Halden's extra 3 materials it is about 3 points lower than before.

## Which numbers are fragile

Each number was moved up and down alone, 400 to 600 games each, with building time included. Differences under 3 points may be noise.

| Touch with care | What one step does |
|---|---|
| Farm, 3 food | 2: up to 95% of ships lost. 4: the ship feeds itself |
| Reactor, 3 energy | 2: up to 89% lost. 4: the ship feeds itself |
| Loads for each flaw, 1 | 0: up to 64% lost. 2: no scarcity |
| One load, 5 units, and 3 loads at a stop | One less: up to 14% to 18% lost. One more: too easy |
| Better farms, 1 more food | 0: up to 13% lost |
| Grow card, 2 turns sooner | 3: more mouths, so a Settler answers only 38% of the calls |
| Repairs, 4 materials, and satellites, 6 | 2 more: a Settler answers 46% to 48% of the calls |
| A module, 2 turns | 3: safe for the ship, but a Settler answers just under half of the calls |

**Safe to change for feel:** cheaper satellites and repairs, mines, food at launch, the price of a neutral colony, and the Build card. A longer void, 12 turns, costs up to 12% of ships.

## Weak spots

- **The hold limit does little.** It was full at 1 stop in 5, but unlimited space changed almost no result. The limited number of loads makes the choice. It is [on trial](../design/economy.md) in stage 2.
- **Scarcity still fades late.** In the Far zone, Steady makes a little more each turn than it uses.
- **Containers were only 12% of all supplies,** near the lower limit. With the reward for being first they are 18%.
- **Builders are poorly prepared for the war.** 24% can field 3 squadrons. A first-time Builder may feel punished for a war nobody announced.

## What was not tested

- Chapter 2 and the finale. Only the start of the war was estimated: friends, stores, and one stop.
- How long it takes to raise the squadrons: the estimate only counts whether you can pay for them.
- Rivals. An order is won by a fixed chance for each style, between 20% and 45%.
- Neighbours in the hull, company abilities, laws, secret orders, ruins, black holes, and the Scout and Rest cards.
- Tricks with crews. The simulated players never move a crew just to get the workshop discount, so this does not prove that the rule stops them.
- Trust is rough: the start at 5 and a slow recovery to 5 are assumptions.
- Also assumed: a crisis after 40% of stops, one flaw fixed for every second tech level, better farms at the third level, and flaw chances of 50%, 40% and 25% by zone.
- Whether any of this is fun.

## What was left out of the brief on purpose

The economy started from a general brief for live games. These parts do not fit a single-player game without money, so they are not in the design: premium currency, player trading and its taxes, protection against gold sellers, and changing prices on a live server. The turn log in [economy](../design/economy.md) takes the place of live dashboards.
