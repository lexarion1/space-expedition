#!/usr/bin/env python3
"""Was the race of stage 2 a game on its own? The Near zone with two or three orders and one rival, and almost nothing else.
Since 2026-12-26 stage 2 has other rules, and need.py plays those.

    python3 -I _tools/near_zone.py --turns 30 --delay 2     runs of 30 turns with the full delay, 1 minute
    python3 -I _tools/near_zone.py                          until every order is decided, also without delay, 2 minutes
    python3 -I _tools/near_zone.py --only then              only the orders with this word in their name
    python3 -I _tools/near_zone.py --try load=6             try a number without editing the design
    python3 -I _tools/near_zone.py --games 400 --from 90000 more games, other dice (default 150, from 0)
    python3 -I _tools/near_zone.py --built --turns 30 --only then   with the rules that stage 2 was built with
    python3 -I _tools/near_zone.py --record 60 FILE         write runs turn by turn, so that the game can replay them

--built starts with a third reactor, asks for more hexes, gives Ostara its habits of stage 2, lets nobody settle at the first stop, closes the lab, darkens homes before farms, counts hungry turns over the whole run and the bonus from turn 1, and every world makes an offer: see builds/02_near-zone/rules-race.md. The tables always have the known ship. --record also plays the other ships and the order "Settle a heavy world".

It plays campaign.py without satellites, tech, trust and crises, because stage 2 has none of them. Colonies are left
out too, except where a table tries the order "Found a colony": then 3 crews stay behind, and nobody calls or writes.
Numbers come from the design, as in campaign.py. What was learned is in research/near-zone-check.md.
This is not the game's code. Standard library only.
"""
import itertools
import json
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).resolve().parent))
from campaign import BASE, Game, numbers, os  # noqa: E402


BUILT = (Path(__file__).resolve().parent.parent / "builds/02_near-zone/rules-race.md").read_text(encoding="utf-8")
BUILT_HULL = tuple(map(int, re.search(r'^\| "Build big" asks for \| (\d+), (\d+) or (\d+)', BUILT, re.M).groups()))


def built_numbers():
    """What stage 2 does with other numbers than the design."""
    return {name: int(re.search(rf"^\| {label} \| (\d+)", BUILT, re.M)[1]) for name, label in
            (("hex_ostara", "Ostara gains a hull hex every"), ("rival_keeps", "Ostara keeps aboard at least"))}


HEX_SOON = int(re.search(r'^\| While "Build big" is open for Ostara, every \| (\d+)', BUILT, re.M)[1])
HEAVY = tuple(map(int, re.search(r'^\| "Settle a heavy world" asks for \| (\d+), (\d+) or (\d+)', BUILT, re.M).groups()))
WORLDLY = ("colony", "heavy")  # the orders for which you leave people on a world


def ships():
    """What each ship has more or less than the known one, from the table in the rules."""
    out = {}
    for name in ("known", "long", "full"):
        crews, food, hull = [x.strip() for x in re.search(rf"^\| {name} \|(.*)\|$", BUILT, re.M | re.I)[1].split("|")]
        out[name] = dict(crews=int(crews) if crews.isdigit() else None, food=int(food) if food.isdigit() else None, hex="one more empty hex" in hull, telescope="no telescope" not in hull)
    return out


SHIPS = ships()
NAMES = {"Found a colony": "colony", "Build big": "build", "Grow": "grow", "Settle a heavy world": "heavy"}
STARTS = [(ship.strip().lower(), (NAMES[a], NAMES[b], NAMES[c]))  # which ship goes with which orders. The last order comes later
          for a, b, c, list_ in re.findall(r'^\| "([^"]+)" and "([^"]+)" \| "([^"]+)" \| ([^|]+) \|$', BUILT, re.M) for ship in list_.split(",")]

PAIRS = {  # the two orders, and how many crews "Grow" asks for before the first grade
    "Grow + Build big, as in the roadmap": (("grow", "build"), 11),
    "Grow from 1,100 + Build big": (("grow", "build"), 10),
    "Found a colony + Build big": (("colony", "build"), 11),
    "Found a colony + Grow": (("colony", "grow"), 11),
    "Colony + Build big, then Grow": (("colony", "build", "grow"), 11),  # the third comes with the first claim, as in the design
}
# Habits: what gets materials first (life: farms and reactors, or the order), which order, and how big a leak it accepts.
# Every plan is played with the habits that suit it best, or a clumsy player would make a good plan look bad.
HABITS = [dict(lead=a, first=b, leak=c) for a in ("life", "goal") for b in (0, 1) for c in (3, 6)]
STOPS = 9  # more than the Near zone has, to see how long a run would need


