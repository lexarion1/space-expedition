#!/usr/bin/env python3
"""Play whole campaigns without graphics: Chapter 1 with rivals and late news, then the war on a hex map.

    python3 -I _tools/campaign.py                              every play style, with the design as written
    python3 -I _tools/campaign.py --try cradle_str=60 next=decided  try numbers or rules without editing the design
    python3 -I _tools/campaign.py --games 400 --from 5000      more games, or other dice (default 200, from 0)
    python3 -I _tools/campaign.py --log Steady 7               read one campaign turn by turn
    python3 -I _tools/campaign.py --names                      every number and rule that --try accepts

Design numbers are read from the design files named in TABLES and TEXT. A row or sentence that is renamed stops
the run and is named. What the design does not say is a guess, and every guess is in ASSUMED or in PACE.
What was learned with it is in research/campaign-simulation.md, the tables there come from campaign_tables.py, and
CONTEXT.md in this folder says how to add a rule. This is not the game's code. Standard library only.
"""
import math
import os
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean
from types import SimpleNamespace

TABLES = dict(  # name: (file, first cell of the row, which number in the second cell)
    module=("economy", "Any module"), sat_price=("economy", "Satellite"), repair=("economy", "Repair one broken hex"),
    loads=("economy", "Loads at a stop"), flaw_loads=("economy", "Loads for each flaw"), load=("economy", "One load"),
    mine=("economy", "Mine"), box=("economy", "One sealed container"), force=("economy", "Force one open"),
    call=("economy", "First colony call"), call_step=("economy", "Each later call"), better_farm=("economy", "Better farms"),
    probe=("economy", "Probe a planet"), tech_price=("economy", "Tech level"), hunger_turn=("economy", "Hunger kills", 1),
    food0=("economy", "Food at launch"), energy0=("economy", "Energy at launch"), mats0=("economy", "Materials at launch"),
    t_module=("economy", "Build or change a module"), t_hex=("economy", "Add a hull hex"), t_sat=("economy", "Build a satellite"),
    t_squad=("economy", "Raise a squadron"), t_repair=("economy", "Repair broken hexes"), change=("economy", "Change a module"),
    cannon_energy=("economy", "Cannon in use"), bay_price=("economy", "Squadron from a drone bay"),
    bay_max=("economy", "Squadrons from the drone bay"), bay_step=("economy", "Each later one from the drone bay"),
    salvage=("economy", "Salvage"), convoy_load=("economy", "Convoy"), convoy=("economy", "Convoy", 1), letters=("economy", "Good letters"),
    defend=("economy", "Defend a claim"), defend_step=("economy", "Each later defence"),
    first_win=("trust", "The first enemy unit you destroy in each zone"),
    neutral=("economy", "Neutral colony"), gift=("economy", "Colony that joined you"),
    room=("city-ship", "Homes"), farm=("city-ship", "Farm"), reactor=("city-ship", "Reactor"), shop=("city-ship", "Workshop"),
    lab=("city-ship", "Lab"), hull0=("city-ship", "Hull at launch"), crews0=("city-ship", "Crews at launch"),
    birth=("city-ship", "New crew"), engine=("city-ship", "Engines", 1), hold=("city-ship", "Hold"),
    card_build=("focus-cards", "Build"), card_grow=("focus-cards", "Grow"),
    jump_min=("star-map", "Jump"), jump_max=("star-map", "Jump", 1), void=("star-map", "Void"),
    seen=("star-map", "Traits you see before you choose a route"),
    delay_off=("messages-and-satellites", "No satellites"), delay_on=("messages-and-satellites", "With a satellite chain"),
    ship_str=("war-fights", "Your city-ship"), cannon_str=("war-fights", "Your city-ship", 1), squad_str=("war-fights", "Your squadron"),
    foe_far=("war-fights", "Cradle's units"), foe_mid=("war-fights", "Cradle's units", 1), foe_near=("war-fights", "Cradle's units", 2),
    react_on=("war-outrun-the-news", "Switched on"), react_off=("war-outrun-the-news", "Switched off"),
    near_antenna=("city-ship", "A working lab next to the antenna"), rest_card=("focus-cards", "Rest"),
    trust0=("trust", "Both bars at launch"), trust_max=("trust", "Both bars, at most"), devoted_at=("trust", "Devoted"),
    strike_at=("trust", "Unrest"), clean=("trust", "A strong colony, nobody died"), lossy=("trust", "A strong colony, but people died"),
    weak=("trust", "A struggling or dead colony"), helped=("trust", "You answer a call"), ignored=("trust", "You ignore a call"),
    calm=("trust", "A stop with nobody hungry since the last one"), calm_to=("trust", "A stop with nobody hungry since the last one", 1),
    sick_trust=("trust", "A crew dies of sickness"), squad_trust=("trust", "A squadron is lost"), bar_trust=("trust", "You turn homes into barracks"),
    joins=("trust", "A colony joins you in the war"), order_won=("trust", "You win an order"),
    refuse_crew=("trust", "You refuse an order"), refuse_cradle=("trust", "An order is refused"), order_expired=("trust", "An order expires"),
    meteors=("crises", "Routes with meteors", 1), meteor_hits=("crises", "Hexes that meteors break"),
    sick_crews=("crises", "Crews that do not work while sick"), sick_turns=("crises", "Sickness lasts"), fault_turns=("crises", "A reactor stays shut"),
)
SIGNED = ("lossy",)  # these keep their minus sign. Every other number is read without it, because the code knows its direction
TEXT = dict(  # numbers that live in a sentence
    countdown=("orders", r"starts a (\d+)-turn countdown"), expires=("orders", r"within (\d+) turns, the order expires"),
    first=("orders", r"first company to claim gets (\d+) container"), rise=("orders", r"1 more for every (\d+) turns"), rise_max=("orders", r"at most (\d+) more"),
    whim=("companies-and-rivals", r"shorter or longer by up to (\d+) turns"), chain_last=("messages-and-satellites", r"Only your last (\d+) stops count"),
    first_far=("messages-and-satellites", r"Until you reach stop (\d+),\*\* messages arrive at once"),
    speed=("war-fights", r"moves up to (\d+) hexes a turn"), patrols_far=("war-fights", r"when the war starts:\*\* (\d+)"),
    patrols_mid=("war-fights", r"when the war starts:.*?(\d+) in the Middle"),
    patrols_near=("war-fights", r"when the war starts:.*?(\d+) in the Near"),
    max_squads=("war-fights", r"at most (\d+) squadrons"), health=("war-fights", r"Units have (\d+) health"),
    per_module=("war-fights", r"Every (\d+) health lost"), colony_heal=("war-fights", r"(\d+) health repaired per turn"),
    colony_str=("war-fights", r"friendly colony:\*\* \+(\d+) strength"), flank=("war-fights", r"same enemy:\*\* \+(\d+)"),
    asteroid=("war-fights", r"Asteroids:\*\* \+(\d+)"), hit=("war-fights", r"damage = (\d+) × e"),
    hit_slope=("war-fights", r"e\^\((0\.\d+)"), fleet_every=("war-outrun-the-news", r"new fleet every (\d+) turns"),
    grace=("war-outrun-the-news", r"no new fleet comes for (\d+) turns"),
    relays=("war-taking-cradle", r"Destroy the (\d+) relay"), cradle_str=("war-taking-cradle", r"strength (\d+)"),
    cradle_range=("war-taking-cradle", r"shoots (\d+) hexes"), land=("war-taking-cradle", r"Land (\d+) crews"),
    hold_turns=("war-taking-cradle", r"hold for (\d+) turns"), halden_extra=("companies-and-rivals", r"(\d+) more materials when it calls"),
    pat_ostara=("companies-and-rivals", r"Ostara Life \| (\d+) turns"), pat_quorum=("companies-and-rivals", r"Quorum \| (\d+) turns"),
    pat_halden=("companies-and-rivals", r"Halden Works \| (\d+) turns"),
    rival_keeps=("companies-and-rivals", r"keeps at least (\d+) crews aboard"),
    **{f"{what}_{who.split()[0].lower()}": ("companies-and-rivals", rf"{who} \| {cells}") for who in ("Ostara Life", "Halden Works", "Quorum")
       for what, cells in (("crew", r"(\d+) turns \| \d+ crews"), ("cap", r"\d+ turns \| (\d+) crews"), ("hex", r"\d+ turns \| \d+ crews \| (\d+) turns"))},
)
ASSUMED = dict(
    # Chapter 1
    flaw_near=.5, flaw_mid=.4, flaw_far=.25,  # the same as in economy.py
    crisis=.4,                 # only with crises="dice": chance of a crisis after a stop, 1 to 3 hexes
    lost_beds=2,               # beds a newcomer loses to loud neighbours, as in a random layout. Planners lose none
    build_step=2,              # "Build big" asks for this many more hexes in each later zone
    rival_crews=.85,           # only with rivals="pace": chance that a rival has 3 crews to spare at a stop, as a player ship has
    rival_slow=0,              # turns added to every rival's work on orders about its ship
    # The war
    gap=4, rows=9, sight=3,    # hexes between stops, height of the map, how far units see
    sent=2,                    # how many fleets Cradle sends to where it last saw you
    squad_rest=10,             # health a squadron gets back in a turn without a fight
    relay_str=40, relay_health=100, cradle_health=100, cradle_heals=0,
    asteroids=.12,             # share of hexes
    war_limit=80,              # turns, then the war counts as not decided
)
DESIGN = Path(__file__).resolve().parent.parent / "design"
RULES = dict(
    repair="fast",    # fast: as settled. calm: not on a turn with a fight. slot: repairs use the building slot
    next="claimed",   # when Cradle sends the next order: at the first claim (as in the design), or when one is decided
    friends=None,     # a test: exactly this many strong colonies got help when they called
    crises="ship",    # ship: from the route and the state of the ship, as in the design. dice: at random, as before 2026-12-24
    rivals="count",   # count: crews and hull grow by a clock, as in the design. pace: as fast as player ships were
    routes="two",     # two: 2 routes lead on, each to one world, chosen when you leave. arrival: 1 of 2 worlds, chosen on arrival
    refusing="yes",   # may an order be refused? no: as before 2026-12-24
    soon="yes",       # when the bonus of the first claim comes: with the answer of Cradle to the claim (yes), or with the result (no)
    pot="yes",        # who gets what an unclaimed order has gained: the first to claim (yes), or the winner (no)
    rich="yes",       # does a merely valid first claim get only 1 container? no: it gets what the order has gained too
    file="chain",     # how good a claim of a rival is: Cradle tells you while your satellite chain works (chain), or it is in the news (news)
    unwarned=0,       # a test: strength against a unit that has not heard you rebelled. It does not attack or report you either
    delay=None,       # a test: a fixed message delay in Chapter 1 and for your own news in the war
    novice="no",      # yes: a first campaign, where messages start fast and slow down on the way. far: the same, but with the full delay from the second step on
)


