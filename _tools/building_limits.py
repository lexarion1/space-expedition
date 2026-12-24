#!/usr/bin/env python3
"""How many jobs may the ship do at a time? Plays Chapter 1 under several building rules and compares them.

    python3 -I _tools/building_limits.py               every rule, about 10 seconds
    python3 -I _tools/building_limits.py --games 1000  more games for each style and rule (default 300)
    python3 -I _tools/building_limits.py --from 5000   other dice

To try a rule, add a line to RULES: slots for any job, or slots for buildings and for units, and the turns a job
takes. Prices and outputs are read from the design, the slots and turns are not. The chosen rule is marked. It
differs from economy.py in one way: jobs start on any turn, not only at a stop, so compare the rows here with each
other and not with the targets. Results: research/mechanics-check.md, part 4. Standard library only.
"""
import os
import random
import sys
import textwrap
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).resolve().parent))
from economy import FARM_TECH, FLAW_CHANCE, STYLES, Numbers, read_tables  # noqa: E402

PLANNED = [s for s in STYLES if s != "Newcomer"]


def rule(any=None, yard=99, unit=99, turns=(2, 1, 1, 1), now=False, fast=False, shop=False):
    """any: slots shared by all jobs. yard, unit: slots for buildings and for units, if any is not set.
    turns: for a module, a hull hex, a repair, a satellite. now: everything is ready at once.
    fast: repairs need no slot. shop: one slot more with a staffed workshop."""
    return dict(any=any, yard=yard, unit=unit, times=turns, now=now, fast=fast, shop=shop, swap=False)


RULES = {
    "many at once, instant": rule(now=True),
    "many at once": rule(),
    "two at a time": rule(any=2),
    "one, a second with a workshop": rule(any=1, shop=True),
    "1 building + 1 unit": rule(yard=1, unit=1),
    "1 + 1, fast repairs (chosen)": rule(yard=1, unit=1, fast=True),
    "2 buildings + 1 unit, fast repairs": rule(yard=2, unit=1, fast=True),
    "1 + 1, fast, a module 3 turns": rule(yard=1, unit=1, fast=True, turns=(3, 1, 1, 1)),
    "one at a time": rule(any=1),
    "one at a time, slower": rule(any=1, turns=(3, 2, 1, 1)),
}


