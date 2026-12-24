# Paper test rules - the full rules and card lists

You lead a city-ship. Earth sends orders, a rival company wants the same ones, and every message takes 2 turns, unless you build antennas. Play two games in one evening: Game 1 with the delay, Game 2 without it.

"Earth" is Cradle in the current design. The [printable pages](https://claude.ai/artifact/Uocb3W1gozpXz6c29mZCSH) are older: they have no antennas, and orders do not come back. Change them when a round has passed.

## Set up

1. Shuffle planets, orders and containers into three face-down piles. If planets or containers run out, shuffle the used ones again.
2. Take the Game 1 track and ship sheet. Put coins on **10 crews, 8 supplies, Earth's trust 5, crew's trust 5**. The sheet stops at 16 crews, 30 supplies and 12 for each trust.
3. Tick one **fix**: air, water, soil or temperature. That flaw no longer counts on any planet. Gravity can never be fixed.
4. Turn over 2 orders: A and B. The next ones will be C, D, E and so on. You start turn 1 at a stop.

## Every turn, in this order

1. **Read the box.** Take a new crew or a new fix if it is printed there.
2. **Rival.** From turn 2, roll once for each undecided order the rival has not claimed yet. **On a 6, you hear that the rival claimed it, but not how well.** Write LAST and RESULT on the track.
3. **Result.** If RESULT is written in this box, decide that order.
4. **Stop.** If STOP is written here, turn over 2 planets and choose 1. Take its supplies. You may leave crews or spend supplies there for an order. Discard both planets.
5. **Claim.** If you meet an order, you may claim it now as weak, good or perfect. **Raise it:** you may pay 4 supplies to make your claim one grade better. Write RESULT on the track, then **turn over the next order at once**. One claim per order, and the same crews never count for two orders.
6. **Upkeep.** Pay 2 supplies, or 3 if you have 4 crews or fewer. If you cannot pay it all, go to 0 supplies and your crew's trust drops by 1.
7. **Fly.** After a stop, roll. 1–3: the next stop is in 2 turns. 4–6: in 3 turns. Write STOP there.

Each time you really cannot decide between claiming and waiting, make a mark on the ship sheet. That is what this tests.

## Printed on the turn track

| Turn | What happens |
|---|---|
| 1 | You are at a stop |
| 5 and 15 | +1 crew if you have 4 or more supplies |
| 10 and 20 | +1 fix, and +1 crew if you have 4 or more supplies |
| 20 | Last turn |
| 21 to 30 | Results only. These turns are not played |

## When to write LAST and RESULT

| | Game 1, no antenna: messages take 2 turns | Game 1, 1 antenna: 1 turn | Game 1, 2 antennas, and Game 2: instant |
|---|---|---|---|
| Rival claims: LAST | +6 turns | +8 turns | +9 turns |
| Rival claims: RESULT | +10 turns | +10 turns | +10 turns |
| You claim: RESULT | +14 turns | +12 turns | +10 turns |

These numbers follow from the 10-turn countdown in [orders](../../design/orders.md), plus the turns that each message takes.

- **LAST** is the last turn you can still answer the rival's claim. It is never later than turn 20.
- **Both claimed?** The first claim on your track stays first, whatever you hear later: Earth sees at once who came first. Keep only its RESULT. The better claim still wins.

## Antennas, only in Game 1

- **Build one** at any stop, for 2 supplies, also if you do something else there. One per stop. It needs no crew.
- **Each antenna makes messages 1 turn faster,** so with 2 they are instant. You cannot use more than 2.
- **It counts for everything you write on the track from then on.** What is already written stays.
- **With 2 antennas you also hear how well the rival claims,** and how well it made the claims you already heard of: make that roll now. In Game 2 you never hear that.
- **A relay** for the order "Build a relay line" also works as an antenna, so you cannot build another one at that stop. An antenna does not count for that order.

## Deciding an order

- **Rival claimed?** Roll: 1–3 weak, 4–5 good, 6 perfect.
- **The better claim wins,** and any claim beats no claim. If they are equal, whoever was first wins.
- **You win:** open 1 container for a weak claim, 2 for good, 3 for perfect. Earth's trust +1.
- **You were first:** open 1 extra container, even if you lose.
- **You never claimed:** Earth's trust −1. Turn over the next order.

So 2 orders are always waiting for your claim. **Orders keep coming:** when the pile is empty, shuffle the used orders again, without "Grow the city". An order is used when you claim it, or when it is decided. An order that comes back is new: relays, colonies and ruins from before do not count for it.

## Colonies and containers

- **Settling:** 1 crew dies for each flaw you have not fixed, and at least 1 must survive. If 2 or more survive, the colony is strong: crew's trust +1. If only 1 survives: crew's trust −1.
- **One order, one colony:** you can settle only once for each order.
- **Open a container:** take the top card and use it now.
- **Force one open:** at any time, for 2 of Earth's trust. It scores no point.

## The end

- **You lose the ship** if either trust reaches 0 or you have no crews aboard. A lost ship scores 0.
- **Turn 20 is the last turn.** Then decide every RESULT in boxes 21 to 30, in order. Later ones do not count.
- **Score:** 1 for each container you won, 2 for each strong colony, plus both trusts.
- Under 15 is weak, 15–22 is solid, 23 or more is excellent.

## Orders (5, and all but "Grow the city" can come back)

| Order | What to do | Weak | Good | Perfect |
|---|---|---|---|---|
| Found a colony | Leave 3 or more crews on a planet. Count only the flaws you have not fixed | 2 flaws | 1 flaw | No flaws |
| Settle a heavy world | Leave crews on a planet with heavy gravity. At least 1 must survive | 3 crews | 4 crews | 6 crews |
| Build a relay line | Leave 1 crew at a stop to build a relay. One relay per stop, starting when the order opens. Relays are not colonies | 1 relay | 2 relays | 4 relays |
| Grow the city | Have enough crews aboard. You can claim this on any turn, not only at a stop | 11 crews | 12 crews | 14 crews |
| Read the ruins | Visit a planet with ruins and spend supplies there | 2 supplies | 5 supplies | 8 supplies |

## Planets (15)

| Planet | Flaws | Supplies | Ruins |
|---|---|---|---|
| Linna | None | +1 | |
| Orrin | Poor soil | +2 | |
| Tessaly | No water | +2 | Yes |
| Marrow | Heavy gravity | +3 | |
| Vireo | Extreme temperature | +3 | |
| Kestrel | Heavy gravity, extreme temperature | +3 | |
| Dunmere | No water, poor soil | +4 | |
| Brask | Heavy gravity, bad air | +4 | |
| Ilmar | Poor soil, extreme temperature | +3 | Yes |
| Corvane | Bad air, no water | +4 | |
| Skarn | Heavy gravity, bad air, extreme temperature | +5 | Yes |
| Pell | Bad air, no water, poor soil | +5 | |
| Umber | No water, poor soil, extreme temperature | +5 | Yes |
| Grist | Bad air, no water, poor soil, extreme temperature | +6 | |
| Cinder | Heavy gravity, bad air, no water, extreme temperature | +6 | Yes |

## Containers (7)

| Card | Copies | Effect |
|---|---|---|
| +4 supplies | 2 | Add them to your ship now |
| +3 supplies | 2 | Add them to your ship now |
| +1 crew | 1 | Frozen volunteers wake up and join you |
| +1 fix | 1 | Tick one more fix. If all four are ticked, take 3 supplies |
| Star map | 1 | Look at the top 5 planet cards and put them back in any order |
