# Roadmap - eight stages, each with a gate

**Out of date since 2026-12-26:** there are no rival companies and no war of conquest any more, and home is Earth: see [settled](../decisions/settled.md). The rows about them stay until Chapter 2 has a new design.

| Stage | Build | Continue only if |
|---|---|---|
| 1 | Paper test of Chapter 1 | It passes its own test: see [01_paper-test](01_paper-test/CONTEXT.md) |
| 2 | The Near zone on screen: hull, crews, three suns with two worlds each, offers, the class at home, colonies that can help it, rooms that get better | You start a second run without being asked |
| 3 | All of Chapter 1 with one playable company, two rivals, colonies, satellites, both kinds of trust and the backup ending | Players argue about whether to obey the last order |
| 4 | One war zone alone, with plain shapes: ship, squadrons, travelling news | You would play it even without Chapter 1 |
| 5 | All of Chapter 2, connected to the colonies and satellites from Chapter 1 | Players regret or enjoy how they treated their colonies |
| 6 | The unknown signal, the clues and the finale | Players did not expect it, but say they could have known |
| 7 | Laws, secret orders and the other two companies | Each one makes you play differently |
| 8 | Final art, sound and a demo | It is worth showing on Steam |

If stage 4 fails, release Chapter 1 with the [backup ending](../design/last-order-and-endings.md).

Stage 2 is being built in [02_near-zone](02_near-zone/CONTEXT.md). Its first version was a race for three orders against one rival. The class at home took its place on 2026-12-26. Folders for stages 3 to 8 do not exist on purpose. Each one is copied from `_templates/build/` when the gate before it passes.

## Documents still to write

Proposed during the import. A stub already holds the questions to answer.

| Stage | Write | Complete or extend |
|---|---|---|
| 2 | [technical plan](../design/technical.md), [interface](../design/interface.md) | [city-ship](../design/city-ship.md): the hull at launch, hex by hex. Its neighbours have rules now. [Economy](../design/economy.md): compare its targets with real turns |
| 3 | Style guide for messages and events, `_shared/voice.md`, no stub yet | [orders](../design/orders.md): from 10 to about 15. [Tech](../design/tech-and-scientists.md): all 12 by name and cost |
| 4 | [enemy AI](../design/enemy-ai.md) | [war: fights](../design/war-fights.md) and [outrun the news](../design/war-outrun-the-news.md): fix the known problems |
| 5 | | [taking Cradle](../design/war-taking-cradle.md): first real numbers |
| 6 | | [first contact](../design/first-contact.md): full text of the signal, the clues and the finale |
| 7 | | [laws and secret orders](../design/laws-and-secret-orders.md): full lists. [Companies](../design/companies-and-rivals.md): Ostara and Quorum as playable |
| 8 | [art and sound](../design/art-and-sound.md), [Steam page and demo](../design/steam-page.md) | [look and mood](../design/look-and-mood.md) |

**Watch out in stage 2:** a colony can send Earth one delivery, write and thank you, and you can help it with one container. Calls, trust and more come in stage 3. [Crises](../design/crises.md) belong to stage 3 too, so in stage 2 a neighbour changes only beds. And in a [first campaign](../design/messages-and-satellites.md#your-first-campaign) letters start fast and get slower on the way. So let testers also play with the full delay, or the stage says nothing about it.