# The offers of the worlds, from the table in the rules: every number of a row, in the order in which it stands there.
OFFERS = {name: list(map(int, re.findall(r"\d+", re.search(rf"^\| {label} \|(.*)$", BUILT, re.M)[1]))) for name, label in dict(
    freighter="The broken ship", sleepers="The sleepers", bet="The bet", mine="The mine", valley="The quiet valley", village="The hungry village", settlers="The stranded settlers").items()}
NEEDS_LOADS = dict(valley=OFFERS["valley"][1], village=OFFERS["village"][1])
UNTIL = {name: OFFERS[name][-1] for name in ("sleepers", "valley", "settlers")}
FAR = tuple(map(int, re.search(r"A missing hex counts (\d+), a missing crew (\d+), a missing colony (\d+)", BUILT).groups()))


class Near(Game):
    """Chapter 1, cut down to stage 2. plan: lowest grade for each of the two orders. lead, first, leak: see HABITS."""

    def __init__(self, seed, plan, n, rival="Ostara", pair="Grow + Build big, as in the roadmap", lead="life", first=0, leak=3, last=0, built=False, rules=None, log=None, turned=0, start=None):
        self.turned = turned  # 1: the second and the third order change places
        self.pair, self.grow_from = (start[1], 11) if start else PAIRS[pair]  # start: a ship and its three orders, from STARTS
        self.ship = start[0] if start else "known"
        self.plan, self.rival, self.first, self.lead = dict(zip(self.pair, plan)), rival, self.pair[first], lead
        self.last = last  # the last turn of a run. 0: play on until everything is decided
        self.as_built, self.tape = built, None
        style = {**BASE, "sats": 0, "shield": 0, "refuse": 0, "force": 0, "focus": "auto", "greed": 0, "leak": leak, "research": ()}
        super().__init__(seed, style, n, {"crises": "ship", **(rules or {})}, log)
        if built:  # the closed lab still fills its hex, but needs no crew and no energy, like a cannon in peace
            self.built.update(lab=0, cannon=1, reactor=self.built["reactor"] + 1)
            self.homes_first = self.answers_well = True
            mine = SHIPS[self.ship]
            self.hull += mine["hex"]
            self.crews = mine["crews"] or self.crews
            self.have["food"] = mine["food"] or self.have["food"]
            self.built["telescope"] *= mine["telescope"]

    def path(self, r):
        path, t = [], 1
        for _ in range(STOPS):
            path.append((t, 0))
            t += r.randint(self.n.jump_min, self.n.jump_max)
            if self.last and t > self.last:
                return path, self.last + 1
        return path, t

    def map_ch1(self):
        super().map_ch1()
        self.rivals = [r for r in self.rivals if r.name == self.rival]
        self.rivals[0].heard = {}
        self.rivals[0].work = Fraction(0)  # how much of its next hex is done
        self.rival_starts = min(self.rivals[0].stops)
        if self.as_built:
            del self.rivals[0].stops[self.rival_starts]  # it claims nothing at its first stop
        self.kinds, self.orders, self.events = [self.pair[0], *self.pair[1:][::-1 if self.turned else 1]], [], []
        self.pile = list(OFFERS) if self.as_built else []
        random.Random(f"{self.whims}-offers").shuffle(self.pile)
        self.ahead, self.bet, self.gifts, self.eaten = [None, None], None, 0, 0
        self.send_order(-1)
        self.send_order(-1)

    # ---------------------------------------------------------------- offers, only as built
    def bet_on(self, i):
        """The order that Captain Oss would bet on now: nobody has claimed it as far as you and he know, and you are closest to it."""
        t, wait, best = self.t, max(1, self.delay()), None
        for o in self.orders:
            if o.heard is None or o.mine is not None or o.blind or o.known or o.result_known or any(a - self.n.delay_off <= t - wait for a, _, _ in o.claims):
                continue
            if o.kind == "colony":
                far = 0 if i and self.unfixed(self.pairs[i][self.route]) <= 2 else FAR[2]
            elif o.kind == "heavy":
                far = 0 if i and self.pairs[i][self.route][4] else FAR[2]
            else:
                far = FAR[0] * (BUILT_HULL[0] - self.hull) if o.kind == "build" else FAR[1] * (self.grow_from + 1 - self.crews)
                if far <= 0 and t + wait <= (self.last or 999):
                    far = -1  # it could be claimed now
            far = 0 if far == -1 else max(1, far)
            if best is None or far < best[0]:
                best = far, o.kind
        return best and best[1]

    def closed(self):
        """Every order is claimed by you, decided, or too late for you, as far as you know."""
        late = lambda o: self.t + max(1, self.delay()) > min(self.last or 999, o.known_end or 999)
        return len(self.orders) == len(self.pair) and all(o.heard is not None and (o.mine is not None or o.result_known or late(o)) for o in self.orders)

    def land(self, i):
        """The offer of this world, and what the two next worlds offer."""
        offer, passed = (self.ahead[self.route], self.ahead[1 - self.route]) if i else (None, None)
        if passed:
            self.pile.append(passed)
        names, turn = self.bet_on(i), self.stops[i + 1][0] if i + 1 < len(self.stops) else None
        self.ahead = [None, None]
        if turn and turn < (self.last or 999) and not self.closed():
            for side, w in enumerate(self.pairs[i + 1]):
                loads = self.n.loads + sum(w) * self.n.flaw_loads
                for x in self.pile:
                    if turn <= UNTIL.get(x, 999) and loads >= NEEDS_LOADS.get(x, 0) and (x != "bet" or names):
                        self.ahead[side] = x
                        self.pile.remove(x)
                        break
        return offer, names

    def takes(self, offer, names):
        """One short rule for each offer: see research/world-offers-check.md."""
        order = {o.kind: o for o in self.orders}
        done = lambda k: k not in order or order[k].mine is not None or order[k].result_known
        missing = 99 if done("grow") or self.crews >= self.grow_from + 3 else max(1, self.grow_from + 1 - self.crews)
        free = self.beds() - self.crews
        return dict(freighter=free > 0 and missing <= 4, sleepers=missing <= 2, bet=self.t <= 9 or bool(names) and self.my_grade(order[names]) > 0, mine=free <= 4,
                    valley=self.hull > 15, village="build" in order and order["build"].blind > 0 or self.t > 21, settlers=not done("colony") or self.t > 20)[offer]

    def open_box(self):
        self.store(min(self.have, key=self.have.get), self.n.box)

    def gift(self, containers):
        self.gifts += containers
        for _ in range(containers):
            self.open_box()

    def answer(self, i, offer, names):
        """Yes, no, or None if this offer cannot be taken here."""
        loads = self.n.loads + sum(self.pairs[i][self.route]) * self.n.flaw_loads
        if not offer or offer == "bet" and not names or offer == "valley" and self.crews >= self.beds() or loads < NEEDS_LOADS.get(offer, 0):
            return None
        yes, k, ostara = self.takes(offer, names), OFFERS[offer], self.rivals[0]
        if not yes:
            if offer == "freighter":
                self.gift(k[1])
            return "no"
        if offer in ("freighter", "sleepers", "valley"):
            self.crews += k[0]
        if offer in ("sleepers", "settlers"):
            ostara.crews = max(ostara.crews, min(self.n.cap_ostara, ostara.crews + k[1]))
        if offer == "bet":
            self.bet = names
        if offer == "mine":
            self.crews -= k[1]
        self.eaten = NEEDS_LOADS.get(offer, 0)
        if offer == "valley":
            self.stops = [(t + k[2] * (j > i), z) for j, (t, z) in enumerate(self.stops)]
            self.stops = [s for s in self.stops if not self.last or s[0] <= self.last]
            self.stop_at = {t: j for j, (t, _) in enumerate(self.stops)}
            if self.last and (i + 1 >= len(self.stops) or self.stops[i + 1][0] >= self.last):
                self.ahead = [None, None]  # nobody acts on the last turn
        if offer == "village":
            self.grow -= k[2]
        if offer in ("mine", "village", "settlers"):
            self.gift(k[0])
        return "yes"

    def fill(self, must, nice, loads, new=False):
        super().fill(must, nice, loads - self.eaten, new)

    def lowest(self, kind):
        """The lowest grade it sends. After a bet only speed counts for that order."""
        return 1 if self.bet == kind else self.plan[kind]

    def choose_route(self, i, meteors):
        likes = [bool(x) and self.takes(x, None) for x in self.ahead]
        settled = all(o.mine is not None or o.result_known for o in self.orders if o.kind in WORLDLY)
        usual = super().choose_route(i, meteors)  # it throws its dice in any case
        return likes.index(True) if settled and likes[0] != likes[1] else usual

    def send_order(self, t):
        if len(self.orders) < len(self.pair):
            super().send_order(t)

    def delay(self):
        if not self.as_built or self.rules["novice"] == "no":
            return super().delay()
        reached = sum(t <= self.t for t, _ in self.stops)  # a first campaign: fast, slower from one stop on, slow from the next
        return 0 if reached < self.n.first_far else self.n.delay_on if reached == self.n.first_far else self.n.delay_off

    def year(self):
        if self.as_built:
            self.short = self.st["hungry"]  # hungry turns count over the whole run, not in a row
        born = super().year()
        self.dark_homes = 0
        return born

    def cradle_acts(self):
        if self.as_built:  # on the same turn yours is first
            for o in self.orders:
                o.claims.sort(key=lambda c: (c[0], c[1] != "you"))
        super().cradle_acts()

    def hull_grade(self, hull):
        return sum(hull >= x for x in BUILT_HULL)

    def trust(self, mood=0, cradle=0):
        pass

    def people_for(self, i, w):
        if self.as_built and i == 0:
            return 0, [], 0
        best = 0, [], 0
        for o in self.open_orders():
            for people in dict(colony=(3,), heavy=HEAVY).get(o.kind, ()):
                grade, stay = self.my_grade(o, w, people), 6 if o.kind == "colony" else 5
                if self.crews - people >= stay and self.wants(o, grade) and 4 * grade > best[2]:
                    best = people, [o], 4 * grade
        return best  # one colony never counts for two orders

    def my_grade(self, o, world=None, people=0):
        if o.kind == "build" and self.as_built:
            return self.hull_grade(self.hull)
        if o.kind == "heavy" and self.as_built:
            return sum(people >= x for x in HEAVY) if world and world[4] else 0
        return max(0, min(3, self.crews - self.grow_from)) if o.kind == "grow" else super().my_grade(o, world, people)

    def rival_grade(self, r, o, zone, worlds, at):
        if o.kind in WORLDLY and self.as_built:  # it has no tech, and only bad air is no flaw for its people
            spare = r.crews - self.n.rival_keeps
            if o.kind == "heavy":
                return sum(spare >= x for x in HEAVY) if any(w[4] for w in worlds) else 0
            return max(max(0, 3 - sum(w[1:])) for w in worlds) if spare >= 3 else 0
        if o.kind == "build" and self.as_built:
            return self.hull_grade(r.hull)
        return max(0, min(3, r.crews - self.grow_from)) if o.kind == "grow" else super().rival_grade(r, o, zone, worlds, at)

    def rival_builds(self, r):
        if not self.as_built:
            return super().rival_builds(r)
        t, build = self.t, next((o for o in self.orders if o.kind == "build"), None)
        eager = build and r.heard[build.i]["at"] <= t and build.i not in r.claimed and not (build.decided is not None and t >= build.decided + self.n.delay_off)
        r.work += Fraction(1, HEX_SOON if eager else self.n.hex_ostara)
        done = r.work >= 1
        r.work -= done
        return done

    def rival_leaves(self, o, grade):
        return HEAVY[grade - 1] if o.kind == "heavy" and self.as_built else super().rival_leaves(o, grade)

    def news(self, kind, x):
        if kind != "call":
            super().news(kind, x)
        if kind == "first" and self.bet == x.kind:
            for _ in range(OFFERS["bet"][0]):
                self.store(min(self.have, key=self.have.get), self.n.box)

    def crisis_ahead(self, i):
        if i + 1 < len(self.stops):
            self.route = self.choose_route(i + 1, [False, False])

    def letter(self):
        return False

    def defend(self):
        pass

    def wants(self, o, grade):
        if not grade:
            return False
        if o.blind:  # a rival was first: only a better claim helps, and his grade is unknown
            return grade > 1 or self.t + self.delay() >= o.known_end
        return grade >= self.lowest(o.kind)

    def stop(self, i):
        self.eaten, self.said = 0, None
        if self.as_built:
            self.said = self.answer(i, *self.land(i))
        super().stop(i)
        hungry_for = [o for o in self.open_orders() if o.kind == "grow" and self.crews < self.grow_from + self.lowest("grow") or o.kind == "heavy" and self.crews < HEAVY[self.lowest("heavy") - 1] + 5]
        self.focus = "grow" if hungry_for else "build"

    def wish_list(self):
        ship, size = self.planned()
        job, out = self.staff(ship, size), []
        leak = min(job["food"], 0) + min(job["energy"], 0)
        life = "farm" if job["food"] <= job["energy"] else "reactor"
        if job["idle"] and leak < -self.s.leak:
            out.append(life)
        goals = []
        for o in self.open_orders():
            goal = max(self.lowest(o.kind), 2 if o.blind else 1)
            if o.kind == "build" and size < (BUILT_HULL[goal - 1] if self.as_built else 13 + goal):
                goals.append("hex")
            if o.kind == "grow" and self.grow_from + goal > ship["homes"] * self.n.room or o.kind == "heavy" and HEAVY[goal - 1] + 5 > ship["homes"] * self.n.room:
                goals.append("homes")
        goals.sort(key=lambda g: (g == "homes") != (self.first == "grow") if "grow" in self.pair else 0)
        starving = self.have["food"] + 2 * min(0, job["food"]) < 0 or self.have["energy"] + 2 * min(0, job["energy"]) < 0
        out = out + goals if self.lead == "life" or starving else goals + out
        if job["idle"] and leak < 0:
            out.append(life)
        return list(dict.fromkeys(out)), ship, size, job

    def run(self):
        self.chapter1()
        out = dict(lost=bool(self.lost), hungry=self.st["hungry"], crews=self.crews, hull=self.hull, prize=self.gifts, known=0, late=0, choice=self.st["now_or_wait"])
        for o in self.orders:
            here = [c for c in o.claims if c[0] <= self.last]
            if self.last and o.decided is None and here:  # the run is over: the best claim that has reached Cradle wins
                _, o.winner, o.grade = max(here, key=lambda c: (c[2], -c[0], c[1] == "you"))
                o.decided = self.last
            mine = o.winner == "you"
            first = getattr(o, "first_by", None) == "you"
            opened = max(1, o.sent) if self.as_built else o.sent
            bonus = (1 + (min(self.n.rise_max, (o.first - opened) // self.n.rise) if o.sent_as and o.sent_as > 1 else 0)) if first else 0
            out[o.kind] = (o.grade if mine else 0) + bonus  # an order may still be undecided at the end
            out[o.kind + "_won"], out[o.kind + "_first"] = mine, first
            out[o.kind + "_rival"] = next((a for a, w, _ in o.claims if w != "you"), None)
            out[o.kind + "_rival_grade"] = next((g for _, w, g in o.claims if w != "you"), 0)
            out[o.kind + "_mine"] = next((a - max(1, self.delay()) for a, w, _ in o.claims if w == "you"), None)
            out["prize"] += out[o.kind]
            out["known"] = max(out["known"], (o.decided if o.decided is not None else self.end) + self.delay())
            sent, heard = out[o.kind + "_mine"], out[o.kind + "_rival"]
            if self.bet == o.kind and getattr(o, "first_by", None):
                out["prize"] += OFFERS["bet"][0] * (1 if first else -1)
            out["late"] += heard is not None and (sent is None or sent >= heard + self.delay())  # his news came before your claim
        return out


class Recorder(Near):
    """The same player, and every turn written down: what it did, and what the ship had afterwards."""

    def chapter1(self):
        self.tape = []
        super().chapter1()

    def turn(self):
        if not self.tape or self.tape[-1]["t"] != self.t:
            self.tape.append(dict(t=self.t, offer=None, open=[], drop={}, load=[], leave=0, claim=[], build=[]))
        return self.tape[-1]

    def news(self, kind, x):
        if kind in ("first", "result"):  # containers are opened at once, into the smallest store
            real, self.store = self.store, lambda what, n: (self.turn()["open"].append(what), type(self).store(self, what, n))[1]
            super().news(kind, x)
            self.store = real
        else:
            super().news(kind, x)

    def fill(self, must, nice, loads, new=False):
        old = dict(self.have)
        real, self.store = self.store, lambda what, n: (self.turn()["load"].append(what), type(self).store(self, what, n))[1]
        super().fill(must, nice, loads, new)
        self.store = real
        self.turn()["drop"] = {k: max(0, round(old[k] - (nice[k] + self.n.load))) for k in must if old[k] - nice[k] - self.n.load > 0}

    def claim(self, o, grade):
        self.turn()["claim"].append(o.kind)
        super().claim(o, grade)

    def stop(self, i):
        self.turn()
        super().stop(i)
        self.turn().update(leave=self.boarded - self.crews, focus=self.focus, offer=self.said)

    def answer(self, i, offer, names):
        self.turn()["ahead"] = self.ahead[:]
        said = super().answer(i, offer, names)
        self.boarded = self.crews
        return said

    def open_box(self):
        self.turn()["open"].append(min(self.have, key=self.have.get))
        super().open_box()

    def start(self, what, cost, adds, frm=None):
        self.turn()["build"].append([what, cost, adds])
        super().start(what, cost, adds, frm)

    def year(self):
        use = self.staff()
        born = super().year()
        self.turn().update(crews_at={k: use[k] for k in ("farm", "reactor", "workshop")}, have=dict(self.have), crews=self.crews, hull=self.hull,
                           route=None, short=self.short, rival=[self.rivals[0].crews, self.rivals[0].hull])
        return born

    def crisis_ahead(self, i):
        super().crisis_ahead(i)
        self.turn()["route"] = self.route if i + 1 < len(self.stops) else None


def record(count, path):
    """Runs of the best plans, for game/test/replay.test.ts."""
    n, runs, plans = numbers(**built_numbers()), [], ((1, 2, 2), (2, 3, 1), (3, 2, 2), (1, 1, 1), (2, 2, 2), (1, 3, 3))
    for seed in range(count):
        novice = seed % 3 == 2  # a first campaign has the known ship and no heavy world. The others play every start in turn
        g = Recorder(seed, plans[seed % len(plans)], n, pair="Colony + Build big, then Grow", last=30, built=True, **HABITS[seed % len(HABITS)],
                     **dict(rules=dict(novice="yes"), turned=seed // 6 % 2) if novice else dict(start=STARTS[(seed - seed // 3) % len(STARTS)]))
        g.pairs, g.stops = g.pairs[:len(g.stops)], g.stops
        rival, setup = g.rivals[0], dict(ship=g.ship, orders=g.kinds[:], stops=[t for t, _ in g.stops], worlds=g.pairs, offers=g.pile[:])
        setup["rival"] = dict(stops=[dict(turn=g.rival_starts, worlds=[])] + [dict(turn=t, worlds=w) for t, (_, w) in sorted(rival.stops.items()) if t <= 30],
                              patience=[g.patience(rival, type("O", (), dict(i=i))) for i in range(3)])
        out = g.run()
        runs.append(dict(seed=seed, start="first" if novice else "full", setup=setup, turns=g.tape, lost=out["lost"], prize=out["prize"],
                         orders={o.kind: dict(first=getattr(o, "first_by", None), winner=o.winner, grade=getattr(o, "grade", 0),
                                              claims=[[a, w, q] for a, w, q in o.claims]) for o in g.orders}))
    Path(path).write_text("[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in runs) + "\n]\n", encoding="utf-8")
    print(f"{count} runs in {path}")


def work(job):
    seeds, kw, changes = job
    kw = dict(kw)
    n = numbers(**{**(built_numbers() if kw.get("built") else {}), **changes})
    plan = kw.pop("plan")
    return [Near(s, plan, n, **kw).run() for s in seeds]


def play(pool, rows, opt):
    """rows: list of (label, keywords for Near, number changes). Same seeds in every row."""
    seeds = range(opt["first"], opt["first"] + opt["games"])
    jobs = [(seeds, {**kw, "last": opt["turns"], "built": opt["built"]}, {**ch, **opt["changes"]}) for _, kw, ch in rows]
    return list(pool.map(work, jobs))


def with_habits(pool, rows, opt):
    """Give every row the habits that earn most in 100 other games, then play it."""
    look = {**opt, "first": opt["first"] + 500000, "games": 100}
    tries = play(pool, [("", {**kw, **h}, ch) for _, kw, ch in rows for h in HABITS], look)
    best = []
    for i, (label, kw, ch) in enumerate(rows):
        part = tries[i * len(HABITS):(i + 1) * len(HABITS)]
        k = max(range(len(HABITS)), key=lambda j: mean(x["prize"] for x in part[j]))
        best.append((label, {**kw, **HABITS[k]}, ch))
    return play(pool, best, opt)


def best_plan(results):
    means = [mean(x["prize"] for x in r) for r in results]
    k = max(range(len(means)), key=means.__getitem__)
    luck = mean(max(r[i]["prize"] for r in results) for i in range(len(results[0])))
    return means, k, luck


def pairs(pool, opt):
    print("\nPAIRS: is waiting a choice? What a run earns if you never send less than this grade, in % of the best plan.")
    print("One 100% and two low numbers: the answer is obvious. News first: orders where you read of his claim before you sent yours\n")
    for pair, (kinds, _) in PAIRS.items():
        combos = list(itertools.product((1, 2, 3), repeat=len(kinds)))
        setups = list(itertools.product(("Ostara", "Quorum"), opt["delays"]))
        rows = [("", dict(plan=p, rival=r, pair=pair, rules={} if d else dict(novice="yes")), {} if d else dict(first_far=99))
                for r, d in setups for p in combos]
        res = with_habits(pool, rows, opt)
        print(f"  {pair}\n    {'rival':<8}{'delay':>5} |" + "|".join(f"{k + ': valid':>14}{'good':>6}{'perfect':>8} " for k in kinds) + "| best  hindsight  news first  all known  hungry  lost %")
        for i, (r, d) in enumerate(setups):
            part = res[i * len(combos):(i + 1) * len(combos)]
            means, k, luck = best_plan(part)
            cells = [[100 * max(m for m, p in zip(means, combos) if p[j] == g) / means[k] for g in (1, 2, 3)] for j in range(len(kinds))]
            print(f"    {r:<8}{d:>5} |" + "|".join(f"{c[0]:13.0f}%{c[1]:5.0f}%{c[2]:7.0f}% " for c in cells)
                  + f"|{means[k]:5.2f}{luck:11.2f}{mean(x['late'] for x in part[k]):12.2f}{mean(x['known'] for x in part[k]):11.0f}"
                  + f"{mean(x['hungry'] for x in part[k]):8.1f}{100 * mean(x['lost'] for x in part[k]):8.0f}", flush=True)


def main():
    args, opt = sys.argv[1:], dict(games=150, first=0, changes={}, turns=0, built=False, delays=(2, 0), workers=max(1, min(8, (os.cpu_count() or 2) * 2 // 3)))
    while args:
        a = args.pop(0)
        if a == "--games":
            opt["games"] = int(args.pop(0))
        elif a == "--from":
            opt["first"] = int(args.pop(0))
        elif a == "--try":
            while args and "=" in args[0]:
                k, v = args.pop(0).split("=")
                opt["changes"][k] = float(v) if "." in v else int(v)
        elif a in ("--turns", "--workers"):
            opt[a[2:]] = int(args.pop(0))
        elif a == "--delay":
            opt["delays"] = (int(args.pop(0)),)
        elif a == "--built":
            opt["built"] = True
        elif a == "--record":
            return record(int(args.pop(0)), args.pop(0))
        elif a == "--only":
            word = args.pop(0)
            for name in [x for x in PAIRS if word not in x]:
                del PAIRS[name]
        else:
            sys.exit(__doc__)
    with ProcessPoolExecutor(opt["workers"]) as pool:
        pairs(pool, opt)


if __name__ == "__main__":
    main()
