# Economy simulation - do the prices in the design hold together?

Run on 2026-12-24 with `python3 -I _tools/economy.py`, which reads its numbers from the design tables. Change a number there and run it again.

**This is not a playtest.** It shows whether the numbers can work, not whether the choices are fun. One author wrote the numbers, the targets and the simulated players, so passing every target proves less than it sounds.

## Question

With these numbers, does every way of playing Chapter 1 keep meeting real choices? There are two ways to fail: nothing worth buying, or nothing you can afford.

## Method

- 2,000 campaigns for each of 8 play styles, from launch to the last order: 12 stops, the void, 6 orders.
- Six styles plan ahead. The **Newcomer** picks worlds at random and does not see the void coming. **Anyone** gets a new random mix of habits in every game.

## Results

| | Steady | Settler | Builder | Scholar | Turtle | Miner | Newcomer | Anyone |
|---|---|---|---|---|---|---|---|---|
| Lost the ship | 0% | 1% | 1% | 0% | 1% | 0% | 3% | 1% |
| Hungry at least once | 16% | 29% | 14% | 17% | 32% | 1% | 65% | 24% |
| Stops where it could afford nothing | 12% | 15% | 9% | 19% | 20% | 6% | 5% | 20% |
| Crews at the end | 9.8 | 8.3 | **13.5** | 10.5 | 12.4 | 9.9 | 6.8 | 11.0 |
| Hull at the end | 14.8 | 13.2 | 21.1 | 15.0 | 15.4 | **24.0** | 12.5 | 15.3 |
| Tech levels, of 12 | 5.5 | 3.5 | 4.1 | **10.2** | 5.5 | 4.3 | 3.5 | 6.0 |
| Strong colonies | 3.8 | **5.3** | 0.9 | 2.7 | 0.6 | 0.0 | 3.3 | 2.3 |
| Colony calls answered | 2.2 | **2.5** | 0.3 | 1.4 | 0.3 | 0.0 | 2.4 | 1.2 |
| Can field 3 squadrons | 96% | 95% | 27% | 88% | 73% | 73% | 94% | 72% |

All 11 targets in [economy](../design/economy.md) are met. No style is best at everything.

## What it taught

1. **The first guess had no scarcity.** With slightly better reactors and cheaper modules, ships fed themselves, the hold stayed full and most loads were wasted.
2. **Leaving people must be free.** With a price of 12 materials to found a colony, 76% of newcomers lost the ship instead of 3%. And when planners never left people behind to save a hungry ship, up to 14% of them lost it instead of 1%.
3. **Halden's extra materials must come later.** 6 more materials when it founds a colony: 43% of newcomers lost the ship. 6 more when the colony calls: 2%, and a Settler keeps 38% of its promises. With 3 more it keeps 47%, with nothing extra 58%. The target is at least 50%, and Halden is the first company people play, so the design now uses 3.
4. **The rising hull price does real work.** With a flat price of 6, Builders ended with 67 materials to spare, instead of 10.
5. **Homes needed room for 6 crews, not 5.** With 5 they are full at launch, nobody is born, and the order "Grow" is out of reach in the Near zone. With 6, five of the eight styles have 12 crews by turn 12.
6. **An army must stay expensive without friends.** At half the price for a drone bay squadron, 60% of players with no friends had 3 squadrons instead of 43%, and colonies mattered less.
7. **A lost turn for a moved crew is cheap.** All targets held after the rule was added.

## Which numbers are fragile

Each number was moved up and down alone, 400 games each. Differences under 3 points may be noise.

| Touch with care | What one step does |
|---|---|
| Farm, 3 food | 2: up to 94% of ships lost. 4: the ship feeds itself |
| Reactor, 3 energy | 2: up to 86% lost. 4: the ship feeds itself |
| Loads for each flaw, 1 | 0: up to 57% lost. 2: no scarcity |
| One load, 5 units, and 3 loads at a stop | One less: about 10% lost. One more: too easy |
| Better farms, 1 more food | 0: up to 10% lost |

**Safe to change for feel:** satellites, repairs, mines, food at launch, the price of a neutral colony, and the Build and Grow cards. A longer void, 12 turns, costs up to 8% of ships.

## Weak spots

- **The hold limit does little.** It was full at 1 stop in 5, but unlimited space changed almost no result. The limited number of loads makes the choice. It is [on trial](../design/economy.md) in stage 2.
- **Scarcity still fades late.** In the Far zone, Steady and Builder make about 1 unit a turn more than they use.
- **Containers are only 12% of all supplies,** near the lower limit. If winning orders feels unimportant, raise the size of a container first.
- **Builders are poorly prepared for the war.** 27% can field 3 squadrons. A first-time Builder may feel punished for a war nobody announced.

## What was not tested

- Chapter 2 and the finale. Only the start of the war was estimated: friends, stores, and one stop.
- Rivals. An order is won by a fixed chance for each style, between 20% and 45%.
- Neighbours in the hull, company abilities, laws, secret orders, ruins, black holes, and the Scout and Rest cards.
- Tricks with crews. The simulated players never move a crew just to get the workshop discount, so this does not prove that the rule stops them.
- Trust is rough: the start at 5 and a slow recovery to 5 are assumptions.
- Also assumed: a crisis after 40% of stops, one flaw fixed for every second tech level, better farms at the third level, and flaw chances of 50%, 40% and 25% by zone.
- Whether any of this is fun.

## What was left out of the brief on purpose

The economy started from a general brief for live games. These parts do not fit a single-player game without money, so they are not in the design: premium currency, player trading and its taxes, protection against gold sellers, and changing prices on a live server. The turn log in [economy](../design/economy.md) takes the place of live dashboards.