def numbers(design=DESIGN, **changes):
    texts, out = {}, dict(ASSUMED)
    for name, (file, label, *nth) in TABLES.items():
        texts.setdefault(file, (Path(design) / f"{file}.md").read_text(encoding="utf-8"))
        plain = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", texts[file])  # links as their text
        rows = [[c.strip().replace("**", "") for c in l.strip().strip("|").split("|")] for l in plain.splitlines() if l.startswith("|")]
        cell = next((r[1] for r in rows if r[0] == label and re.search(r"\d", r[1])), None)
        if cell is None:
            raise SystemExit(f"no number for '{label}' in {file}.md")
        out[name] = int(re.findall(r"-?\d+" if name in SIGNED else r"\d+", cell)[nth[0] if nth else 0])
    for name, (file, pattern) in TEXT.items():
        texts.setdefault(file, (Path(design) / f"{file}.md").read_text(encoding="utf-8"))
        m = re.search(pattern, texts[file])
        if not m:
            raise SystemExit(f"cannot find '{pattern}' in {file}.md")
        out[name] = float(m[1]) if "." in m[1] else int(m[1])
    for k in changes:
        if k not in out:
            raise SystemExit(f"unknown number {k}")
    out.update(changes)
    return SimpleNamespace(**out)


# Turns a ship needs for a valid, good and perfect claim: a quarter, half and three quarters of simulated player ships
# were this fast (99 = never). Rivals draw from the same table, so they are as good as a player. First: a company the order suits.
PACE = {
    "build": (((10, 16, 24), (13, 22, 35), (20, 32, 50)), ((15, 25, 50), (24, 50, 99), (99, 99, 99))),
    "grow": (((3, 10, 14), (12, 28, 60), (19, 36, 99)), ((12, 33, 99), (60, 99, 99), (99, 99, 99))),
    "satellite": (((4, 7, 11), (10, 14, 25), (16, 40, 99)), ((4, 10, 15), (10, 17, 99), (99, 99, 99))),
    "survey": (((10, 11, 14), (15, 17, 21), (20, 24, 40)), ((10, 11, 16), (15, 18, 22), (20, 24, 99))),
}
SUITS = dict(Halden=("build", "satellite"), Ostara=("grow",), Quorum=("survey", "build"))
KINDS = ("colony", "heavy", "build", "grow", "satellite", "survey")
CREW_JOBS = ("farm", "reactor", "lab", "workshop", "cannon", "bay")
ALWAYS = ("homes", "antenna", "telescope", "shield", "barracks", "bay")  # 1 energy, with or without a crew

# labs, flaws, keep, shield, leak, spare, focus: as in economy.py.  sats: 0 none, 1 every second stop, 2 every stop.
# std, pat: lowest claim it sends at first (3 = perfect), and the turns until it accepts one grade less.
# chase: builds for an order.  bluff: broadcasts to make rivals hurry.  research: order of the branches.
# War: cannons wanted, mass = squadrons wanted before the attack on Cradle, care = health below which it rests,
# shy: squadrons stay out of Cradle's range.  skip: flies past stops without a friend when the stores are fine.
# prep: turns to arm before leaving.  dodge: avoids known fleets when weaker.
# refuse: 0 never, 1 in unrest, if Cradle's trust can pay, 2 also every order it cannot win any more, 3 every order at once.
# force: opens a container when hungry.
# answer: judge weighs both answers to a crisis, first and second always give the same one, to compare them.
# greed: it leaves an order unclaimed until its prize has grown by this much.
# buy: drone bay if short of squadrons, pay: win over neutral colonies, dark: satellites off, help: takes the unknown signal.
BASE = dict(labs=1, flaws=2, keep=8, sats=1, shield=1, leak=3, spare=2, focus="mix", std=2, pat=8, chase=1, bluff=0,
            research=(0, 1, 2), help_colonies=1, prep=3, cannons=2, farms=1, mass=4, care=.6, buy=1, pay=1, dark=0, help=1, dodge=1, shy=0, skip=0, answer="judge", refuse=1, force=1, greed=0)
STYLES = {
    "Steady": {},
    "Settler": dict(flaws=3, keep=6, sats=0, shield=0, leak=5, spare=1, focus="grow", std=1),
    "Builder": dict(flaws=0, keep=12, focus="build", research=(1, 0, 2)),
    "Scholar": dict(labs=3, flaws=1, keep=9, leak=4, focus="research", research=(0, 2, 1)),
    "Turtle": dict(flaws=0, keep=14, sats=0, leak=0, spare=5, std=3, pat=12),
    "Rusher": dict(std=1, sats=2, keep=7, bluff=1),
    "Newcomer": dict(flaws=3, keep=5, leak=8, spare=0, focus="any", std=1, chase=0, help_colonies=0, refuse=0,
                     cannons=2, mass=1, care=.35, buy=0, pay=0, prep=0, dodge=0, shy=0),
}


