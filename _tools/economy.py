#!/usr/bin/env python3
"""Play Chapter 1 thousands of times with the economy numbers in design/, and check the targets.

    python3 -I _tools/economy.py                      check the numbers as written
    python3 -I _tools/economy.py --try "Farm=4" ...   try a number without editing the design
    python3 -I _tools/economy.py --games 200          fewer games, faster (default 1000 per style)

The numbers live in the tables of the design files named in SOURCES, never here. A row that is
renamed or missing stops the run and is named. Exit 1 if a target in economy.md is missed.
What the simulation leaves out is listed in research/economy-simulation.md. Standard library only.
"""
import os
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ("design/city-ship.md", "design/economy.md", "design/focus-cards.md", "design/star-map.md", "design/trust.md",
           "design/crises.md")
SIGNED = ("A strong colony, but people died",)  # keeps its minus sign. Every other number is read without it

# How each style plays. labs: labs wanted. flaws: most unfixed flaws accepted for a colony. keep: crews
# that stay aboard. leak: units lost per turn before it builds farms and reactors first. spare: extra
# turns of food and energy it loads. win: chance to win an order (three companies, so 33% is average). first: chance to
# be the first to claim it, taken from campaign.py (the Miner's is a guess).
STYLES = {
    "Steady":   dict(labs=1, flaws=2, keep=8, sats=1, shield=1, leak=3, spare=2, win=.37, first=.58, focus="mix"),
    "Settler":  dict(labs=1, flaws=3, keep=6, sats=0, shield=0, leak=5, spare=1, win=.40, first=.65, focus="grow"),
    "Builder":  dict(labs=1, flaws=0, keep=12, sats=1, shield=1, leak=3, spare=2, win=.33, first=.46, focus="build"),
    "Scholar":  dict(labs=3, flaws=1, keep=9, sats=1, shield=0, leak=4, spare=2, win=.33, first=.55, focus="research"),
    "Turtle":   dict(labs=1, flaws=0, keep=14, sats=0, shield=1, leak=0, spare=5, win=.20, first=.21, focus="mix"),
    "Miner":    dict(labs=1, flaws=0, keep=9, sats=0, shield=1, leak=3, spare=2, win=.30, first=.45, focus="build"),
    "Newcomer": dict(labs=1, flaws=3, keep=5, sats=1, shield=1, leak=8, spare=0, win=.27, first=.48, focus="any"),
    "Anyone":   None,  # a new random mix of the habits above in every game
}
PLANNED = [s for s in STYLES if s != "Newcomer"]
FARM_TECH = 3  # the tech level, counted over all branches, that brings better farms
FLAW_CHANCE = (.5, .4, .25)  # Near, Middle, Far: "poor planets", "better planets", "the best planets"


def read_tables():
    """Every table row in the SOURCES: first cell -> second cell."""
    rows = {}
    for name in SOURCES:
        for line in (ROOT / name).read_text(encoding="utf-8").splitlines():
            line = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", line)  # links as their text
            cells = [c.strip().replace("**", "") for c in line.strip().strip("|").split("|")]
            if line.startswith("|") and len(cells) > 1 and not set(cells[0]) <= set("-: "):
                rows.setdefault(cells[0], cells[1])
    return rows


class Numbers:
    def __init__(self, rows, tries):
        self.rows, self.tries, self.seen = rows, tries, {}

    def __call__(self, label, nth=0):
        key = (label, nth)
        if key not in self.seen:
            if label in self.tries and nth == 0:
                self.seen[key] = self.tries[label]
            else:
                found = re.findall(r"-?\d+" if label in SIGNED else r"\d+", self.rows.get(label, ""))
                if len(found) <= nth:
                    sys.exit(f"no number for '{label}' in {' or '.join(SOURCES)}")
                self.seen[key] = int(found[nth])
        return self.seen[key]