def play(style, seed, n, rule):
    """One campaign of Chapter 1, like play() in economy.py, but jobs start on any turn and wait for a free slot."""
    r = random.Random(f"{style}{seed}")
    s = STYLES[style] or dict(
        labs=r.randint(1, 3), flaws=r.randint(0, 3), keep=r.randint(6, 13), sats=r.randint(0, 1),
        shield=r.randint(0, 1), leak=r.randint(1, 6), spare=r.randint(1, 4), win=r.uniform(.2, .45),
        focus=r.choice(["mix", "grow", "build", "research"]))
    new = style == "Newcomer"
    hull, crews = n("Hull at launch"), n("Crews at launch")
    have = {"food": n("Food at launch"), "energy": n("Energy at launch"), "materials": n("Materials at launch")}
    built = dict(homes=2, farm=2, reactor=2, workshop=1, lab=1, antenna=1, telescope=1, shield=0)
    module, sat_price, repair = n("Any module"), n("Satellite"), n("Repair one broken hex")
    call_first, call_step = n("First colony call"), n("Each later call")
    load, box = n("One load"), n("One sealed container")
    know = tech = grow = broken = short = strong = joined = failed = sats = calls_made = 0
    cradle = mood = 5
    waiting, hungry_lately, hazard = [], False, -1
    jobs, ready, last_sat, hit_turns = [], 0, -9, []  # jobs: (turn it is done, what, adds a hull hex, slot)
    log = dict.fromkeys("lost hungry dark forced stops idle stuck all harvest boxes left_behind spent sats mined calls "
                        "answered at12 at14 calm calm_choice choice starts calm_start "
                        "blocked unit_jobs wait_repair repairs busy".split(), 0)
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

    def staff():
        """Farms and reactors first while they are needed, then labs, then the workshop."""
        always = built["homes"] + built["antenna"] + built["telescope"] + built["shield"]
        engines = -(-hull // n("Engines", 1))
        per_farm = n("Farm") + (n("Better farms") if tech >= FARM_TECH else 0)
        f = a = lab = w = 0
        for _ in range(crews):
            food, energy = f * per_farm - crews, a * n("Reactor") - always - f - lab - w - engines
            if food < 0 and f < built["farm"] and (food <= energy or a >= built["reactor"]):
                f += 1
            elif energy < 0 and a < built["reactor"]:
                a += 1
            elif lab < built["lab"]:
                lab += 1
            elif w < built["workshop"]:
                w += 1
            else:
                break
        return dict(farms=f, reactors=a, labs=lab, shop=w, idle=crews - f - a - lab - w, per_farm=per_farm,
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
        for j in [j for j in jobs if j[0] <= t]:
            jobs.remove(j)
            _, w, g, _lane = j
            hull += g
            if w in built:
                built[w] += 1
            elif w == "repair":
                broken -= 1
                log["repairs"] += 1
                log["wait_repair"] += t - hit_turns.pop(0)
            elif w == "satellite":
                ready += 1
        zone = [z for x, z in path if x <= t][-1]
        if t in stops:
            log["stops"] += 1
            gap = min(x for x in times if x > t) - t
            focus = s["focus"]
            if focus == "mix":
                focus = "grow" if crews < 9 else r.choice(["build", "research", "grow"])
            elif focus == "any":
                focus = r.choice(["build", "research", "grow", "scout", "rest"])
            worlds = [[r.random() < FLAW_CHANCE[zone] for _ in range(5)] for _ in range(2)]

            def unfixed(w):
                return max(0, sum(w[:4]) - fixes()) + w[4]  # the fifth trait is gravity

            relief = hungry_lately and not new  # a hungry planner leaves people behind to save the rest
            keep, flaws = (6, max(2, s["flaws"])) if relief else (s["keep"], s["flaws"])

            def can_settle(w):
                return t > 1 and unfixed(w) <= flaws and crews - max(3, unfixed(w) + 2) >= keep

            world = r.choice(worlds) if new else max(
                worlds, key=lambda w: sum(w) + (6 - 1.5 * unfixed(w) if can_settle(w) else 0))
            know += n("Probe a planet")
            if can_settle(world):
                people = 3 if new else max(3, unfixed(world) + 2)
                crews -= people
                if people - unfixed(world) >= 2:
                    strong, mood = strong + 1, min(12, mood + 1)
                    waiting.append(t + r.randint(6, 14))
                else:
                    failed, mood = failed + 1, mood - 1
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
            goal = 0 if new or not job["idle"] else module + (hull if sum(built.values()) >= hull else 0)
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

            worried = hungry_lately if new else any(have[k] < nice[k] - 2 for k in must)
            if not hungry_lately and mood < 5:
                mood += 1
            hungry_lately = False
            sat_here = False
            hazard = t + r.randint(1, 2) if r.random() < .4 else -1

        if t == hazard:
            hit = r.randint(1, 3)
            hit = (hit + 1) // 2 if built["shield"] else hit
            broken += hit
            hit_turns += [t] * hit
        for due in [c for c in waiting if c <= t]:
            waiting.remove(due)
            price = call_first + call_step * calls_made
            calls_made += 1
            log["calls"] += 1
            kind = max(have, key=have.get)
            if have[kind] >= price + (0 if new else 5):
                have[kind] -= price
                joined, mood = joined + 1, min(12, mood + 1)
            else:
                mood -= 1
        if t in order_turns and r.random() < s["win"]:
            cradle = min(12, cradle + 1)
            for _ in range(r.choice([1, 2, 2, 3])):
                log["boxes"] += store(min(have, key=have.get), box)

        # Building: on any turn, as far as the rule allows. Paid when a job starts.
        at_stop = t in stops
        first_sum, chose, started = None, False, 0
        while True:
            plan = dict(built)
            phull, prep, psat = hull, 0, 0
            for _, w, g, _lane in jobs:
                phull += g
                if w in plan:
                    plan[w] += 1
                prep += w == "repair"
                psat += w == "satellite"
            real, rhull = built, hull
            built, hull = plan, phull
            job = staff()
            built, hull = real, rhull
            leak = min(job["food"], 0) + min(job["energy"], 0)
            life = "farm" if job["food"] <= job["energy"] else "reactor"
            sat_due = ready + psat == 0 and not (rule["now"] and (not at_stop or sat_here))
            wants = []
            if broken - prep > 0:
                wants.append(("repair", repair))
            if job["idle"] and leak < (0 if worried else -s["leak"]):
                wants.append((life, module))
            if s["sats"] and sat_due and log["stops"] - last_sat >= (2 if rule["now"] else 1):
                wants.append(("satellite", sat_price))
            if crews >= plan["homes"] * n("Homes") and (job["idle"] < 2 or new or s["focus"] == "grow"):
                wants.append(("homes", module))
            if job["idle"] and plan["lab"] < s["labs"]:
                wants.append(("lab", module))
            if (s["shield"] or not new) and not plan["shield"]:
                wants.append(("shield", module))
            if job["idle"] and leak < 0 and (life, module) not in wants:
                wants.append((life, module))
            if style in ("Builder", "Miner") and phull < 24:
                wants.append(("hull", phull))
            if not new and sat_due and ("satellite", sat_price) not in wants:
                wants.append(("satellite", sat_price))
            before_shop = job["shop"] and before["shop"]
            off = (n("Workshop") if before_shop else 0) + (n("Build") if focus == "build" else 0)

            def cost(w, p):
                grows = w in plan and sum(plan.values()) >= phull
                return max(2, p - (0 if w == "satellite" else off)) + (max(2, phull - off) if grows else 0), grows

            def room(w):
                if w == "repair" and rule["fast"]:
                    return True
                lane = "unit" if w == "satellite" else "yard"
                used = sum(j[3] == lane for j in jobs)
                if rule["any"] is not None:
                    limit = rule["any"] + (1 if rule["shop"] and before_shop else 0)
                    return len(jobs) < limit
                return used < rule[lane]

            afford = [(w, p) for w, p in wants if have["materials"] >= cost(w, p)[0]]
            open_ = [(w, p) for w, p in afford if room(w)]
            if first_sum is None:
                first_sum, had, could = True, bool(wants), bool(afford)
                if afford and not open_:
                    log["blocked"] += 1
                # a choice: two or more wanted things are affordable, and they cannot all start now
                slots = 99 if rule["now"] else 1
                if open_ and len(afford) > 1:
                    total = sum(cost(w, p)[0] for w, p in afford)
                    lanes = {("unit" if w == "satellite" else "yard") for w, _ in open_}
                    free = 99
                    if rule["any"] is not None:
                        free = rule["any"] - len(jobs)
                    elif rule["yard"] < 99:
                        free = len(lanes)
                    chose = total > have["materials"] or len(afford) > free
            if not open_:
                break
            # Down the wish list: start what fits, and keep back the price of what must wait.
            kept, pick, line = 0, None, list(wants)
            if (rule["swap"] and len(line) > 1 and room(line[0][0]) and room(line[1][0])
                    and have["materials"] >= cost(*line[0])[0] + cost(*line[1])[0]):
                line[0], line[1] = line[1], line[0]  # it can pay for both, and starts the less important one first
            for x in line:
                c = cost(*x)[0]
                if room(x[0]) and have["materials"] >= kept + c:
                    pick = x
                    break
                kept += c
            if not pick:
                break
            w, p = pick
            c, grows = cost(w, p)
            have["materials"] -= c
            log["spent"] += c
            started += 1
            grows = bool(grows or w == "hull")
            lane = "unit" if w == "satellite" else "fix" if w == "repair" and rule["fast"] else "yard"
            log["unit_jobs"] += lane == "unit"
            tm = rule["times"]
            dur = {"hull": tm[1], "repair": tm[2], "satellite": tm[3]}.get(w, tm[0] + (tm[1] if grows else 0))
            if rule["now"]:
                hull += grows
                if w in built:
                    built[w] += 1
                elif w == "repair":
                    broken -= 1
                    log["repairs"] += 1
                    log["wait_repair"] += t - hit_turns.pop(0)
                elif w == "satellite":
                    ready += 1
            else:
                jobs.append((t + dur, w, grows, lane))
        if at_stop and ready and not sat_here:
            ready, sats, sat_here, last_sat = ready - 1, sats + 1, True, log["stops"]
        log["starts"] += started
        log["choice"] += chose
        log["busy"] += bool(jobs)
        if at_stop:
            log["stuck"] += had and not could
            log["idle"] += not had
            log["all"] += not wants
        else:
            log["calm"] += 1
            log["calm_choice"] += chose
            log["calm_start"] += started > 0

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
            if crews < built["homes"] * n("Homes"):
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
        while units < 3 and free and stock >= n("Squadron from a drone bay"):
            free, stock, units = free - 1, stock - n("Squadron from a drone bay"), units + 1
    log.update(turns=t, broken=broken, crews=crews, hull=hull, strong=strong, answered=joined, tech=tech, sats=sats, materials=have["materials"],
               cradle=cradle, mood=mood, friends3=joined >= 3, any3=units >= 3,
               **{f"flow{z}": flow[z] / turns[z] if turns[z] else None for z in range(3)})
    return log


def campaigns(job):
    name, style, swap, first, games = job
    n = Numbers(read_tables(), {})
    return name, style, swap, [play(style, first + i, n, dict(RULES[name], swap=swap)) for i in range(games)]


def main():
    args, games, first = sys.argv[1:], 300, 0
    while args:
        flag = args.pop(0)
        if flag == "--games":
            games = int(args.pop(0))
        elif flag == "--from":
            first = int(args.pop(0))
        else:
            sys.exit(__doc__)
    jobs = [(name, s, swap, first, games) for name in RULES for s in STYLES for swap in (False, True)]
    with ProcessPoolExecutor(max(1, min(8, (os.cpu_count() or 2) * 2 // 3))) as pool:
        runs = {(name, s, swap): games_ for name, s, swap, games_ in pool.map(campaigns, jobs)}
    print(f"{games} campaigns for each style and rule. All columns but the second are the styles that plan ahead.\n")
    heads = ("lost, worst %", "Newcomer lost %", "calm turns with a job %", "choices", "can pay, waits %", "repair takes",
             "hull", "crews", "tech", "wrong job first, lost %")
    for i in range(0, 3):
        print(f"{'':<36}" + "".join(f"{(textwrap.wrap(h, 11) + ['', ''])[i]:>12}" for h in heads))
    for name in RULES:
        a, b = ([x for s in PLANNED for x in runs[name, s, swap]] for swap in (False, True))

        def avg(k, rows=a):
            return mean(x[k] for x in rows)

        worst = max(mean(x["lost"] for x in runs[name, s, False]) for s in PLANNED)
        values = (100 * worst, 100 * avg("lost", runs[name, "Newcomer", False]), 100 * avg("calm_start") / avg("calm"),
                  avg("choice"), 100 * avg("blocked") / avg("turns"), avg("wait_repair") / max(.01, avg("repairs")),
                  avg("hull"), avg("crews"), avg("tech"), 100 * (avg("lost", b) - avg("lost")))
        print(f"{name:<36}" + "".join(f"{v:>12.1f}" for v in values))


if __name__ == "__main__":
    main()