class Game:
    def __init__(self, seed, style, n, rules=None, log=None):
        self.n, self.log = n, log
        self.s = SimpleNamespace(**{**BASE, **style})
        self.rules = {**RULES, "player": "Halden", **(rules or {})}
        self.whims = seed
        self.dice = {k: random.Random(f"{seed}-{k}") for k in ("world", "rivals", "orders", "break", "habit", "war", "crisis", "routes")}
        self.t = 0
        self.hull, self.crews = n.hull0, n.crews0
        self.have = dict(food=n.food0, energy=n.energy0, materials=n.mats0)
        self.built = dict(homes=2, farm=2, reactor=2, workshop=1, lab=1, antenna=1, telescope=1, shield=0, cannon=0, bay=0, barracks=0)
        self.broken = dict.fromkeys([*self.built, "empty"], 0)
        self.jobs, self.tech, self.know = [], [0, 0, 0], 0
        self.cradle = self.mood = n.trust0
        self.sats, self.ready_sats, self.colonies, self.events = {}, 0, [], []
        self.grow = self.short = self.calls = 0
        self.hungry_lately = self.fought = False
        self.focus, self.before, self.war_on, self.lost = "grow", None, False, None
        self.squads, self.raised = [], 0
        self.sick_until = self.fault_until = -1
        self.coming = self.last_crisis = None
        self.route = 0  # the world you start at, then the route you take to each next one
        self.st = dict.fromkeys("defended hungry dark forced silent boxes harvest answered_late repairs births jobs "
                                "calls answered heard now_or_wait meteors sickness breakdown rest_sick die_sick shut_down let_break "
                                "low high refused letters".split(), 0)
        self.map_ch1()

    def say(self, text):
        if self.log is not None:
            self.log.append(f"{self.t:3} {text}")

    # ---------------------------------------------------------------- setup
    def path(self, r):
        path, t = [], 1
        for zone in range(3):
            for i in range(4):
                path.append((t, zone))
                t += self.n.void + 1 if (zone, i) == (1, 3) else r.randint(self.n.jump_min, self.n.jump_max)
        return path, t

    def worlds(self, r, zone):
        chance = (self.n.flaw_near, self.n.flaw_mid, self.n.flaw_far)[zone]
        return [[r.random() < chance for _ in range(5)] for _ in range(2)]

    def map_ch1(self):
        r = self.dice["world"]
        self.stops, self.end = self.path(r)
        self.stop_at = {t: i for i, (t, _) in enumerate(self.stops)}
        self.pairs = [self.worlds(r, z) for _, z in self.stops]
        self.crises = {}
        for t, _ in self.stops:
            roll, off, hit = r.random(), r.randint(1, 2), r.randint(1, 3)
            if roll < self.n.crisis:
                self.crises[t + off] = hit
        self.call_after = [r.randint(6, 14) for _ in self.stops]
        self.kinds = list(KINDS)
        self.dice["orders"].shuffle(self.kinds)
        self.orders = []
        v, self.rivals = self.dice["rivals"], []
        for name in [c for c in ("Halden", "Ostara", "Quorum") if c != self.rules["player"]]:
            stops, _ = self.path(v)
            shift = v.randint(0, 3)
            self.rivals.append(SimpleNamespace(
                name=name, patience=getattr(self.n, "pat_" + name.lower()), stops={t + shift: (z, self.worlds(v, z)) for t, z in stops},
                pace=[v.random() for _ in KINDS],
                spare=[(v.random(), v.random()) for _ in range(90)], heard={}, claimed=set(), hurry=0, beaten=0,
                crews=self.n.crews0, hull=self.n.hull0))
        self.send_order(-1)
        self.send_order(-1)

    # ---------------------------------------------------------------- the ship
    def works(self, what):
        return self.built[what] - self.broken[what]

    def planned(self):
        ship, size = dict(self.built), self.hull
        for j in self.jobs:
            size += j["hex"]
            if j["what"] in ship:
                ship[j["what"]] += 1
        return ship, size

    def hands(self):
        """Crews that can work this turn. Devoted people run one module more, unhappy ones let one stand still."""
        sick = self.n.sick_crews if self.t <= self.sick_until else 0
        return max(0, self.crews - sick + (self.mood >= self.n.devoted_at) - (self.mood <= self.n.strike_at))

    def posts(self):
        return sum(self.built[k] for k in CREW_JOBS)

    homes_first, dark_homes = False, 0  # stage 2 darkens homes before farms: see near_zone.py
    answers_well = False  # in stage 2 a rival that lost patience still does not answer your claim with a valid one

    def beds(self):
        return (self.works("homes") - self.dark_homes) * self.n.room - (self.n.lost_beds if self.s.focus == "any" else 0)

    def staff(self, ship=None, size=None):
        n, crews = self.n, self.crews
        if ship is None:
            ship = {k: self.built[k] - self.broken[k] for k in self.built}
            ship["reactor"] = max(0, ship["reactor"] - (self.t <= self.fault_until))
        size = size or self.hull
        always = sum(ship[k] for k in ALWAYS)
        engines = -(-size // n.engine)
        per_farm = n.farm + (n.better_farm if self.tech[0] >= 1 else 0)
        use = dict.fromkeys(CREW_JOBS, 0)
        saving = self.short_of_energy(ship, engines, always)
        hot = self.war_on and self.danger
        gun_energy = n.cannon_energy if hot else 0
        left = self.hands()
        if self.war_on:
            use["cannon"] = min(ship["cannon"], max(0, left - 3))  # gunners stay at their posts, energy only in a fight
            left -= use["cannon"]
            if self.jobs_need_bay():
                use["bay"] = min(ship["bay"], left)
                left -= use["bay"]
        for _ in range(left):
            food = use["farm"] * per_farm - crews
            energy = use["reactor"] * n.reactor - always - engines - use["farm"] - use["lab"] - use["workshop"] - use["cannon"] * gun_energy
            if food < 0 and use["farm"] < ship["farm"] and (food <= energy or use["reactor"] >= ship["reactor"]):
                use["farm"] += 1
            elif energy < 0 and use["reactor"] < ship["reactor"]:
                use["reactor"] += 1
            elif saving:
                break
            elif use["lab"] < ship["lab"]:
                use["lab"] += 1
            elif use["workshop"] < ship["workshop"]:
                use["workshop"] += 1
            else:
                break
        use["idle"] = max(0, self.hands() - sum(use[k] for k in CREW_JOBS))
        use["per_farm"], use["guns"] = per_farm, gun_energy
        use["food"] = use["farm"] * per_farm - crews
        use["energy"] = use["reactor"] * n.reactor - always - engines - use["farm"] - use["lab"] - use["workshop"] - use["cannon"] * gun_energy
        return use

    def short_of_energy(self, ship, engines, always):
        """Would labs and workshop empty the energy store before the next stop?"""
        if self.s.focus == "any" or self.war_on:
            return False
        gap = min([x for x, _ in self.stops if x > self.t] + [self.end]) - self.t
        hands = self.hands()
        farms, reactors = min(hands, ship["farm"]), min(max(0, hands - ship["farm"]), ship["reactor"])
        flow = reactors * self.n.reactor - always - engines - farms - ship["lab"] - ship["workshop"]
        return self.t not in self.stop_at and self.have["energy"] + flow * gap < 0

    def jobs_need_bay(self):
        return any(j["what"] == "squadron" for j in self.jobs)

    def store(self, kind, amount):
        fits = max(0, min(amount, self.hull * self.n.hold - sum(self.have.values())))
        self.have[kind] += fits
        return fits

    def chained(self):
        """Does the satellite chain work? Each of the last stops needs a satellite, or the stop before it does."""
        if self.rules["delay"]:
            return self.rules["delay"] == self.n.delay_on
        seen = [i for t, i in self.stop_at.items() if t <= self.t][-self.n.chain_last:]
        return bool(self.sats and all(i in self.sats or i - 1 in self.sats or i == 0 for i in seen) and self.works("antenna"))

    def delay(self):
        """One way to Cradle. Messages that take 0 turns still reach Cradle on its next turn, because it acts first."""
        if self.rules["delay"]:
            return self.rules["delay"]
        full = self.n.delay_on if self.chained() else self.n.delay_off
        if self.rules["novice"] == "no":
            return full
        i = max([i for t, i in self.stop_at.items() if t <= self.t] or [0])
        if i < self.n.first_far - 1:
            return 0
        return min(full, self.n.delay_on) if self.stops[i][1] == 0 and self.rules["novice"] == "yes" else full

    def trust(self, mood=0, cradle=0):
        self.mood = min(self.n.trust_max, self.mood + mood)
        self.cradle = max(0, min(self.n.trust_max, self.cradle + cradle))

    def damage(self, hexes):
        """Break this many hexes, at random."""
        r = self.dice["break"]
        for _ in range(hexes):
            pool = [k for k in self.built for _ in range(self.works(k))]
            pool += ["empty"] * (self.hull - sum(self.built.values()) - self.broken["empty"])
            if pool:
                self.broken[r.choice(pool)] += 1

    def all_broken(self):
        return sum(self.broken.values())

    def price(self, what, ship, size, job):
        """Materials for a job, and whether it needs a new hex first."""
        n = self.n
        off = (n.shop if job["workshop"] and self.before and self.before["workshop"] else 0) + (n.card_build if self.focus == "build" else 0)
        if what == "satellite":
            return max(2, n.sat_price - (2 if self.tech[2] >= 2 else 0)), 0
        if what == "repair":
            return max(2, n.repair - off), 0
        if what == "squadron":
            return n.bay_price, 0
        if what == "hex":
            return max(2, size - off), 1
        grows = sum(ship.values()) >= size
        return max(2, n.module - off) + (max(2, size - off) if grows else 0), int(grows)

    def start(self, what, cost, adds, frm=None):
        n = self.n
        self.have["materials"] -= cost
        if frm:
            self.built[frm] -= 1
        turns = {"satellite": n.t_sat, "repair": n.t_repair, "squadron": n.t_squad, "hex": n.t_hex}.get(what, n.t_module + (n.t_hex if adds else 0))
        lane = "unit" if what in ("satellite", "squadron") else "fix" if what == "repair" and self.rules["repair"] != "slot" else "yard"
        self.jobs.append(dict(done=self.t + turns, what=what, hex=adds, lane=lane, frm=frm))
        self.st["jobs"] += 1
        self.say(f"starts {what} for {cost} materials")

    def busy(self, lane):
        return any(j["lane"] == lane for j in self.jobs)

    def finish_jobs(self):
        done = [j for j in self.jobs if j["done"] <= self.t]
        for j in done:
            self.jobs.remove(j)
            self.hull += j["hex"]
            if j["what"] == "satellite":
                self.ready_sats += 1
            elif j["what"] == "squadron":
                self.new_squad()
            elif j["what"] == "repair":
                broken = [k for k, v in self.broken.items() for _ in range(v)]
                order = {"farm": 0, "reactor": 1, "cannon": 2, "shield": 3, "homes": 4}
                if broken:
                    self.broken[min(broken, key=lambda k: order.get(k, 5))] -= 1
                    self.wound = max(0, self.wound - self.n.per_module)
            elif j["what"] in self.built:
                self.built[j["what"]] += 1
        return bool([j for j in done if j["what"] != "repair"])

    def do_repairs(self):
        if self.rules["repair"] == "calm" and self.fought:
            return
        while self.all_broken() > sum(j["what"] == "repair" for j in self.jobs):
            if self.rules["repair"] == "slot" and self.busy("yard"):
                break
            cost, _ = self.price("repair", None, None, self.now)
            if self.have["materials"] < cost:
                break
            self.start("repair", cost, 0)
            self.st["repairs"] += 1

    # ---------------------------------------------------------------- crises that come from the route and the ship
    def crisis_ahead(self, i):
        """Known when you leave a stop, hits at the end of the next turn. Never the same one from the ship twice in a row."""
        roll = [self.dice["crisis"].random() for _ in range(3)]
        meteors = [x < 1 / self.n.meteors for x in roll[:2]]
        if self.rules["routes"] == "two" and i + 1 < len(self.stops):
            self.route = self.choose_route(i + 1, meteors)
            meteors = [meteors[self.route]]
        kind = ("meteors" if meteors[0] else
                "sickness" if self.crews >= self.beds() and self.last_crisis != "sickness" else
                "breakdown" if self.crews < self.posts() and self.last_crisis != "breakdown" else None)
        self.last_crisis = kind
        self.coming = (self.t + 1, kind) if kind else None

    def answers(self, first_is_better):
        """True for the first answer: rest, or shut down. A newcomer flips a coin."""
        if self.s.answer != "judge":
            return self.s.answer == "first"
        return first_is_better if self.s.focus != "any" else self.dice["crisis"].random() < .5

    def crisis(self, kind):
        n, new = self.n, self.s.focus == "any"
        self.st[kind] += 1
        if kind == "meteors":  # you choose which side takes the hits: the best of three random sides, a newcomer takes any
            worth = dict(empty=1, telescope=2, antenna=3, workshop=3, lab=3, shield=3, homes=4, farm=5, reactor=5)
            pool = [k for k in self.built for _ in range(self.works(k))]
            pool += ["empty"] * (self.hull - sum(self.built.values()) - self.broken["empty"])
            hits = min(len(pool), -(-n.meteor_hits // 2) if self.works("shield") else n.meteor_hits)
            r = self.dice["crisis"]
            side = min((r.sample(pool, hits) for _ in range(1 if new else 3)), key=lambda x: sum(worth.get(k, 3) for k in x))
            for k in side:
                self.broken[k] += 1
            self.say(f"meteors break {side}")
        elif kind == "sickness":  # some rest, or one crew dies
            idle = self.staff()["idle"]
            rest = max(0, n.sick_crews - idle) * n.farm * n.sick_turns  # food and energy that is not made
            if self.answers(rest <= n.mine + (10 if self.mood <= n.strike_at + 2 else 6)):  # a crew is worth a mine, and trust
                self.sick_until = self.t + n.sick_turns
                self.st["rest_sick"] += 1
            else:
                self.crews -= 1
                self.trust(mood=-n.sick_trust)
                self.st["die_sick"] += 1
            self.say(f"sickness, {idle} crews idle")
        else:  # a reactor fails: shut it down, or let a neighbour break
            off = n.reactor * n.fault_turns
            flow = self.staff()["energy"]
            empty = self.hull - sum(self.built.values()) - self.broken["empty"] > 0
            short = self.have["energy"] + min(0, flow) * 3 < off
            if not self.answers(not (short or self.have["materials"] >= 2 * n.repair and empty)):
                k = "empty" if empty else next((k for k in ("telescope", "workshop", "lab", "farm") if self.works(k)), None)
                if k:
                    self.broken[k] += 1
                self.st["let_break"] += 1
            else:
                self.fault_until = self.t + n.fault_turns
                self.st["shut_down"] += 1
            self.say("a reactor fails")

    # ---------------------------------------------------------------- one year
    def year(self):
        n = self.n
        self.danger = self.fought  # cannons use energy only on a turn with a fight
        use = self.staff()
        before = self.before or use
        work = {k: min(use[k], before[k]) for k in CREW_JOBS}
        self.before = use
        always = sum(self.works(k) for k in ALWAYS)
        food = work["farm"] * use["per_farm"] - self.crews
        energy = (work["reactor"] * n.reactor - always - -(-self.hull // n.engine) - work["farm"] - work["lab"] - work["workshop"]
                  - use["cannon"] * use["guns"])
        learned = work["lab"] * n.lab * (2 if self.focus == "research" else 1)
        self.guns = use["cannon"]
        if self.have["energy"] + energy < 0:
            self.st["dark"] += 1
            missing = -(self.have["energy"] + energy)
            cut = min(missing, work["lab"] + work["workshop"] + 1)
            learned = 0 if cut else learned
            off = min(self.guns, -(-(missing - cut) // 2)) if self.war_on else 0
            self.guns -= off
            gone = max(0, missing - cut - 2 * off)
            self.dark_homes = min(self.works("homes"), gone) if self.homes_first else 0
            food -= min(work["farm"], gone - self.dark_homes) * use["per_farm"]
            energy = -self.have["energy"]
        self.have["energy"] += energy if energy < 0 else 0
        if energy > 0:
            self.store("energy", energy)
        if self.have["food"] + food < 0 and self.cradle > n.force + 1 and not self.war_on and self.s.force:
            self.trust(cradle=-n.force)
            self.st["forced"] += 1
            self.store("food", n.box)
            self.say("forces a container open")
        born = False
        if self.have["food"] + food < 0:
            self.have["food"], self.hungry_lately = 0, True
            self.short += 1
            self.trust(mood=-1)
            self.st["hungry"] += 1
            if self.short >= n.hunger_turn:
                self.crews -= 1
            self.say("hungry")
        else:
            self.short = 0
            if food > 0:
                self.store("food", food)
            else:
                self.have["food"] += food
            if self.crews < self.beds():
                self.grow += 1
                if self.grow >= n.birth - (n.card_grow if self.focus == "grow" else 0):
                    self.grow, self.crews, born = 0, self.crews + 1, True
                    self.st["births"] += 1
        self.know += learned
        found = False
        for b in self.s.research:
            while self.tech[b] < 4 and self.know >= n.tech_price * (self.tech[b] + 1):
                self.know -= n.tech_price * (self.tech[b] + 1)
                self.tech[b] += 1
                found = True
            if self.tech[b] < 4:
                break
        if self.crews <= 0:
            self.lost = "nobody left"
        elif self.mood <= 0:
            self.lost = "mutiny"
        return born or found

    # ---------------------------------------------------------------- orders and rivals
    def send_order(self, t):
        i = len(self.orders)
        if i >= 6:
            return
        o = SimpleNamespace(i=i, kind=self.kinds[i], zone=i // 2, sent=t, claims=[], first=None, deadline=None, decided=None, winner=None, refused=False,
                            heard=None, known=0, blind=0, sent_as=None, known_end=None, mine=None, result_known=False, probes=0, sats=0)
        self.orders.append(o)
        self.events.append((max(1, t + self.delay()), "order", o))
        for r in self.rivals:
            r.heard[i] = dict(at=max(1, t + self.n.delay_off), claim=None)

    def cradle_acts(self):
        """What reaches Cradle this turn, and what it decides."""
        n, t = self.n, self.t
        for o in self.orders:
            if o.decided is not None:
                continue
            for arr, who, grade in o.claims:
                if arr == t:
                    if o.first is None:
                        o.first, o.deadline = t, t + n.countdown
                        o.first_by = who
                        if who == "you" and self.rules["soon"] == "yes":
                            self.events.append((t + self.delay(), "first", o))
                        if self.rules["next"] == "claimed":
                            self.send_order(t)
                    if who != "you":
                        self.events.append((t + self.delay(), "claim", (o, who, grade, o.deadline)))
                    for r in self.rivals:
                        if r.name != who:
                            r.heard[o.i].setdefault("news", (t + n.delay_off, o.deadline))
            if o.deadline == t:
                arr, who, grade = max((c for c in o.claims if c[0] <= t), key=lambda c: (c[2], -c[0], c[1] == "you"))
                o.decided, o.winner, o.grade = t, who, grade
                self.events.append((t + self.delay(), "result", o))
                if self.rules["next"] != "claimed":
                    self.send_order(t)
            elif o.first is None and t >= o.sent + n.expires:
                o.decided, o.winner, o.grade = t, None, 0
                self.events.append((t + self.delay(), "result", o))
                self.send_order(t)

    def rival_grade(self, r, o, zone, worlds, at):
        n, t = self.n, self.t
        a, b = r.spare[min(t, 89)]
        if o.kind in ("colony", "heavy"):
            fixed = min(3, t // 25)
            best = 0
            if self.rules["rivals"] == "count":  # it leaves 3 crews, more on a heavy world, and keeps enough aboard
                can = r.crews - n.rival_keeps
                a, b = (0 if can >= 3 else 1), (0 if can >= 6 else .2 if can >= 4 else 1)
            for w in worlds:
                flaws = [w[0] and r.name != "Halden", w[1], w[2], w[3]]
                bad = max(0, sum(flaws) - fixed) + w[4]
                if r.name == "Ostara":
                    bad = max(0, bad - 1)
                if o.kind == "colony" and a < n.rival_crews and bad <= 2:
                    best = max(best, 3 - bad)
                if o.kind == "heavy" and w[4] and a < n.rival_crews:
                    best = max(best, 3 if b < .15 else 2 if b < .5 else 1)
            return best
        if self.rules["rivals"] == "count" and o.kind == "build":
            return max(0, min(3, r.hull - (14 + n.build_step * o.zone) + 1))
        if self.rules["rivals"] == "count" and o.kind == "grow":
            return max(0, min(3, r.crews - 11))
        u, waited = r.pace[KINDS.index(o.kind)], t - at - n.rival_slow
        grade = 0
        for q in PACE[o.kind][0 if o.kind in SUITS[r.name] else 1]:
            points = (.7 * q[0], *q, 1.5 * q[2])
            k = min(3, int(u * 4))
            if waited >= points[k] + (u * 4 - k) * (points[k + 1] - points[k]):
                grade += 1
        return grade

    def patience(self, r, o):
        """How long it waits for a better claim on this order."""
        k = self.n.whim
        return max(1, r.patience + (random.Random(f"{self.whims}/{r.name}/{o.i}").randint(-k, k) if k else 0))

    def rival_builds(self, r):
        """Is a hex of this rival ready this turn?"""
        return self.t % getattr(self.n, "hex_" + r.name.lower()) == 0

    def rival_leaves(self, o, grade):
        """The crews that a claim costs it."""
        return {2: 4, 3: 6}.get(grade, 3) if o.kind == "heavy" else 3

    def rivals_act(self):
        n, t = self.n, self.t
        for r in self.rivals:
            who = r.name.lower()
            r.crews = min(getattr(n, "cap_" + who), r.crews + 1) if t % getattr(n, "crew_" + who) == 0 else r.crews
            r.hull = min(24, r.hull + self.rival_builds(r))
            if t not in r.stops:
                continue
            zone, worlds = r.stops[t]
            later = [x for x in r.stops if x > t]
            for o in self.orders:
                h = r.heard[o.i]
                if o.i in r.claimed or h["at"] > t or (o.decided is not None and t >= o.decided + n.delay_off):
                    continue
                grade = self.rival_grade(r, o, zone, worlds, h["at"])
                if not grade:
                    continue
                want = max(1, 3 - (t - h["at"]) // self.patience(r, o))
                if r.hurry:
                    want = max(1, want - 1)
                news = h.get("news")
                if news and news[0] <= t:
                    if t + n.delay_off > news[1]:
                        continue
                    want = 2 if self.answers_well else min(want, 2)
                    if not later or min(later) + n.delay_off > news[1]:
                        want = 1
                if grade >= want:
                    r.claimed.add(o.i)
                    o.claims.append((t + n.delay_off, r.name, grade))
                    if o.kind in ("colony", "heavy"):
                        r.crews -= self.rival_leaves(o, grade)
            r.hurry = 0

    def my_grade(self, o, world=None, people=0):
        if o.kind == "colony":
            return max(0, 3 - self.unfixed(world)) if world and people >= 3 else 0
        if o.kind == "heavy":
            return (3 if people >= 6 else 2 if people >= 4 else 1 if people >= 3 else 0) if world and world[4] else 0
        if o.kind == "build":
            return max(0, min(3, self.hull - (14 + self.n.build_step * o.zone) + 1))
        if o.kind == "grow":
            return max(0, min(3, self.crews - 11))
        if o.kind == "satellite":
            return min(3, o.sats)
        return max(0, min(3, o.probes - 2))

    def open_orders(self):
        return [o for o in self.orders if o.heard is not None and o.mine is None and not o.refused and not o.result_known
                and not (o.known_end is not None and self.t + self.delay() > o.known_end)]

    def refusals(self):
        """Refuse an order: Cradle's trust pays for your crew's. The others race on without you."""
        n, how = self.n, self.s.refuse if self.rules["refusing"] == "yes" else 0
        for o in self.open_orders():
            hopeless = o.known == 3
            sad = self.mood <= n.strike_at and self.cradle >= n.refuse_cradle
            if how == 3 or how and sad or how == 2 and hopeless:
                o.refused = True
                self.trust(mood=n.refuse_crew, cradle=-n.refuse_cradle)
                self.st["refused"] += 1
                self.say(f"refuses {o.kind}")

    def wants(self, o, grade):
        """Would this player send this claim now?"""
        if not grade:
            return False
        if o.known:
            return grade > o.known
        if o.blind:
            return grade > 1 or self.t + self.delay() >= o.known_end
        if self.grown(o, self.t) < self.s.greed:
            return False
        return grade >= max(1, self.s.std - (self.t - o.heard) // self.s.pat)

    def claim(self, o, grade):
        o.mine = o.sent_as = grade
        o.claims.append((self.t + max(1, self.delay()), "you", grade))
        self.st["answered_late"] += bool(o.known)
        self.say(f"claims {o.kind}: {('', 'valid', 'good', 'perfect')[grade]}" + (" after a rival" if o.known else ""))

    def defend(self):
        """More work on a claim that a rival answered with a better one, or with an equal one that was first."""
        for o in self.orders:
            if self.chained() and o.blind > o.known:
                o.known = o.blind  # the chain brings Cradle's file
            price = self.n.defend + self.n.defend_step * self.st["defended"]
            if (self.n.defend and o.mine and o.mine < 3 and o.known and not o.result_known and self.t + self.delay() <= o.known_end
                    and (o.known, getattr(o, "first_by", "") != "you") > (o.mine, False) and self.have["materials"] >= price + 2 * self.n.repair):
                self.have["materials"] -= price
                self.st["defended"] += 1
                o.mine += 1
                o.claims = [(a, w, o.mine if w == "you" else g) for a, w, g in o.claims]
                self.say(f"defends {o.kind} for {price} materials")

    # ---------------------------------------------------------------- stops
    def unfixed(self, w):
        fixed = [self.rules["player"] == "Halden" or self.tech[0] >= 3, self.tech[2] >= 1, self.tech[0] >= 2, self.tech[1] >= 1]
        bad = sum(x and not f for x, f in zip(w, fixed)) + w[4]
        return max(0, bad - 1) if self.rules["player"] == "Ostara" else bad

    def people_for(self, i, w):
        """How many crews to leave on this world, the orders that claim meets, and what it is worth."""
        n, s = self.n, self.s
        relief = self.hungry_lately and s.focus != "any"
        keep, flaws = (6, max(2, s.flaws)) if relief else (s.keep, s.flaws)
        bad, best = self.unfixed(w), (0, [], 0)
        if i == 0 and not any(o.kind in ("colony", "heavy") for o in self.open_orders()):
            return best
        for p in range(3, 7):
            met = [o for o in self.open_orders() if o.kind in ("colony", "heavy") and self.wants(o, self.my_grade(o, w, p))]
            met = sorted(met, key=lambda o: -self.my_grade(o, w, p))[:1]  # one colony never counts for two orders
            lives = p - bad
            fits = self.crews - p >= (max(4, keep - 3) if met else keep)
            worth = (4 * self.my_grade(met[0], w, p) if met else 0) + (5 if lives >= 2 else 0 if lives == 1 else -3) - 1.5 * (p - 3)
            if n.lossy < 1 and bad:  # people die here, and the crew remembers
                worth -= 4 if self.mood <= n.strike_at + 2 else 1
            if self.rules["crises"] == "ship" and self.crews - p < self.posts():
                worth -= 1.5
            if fits and (met or bad <= flaws and lives >= 2 and i > 0) and worth > best[2]:
                best = (p, met, worth)
        return best

    def worlds_here(self, i):
        """The world at the end of the route you took, or both if you choose on arrival."""
        return self.pairs[i] if self.rules["routes"] == "arrival" else [self.pairs[i][self.route]]

    def choose_route(self, i, meteors):
        """Which of the 2 routes to stop i: worlds with only some traits known, and the meteors on the way."""
        n, r = self.n, self.dice["routes"]
        zone = self.stops[i][1]
        chance = (n.flaw_near, n.flaw_mid, n.flaw_far)[zone]
        looks = [set(r.sample(range(5), n.seen)) for _ in self.pairs[i]]
        coin = r.random()
        if self.s.focus == "any":
            return int(coin < .5)
        cost = (2 if self.works("shield") else n.meteor_hits) * n.repair / n.load  # in loads, like a flaw

        def worth(k):
            hidden, total = [x for x in range(5) if x not in looks[k]], 0
            for bits in range(1 << len(hidden)):  # every world this could still be, and how likely it is
                w, p = list(self.pairs[i][k]), 1
                for j, x in enumerate(hidden):
                    w[x] = bool(bits >> j & 1)
                    p *= chance if w[x] else 1 - chance
                total += p * (self.people_for(i, w)[2] + sum(w))
            return total - cost * meteors[k]

        return max((0, 1), key=worth)

    def stop(self, i):
        n, s, r = self.n, self.s, self.dice["habit"]
        zone = self.stops[i][1]
        new = s.focus == "any"
        later = [t for t, _ in self.stops if t > self.t] + [self.end]
        gap = min(later) - self.t
        if self.ready_sats:
            self.ready_sats -= 1
            self.sats[i] = True
            for o in self.open_orders():
                o.sats += 1
        self.focus = "build" if s.focus == "buildcard" else s.focus
        if s.focus == "mix":
            self.focus = "grow" if self.crews < 9 else r.choice(["build", "research", "grow"])
        elif new:
            self.focus = r.choice(["build", "research", "grow", "scout", "rest"])
        if self.mood <= max(3, n.strike_at + 1) and not new:
            self.focus = "rest"
        if self.focus == "rest":
            self.trust(mood=n.rest_card)
        pair = self.worlds_here(i)
        world = r.choice(pair) if new else max(pair, key=lambda w: self.people_for(i, w)[2] + sum(w))
        people, met, _ = self.people_for(i, world)
        near = self.before and self.before["lab"] and self.works("antenna") and not new  # a newcomer builds its lab elsewhere
        self.know += n.probe * (n.near_antenna if near else 1)
        for o in self.open_orders():
            o.probes += 1
        for o in met:
            self.claim(o, self.my_grade(o, world, people))
        if people:
            self.crews -= people
            left = max(0, people - self.unfixed(world))
            self.colonies.append(dict(since=self.t, wrote=0, stop=i, zone=zone, left=left, asked=False, helped=False, order=bool(met)))
            self.trust(mood=-n.weak if left < 2 else n.clean if left == people else n.lossy)
            if left >= 2:
                self.events.append((self.t + self.call_after[i], "call", self.colonies[-1]))
            self.say(f"leaves {people} crews, {left} live")
        if s.bluff:
            for rv in self.rivals:
                rv.hurry = 1

        # Load: enough for the flight, then the next module, then a reserve, then materials.
        job = self.staff()
        ahead = 0 if new else {7: 3, 8: 6}.get(i + 1, 0)
        must = {k: max(0, -job[k]) * gap for k in ("food", "energy")}
        nice = {k: max(0, -job[k]) * (gap + s.spare + ahead) + (0 if new else gap // 2) for k in must}
        self.nice = nice
        self.fill(must, nice, n.loads + sum(world) * n.flaw_loads, new)
        if not self.hungry_lately and self.mood < n.calm_to:
            self.trust(mood=n.calm)
        self.hungry_lately = False

    def fill(self, must, nice, loads, new=False):
        n, r, have = self.n, self.dice["habit"], self.have
        ship, size = self.planned()
        goal = 0 if new else n.module + (size if sum(ship.values()) >= size else 0) + n.repair * self.all_broken()
        for k in must:
            extra = have[k] - nice[k] - n.load
            if extra > 0:
                have[k] -= extra
        fix = 0 if new else self.price("repair", None, None, self.staff())[0] * (self.all_broken() - sum(j["what"] == "repair" for j in self.jobs))
        for _ in range(loads):
            lack = {k: must[k] - have[k] for k in must}
            wish = {k: nice[k] - have[k] for k in must}
            if new and r.random() < .35:
                pick = r.choice(list(have))
            elif have["materials"] < fix and (self.broken["farm"] or self.broken["reactor"] or max(lack.values()) <= 0):
                pick = "materials"
            elif max(lack.values()) > 0:
                pick = max(lack, key=lack.get)
            elif not new and have["materials"] >= goal and max(wish.values()) > 0:
                pick = max(wish, key=wish.get)
            else:
                pick = "materials"
            self.st["harvest"] += self.store(pick, n.load)

    # ---------------------------------------------------------------- building in Chapter 1
    def wish_list(self):
        n, s = self.n, self.s
        new = s.focus == "any"
        ship, size = self.planned()
        job = self.staff(ship, size)
        nice = getattr(self, "nice", dict(food=0, energy=0))
        worried = self.hungry_lately if new else any(self.have[k] < nice[k] / 2 - 2 for k in nice)
        leak = min(job["food"], 0) + min(job["energy"], 0)
        life = "farm" if job["food"] <= job["energy"] else "reactor"
        out = []
        here = max(k for t, k in self.stop_at.items() if t <= self.t)
        if s.sats == 3 and here not in self.sats and here < 11 and not self.ready_sats and not self.busy("unit"):
            out.append("satellite")  # satellites before everything else
        if job["idle"] and leak < (0 if worried else -s.leak):
            out.append(life)
        orders = self.open_orders() if s.chase else []
        i = max(k for t, k in self.stop_at.items() if t <= self.t)
        sat_order = any(o.kind == "satellite" and o.sats < s.std for o in orders)
        due = s.sats == 2 or (s.sats == 1 and i not in self.sats) or sat_order
        if due and i < 11 and not self.ready_sats and not self.busy("unit"):
            out.append("satellite")
        for o in orders:
            top = max(1, s.std)
            if o.kind == "build" and size < 13 + n.build_step * o.zone + top:
                out.append("hex")
            if o.kind == "grow" and self.crews + 2 >= ship["homes"] * n.room and ship["homes"] * n.room < 11 + top:
                out.append("homes")
        if self.crews >= ship["homes"] * n.room and (job["idle"] < 2 or new or s.focus == "grow"):
            out.append("homes")
        if job["idle"] and ship["lab"] < s.labs:
            out.append("lab")
        if s.shield and not ship["shield"]:
            out.append("shield")
        if job["idle"] and leak < 0:
            out.append(life)
        if s.focus == "build" and size < 24:
            out.append("hex")
        if not new and not ship["shield"]:
            out.append("shield")
        return list(dict.fromkeys(out)), ship, size, job

    def build(self):
        """Down the wish list: start what fits, and keep back the price of what must wait."""
        n, self.now = self.n, self.staff()
        self.do_repairs()
        started = chose = False
        for _ in range(4):
            wish, ship, size, job = self.wish_list()
            spare = 0
            for what in wish:
                kept = max(spare, 0 if what in ("farm", "reactor") or self.s.focus == "any" else n.repair)
                cost, adds = self.price(what, ship, size, self.now)
                lane = "unit" if what == "satellite" else "yard"
                if not self.busy(lane) and self.have["materials"] >= kept + cost:
                    others = [w for w in wish if w != what and self.have["materials"] >= self.price(w, ship, size, self.now)[0]]
                    chose = chose or bool(others)
                    self.start("hex" if what == "hex" else what, cost, adds)
                    started = True
                    break
                spare += cost
            else:
                break
        return started, chose

    # ---------------------------------------------------------------- Chapter 1
    def letter(self):
        """On a turn without other news, a strong colony writes and offers a load. An unhappy crew lets it keep the load."""
        for c in self.colonies:
            if c["left"] >= 2 and c["wrote"] < self.n.letters and self.t >= c["since"] + 3 * (1 + c["wrote"]):
                c["wrote"] += 1
                self.st["letters"] += 1
                if self.mood < self.n.calm_to:
                    self.trust(mood=self.n.calm)
                else:
                    self.store(min(self.have, key=self.have.get), self.n.load)
                self.say("a colony sends good news")
                return True
        return False

    def chapter1(self):
        n = self.n
        self.danger, self.guns, self.wound = False, 0, 0
        self.before = self.staff()
        turns = silent = 0
        for self.t in range(1, self.end):
            t, asks = self.t, False
            self.cradle_acts()
            if self.finish_jobs():
                asks = True
            for e in [e for e in self.events if e[0] <= t]:
                self.events.remove(e)
                asks = True
                self.news(e[1], e[2])
            if t in self.stop_at:
                asks = True
                self.stop(self.stop_at[t])
            self.refusals()
            self.defend()
            could = False
            for o in self.open_orders():
                if o.kind in ("colony", "heavy") and t in self.stop_at:
                    g = max(self.my_grade(o, w, p) for w in self.worlds_here(self.stop_at[t]) for p in range(3, 7) if p <= max(3, self.crews - 4))
                else:
                    g = self.my_grade(o)
                if 0 < g < 3 and not o.known:
                    could = True
            self.st["now_or_wait"] += could
            for o in self.open_orders():
                if o.kind not in ("colony", "heavy"):
                    g = self.my_grade(o)
                    if self.wants(o, g):
                        self.claim(o, g)
                        asks = True
            started, _ = self.build()
            asks = asks or started
            self.rivals_act()
            asks = self.year() or asks
            if self.rules["crises"] == "ship":
                if self.coming and self.coming[0] == t:
                    self.crisis(self.coming[1])
                    asks = True
                if t in self.stop_at and (t > 1 or self.rules["routes"] == "two"):
                    self.crisis_ahead(self.stop_at[t])
            elif t in self.crises:
                hit = self.crises[t]
                self.damage((hit + 1) // 2 if self.works("shield") else hit)
                self.say(f"a crisis breaks {hit} hexes, less with a shield")
                asks = True
            if not asks and not self.lost:
                asks = self.letter()
            turns += 1
            silent += not asks
            self.st["low"] += self.mood <= 3
            self.st["high"] += self.mood >= 9
            self.check()
            if self.lost:
                break
        st = self.st
        st.update(turns1=self.t, silent=silent / max(1, turns), decided=sum(o.decided is not None for o in self.orders),
                  sent=len(self.orders), expired=sum(o.decided is not None and o.winner is None for o in self.orders),
                  wins=sum(o.winner == "you" for o in self.orders), perfect=sum(o.winner == "you" and o.grade == 3 for o in self.orders),
                  claims=sum(o.mine is not None for o in self.orders), rival_first=sum(bool(o.known or o.blind) for o in self.orders),
                  strong=sum(c["left"] >= 2 for c in self.colonies), weak=sum(c["left"] < 2 for c in self.colonies),
                  friends=sum(c["helped"] for c in self.colonies), hull1=self.hull, crews1=self.crews, tech1=sum(self.tech), mats1=self.have["materials"],
                  cradle1=self.cradle, mood1=self.mood, sats1=len(self.sats), lost1=self.lost, chain=self.chained())
        done = [o for o in self.orders if o.decided is not None]
        st.update(per_order=sum(o.decided - o.sent for o in done) / max(1, len(done)),
                  first_claims=sum(getattr(o, "first_by", "") == "you" for o in self.orders),
                  rated=sum(o.grade for o in done if o.winner == "you"),
                  late_loss=sum(o.mine is not None and o.winner not in (None, "you") for o in self.orders))
        st["rival_wins"] = {r.name: sum(o.winner == r.name for o in self.orders) for r in self.rivals}
        st["friend_zones"] = [sum(c["helped"] and c["zone"] == z for c in self.colonies) for z in range(3)]
        return self.lost

    def grown(self, o, t=None):
        """Containers on top, because nobody claimed the order for a while."""
        rise = self.n.rise * (self.rules["rich"] == "no" or getattr(o, "first_by", "you") != "you" or (o.sent_as or 2) > 1)
        return min(self.n.rise_max, ((o.first if t is None else t) - max(1, o.sent)) // rise) if rise else 0

    def news(self, kind, x):
        n = self.n
        if kind == "order":
            x.heard = self.t
            self.say(f"order: {x.kind}")
        elif kind == "claim":
            o, who, grade, end = x
            if not o.result_known:
                o.known_end = end
                if self.rules["file"] == "news" or self.chained():
                    o.known = max(o.known, grade)
                else:
                    o.blind = max(o.blind, grade)
                self.st["heard"] += 1
                self.say(f"{who} claimed {o.kind}: {('', 'valid', 'good', 'perfect')[grade]}, decided on turn {end}")
        elif kind == "result":
            x.result_known = True
            if x.winner == "you":
                self.trust(cradle=n.order_won)
                if self.cradle > 0:
                    for _ in range(x.grade + self.grown(x) * (self.rules["pot"] == "no")):
                        self.st["boxes"] += self.store(min(self.have, key=self.have.get), n.box)
            for _ in range(n.first + self.grown(x) * (self.rules["pot"] == "yes") if x.winner and x.first_by == "you" and self.rules["soon"] == "no" else 0):
                self.st["boxes"] += self.store(min(self.have, key=self.have.get), n.box)
            if x.winner is None and not x.refused:
                self.trust(cradle=-n.order_expired)
            for r in self.rivals:
                r.beaten += x.winner == "you" and x.i in r.claimed
            self.say(f"{x.kind} won by {x.winner}")
        elif kind == "first":
            for _ in range(n.first + self.grown(x) * (self.rules["pot"] == "yes")):
                self.st["boxes"] += self.store(min(self.have, key=self.have.get), n.box)
            self.say(f"first with {x.kind}")
        elif kind == "call":
            price = n.call + n.call_step * self.calls
            self.calls += 1
            self.st["calls"] += 1
            x["asked"] = True
            extra = n.halden_extra if self.rules["player"] == "Halden" else 0
            kind = max(self.have, key=self.have.get)
            need = price + (extra if kind == "materials" else 0) + (4 if self.s.help_colonies else 0)
            if self.have[kind] >= need and self.have["materials"] >= extra:
                self.have[kind] -= price
                self.have["materials"] -= extra
                x["helped"] = True
                self.st["answered"] += 1
                self.trust(mood=n.helped)
            else:
                self.trust(mood=-n.ignored)
            self.say(f"a colony calls for {price}: {'helped' if x['helped'] else 'ignored'}")

    def check(self):
        assert min(self.have.values()) >= 0 and sum(self.have.values()) <= self.hull * self.n.hold, (self.t, self.have, self.hull)
        assert sum(self.built.values()) + sum(j["what"] in self.built and not j["hex"] for j in self.jobs) <= self.hull, (self.t, self.built, self.hull)
        assert sum(j["lane"] == "yard" for j in self.jobs) <= 1 and sum(j["lane"] == "unit" for j in self.jobs) <= 1
        assert all(0 <= self.broken[k] <= self.built.get(k, 99) for k in self.broken), (self.t, self.broken, self.built)

    def new_squad(self):
        pass  # the war module replaces this


def hit(n, diff):
    return round(n.hit * math.exp(n.hit_slope * diff))


AROUND = [(1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1)]
REACH = {k: sorted([(q, r) for q in range(-k, k + 1) for r in range(-k, k + 1) if abs(q + r) <= k],
                   key=lambda h: max(abs(h[0]), abs(h[1]), abs(h[0] + h[1]))) for k in range(1, 8)}


def dist(a, b):
    q, r = a[0] - b[0], a[1] - b[1]
    return max(abs(q), abs(r), abs(q + r))


class Campaign(Game):
    def hexat(self, col, row):
        return (col, row - (col >> 1))

    def inside(self, h):
        return 0 <= h[0] <= self.width and 0 <= h[1] + (h[0] >> 1) < self.n.rows

    # ---------------------------------------------------------------- setup
    def war_setup(self):
        n, r = self.n, self.dice["war"]
        self.war_on, self.danger, self.focus = True, True, "none"
        self.jobs = [j for j in self.jobs if j["what"] in self.built or j["what"] in ("hex", "repair")]
        self.home = self.hexat(2, n.rows // 2)
        self.where = [self.hexat(2 + n.gap * (i + 1) + (n.gap if i > 7 else 0), r.randint(1, n.rows - 2)) for i in range(12)]
        self.width = self.where[11][0] + n.gap
        self.far_from, self.mid_from = self.where[8][0] - 2, self.where[4][0] - 2
        self.rocks = {self.hexat(c, w) for c in range(self.width + 1) for w in range(n.rows) if r.random() < n.asteroids} - set(self.where) - {self.home}
        self.ship = SimpleNamespace(kind="ship", pos=self.hexat(self.width, n.rows // 2), acted=False)
        self.wound = n.per_module * self.all_broken()
        self.squads, self.foes, self.fixed = [], [], []
        for zone, count in ((2, n.patrols_far), (1, n.patrols_mid), (0, n.patrols_near)):
            low, high = {2: (self.far_from, self.where[10][0]), 1: (self.mid_from, self.far_from - 3), 0: (6, self.mid_from - 1)}[zone]
            for _ in range(count):
                self.add_foe("fleet", self.free(self.hexat(r.randint(low, high), r.randrange(n.rows))))
        rivals = sorted(self.rivals, key=lambda x: -x.beaten - (x.name in self.lied_to()))
        self.add_foe("hunter", self.free(self.hexat(self.mid_from + 6, r.randrange(n.rows))))
        self.ally = rivals[1].name not in self.lied_to()
        for k in range(n.relays):
            spot = [(4, 0), (0, 4), (4, -4), (2, 2)][k % 4]
            row = max(0, min(n.rows - 1, spot[1] + spot[0] // 2 + n.rows // 2))
            self.fixed.append(SimpleNamespace(kind="relay", pos=self.hexat(2 + spot[0], row), hp=n.relay_health))
        self.capital = SimpleNamespace(kind="cradle", pos=self.home, hp=n.cradle_health)
        self.fixed.append(self.capital)
        self.visited, self.reports, self.blind, self.landed, self.first_wins = set(), [], -1, None, set()
        self.known_pos, self.old, self.faked, self.resting, self.w = self.ship.pos, [], set(), 0, 0
        self.fought = self.shot = False
        self.w1 = dict(attacks=0, dealt=0, taken=0, squads_lost=0, joined=0, paid=0, bought=0, war_repairs=self.st["repairs"], max_squads=0,
                       rest=0, surprised=0, foes_met=0, seen_by=0, assault=None, killed=0)

    def lied_to(self):
        return {r.name for r in self.rivals} if self.s.bluff else set()

    def add_foe(self, kind, pos):
        self.foes.append(SimpleNamespace(kind=kind, pos=pos, hp=self.n.health, target=None, fooled=-1, warned=not self.rules["unwarned"]))

    def taken(self):
        return {u.pos for u in [self.ship, *self.squads, *self.foes, *[f for f in self.fixed if f.hp > 0]]}

    def free(self, pos):
        used = self.taken() if hasattr(self, "fixed") else set()
        for k in (1, 3, 6):
            for dq, dr in REACH[k]:
                h = (pos[0] + dq, pos[1] + dr)
                if self.inside(h) and h not in used:
                    return h
        return pos

    def new_squad(self):
        if len(self.squads) < self.n.max_squads:
            self.squads.append(SimpleNamespace(kind="squad", pos=self.free(self.ship.pos), hp=self.n.health, acted=True, hurt=False))
            self.w1["max_squads"] = max(self.w1["max_squads"], len(self.squads))

    # ---------------------------------------------------------------- strength and damage
    def ship_max(self):
        return self.hull * self.n.per_module

    def ship_hp(self):
        return self.ship_max() - self.wound

    def hp(self, u):
        return self.ship_hp() if u.kind == "ship" else u.hp

    def friendly(self, pos):
        return any(dist(pos, self.where[c["stop"]]) <= 1 for c in self.colonies if c.get("joined"))

    def loyal(self, pos):
        return any(dist(pos, self.where[c["stop"]]) <= 1 for c in self.colonies if c["left"] == 1)

    def base(self, u):
        n = self.n
        if u.kind == "ship":
            return n.ship_str + n.cannon_str * self.guns + (5 if self.tech[1] >= 3 else 0)
        if u.kind == "squad":
            return n.squad_str
        if u.kind == "hunter":
            return n.ship_str + n.cannon_str * max(2, self.built["cannon"])
        if u.kind == "fleet":
            return n.foe_far if u.pos[0] >= self.far_from else n.foe_mid if u.pos[0] >= self.mid_from else n.foe_near
        return n.relay_str if u.kind == "relay" else n.cradle_str

    def power(self, u, pos, against, attacks):
        """Strength of u standing at pos. The bonus for two units next to one enemy goes to the attacker."""
        n, mine = self.n, u.kind in ("ship", "squad")
        s = self.base(u)
        if mine and self.friendly(pos) or not mine and u.kind in ("fleet", "hunter") and self.loyal(pos):
            s += n.colony_str
        if attacks and mine and against.kind in ("fleet", "hunter") and not against.warned:
            s += self.rules["unwarned"]
        if attacks:
            others = [self.ship, *self.squads] if mine else self.foes
            if any(o is not u and dist(o.pos, against.pos) == 1 for o in others):
                s += n.flank
        elif pos in self.rocks:
            s += n.asteroid
        return s

    def hurt(self, u, amount):
        if u.kind != "ship":
            u.hp -= amount
            if u.hp <= 0 and u in self.squads:
                self.squads.remove(u)
                self.w1["squads_lost"] += 1
                self.trust(mood=-self.n.squad_trust)
                self.say("a squadron is destroyed")
            elif u.hp <= 0 and u in self.foes:
                self.foes.remove(u)
                self.w1["killed"] += 1
                self.salvage(u)
            return
        amount = -(-amount // 2) if self.works("shield") > 0 else amount
        amount = round(amount * (.75 if self.tech[1] >= 4 else 1))
        self.w1["taken"] += amount
        self.wound = min(self.ship_max(), self.wound + amount)
        self.damage(self.wound // self.n.per_module - self.all_broken())
        if self.ship_hp() < self.n.per_module:
            self.lost = "ship destroyed"

    def salvage(self, u):
        """A destroyed unit leaves supplies. The first one in each zone lifts the crew."""
        for _ in range(self.n.salvage):
            self.store(min(self.have, key=self.have.get), self.n.load)
        zone = 2 if u.pos[0] >= self.far_from else 1 if u.pos[0] >= self.mid_from else 0
        if zone not in self.first_wins:
            self.first_wins.add(zone)
            self.trust(mood=self.n.first_win)

    def fight(self, a, d, pos):
        """a attacks d from pos. Both take damage, unless a shoots."""
        n = self.n
        a.pos = pos
        x, y = self.power(a, pos, d, True), self.power(d, d.pos, a, False)
        deal, take = hit(n, x - y), hit(n, y - x)
        self.say(f"  {a.kind} {x} attacks {d.kind} {y}: deals {deal}, takes {take}")
        mine = a.kind in ("ship", "squad")
        if mine:
            self.w1["attacks"] += 1
            self.w1["dealt"] += deal
        for u in (a, d):
            if u.kind == "ship":
                self.fought = True
            if u.kind == "squad":
                u.hurt = True
        for u in (a, d):
            if u.kind in ("fleet", "hunter"):
                self.w1["surprised"] += mine and not u.warned
                u.warned = True
        self.hurt(d, deal)
        self.hurt(a, take)
        self.report(self.ship.pos if d.kind == "ship" or a.kind == "ship" else (a if mine else d).pos)

    # ---------------------------------------------------------------- news
    def relays_up(self):
        return any(f.kind == "relay" and f.hp > 0 for f in self.fixed)

    def report(self, pos):
        """Somebody saw the player. Cradle's answer reaches its fleets after the reaction time."""
        n = self.n
        if self.w < self.blind:
            return
        fast = (pos[0] < self.mid_from and self.relays_up()) or (not self.s.dark and self.chain)
        self.reports.append((self.w + (n.react_on if fast else n.react_off), pos))
        self.w1["seen_by"] += 1

    def known_foes(self):
        """Foes near our units are seen. News of the others is 1 or 2 turns old."""
        eyes = [self.ship.pos, *[s.pos for s in self.squads]] + [self.where[c["stop"]] for c in self.colonies if c.get("joined")]
        lag = 0 if self.tech[2] >= 4 else 1 if not self.s.dark and self.chain else 2
        seen, rumours = [], []
        for f in self.foes:
            if any(dist(f.pos, e) <= self.n.sight + 1 for e in eyes):
                seen.append(f)
        past = self.old[-lag] if lag and len(self.old) >= lag else [f.pos for f in self.foes]
        return seen, past

    # ---------------------------------------------------------------- the player's turn
    def risk(self, h):
        """How bad it is to stand here, as far as the player knows. Nothing, if we are as strong as what is near."""
        near = [p for p in self.rumours if dist(p, h) <= self.n.sight + self.n.speed]
        ours = 1.3 * self.guns / 4 + sum(q.hp for q in self.squads) / self.n.health
        return 0 if not self.s.dodge or len(near) <= ours else sum(self.n.sight + self.n.speed + 1 - dist(p, h) for p in near) * .7

    def step(self, u, goal, near=0):
        """Move u toward goal, up to its speed, stopping at distance near."""
        used = self.taken() - {u.pos}
        risk = self.risk if u.kind == "ship" and self.landed is None else (lambda h: 0)
        best = min((h for h in ((u.pos[0] + q, u.pos[1] + r) for q, r in REACH[self.n.speed]) if self.inside(h) and h not in used
                    and (self.assault and not (u.kind == "squad" and self.s.shy and self.capital.hp > 0) or dist(h, self.home) > self.n.cradle_range)),
                   key=lambda h: (abs(dist(h, goal) - near) + risk(h), dist(h, u.pos)), default=u.pos)
        u.pos = best

    def best_attack(self, targets):
        n, best = self.n, None
        used = self.taken()
        for u in [self.ship, *self.squads]:
            if u.acted:
                continue
            hp = self.hp(u)
            if u.kind == "ship" and hp < .3 * self.ship_max() or u.kind == "squad" and hp < 35:
                continue
            for e in targets:
                if dist(u.pos, e.pos) > n.speed + 1 or e.kind == "cradle" and u.kind == "squad" and self.s.shy:
                    continue
                spots = [h for h in ((e.pos[0] + q, e.pos[1] + r) for q, r in AROUND) if self.inside(h) and (h == u.pos or h not in used)
                         and dist(h, u.pos) <= n.speed and (e.kind == "cradle" or dist(h, self.home) > n.cradle_range or self.capital.hp <= 0)]
                if not spots:
                    continue
                spot = min(spots, key=lambda h: (h not in self.rocks, not self.friendly(h), dist(h, self.ship.pos), dist(h, u.pos)))
                deal = hit(n, self.power(u, spot, e, True) - self.power(e, e.pos, u, False))
                take = hit(n, self.power(e, e.pos, u, False) - self.power(u, spot, e, True))
                if u.kind == "ship" and self.works("shield") > 0:
                    take = -(-take // 2)
                kill = deal >= e.hp
                score = min(deal, e.hp) / 100 + .5 * kill + .15 * (1 - e.hp / n.health) - (1.1 if u.kind == "squad" else .8) * take / hp * 1.0
                if take >= hp:
                    score -= 2
                if e.kind == "cradle":
                    score += .6 if u.kind == "ship" else 0
                if e.kind == "relay":
                    score += .3
                if best is None or score > best[0]:
                    best = (score, u, e, spot)
        return best if best and best[0] > 0 else None

    def visit(self):
        """At a stop: harvest once, and meet the colony."""
        n = self.n
        for i, h in enumerate(self.where):
            if i in self.visited or dist(h, self.ship.pos) > 1:
                continue
            self.visited.add(i)
            if not self.hungry_lately and self.mood < n.calm_to:  # the same slow recovery as in Chapter 1
                self.trust(mood=n.calm)
            self.hungry_lately = False
            quiet, self.danger = self.danger, True  # plan for a fight, not for a quiet flight
            job, self.danger = self.staff(), quiet
            must = {k: max(4, -job[k] * 5) for k in ("food", "energy")}
            nice = {k: max(8, -job[k] * 9) for k in must}
            for c in self.colonies:
                if c["stop"] != i or c["left"] < 2:
                    continue
                short = len(self.squads) < n.max_squads
                if c["helped"]:
                    c["joined"] = True
                    self.w1["joined"] += 1
                    self.trust(mood=n.joins)
                    for _ in range(4):
                        self.store(min(self.have, key=self.have.get), n.gift // 4)
                    if short:
                        self.new_squad()
                elif self.s.pay and short and len(self.squads) < self.s.mass + 1:
                    kind = max(self.have, key=self.have.get)
                    if self.have[kind] >= n.neutral:
                        self.have[kind] -= n.neutral
                        c["joined"] = True
                        self.w1["paid"] += 1
                        self.new_squad()
            self.fill(must, nice, n.loads + sum(max(self.pairs[i], key=sum)) * n.flaw_loads)

    def arm(self):
        """One building and one unit at a time, repairs as the rule allows."""
        n, s = self.n, self.s
        self.now = self.staff()
        self.do_repairs()
        spare = n.repair * 2
        self.danger = True
        if not self.busy("yard"):
            ship, size = self.planned()
            friends = sum(c["left"] >= 2 and c["helped"] and c["stop"] not in self.visited for c in self.colonies)
            want = frm = None
            old = [k for k in ("telescope", "lab", "workshop") if self.works(k) > 0 and not (k == "workshop" and s.buy and not ship["bay"])]
            if len(self.visited) >= 8 and not ship["barracks"] and self.works("homes") > 0:
                want, frm = "barracks", "homes"
            elif ship["cannon"] >= min(2, s.cannons) and s.buy and not ship["bay"] and len(self.squads) + friends < s.mass and self.works("workshop"):
                want, frm = "bay", "workshop"
            elif ship["cannon"] < s.cannons:
                want = "cannon"
                frm = None if sum(ship.values()) < size else old[0] if old else None
            job = self.staff(ship, size)
            full = job["farm"] + job["reactor"] >= ship["farm"] + ship["reactor"]
            if s.farms and ship["cannon"] >= 2 and (job["idle"] or full) and min(job["food"], job["energy"] + 4) < -2:
                want, frm = ("farm" if job["food"] < job["energy"] + 4 else "reactor"), None
                if sum(ship.values()) >= size and old:
                    frm = old[0]
            if want:
                cost, adds = self.price(want, ship, size, self.now)
                if frm:
                    cost, adds = max(2, n.change - (n.shop if self.now["workshop"] else 0)), 0
                if self.have["materials"] >= cost + spare:
                    self.start(want, cost, adds, frm)
                    if want == "barracks":
                        self.trust(mood=-n.bar_trust)
        can = self.works("bay") > 0 and not self.busy("unit") and self.w1["bought"] < self.n.bay_max
        if can and len(self.squads) < min(n.max_squads, s.mass + 1) and self.crews >= 7:
            pay = 1 + n.bay_step * self.w1["bought"]
            if self.have["materials"] >= n.bay_price + spare and self.crews >= 6 + pay:
                self.crews -= pay
                self.start("squadron", n.bay_price, 0)
                self.w1["bought"] += 1

    def player_turn(self):
        n, s = self.n, self.s
        for u in [self.ship, *self.squads]:
            u.acted = False
        seen, rumours = self.known_foes()
        self.rumours = rumours = [f.pos for f in seen] + [p for p in rumours if min([dist(p, u.pos) for u in [self.ship, *self.squads]]) > n.sight + 1]
        self.danger = any(dist(p, self.ship.pos) <= 7 for p in rumours) or bool(seen) or self.assault
        self.guns = min(self.staff()["cannon"], self.have["energy"] // max(1, n.cannon_energy))
        self.w1["foes_met"] = max(self.w1["foes_met"], len(seen))
        zone = 2 if self.ship.pos[0] >= self.far_from else 1 if self.ship.pos[0] >= self.mid_from else 0
        close = [f for f in self.foes if f.kind == "fleet" and dist(f.pos, self.ship.pos) <= 8]
        if self.tech[2] >= 3 and zone not in self.faked and len(close) >= 2:
            self.faked.add(zone)
            for f in close:
                f.fooled = self.w + 4
        if s.help and self.w == 15:
            self.blind = self.w + 5
        self.fought_before, self.fought = self.fought, False
        todo = [i for i in range(11, -1, -1) if i not in self.visited]
        if s.skip and len(todo) > 1:  # keep stops with friends, and every stop while the stores are low
            friends = {c["stop"] for c in self.colonies if c["left"] >= 2 and (c["helped"] or s.pay)}
            full = min(self.have["food"], self.have["energy"]) > 15
            for i in todo[:-1]:
                if i in friends or not full:
                    break
                if self.where[i][0] >= self.ship.pos[0] - 2 * n.gap:
                    self.visited.add(i)
                    todo.remove(i)
        ratio = self.ship_hp() / self.ship_max()
        team = [ratio, *[q.hp / n.health for q in self.squads]]
        health = min(ratio, sum(team) / len(team))
        if not todo and not self.assault and (health > .75 or self.resting > 10):
            self.assault = True
            self.w1["assault"] = (self.w, len(self.squads), self.built["cannon"])
        targets = list(seen)
        if self.assault:
            relays = [f for f in self.fixed if f.kind == "relay" and f.hp > 0]
            targets += relays or ([self.capital] if self.capital.hp > 0 else [])
        while True:
            a = self.best_attack(targets)
            if not a:
                break
            _, u, e, spot = a
            u.acted = True
            self.fight(u, e, spot)
            targets = [x for x in targets if x.hp > 0]
            if self.lost:
                return
        # Move the ship, unless it fought. Wait and heal when hurt, or when too many are ahead.
        if not self.ship.acted:
            near = [f for f in seen if dist(f.pos, self.ship.pos) <= 5]
            if self.landed is not None:
                self.step(self.ship, self.home, 1)
            elif self.w <= s.prep and not near and not self.reports and self.built["cannon"] < s.cannons:
                pass  # arm first, as long as nobody saw us
            elif health < s.care and not near and self.resting < 8 and (
                    self.have["materials"] >= 2 * n.repair or self.friendly(self.ship.pos) or any(j["what"] == "repair" for j in self.jobs)):
                self.resting += 1
                self.w1["rest"] += 1
                spots = [self.where[c["stop"]] for c in self.colonies if c.get("joined") and dist(self.where[c["stop"]], self.ship.pos) <= 6]
                if spots:
                    self.step(self.ship, spots[0], 1)
            elif near and health < s.care:
                away = max(((self.ship.pos[0] + q, self.ship.pos[1] + r) for q, r in REACH[n.speed]),
                           key=lambda h: (self.inside(h) and h not in self.taken(), min(dist(h, f.pos) for f in near), h[0]))
                if self.inside(away) and away not in self.taken():
                    self.ship.pos = away
            else:
                self.resting = 0
                if todo:
                    goal, stand = self.where[todo[0]], 1
                    crowd = sum(dist(p, goal) <= 4 for p in rumours)
                    if crowd > len(self.squads) + 1 and self.held < 4:
                        self.held += 1
                        goal = self.ship.pos
                    else:
                        self.held = 0
                else:
                    relays = [f for f in self.fixed if f.kind == "relay" and f.hp > 0]
                    goal = min((f.pos for f in relays), key=lambda p: dist(p, self.ship.pos), default=self.home)
                    stand = 1 if self.capital.hp <= 0 or relays or health > .8 else n.cradle_range + 1
                self.step(self.ship, goal, stand)
        for q in self.squads:
            if not q.acted:
                if self.friendly(q.pos) and q.hp < 70:
                    continue
                self.step(q, self.ship.pos, 1)
        self.visit()
        self.arm()
        if (self.capital.hp <= 0 and self.landed is None and self.works("barracks") > 0 and self.crews > n.land + 1
                and dist(self.ship.pos, self.home) == 1):
            self.landed = self.w
            self.crews -= n.land
            self.say("lands on Cradle")

    # ---------------------------------------------------------------- the enemy's turn
    def enemy_turn(self):
        n = self.n
        due = [p for w, p in self.reports if w <= self.w]
        self.reports = [x for x in self.reports if x[0] > self.w]
        if due:
            self.known_pos = due[-1]
            fleets = sorted((f for f in self.foes if f.kind == "fleet"), key=lambda f: dist(f.pos, due[-1]))
            for f in fleets[:n.sent] + [f for f in self.foes if f.kind == "hunter"]:
                f.target, f.warned = due[-1], True
        mine = [self.ship, *self.squads]
        for c in self.colonies:  # loyal colonies and Cradle's stations see us too
            if c["left"] == 1 and dist(self.where[c["stop"]], self.ship.pos) <= n.sight:
                self.report(self.ship.pos)
        for f in list(self.foes):
            if f.hp <= 0 or self.lost:
                continue
            if f.kind == "hunter" and f.hp < 40:
                homes = [self.where[c["stop"]] for c in self.colonies if c["left"] == 1] or [self.home]
                self.move_foe(f, min(homes, key=lambda h: dist(h, f.pos)), 1)
                f.hp = min(n.health, f.hp + n.colony_heal * 2)
                continue
            if not f.warned:
                continue
            sight = 1 if f.fooled > self.w else n.sight
            mine = [self.ship, *self.squads]
            see = [u for u in mine if dist(u.pos, f.pos) <= sight + (n.speed if sight > 1 else 0) and dist(u.pos, f.pos) <= sight + 1]
            if see:
                def worth(u):
                    d = hit(n, self.base(f) - self.base(u))
                    return (d >= self.hp(u), d / max(1, self.hp(u)), -dist(u.pos, f.pos))
                used = self.taken()
                for u in sorted(see, key=worth, reverse=True):
                    spots = [h for h in ((u.pos[0] + q, u.pos[1] + r) for q, r in AROUND) if self.inside(h) and (h == f.pos or h not in used)
                             and dist(h, f.pos) <= n.speed]
                    if spots:
                        self.fight(f, u, min(spots, key=lambda h: (h not in self.rocks, dist(h, f.pos))))
                        break
                else:
                    self.move_foe(f, see[0].pos, 1)
                    self.report(see[0].pos)
            elif f.fooled > self.w:
                self.move_foe(f, self.home, 2)
            elif f.target:
                self.move_foe(f, f.target, 0)
                if dist(f.pos, f.target) <= 1:
                    f.target = None
        if self.capital.hp > 0 and not self.lost:
            near = [u for u in [self.ship, *self.squads] if dist(u.pos, self.home) <= n.cradle_range]
            if near:
                u = max(near, key=lambda u: hit(n, n.cradle_str - self.base(u)) / max(1, self.hp(u)))
                d = hit(n, n.cradle_str - self.power(u, u.pos, self.capital, False))
                self.say(f"  Cradle shoots a {u.kind} for {d}")
                if u.kind == "ship":
                    self.fought = True
                else:
                    u.hurt = True
                self.hurt(u, d)
            self.capital.hp = min(n.cradle_health, self.capital.hp + n.cradle_heals)

    def move_foe(self, f, goal, near):
        used = self.taken() - {f.pos}
        f.pos = min((h for h in ((f.pos[0] + q, f.pos[1] + r) for q, r in REACH[self.n.speed]) if self.inside(h) and h not in used),
                    key=lambda h: (abs(dist(h, goal) - near), dist(h, f.pos)), default=f.pos)

    # ---------------------------------------------------------------- the war
    def war(self):
        n = self.n
        self.war_setup()
        self.assault, self.held, self.chain = False, 0, self.chained()
        self.guns, won = 0, False
        k = self.rules["friends"]
        if k is not None:
            good = [c for c in self.colonies if c["left"] >= 2]
            self.st["enough"] = len(good) >= 4
            for j, c in enumerate(good):
                c["helped"] = j < k
        self.say(f"WAR. hull {self.hull}, crews {self.crews}, stores {self.have}, friends {sum(c['helped'] for c in self.colonies)}, tech {self.tech}")
        for self.w in range(1, n.war_limit + 1):
            self.t += 1
            self.finish_jobs()
            if self.ally and self.ship.pos[0] < self.far_from:
                self.ally = False
                self.new_squad()
            for q in self.squads:
                q.hurt = False
            self.player_turn()
            if not self.lost:
                self.enemy_turn()
            if not self.lost:
                self.year()
            self.old.append([f.pos for f in self.foes])
            if self.lost:
                break
            for q in self.squads:
                back = (0 if q.hurt or q.acted else n.squad_rest + (10 if self.tech[0] >= 3 else 0)) + (n.colony_heal if self.friendly(q.pos) else 0)
                q.hp = min(n.health, q.hp + back)
            if self.friendly(self.ship.pos) and self.wound:
                gone = min(self.wound, n.colony_heal)
                self.wound -= gone
                while self.all_broken() > self.wound // n.per_module:
                    self.broken[max(self.broken, key=self.broken.get)] -= 1
            if self.w % n.fleet_every == 0 and self.relays_up() and self.w >= self.blind and self.w > n.grace * self.cradle:
                self.add_foe("fleet", self.free(self.home))
                self.foes[-1].target, self.foes[-1].warned = self.known_pos, True
            if n.convoy_load and self.w % n.convoy == 0:
                for _ in range(n.convoy_load * sum(bool(c.get("joined")) for c in self.colonies)):
                    self.store(min(self.have, key=self.have.get), n.load)
            self.check()
            assert all(q.hp > 0 for q in self.squads) and all(f.hp > 0 for f in self.foes)
            assert self.all_broken() == self.wound // n.per_module, (self.all_broken(), self.wound)
            self.say(f"war {self.w}: ship {self.ship_hp()}/{self.ship_max()} at {self.ship.pos[0]}, squads {[q.hp for q in self.squads]}, "
                     f"foes {[(f.kind[0], f.pos[0], f.hp) for f in self.foes]}, {self.have}, crews {self.crews}, guns {self.guns}")
            if self.landed is not None:
                if dist(self.ship.pos, self.home) > 2:
                    self.landed = self.w
                if self.w - self.landed >= n.hold_turns:
                    won = True
                    break
        self.st.update(self.w1, won=won, lost2=self.lost, war_turns=self.w, war_repairs=self.st["repairs"] - self.w1["war_repairs"],
                       reached=self.ship.pos[0] if not won else 0, squads_end=len(self.squads), total=self.t,
                        relays_left=sum(f.kind == "relay" and f.hp > 0 for f in self.fixed),
                       union=won and sum(bool(c.get("joined")) for c in self.colonies) >= 3)
        self.say(f"END: {'won' if won else self.lost or 'not decided'}")

    def play(self):
        self.st.update(won=False, war_turns=None, lost2=None)
        if not self.chapter1():
            self.war()
        return self.st


# -------------------------------------------------------------------- the report
def campaigns(job):
    style, first, games, changes, rules = job
    n = numbers(**changes)
    return [Campaign(seed, STYLES[style], n, rules).play() for seed in range(first, first + games)]


def read_tries(args, changes, rules):
    """Take name=value pairs off the front of args. Numbers go to changes, rules to rules."""
    known = {**vars(numbers()), **RULES}
    while args and not args[0].startswith("--"):
        k, v = args.pop(0).split("=", 1)
        if k not in known:
            sys.exit(f"--try: no number or rule called '{k}'. See campaign.py --names")
        (rules if k in RULES else changes)[k] = v if re.search("[a-z]", v) else float(v) if "." in v else int(v)


def main():
    args, games, first, changes, rules = sys.argv[1:], 200, 0, {}, {}
    while args:
        flag = args.pop(0)
        if flag == "--games":
            games = int(args.pop(0))
        elif flag == "--from":
            first = int(args.pop(0))
        elif flag == "--names":
            for k, v in {**vars(numbers()), **RULES}.items():
                print(f"{k} = {v}" + ("   (a guess)" if k in ASSUMED else "   (a rule)" if k in RULES else ""))
            return
        elif flag == "--try":
            read_tries(args, changes, rules)
        elif flag == "--log":
            style, seed, lines = args.pop(0), int(args.pop(0)), []
            Campaign(seed, STYLES[style], numbers(**changes), rules, lines).play()
            print("\n".join(lines))
            return
        else:
            sys.exit(__doc__)
    with ProcessPoolExecutor(max(1, min(8, (os.cpu_count() or 2) * 2 // 3))) as pool:
        step = max(1, games // 4)
        jobs = [(s, first + k, min(step, games - k), changes, rules) for s in STYLES for k in range(0, games, step)]
        runs = {s: [] for s in STYLES}
        for (style, *_), part in zip(jobs, pool.map(campaigns, jobs)):
            runs[style] += part
    war = {s: [x for x in v if x["war_turns"]] for s, v in runs.items()}
    rows = [
        ("Chapter 1", None),
        ("Lost the ship before the war, %", lambda s: 100 * mean(bool(x["lost1"]) for x in runs[s])),
        ("Orders decided, of 6", lambda s: mean(x["decided"] for x in runs[s])),
        ("Orders you won", lambda s: mean(x["wins"] for x in runs[s])),
        ("Claims sent", lambda s: mean(x["claims"] for x in runs[s])),
        ("... to beat a rival you heard of", lambda s: mean(x["answered_late"] for x in runs[s])),
        ("Turns with 'claim now, or wait?'", lambda s: mean(x["now_or_wait"] for x in runs[s])),
        ("Turns that ask nothing, %", lambda s: 100 * mean(x["silent"] for x in runs[s])),
        ("Strong colonies", lambda s: mean(x["strong"] for x in runs[s])),
        ("Friends: calls you answered", lambda s: mean(x["friends"] for x in runs[s])),
        ("The war", None),
        ("Won the war, %", lambda s: 100 * mean(x["won"] for x in war[s])),
        ("Ship destroyed, %", lambda s: 100 * mean(x["lost2"] == "ship destroyed" for x in war[s])),
        ("Mutiny, or nobody left, %", lambda s: 100 * mean(x["lost2"] in ("mutiny", "nobody left") for x in war[s])),
        ("Reached Cradle, %", lambda s: 100 * mean(bool(x["assault"]) for x in war[s])),
        ("Most squadrons at once", lambda s: mean(x["max_squads"] for x in war[s])),
        ("Turns of war", lambda s: mean(x["war_turns"] for x in war[s])),
        ("Turns in the whole campaign", lambda s: mean(x["total"] for x in war[s])),
    ]
    print(f"{games} campaigns per style" + (f", trying {({**changes, **rules})}" if changes or rules else ""))
    print(" " * 34 + "".join(f"{s:>9}" for s in STYLES))
    for name, get in rows:
        print(f"{name:<34}" + "".join(f"{get(s):>9.1f}" for s in STYLES) if get else f"\n{name}")


if __name__ == "__main__":
    main()
