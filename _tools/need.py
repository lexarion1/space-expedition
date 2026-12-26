#!/usr/bin/env python3
"""The rules of stage 2 a second time, written from the documents alone and never from the game's code.

    python3 -I _tools/need.py                           play some runs and print two small tables (seconds)
    python3 -I _tools/need.py --games 900 --from 5000   more runs, other dice (default 600, from 0)
    python3 -I _tools/need.py --record 40 FILE          write 40 runs, for the tests of the game, and print what they cover (20 seconds)

Two programs that were written apart find each other's mistakes: the game plays the recording, and after every turn it
has to have the same ship. A "!" stands before a command that the rules refuse, and then the game has to refuse it too.
So never repair this file by looking at the game. Read builds/02_near-zone/rules.md again.
Every number comes from there and from the design. Where the text leaves something open, a comment says "Guess:".
Half of the recorded runs are played by a sensible player, half by one who picks legal commands at random, and one by
somebody who only wants a larger hull.
Standard library only.
"""
import json
import random
import re
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
from statistics import mean
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
TRAITS = ("air", "water", "soil", "temperature", "gravity")
STORES = ("food", "energy", "materials")
CREWED = ("farm", "reactor", "workshop")
LOUD = ("reactor", "workshop")
ROOMS = ("homes", "farm", "reactor", "workshop", "telescope")  # what you can build
DARK = ("workshop", "telescope", "homes", "farm")  # what goes dark first
CARDS = ("build", "grow", "scout")
NEEDS = dict(food="Food", medicine="Medicine", room="Room to live")
OFFERS = dict(wreck="The broken ship", sleepers="The sleepers", mine="The mine", valley="The quiet valley", village="The hungry village",
              settlers="The lost settlers", freighter="The slow freighter", garden="The old garden")
WORDS = dict(one=1, two=2, three=3, first=1, second=2, third=3, fourth=4)


# ---------------------------------------------------------------- the numbers
@lru_cache(None)
def doc(name):
    """A document without its links and bold marks."""
    path = ROOT / ("builds/02_near-zone/rules.md" if name == "rules" else f"design/{name}.md")
    return re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", path.read_text(encoding="utf-8")).replace("**", "")


def row(name, label):
    """The other cells of the first table row that starts with this label."""
    for line in doc(name).splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if line.startswith("|") and cells[0] == label:
            return cells[1:]
    raise SystemExit(f"no row '{label}' in {name}.md")


def ints(text):
    return [int(x) for x in re.findall(r"\d+", text)]


def num(name, label, nth=0, cell=0):
    return ints(row(name, label)[cell])[nth]


def said(name, pattern):
    """The numbers of a sentence, also when they are written as words."""
    m = re.search(pattern, doc(name))
    if not m:
        raise SystemExit(f"cannot find '{pattern}' in {name}.md")
    out = [int(x) if x.isdigit() else WORDS[x] for x in m.groups()]
    return out[0] if len(out) == 1 else out


def hexes(text):
    return [tuple(map(int, x)) for x in re.findall(r"\b(\d+), (-?\d+)", text)]


def side(text, colony):
    """What one side of an offer brings and costs, from its cell in the table."""
    parts = dict(aboard=r"(\d+) crews? comes? aboard", born=r"(\d+) crews? (?:is|are) born", stays=r"(\d+) crews? stay", box=r"(\d+) sealed", steps=r"(\d+) steps? less",
                 flaw=r"(\d+) flaw", loads=r"for (\d+) load", materials=r"for (\d+) materials")
    out = {k: int(re.search(p, text)[1]) for k, p in parts.items() if re.search(p, text)}
    if sorted(out.values()) != sorted(ints(text)):
        raise SystemExit(f"cannot read the offer '{text}' in rules.md")
    return {**out, "colony": colony} if "colony of yours" in text else out


def numbers():
    n = SimpleNamespace()
    n.worlds, n.flaw = num("rules", "Worlds in a run"), num("rules", "Chance that a trait is a flaw") / 100
    n.free_hunger, n.stay = num("rules", "Hungry turns that cost nobody"), num("rules", "Crews that must stay aboard")
    n.thanks, n.thanks_box = num("rules", "Thanks from a strong colony"), num("rules", "Thanks from a strong colony", cell=1)
    n.children = said("rules", r"a class of (\d+) children")
    n.stars = {k: [int(x) for x in row("rules", f"The {k}")[1:4]] for k in ("class", "worlds", "ship")}
    n.points = dict(zip(("strong", "struggling"), ints(row("rules", "The worlds")[0])), dead=0)
    n.need0, worse = dict(first=num("rules", "First campaign"), full=num("rules", "Later campaign")), "Steps worse with each flight"
    n.late = said("rules", worse + r", from world (\d+) on")
    n.worse = [0] + [num("rules", f"{worse}, from world {n.late} on" if i >= n.late else worse) for i in range(1, n.worlds + 1)]  # for the flight from each world. The launch costs nothing
    n.worst, n.stored = said("rules", r"it never goes above step (\d+), and at most (\d+) steps are stored")
    n.gift, n.home_steps = said("rules", r"You fill it with (\d+) units from your hold"), said("rules", r"The container takes (\d+) steps? off when it arrives")
    n.fastest = said("rules", r"but never less than (\d+) turn")
    n.kills = said("rules", r"Each flaw kills (\w+) crew")
    n.struggling, n.strong = said("rules", r"(\d+) crew, and it is struggling\. (\d+) or more, and it is strong")
    n.ready = said("rules", r"at the (\w+) stop after it, and the edge is no stop")
    n.deadly = re.search(r"kill in this order: ([a-z, ]+)\.", doc("rules"))[1].split(", ")  # bad air is not among them: Halden builds domes
    here = dict(zip(("village", "settlers"), said("rules", r"The village has (\d+) crews, the settlers (\d+)")))
    n.offers = {x: SimpleNamespace(yes=side(yes, here.get(x)), no=side(no, here.get(x)), loads="many loads" in where, flaw="flaw that kills" in where)
                for x, (yes, no, where) in ((x, row("rules", label)) for x, label in OFFERS.items())}

    n.loss = {k: num("the-need", str(k), cell=3) for k in range(n.worst + 1)}
    n.traits = {k: [x.strip().lower() for x in row("the-need", label)[0].split(",")] for k, label in NEEDS.items()}
    n.sends = {k: num("the-need", label)  # the column "Ready", also for a colony that is hurried
               for k, label in dict(struggling="Struggling", strong="Strong", wanted="Strong, on a world that has what Earth looks for").items()}
    n.store = {k: s for s, k in re.findall(r"(food|energy|materials) for (food|medicine|room)", doc("missions"))}

    n.module, n.change, n.cheapest = num("economy", "Any module"), num("economy", "Change a module"), said("economy", r"nothing ever costs less than (\d+)")
    n.t_module, n.t_hex = num("economy", "Build or change a module"), num("economy", "Add a hull hex")
    n.loads, n.flaw_loads, n.load = num("economy", "Loads at a stop"), num("economy", "Loads for each flaw"), num("economy", "One load")
    n.box, n.have = num("economy", "One sealed container"), {k: num("economy", f"{k.capitalize()} at launch") for k in STORES}
    n.room, n.noise, n.shop = num("city-ship", "Homes"), num("city-ship", "Homes next to a loud module"), num("rules", "What a workshop saves")
    n.farm, n.eats, n.reactor = num("city-ship", "Farm"), said("economy", r"(\d+) per crew each turn"), num("city-ship", "Reactor")
    n.uses = {k: sum(ints(row("city-ship", k.capitalize())[1])) for k in (*ROOMS, "antenna")}
    n.engine, n.hold, n.birth = num("city-ship", "Engines", 1), num("city-ship", "Hold"), num("city-ship", "New crew")
    n.biggest = said("city-ship", r"can grow to about (\d+) hexes")
    n.card_build, n.card_grow = num("focus-cards", "Build"), said("rules", r"every new crew comes (\d+) turns? sooner")  # Grow is weaker here than in the design
    n.jump, n.visible, n.scout = ints(row("star-map", "Jump")[0]), num("star-map", "Traits you see before you choose a route"), num("rules", "Traits that Scout shows")
    n.delay = said("rules", r"Every message takes (\d+) turns from the start")
    n.slowdown = [(said("messages-and-satellites", r"which is stop (\d+), the table above counts"), num("messages-and-satellites", "No satellites")),  # in a first campaign
                  tuple(said("messages-and-satellites", r"From stop (\d+) on, they take (\d+) turn"))]

    # The ships: the table of the design with one more reactor and without the lab. Its order counts when crews leave and rooms go dark
    n.hull = {hexes(at)[0]: what.lower().replace("lab", "empty") for at, what in re.findall(r"^\| (\d+, -?\d+) \| (\w+) \|$", doc("city-ship"), re.M)}
    n.hull[hexes(row("rules", "One more reactor at launch")[0])[0]] = "reactor"
    n.ships = {}
    for ship in ("known", "long", "full"):
        crews, food, hull = row("rules", ship.capitalize())  # a hex that is named there is empty: one more, or one without its telescope
        n.ships[ship] = SimpleNamespace(crews=(ints(crews) or [num("city-ship", "Crews at launch")])[0], food=(ints(food) or [n.have["food"]])[0],
                                        hull={**n.hull, **dict.fromkeys(hexes(hull), "empty")})
    return n


