# Paper test rules - the full rules and card lists

**These are the paper rules since 2026-12-25:** see [settled](../../decisions/settled.md). They are the rules that [rounds 17 and 18](simulated-playtest.md#rounds-17-and-18-a-fair-test-of-the-delay) played, plus three repairs that no actor has played yet:

- Oss never flies longer than 5 turns.
- If he was first, only a good or perfect claim can answer his.
- Earth's file misses none of his claims.

Good to know:

- **"Earth" is Cradle** in the current design, and the 10-turn countdown is the one in [orders](../../design/orders.md). All other numbers belong to this test only.
- **These rules need a referee,** who rolls for Oss and keeps the dice hidden. For AI actors that is a [program](../../_tools/CONTEXT.md#play-a-round-with-ai-actors), so the text below speaks of "the table".
- **Do not edit the text below by hand.** It comes from the [template](../../_tools/table/players-rules.md) and `ROUNDS[19]` in `table.py`. Change those, then print it again with `python3 -B -I _tools/table/table.py text 19`.
- The [printable pages](https://claude.ai/artifact/Uocb3W1gozpXz6c29mZCSH) are much older: no Oss, no antennas. Change them when a round has passed.

---

You lead a city-ship. Earth sends orders. Captain Oss, who leads another ship, wants the same ones. You play two games: in Game 1 every message takes 2 turns, unless you build antennas. In Game 2 messages arrive at once. The referee tells you which one comes first.

## In one minute

1. **Two orders always wait for you.** Every few turns you stop at one of 2 planets. There you do the work for an order: leave people, build a relay, or study ruins.
2. **Then you claim the order, or you wait.** The first to claim gets containers, and more of them the longer nobody has claimed. So waiting pays, until Captain Oss is there before you.
3. **Oss flies to one order at a time, and can land on any turn.** Sometimes you see where he is going, and now and then he turns aside at the last moment. If he answers your claim, the better claim wins, and you may defend yours.
4. **You eat 2 supplies every turn.** Planets and containers bring more. If you run short, call Earth early.
5. **After turn 20 you decide once more,** hear every result, and count: containers, strong colonies, and the trust of Earth and of your crew.

## You start with

10 crews, 12 supplies, Earth's trust 5, your crew's trust 5. One crew is 100 people, and you need them for almost everything. The ship holds 16 crews and 30 supplies at most, and 12 of each trust.

You also choose one **fix**: air, water, soil or temperature. That flaw no longer counts on any planet. Gravity can never be fixed.

## The five orders

| Order | What to do | Weak | Good | Perfect |
|---|---|---|---|---|
| Found a colony | Leave 3 or more crews on a planet, and 1 aboard. Count the flaws you have not fixed | 2 flaws | 1 flaw | No flaws |
| Settle a heavy world | Leave crews on a planet with heavy gravity. 1 more must stay aboard | 3 crews | 4 crews | 6 crews |
| Build a relay line | Leave 1 crew at a stop. One relay per stop, since the order opened | 1 relay | 2 relays | 4 relays |
| Grow the city | Have enough crews aboard when you claim | 11 crews | 12 crews | 14 crews |
| Read the ruins | Spend supplies on a planet with ruins, in one visit | 2 supplies | 5 supplies | 8 supplies |

Orders keep coming: used ones are shuffled and come back, all but "Grow the city". An order that comes back starts from nothing. The table shows which orders are still in the pile.

## A turn

1. **Gifts:** on turns 5, 10, 15 and 20 you get 1 crew. On turns 10 and 20 also 1 fix.
2. **News, results and letters** arrive. So if the news of Oss's claim comes on this turn, he was first, and you claim after him.
3. **A stop,** if there is one: choose 1 of 2 planets, load its supplies, and do one job there if you like.
4. **Claim or wait.**
5. **Upkeep:** 2 supplies. If you cannot pay, your crew's trust drops by 1.

A flight to the next stop takes 2 or 3 turns.

## Claiming

- **You claim an order as weak, good or perfect,** depending on the work you did. For 4 supplies you can raise a weak claim to good. Perfect comes only from the work itself.
- **One claim for each order.** The next order opens at once.
- **The first to claim gets the bonus:** 1 container, and 1 more for each step in the table below. It comes as soon as Earth can answer, and you keep it even if you lose in the end. You are first if you claim before the news of his claim reaches you.
- **RESULT** is the turn on which you learn who won: 14 turns after your claim with no antenna, 12 with 1, 10 with 2 antennas and in Game 2. It is fixed when you claim, so an antenna you build later does not move it. If Oss was first, it is 10 turns after you heard of his claim.
- **LAST** is the last turn on which you can still answer his claim: 6 turns after you heard of it with no antenna, 8 with 1, 9 with 2 and in Game 2. Never later than turn 20.
- **If Oss was first, only a good or perfect claim can answer his.** Weak work must be raised.
- **Winning** brings 1 container for a weak claim, 2 for a good one, 3 for a perfect one. Earth's trust +1.
- **Losing** brings nothing but 3 supplies, up to turn 20: Earth pays for your report.
- **You never claimed it, and Oss won it:** nothing happens to you. He has the containers.
- When Oss claims an order first, no new one opens for you. Two orders always wait for your own claim, and his can be one of them.

**The bonus grows while nobody has claimed the order:**

| The order has been open for | less than 1 turn | 1-2 turns | 3-5 turns | 6 or more |
|---|---|---|---|---|
| The first to claim gets | 1 container | 2 containers | 3 containers | 4 containers |

If Oss is first, he gets the bonus and you get none of it. The table shows the next turn on which it grows. So: claim now, or wait and risk it?

## Captain Oss

- **He has one ship, so he goes for one order at a time.** As soon as he has landed, he sets off again.
- **He can land on any turn.** From the turn after he set off, a die decides each turn: on 1-2 he is there. So 1 flight in 3 takes a single turn, and none takes more than 5.
- **If he is still flying 2 turns after he set off, you see where he is going,** plus the time of a message. So the long flights you see coming, and the short ones you do not.
- **Nobody knows whom he goes for next.** Before each flight a die decides: on 1-3 he sets off for an order that nobody has claimed, on 4-6 for one that you have claimed. If there is none of that kind, he takes the other. Of those orders he picks the one with the biggest bonus. If two are equal, he prefers "Found a colony" and "Grow the city", because his people make things grow. Then he takes the older one.
- **He sometimes turns aside.** When he lands, a die decides: on 1-4 he claims the order he set off for, on 5-6 he takes another one that nobody has claimed, if there is one. Again the one with the biggest bonus. So even when you see him on his way, no open order is quite safe.
- **In Game 1 the first news of him comes on turn 4 or later,** because it travels too.
- **If you give back the order he is flying to,** or its RESULT comes before he lands, he turns to another.
- **After turn 20** he takes no new orders, but he still answers yours.

**How good is his claim?** Roll a die for it: 1-2 weak, 3-4 good, 5-6 perfect, 7 or more **masterly**, which is better than perfect.

- Add 1 for "Found a colony" and "Grow the city".
- Add 2 if you claimed first: he has read your claim, and knows what to beat. Only when slow messages let your claims cross on the way has he not read it, and the table tells you.

**The better claim wins. If they are equal, whoever was first wins.**

**Defend your claim:** when you and Oss have both claimed an order, you may send Earth more work on it. Your claim then becomes one grade better, and wins as many containers as the better grade. A perfect one becomes masterly, and pays like perfect. You may do it again for the same order, and he does not answer. The first defence costs 4 supplies, and each later one 2 more, whichever order it is for. After turn 20 the price starts again, at 6. It must still arrive in time, so with slow messages you have fewer turns to decide. The table shows your odds: his die is already rolled, you just do not see it.

## Antennas, only in Game 1

- **Leave 1 crew at any stop to run one,** next to whatever else you do there. A relay works as an antenna too, for nothing extra.
- **Each one makes messages 1 turn faster, for 10 turns.** Then your ship is out of its range, and messages are slower again. With 2 in range they are instant. A third does not make them faster, but it keeps them fast for longer.
- **Fast messages help you four times:** news, results and supplies come sooner, you see him coming, and you have more time to answer him and to defend.
- **Each time you leave an antenna or a relay and have 2 or more in range, Earth reads you its file:** how good his claims are. The file is 3 turns behind, so what he claimed since then is not in it. All other claims stay hidden until their RESULT, as they always do in Game 2. So is it better early, or when more is in the file?

## Colonies

- **1 crew dies for each flaw you have not fixed,** gravity too, and at least 1 must survive. At least 1 crew must also stay aboard your ship. If 2 or more survive, the colony is **strong**: your crew's trust +1, and 2 points at the end. If only 1 survives, your crew's trust -1.
- **You may found one at any stop,** also when no order asks for it: 3 crews or more, on a planet with 2 flaws or fewer that you have not fixed. A world with a colony of yours does not come back.
- **Every strong colony writes to you once,** 4 turns after you left, plus the time of a message. It may bring supplies, a crew or trust, or a discovery. Or it asks for help: 3 supplies the first time, 3 more each later time. If you send them within 3 turns, your crew's trust goes up by 1. If you do not, it goes down by 1.

## When supplies or people run out

- **call:** Earth sends 4 supplies for 1 of its trust. Once between two stops.
- **ask:** a strong colony sends 4 supplies, or 1 crew if you ask for people. Each colony does it once, and is worth 1 point less at the end. Not while it is waiting for help itself.
- All of it takes a message there and back: 4 turns with no antenna, 2 with 1, and they come at once with 2 and in Game 2.

## Giving an order back

Once between two stops you may give back an order you have not claimed, for 2 supplies the first time, and 2 more each later time. If Oss has claimed it already, he wins it. The next order opens at once, and it is never the same one.

## Containers (7 cards, shuffled again when they run out)

+4 supplies (2 cards), +3 supplies (2 cards), +1 crew, +1 fix, and a star map: look at the next 5 planets and put them in any order. You get 3 supplies instead of a map or a fix after your last stop, and instead of a second map on the same turn.

## The end

- **You lose the ship** if either trust reaches 0, or nobody is left aboard. Then you score 0.
- **Turn 20 is the last turn for stops and claims.** A claim sent on turn 20 still counts, and so does every result after it.
- **The last decision:** after turn 20 you hear which of your claims Oss has answered. You may defend any of them, and ask strong colonies for supplies, which now arrive at once. Then you hear all results together.
- **Last shipments:** at the very end your strong colonies take what supplies you have left, 5 for 1 point, at most 2 each.
- **Score:** the table shows your points so far. You get 1 for each container, 2 for each strong colony, 1 for each shipment, 1 for every 2 crews still aboard, plus both trusts. Containers you win after turn 20 are not opened. They only count.
- Under 40 is a quiet voyage, 40 to 54 a good one, 55 or more a great one, and 70 or more is a legend: Earth names a star after you.

## How the table works

A referee holds the cards, rolls the dice, moves the numbers and passes the quiet turns. It stops when you have something to decide, and shows the commands that work.

- call, ask, send, defend and drop (giving an order back) work at any prompt. The line "any time" shows when.
- "Coming" lists what will happen on the next turns.
- With each claim the table asks how sure you are of your choice: claiming, or waiting. sure=50 is a coin toss, sure=100 is certain. It is not your chance to win.
- "Between two stops" starts when you arrive at a stop. So you can call, or give an order back, once from each arrival to the next.
- It warns you before your supplies end, and asks again on the last turn to defend a claim.
- After you did something, the table waits for the word go before you pay the upkeep.
- Before a stop, the table asks about "Grow the city" first, because people may leave the ship there.

## Planets (15)

| Planet | Flaws | Supplies | Ruins |
|---|---|---|---|
| Linna | None | +1 |  |
| Orrin | Poor soil | +2 |  |
| Tessaly | No water | +2 | Yes |
| Marrow | Heavy gravity | +3 |  |
| Vireo | Extreme temperature | +3 |  |
| Kestrel | Heavy gravity, Extreme temperature | +3 |  |
| Dunmere | No water, Poor soil | +4 |  |
| Brask | Heavy gravity, Bad air | +4 |  |
| Ilmar | Poor soil, Extreme temperature | +3 | Yes |
| Corvane | Bad air, No water | +4 |  |
| Skarn | Heavy gravity, Bad air, Extreme temperature | +5 | Yes |
| Pell | Bad air, No water, Poor soil | +5 |  |
| Umber | No water, Poor soil, Extreme temperature | +5 | Yes |
| Grist | Bad air, No water, Poor soil, Extreme temperature | +6 |  |
| Cinder | Heavy gravity, Bad air, No water, Extreme temperature | +6 | Yes |