def play(style, seed, n):
    r, luck, trouble = random.Random(f"{style}{seed}"), random.Random(f"first{style}{seed}"), random.Random(f"crisis{style}{seed}")
    s = STYLES[style] or dict(
        labs=r.randint(1, 3), flaws=r.randint(0, 3), keep=r.randint(6, 13), sats=r.randint(0, 1),
        shield=r.randint(0, 1), leak=r.randint(1, 6), spare=r.randint(1, 4), win=r.uniform(.2, .45), first=r.uniform(.2, .65),
        focus=r.choice(["mix", "grow", "build", "research"]))
    new = style == "Newcomer"
    hull, crews = n("Hull at launch"), n("Crews at launch")
    have = {"food": n("Food at launch"), "energy": n("Energy at launch"), "materials": n("Materials at launch")}
    built = dict(homes=2, farm=2, reactor=2, workshop=1, lab=1, antenna=1, telescope=1, shield=0)
    module, sat_price, repair = n("Any module"), n("Satellite"), n("Repair one broken hex")
    call_first, call_step = n("First colony call"), n("Each later call")
    load, box = n("One load"), n("One sealed container")
    know = tech = grow = broken = short = strong = joined = failed = sats = calls_made = 0
    cradle = mood = n("Both bars at launch")
    top, calm = n("Both bars, at most"), n("A stop with nobody hungry since the last one", 1)
    waiting, hungry_lately = [], False
    here, refused = [r.random() < FLAW_CHANCE[0] for _ in range(5)], 0
    hazard, coming, last, sick, shut = -1, None, None, -1, -1  # sick, shut: the last turn that people rest or a reactor is off
    lost_beds = 2 if new else 0  # a newcomer builds homes next to loud modules, as in a random layout
    jobs, slot_free = [], 0  # jobs: (turn it is done, what, adds a hull hex). slot_free: the building slot
    log = dict.fromkeys("lost hungry dark forced stops idle stuck all harvest boxes left_behind spent sats mined calls "
                        "answered at12 at14".split(), 0)
    flow, turns = [0, 0, 0], [0, 0, 0]

    # Twelve stops, four per zone, then the last order. The void is one long jump.
    path, t = [], 1
    for zone in range(3):
        for i in range(4):
            path.append((t, zone))
            t += n("Void") + 1 if (zone, i) == (1, 3) else r.randint(n("Jump"), n("Jump", 1))
    end, stops, times = t, dict(path), [x for x, _ in path] + [t]
    order_turns = [r.randint(9, 12) + 9 * i + (6 if i > 3 else 0) for i in range(6)]

    def fixes():
        return min(4, tech // 2)

    def planned_ship():
        """The modules and the hull once every job that is paid for is done."""
        ship, size = dict(built), hull
        for _, what, adds_hex in jobs:
            size += adds_hex
            if what in ship:
                ship[what] += 1
        return ship, size

    def staff(built=built, size=None):
        """Farms and reactors first while they are needed, then labs, then the workshop."""
        always = built["homes"] + built["antenna"] + built["telescope"] + built["shield"]
        engines = -(-(size or hull) // n("Engines", 1))
        per_farm = n("Farm") + (n("Better farms") if tech >= FARM_TECH else 0)
        f = a = lab = w = 0
        hands = crews + (mood >= n("Devoted")) - (mood <= n("Unrest")) - (n("Crews that do not work while sick") if t <= sick else 0)
        reactors = built["reactor"] - (t <= shut)
        for _ in range(max(0, hands)):
            food, energy = f * per_farm - crews, a * n("Reactor") - always - f - lab - w - engines
            if food < 0 and f < built["farm"] and (food <= energy or a >= reactors):
                f += 1
            elif energy < 0 and a < reactors:
                a += 1
            elif lab < built["lab"]:
                lab += 1
            elif w < built["workshop"]:
                w += 1
            else:
                break
        return dict(farms=f, reactors=a, labs=lab, shop=w, idle=max(0, hands - f - a - lab - w), per_farm=per_farm,
                    food=f * per_farm - crews, energy=a * n("Reactor") - always - f - lab - w - engines)

    def store(kind, amount):
        fits = max(0, min(amount, hull * n("Hold") - sum(have.values())))
        have[kind] += fits
        log["left_behind"] += amount - fits
        return fits

    def at_work(job, before):
        """A crew makes nothing on its first turn in a new job, and its module uses no energy yet."""
        w = {k: min(job[k], before[k]) for k in ("farms", "reactors", "labs", "shop")}
        always = built["homes"] + built["antenna"] + built["telescope"] + built["shield"]
        return dict(w, per_farm=job["per_farm"], food=w["farms"] * job["per_farm"] - crews,
                    energy=w["reactors"] * n("Reactor") - always - w["farms"] - w["labs"] - w["shop"]
                    + hull // -n("Engines", 1))

    focus = "grow"
    before = staff()  # at launch everyone is already in place
    for t in range(1, end):
        zone = [z for x, z in path if x <= t][-1]
        for done in [j for j in jobs if j[0] <= t]:
            jobs.remove(done)
            _, what, adds_hex = done
            hull += adds_hex
            broken -= what == "repair"
            sats += what == "satellite"
            if what in built:
                built[what] += 1
        if t in stops:
            log["stops"] += 1
            gap = min(x for x in times if x > t) - t
            focus = s["focus"]
            if focus == "mix":
                focus = "grow" if crews < 9 else r.choice(["build", "research", "grow"])
            elif focus == "any":
                focus = r.choice(["build", "research", "grow", "scout", "rest"])
            if not new and mood <= n("Unrest") + 1:
                focus = "rest"
            mood = min(top, mood + n("Rest")) if focus == "rest" else mood
            def unfixed(w):
                return max(0, sum(w[:4]) - fixes()) + w[4]  # the fifth trait is gravity

            relief = hungry_lately and not new  # a hungry planner leaves people behind to save the rest
            keep, flaws = (6, max(2, s["flaws"])) if relief else (s["keep"], s["flaws"])

            def can_settle(w):
                return t > 1 and unfixed(w) <= flaws and crews - max(3, unfixed(w) + 2) >= keep

            world = here  # the end of the route it took
            near = not new and before["labs"] and built["antenna"]
            know += n("Probe a planet") * (n("A working lab next to the antenna") if near else 1)
            if can_settle(world):
                people = 3 if new else max(3, unfixed(world) + 2)
                crews -= people
                if people - unfixed(world) >= 2:
                    clean = "A strong colony, nobody died" if not unfixed(world) else "A strong colony, but people died"
                    strong, mood = strong + 1, min(top, mood + n(clean))
                    waiting.append(t + r.randint(6, 14))
                else:
                    failed, mood = failed + 1, mood - n("A struggling or dead colony")
            elif style == "Miner" and crews > keep:
                crews -= 1
                log["mined"] += 1
                mood -= 1  # one crew left alone struggles or dies
                store("materials", n("Mine"))

            # Load: enough to reach the next stop, then the next module, then a reserve, then materials.
            job = staff()
            ahead = 0 if new else {7: 3, 8: 6}.get(log["stops"], 0)  # planners see the void coming
            must = {k: max(0, -job[k]) * gap for k in ("food", "energy")}
            nice = {k: max(0, -job[k]) * (gap + s["spare"] + ahead) + (0 if new else gap // 2) for k in must}
            ship, size = planned_ship()
            goal = 0 if new or not staff(ship, size)["idle"] else module + (size if sum(ship.values()) >= size else 0)
            for k in must:
                extra = have[k] - nice[k] - load
                if extra > 0:
                    have[k] -= extra
                    log["left_behind"] += extra
            for _ in range(n("Loads at a stop") + sum(world) * n("Loads for each flaw")):
                lack = {k: must[k] - have[k] for k in must}
                wish = {k: nice[k] - have[k] for k in must}
                if new and r.random() < .35:
                    pick = r.choice(list(have))
                elif max(lack.values()) > 0:
                    pick = max(lack, key=lack.get)
                elif not new and have["materials"] >= goal and max(wish.values()) > 0:
                    pick = max(wish, key=wish.get)
                else:
                    pick = "materials"
                log["harvest"] += store(pick, load)

            # Buy until nothing is wanted or the next thing is too expensive. Everything is paid here, then
            # the ship makes one building at a time. Satellites and repairs do not wait for that slot.
            worried = hungry_lately if new else any(have[k] < nice[k] - 2 for k in must)
            if not hungry_lately and mood < calm:
                mood += n("A stop with nobody hungry since the last one")
            hungry_lately = False
            bought = wanted = 0
            missed = sat_here = False
            while wanted < 15:
                ship, size = planned_ship()
                job = staff(ship, size)
                leak = min(job["food"], 0) + min(job["energy"], 0)
                life = "farm" if job["food"] <= job["energy"] else "reactor"
                if broken > sum(j[1] == "repair" for j in jobs):
                    want, price = "repair", repair
                elif job["idle"] and leak < (0 if worried else -s["leak"]):
                    want, price = life, module
                elif s["sats"] and not sat_here and log["stops"] % 2 == 0:
                    want, price = "satellite", sat_price
                elif crews >= ship["homes"] * n("Homes") and (job["idle"] < 2 or new or s["focus"] == "grow"):
                    want, price = "homes", module
                elif job["idle"] and ship["lab"] < s["labs"]:
                    want, price = "lab", module
                elif s["shield"] and not ship["shield"]:
                    want, price = "shield", module
                elif job["idle"] and leak < 0:
                    want, price = life, module
                elif style in ("Builder", "Miner") and size < 24:
                    want, price = "hull", size
                elif not new and not ship["shield"]:
                    want, price = "shield", module
                elif not new and not sat_here:
                    want, price = "satellite", sat_price
                else:
                    break
                wanted += 1
                off = (n("Workshop") if job["shop"] and before["shop"] else 0) + (n("Build") if focus == "build" else 0)
                grows = want in ship and sum(ship.values()) >= size
                cost = max(2, price - (0 if want == "satellite" else off)) + (max(2, size - off) if grows else 0)
                if have["materials"] < cost:
                    missed = True
                    break
                have["materials"] -= cost
                log["spent"] += cost
                bought += 1
                if want == "satellite":
                    sat_here = True
                    jobs.append((t + n("Build a satellite"), want, 0))
                elif want == "repair":
                    jobs.append((t + n("Repair broken hexes"), want, 0))
                else:
                    slot_free = max(t, slot_free) + (n("Build or change a module") if want in ship else 0)
                    slot_free += n("Add a hull hex") if grows or want == "hull" else 0
                    jobs.append((slot_free, want, int(grows or want == "hull")))
            log["stuck"] += missed and not bought
            log["idle"] += not wanted
            log["all"] += not missed
            # One crisis for each jump at most: the route first, then the ship, never the same trouble twice in a row.
            posts = sum(built[k] for k in ("farm", "reactor", "workshop", "lab"))
            storms = [trouble.random() < 1 / n("Routes with meteors", 1) for _ in range(2)]
            onward = [z for x, z in path if x > t]
            if onward:  # 2 routes, each to one world with some traits hidden
                chance = FLAW_CHANCE[onward[0]]
                two = [[r.random() < chance for _ in range(5)] for _ in range(2)]
                price = (2 if built["shield"] else n("Hexes that meteors break")) * repair / load

                def worth(k):
                    known, total = set(looks[k]), 0
                    hidden = [x for x in range(5) if x not in known]
                    for bits in range(1 << len(hidden)):
                        w, p = list(two[k]), 1
                        for j, x in enumerate(hidden):
                            w[x] = bool(bits >> j & 1)
                            p *= chance if w[x] else 1 - chance
                        total += p * (sum(w) + (6 - 1.5 * unfixed(w) if can_settle(w) else 0))
                    return total - price * storms[k]

                looks = [r.sample(range(5), n("Traits you see before you choose a route")) for _ in two]
                route = r.randrange(2) if new else max((0, 1), key=worth)
                here = two[route]
            last = ("meteors" if storms[route if onward else 0] else
                    "sickness" if crews >= built["homes"] * n("Homes") - lost_beds and last != "sickness" else
                    "breakdown" if crews < posts and last != "breakdown" else None)
            hazard, coming = t + 1, last

        if t == hazard and coming == "meteors":
            hit = n("Hexes that meteors break")
            broken += (hit + 1) // 2 if built["shield"] else hit
        elif t == hazard and coming == "sickness":  # rest, or lose a crew: whatever costs less
            off = n("Crews that do not work while sick") - staff()["idle"]
            if trouble.random() < .5 if new else off * n("Farm") * n("Sickness lasts") <= n("Mine") + 6:
                sick = t + n("Sickness lasts")
            else:
                crews, mood = crews - 1, mood - n("A crew dies of sickness")
        elif t == hazard and coming == "breakdown":  # run the reactor and lose a neighbour, or shut it down
            if trouble.random() < .5 if new else have["energy"] >= n("Reactor") * n("A reactor stays shut"):
                shut = t + n("A reactor stays shut")
            else:
                broken += 1
        for due in [c for c in waiting if c <= t]:
            waiting.remove(due)
            price = call_first + call_step * calls_made
            calls_made += 1
            log["calls"] += 1
            kind = max(have, key=have.get)
            if have[kind] >= price + (0 if new else 5):
                have[kind] -= price
                joined, mood = joined + 1, min(top, mood + n("You answer a call"))
            else:
                mood -= n("You ignore a call")
        if not new and mood <= n("Unrest") and cradle >= n("An order is refused") and any(x > t for x in order_turns) and not refused:
            mood, cradle, refused = mood + n("You refuse an order"), cradle - n("An order is refused"), 1
        if t in order_turns and refused:  # the order it refused
            refused = 0
        elif t in order_turns and r.random() < s["win"]:
            cradle = min(top, cradle + n("You win an order"))
            for _ in range(r.choice([1, 2, 2, 3])):
                log["boxes"] += store(min(have, key=have.get), box)
        if t in order_turns and luck.random() < s["first"]:  # one container for being first, even if it loses
            log["boxes"] += store(min(have, key=have.get), box)

        # One year passes.
        planned = staff()
        job, before = at_work(planned, before), planned
        food, energy = job["food"], job["energy"]
        flow[zone] += food + energy
        turns[zone] += 1
        learned = job["labs"] * n("Lab") * (2 if focus == "research" else 1)
        if have["energy"] + energy < 0:  # labs, workshop and telescope go dark first, then farms
            log["dark"] += 1
            missing = -(have["energy"] + energy)
            cut = min(missing, job["labs"] + job["shop"] + 1)
            learned = 0 if cut else learned
            food -= min(job["farms"], missing - cut) * job["per_farm"]
            energy = -have["energy"]
        if energy > 0:
            store("energy", energy)
        else:
            have["energy"] += energy
        if have["food"] + food < 0 and cradle > n("Force one open") + 1 and (not new or r.random() < .5):
            cradle -= n("Force one open")
            log["forced"] += 1
            store("food", box)
        if have["food"] + food < 0:
            have["food"], hungry_lately = 0, True
            short, mood = short + 1, mood - 1
            log["hungry"] += 1
            crews -= short >= n("Hunger kills", 1)
        else:
            short = 0
            if food > 0:
                store("food", food)
            else:
                have["food"] += food
            if crews < built["homes"] * n("Homes") - lost_beds:
                grow += 1
                if grow >= n("New crew") - (n("Grow") if focus == "grow" else 0):
                    grow, crews = 0, crews + 1
        know += learned
        while tech < 12 and know >= n("Tech level") * (tech % 4 + 1):
            know -= n("Tech level") * (tech % 4 + 1)
            tech += 1
        if crews >= 12 and not log["at12"]:
            log["at12"] = t
        if hull >= 14 and not log["at14"]:
            log["at14"] = t
        if mood <= 0 or crews <= 0:
            log["lost"] = 1
            break

    # Can this campaign field three squadrons by its first stop in the war? Friends first, then buying.
    free, units = max(0, crews - 6), joined
    stock = have["materials"] + joined * n("Colony that joined you") + (n("Loads at a stop") + 1) * load
    for _ in range(strong - joined):
        if units < 3 and stock >= n("Neutral colony"):
            stock, units = stock - n("Neutral colony"), units + 1
    if units < 3 and stock >= n("Change a module"):
        stock -= n("Change a module")
        for _ in range(n("Squadrons from the drone bay")):
            if units < 3 and free and stock >= n("Squadron from a drone bay"):
                free, stock, units = free - 1, stock - n("Squadron from a drone bay"), units + 1
    log.update(crews=crews, hull=hull, strong=strong, answered=joined, tech=tech, sats=sats, materials=have["materials"],
               cradle=cradle, mood=mood, friends3=joined >= 3, any3=units >= 3,
               **{f"flow{z}": flow[z] / turns[z] if turns[z] else None for z in range(3)})
    return log


def campaigns(job):
    style, games, n = job
    return [play(style, i, n) for i in range(games)]


def main():
    args, tries, games = sys.argv[1:], {}, 1000
    while args:
        flag = args.pop(0)
        if flag == "--games":
            games = int(args.pop(0))
        elif flag == "--try":
            while args and not args[0].startswith("--"):
                label, value = args.pop(0).rsplit("=", 1)
                tries[label.strip()] = int(value)
        else:
            sys.exit(__doc__)
    rows = read_tables()
    for label in tries:
        if label not in rows:
            sys.exit(f"--try: no row called '{label}' in {' or '.join(SOURCES)}")
    n = Numbers(rows, tries)
    play("Anyone", 0, n)  # stops here, once, if a row is missing
    with ProcessPoolExecutor(max(1, min(4, (os.cpu_count() or 2) // 2))) as pool:  # one style per process
        runs = dict(zip(STYLES, pool.map(campaigns, [(s, games, n) for s in STYLES])))

    def share(style, key, of="stops"):
        return 100 * sum(x[key] for x in runs[style]) / max(1, sum(x[of] for x in runs[style]))

    def often(style, key):
        return 100 * mean(x[key] > 0 for x in runs[style])

    def avg(style, key):
        return mean(x[key] for x in runs[style] if x[key] is not None)

    def median_turn(style, key):
        hit = sorted(x[key] or 999 for x in runs[style])
        return hit[len(hit) // 2]

    lines = [
        ("Lost the ship, %", lambda s: often(s, "lost")),
        ("Hungry at least once, %", lambda s: often(s, "hungry")),
        ("Turns with dark modules", lambda s: avg(s, "dark")),
        ("Forced a container, %", lambda s: often(s, "forced")),
        ("Stops: nothing worth building, %", lambda s: share(s, "idle")),
        ("Stops: could afford nothing, %", lambda s: share(s, "stuck")),
        ("Stops: bought all it wanted, %", lambda s: share(s, "all")),
        ("Food and energy per turn, Near", lambda s: avg(s, "flow0")),
        ("Food and energy per turn, Middle", lambda s: avg(s, "flow1")),
        ("Food and energy per turn, Far", lambda s: avg(s, "flow2")),
        ("Loaded at stops", lambda s: avg(s, "harvest")),
        ("From containers", lambda s: avg(s, "boxes")),
        ("Thrown away or no room", lambda s: avg(s, "left_behind")),
        ("Materials spent", lambda s: avg(s, "spent")),
        ("Materials left at the end", lambda s: avg(s, "materials")),
        ("Crews at the end", lambda s: avg(s, "crews")),
        ("Hull at the end", lambda s: avg(s, "hull")),
        ("Tech levels, of 12", lambda s: avg(s, "tech")),
        ("Crew's trust at the end", lambda s: avg(s, "mood")),
        ("Strong colonies", lambda s: avg(s, "strong")),
        ("Colony calls answered", lambda s: avg(s, "answered")),
        ("Satellites", lambda s: avg(s, "sats")),
        ("3 squadrons from friends, %", lambda s: often(s, "friends3")),
        ("3 squadrons, some bought, %", lambda s: often(s, "any3")),
        ("Turn with 12 crews (median)", lambda s: median_turn(s, "at12")),
        ("Turn with hull 14 (median)", lambda s: median_turn(s, "at14")),
    ]
    print(f"{games} campaigns per style" + (f", trying {tries}" if tries else ""))
    print(" " * 34 + "".join(f"{s:>9}" for s in STYLES))
    for name, get in lines:
        print(f"{name:<34}" + "".join(f"{'never' if get(s) == 999 else format(get(s), '.1f'):>9}" for s in STYLES))

    def army(friends):
        same = [x["any3"] for s in PLANNED for x in runs[s] if friends(x["answered"]) and not x["lost"]]
        return 100 * mean(same) if same else 0

    best = {max(PLANNED, key=lambda s: avg(s, k)) for k in ("crews", "hull", "tech", "answered")}
    checks = {
        "Planners who lose the ship": max(often(s, "lost") for s in PLANNED),
        "Newcomers who lose the ship": often("Newcomer", "lost"),
        "Newcomers who go hungry": often("Newcomer", "hungry"),
        "Stops with nothing worth building": max(share(s, "idle") for s in PLANNED),
        "Stops where you can afford nothing": max(share(s, "stuck") for s in PLANNED),
        "Supplies that come from containers": 100 * avg("Anyone", "boxes") / (avg("Anyone", "boxes") + avg("Anyone", "harvest")),
        "Colony calls a Settler can answer": share("Settler", "answered", "calls"),
        "Play styles that are best at something": len(best),
        "Food and energy per turn in the Far zone": avg("Anyone", "flow2"),
        "With 2 friends, can field 3 squadrons": army(lambda f: f == 2),
    }
    print("\nTargets from design/economy.md")
    missed = 0
    for name, value in checks.items():
        cell = rows.get(name)
        if not cell:
            sys.exit(f"no target called '{name}' in design/economy.md")
        limits = [int(x) for x in re.findall(r"-?\d+", cell)]
        ok = value <= limits[0] if cell.startswith("At most") else (
            value >= limits[0] if cell.startswith("At least") else limits[0] <= value <= limits[1])
        missed += not ok
        print(f"  {'ok  ' if ok else 'MISS'} {name}: {value:.0f} ({cell})")
    print(f"{missed} of {len(checks)} targets missed. The one about winning the war: campaign_tables.py target")
    sys.exit(1 if missed else 0)


if __name__ == "__main__":
    main()
