#!/usr/bin/env python3
"""The rules of stage 2 a second time, written from the documents alone and never from the game's code.

    python3 -I _tools/need.py                           play some runs and print two small tables (seconds)
    python3 -I _tools/need.py --games 900 --from 5000   more runs, other dice (default 480, from 0)
    python3 -I _tools/need.py --record 40 FILE          write 40 runs, for the tests of the game, and print what they cover (half a minute)

Two programs that were written apart find each other's mistakes: the game plays the recording, and after every turn it
has to have the same ship. A "!" stands before a command that the rules refuse, and then the game has to refuse it too.
So never repair this file by looking at the game. Read builds/02_near-zone/rules.md again.
Every number comes from there and from the design. Where the text leaves something open, a comment says "Guess:".
Half of the recorded runs are played by a sensible player, half by one who picks commands at random, and a few by
players who want only one rare thing: a very large hull, homes in the noise, or a ship with nobody else aboard.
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
ROOMS = ("homes", "farm", "reactor", "workshop", "telescope", "lab")  # what you can build
CREWED = ("farm", "reactor", "workshop", "lab")
LOUD = ("reactor", "workshop")
SINGLE = ("workshop", "telescope")  # a second one would not help, so you cannot build it
LEAVES = dict(workshop=0, lab=1, farm=2, reactor=2)  # who loses its crew first: farms and reactors together
DARK = ("workshop", "lab", "telescope", "homes", "farm")  # what goes dark first
NEEDS = dict(food="Food", medicine="Medicine", room="Room to live")
SUNS = dict(yellow="Yellow sun", red="Red sun", blue="Blue sun", two="Two suns", dead="Dead sun", young="Young sun")
OFFERS = dict(wreck="The broken ship", sleepers="The sleepers", mine="The mine", station="The silent station", engine="The drifting engine", freighter="The slow freighter",
              valley="The quiet valley", village="The hungry village", settlers="The lost settlers", garden="The old garden")
WORDS = dict(one=1, two=2, three=3, first=1, second=2, third=3, fourth=4, fifth=5, sixth=6)
EFFECTS = dict(  # what a sun or an improvement changes, and how the design says it. Without a number it is a yes
    homes=r"each homes holds (\d+) crews? (?:more|less)", farm=r"each farm makes (\d+) food more", reactor=r"each reactor makes (\d+) energy more", lab=r"each lab makes (\d+) knowledge more",
    loads=r"(\d+) suppl(?:y|ies) (?:more|less)", inner=r"the flight to its second world takes (\d+) turns? (?:more|less)", flight=r"each flight takes (\d+) turns? less",
    warm=r"the temperature is right", cold=r"it is too cold", dust=r"dust hides its worlds", rays=r"its rays kill (\d+) crew more", maps=r"(\d+) danger kills nobody",
    robots=r"farms need no crew", core=r"reactors need no crew", hall=r"crews without work eat nothing", glide=r"the engines use no energy", nursery=r"a new crew grows up every (\d+) turns",
    shop=r"a workshop saves (\d+) more", job=r"every job is done (\d+) turns? sooner", press=r"(\d+) containers may leave from each world", mirror=r"you see all (\d+) traits",
    ready=r"colonies are ready (\d+) turns sooner", advice=r"each delivery of a colony takes (\d+) steps? more off", radio=r"each time children are lost, (\d+) child(?:ren)? less is lost",
    field=r"each landing brings (\d+) knowledge", seeds=r"a struggling colony gets strong by itself, (\d+) turns after you left it")


# ---------------------------------------------------------------- the numbers
@lru_cache(None)
def doc(name):
    """A document without its links and bold marks."""
    path = ROOT / ("builds/02_near-zone/rules.md" if name == "rules" else f"design/{name}.md")
    return re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", path.read_text(encoding="utf-8")).replace("**", "")


def rows(name):
    return [[c.strip() for c in line.strip().strip("|").split("|")] for line in doc(name).splitlines() if line.startswith("|")]


def row(name, label):
    """The other cells of the first table row that starts with this label."""
    for cells in rows(name):
        if cells[0] == label:
            return cells[1:]
    raise SystemExit(f"no row '{label}' in {name}.md")


def ints(text):
    return [int(x) for x in re.findall(r"\d+", text)]


def num(name, label, nth=0, cell=0):
    return ints(row(name, label)[cell])[nth]


def text(name, pattern):
    """What a sentence says in the brackets of the pattern."""
    m = re.search(pattern, doc(name))
    if not m:
        raise SystemExit(f"cannot find '{pattern}' in {name}.md")
    return m.groups()


def said(name, pattern):
    """The numbers of a sentence, also when they are written as words."""
    out = [int(x) if x.isdigit() else WORDS[x] for x in text(name, pattern)]
    return out[0] if len(out) == 1 else out


def hexes(text):
    return [tuple(map(int, x)) for x in re.findall(r"\b(\d+), (-?\d+)", text)]


def key(name):
    """An improvement as the commands write it."""
    return name.lower().replace(" ", "-")


def effects(words):
    """What these words change. Less and sooner are below 0, so everything can be added up."""
    out, read = {}, []
    for what, pattern in EFFECTS.items():
        m = re.search(pattern, words, re.I)
        if m:
            read += map(int, m.groups())
            out[what] = (int(m[1]) if m.groups() else 1) * (-1 if re.search("less|sooner", m[0]) else 1)
    if not out or sorted(read) != sorted(ints(words)):
        raise SystemExit(f"cannot read what this does: '{words}'")
    return out


def side(words, colony):
    """What one side of an offer brings and costs, from its cell in the table."""
    parts = dict(aboard=r"(\d+) crews? comes? aboard", born=r"(\d+) crews? (?:is|are) born", stays=r"(\d+) crews? stay", box=r"(\d+) sealed", steps=r"(\d+) steps? less", later=r"(\d+) turns later",
                 flaw=r"(\d+) flaw", loads=r"for (\d+) load", materials=r"for (\d+) materials", knowledge=r"(\d+) knowledge", energy=r"(\d+) energy", flight=r"Each flight takes (\d+) turn less")
    out = {k: int(re.search(p, words)[1]) for k, p in parts.items() if re.search(p, words)}
    if sorted(out.values()) != sorted(ints(words)):
        raise SystemExit(f"cannot read the offer '{words}' in rules.md")
    return {**out, "colony": colony} if "colony of yours" in words else out


def numbers():
    n = SimpleNamespace()
    n.worlds, n.flaw = num("rules", "Worlds in a run"), num("rules", "Chance that a trait is a flaw") / 100
    n.step = said("rules", r"Turns until it gets (\d+) step worse on Earth")
    n.worse = num("rules", f"Turns until it gets {n.step} step worse on Earth")
    n.free_hunger, n.stay = num("rules", "Hungry turns that cost nobody"), num("rules", "Crews that must stay aboard")
    n.thanks, n.thanks_box = num("rules", "Thanks from a strong colony"), num("rules", "Thanks from a strong colony", cell=1)
    n.ready, n.shop = num("rules", "A colony is ready"), num("rules", "What a workshop saves")
    n.children = said("rules", r"a class of (\d+) children")
    n.stars = {k: [int(x) for x in row("rules", f"The {k}")[1:4]] for k in ("class", "worlds", "ship")}
    n.points = dict(zip(("strong", "struggling"), ints(row("rules", "The worlds")[0])), dead=0)
    n.worst, n.stored = said("rules", r"it never goes above step (\d+), and at most (\d+) steps are stored")
    n.need0 = {k: -int(re.fullmatch(r"(\d+) steps? (?:is|are) stored", row("rules", label)[0])[1]) for k, label in dict(first="First campaign", full="Later campaign").items()}
    n.gift, n.home_steps = said("rules", r"You fill it with (\d+) units from your hold"), said("rules", r"The container takes (\d+) steps? off when it arrives")
    n.fastest = said("rules", r"but never less than (\d+) turn")
    n.kills = said("rules", r"Each flaw kills (\w+) crew")
    n.struggling, n.strong = said("rules", r"(\d+) crew, and it is struggling\. (\d+) or more, and it is strong")
    n.deadly = text("rules", r"the flaws that kill in the order ([a-z, ]+), or else the rays")[0].split(", ")  # bad air is not among them: Halden builds domes
    here = dict(zip(("village", "settlers"), said("rules", r"The village has (\d+) crews, the settlers (\d+)")))
    n.offers = {x: SimpleNamespace(yes=side(yes, here.get(x)), no=side(no, here.get(x)), loads="many loads" in where, rock="no asteroid" not in where,
                                   last="not the sixth" not in where, flaws=n.deadly if "flaw that kills" in where else re.findall(r"bad (\w+)", where))
                for x, (yes, no, where) in ((x, row("rules", label)) for x, label in OFFERS.items())}
    n.cures = text("rules", r"takes away the first two flaws in this order: ([a-z, ]+)\.")[0].split(", ")

    n.suns = {k: effects(". ".join(row("star-map", label))) for k, label in SUNS.items()}
    n.far, n.near = (ints(row("star-map", label)[0]) for label in ("To another sun", "To the second world of a sun"))
    n.edge, n.hole, n.shortest = (num("star-map", label) for label in ("To the edge of the Near zone", "Past a black hole", "Shortest flight"))
    n.rocks, n.outside = num("star-map", "Pairs with an asteroid") / 100, num("star-map", "Turns that pass outside in each turn of this flight")
    n.visible = num("star-map", "Traits you see before you choose a route")
    n.better = {key(c[2]): SimpleNamespace(room=c[0].lower(), level=int(c[1]), cost=int(c[3]), does=effects(c[4])) for c in rows("tech-and-scientists") if len(c) == 5 and c[1] in ("2", "3")}
    if len(n.better) != said("rules", r"all (\d+) of them"):
        raise SystemExit(f"found {len(n.better)} improvements in tech-and-scientists.md")

    n.loss = {k: num("the-need", str(k), cell=3) for k in range(n.worst + 1)}
    n.traits = {k: [x.strip().lower() for x in row("the-need", label)[0].split(",")] for k, label in NEEDS.items()}
    n.sends = {k: num("the-need", label)  # the column "Ready", also for a colony that is hurried
               for k, label in dict(struggling="Struggling", strong="Strong", wanted="Strong, on a world that has what Earth looks for").items()}
    n.store = {k: s for s, k in re.findall(r"(food|energy|materials) for (food|medicine|room)", doc("missions"))}

    n.module, n.change, n.cheapest = num("economy", "Any module"), num("economy", "Change a module"), said("economy", r"nothing ever costs less than (\d+)")
    n.t_module, n.t_hex, n.t_job = num("economy", "Build or change a module"), num("economy", "Add a hull hex"), said("rules", r"A job takes at least (\d+) turn")
    n.loads, n.flaw_loads, n.load = num("economy", "Loads at a stop"), num("economy", "Loads for each flaw"), num("economy", "One load")
    n.box, n.have = num("economy", "One sealed container"), {k: num("economy", f"{k.capitalize()} at launch") for k in STORES}
    n.room, n.noise, n.eats = num("city-ship", "Homes"), num("city-ship", "Homes next to a loud module"), said("economy", r"(\d+) per crew each turn")
    n.makes = {k: num("city-ship", k.capitalize()) for k in ("farm", "reactor", "lab")}
    n.uses = {k: sum(ints(row("city-ship", k.capitalize())[1])) for k in (*ROOMS, "antenna")}
    n.engine, n.hold, n.birth = num("city-ship", "Engines", 1), num("city-ship", "Hold"), num("city-ship", "New crew")
    n.biggest = said("city-ship", r"can grow to about (\d+) hexes")
    n.delay = said("rules", r"Every message takes (\d+) turns from the start")
    n.slowdown = [(said("messages-and-satellites", r"From stop (\d+) on, the table above counts"), num("messages-and-satellites", "No satellites")),  # in a first campaign
                  tuple(said("messages-and-satellites", r"From stop (\d+) on, they take (\d+) turn"))]

    # The ships: the table of the design with one more reactor. Its order counts when crews leave and rooms go dark
    n.hull = {hexes(at)[0]: what.lower() for at, what in re.findall(r"^\| (\d+, -?\d+) \| (\w+) \|$", doc("city-ship"), re.M)}
    n.hull[hexes(row("rules", "One more reactor at launch")[0])[0]] = "reactor"
    n.ships = {}
    for ship in ("known", "long", "full", "fast", "learned"):
        crews, food, hull, knows = row("rules", ship.capitalize())  # a hex that is named there is empty: one more, or one without its room
        n.ships[ship] = SimpleNamespace(crews=(ints(crews) or [num("city-ship", "Crews at launch")])[0], food=(ints(food) or [n.have["food"]])[0],
                                        hull={**n.hull, **dict.fromkeys(hexes(hull), "empty")}, knows=[key(knows)] if key(knows) in n.better else [])
    return n


N = numbers()
STARTS = [("first", "known", "food")] + [("full", ship, need) for ship in N.ships for need in NEEDS]  # the first campaign, then the fifteen starts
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


def space(seed, start):
    """What is rolled before turn 1: three pairs of suns, each with its three worlds, and the order of the offers."""
    dice = random.Random(f"need-{seed}")
    suns = dice.sample(list(SUNS), len(SUNS))

    def world(sun, i):
        flaws = [dice.random() < N.flaw for _ in TRAITS]
        if "warm" in N.suns[sun] or "cold" in N.suns[sun]:
            flaws[TRAITS.index("temperature")] = "cold" in N.suns[sun]
        return dict(name=f"{sun.capitalize()} {i}", rock=False, flaws=flaws, look=dice.sample(range(len(TRAITS)), len(TRAITS)))
    systems = [dict(sun=sun, turns=dice.choice(N.far), hole=False, worlds=[world(sun, i) for i in (1, 2, 3)], inner=[dice.choice(N.near) for _ in "LR"]) for sun in suns]
    pairs = [[s["worlds"][0] for s in systems[i:i + 2]] for i in range(0, len(systems), 2)] + [s["worlds"][1:] for s in systems]
    for pair in pairs:
        if dice.random() < N.rocks:
            dice.choice(pair).update(rock=True, flaws=[True] * len(TRAITS))
    dice.choice(systems[4 if start == "first" else 2:]).update(hole=True, turns=N.hole)  # never on the way to the first sun
    return [systems[i:i + 2] for i in range(0, len(systems), 2)], dice.sample(list(OFFERS), len(OFFERS))


class Run:
    def __init__(self, seed, start="first", ship="known", need="food", setup=None):
        self.seed, self.start, self.ship, self.wish = seed, start, ship, need
        self.dice = random.Random(f"player-{seed}")  # for the players: the rules throw no dice after the setup
        self.systems, self.offers = setup or space(seed, start)
        self.t, self.out, self.pace, self.land = 1, 0, 1, None  # out: turns that have passed outside. pace: how many pass there in one turn of this flight
        self.over, self.turns, self.commands, self.seen = None, [], [], Counter()
        self.crews, self.have, self.boxes, self.knowledge = N.ships[ship].crews, {**N.have, "food": N.ships[ship].food}, 0, 0
        # old: there was a crew at this post when the turn began, also on turn 1. dark: it went dark at the end of the last turn. made: the turn on which it was ready
        self.hexes = {at: SimpleNamespace(at=at, kind=kind, crew=kind in CREWED, old=kind in CREWED, dark=False, made=0) for at, kind in N.ships[ship].hull.items()}
        self.learned, self.does = N.ships[ship].knows[:], Counter()  # does: everything that you have learned, added up
        for x in self.learned:
            self.does.update(N.better[x].does)
        self.job, self.growth, self.hungry = None, 0, 0
        self.need, self.children, self.flying, self.colonies, self.pile = N.need0[start], N.children, [], [], self.offers[:]
        self.last, self.at, self.loads, self.flaws = 0, 0, N.loads, [False] * len(TRAITS)  # last: the stop you reached last. at: the same, or None in flight
        self.system, self.world, self.sun = None, None, {}  # where you landed last, and what its sun does
        self.offer, self.next, self.ahead, self.route = None, None, [None, None], None  # ahead: what the two next worlds offer
        self.sent, self.maps = [], 0  # at this stop: who got a container, and how many dangers the landing maps take away
        self.taken = "", {}  # at this stop: the offer that has its answer, and what that side brings and costs
        self.lost = {}  # the posts that lost their crew on this turn, or to hunger at the end of the last one, and why it was their turn
        self.spared = []  # only for COVER: the new rooms that have left a crew without work alone, because they need none
        self.eyes = 0  # so many traits a telescope has shown of each next world since you landed
        self.look()
        self.page = self.open_page()

    # -------------------------------------------- what is true now
    def rooms(self, *kinds):
        return [h for h in self.hexes.values() if h.kind in kinds]

    def alone(self, kind):
        """Works without a crew."""
        return kind not in CREWED or kind == "farm" and self.does["robots"] > 0 or kind == "reactor" and self.does["core"] > 0

    def working(self, kind):
        """What is of use now: a crew in a new job starts on the next turn, and what went dark last counts for nothing."""
        return [h for h in self.rooms(kind) if not h.dark and (self.alone(kind) or h.crew and h.old)]

    def gives(self, kind):
        """What one working room makes in a year. Improvements and the sun add up."""
        return N.makes[kind] + self.does[kind] + self.sun.get(kind, 0)

    def idle(self):
        return self.crews - sum(h.crew for h in self.hexes.values())

    def lit(self):
        """What uses energy: a crew that is new makes nothing yet, but its room is lit already."""
        return [h for h in self.rooms(*N.uses) if h.crew or self.alone(h.kind)]

    def burns(self):
        return (0 if self.does["glide"] else -(-len(self.hexes) // N.engine)) + sum(N.uses[h.kind] for h in self.lit())

    def eats(self, homes):
        """In a sleeping hall a crew without a post eats nothing. homes: the ones with light.
        Guess: an improvement works only through a room that works, so without any homes that have light everybody eats."""
        return N.eats * (self.crews - (self.idle() if self.does["hall"] and homes else 0))

    def noise(self, h):
        """How many loud rooms are next to this one. A reactor and a workshop are loud, with or without a crew."""
        return sum(x in self.hexes and self.hexes[x].kind in LOUD for x in around(h.at))

    def beds(self, homes=None, decks=True):
        """In these homes, or in all of them. Homes never hold less than nobody."""
        each = N.room + self.does["homes"] * decks + self.sun.get("homes", 0)
        return sum(max(0, each - N.noise * self.noise(h)) for h in (self.rooms("homes") if homes is None else homes))

    def space(self):
        return N.hold * len(self.hexes) - sum(self.have.values())

    def trip(self):
        """How long it takes to Earth: as long as a message. In a first campaign the stop you reached last decides, and the launch is stop 1."""
        return max(N.fastest, N.delay if self.start != "first" else next((turns for stop, turns in N.slowdown if self.last + 1 >= stop), 0))

    def saves(self):
        """What a workshop takes off now. Big tools need one that works too."""
        return (N.shop + self.does["shop"]) * bool(self.working("workshop"))

    def price(self, what, old, less=None):
        """A new hex with a room in one job is two things, and the workshop makes each of them cheaper. It also makes its own change cheaper."""
        parts = [] if old else [len(self.hexes)]
        parts += [] if what == "hull" else [N.change if old and old.kind != "empty" else N.module]
        return sum(max(N.cheapest, x - (self.saves() if less is None else less)) for x in parts)

    def nexts(self):
        """The two next worlds, each with its sun."""
        if self.last >= N.worlds:
            return []
        return [(self.system, w) for w in self.system["worlds"][1:]] if self.last % 2 else [(s, s["worlds"][0]) for s in self.systems[self.last // 2]]

    def flight(self, way, faster=None):
        """How long this flight takes if you leave now, and how many turns pass outside in each of its turns."""
        s = None if self.last % 2 or self.last >= N.worlds else self.systems[self.last // 2][way]
        turns = s["turns"] if s else N.edge if self.last >= N.worlds else self.system["inner"][way] + self.sun.get("inner", 0)
        return max(N.shortest, turns + (self.does["flight"] if faster is None else faster)), N.outside if s and s["hole"] else 1

    def supplies(self, system, world):
        """The loads of a world with its sun, but without probes."""
        return N.loads + N.flaw_loads * sum(world["flaws"]) + N.suns[system["sun"]].get("loads", 0)

    def earth(self, need, out):
        """One turn at home: first it gets worse, if it is time for that. Then what is due arrives."""
        need = min(N.worst, need + N.step * (out % N.worse == 0))
        for due, steps in self.flying:
            need = max(-N.stored, need - steps * (due == out))
        return need

    def forecast(self, turns, pace):
        """The step at home after so many turns of the ship, if you change nothing."""
        need = self.need
        for out in range(self.out + 1, self.out + turns * pace + 1):
            need = self.earth(need, out)
        return need

    def age(self, c):
        return self.out - c.born

    def ready(self, c):
        return self.age(c) >= N.ready + self.does["ready"]

    def kind(self, c):
        """What a colony sends depends on how many live there and on the world, not on its state."""
        return "struggling" if c.alive < N.strong else "wanted" if c.wanted else "strong"

    def closed(self, c):
        """After you have asked or helped a colony, nobody can join it any more."""
        return c.sent > 0 or c.helped

    def deaths(self, maps=None):
        """How many of the crews that you leave here die. With landing maps one danger less kills, and the rays come last.
        Guess: an asteroid is no exception. "Nobody can live there" is what its flaws do to a few people, and enough of them still found a colony."""
        return sum(([N.kills] * len(bad(self.flaws, N.deadly)) + [self.sun.get("rays", 0)])[self.maps if maps is None else maps:])

    def sure(self, system, world):
        """What everybody knows of a world, without looking."""
        sun = N.suns[system["sun"]]
        return range(len(TRAITS)) if world["rock"] else [TRAITS.index("temperature")] if "warm" in sun or "cold" in sun else []

    def known(self, way):
        """Five traits of a next world: true, false, or None if you do not know. What is sure does not count as seen, and dust hides the rest."""
        system, world = self.nexts()[way]
        sure = self.sure(system, world)
        read = [] if "dust" in N.suns[system["sun"]] else [i for i in world["look"] if i not in sure][:self.eyes]
        return [x if i in sure or i in read else None for i, x in enumerate(world["flaws"])]

    def limits(self, answer):
        """What this side of the offer asks for."""
        side, here = getattr(N.offers[self.offer], answer), self.here()
        yield side.get("loads", 0) <= self.loads, "loads: " + lack(side.get("loads", 0) - self.loads)
        yield side.get("materials", 0) <= self.have["materials"], "materials: " + lack(side.get("materials", 0) - self.have["materials"])
        yield "born" not in side or self.crews + side["born"] <= self.beds(), "no free bed"  # Guess: also a bed that was dark, because dark is for one turn only
        yield "stays" not in side or self.crews - side["stays"] >= N.stay, "nobody could stay aboard"
        yield "flaw" not in side or not (here and self.closed(here)), "the people here were asked or helped"

    def possible(self, answer):
        return all(ok for ok, _ in self.limits(answer))

    def owes_answer(self):
        """Not if Yes is not possible and No changes nothing."""
        return bool(self.offer) and (self.possible("yes") or bool(N.offers[self.offer].no) and self.possible("no"))

    # -------------------------------------------- what changes it
    def look(self):
        """What a telescope has shown stays known until you land. In flight it shows the world you fly to."""
        if self.working("telescope"):
            self.eyes = max(self.eyes, self.does["mirror"] or N.visible)

    def store(self, what, n, label):
        """What does not fit is lost."""
        fits = min(n, self.space())
        self.have[what] += fits
        self.seen[f"hold: {label} lost"] += fits < n

    def board(self, n):
        """Crews come, or leave if n < 0. If nobody idle is left the workshops lose theirs, then the labs, then farms and reactors together, the newest first."""
        self.crews += n
        while self.idle() < 0:
            posts = [h for h in self.hexes.values() if h.crew]
            h = min(posts, key=lambda h: (LEAVES[h.kind], -h.made, h.kind != "farm", PLACE.get(h.at, 99)))
            h.crew = False
            others = [x for x in posts if x is not h and LEAVES[x.kind] == LEAVES[h.kind]]
            why = [f"from a {h.kind}"] + ["the newest first"] * any(x.made < h.made for x in others)
            why += ["the farm before a reactor"] * (h.kind == "farm" and any((x.kind, x.made) == ("reactor", h.made) for x in others))
            self.lost[h.at] = why + ["the first of two alike"] * any((x.kind, x.made) == (h.kind, h.made) for x in others)

    def send(self, steps, turns=0):
        """Something flies home as long as a message, or longer. It counts the turns outside."""
        self.flying.append([self.out + max(turns, self.trip()), steps])
        self.seen[f"home: a flight of {max(turns, self.trip())}"] += 1
        self.seen[f"home: in a first campaign {'at' if self.at is not None else 'in flight from'} stop {self.last + 1}"] += self.start == "first" and not turns

    def here(self):
        return next((c for c in self.colonies if c.stop == self.at), None)

    def settle(self, mine=0, theirs=0):
        """People stay at this stop, all of them in one colony. mine: the ones you left. theirs: the ones who lived here."""
        c = self.here()
        if not c:
            c = SimpleNamespace(stop=self.at, born=self.out, mine=0, theirs=0, alive=0, sent=0, hurried=False, helped=False, healed=0, thanked=False, seeded=False)  # healed: on which turn
            self.colonies.append(c)
        c.mine, c.theirs = c.mine + mine, c.theirs + theirs
        self.count(c)

    def count(self, c):
        """Each danger kills one of yours, once. Bad air kills nobody, but Earth does not want such a world."""
        wish = N.traits[self.wish]
        c.alive = max(0, c.mine - self.deaths()) + c.theirs
        c.state = "strong" if c.alive >= N.strong else "struggling" if c.alive >= N.struggling else "dead"
        c.wanted = not bad(self.flaws, wish)
        before = bad(self.world["flaws"], N.cures)  # the rest is only for COVER: mended by the garden, and by the two flaws that it takes first
        c.airless, c.mended = bad(self.flaws, wish) == ["air"], c.wanted and bool(bad(self.world["flaws"], wish))
        c.first = c.mended and any(x in wish for x in before[:-GARDEN])

    def deliver(self, c, hurried):
        """The one delivery of a colony. A hurry does not make it smaller, but the colony pays with its state, and that stays."""
        kind = self.kind(c)
        c.sent = N.sends[kind] + self.does["advice"]
        self.send(c.sent)
        self.seen["wanted: but only 1 crew lives there"] += kind == "struggling" and c.wanted
        self.seen["wanted: not with bad air"] += kind == "strong" and c.airless
        self.seen["wanted: only after the garden"] += kind == "wanted" and c.mended
        self.seen["wanted: because the garden takes the first two of three"] += kind == "wanted" and c.first
        if hurried:
            c.hurried = True
            c.state, c.alive = ("struggling", c.alive) if c.state == "strong" else ("dead", 0)
        return kind

    def mark(self, key):
        """Only for COVER: this improvement has just changed something."""
        self.seen["works: " + key] += key in self.learned

    def tell_chances(self):
        """Only for COVER: here is a refusal that needs a rare moment."""
        why = [why for ok, why in self.limits("yes") if not ok] if self.offer else []
        self.seen[f"chance: offer, {why and why[0]}"] += len(why) == 1
        c = self.here()
        if c and self.owes_answer():
            self.seen["chance: ask, answer the offer of this world first"] += c.state == "strong" and not c.sent
            self.seen["chance: help, answer the offer of this world first"] += c.state == "struggling" and self.boxes > 0 and not self.sent
        if self.sent and self.at:
            most, why = self.leaves()
            poor = any(c.state == "struggling" and not c.hurried for c in self.colonies) and not self.owes_answer()
            for word, some in (("home", True), ("help", poor)) if self.boxes else ():
                self.seen[f"chance: {word}, {why}"] += some and len(self.sent) >= most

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
        if why:
            raise Illegal(why[0])
        self.tell_chances()
        if line != "end":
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
        yield what not in SINGLE or old and old.kind == what or not self.rooms(what), f"one {what} is enough"
        yield price <= self.have["materials"], lack(price - self.have["materials"])
        yield
        turns = N.t_hex * (not old) + N.t_module * (what != "hull")
        # Guess: fast hands need a workshop "like every discount", so a workshop that is changed itself still counts for them too
        quick = max(N.t_job, turns + self.does["job"]) if shops else turns
        self.have["materials"] -= price
        self.job = self.t + quick, at, what
        kind = "an empty hex" if what == "hull" else "a hex with a room" if not old else "a room" if old.kind == "empty" else "a change"
        self.seen["build: " + kind] += 1
        self.seen["works: big-tools"] += bool(shops) and self.does["shop"] > 0
        self.seen["works: fast-hands"] += quick < turns
        self.seen[f"fast hands: {kind}"] += bool(shops) and self.does["job"] < 0
        self.seen["fast hands: not without a workshop that works"] += not shops and max(N.t_job, turns + self.does["job"]) < turns and (what == "homes" or not old)
        self.seen["fast hands: the workshop itself is changed"] += quick < turns and shops == [old]
        self.seen["build: a new crew in the workshop makes nothing cheaper"] += not shops and any(h.crew and not h.old for h in self.rooms("workshop"))
        self.seen["build: a workshop makes its own change cheaper"] += shops == [old]
        self.seen["build: a dark workshop makes nothing cheaper"] += not shops and any(h.dark and h.crew and h.old for h in self.rooms("workshop"))
        self.seen["build: without its workshop"] += not self.rooms("workshop")
        if old:  # what stood here is gone, and its crew has nothing to do
            old.kind, old.crew, old.old, old.dark = "empty", False, False, False

    def do_crew(self, spot, on):
        """Crews have no names: whoever goes to a post that had a crew when the turn began goes back to the old post."""
        h = self.hexes.get(tuple(map(int, spot.split(","))))
        yield h and h.kind in CREWED, "nobody works there"
        yield not h or h.kind not in CREWED or not self.alone(h.kind), "it needs no crew any more"
        yield h and h.crew != (on == "on"), "one crew is enough" if on == "on" else "there is nobody"
        yield on == "off" or self.idle() > 0, "nobody is free"
        yield
        h.crew = on == "on"
        self.seen["crews: " + ("off" if on == "off" else "back to the old post" if h.old else "to a new post")] += 1
        self.seen["crews: the last one without work, whom a new farm did not need"] += on == "on" and not self.idle() and any(self.hexes[at].kind in CREWED for at in self.spared)
        if on == "on":  # that somebody can go there shows who has left
            why = self.lost.pop(h.at, [])
            self.seen.update("loss: " + x for x in why)
            self.seen["loss: a new crew where somebody starved"] += bool(why) and not h.old

    def do_improve(self, key):
        x = N.better[key]
        same = [k for k in self.learned if N.better[k].room == x.room and k != key]
        yield key not in self.learned, "you have it"
        yield x.level == 2 or any(N.better[k].level == 2 for k in same), "it needs level 2"
        yield x.level == 2 or not any(N.better[k].level == 3 for k in same), "the other one is learned"
        yield x.cost <= self.knowledge, lack(x.cost - self.knowledge)
        yield
        self.knowledge -= x.cost
        self.learned.append(key)
        self.spared = []
        self.does.update(x.does)
        self.seen["improve: " + key] += 1
        self.seen["improve: " + ("in flight" if self.at is None else "at a stop")] += 1
        self.seen["improve: without such a room"] += x.room not in ("antenna", "engines") and not self.rooms(x.room)
        for h in self.hexes.values():
            if h.crew and self.alone(h.kind):  # it lets its crew go at once
                h.crew = False
                self.seen["improve: lets a crew go"] += 1
                self.seen["improve: a room works at once that had a new crew"] += not h.old
        self.look()
        if self.at and self.working("telescope"):  # probes and maps count at once for this world too
            self.loads += x.does.get("loads", 0)
            self.seen["probes: bought at a world"] += "loads" in x.does
            if "maps" in x.does:
                self.maps, c = x.does["maps"], self.here()
                if c and not self.closed(c):
                    before = c.alive
                    self.count(c)
                    self.seen["maps: people are counted again"] += c.alive > before
                self.seen["maps: too late for people who were asked or helped"] += bool(c and self.closed(c) and c.mine and self.deaths(0))

    def do_load(self, what, n):
        fits = self.space() - N.load * (int(n) - 1)  # what is left for the last one of these loads
        yield 1 <= int(n) <= self.loads, "in flight" if self.at is None else "so many are not here"
        yield fits > 0, "nothing of it fits"
        yield
        self.seen[f"hold: {min(fits, N.load)} of a load fit"] += 1
        self.loads -= int(n)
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
        self.seen["hold: a container is opened " + ("in flight" if self.at is None else "at a stop")] += 1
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
        c = self.here()
        self.seen["people: some live on an asteroid"] += self.world["rock"] and c.alive > c.theirs
        self.seen["works: landing-maps"] += self.maps > 0 and self.deaths() < self.deaths(0) and c.mine > self.deaths()
        self.seen["maps: not without a telescope that works"] += self.does["maps"] > self.maps and c.mine >= self.deaths(0) > 0
        self.seen["maps: the rays are the only danger"] += self.maps > 0 and not bad(self.flaws, N.deadly) and "rays" in self.sun
        self.seen["maps: still there without the telescope"] += self.maps > 0 and self.deaths() < self.deaths(0) and not self.rooms("telescope")
        self.seen["sun: dead, 1 crew more dies"] += "rays" in self.sun and c.mine > self.deaths()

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
        self.seen["offer: something from an asteroid"] += self.world["rock"] and bool(side)
        self.taken, self.offer = (self.offer, side), None
        self.loads -= side.get("loads", 0)
        self.have["materials"] -= side.get("materials", 0)
        self.boxes += side.get("box", 0)
        self.knowledge += side.get("knowledge", 0)
        self.does["flight"] -= side.get("flight", 0)
        self.store("energy", side.get("energy", 0), "the energy of an engine")
        self.board(side.get("aboard", 0) + side.get("born", 0) - side.get("stays", 0))  # a birth in the valley does not touch the clock
        self.seen["offer: more come aboard than there are beds"] += "aboard" in side and self.crews > self.beds()
        self.seen["offer: a birth in a bed that was dark"] += "born" in side and self.crews > self.beds([h for h in self.rooms("homes") if not h.dark])
        self.seen["offer: a birth while the clock runs"] += "born" in side and self.growth > 0
        if "steps" in side:
            self.send(side["steps"], side.get("later", 0))
            self.seen["advice: not for an offer"] += self.does["advice"] > 0
        if "colony" in side:
            self.seen["people: the offer joins your own"] += bool(self.here())
            self.settle(theirs=side["colony"])
        if "flaw" in side:
            gone, c = bad(self.flaws, N.cures)[:side["flaw"]], self.here()
            for x in gone:
                self.flaws[TRAITS.index(x)] = False
            self.seen[f"offer: the garden takes {len(gone)}, and {len(bad(self.flaws, N.cures))} of them stay"] += 1
            self.seen["offer: the garden takes less than it could, and leaves a bad gravity"] += "gravity" in bad(self.flaws, N.deadly) and len(gone) < side["flaw"] and self.loads > len(gone)
            self.seen["offer: the garden, and its loads are taken already"] += self.loads < N.flaw_loads * len(gone)
            self.loads = max(0, self.loads - N.flaw_loads * len(gone))  # the loads for these flaws go too, as far as they are still here
            if c:  # people who stay here already are counted again
                before = c.alive
                self.count(c)
                self.seen["offer: the garden after people stayed"] += c.alive > before

    def do_route(self, way):
        yield self.at is not None and self.at < N.worlds, "in flight" if self.at is None else "after the last world"
        yield
        before, self.route = self.route, ("left", "right").index(way)
        self.seen["people: change their mind about the next world"] += before not in (None, self.route)

    def leaves(self):
        """How many containers may leave from here, and why there are not more."""
        most = self.does["press"] if self.does["press"] and self.working("workshop") else 1
        return most, f"{len(self.sent)} left from here" + (", and the press is dark" if any(h.crew and h.dark for h in self.rooms("workshop")) else ", and the press stands still") * (self.does["press"] > most)

    def pack(self, what, who):
        """A container that leaves from this world: a sealed one as it is, or filled from the hold."""
        most, why = self.leaves()
        yield self.at, "in flight" if self.at is None else "on Earth"
        yield len(self.sent) < most, why
        yield self.boxes if what == "container" else self.have[what] >= N.gift, "you have none" if what == "container" else lack(N.gift - self.have[what])
        yield
        self.boxes -= what == "container"
        if what != "container":
            self.have[what] -= N.gift
        self.sent.append(who)
        self.seen["press: " + " and ".join(sorted(self.sent))] += len(self.sent) == 2
        self.seen["works: container-press"] += len(self.sent) == 2

    def do_home(self, what):
        yield from self.pack("container" if what == "container" else N.store[self.wish], "Earth")
        self.send(N.home_steps)
        self.seen["home: " + (what if what == "container" else N.store[self.wish])] += 1
        self.seen["home: after the steps of an offer"] += "steps" in self.taken[1]
        self.seen["advice: not for a container"] += self.does["advice"] > 0

    def colony(self, number):
        if not 1 <= int(number) <= len(self.colonies):
            yield False, "no such colony"
        else:
            c = self.colonies[int(number) - 1]
            yield c.stop != self.at or not self.owes_answer(), "answer the offer of this world first"
            return c

    def do_ask(self, number):
        c = yield from self.colony(number)
        if not c:
            return
        ends = self.out + self.land - self.t if self.at is None and self.last == N.worlds else None  # known only on the last flight. Before that everything comes in time
        yield c.state != "dead", "it is dead"
        yield not c.sent, "it has sent everything"
        yield c.state != "struggling" or c.stop != self.at, "it has nothing to send yet"
        yield ends is None or self.out + self.trip() <= ends, "it would come after the end of the run"
        yield
        ready, state, few = self.ready(c), c.state, c.alive < N.strong
        when = "ready" if ready else "hurried"
        self.seen["ask: while the offer needs no answer"] += c.stop == self.at and bool(self.offer)
        self.seen["ask: at its own stop"] += c.stop == self.at
        self.seen["ask: another colony before the offer has its answer"] += c.stop != self.at and self.owes_answer()
        self.seen["ask: a struggling one on the turn after you left it"] += state == "struggling" and self.t == self.land_of(c) + 1
        self.seen["ask: one turn too early"] += self.age(c) == N.ready + self.does["ready"] - 1
        self.seen["ask: on the turn on which it is ready"] += self.age(c) == N.ready + self.does["ready"]
        self.seen["works: clear-line"] += ready and self.age(c) < N.ready
        self.seen["ask: it comes on the last turn"] += ends == self.out + self.trip()
        self.seen["ask: after your help, " + when] += c.helped
        self.seen["ask: on the turn on which you helped"] += c.healed == self.t
        self.seen["ask: after the seed boxes, " + when] += c.seeded
        self.seen["ask: strong again, but 1 crew sends what a struggling one sends"] += few and state == "strong"
        self.seen["ask: the black hole made it ready"] += ready and any(x["pace"] > 1 for x in self.turns[self.land_of(c):]) and self.t - self.land_of(c) < N.ready + self.does["ready"]
        self.seen["ask: ready in flight"] += ready and self.at is None
        self.mark("good-advice")
        self.seen[f"ask: {self.deliver(c, not ready)}, {when}"] += 1
        self.seen[f"ask: hurried, and now it is {c.state}"] += not ready

    def land_of(self, c):
        """The turn on which you stopped at this colony."""
        return next(x["t"] for x in [*self.turns, self.page] if x["outside"] == c.born)

    def do_help(self, number, what):
        """A container of this world is for a colony, and not for Earth. Only a hurry can never be healed."""
        c = yield from self.colony(number)
        if not c:
            return
        yield c.state == "struggling", f"it is {c.state}"
        yield not (c.hurried and c.state == "struggling"), "it was hurried"
        yield from self.pack(what, "a colony")
        self.seen["help: with " + ("a sealed container" if what == "container" else what)] += 1
        self.seen["help: at the stop where it lives"] += c.stop == self.at
        self.seen["help: " + ("one that has sent already" if c.sent else "one that nobody asked")] += 1
        c.state, c.helped, c.healed = "strong", True, self.t

    # -------------------------------------------- one turn
    def open_page(self):
        """What is written down when a turn begins. On Earth you pick too, but the first worlds offer nothing. When the run is over there is nothing to pick."""
        picks = self.at is not None and self.at < N.worlds and not self.over
        return dict(t=self.t, outside=self.out, ahead=self.ahead if picks else None, known=[self.known(0), self.known(1)] if picks else None, pace=self.pace)

    def close_page(self):
        self.turns.append({**self.page, "commands": self.commands, "after": self.state()})
        self.commands = []

    def do_end(self):
        yield not self.owes_answer(), "answer the offer first" + ", also if only No is possible" * (bool(self.offer) and not self.possible("yes"))
        yield self.at is None or self.at == N.worlds or self.route is not None, "pick the next world first"
        yield
        self.seen["offer: needs no answer"] += bool(self.offer)
        self.seen["build: the hull cannot grow any more"] += len(self.hexes) == N.biggest and not self.job and self.price("hull", None) <= self.have["materials"]
        self.close_page()
        self.year()
        if not self.over:  # when nobody is left the run ends here, before it gets worse at home
            if self.at is not None:
                self.fly_on()
            self.t += 1
            self.dawn()
        self.page = self.open_page()
        if self.over:
            self.close_page()

    def year(self):
        """Energy, then food, then births, then knowledge.
        Guess: what is made and what is used in a year are counted together, so only what is left of them has to fit into the hold."""
        self.lost = {}
        energy = self.have["energy"] + self.gives("reactor") * len(self.working("reactor")) - self.burns()
        self.tell_energy()
        was, dark = {h.at for h in self.hexes.values() if h.dark}, []
        for h in self.hexes.values():
            h.dark = False
        order = sorted((h for h in self.lit() if h.kind in DARK), key=lambda h: (DARK.index(h.kind), -h.made, PLACE.get(h.at, 99)))
        for h in order:
            if energy < 0:
                energy += N.uses[h.kind]
                h.dark = True
                dark.append(h)
        self.keep("energy", energy)  # it goes in while the food that is eaten next still lies there
        homes = self.rooms("homes")
        lit = [h for h in homes if not h.dark]
        # Guess: a dark room is dark "for this turn only", so a farm or a lab that was dark in the last year and has light now makes something again
        farms, beds, idle = self.working("farm"), self.beds(lit), self.idle()
        food = self.have["food"] + self.gives("farm") * len(farms) - self.eats(lit)
        self.keep("food", food)
        self.tell_dark(dark, order, energy, food, farms, was, lit)
        self.seen["works: sleeping-hall"] += self.does["hall"] > 0 and bool(lit) and idle > 0 and food > -idle
        self.seen["hall: a crew in a new job eats"] += self.does["hall"] > 0 and bool(lit) and food >= 0 and any(h.crew and not h.old for h in self.hexes.values())
        self.seen["hall: everybody eats when all homes are dark"] += self.does["hall"] > 0 and not lit and idle > 0
        if food < 0:
            self.hungry += 1
            dies = self.hungry > N.free_hunger
            self.seen["hungry: a crew dies" if dies else "hungry: nobody dies"] += 1
            self.board(-dies)
            self.seen["hungry: a room loses its crew"] += bool(self.lost)
            self.seen["hungry: a lab loses its crew before it has learned anything"] += any(self.hexes[at].kind == "lab" and self.hexes[at].old and not self.hexes[at].dark for at in self.lost)
            if not self.crews:
                self.over = "empty"
                self.seen["end: nobody is left " + ("in flight" if self.at is None else "at a stop")] += 1
        elif self.crews >= beds:
            self.seen["birth: homes are " + ("full" if self.crews >= self.beds() else "dark")] += 1
            self.seen["birth: a nursery that came late waits for a bed"] += self.growth >= (self.does["nursery"] or N.birth)
        else:  # also when the last food was just enough
            self.growth += 1  # Guess: a nursery that comes late does not help before there is a free bed with light
            wait = self.does["nursery"] or N.birth
            self.seen["birth: the clock runs with 0 food"] += not self.have["food"]
            self.seen["works: double-decks"] += self.crews >= self.beds(lit, decks=False)
            if self.growth >= wait:  # then the clock starts from 0, also after a nursery that came late
                self.seen["birth: " + ("in time" if wait == N.birth else "sooner" if self.growth == wait else "the clock is past the nursery already")] += 1
                self.mark("nursery")
                self.crews, self.growth = self.crews + 1, 0
        if not self.over:
            # Guess: a lab whose crew starves in this year makes no knowledge, because knowledge comes last
            labs = self.working("lab")
            self.knowledge += self.gives("lab") * len(labs)
            self.seen["works: second-bench"] += bool(labs) and self.does["lab"] > 0
            self.seen["sun: young, a lab makes more"] += bool(labs) and "lab" in self.sun
            self.seen["knowledge: with two labs"] += len(labs) > 1
        for h in self.hexes.values():
            h.old = h.crew

    def tell_energy(self):
        """Only for COVER: what the reactors and the engines have just done."""
        reactors = self.working("reactor")
        for x in ("hot-core", "twin-core", "self-running-core"):
            self.seen["works: " + x] += bool(reactors) and x in self.learned
        self.seen["works: cold-engines"] += self.does["glide"] > 0
        self.seen["sun: blue, a reactor makes more"] += bool(reactors) and "reactor" in self.sun
        self.seen["sun: it counts on the flight to the next sun"] += bool(self.sun) and self.at is None and self.last % 2 == 0 and "reactor" in self.sun

    def tell_dark(self, dark, order, energy, food, farms, was, lit):
        """Only for COVER: what went dark, and whether it shows that it was the right one."""
        for h in dark:
            self.seen["dark: " + h.kind] += 1
            self.seen["dark: a room whose crew is new"] += h.crew and not h.old
            self.seen["dark: a farm without a crew"] += h.kind == "farm" and self.alone("farm")
            for x in order:
                if x.kind == h.kind and not x.dark and h.kind in ("farm", "lab"):
                    self.seen[f"dark: the newer of two, {h.kind}"] += h.made > x.made and (h.old, x.old) == (False, True)
                if x.kind == h.kind == "homes" and not x.dark:  # would a birth wait, or not, if the other one was dark?
                    other = self.beds([y for y in lit if y is not x] + [h])
                    self.seen[f"dark: the {'first' if h.made == x.made else 'newer'} of two homes, and a birth hangs on it"] += food >= 0 and (self.crews < self.beds(lit)) != (self.crews < other)
        self.seen["dark: a workshop, and the lab still learns"] += any(h.kind == "workshop" for h in dark) and not any(h.kind == "lab" for h in dark) and bool(self.working("lab"))
        self.seen["dark: more is missing than rooms can go dark"] += energy < 0
        shows = food >= 0 and self.have["food"] == food  # the hold was not full, so one more or less would be seen
        self.seen["dark: a farm makes food again on the next turn"] += shows and any(h.at in was for h in farms)
        self.seen["improve: a new farm without a crew works at once"] += shows and self.alone("farm") and any(h.made == self.t for h in farms)
        for x in ("tall-farms", "night-harvest", "harvest-robots"):
            self.seen["works: " + x] += shows and bool(farms) and x in self.learned
        self.seen["sun: two, a farm makes more"] += shows and bool(farms) and "farm" in self.sun
        self.seen["sun: two, homes hold less"] += "homes" in self.sun and self.beds() > 0
        self.seen["sun: two, homes never hold less than nobody"] += any(N.room + self.does["homes"] + self.sun.get("homes", 0) < N.noise * self.noise(h) for h in self.rooms("homes"))

    def keep(self, what, n):
        """What is left of a store at the end of the year."""
        self.have[what] = 0
        self.store(what, max(0, n), what)

    def fly_on(self):
        """Now the length of the flight is fixed."""
        way = self.route or 0
        turns, self.pace = self.flight(way)
        self.land = self.t + turns
        self.tell_flight(way, turns)
        self.going = self.nexts()[way] if self.last < N.worlds else None
        self.next, self.passed = (self.ahead[way], self.ahead[1 - way]) if self.ahead else (None, None)  # the one you do not fly to goes under the pile when you land
        self.at, self.loads, self.offer, self.ahead, self.route = None, 0, None, None, None
        self.sent, self.maps, self.taken = [], 0, ("", {})

    def tell_flight(self, way, turns):
        """Only for COVER."""
        faster, inner = self.does["flight"], self.sun.get("inner", 0) if self.last % 2 else 0
        for x in ("ion-engines", "star-engines"):
            self.seen["works: " + x] += x in self.learned and turns < self.flight(way, faster - N.better[x].does["flight"])[0]
        self.seen["flight: past the black hole to sun " + str(self.last // 2 + 1)] += self.pace > 1
        self.seen["flight: past the black hole, and the engines make it shorter"] += self.pace > 1 and turns < N.hole
        self.seen["flight: past the black hole in a first campaign"] += self.pace > 1 and self.start == "first"
        self.seen["flight: never below the shortest"] += self.flight(way, 0)[0] + faster < N.shortest
        self.seen["flight: to the edge with better engines"] += self.last == N.worlds and turns < N.edge
        self.seen["flight: the drifting engine adds up with better ones"] += faster < sum(N.better[k].does.get("flight", 0) for k in self.learned) < 0
        self.seen["sun: red, a shorter flight"] += inner < 0 and turns + 1 <= self.system["inner"][way] + faster
        self.seen["sun: blue, a longer flight"] += inner > 0 and turns > N.shortest

    def dawn(self):
        """A new turn: time passes outside, jobs are ready, mail comes, and then you arrive."""
        before, need, came = self.out, self.need, [x for x in self.flying if x[0] <= self.out + self.pace]
        for self.out in range(before + 1, before + self.pace + 1):
            due = sum(steps for turn, steps in self.flying if turn == self.out)
            now, worse = self.earth(self.need, self.out), N.step * (self.out % N.worse == 0)
            self.seen["home: first it gets worse, then something arrives"] += now != min(N.worst, max(-N.stored, self.need - due) + worse)
            self.seen["home: it cannot get worse"] += self.need + worse > N.worst
            self.seen["home: on the turn you arrive"] += due > 0 and self.t == self.land
            self.seen["home: past the black hole"] += due > 0 and self.pace > 1
            self.seen["home: in the middle of a turn past the black hole"] += due > 0 and self.out < before + self.pace
            self.seen[f"stored: {-now}"] += now < 0
            self.seen["stored: too much"] += due > 0 and self.need + worse - due < -N.stored
            self.need = now
        self.flying = [x for x in self.flying if x[0] > self.out]
        if self.pace > 1:  # would it be the same if both turns were one?
            need = min(N.worst, need + N.step * (self.out // N.worse - before // N.worse))
            self.seen["home: two turns outside, one after the other"] += self.need != (max(-N.stored, need - sum(steps for _, steps in came)) if came else need)
        if self.job and self.job[0] <= self.t:
            self.finish()
        self.mail(before)
        if self.t == self.land:
            self.arrive()
        else:
            self.look()

    def finish(self):
        """A job is ready. A crew without work takes the new room, and this is a new job, so it starts on the next turn.
        Guess: a room on a new hex is one job, so the hull grows only now. And a new room that needs no crew works on this turn already, like new homes."""
        _, at, what = self.job
        crew = what in CREWED and not self.alone(what) and self.idle() > 0
        self.spared += [at] * (what in CREWED and self.alone(what) and self.idle() > 0)
        self.hexes[at] = SimpleNamespace(at=at, kind="empty" if what == "hull" else what, crew=crew, old=False, dark=False, made=self.t)
        self.job = None
        if what in CREWED:
            self.seen["build: a new room " + ("needs nobody" if self.alone(what) else "finds a crew" if crew else "finds nobody")] += 1
        self.seen["build: a second lab"] += what == "lab" and len(self.rooms("lab")) > 1
        other = {self.hexes[x].kind for x in around(at) if x in self.hexes}
        self.seen["build: loud next to homes"] += what in LOUD and "homes" in other or what == "homes" and not other.isdisjoint(LOUD)
        self.seen["build: homes next to two loud rooms"] += any(self.noise(h) > 1 for h in self.rooms("homes"))

    def mail(self, before):
        """Seed boxes grow before the mail. Then strong colonies send their thanks."""
        for c in self.colonies:
            old = self.does["seeds"] and self.age(c) >= self.does["seeds"] and c.state == "struggling"
            self.seen["seeds: not one that was hurried"] += bool(old) and c.hurried
            if old and not c.hurried:
                self.seen["seeds: not without a lab that works"] += not self.working("lab")
                self.seen["seeds: not with a dark lab"] += any(h.dark for h in self.rooms("lab")) and not self.working("lab")
                if self.working("lab"):
                    c.state, c.seeded = "strong", True
                    self.mark("seed-boxes")
                    self.seen["seeds: " + ("one that has sent already" if c.sent else "one that nobody asked")] += 1
                    self.seen["seeds: just in time for the thanks"] += before < c.born + N.thanks <= self.out
            if before < c.born + N.thanks <= self.out:
                c.thanked = c.state == "strong" and not c.helped
                self.boxes += N.thanks_box * c.thanked
                self.seen["thanks: " + ("container" if c.thanked else "none, it had help" if c.state == "strong" else f"none, {c.state}")] += 1
                self.seen["thanks: in the middle of a turn past the black hole"] += c.thanked and c.born + N.thanks < self.out
                self.seen["thanks: on the last turn"] += c.thanked and self.t == self.land and self.last == N.worlds

    def arrive(self):
        """First the children are counted. Then, at the worst step, Earth takes a delivery, but not at the edge."""
        self.last, self.eyes = self.last + 1, 0
        edge = self.last > N.worlds
        lost = min(self.children, max(0, N.loss[max(0, self.need)] + self.does["radio"]))
        self.children -= lost
        self.seen[f"class: {lost} lost at step {max(0, self.need)}"] += not self.does["radio"]
        self.seen["works: radio-school"] += self.need > 0 and lost < N.loss[self.need]
        self.seen["class: a radio school brings nobody back"] += self.does["radio"] < 0 and not N.loss[max(0, self.need)]
        self.seen["class: a radio school at the edge"] += edge and self.need > 0 and lost < N.loss[self.need]
        self.seen["class: children lost at the edge"] += edge and lost > 0
        full = [c for c in self.colonies if c.state != "dead" and not c.sent]
        c = full[0] if full else None  # the one you left first
        if edge:  # Earth takes nothing here, because the run is over
            self.seen["end: Earth takes nothing"] += bool(c) and self.need == N.worst
            self.seen["end: the field lab brings nothing"] += self.does["field"] > 0 and bool(self.working("lab"))
            self.seen["sun: two, not at the edge any more"] += "homes" in self.sun
            self.over, self.land, self.sun = "edge", None, {}  # Guess: on this turn you have passed the edge, so the last sun does not count any more
            self.seen["end: the edge"] += 1
            self.seen.update(f"stars: {k} {n}" for k, (n, _) in self.result().items())
            return
        self.at, self.land = self.last, None
        if self.need == N.worst:
            self.seen["Earth takes: from a ready one"] += bool(c and self.ready(c))
            self.seen["Earth takes: from one that you helped"] += bool(c and c.helped)
            self.seen["Earth takes: and the colony dies"] += bool(c and c.state == "struggling")
            self.seen["Earth takes: the first of two"] += len(full) > 1
            self.seen["Earth takes: in a first campaign where messages have just slowed down"] += bool(c) and self.start == "first" and self.last + 1 == N.slowdown[0][0]
            self.seen["Earth takes: with good advice"] += bool(c) and self.does["advice"] > 0
            self.seen["Earth takes: not from one that has sent already"] += bool(c) and any(x.sent and x.stop < c.stop for x in self.colonies)
            self.seen["Earth takes: " + (self.deliver(c, True) if c else "nothing is left")] += 1
        self.system, self.world = self.going
        self.sun, self.offer, self.flaws = N.suns[self.system["sun"]], self.next, self.world["flaws"][:]
        # Guess: probes and maps look at the telescope when you land, and then they are there for the whole stop, also if you tear it down before people leave
        seeing = bool(self.working("telescope"))
        self.loads, self.maps = self.supplies(self.system, self.world) + self.does["loads"] * seeing, self.does["maps"] * seeing
        self.knowledge += self.does["field"] * bool(self.working("lab"))
        if self.passed:
            self.pile.append(self.passed)
        if self.last < N.worlds:
            self.ahead = [self.deal(system, world) for system, world in self.nexts()]
        self.look()
        self.tell_landing(seeing)

    def tell_landing(self, seeing):
        """Only for COVER."""
        self.seen["sun: " + self.system["sun"]] += self.last % 2
        self.seen["sun: yellow, fewer loads"] += self.sun.get("loads", 0) < 0
        self.seen["sun: dead, more loads"] += self.sun.get("loads", 0) > 0
        self.seen["asteroid: you land on one"] += self.world["rock"]
        self.seen["works: survey-probes"] += self.does["loads"] > 0 and seeing
        self.seen["probes: not without a telescope that works"] += self.does["loads"] > 0 and not seeing
        self.seen["works: field-lab"] += self.does["field"] > 0 and bool(self.working("lab"))
        self.seen["field lab: two labs bring no more"] += self.does["field"] > 0 and len(self.working("lab")) > 1
        self.seen["field lab: not without a lab that works"] += self.does["field"] > 0 and not self.working("lab")
        glasses = self.rooms("telescope")
        for way, (system, world) in enumerate(self.nexts()):
            sun, known = system["sun"], self.known(way)
            self.seen["asteroid: seen without a telescope"] += world["rock"] and not seeing
            self.seen["asteroid: seen through dust"] += world["rock"] and sun == "young"
            if not world["rock"]:
                self.seen["traits: " + ("dust hides them" if sun == "young" else "a telescope" if seeing else "a dark telescope" if glasses else "no telescope")] += sun == "young" and seeing or sun != "young"
                self.seen[f"traits: at a {sun} sun the temperature is sure" + ("" if seeing else ", also without a telescope")] += sun in ("yellow", "red")
                self.seen["traits: a telescope is ready on the turn you land"] += sun != "young" and seeing and glasses[0].made == self.t
                self.seen["works: big-mirror"] += self.does["mirror"] > 0 and seeing and None not in known
                self.seen["traits: a big mirror sees nothing through dust"] += self.does["mirror"] > 0 and seeing and sun == "young"

    def deal(self, system, world):
        """The top offer that fits this world. Its loads count with its sun, but without probes."""
        for x in self.pile:
            offer, loads = N.offers[x], self.supplies(system, world)
            if world["rock"] and not offer.rock:
                self.seen["fit: not on an asteroid"] += not offer.loads or loads >= offer.yes["loads"]
            elif offer.loads and loads < offer.yes["loads"]:
                self.seen["fit: too few loads" + (", and the sun is the reason" if loads >= offer.yes["loads"] + N.suns[system["sun"]].get("loads", 0) and "loads" in N.suns[system["sun"]] else "")] += 1
            elif not offer.last and self.last + 1 == N.worlds:
                self.seen["fit: no freighter for the sixth world"] += 1
            elif offer.flaws and not bad(world["flaws"], offer.flaws):
                self.seen["fit: no " + ("garden where only gravity or air is bad" if x == "garden" and any(world["flaws"]) else "village or settlers where nothing kills" if x != "garden" else "garden on a good world")] += 1
            else:
                self.seen["fit: enough loads because of the sun"] += offer.loads and loads - N.suns[system["sun"]].get("loads", 0) < offer.yes["loads"]
                self.seen["fit: only the one that you have just flown past"] += x == self.passed
                self.seen["fit: a second time from under the pile"] += any(x in (page["ahead"] or ()) for page in self.turns)
                self.pile.remove(x)
                return x
        self.seen["fit: nothing at all"] += 1

    # -------------------------------------------- what is written down
    def state(self):
        return dict(stores=dict(self.have), knowledge=self.knowledge, learned=self.learned[:], containers=self.boxes, crews=self.crews, hull=len(self.hexes), beds=self.beds(), growth=self.growth,
                    hungry=self.hungry, need=self.need, children=self.children, loads=self.loads, land=self.land, flying=[x[:] for x in self.flying],
                    colonies=[[c.stop, c.alive, c.state, c.sent, c.hurried, c.helped, c.thanked] for c in self.colonies])

    def result(self):
        """Each side and its stars. If nobody is left aboard, no side gets one."""
        sides = {"class": self.children, "worlds": sum(N.points[c.state] for c in self.colonies), "ship": self.crews}
        return {k: [n, 0 if self.over == "empty" else sum(n >= x for x in N.stars[k])] for k, n in sides.items()}

    def record(self):
        keys = ("t", "outside", "ahead", "commands", "known", "after")
        return dict(seed=self.seed, start=self.start, setup=dict(ship=self.ship, need=self.wish, systems=self.systems, offers=self.offers),
                    turns=[{k: x[k] for k in keys} for x in self.turns], over=self.over, result=self.result())


# ---------------------------------------------------------------- the players
PLANS = dict(  # keep: crews it wants aboard at the end. flaws: it settles where at most so many of its people die. wants: what it learns first, and then anything
    even=dict(keep=9, flaws=1, gives="late", hurry="late", wants="tall-farms clear-line double-decks ion-engines nursery"),  # gives: who gets the containers.
    teacher=dict(keep=6, flaws=2, gives="Earth", hurry="late", wants="clear-line good-advice ion-engines star-engines"),  # Earth, also if it needs nothing, a colony, or Earth only
    settler=dict(keep=6, flaws=3, gives="a colony", hurry="never", wants="second-bench seed-boxes big-mirror landing-maps"),  # late: if children would be lost
    captain=dict(keep=12, flaws=0, gives="late", hurry="never", wants="double-decks nursery tall-farms harvest-robots"),  # hurry: never, late, or at once
    hasty=dict(keep=7, flaws=2, gives="a colony", hurry="at once", wants="big-tools fast-hands clear-line radio-school"),
    scholar=dict(keep=9, flaws=1, gives="late", hurry="late", wants="second-bench ion-engines clear-line", labs=2),
)


class Sensible:
    """Keeps the ship fed and warm. What is left goes to the class, the worlds and the ship, as its plan says."""

    def __init__(self, run, keep, flaws, gives, hurry, wants, labs=1):
        self.run, self.keep, self.flaws, self.gives, self.hurry, self.labs = run, keep, flaws, gives, hurry, labs
        self.wants = wants.split() + run.dice.sample(list(N.better), len(N.better))

    def turn(self):
        run = self.run
        if run.at is not None:
            self.answer()
            self.route()
        self.plan()
        self.learn()
        if run.at:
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
        self.build()
        self.staff()

    def plan(self):
        """How many turns until it lands, and until the end."""
        run = self.run
        self.days, self.pace = (run.land - run.t, run.pace) if run.at is None else run.flight(run.route or 0)
        self.left = self.days + sum(N.near[0] if i % 2 else N.far[0] for i in range(run.last + 1, N.worlds)) + N.edge * (run.last < N.worlds)

    def needs(self, what, spare=3):
        """How much of a store it takes to arrive with something to spare."""
        run, kind = self.run, "farm" if what == "food" else "reactor"
        rooms = [h for h in run.rooms(kind) if h.crew or run.alone(kind)]
        out = run.eats(run.rooms("homes")) if what == "food" else run.burns()
        return max(0, spare + self.days * (out - run.gives(kind) * len(rooms)) + run.gives(kind) * sum(h.crew and not h.old for h in rooms))

    def answer(self):
        run = self.run
        if run.owes_answer():
            yes = dict(wreck=run.crews < self.keep, sleepers=self.gives != "Earth", mine=run.crews > run.beds(), valley=run.loads > 5, village=True, settlers=run.crews < self.keep, garden=run.deaths() > 1,
                       station=run.forecast(4, 1) < 3, engine=run.last < 5, freighter=self.gives == "Earth" and run.loads > 5)[run.offer]
            for answer in ("yes", "no") if yes else ("no", "yes"):
                if run.can("offer " + answer):
                    break

    def settle(self):
        """Two survivors are enough, and one if a sealed container is there for it."""
        run, deaths = self.run, self.run.deaths()
        n = deaths + N.strong - (run.here().theirs if run.here() else 0) - (self.gives == "a colony" and run.boxes > 0 or run.does["seeds"] > 0)
        if n > deaths <= self.flaws and run.crews - n >= 4 and run.crews - n + self.left // N.birth >= self.keep:
            run.can(f"leave {n}")

    def learn(self):
        """What it wants most, and the level before it. Then it saves for the next one."""
        run = self.run
        for key in self.wants:
            x = N.better[key]
            same = {N.better[k].level: k for k in run.learned if N.better[k].room == x.room}
            if x.level not in same:
                first = key if x.level == 2 or 2 in same else next(k for k, b in N.better.items() if (b.room, b.level) == (x.room, 2))
                if not run.can("improve " + first):
                    break

    def staff(self):
        """Farms and reactors first, then labs and the workshop. If crews are missing, the choice that keeps both stores alive."""
        run = self.run
        rooms = {k: [] if run.alone(k) else sorted(run.rooms(k), key=lambda h: (not h.crew, not h.old)) for k in CREWED}
        always = {k: len(run.rooms(k)) * run.alone(k) for k in CREWED}
        others = run.burns() - sum(N.uses[h.kind] for h in run.lit() if h.kind in CREWED and h.crew)
        end = lambda f, r, more=0: min(0, run.have["food"] + self.days * (run.gives("farm") * (f + always["farm"]) - run.crews)) + min(0, run.have["energy"] + self.days * (run.gives("reactor") * (r + always["reactor"]) - others - f - more))
        farms, reactors = max(((f, r) for f in range(len(rooms["farm"]) + 1) for r in range(len(rooms["reactor"]) + 1) if f + r <= run.crews), key=lambda x: (end(*x), sum(x), x))
        want = rooms["farm"][:farms] + rooms["reactor"][:reactors]
        for h in rooms["lab"] + rooms["workshop"]:
            more = len(want) - farms - reactors + 1
            if len(want) < run.crews and (run.at is not None or end(farms, reactors, more) >= end(farms, reactors)):
                want.append(h)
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
        """The containers of this world, as its plan says: sealed ones if there are some, or what is left over."""
        run, more = self.run, True
        while run.at and more:
            need = run.forecast(self.days, self.pace)
            poor = [i for i, c in enumerate(run.colonies, 1) if c.state == "struggling" and not c.hurried]
            earth = self.gives == "Earth" or need > -N.stored and (not poor or self.gives == "late" and N.loss[max(0, need)] > 0)
            if not earth and not poor:
                break
            word, needs = "home " if earth else f"help {poor[0]} ", {x: self.needs(x) if x != "materials" else 0 for x in STORES}
            what = N.store[run.wish] if earth else max(STORES, key=lambda x: run.have[x] - needs[x])
            more = run.can(word + "container")
            if not more:
                self.fill(what, needs[what] + N.gift)
                more = run.have[what] >= needs[what] + N.gift and run.can(word + ("hold" if earth else what))

    def route(self):
        """The better offer, fewer flaws among the traits it knows, and a short flight."""
        run = self.run
        if run.at < N.worlds:
            likes = dict(village=3, sleepers=3, wreck=3, settlers=2, station=2, engine=2, valley=1, freighter=1, garden=1)
            worth = [likes.get(x, 0) - sum(map(bool, run.known(way))) - run.flight(way)[0] * run.flight(way)[1] / 3 for way, x in enumerate(run.ahead)]
            run.can("route " + ("left" if worth[0] >= worth[1] else "right"))

    def ask(self):
        run = self.run
        for i, c in enumerate(run.colonies, 1):
            if c.state == "dead" or c.sent:
                continue
            need = run.forecast(self.days, self.pace)
            if run.ready(c):
                now = need - N.sends[run.kind(c)] >= -N.stored or self.left < 8 or self.gives == "Earth"  # home cannot store more
            else:
                now = c.state == "strong" and (self.hurry == "at once" or self.hurry == "late" and N.loss[max(0, need)])
            if now:
                run.can(f"ask {i}")

    def build(self):
        """A second lab if its plan says so, homes when they are full, farms and reactors for crews without work, as long as it still pays."""
        run = self.run
        food = run.gives("farm") * len(run.rooms("farm")) - run.crews
        energy = run.gives("reactor") * len(run.rooms("reactor")) - run.burns()
        free = run.crews - sum(len(run.rooms(k)) for k in CREWED if not run.alone(k))
        what = "telescope" if not run.rooms("telescope") and self.flaws > 1 else "lab" if len(run.rooms("lab")) < self.labs and free > 0 else "homes" if run.crews >= run.beds() else "farm" if food <= energy else "reactor"
        if run.job or self.left < 12 or what in ("farm", "reactor") and (free < 1 and not run.alone(what) or min(food, energy) >= 0):
            return
        noisy = lambda at: any(x in run.hexes and (run.hexes[x].kind == "homes" if what in LOUD else what == "homes" and run.hexes[x].kind in LOUD) for x in around(at))
        spots = [at for at, h in run.hexes.items() if h.kind == "empty"] or [x for at in run.hexes for x in around(at) if x not in run.hexes]
        q, r = min(spots, key=noisy)
        run.can(f"build {q},{r} {what}")


class Special(Sensible):
    """A sensible player with one strange wish."""

    def __init__(self, run):
        super().__init__(run, **PLANS["even"])
        self.wants = self.wishes.split() + self.wants


class Builder(Special):
    """Puts everything into the hull. Only such a player ever sees that it cannot grow any more."""
    wishes = "big-tools big-mirror survey-probes"

    def answer(self):
        while self.run.owes_answer():
            self.run.can("offer no") or self.run.can("offer yes")

    def settle(self):
        self.run.can(f"leave {self.run.crews - 6}")

    def give(self):
        self.fill("materials", self.run.have["materials"] + self.run.loads * N.load)

    def build(self):
        run = self.run
        run.can("open materials")
        q, r = run.dice.choice([x for at in run.hexes for x in around(at) if x not in run.hexes])
        run.can(f"build {q},{r} hull")


class Noisy(Special):
    """Puts something loud on every side of one hex, then homes on it, and flies to the two suns: homes never hold less than nobody."""
    wishes = "hot-core clear-line ion-engines star-engines tall-farms night-harvest"

    def settle(self):
        """Few people need little food, and the hold is for materials."""
        self.run.can(f"leave {self.run.crews - 5}")
        self.run.can(f"drop energy {self.run.have['energy'] - N.box}")

    def __init__(self, run):
        super().__init__(run)
        self.middle = max(run.rooms("reactor"), key=run.noise).at

    def route(self):
        run = self.run
        if run.at < N.worlds:
            run.can("route " + ("right" if run.nexts()[1][0]["sun"] == "two" else "left"))

    def give(self):
        self.fill("materials", 3 * N.module)

    def build(self):
        run = self.run
        run.can("open materials")
        for q, r in sorted(around(self.middle), key=lambda x: x not in run.hexes):
            if (q, r) not in run.hexes or run.hexes[q, r].kind not in LOUD:
                return run.can(f"build {q},{r} reactor")
        run.can("build {},{} homes".format(*self.middle))


class Lonely(Special):
    """Leaves everybody behind but one crew."""
    wishes = "self-running-core harvest-robots"

    def settle(self):
        self.run.can(f"leave {self.run.crews - N.stay}")


class Gardener(Special):
    """Flies to the garden with enough materials, and people stay there."""
    wishes = "clear-line big-tools"

    def answer(self):
        if self.run.offer != "garden" or not self.run.can("offer yes"):
            super().answer()

    def route(self):
        super().route()
        if self.run.ahead and "garden" in self.run.ahead:
            self.run.can("route " + ("right" if self.run.ahead[1] == "garden" else "left"))

    def settle(self):
        run = self.run
        if N.cures[0] not in bad(run.flaws, N.cures) and not run.world["rock"] and run.crews > run.deaths() + 4:
            run.can(f"leave {run.deaths() + N.strong}")

    def build(self):
        self.fill("materials", N.offers["garden"].yes["materials"])


class Trickster(Special):
    """Learns one thing early, and then does what nobody else thinks of: it tears the telescope down before people leave, learns something only after they have left,
    changes the workshop itself, stops it between two containers, sits in the dark when the seed boxes should grow, or has a crew without work when a farm is ready that needs none."""

    def __init__(self, run, wishes):
        self.wishes, self.late = wishes, run.dice.random() < .5
        super().__init__(run)
        if "container-press" in wishes:  # who was hurried takes no container, so it waits until two colonies need one
            self.hurry = "never"

    def turn(self):
        run = self.run
        super().turn()
        if self.late and run.at:
            super().learn()
        if run.does["press"] and run.at is None and run.dice.random() < .8:  # the press has to work already when it lands
            for kind, on in (("lab", "off"), ("workshop", "on")):
                for h in run.rooms(kind):
                    run.can(f"crew {h.at[0]},{h.at[1]} {on}")
        if run.dice.random() < (.3 if run.does["seeds"] else .1 if run.does["press"] else 0):  # then the lab and the workshop are dark on the next turn
            for h in run.rooms("reactor"):
                run.can(f"crew {h.at[0]},{h.at[1]} off")
            run.can(f"drop energy {run.have['energy']}")
        if run.does["robots"] and run.job and run.job[0] == run.t + 1:  # then somebody has no work when a farm is ready that needs nobody
            for h in run.rooms("lab", "workshop"):
                run.can(f"crew {h.at[0]},{h.at[1]} off")

    def learn(self):
        if not self.late:
            super().learn()

    def settle(self):
        run, n = self.run, self.run.deaths() + self.run.dice.choice((1, 1, 1, 2))  # mostly a colony that struggles
        for h in run.rooms("telescope") if run.maps else ():
            run.can(f"build {h.at[0]},{h.at[1]} farm")
        if run.crews - n > 5 and run.can(f"leave {n}") and self.late and run.dice.random() < .5:
            run.can(f"ask {len(run.colonies)}")

    def ask(self):
        for i, c in enumerate(self.run.colonies, 1):
            c.seeded and self.run.can(f"ask {i}")
        super().ask()

    def give(self):
        run = self.run
        if run.does["press"] and not run.working("workshop") and run.dice.random() < .6:  # it waits until the press works, so more than one colony needs something
            return
        lines = [f"help {i} {x}" for i in range(1, len(run.colonies) + 1) for x in ("container", *STORES)] + ["home container", "home hold"]
        if run.at and run.does["press"]:
            self.fill("materials", 2 * N.gift)
        if run.at and run.does["press"] and any(run.can(x) for x in lines):
            for h in run.working("workshop"):
                run.can(f"crew {h.at[0]},{h.at[1]} off") and run.can(f"crew {h.at[0]},{h.at[1]} on")
            any(run.can(x) for x in lines)

    def build(self):
        run, d = self.run, self.run.dice
        if run.does["job"]:
            at = [h.at for h in run.rooms("workshop")] * (d.random() < .2) or [x for h in run.rooms("empty", "farm") for x in (h.at, *around(h.at))] or list(run.hexes)
            run.can("build {},{} {}".format(*d.choice(at), d.choice(("hull", "homes", "farm", "lab", "workshop"))))
        elif run.does["robots"]:
            any(run.can(f"build {q},{r} farm") for h in run.rooms("empty", "homes") for q, r in (h.at, *around(h.at)))
        else:
            super().build()


class Careless(Sensible):
    """Tries commands at random, and every run has other habits. Some also look after food and energy, so they live long enough to try the rest."""

    def __init__(self, run):
        super().__init__(run, **PLANS["even"])
        d, often = run.dice, dict(load=4, drop=.3, open=1, leave=1, offer=2, improve=2, home=1.5, help=2, ask=2, crew=1.5, build=2.5, route=.4)
        self.habits, self.care = {k: n * d.choice((.3, 1, 3)) for k, n in often.items()}, d.random()
        self.wants = d.sample(list(N.better), len(N.better))
        self.saves = d.random() < .6  # for what it wants, or it takes the first that it can pay

    def turn(self):
        run, d = self.run, self.run.dice
        self.some("route")
        self.plan()
        cares = d.random() < self.care
        if cares:
            self.feed()
        if run.offer and not run.owes_answer() and d.random() < .3:  # people stay and are asked or helped at once, and only then comes what the offer costs
            run.can(f"leave {d.randint(1, 5)}") and self.some(d.choice(("ask", "help"))) and run.can("load materials 2")
        for _ in range(d.randint(2, 12) if run.at is not None else d.choice((0, 0, 1, 2, 4))):
            word = d.choices(list(self.habits), self.habits.values())[0]
            if word == "improve" and self.saves:
                self.learn()
            elif word != "offer" or run.owes_answer() or d.random() < .3:  # it may say No to what is not possible anyway, but it mostly waits
                self.some(word)
            if word in ("ask", "help") and d.random() < .5:  # a hurry and a container on the same visit
                self.some("help" if word == "ask" else "ask")
        while run.owes_answer():
            self.some("offer")
        if cares:
            self.plan()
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
            leave=lambda: "12345", offer=lambda: ("yes", "no"), improve=lambda: list(N.better), route=lambda: ("left", "right"), home=lambda: ("hold", "container"),
            ask=lambda: [str(i) for i in who], help=lambda: [f"{i} {x}" for i in who for x in (*STORES, "container")],
            crew=lambda: [f"{q},{r} {on}" for q, r in d.choice((list(run.lost), [])) or [h.at for h in run.rooms(*CREWED)] for on in ("on", "on", "off")],
            build=lambda: [f"{q},{r} {d.choice((*ROOMS, 'hull'))}" for at in d.choice((homes, [])) or run.hexes for q, r in around(at)])[word]()
        return any(run.can(f"{word} {x}") for x in d.sample(lines, min(3, len(lines))))


SPECIAL = dict(  # the player, and its start
    builder=(Builder, ("full", "long", "food")), noisy=(Noisy, ("full", "known", "food")), lonely=(Lonely, ("full", "full", "medicine")), garden=(Gardener, ("full", "known", "food")),
    maps=(lambda run: Trickster(run, "big-mirror landing-maps"), ("full", "known", "room")), probes=(lambda run: Trickster(run, "big-mirror landing-maps survey-probes"), ("full", "long", "food")),
    hands=(lambda run: Trickster(run, "big-tools fast-hands"), ("full", "long", "room")), press=(lambda run: Trickster(run, "big-tools container-press"), ("full", "learned", "medicine")),
    seeds=(lambda run: Trickster(run, "second-bench seed-boxes"), ("full", "learned", "food")), boxes=(lambda run: Trickster(run, "second-bench seed-boxes clear-line"), ("full", "fast", "medicine")),
    robots=(lambda run: Trickster(run, "tall-farms harvest-robots"), ("full", "full", "food")), first=(Careless, ("first", "known", "food")),
)


def play(seed, start, plan=None):
    """One whole run. Without a plan it is played at random."""
    run = Run(seed, *start)
    player = Careless(run) if not plan else SPECIAL[plan][0](run) if plan in SPECIAL else Sensible(run, **PLANS[plan])
    while not run.over:
        player.turn()
        if run.owes_answer():  # Yes may have become possible only now, for example with a free bed
            player.answer()
        run.do("end")
    return run


# ---------------------------------------------------------------- what comes out
LACK = [lack(n) for n in (1, 2, 3)]
COVER = dict(  # everything that the recording has to contain, as Run.seen names it
    start=[" ".join(x) for x in STARTS],
    sun=[*SUNS, "yellow, fewer loads", "red, a shorter flight", "blue, a reactor makes more", "blue, a longer flight", "two, a farm makes more", "two, homes hold less",
         "two, homes never hold less than nobody", "two, not at the edge any more", "dead, more loads", "dead, 1 crew more dies", "young, a lab makes more", "it counts on the flight to the next sun"],
    asteroid=["you land on one", "seen without a telescope", "seen through dust"],
    flight=["past the black hole to sun 2", "past the black hole to sun 3", "past the black hole, and the engines make it shorter", "past the black hole in a first campaign",
            "never below the shortest", "to the edge with better engines", "the drifting engine adds up with better ones"],
    traits=["a telescope", "a dark telescope", "no telescope", "dust hides them", "a big mirror sees nothing through dust", "a telescope is ready on the turn you land"]
           + [f"at a {sun} sun the temperature is sure{x}" for sun in ("yellow", "red") for x in ("", ", also without a telescope")],
    offer=[f"{x} {answer}" for x in OFFERS for answer in ("yes", "no")]
          + ["Yes is not possible", "No is not possible", "No to what was not possible anyway", "needs no answer", "something from an asteroid", "more come aboard than there are beds",
             "a birth while the clock runs", "a birth in a bed that was dark", "the garden after people stayed", "the garden takes less than it could, and leaves a bad gravity", "the garden, and its loads are taken already"]
          + [f"the garden takes {n}, and {m} of them stay" for n, m in [(n, 0) for n in range(1, GARDEN + 1)] + [(GARDEN, len(N.cures) - GARDEN)]],
    fit=["too few loads", "too few loads, and the sun is the reason", "enough loads because of the sun", "not on an asteroid", "no freighter for the sixth world",
         "no village or settlers where nothing kills", "no garden on a good world", "no garden where only gravity or air is bad", "a second time from under the pile", "only the one that you have just flown past"],
    people=["stay", "join your own", "join the ones who lived here", "the offer joins your own", "some live on an asteroid", "change their mind about the next world"],
    ask=[f"{kind}, {when}" for kind in N.sends for when in ("ready", "hurried")] + [f"after {x}, {when}" for x in ("your help", "the seed boxes") for when in ("ready", "hurried")]
        + ["hurried, and now it is struggling", "hurried, and now it is dead", "at its own stop", "a struggling one on the turn after you left it", "one turn too early", "on the turn on which it is ready",
           "ready in flight", "the black hole made it ready", "on the turn on which you helped", "strong again, but 1 crew sends what a struggling one sends", "while the offer needs no answer", "another colony before the offer has its answer",
           "it comes on the last turn"],
    wanted=["but only 1 crew lives there", "not with bad air", "only after the garden", "because the garden takes the first two of three"],
    help=[f"with {x}" for x in (*STORES, "a sealed container")] + ["at the stop where it lives", "one that has sent already", "one that nobody asked"],
    thanks=["container", "none, it had help", "none, struggling", "none, dead", "in the middle of a turn past the black hole", "on the last turn"],
    home=[*N.store.values(), "container", "after the steps of an offer", *[f"a flight of {n}" for n in (N.fastest, N.delay, N.offers["freighter"].yes["later"])], "on the turn you arrive",
          "it cannot get worse", "first it gets worse, then something arrives", "past the black hole", "in the middle of a turn past the black hole", "two turns outside, one after the other"]
         + [f"in a first campaign {x} stop {N.slowdown[0][0] - n}" for x, n in (("at", 1), ("in flight from", 1), ("at", 0))],  # just before messages slow down, and just then
    stored=[*range(1, N.stored + 1), "too much"],
    **{"class": [f"{n} lost at step {k}" for k, n in N.loss.items()] + ["children lost at the edge", "a radio school at the edge", "a radio school brings nobody back"],
       "Earth takes": [*N.sends, "from a ready one", "from one that you helped", "and the colony dies", "the first of two", "not from one that has sent already", "with good advice", "nothing is left",
                       "in a first campaign where messages have just slowed down"]},
    improve=[*N.better, "at a stop", "in flight", "without such a room", "lets a crew go", "a room works at once that had a new crew", "a new farm without a crew works at once"],
    works=[*N.better],
    **{"fast hands": ["an empty hex", "a hex with a room", "a room", "a change", "not without a workshop that works", "the workshop itself is changed"],
       "press": ["Earth and Earth", "Earth and a colony", "a colony and a colony"], "probes": ["bought at a world", "not without a telescope that works"],
       "maps": ["the rays are the only danger", "people are counted again", "too late for people who were asked or helped", "still there without the telescope", "not without a telescope that works"],
       "field lab": ["not without a lab that works", "two labs bring no more"], "advice": ["not for an offer", "not for a container"],
       "hall": ["a crew in a new job eats", "everybody eats when all homes are dark"]},
    seeds=["one that nobody asked", "one that has sent already", "just in time for the thanks", "not one that was hurried", "not without a lab that works", "not with a dark lab"],
    build=["the hull cannot grow any more", "an empty hex", "a hex with a room", "a room", "a change", "without its workshop", "a new room finds a crew", "a new room finds nobody", "a new room needs nobody", "a second lab",
           "loud next to homes", "homes next to two loud rooms", "a workshop makes its own change cheaper", "a new crew in the workshop makes nothing cheaper", "a dark workshop makes nothing cheaper"],
    crews=["to a new post", "off", "back to the old post", "the last one without work, whom a new farm did not need"],
    loss=[*[f"from a {x}" for x in CREWED], "the newest first", "the farm before a reactor", "the first of two alike", "a new crew where somebody starved"],
    knowledge=["with two labs"],
    dark=[*DARK, "a workshop, and the lab still learns", "a farm without a crew", "a room whose crew is new", "the newer of two, farm", "the newer of two, lab", "a farm makes food again on the next turn",
          "more is missing than rooms can go dark", "the first of two homes, and a birth hangs on it", "the newer of two homes, and a birth hangs on it"],
    hungry=["nobody dies", "a crew dies", "a room loses its crew", "a lab loses its crew before it has learned anything"],
    birth=["in time", "sooner", "the clock is past the nursery already", "a nursery that came late waits for a bed", "homes are full", "homes are dark", "the clock runs with 0 food"],
    hold=["loads lost", "container lost", "energy lost", "food lost", "the energy of an engine lost", "thrown away at a stop", "thrown away in flight", "a container is opened at a stop",
          "a container is opened in flight"] + [f"{n} of a load fit" for n in range(1, N.load + 1)],
    chance=[f"offer, {x}: {few}" for x in ("loads", "materials") for few in LACK] + ["offer, no free bed", "offer, nobody could stay aboard", "offer, the people here were asked or helped",
            "home, 2 left from here", "home, 1 left from here, and the press stands still", "home, 1 left from here, and the press is dark", "help, 2 left from here",
            "ask, answer the offer of this world first", "help, answer the offer of this world first"],  # for a refusal that needs a rare moment
    refused=[f"{word}, {x}" for word, xs in dict(
        build=["one building at a time", "nobody can build this", "there is a hex already", "a new hex must touch the hull", "the hull cannot grow any more", "the antenna stays",
               "it is one already", *[f"one {x} is enough" for x in SINGLE], *LACK],
        crew=["nobody works there", "it needs no crew any more", "one crew is enough", "there is nobody", "nobody is free"], load=["in flight", "so many are not here", "nothing of it fits"],
        improve=["you have it", "it needs level 2", "the other one is learned", *LACK], drop=["you do not have so much"], open=["you have none", "nothing of it fits"],
        leave=["on Earth", "in flight", "somebody has to stay aboard", "nobody can join this colony any more"], route=["in flight", "after the last world"],
        offer=["nobody offers anything", *[f"{x}: {few}" for x in ("loads", "materials") for few in LACK], "no free bed", "nobody could stay aboard", "the people here were asked or helped"],
        end=["answer the offer first", "answer the offer first, also if only No is possible", "pick the next world first"],
        ask=["no such colony", "answer the offer of this world first", "it is dead", "it has sent everything", "it has nothing to send yet", "it would come after the end of the run"],
        home=["on Earth", "in flight", "1 left from here", "2 left from here", "1 left from here, and the press stands still", "1 left from here, and the press is dark", "you have none", *LACK],
        help=["no such colony", "answer the offer of this world first", "it is dead", "it is strong", "it was hurried", "in flight", "1 left from here", "2 left from here", "you have none", *LACK],
    ).items() for x in xs],
    end=["the edge", "nobody is left in flight", "Earth takes nothing", "the field lab brings nothing"],
    stars=[f"{k} {n}" for k, limits in N.stars.items() for x in limits for n in (x - 1, x)],  # just too few for a star, and just enough
)


def near_misses(run, d):
    """Commands of every kind around what is allowed now."""
    hull, fits = sorted(run.hexes), -(-run.space() // N.load)
    ring = sorted({x for at in hull for x in around(at)} - set(hull))
    far = sorted({x for at in ring for x in around(at)} - {*hull, *ring})
    spot = lambda *where: "{},{}".format(*d.choice(d.choice(where)))
    lines = ["end", "route left", "leave 1", f"leave {run.crews}", "offer yes", "offer no", "home hold", "home container", f"open {d.choice(STORES)}"]
    lines += [f"improve {x}" for x in N.better]
    lines += [f"load {d.choice(STORES)} {n}" for n in (1, run.loads + 1, fits + 1)] + [f"drop {x} {run.have[x] + 1}" for x in STORES]
    lines += [f"crew {spot(hull)} {on}" for on in ("on", "on", "on", "off")] + [f"crew {q},{r} off" for q, r in run.lost] + [f"build {spot(ring)} hull"]
    lines += [f"build {spot(hull, hull, ring, far)} {d.choice((*ROOMS, 'hull', 'antenna'))}" for _ in range(8)]
    return lines + [x for i in range(1, len(run.colonies) + 2) for x in (f"ask {i}", f"help {i} container", f"help {i} {d.choice(STORES)}")]


def refuse(run, seen, each=3):
    """Writes some commands into a finished run that the rules refuse, first the reasons that came up least. The game has to refuse them too.
    Each is refused for exactly one reason. With two, the game could forget one of them and nobody would notice.
    An end of the turn is written down only here, with its "!". On the last turn the run is over, and there is nothing to write."""
    again, d = Run(run.seed, run.start, run.ship, run.wish), random.Random(f"refused-{run.seed}")

    def found(i):
        """What is refused before command i, and why."""
        tries = [(i, x, again.check(x)[0]) for x in near_misses(again, d)]
        return [(i, x, f"refused: {x.split()[0]}, {why[0]}") for i, x, why in tries if len(why) == 1]
    for turn in run.turns[:-1]:
        lines, every, chosen = turn["commands"], [], []
        for i, line in enumerate([*lines, "end"]):
            every += found(i)
            again.do(line)
        for _ in range(each):
            some = [x for x in every if x not in chosen]
            if some:
                chosen.append(min(d.sample(some, len(some)), key=lambda x: seen[x[2]]))
                seen[chosen[-1][2]] += 1
        for i, line, _ in sorted(chosen, reverse=True):
            lines.insert(i, "!" + line)
    return run


def attempt(job):
    """What one run would cover."""
    i, seed, start, plan = job
    return i, seed, +play(seed, start, plan).seen


def record(count, path, tries=240):
    """Every start about equally often, half of the runs sensible, and the last ones for a strange wish.
    For each place it tries many runs, and takes the ones that cover most together, everything twice if it can."""
    want, places = [f"{group}: {x}" for group, xs in COVER.items() for x in xs], []
    for i in range(count):
        block, n = divmod(i, len(STARTS))
        places.append((STARTS[n], None if (block + n) % 2 else list(PLANS)[(n // 2 + block) % len(PLANS)]))
    places[len(places) - len(SPECIAL):] = [(start, plan) for plan, (_, start) in SPECIAL.items()]
    with ProcessPoolExecutor(4) as pool:
        tried = list(pool.map(attempt, [(i, seed, *place) for i, place in enumerate(places) for seed in range(i, count * tries, count)], chunksize=50))
    covers = [[(seed, {x for x in want if run[x]}) for j, seed, run in tried if j == i] for i in range(count)]
    often = Counter(x for some in covers for _, run in some for x in run)
    misses = lambda chosen: sorted(set(often) - set().union(*(run for _, run in chosen)))

    def improve(chosen, fixed=None):
        """Each place takes the run that adds most to the others: what is nowhere yet, and a little for what is there only once."""
        before = None
        while chosen != before:
            before = chosen[:]
            for i, some in enumerate(covers):
                others = Counter(x for j, (_, run) in enumerate(chosen) if j != i for x in run)
                worth = {x: (1 + 1 / often[x]) * (1 if not others[x] else .1 * (others[x] == 1)) for x in often}
                if i != fixed:
                    chosen[i] = max(some, key=lambda t: (sum(worth[x] for x in t[1]), t[0] == chosen[i][0]))
        return chosen
    chosen = improve([max(some, key=lambda t: sum(1 / often[x] for x in t[1])) for some in covers])
    for x in misses(chosen):  # what is still nowhere gets a place, and the others move
        for i, t in [(i, t) for i, some in enumerate(covers) for t in some if x in t[1]][:5]:
            other = improve([*chosen[:i], t, *chosen[i + 1:]], i)
            if len(misses(other)) < len(misses(chosen)):
                chosen = other
                break
    chosen = [seed for seed, _ in chosen]
    seen = sum((run for i, seed, run in tried if chosen[i] == seed), Counter("start: " + " ".join(start) for start, _ in places))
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
    return [x for pair in run.result().values() for x in pair] + [run.hungry, len(run.learned), 100 * (run.over == "empty")]


def tables(games, first):
    plans, seeds = (*PLANS, None), range(first, first + games)
    with ProcessPoolExecutor(4) as pool:
        out = list(pool.map(work, [(seed, plan) for plan in plans for seed in seeds], chunksize=50))
    each = {plan: out[i * games:(i + 1) * games] for i, plan in enumerate(plans)}
    print(f"{games} runs of each player, all starts equally often\n\n{'':10}{'children':>9}{'stars':>7}{'points':>8}{'stars':>7}{'crews':>7}{'stars':>7}{'all stars':>11}{'improvements':>14}{'hungry turns':>14}{'lost ships':>12}")
    for plan, runs in each.items():
        a, b, c, d, e, f, hungry, better, lost = (mean(x) for x in zip(*runs))
        print(f"{plan or 'random':10}{a:9.1f}{b:7.1f}{c:8.1f}{d:7.1f}{e:7.1f}{f:7.1f}{b + d + f:11.1f}{better:14.1f}{hungry:14.1f}{lost:11.0f}%")
    print(f"\nAll stars in each start\n\n{'':22}" + "".join(f"{plan or 'random':>10}" for plan in plans))
    for i, start in enumerate(STARTS):
        mine = [[sum(x[1:6:2]) for seed, x in zip(seeds, runs) if seed % len(STARTS) == i] for runs in each.values()]
        print(f"{' '.join(start):22}" + "".join(f"{mean(x):10.1f}" for x in mine))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--record"] and len(args) == 3:
        record(int(args[1]), args[2])
    elif all(x in ("--games", "--from") for x in args[::2]) and len(args) % 2 == 0:
        given = dict(zip(args[::2], map(int, args[1::2])))
        tables(given.get("--games", 480), given.get("--from", 0))
    else:
        raise SystemExit(__doc__)