N = numbers()
STARTS = [("first", "known", "food")] + [("full", ship, need) for ship in N.ships for need in NEEDS]  # the first campaign, then the nine starts
PLACE = {at: i for i, at in enumerate(N.hull)}
GARDEN = N.offers["garden"].yes["flaw"]  # so many flaws it takes


# ---------------------------------------------------------------- the rules
class Illegal(Exception):
    """The rules do not allow this command here. It has changed nothing."""


def around(at):
    """The hexes that touch this one: both numbers differ by at most 1, and their sum does too."""
    return [(at[0] + q, at[1] + r) for q in (-1, 0, 1) for r in (-1, 0, 1) if (q or r) and abs(q + r) <= 1]


def bad(flaws, traits):
    """Which of these traits are flaws of this world."""
    return [x for x in traits if flaws[TRAITS.index(x)]]


def lack(n):
    """So many are missing. The recording needs the ones that are just too few."""
    return f"{n if n < 3 else 'many'} too few"


def alike(room, rooms):
    """The others of this kind that are equally new. Between them the table of the ship decides."""
    return [x for x in rooms if x is not room and (x.kind, x.made) == (room.kind, room.made)]


class Run:
    def __init__(self, seed, start="first", ship="known", need="food"):
        dice = random.Random(f"need-{seed}")
        self.seed, self.start, self.ship, self.wish = seed, start, ship, need
        self.dice = random.Random(f"player-{seed}")  # for the players: the rules throw no dice after this
        self.stops = [1]
        for _ in range(N.worlds + 1):  # after the last world comes the edge
            self.stops.append(self.stops[-1] + dice.randint(*N.jump))
        self.worlds = [[]] + [[[dice.random() < N.flaw for _ in TRAITS] for _ in "LR"] for _ in range(N.worlds)]
        self.offers = dice.sample(list(OFFERS), len(OFFERS))
        self.t, self.over, self.turns, self.commands, self.seen = 1, None, [], [], Counter()
        self.crews, self.have, self.boxes = N.ships[ship].crews, {**N.have, "food": N.ships[ship].food}, 0
        # old: there was a crew at this post when the turn began, also on turn 1. dark: it went dark at the end of the last turn. made: the turn on which it was ready
        self.hexes = {at: SimpleNamespace(at=at, kind=kind, crew=kind in CREWED, old=kind in CREWED, dark=False, made=0) for at, kind in N.ships[ship].hull.items()}
        self.job, self.growth, self.hungry, self.card = None, 0, 0, "build"
        self.need, self.children, self.flying, self.colonies, self.pile = N.need0[start], N.children, [], [], self.offers[:]
        self.last, self.at, self.loads, self.flaws = 0, 0, N.loads, [False] * len(TRAITS)  # last: the stop you reached last. at: the same, or None in flight
        self.offer = self.ahead = self.route = None
        self.sent, self.turned = "", False  # at this stop: who got the container, and whether the card was changed
        self.taken = "", {}  # at this stop: the offer that has its answer, and what that side brings and costs
        self.starved = []  # the posts that lost their crew to hunger at the end of the last turn
        self.known, self.eyes = 0, [False, False]  # eyes: has the telescope shown you something since you landed, and has Scout
        self.look()

    # -------------------------------------------- what is true now
    def rooms(self, *kinds):
        return [h for h in self.hexes.values() if h.kind in kinds]

    def working(self, kind):
        """What is of use now: a crew in a new job starts on the next turn, and what went dark last counts for nothing."""
        return [h for h in self.rooms(kind) if h.crew and h.old and not h.dark]

    def idle(self):
        return self.crews - sum(h.crew for h in self.hexes.values())

    def lit(self):
        """What uses energy: a crew that is new makes nothing yet, but its room is lit already."""
        return [h for h in self.rooms(*N.uses) if h.crew or h.kind not in CREWED]

    def burns(self):
        return -(-len(self.hexes) // N.engine) + sum(N.uses[h.kind] for h in self.lit())

    def noise(self, h):
        """How many loud rooms are next to this one. A reactor and a workshop are loud, with or without a crew."""
        return sum(x in self.hexes and self.hexes[x].kind in LOUD for x in around(h.at))

    def beds(self, homes=None):
        """In these homes, or in all of them."""
        return sum(max(0, N.room - N.noise * self.noise(h)) for h in (self.rooms("homes") if homes is None else homes))

    def space(self):
        return N.hold * len(self.hexes) - sum(self.have.values())

    def trip(self):
        """How long it takes to Earth: as long as a message. In a first campaign the stop you reached last decides, and the launch is stop 1."""
        return max(N.fastest, N.delay if self.start != "first" else next((turns for stop, turns in N.slowdown if self.last + 1 >= stop), 0))

    def price(self, what, old):
        """A new hex with a module in one job is two things, and the card and the workshop make each of them cheaper. A workshop also makes its own change cheaper."""
        less = N.card_build * (self.card == "build") + N.shop * bool(self.working("workshop"))
        parts = [] if old else [len(self.hexes)]
        parts += [] if what == "hull" else [N.change if old and old.kind != "empty" else N.module]
        return sum(max(N.cheapest, x - less) for x in parts)

    def forecast(self):
        """The step at home when you arrive next, if you change nothing."""
        need = min(N.worst, self.need + N.worse[self.at or 0])
        for turn, steps in self.flying:
            if turn <= self.stops[self.last + 1]:
                need = max(-N.stored, need - steps)
        return need

    def ready(self, c):
        return self.last >= c.stop + N.ready  # at the edge, which is no stop, nobody asks and nobody takes

    def kind(self, c):
        """What a colony can send depends on its state, and on the world if it is strong."""
        return "wanted" if c.state == "strong" and c.wanted else c.state

    def closed(self, c):
        """After you have asked or helped a colony, nobody can join it any more."""
        return c.sent or c.helped > 0

    def limits(self, answer):
        """What this side of the offer asks for."""
        side, here = getattr(N.offers[self.offer], answer), self.here()
        yield side.get("loads", 0) <= self.loads, "loads: " + lack(side.get("loads", 0) - self.loads)
        yield side.get("materials", 0) <= self.have["materials"], "materials: " + lack(side.get("materials", 0) - self.have["materials"])
        yield "born" not in side or self.crews + side["born"] <= self.beds(), "no free bed"
        yield self.crews - side.get("stays", 0) >= N.stay, "nobody could stay aboard"
        yield "flaw" not in side or not (here and self.closed(here)), "the people here were asked or helped"

    def possible(self, answer):
        return all(ok for ok, _ in self.limits(answer))

    def owes_answer(self):
        """Not if Yes is not possible and No changes nothing."""
        return bool(self.offer) and (self.possible("yes") or bool(N.offers[self.offer].no) and self.possible("no"))

    # -------------------------------------------- what changes it
    def look(self):
        """How many traits you know of the next worlds, in flight of the one you fly to. What each of the two has shown stays known until you land."""
        if self.last < N.worlds:
            glasses, scout = self.rooms("telescope"), self.card == "scout"
            works, before = any(not h.dark for h in glasses), self.known
            self.eyes[0] |= works
            self.eyes[1] |= scout
            self.known = N.visible * self.eyes[0] + N.scout * self.eyes[1]
            self.seen["traits: " + ("Scout and " if scout else "") + ("a telescope" if works else "a dark telescope" if glasses else "no telescope")] += self.at is not None
            self.seen["traits: read only in flight"] += self.at is None and self.known > before
            self.seen["traits: still known without the telescope"] += self.at is None and not glasses and before >= N.visible
            self.seen["traits: Scout after the telescope is gone"] += self.at is not None and scout and not works and self.known > max(before, N.scout)

    def store(self, what, n, label):
        """What does not fit is lost."""
        fits = min(n, self.space())
        self.have[what] += fits
        self.seen[f"hold: {label} lost"] += fits < n

    def board(self, n):
        """Crews come, or leave if n < 0. If nobody idle is left the workshops lose theirs, then farms and reactors together, the newest first."""
        self.crews += n
        while self.idle() < 0:
            posts = [h for h in self.hexes.values() if h.crew]
            h = min(posts, key=lambda h: (h.kind != "workshop", -h.made, h.kind != "farm", PLACE.get(h.at, 99)))
            h.crew = False
            self.seen["crews: lost from a post"] += 1
            self.seen["crews: lost from the first of two alike"] += bool(alike(h, posts))

    def send(self, steps):
        self.flying = sorted(self.flying + [[self.t + self.trip(), steps]])
        self.seen[f"home: a flight of {self.trip()}"] += 1
        self.seen[f"home: in a first campaign {'in flight from' if self.t > self.stops[self.last] else 'at'} stop {self.last + 1}"] += self.start == "first"

    def here(self):
        return next((c for c in self.colonies if c.stop == self.at), None)

    def settle(self, mine=0, theirs=0):
        """People stay at this stop, all of them in one colony. mine: the ones you left. theirs: the ones who lived here."""
        c = self.here()
        if not c:
            c = SimpleNamespace(stop=self.at, mine=0, theirs=0, sent=False, hurried=0, helped=0, healed=0, thanked=False)  # hurried and healed: on which turn. helped: how often
            self.colonies.append(c)
        c.mine, c.theirs = c.mine + mine, c.theirs + theirs
        self.count(c)

    def count(self, c):
        """Each flaw kills one of yours, once. Bad air kills nobody, but Earth does not want such a world."""
        before, wish = self.worlds[self.at][self.way], N.traits[self.wish]
        c.alive = max(0, c.mine - N.kills * len(bad(self.flaws, N.deadly))) + c.theirs
        c.state = "strong" if c.alive >= N.strong else "struggling" if c.alive >= N.struggling else "dead"
        c.wanted = not bad(self.flaws, wish)
        # These two are only for COVER. mended: thanks to the garden, which had more flaws to choose from than it takes
        c.airless, c.mended = bad(self.flaws, wish) == ["air"], c.wanted and bool(bad(before, wish)) and len(bad(before, N.deadly)) > GARDEN

    def deliver(self, c, hurried):
        """The one delivery of a colony. A hurry does not make it smaller, but the colony pays with its state. Returns what kind of colony it was."""
        kind = self.kind(c)
        self.send(N.sends[kind])
        self.seen["wanted: but struggling"] += kind == "struggling" and c.wanted
        self.seen["wanted: not with bad air"] += kind == "strong" and c.airless
        self.seen["wanted: only after the garden"] += kind == "wanted" and c.mended
        c.sent = True
        if hurried:
            c.hurried = self.t
            c.state, c.alive = ("struggling", c.alive) if c.state == "strong" else ("dead", 0)
        return kind

    # -------------------------------------------- the commands
    # Each one first says what has to be true, and why it is refused if it is not. Only below its empty yield it changes something.
    def check(self, line):
        """Every reason against this command now, and the command itself, ready to go on."""
        word, *rest = line.split()
        step = getattr(self, "do_" + word)(*rest)
        return ["the run is over"] * bool(self.over) + [why for ok, why in iter(lambda: next(step, None), None) if not ok], step

    def do(self, line):
        """One command, or Illegal."""
        why, step = self.check(line)
        if self.offer == "garden":
            missing = N.offers["garden"].yes["materials"] - self.have["materials"]
            self.seen[f"offer: the garden, materials: {lack(missing)}"] += missing in (1, 2)
        if why:
            raise Illegal(why[0])
        self.commands.append(line)
        next(step, None)

    def can(self, line):
        """Does it, if the rules allow it."""
        try:
            self.do(line)
            return True
        except Illegal:
            return False

    def do_build(self, spot, what):
        at = tuple(map(int, spot.split(",")))
        old = self.hexes.get(at)
        price, shops = self.price(what, old), self.working("workshop")
        yield not self.job, "one building at a time"
        yield what in ROOMS or what == "hull", "nobody can build this"
        yield not old or what != "hull", "there is a hex already"
        yield old or any(x in self.hexes for x in around(at)), "a new hex must touch the hull"
        yield old or len(self.hexes) < N.biggest, "the hull cannot grow any more"
        yield not old or old.kind != "antenna", "the antenna stays"
        yield not old or old.kind != what, "it is one already"
        yield price <= self.have["materials"], lack(price - self.have["materials"])
        yield
        self.have["materials"] -= price
        self.job = self.t + N.t_hex * (not old) + N.t_module * (what != "hull"), at, what
        self.seen["build: with two workshops"] += len(shops) > 1
        self.seen["build: a new crew in the workshop makes nothing cheaper"] += not shops and any(h.crew and not h.old for h in self.rooms("workshop"))
        self.seen["build: a workshop makes its own change cheaper"] += shops == [old]
        dark = not shops and any(h.dark for h in self.rooms("workshop") if h.crew and h.old)
        self.seen["build: a dark workshop makes nothing cheaper"] += dark
        self.seen["build: it went dark before the telescope"] += dark and any(not h.dark for h in self.rooms("telescope"))
        self.seen["build: " + ("an empty hex" if what == "hull" else "a hex with a module" if not old else "a module" if old.kind == "empty" else "a change")] += 1
        if old:  # what stood here is gone, and its crew has nothing to do
            old.kind, old.crew, old.old = "empty", False, False

    def do_crew(self, spot, on):
        """Crews have no names: whoever goes to a post that had a crew when the turn began goes back to the old post."""
        h = self.hexes.get(tuple(map(int, spot.split(","))))
        yield h and h.kind in CREWED, "nobody works there"
        yield h and h.crew != (on == "on"), "one crew is enough" if on == "on" else "there is nobody"
        yield on == "off" or self.idle() > 0, "nobody is free"
        yield
        h.crew = on == "on"
        self.seen["crews: " + ("off" if on == "off" else "back to the old post" if h.old else "to a new post")] += 1

    def do_load(self, what, n):
        fits = self.space() - N.load * (int(n) - 1)  # what is left for the last one of these loads
        yield 1 <= int(n) <= self.loads, "in flight" if self.at is None else "so many are not here"
        yield fits > 0, "nothing of it fits"
        yield
        self.seen[f"hold: {min(fits, N.load)} of a load fit"] += 1
        self.loads -= int(n)
        self.seen["offer: the last load after the garden"] += bool(self.at) and not self.loads and self.flaws != self.worlds[self.at][self.way]  # the loads stay as they were
        self.store(what, N.load * int(n), "loads")

    def do_drop(self, what, n):
        yield 1 <= int(n) <= self.have[what], "you do not have so much"
        yield
        self.have[what] -= int(n)
        self.seen["hold: thrown away " + ("in flight" if self.at is None else "at a stop")] += 1

    def do_open(self, what):
        yield self.boxes, "you have none"
        yield self.space() > 0, "nothing of it fits"
        yield
        self.boxes -= 1
        self.store(what, N.box, "container")

    def do_leave(self, n):
        c = self.here()
        yield self.at, "in flight" if self.at is None else "on Earth"
        yield 1 <= int(n) <= self.crews - N.stay, "somebody has to stay aboard"
        yield not c or not self.closed(c), "nobody can join this colony any more"
        yield
        self.seen["people: " + ("stay" if not c else "join the ones who lived here" if c.theirs else "join your own")] += 1
        self.board(-int(n))
        self.settle(mine=int(n))

    def do_offer(self, answer):
        """Also an answer that nobody needs, as long as this side is possible."""
        yield self.offer, "nobody offers anything"
        yield from self.limits(answer) if self.offer else ()
        yield
        side = getattr(N.offers[self.offer], answer)
        self.seen[f"offer: {self.offer} {answer}"] += 1
        for x in ("yes", "no"):
            self.seen[f"offer: {x.capitalize()} is not possible"] += answer != x and not self.possible(x)
        self.seen["offer: No to what was not possible anyway"] += not self.owes_answer()
        self.taken, self.offer = (self.offer, side), None
        self.loads -= side.get("loads", 0)
        self.have["materials"] -= side.get("materials", 0)
        self.boxes += side.get("box", 0)
        self.board(side.get("aboard", 0) + side.get("born", 0) - side.get("stays", 0))  # a birth in the valley does not touch the clock
        self.seen["offer: more come aboard than there are beds"] += "aboard" in side and self.crews > self.beds()
        if "steps" in side:
            self.send(side["steps"])
        if "colony" in side:
            self.seen["people: the offer joins your own"] += bool(self.here())
            self.settle(theirs=side["colony"])
        if "flaw" in side:
            gone, c = bad(self.flaws, N.deadly)[:side["flaw"]], self.here()
            for x in gone:
                self.flaws[TRAITS.index(x)] = False
            self.seen[f"offer: the garden takes {len(gone)}, " + ("and one still kills" if bad(self.flaws, N.deadly) else "and nothing kills any more")] += 1
            if c:  # people who stay here already are counted again
                self.count(c)
                self.seen["offer: the garden after people stayed"] += 1

    def do_focus(self, card):
        yield self.at is not None, "in flight"
        yield not self.turned, "once at each stop"
        yield card != self.card, "it is this one already"
        yield
        self.card, self.turned = card, True
        self.look()
        self.seen["card: " + card] += 1

    def do_route(self, way):
        yield self.at is not None and self.at < N.worlds, "in flight" if self.at is None else "after the last world"
        yield
        before, self.route = self.route, ("left", "right").index(way)
        self.seen["people: change their mind about the next world"] += before not in (None, self.route)

    def pack(self, what, who):
        """The one container that leaves from each world: a sealed one as it is, or filled from the hold."""
        yield self.at, "in flight" if self.at is None else "on Earth"
        yield not self.sent, f"{self.sent} got the one from here"
        yield self.boxes if what == "container" else self.have[what] >= N.gift, "you have none" if what == "container" else lack(N.gift - self.have[what])
        yield
        self.boxes -= what == "container"
        if what != "container":
            self.have[what] -= N.gift
        self.sent = who

    def do_home(self, what):
        yield from self.pack("container" if what == "container" else N.store[self.wish], "Earth")
        self.send(N.home_steps)
        self.seen["home: " + what] += 1
        self.seen["home: after the steps of an offer"] += "steps" in self.taken[1]

    def colony(self, number):
        if not 1 <= int(number) <= len(self.colonies):
            raise Illegal("no such colony")
        c = self.colonies[int(number) - 1]
        yield c.stop != self.at or not self.owes_answer(), "answer the offer of this world first"
        return c

    def do_ask(self, number):
        c = yield from self.colony(number)
        yield c.state != "dead", "it is dead"
        yield not c.sent, "it has sent everything"
        yield self.t + self.trip() <= self.stops[-1], "it would come after the end of the run"
        yield
        when = "ready" if self.ready(c) else "hurried"
        self.seen["ask: while the offer needs no answer"] += c.stop == self.at and bool(self.offer)
        self.seen["ask: hurried in flight"] += when == "hurried" and self.at is None
        self.seen["ask: hurried one stop too early"] += self.last == c.stop + N.ready - 1
        self.seen["ask: it comes on the last turn"] += self.t + self.trip() == self.stops[-1]
        self.seen["ask: after your help"] += c.helped > 0
        self.seen["ask: on the turn on which you helped"] += c.helped > 0 and c.healed == self.t
        self.seen[f"ask: {self.deliver(c, when == 'hurried')} {when}"] += 1

    def do_help(self, number, what):
        """The container of this world is for a colony, and Earth gets none from here. As often as you like."""
        c = yield from self.colony(number)
        yield c.state == "struggling", f"it is {c.state}"
        yield from self.pack(what, "a colony")
        self.seen["help: with " + ("a sealed container" if what == "container" else what)] += 1
        self.seen["help: right after a hurry"] += c.hurried == self.t
        self.seen["help: some turns after a hurry"] += 0 < c.hurried < self.t
        self.seen["help: of one that nobody hurried"] += not c.hurried
        self.seen["help: a second time"] += c.helped > 0
        self.seen["help: at the stop where it lives"] += c.stop == self.at
        c.state, c.helped, c.healed = "strong", c.helped + 1, self.t

    # -------------------------------------------- one turn
    def do_end(self):
        yield not self.owes_answer(), "answer the offer first"
        yield self.at is None or self.at == N.worlds or self.route is not None, "pick the next world first"
        yield
        page = dict(t=self.t, ahead=self.ahead, commands=self.commands, known=[self.known] * (0 if self.last >= N.worlds else 1 if self.at is None else 2))
        self.seen["offer: needs no answer"] += bool(self.offer)
        self.seen["build: the hull cannot grow any more"] += len(self.hexes) == N.biggest and not self.job and self.price("hull", None) <= self.have["materials"]
        self.seen["offer: too late for the garden"] += bool(self.offer == "garden" and self.have["materials"] >= N.offers["garden"].yes["materials"])  # the people here were asked or helped
        self.commands = []
        self.year()
        if not self.over:  # when nobody is left the run ends here, before it gets worse at home
            if self.at is not None:
                self.fly_on()
            self.t += 1
            self.dawn()
        self.turns.append({**page, "after": self.state()})

    def year(self):
        """Energy, then food, then births."""
        energy = self.have["energy"] + N.reactor * len(self.working("reactor")) - self.burns()
        for h in self.hexes.values():
            h.dark = False
        order = sorted((h for h in self.lit() if h.kind in DARK), key=lambda h: (DARK.index(h.kind), -h.made, PLACE.get(h.at, 99)))
        for h in order:
            if energy < 0:
                energy += N.uses[h.kind]
                h.dark = True
                self.seen["dark: " + h.kind] += 1
                self.seen["dark: a room whose crew is new"] += h.crew and not h.old
        self.seen["dark: more is missing than rooms can go dark"] += energy < 0
        self.keep("energy", energy)  # it goes in while the food that is eaten next still lies there

        food = self.have["food"] + N.farm * len(self.working("farm")) - N.eats * self.crews
        self.keep("food", food)
        late = [h for h in map(self.hexes.get, self.starved) if h.crew and not h.old]
        self.seen["crews: not yet at work where somebody starved"] += any(self.have["food" if h.kind == "farm" else "energy"] for h in late)
        self.starved = []
        homes = self.rooms("homes")
        lit = [h for h in homes if not h.dark]
        beds = self.beds(lit)
        for h, x in ((h, x) for h in homes for x in lit if h.dark):  # would a birth wait, or not, if the other one was dark?
            other = self.beds([y for y in homes if y is h or y in lit and y is not x])
            self.seen[f"dark: the {'first' if h.made == x.made else 'newer'} of two homes, and a birth hangs on it"] += food >= 0 and (self.crews < beds) != (self.crews < other)
        if food < 0:
            self.hungry += 1
            dies = self.hungry > N.free_hunger
            self.seen["hungry: a crew dies" if dies else "hungry: nobody dies"] += 1
            posts = [h for h in self.hexes.values() if h.crew]
            self.board(-dies)
            self.starved = [h.at for h in posts if not h.crew]
            self.seen["hungry: a room loses its crew"] += bool(self.starved)
            if not self.crews:
                self.over = "lost"
                self.seen["end: ship lost"] += 1
                self.seen["end: ship lost before it gets worse at home"] += bool(self.at) and self.need < N.worst
                self.seen[f"end: ship lost where the {self.taken[0]} took loads"] += "loads" in self.taken[1]  # only here the recording shows how many are left
        elif self.crews >= beds:
            self.seen["birth: homes are " + ("full" if self.crews >= self.beds() else "dark")] += 1
        else:  # also when the last food was just enough
            self.growth += 1
            self.seen["birth: the clock runs with 0 food"] += not self.have["food"]
            wait = N.birth - N.card_grow * (self.card == "grow")
            if self.growth >= wait:  # then the clock starts from 0, also after a late change to Grow
                self.seen["birth: " + ("in time" if wait == N.birth else "sooner" if self.growth == wait else "late change to Grow")] += 1
                self.crews, self.growth = self.crews + 1, 0
        for h in self.hexes.values():
            h.old = h.crew

    def keep(self, what, n):
        """What is left of a store at the end of the year."""
        self.have[what] = 0
        self.store(what, max(0, n), what)

    def fly_on(self):
        worse = min(N.worst - self.need, N.worse[self.at])
        self.seen["class: " + (f"{worse} steps worse" if worse else "it cannot get worse")] += bool(self.at)  # leaving Earth does not count
        self.need += worse
        self.next = self.ahead and self.ahead[self.route]
        if self.ahead and self.ahead[1 - self.route]:  # the one you do not fly to goes under the pile
            self.pile.append(self.ahead[1 - self.route])
        self.way, self.at, self.loads, self.offer, self.ahead, self.route = self.route, None, 0, None, None, None
        self.sent, self.turned, self.taken = "", False, ("", {})

    def dawn(self):
        """A new turn: what flies to Earth arrives, jobs are ready, mail comes, and then you arrive."""
        while self.flying and self.flying[0][0] <= self.t:
            need = self.need - self.flying.pop(0)[1]
            self.need = max(-N.stored, need)
            self.seen["home: on the turn you arrive"] += self.t == self.stops[self.last + 1]
            if need < 0:
                self.seen["stored: " + (str(-need) if need >= -N.stored else "too much")] += 1
        if self.job and self.job[0] <= self.t:
            _, at, what = self.job
            crew = what in CREWED and self.idle() > 0  # this crew has a new job too, so it starts on the next turn
            self.hexes[at] = SimpleNamespace(at=at, kind="empty" if what == "hull" else what, crew=crew, old=False, dark=False, made=self.t)
            self.job = None
            self.seen["build: a new room finds " + ("a crew" if crew else "nobody")] += what in CREWED
            other = {self.hexes[x].kind for x in around(at) if x in self.hexes}
            self.seen["build: loud next to homes"] += what in LOUD and "homes" in other or what == "homes" and not other.isdisjoint(LOUD)
            self.seen["build: homes next to two loud rooms"] += any(self.noise(h) > 1 for h in self.rooms("homes"))
        for c in self.colonies:
            if self.t == self.stops[c.stop] + N.thanks:
                c.thanked = c.state == "strong" and not c.helped
                self.boxes += N.thanks_box * c.thanked
                self.seen["thanks: " + ("container" if c.thanked else "none, it had help" if c.state == "strong" else f"none, {c.state}")] += 1
                self.seen["end: thanks on the last turn"] += c.thanked and self.t == self.stops[-1]
        if self.t == self.stops[self.last + 1]:
            self.arrive()
        else:
            self.look()

    def arrive(self):
        self.last, self.known, self.eyes = self.last + 1, 0, [False, False]
        edge = self.last > N.worlds
        lost = N.loss[max(0, self.need)]
        self.children -= lost
        self.seen[f"class: {lost} lost"] += 1
        self.seen["end: children lost"] += edge and lost > 0
        self.seen[f"stored: when you land, from world {N.late} on"] += self.need < 0 and self.last >= N.late
        full = [c for c in self.colonies if c.state != "dead" and not c.sent]
        c = full[0] if full else None  # the one you left first
        if edge:  # Earth takes nothing here, because the run is over
            self.over = "time"
            self.seen["end: the edge"] += 1
            self.seen["end: Earth takes nothing"] += bool(c) and self.need == N.worst
            self.seen.update(f"stars: {k} {n}" for k, (n, _) in self.result().items())
            return
        if self.need == N.worst:
            self.seen["Earth takes: from a ready one"] += bool(c and self.ready(c))
            self.seen["Earth takes: from one that you helped"] += bool(c and c.helped)
            self.seen["Earth takes: and the colony dies"] += bool(c and c.state == "struggling")
            self.seen["Earth takes: the first of two"] += len(full) > 1
            self.seen["Earth takes: " + (self.deliver(c, True) if c else "nothing is left")] += 1
        self.at, self.offer, self.flaws = self.last, self.next, self.worlds[self.last][self.way][:]
        self.loads = N.loads + N.flaw_loads * sum(self.flaws)
        if self.last < N.worlds:
            self.ahead = [self.deal(flaws) for flaws in self.worlds[self.last + 1]]
            self.seen["offer: a world offers nothing"] += None in self.ahead
        self.look()

    def deal(self, flaws):
        """The top offer that fits this world."""
        for x in self.pile:
            offer = N.offers[x]
            if offer.loads and N.loads + N.flaw_loads * sum(flaws) < offer.yes["loads"]:
                self.seen["offer: none where the loads are too few"] += 1
            elif offer.flaw and not bad(flaws, N.deadly):
                self.seen["offer: no garden where only the air is bad"] += any(flaws)
            else:
                self.pile.remove(x)
                return x

    # -------------------------------------------- what is written down
    def state(self):
        return dict(self.have, containers=self.boxes, crews=self.crews, hull=len(self.hexes), beds=self.beds(), growth=self.growth, hungry=self.hungry, need=self.need,
                    children=self.children, loads=self.loads, flying=[x[:] for x in self.flying],
                    colonies=[[c.stop, c.alive, c.state, c.sent, c.helped > 0, c.thanked] for c in self.colonies])

    def result(self):
        """Each side and its stars. A lost ship gets none."""
        sides = {"class": self.children, "worlds": sum(N.points[c.state] for c in self.colonies), "ship": self.crews}
        return {k: [n, 0 if self.over == "lost" else sum(n >= x for x in N.stars[k])] for k, n in sides.items()}

    def record(self):
        setup = dict(ship=self.ship, need=self.wish, stops=self.stops, worlds=self.worlds, offers=self.offers)
        return dict(seed=self.seed, start=self.start, setup=setup, turns=self.turns, over=self.over, result=self.result())


# ---------------------------------------------------------------- the players
PLANS = dict(  # keep: crews it wants aboard at the end. flaws: it settles where at most so many flaws kill
    even=dict(keep=8, flaws=1, gives="late", hurry="late"),  # gives: who gets the container. Earth, also if it needs nothing, a colony, or Earth only late: if children would be lost
    teacher=dict(keep=6, flaws=2, gives="Earth", hurry="at once"),  # hurry: never, late, or at once
    settler=dict(keep=6, flaws=3, gives="a colony", hurry="never"),
    captain=dict(keep=10, flaws=0, gives="late", hurry="never"),
    hasty=dict(keep=7, flaws=2, gives="a colony", hurry="at once"),
)


class Sensible:
    """Keeps the ship fed and warm. What is left goes to the class, the worlds and the ship, as its plan says."""

    def __init__(self, run, keep, flaws, gives, hurry):
        self.run, self.keep, self.flaws, self.gives, self.hurry = run, keep, flaws, gives, hurry

    def turn(self):
        run = self.run
        self.days, self.left = run.stops[run.last + 1] - run.t, run.stops[-1] - run.t  # until it arrives, and until the end
        if run.at is not None:
            self.answer()
            self.settle()
        self.staff()
        for what in ("food", "energy"):
            self.fill(what, self.needs(what))
        for what in ("food", "energy"):
            if self.needs(what, 0) > run.have[what]:
                run.can("open " + what)
        self.ask()
        self.give()
        self.fill("materials", N.module)
        for what in ("food", "energy"):
            self.fill(what, self.needs(what) + 2 * N.load)
        self.route()
        self.build()
        self.staff()
        if run.owes_answer():  # Yes may have become possible only now, for example with a free bed
            self.answer()

    def needs(self, what, spare=3):
        """How much of a store it takes to arrive with something to spare."""
        run = self.run
        posts = [h for h in run.rooms("farm" if what == "food" else "reactor") if h.crew]
        makes, out = (N.farm, run.crews) if what == "food" else (N.reactor, run.burns())
        return max(0, spare + self.days * (out - makes * len(posts)) + makes * sum(not h.old for h in posts)) if what != "materials" else 0

    def answer(self):
        run, deaths = self.run, len(bad(self.run.flaws, N.deadly))
        if run.owes_answer():
            yes = dict(wreck=run.crews < self.keep, sleepers=True, mine=run.crews > run.beds(), valley=run.loads > 5, village=True, settlers=run.loads < 5,
                       freighter=self.gives == "Earth" and run.loads > 5, garden=deaths > min(1, self.flaws))[run.offer]
            for answer in ("yes", "no") if yes else ("no", "yes"):
                if run.can("offer " + answer):
                    break
        if run.at:
            run.can("focus " + ("grow" if run.crews < run.beds() else "build" if run.rooms("telescope") else "scout"))

    def settle(self):
        """Two survivors are enough, and one if a sealed container is there for it."""
        run, deaths = self.run, len(bad(self.run.flaws, N.deadly))
        n = deaths + N.strong - (run.here().theirs if run.here() else 0) - (self.gives == "a colony" and run.boxes > 0)
        if n > deaths <= self.flaws and run.crews - n >= 4 and run.crews - n + self.left // N.birth >= self.keep:
            run.can(f"leave {n}")

    def staff(self):
        """Farms and reactors first, the workshop with a crew that is left. If crews are missing, the choice that keeps both stores alive."""
        run = self.run
        rooms = {k: sorted(run.rooms(k), key=lambda h: (not h.crew, not h.old)) for k in CREWED}
        others = run.burns() - sum(N.uses[h.kind] for h in run.lit() if h.kind in CREWED)
        end = lambda f, r: min(0, run.have["food"] + self.days * (N.farm * f - run.crews)) + min(0, run.have["energy"] + self.days * (N.reactor * r - others - f))
        farms, reactors = max(((f, r) for f in range(len(rooms["farm"]) + 1) for r in range(len(rooms["reactor"]) + 1) if f + r <= run.crews), key=lambda x: (end(*x), sum(x), x))
        want = rooms["farm"][:farms] + rooms["reactor"][:reactors] + rooms["workshop"][:min(1, run.crews - farms - reactors)]
        for on in ("off", "on"):
            for h in run.rooms(*CREWED):
                if h.crew == (on == "off") and (h in want) == (on == "on"):
                    run.can(f"crew {h.at[0]},{h.at[1]} {on}")

    def fill(self, what, upto):
        """Loads until so much is there, but only what fits as a whole."""
        run = self.run
        n = min(run.loads, -((run.have[what] - upto) // N.load), run.space() // N.load)
        if n > 0:
            run.can(f"load {what} {n}")

    def give(self):
        """The container of this world, as its plan says: a sealed one if there is one, or what is left over."""
        run, need = self.run, self.run.forecast()
        poor = [i for i, c in enumerate(run.colonies, 1) if c.state == "struggling"]
        earth = self.gives == "Earth" or need > -N.stored and (not poor or self.gives == "late" and N.loss[max(0, need)] > 0)
        if run.at and (earth or poor):
            word = "home " if earth else f"help {poor[0]} "
            what = N.store[run.wish] if earth else max(STORES, key=lambda x: run.have[x] - self.needs(x))
            if not run.can(word + "container"):
                self.fill(what, self.needs(what) + N.gift)
                if run.have[what] >= self.needs(what) + N.gift:
                    run.can(word + ("hold" if earth else what))

    def route(self):
        """The better offer, and fewer flaws among the traits it sees."""
        run = self.run
        if run.at is not None and run.at < N.worlds:
            likes = dict(village=3, sleepers=3, wreck=3, settlers=2, valley=1, freighter=1, garden=1)
            worth = [likes.get(x, 0) - sum(w[:run.known]) for x, w in zip(run.ahead or (None, None), run.worlds[run.at + 1])]
            run.can("route " + ("left" if worth[0] >= worth[1] else "right"))

    def ask(self):
        run = self.run
        for i, c in enumerate(run.colonies, 1):
            if c.state == "dead" or c.sent:
                continue
            if run.ready(c):
                now = run.forecast() - N.sends[run.kind(c)] >= -N.stored or self.left < 8 or self.gives == "Earth"  # home cannot store more
            else:
                now = c.state == "strong" and (self.hurry == "at once" or self.hurry == "late" and N.loss[max(0, run.forecast())])
            if now:
                run.can(f"ask {i}")

    def build(self):
        """Homes when they are full, farms and reactors for crews without work, as long as it still pays."""
        run = self.run
        food = N.farm * len(run.rooms("farm")) - run.crews
        energy = N.reactor * len(run.rooms("reactor")) - run.burns()
        free = run.crews - len(run.rooms("farm", "reactor"))
        what = "homes" if run.crews >= run.beds() else "farm" if food <= energy else "reactor"
        if run.job or self.left < 12 or what != "homes" and (free < 1 or min(food, energy) >= 0):
            return
        noisy = lambda at: any(x in run.hexes and (run.hexes[x].kind == "homes" if what in LOUD else what == "homes" and run.hexes[x].kind in LOUD) for x in around(at))
        spots = [at for at, h in run.hexes.items() if h.kind == "empty"] or [x for at in run.hexes for x in around(at) if x not in run.hexes]
        q, r = min(spots, key=noisy)
        run.can(f"build {q},{r} {what}")


class Builder(Sensible):
    """Puts everything into the hull. Only such a player ever sees that it cannot grow any more."""

    def answer(self):
        run = self.run
        while run.owes_answer():
            run.can("offer no") or run.can("offer yes")
        run.can("focus build")

    def settle(self):
        self.run.can(f"leave {self.run.crews - 5}")

    def give(self):
        self.fill("materials", self.run.have["materials"] + self.run.loads * N.load)

    def build(self):
        run = self.run
        run.can("open materials")
        q, r = run.dice.choice([x for at in run.hexes for x in around(at) if x not in run.hexes])
        run.can(f"build {q},{r} hull")


class Careless(Sensible):
    """Tries commands at random, and every run has other habits. Some also look after food and energy, so they live long enough to try the rest."""

    def __init__(self, run):
        super().__init__(run, **PLANS["even"])
        d, often = run.dice, dict(load=4, drop=.3, open=1, leave=1, offer=2, focus=1, home=1, help=2, ask=2, crew=1.5, build=2.5, route=.4)
        self.habits, self.care = {k: n * d.choice((.3, 1, 3)) for k, n in often.items()}, d.random()

    def turn(self):
        run, d = self.run, self.run.dice
        self.days = run.stops[run.last + 1] - run.t
        self.some("route")
        cares = d.random() < self.care
        if cares:
            self.feed()
        if run.offer and not run.owes_answer() and d.random() < .3:  # people stay and are asked or helped at once, and only then comes what the offer costs
            run.can(f"leave {d.randint(1, 5)}") and self.some(d.choice(("ask", "help"))) and run.can("load materials 2")
        for _ in range(d.randint(2, 12) if run.at is not None else d.choice((0, 0, 1, 2, 4))):
            word = d.choices(list(self.habits), self.habits.values())[0]
            if word != "offer" or run.owes_answer() or d.random() < .1:  # it may say No to what is not possible anyway, but it mostly waits
                self.some(word)
            if word == "ask" and d.random() < .5:  # a hurry and a container on the same visit
                self.some("help")
        while run.owes_answer():
            self.some("offer")
        if cares:
            self.feed()

    def feed(self):
        self.staff()
        for what in ("food", "energy"):
            self.fill(what, self.needs(what))

    def some(self, word):
        """Up to three commands of this kind, until one is allowed."""
        run, d = self.run, self.run.dice
        who, homes = range(1, len(run.colonies) + 1), [h.at for h in run.rooms("homes")]
        lines = dict(
            load=lambda: [f"{x} {d.randint(1, max(1, -(-run.space() // N.load)))}" for x in STORES], drop=lambda: [f"{x} {d.randint(1, 9)}" for x in STORES], open=lambda: STORES,
            leave=lambda: "1234", offer=lambda: ("yes", "no"), focus=lambda: CARDS, route=lambda: ("left", "right"), home=lambda: ("hold", "container"),
            ask=lambda: [str(i) for i in who], help=lambda: [f"{i} {x}" for i in who for x in (*STORES, "container")],
            crew=lambda: [f"{q},{r} {on}" for q, r in d.choice((run.starved, [])) or [h.at for h in run.rooms(*CREWED)] for on in ("on", "on", "off")],
            build=lambda: [f"{q},{r} {d.choice((*ROOMS, 'hull'))}" for at in d.choice((homes, [])) or run.hexes for q, r in around(at)])[word]()
        return any(run.can(f"{word} {x}") for x in d.sample(lines, min(3, len(lines))))


def play(seed, start, plan=None):
    """One whole run. Without a plan it is played at random."""
    run = Run(seed, *start)
    player = Careless(run) if not plan else Sensible(run, **PLANS[plan]) if plan in PLANS else Builder(run, **PLANS["even"])
    while not run.over:
        player.turn()
        run.do("end")
    return run


# ---------------------------------------------------------------- what comes out
LACK = [lack(n) for n in (1, 2, 3)]
COVER = dict(  # everything that the recording has to contain, as Run.seen names it
    start=[" ".join(x) for x in STARTS],
    offer=[f"{x} {answer}" for x in OFFERS for answer in ("yes", "no")]
          + ["Yes is not possible", "No is not possible", "No to what was not possible anyway", "needs no answer", "the garden after people stayed", "the last load after the garden",
             "too late for the garden", *[f"the garden, materials: {lack(n)}" for n in (1, 2)], "no garden where only the air is bad", "none where the loads are too few", "more come aboard than there are beds"]
          + [f"the garden takes {n}, and nothing kills any more" for n in range(1, GARDEN + 1)] + [f"the garden takes {GARDEN}, and one still kills"],
    people=["stay", "join your own", "join the ones who lived here", "the offer joins your own", "change their mind about the next world"],
    ask=[f"{kind} {when}" for kind in N.sends for when in ("ready", "hurried")]
        + ["hurried in flight", "hurried one stop too early", "after your help", "on the turn on which you helped", "while the offer needs no answer", "it comes on the last turn"],
    help=[f"with {x}" for x in (*STORES, "a sealed container")]
         + ["right after a hurry", "some turns after a hurry", "of one that nobody hurried", "a second time", "at the stop where it lives"],
    refused=[f"{word}, {x}" for word, xs in dict(
        build=["one building at a time", "nobody can build this", "there is a hex already", "a new hex must touch the hull", "the hull cannot grow any more", "the antenna stays",
               "it is one already", *LACK],
        crew=["nobody works there", "one crew is enough", "nobody is free"], load=["in flight", "so many are not here", "nothing of it fits"], drop=["you do not have so much"],
        open=["you have none", "nothing of it fits"], leave=["on Earth", "in flight", "somebody has to stay aboard", "nobody can join this colony any more"],
        offer=["nobody offers anything", *[f"{x}: {few}" for x in ("loads", "materials") for few in LACK], "no free bed", "the people here were asked or helped"],
        focus=["in flight", "once at each stop"], route=["in flight", "after the last world"], end=["answer the offer first", "pick the next world first"],
        ask=["answer the offer of this world first", "it is dead", "it has sent everything", "it would come after the end of the run"],
        home=["on Earth", "in flight", "Earth got the one from here", "a colony got the one from here", "you have none", *LACK],
        help=["answer the offer of this world first", "it is dead", "it is strong", "in flight", "Earth got the one from here", "a colony got the one from here",
              "you have none", *LACK],
    ).items() for x in xs] + ["the run is over"],
    thanks=["container", "none, it had help", "none, struggling", "none, dead"],
    wanted=["but struggling", "not with bad air", "only after the garden"],
    home=["hold", "container", "after the steps of an offer", f"a flight of {N.fastest}", f"a flight of {N.delay}", "on the turn you arrive"]
         + [f"in a first campaign {x} stop {N.slowdown[0][0] - n}" for x, n in (("at", 1), ("in flight from", 1), ("at", 0))],  # just before messages slow down, and just then
    stored=[*range(1, N.stored + 1), "too much", f"when you land, from world {N.late} on"],
    **{"class": [f"{n} lost" for n in sorted(set(N.loss.values()))] + [f"{n} steps worse" for n in range(1, max(N.worse) + 1)] + ["it cannot get worse"],
       "Earth takes": [*N.sends, "from a ready one", "from one that you helped", "and the colony dies", "the first of two", "nothing is left"]},
    traits=[f"{x}{y} telescope" for x in ("", "Scout and ") for y in ("a", "a dark", "no")] + ["read only in flight", "still known without the telescope", "Scout after the telescope is gone"],
    hungry=["nobody dies", "a crew dies", "a room loses its crew"],
    dark=[*DARK, "a room whose crew is new", "more is missing than rooms can go dark", "the first of two homes, and a birth hangs on it", "the newer of two homes, and a birth hangs on it"],
    hold=["loads lost", "container lost", "energy lost", "food lost", "thrown away at a stop", "thrown away in flight"] + [f"{n} of a load fit" for n in range(1, N.load + 1)],
    build=["a module", "a change", "the hull cannot grow any more", "an empty hex", "a hex with a module", "a new room finds a crew", "a new room finds nobody", "loud next to homes",
           "homes next to two loud rooms", "with two workshops", "a workshop makes its own change cheaper", "a new crew in the workshop makes nothing cheaper",
           "a dark workshop makes nothing cheaper", "it went dark before the telescope"],
    crews=["to a new post", "off", "back to the old post", "lost from a post", "lost from the first of two alike", "not yet at work where somebody starved"],
    card=CARDS,
    birth=["in time", "sooner", "late change to Grow", "homes are full", "homes are dark", "the clock runs with 0 food"],
    end=["the edge", "ship lost", "ship lost before it gets worse at home", "children lost", "Earth takes nothing", "thanks on the last turn"]
        + [f"ship lost where the {x} took loads" for x in ("wreck", "village", "settlers", "freighter")],  # hardly ever in the valley, where somebody was just born
    stars=[f"{k} {n}" for k, limits in N.stars.items() for x in limits for n in (x - 1, x)],  # just too few for a star, and just enough
)


def near_misses(run, d):
    """Commands of every kind around what is allowed now."""
    hull, fits = sorted(run.hexes), -(-run.space() // N.load)
    ring = sorted({x for at in hull for x in around(at)} - set(hull))
    far = sorted({x for at in ring for x in around(at)} - {*hull, *ring})
    spot = lambda *where: "{},{}".format(*d.choice(d.choice(where)))
    lines = ["end", "route left", "leave 1", f"leave {run.crews}", "offer yes", "offer no", "home hold", "home container", f"open {d.choice(STORES)}"]
    lines += [f"focus {x}" for x in CARDS if x != run.card]  # the text does not say whether you may pick the card that you have
    lines += [f"load {d.choice(STORES)} {n}" for n in (1, run.loads + 1, fits + 1)] + [f"drop {x} {run.have[x] + 1}" for x in STORES]
    lines += [f"crew {spot(hull)} on" for _ in range(4)] + [f"build {spot(ring)} hull"]
    lines += [f"build {spot(hull, hull, ring, far)} {d.choice((*ROOMS, 'hull', 'antenna', 'lab'))}" for _ in range(8)]
    return lines + [x for i in range(1, len(run.colonies) + 1) for x in (f"ask {i}", f"help {i} container", f"help {i} {d.choice(STORES)}")]


def refuse(run, seen, each=3):
    """Writes some commands into a finished run that the rules refuse, first the reasons that came up least. The game has to refuse them too.
    Each is refused for exactly one reason. With two, the game could forget one of them and nobody would notice."""
    again, d = Run(run.seed, run.start, run.ship, run.wish), random.Random(f"refused-{run.seed}")

    def found(i):
        """What is refused before command i, and why."""
        tries = [(i, x, again.check(x)[0]) for x in near_misses(again, d)]
        return [(i, x, f"refused: {why[0]}" if again.over else f"refused: {x.split()[0]}, {why[0]}") for i, x, why in tries if len(why) == 1]
    for turn in run.turns:
        lines, every, chosen = turn["commands"], [], []
        for i, line in enumerate(lines):
            every += found(i)
            again.do(line)
        for n in range(each + bool(again.over)):
            some = [x for x in (every if n < each else found(len(lines))) if x not in chosen]  # and one after the end of the run
            if some:
                chosen.append(min(d.sample(some, len(some)), key=lambda x: seen[x[2]]))
                seen[chosen[-1][2]] += 1
        for i, line, _ in sorted(chosen, reverse=True):
            lines.insert(i, "!" + line)
    return run


def record(count, path, tries=100):
    """Every start equally often, half of the runs sensible, and the last one for the largest hull.
    For each place it tries many runs, and looks first for what comes up least, twice if it can."""
    want, places = [f"{group}: {x}" for group, xs in COVER.items() for x in xs], []
    for i in range(count):
        start, block = STARTS[i % len(STARTS)], i // len(STARTS)
        places.append((start, None if block % 2 else list(PLANS)[(i + block) % len(PLANS)]))
    places[-1] = (places[-1][0], "builder")
    tried = [(i, seed, play(seed, *place).seen) for i, place in enumerate(places) for seed in range(i, count * tries, count)]
    often, seen, chosen = Counter(x for *_, run in tried for x in want if run[x]), Counter("start: " + " ".join(start) for start, _ in places), {}

    def take(some):
        """The run with most of what is still rare."""
        if some:
            i, seed, run = max(some, key=lambda t: sum(1 / (1 + seen[x]) for x in want if t[2][x]))
            chosen[i] = seed
            seen.update(run)
    for times in (1, 2):
        for x in sorted(want, key=lambda x: often[x]):
            if seen[x] < times:
                take([t for t in tried if t[0] not in chosen and t[2][x]])
    for i in range(count):
        if i not in chosen:
            take([t for t in tried if t[0] == i])
    runs = [refuse(play(chosen[i], *place), seen) for i, place in enumerate(places)]
    Path(path).write_text("[\n" + ",\n".join(json.dumps(run.record(), separators=(",", ":")) for run in runs) + "\n]\n", encoding="utf-8")
    print(f"{count} runs with {sum(len(run.turns) for run in runs)} turns in {path}, {Path(path).stat().st_size // 1000} KB\n")
    for group, xs in COVER.items():
        print(f"{group:12} " + ", ".join(f"{x} {seen[f'{group}: {x}']}" for x in xs))
    missing = [x for x in want if not seen[x]]
    if missing:
        raise SystemExit("\nnot covered: " + ", ".join(missing))


def work(job):
    seed, plan = job
    run = play(seed, STARTS[seed % len(STARTS)], plan)
    return [x for pair in run.result().values() for x in pair] + [run.hungry, 100 * (run.over == "lost")]


def tables(games, first):
    plans, seeds = (*PLANS, None), range(first, first + games)
    with ProcessPoolExecutor(3) as pool:
        out = list(pool.map(work, [(seed, plan) for plan in plans for seed in seeds], chunksize=50))
    rows = {plan: out[i * games:(i + 1) * games] for i, plan in enumerate(plans)}
    print(f"{games} runs of each player, all starts equally often\n\n{'':10}{'children':>9}{'stars':>7}{'points':>8}{'stars':>7}{'crews':>7}{'stars':>7}{'all stars':>11}{'hungry turns':>14}{'lost ships':>12}")
    for plan, runs in rows.items():
        a, b, c, d, e, f, hungry, lost = (mean(x) for x in zip(*runs))
        print(f"{plan or 'random':10}{a:9.1f}{b:7.1f}{c:8.1f}{d:7.1f}{e:7.1f}{f:7.1f}{b + d + f:11.1f}{hungry:14.1f}{lost:11.0f}%")
    print(f"\nAll stars in each start\n\n{'':22}" + "".join(f"{plan or 'random':>10}" for plan in plans))
    for i, start in enumerate(STARTS):
        mine = [[sum(x[1:6:2]) for seed, x in zip(seeds, runs) if seed % len(STARTS) == i] for runs in rows.values()]
        print(f"{' '.join(start):22}" + "".join(f"{mean(x):10.1f}" for x in mine))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--record"] and len(args) == 3:
        record(int(args[1]), args[2])
    elif all(x in ("--games", "--from") for x in args[::2]) and len(args) % 2 == 0:
        given = dict(zip(args[::2], map(int, args[1::2])))
        tables(given.get("--games", 600), given.get("--from", 0))
    else:
        raise SystemExit(__doc__)
