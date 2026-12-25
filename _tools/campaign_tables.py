#!/usr/bin/env python3
"""The experiments behind research/campaign-simulation.md. Each one plays campaign.py many times and prints a table.

    python3 -I _tools/campaign_tables.py                 list the experiments
    python3 -I _tools/campaign_tables.py friends orders  run one or more of them, 5 to 60 seconds each
    python3 -I _tools/campaign_tables.py friends --before        the same table as in the report, from the older design
    python3 -I _tools/campaign_tables.py friends --size 2 --from 90000      twice as many games, or other dice
    python3 -I _tools/campaign_tables.py strength --try cradle_health=150   change something in every row

To add one: write a function with @experiment("the question"), make a list of rows (name, numbers, rules), and
give it to war_table() or read play_all() yourself. The names of numbers and rules: campaign.py --names.
Run it again with --from another number: a difference that does not come back was luck. Standard library only.
"""
import random
import re
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean, quantiles

sys.path.insert(0, str(Path(__file__).resolve().parent))
from campaign import BASE, KINDS, STYLES, Campaign, Game, hit, numbers, os, read_tries  # noqa: E402

PLANNERS = [s for s in STYLES if s != "Newcomer"]
# The experiments start from the design as it is now. --before starts from the design that the report was written about
# (with a weaker Cradle and the order rules, or nobody would win), so its tables can be made again.
START, START_RULES = {}, {}
BEFORE = dict(cradle_str=55, squad_str=50, neutral=20, sat_price=6, chain_last=99, bay_max=2, first=1)
# The rules about trust, neighbours, crises and rivals came later: research/systems-check.md. --before leaves them out too.
OLD_TRUST = dict(lossy=1, strike_at=0, devoted_at=99)
OLD_HULL = dict(near_antenna=1, lost_beds=0)
OLD_RULES = dict(crises="dice", rivals="pace", routes="arrival")
# Settled after that report's first six results: 2 routes, a price for refusing, and trust that holds back fleets.
OLD_CHOICES, OLD_CHOICE_RULES = dict(grace=0, cradle_str=55), dict(routes="arrival", refusing="no")
# On trial since 2026-12-25: research/war-rhythm-check.md. --old-war leaves these out, and so does --before.
OLD_WAR = dict(salvage=0, convoy_load=0, letters=0, first_win=0, bay_step=0, bay_max=2, cradle_str=57)
# On trial since 2026-12-25: research/paper-rules-in-the-campaign.md. --old-orders leaves these out, and so does --before.
OLD_ORDERS, OLD_ORDER_RULES = dict(rise=0, whim=0, defend=0), dict(soon="no", pot="no", rich="no", file="news")
EASIER = dict(patrols_far=1, patrols_mid=1, patrols_near=1)
OPTIONS = dict(size=1.0, first=30000, changes={}, rules={})
EXPERIMENTS = {}


def experiment(question):
    def add(f):
        EXPERIMENTS[f.__name__.rstrip("_")] = (question, f)
        return f
    return add


# -------------------------------------------------------------------- playing
def play_one(job):
    name, kind, habits, first, games, changes, rules = job
    n, out = numbers(**changes), []
    for seed in range(first, first + games):
        if kind == "war":
            out.append(Campaign(seed, habits, n, rules).play())
            continue
        g = Game(seed, habits, n, rules)
        on, year = [], g.year

        def count(g=g, on=on, year=year):
            on.append(g.chained())
            return year()

        g.year = count
        g.chapter1()
        done = [o for o in g.orders if o.decided is not None]
        g.st.update(chain_on=100 * mean(on or [0]), containers=sum(o.grade for o in done if o.winner == "you"), prizes=sum(g.grown(o) for o in done if o.winner == "you"),
                    first_of=sum(getattr(o, "first_by", "") == "you" for o in done if o.winner))
        out.append(g.st)
    return name, out


def play_all(rows, games, kind="war"):
    """rows: (name, habits, numbers, rules). Returns {name: list of results}, one result for each campaign."""
    games = max(1, round(games * OPTIONS["size"]))
    jobs = [(name, kind, habits, OPTIONS["first"], games, {**ch, **OPTIONS["changes"]}, {**START_RULES, **ru, **OPTIONS["rules"]})
            for name, habits, ch, ru in rows]
    with ProcessPoolExecutor(max(1, min(8, (os.cpu_count() or 2) * 2 // 3))) as pool:
        return dict(pool.map(play_one, jobs))


def fought(results):
    return [x for x in results if x["war_turns"]]


def share(results, test):
    return 100 * mean(bool(test(x)) for x in results) if results else 0


def won(results):
    return share(fought(results), lambda x: x["won"])


def avg(results, key):
    return mean(float(x.get(key) or 0) for x in results)


def war_table(rows, games=130, styles=PLANNERS):
    """rows: (name, numbers, rules), added to START. Prints wars won, in %, for each style."""
    res = play_all([((name, s), STYLES[s], {**START, **ch}, {**START_RULES, **ru}) for name, ch, ru in rows for s in styles], games)
    print(f"{'Wars won, %':<36}" + "".join(f"{s:>9}" for s in styles) + "  average   destroyed   mutiny  reached Cradle")
    for name, _, _ in rows:
        every = [x for s in styles for x in fought(res[name, s])]
        print(f"{name:<36}" + "".join(f"{won(res[name, s]):>9.0f}" for s in styles)
              + f"{mean(won(res[name, s]) for s in styles):>9.0f}{share(every, lambda x: x['lost2'] == 'ship destroyed'):>12.0f}"
              + f"{share(every, lambda x: x['lost2'] in ('mutiny', 'nobody left')):>9.0f}{share(every, lambda x: x['assault']):>16.0f}")


# -------------------------------------------------------------------- the experiments
@experiment("Do the rules in the simulator still follow the design? Run this first after a change")
def check():
    n, wrong = numbers(), 0

    def say(name, good, extra=""):
        nonlocal wrong
        wrong += not good
        print(("  ok     " if good else "  WRONG  ") + name, extra)

    table = [(hit(n, d), hit(n, -d)) for d in (-10, 0, 10, 20)]
    say("damage is the table in war-fights.md", table == [(20, 45), (30, 30), (45, 20), (67, 13)], table)
    news = bad = 0
    for i in range(300):
        for rules in ({}, dict(next="decided")):
            g = Game(i, STYLES["Rusher" if i % 2 else "Steady"], n, rules)
            heard, tell = [], g.news

            def listen(kind, x, g=g, heard=heard, tell=tell):
                if kind == "claim":
                    heard.append((g.t, x[0], x[1], x[3]))
                tell(kind, x)

            g.news = listen
            g.chapter1()
            for t, o, who, end in heard:
                news += 1
                sent = next(c[0] for c in o.claims if c[1] == who)
                bad += not n.delay_on <= t - sent <= n.delay_off or end != min(c[0] for c in o.claims) + n.countdown
            for o in g.orders:
                bad += len({c[1] for c in o.claims}) != len(o.claims)
                if o.decided is not None and o.winner:
                    in_time = [c for c in o.claims if c[0] <= o.deadline]
                    bad += o.decided != o.deadline or o.grade != max(c[2] for c in in_time)
    say("news is late, the countdown is right, the best claim wins, one claim each", not bad, f"{news} messages, {bad} wrong")
    early = 0
    for i in range(200):  # the same game with two different players: rivals must do the same until news of you arrives
        a, b = Game(i, dict(std=3, pat=99, chase=0), n), Game(i, dict(std=1, chase=1), n)
        a.chapter1(), b.chapter1()
        mine = min([c[0] for g in (a, b) for o in g.orders for c in o.claims if c[1] == "you"] + [999])
        x, y = ([sorted(c for c in o.claims if c[1] != "you" and c[0] - n.delay_off < mine + n.delay_off) for o in g.orders[:2]]
                for g in (a, b))
        early += x != y
    say("rivals never react before the news", not early, f"{early} of 200 games")
    a, b = (Campaign(11, STYLES["Steady"], n, {}).play() for _ in range(2))
    say("the same dice give the same game", a == b)
    print("  Stores, hull, slots and broken hexes are checked on every turn of every game: a wrong one stops the run.")
    if wrong:
        sys.exit(1)


@experiment("How strong may Cradle and your squadrons be? (Result 1)")
def strength():
    war_table([(f"Cradle {c}, squadron {s}", dict(cradle_str=c, squad_str=s), {})
               for c, s in ((70, 45), (65, 50), (60, 45), (60, 50), (55, 45), (55, 50), (50, 50))])


@experiment("Do kept promises decide the war? (Result 2)")
def friends():
    styles, rows = ("Steady", "Settler", "Rusher"), []
    for bay in (9, 2, 1, 0):
        for price in (20, 40):
            rows += [((bay, price, k, s), STYLES[s], dict(START, neutral=price, bay_max=bay), dict(START_RULES, friends=k))
                     for k in (0, 1, 2, 4) for s in styles]
    res = play_all(rows, 130)
    print("Wars won, %, by how many strong colonies got help when they called. Only games with 4 strong colonies or more.")
    print(f"{'Drone bay raises':<18}{'Neutral colony':<16}" + "".join(f"{k:>3} friends" for k in (0, 1, 2, 4)) + f"{'games':>8}")
    for bay in (9, 2, 1, 0):
        for price in (20, 40):
            v = [[x for s in styles for x in fought(res[bay, price, k, s]) if x["enough"]]
                 for k in (0, 1, 2, 4)]
            print(f"{'no limit' if bay == 9 else bay:<18}{price:<16}" + "".join(f"{won(x):>11.0f}" for x in v) + f"{len(v[0]):>8}")


@experiment("Can a player with no friends still win? Checks the last target in design/economy.md")
def target():
    name, folder = "With no friends, wins the war", Path(__file__).resolve().parent.parent / "design"
    cell = re.search(rf"^\| {name} \| ([^|]+) \|", (folder / "economy.md").read_text(encoding="utf-8"), re.M)
    if not cell:
        sys.exit(f"no target called '{name}' in design/economy.md")
    low, high = (int(x) for x in re.findall(r"\d+", cell[1]))
    res = play_all([(s, STYLES[s], START, dict(START_RULES, friends=0)) for s in ("Steady", "Settler", "Rusher")], 400)
    games = [x for v in res.values() for x in fought(v) if x["enough"]]
    good = low <= won(games) <= high
    print(f"  {'ok  ' if good else 'MISS'} {name}: {won(games):.0f} ({cell[1]})")
    print(f"  {len(games)} wars of Steady, Settler and Rusher. Each left 4 strong colonies or more, and answered no call.")
    if not good:
        sys.exit(1)


@experiment("When does the next order come, and does being first pay? (Result 3)")
def orders():
    rows = [((nx, fi, std), dict(std=std, pat=99), dict(START, first=fi), dict(next=nx))
            for nx in ("decided", "claimed") for fi in (0, 1) for std in (1, 2, 3)]
    res = play_all(rows, 1000, "chapter 1")
    print("The same player, who claims anything valid, waits for good, or waits for perfect, and never gives in.")
    print(f"{'Next order':<12}{'First gets':<12}{'Waits for':<12}{'decided':>9}{'won':>7}{'containers':>12}")
    for (nx, fi, std), _, _, _ in rows:
        v = res[nx, fi, std]
        print(f"{nx:<12}{fi:<12}{('valid', 'good', 'perfect')[std - 1]:<12}{avg(v, 'decided'):>9.1f}{avg(v, 'wins'):>7.2f}"
              f"{avg(v, 'containers') + fi * avg(v, 'first_of'):>12.1f}")


@experiment("Is it worth letting the prize of an open order grow? (orders.md, Growing prizes)")
def prizes():
    pot = dict(OLD_ORDER_RULES, soon="yes", pot="yes")
    rows = [((r, greed, std), dict(std=std, pat=99, greed=greed), dict(OLD_ORDERS, rise=r), pot) for r in (0, 10, 8, 6, 4) for std in (1, 2) for greed in ((0, 1, 2) if r else (0,))]
    res = play_all(rows, 600, "chapter 1")
    print("The same player in Chapter 1, who claims anything valid or waits for good, and lets the bonus grow by 0, 1 or 2 first.")
    print(f"{'+1 every':<10}{'Waits for':<11}{'and until':<11}{'decided':>9}{'won':>7}{'first':>7}{'containers':>12}")
    for (r, greed, std), _, _, _ in rows:
        v = res[r, greed, std]
        print(f"{f'{r} turns' if r else 'never':<10}{('valid', 'good')[std - 1]:<11}{f'+{greed}':<11}{avg(v, 'decided'):>9.1f}{avg(v, 'wins'):>7.2f}{avg(v, 'first_of'):>7.2f}"
              f"{avg(v, 'boxes') / 12:>12.1f}")
    war_table([("no growing bonus", OLD_ORDERS, OLD_ORDER_RULES), ("first container with the answer", OLD_ORDERS, dict(OLD_ORDER_RULES, soon="yes"))]
              + [(f"+1 every {r} turns, for the {'first' if p == 'yes' else 'winner'}", dict(OLD_ORDERS, rise=r), dict(pot, pot=p)) for r in (10, 8, 6) for p in ("no", "yes")])


@experiment("Rules that worked on paper: do they fit the full game too? (paper-rules-in-the-campaign.md)")
def paper():
    grow = dict(OLD_ORDER_RULES, soon="yes", pot="yes")
    late, off, now = dict(grow, rich="yes"), dict(whim=0, defend=0), dict(rich="yes", soon="yes", pot="yes")
    steps = [("before", OLD_ORDERS, OLD_ORDER_RULES), ("+ the bonus of the first claim grows", off, grow), ("+ a valid claim gets only 1", off, late),
             ("+ the patience of a rival varies", dict(defend=0), late), ("+ grades only through satellites", dict(defend=0), dict(now, file="chain")), ("+ defend a claim: the design now", {}, {})]
    res = play_all([((name, s, k), dict(STYLES[s], sats=k), ch, ru) for name, ch, ru in steps for s in PLANNERS for k in (0, 1)], 200, "chapter 1")
    print("Chapter 1, all planners. Units: what they got out of containers.")
    head = f"{'orders won':>12}{'first':>8}{'units':>8}{'defended':>10}"
    print(f"{'':<38}{head}   the same with satellites\n" + "\n".join(f"{name:<38}" + "".join(
        f"{avg(v, 'wins'):>12.2f}{avg(v, 'first_of'):>8.2f}{avg(v, 'boxes'):>8.0f}{avg(v, 'defended'):>10.2f}" for v in ([x for s in PLANNERS for x in res[name, s, k]] for k in (0, 1))) for name, _, _ in steps))
    war_table(steps)


def first_steps(job):
    """One style, one rule: on which turn does a player hear the first order, a rival's claim and a result, and when do messages slow down?"""
    style, sats, novice, far, first, games = job
    n, out = numbers(first_far=far), []
    for seed in range(first, first + games):
        g = Game(seed, dict(STYLES[style], sats=sats), n, dict(novice=novice))
        seen, tell = {}, g.news

        def news(kind, x, g=g, seen=seen, tell=tell):
            seen.setdefault(kind, g.t)
            tell(kind, x)

        g.news = news
        g.chapter1()
        stops = [t for t, _ in g.stops]
        out.append(dict(order=seen.get("order", 99), claim=seen.get("claim", 99), result=seen.get("result", 99), step2=stops[far - 1], step3=stops[4],
                        wins=g.st["wins"], first=g.st["first_claims"], boxes=g.st["boxes"], lost=100 * bool(g.lost), late=g.st["answered_late"]))
    return (style, sats, novice, far), out


@experiment("A first campaign whose messages slow down on the way: does it teach, and does it break anything? (first-campaign-check.md)")
def newcomers():
    rules = [("no", 3), ("yes", 2), ("yes", 3), ("yes", 4), ("far", 3), ("far", 5)]
    names = {("no", 3): "full delay from the start"}
    jobs = [(s, k, nov, far, OPTIONS["first"], max(20, round(400 * OPTIONS["size"]))) for nov, far in rules for s in ("Newcomer", "Steady", "Rusher") for k in (0, 1)]
    with ProcessPoolExecutor(max(1, min(8, (os.cpu_count() or 2) * 2 // 3))) as pool:
        res = dict(pool.map(first_steps, jobs))
    print("Chapter 1. How many of 100 campaigns had already heard ... when messages first slowed down, and when they reached the full delay.")
    print(f"{'':<46}{'slower on turn':>15}{'a rival claim':>15}{'a result':>10}{'full on turn':>14}{'a rival claim':>15}{'a result':>10}")
    for nov, far in rules[1:]:
        v = [x for (s, k, a, b), y in res.items() if (a, b) == (nov, far) for x in y]
        full = "step3" if nov == "yes" else "step2"
        print(f"{'0, 1, then the full delay' if nov == 'yes' else '0, then the full delay'}{f', slower from stop {far}':<21}".ljust(46) + f"{avg(v, 'step2'):>15.0f}{share(v, lambda x: x['claim'] < x['step2']):>15.0f}"
              + f"{share(v, lambda x: x['result'] < x['step2']):>10.0f}{avg(v, full):>14.0f}{share(v, lambda x: x['claim'] < x[full]):>15.0f}{share(v, lambda x: x['result'] < x[full]):>10.0f}")
    for s in ("Newcomer", "Steady", "Rusher"):
        print(f"\n{s:<46}{'orders won':>12}{'first claims':>14}{'units':>8}{'ship lost %':>13}   the same with satellites")
        for nov, far in rules:
            name = names.get((nov, far)) or f"{'0, 1, then full' if nov == 'yes' else '0, then full'}, slower from stop {far}"
            print(f"{name:<46}" + "   ".join(f"{avg(v, 'wins'):>12.2f}{avg(v, 'first'):>14.2f}{avg(v, 'boxes'):>8.0f}{avg(v, 'lost'):>13.0f}" for v in (res[s, k, nov, far] for k in (0, 1))))
    print()
    war_table([("full delay from the start", {}, {}), ("0, 1, then full, slower from stop 4", {}, dict(novice="yes"))], 130, ("Newcomer", "Steady", "Rusher", "Settler"))


@experiment("Do satellites pay in Chapter 1? (Result 4)")
def satellites():
    kinds = [("none", 0, 99, 6), ("price 6, every stop counts", 1, 99, 6), ("price 6, last 4 stops count", 1, 4, 6),
             ("price 4, last 4 stops count", 1, 4, 4), ("price 2, last 4 stops count", 1, 4, 2)]
    rows = [((s, name), dict(STYLES[s], sats=sats), dict(START, sat_price=price, chain_last=last), {})
            for s in ("Steady", "Settler", "Rusher", "Turtle") for name, sats, last, price in kinds]
    res = play_all(rows, 1000, "chapter 1")
    print(f"{'':<10}{'Satellites':<30}{'chain works %':>14}{'orders won':>12}{'containers':>12}{'calls answered':>16}")
    for (s, name), _, _, _ in rows:
        v = res[s, name]
        print(f"{s:<10}{name:<30}{avg(v, 'chain_on'):>14.0f}{avg(v, 'wins'):>12.2f}{avg(v, 'containers'):>12.2f}{avg(v, 'friends'):>16.2f}")


@experiment("Does late news help in the war? (Result 5)")
def news():
    war_table([(f"Cradle reacts after {q} turns", dict(react_on=q, react_off=q), {}) for q in (0, 2, 4, 8)])
    rows = [((d, s), dict(STYLES[s], sats=0, dark=d), START, dict(START_RULES, delay=1)) for d in (0, 1) for s in PLANNERS]
    res = play_all(rows, 130)
    for d in (0, 1):
        print(f"{'Your satellites ' + ('off' if d else 'on'):<36}" + "".join(f"{won(res[d, s]):>9.0f}" for s in PLANNERS)
              + f"{mean(won(res[d, s]) for s in PLANNERS):>9.0f}")


@experiment("May the ship repair during a fight? (Result 6)")
def repairs():
    war_table([("always", {}, {}), ("not in a fight", {}, dict(repair="calm")),
               ("not in a fight, Cradle 50", dict(cradle_str=50), dict(repair="calm")),
               ("in the building slot", {}, dict(repair="slot"))])


@experiment("Which guesses matter most? (What was guessed)")
def guesses():
    war_table([
        ("as guessed", {}, {}),
        ("no enemy units waiting", dict(patrols_far=0, patrols_mid=0, patrols_near=0), {}),
        ("3 enemy units in each zone", dict(patrols_far=3, patrols_mid=3, patrols_near=3), {}),
        ("units move 2 hexes", dict(speed=2), {}), ("units move 4 hexes", dict(speed=4), {}),
        ("Cradle has 150 health", dict(cradle_health=150), {}), ("Cradle heals 10 a turn", dict(cradle_heals=10), {}),
        ("a lost squadron costs no trust", dict(squad_trust=0), {}), ("a lost squadron costs 2 trust", dict(squad_trust=2), {}),
        ("Cradle sends 1 fleet", dict(sent=1), {}), ("Cradle sends 4 fleets", dict(sent=4), {}),
        ("squadrons rest 5 health a turn", dict(squad_rest=5), {}), ("stops are 3 hexes apart", dict(gap=3), {}),
        ("rivals have crews less often", dict(rival_crews=.6), {})])


@experiment("What did trust, neighbours, crises and rival clocks change, one by one and together? (systems-check.md)")
def systems():
    old, rules = {**OLD_TRUST, **OLD_HULL}, OLD_RULES
    rows = [("without the new rules", old, rules), ("+ trust", OLD_HULL, rules), ("+ neighbours", OLD_TRUST, rules),
            ("+ crises from the ship", old, dict(rules, crises="ship")), ("+ rivals with clocks", old, dict(rules, rivals="count")),
            ("all of them, the design now", {}, {})]
    res = play_all([((name, s), STYLES[s], {**START, **ch}, {**START_RULES, **ru}) for name, ch, ru in rows for s in STYLES], 150)
    for title, get in (("Ships lost in Chapter 1, %", lambda v: share(v, lambda x: x["lost1"])), ("Orders won", lambda v: avg(v, "wins")),
                       ("Tech levels, of 12", lambda v: avg(v, "tech1")), ("Crew's trust at the last order", lambda v: avg(v, "mood1")),
                       ("Turns in unrest, %", lambda v: 100 * mean(x["low"] / x["turns1"] for x in v)),
                       ("Crises in Chapter 1", lambda v: sum(avg(v, k) for k in ("meteors", "sickness", "breakdown"))),
                       ("Wars won, %", won)):
        print(f"{title:<34}" + "".join(f"{s:>9}" for s in STYLES))
        for name, _, _ in rows:
            print(f"  {name:<32}" + "".join(f"{get(res[name, s]):>9.1f}" for s in STYLES))


@experiment("Is each answer to a crisis right for somebody? (systems-check.md)")
def answers():
    rows = [((a, s), dict(STYLES[s], answer=a), START, {}) for a in ("first", "second", "judge") for s in PLANNERS]
    res = play_all(rows, 250)
    for title, get in (("Wars won, %", won), ("Ships lost in Chapter 1, %", lambda v: share(v, lambda x: x["lost1"])),
                       ("Sickness: people rest, %", lambda v: 100 * avg(v, "rest_sick") / max(.01, avg(v, "sickness"))),
                       ("Breakdown: reactor shut, %", lambda v: 100 * avg(v, "shut_down") / max(.01, avg(v, "breakdown")))):
        print(f"{title:<34}" + "".join(f"{s:>9}" for s in PLANNERS))
        for a, name in (("first", "always rests, always shuts"), ("second", "always works, always runs it"), ("judge", "weighs each case")):
            print(f"  {name:<32}" + "".join(f"{get(res[a, s]):>9.1f}" for s in PLANNERS))


@experiment("What did the three choices of 2026-12-24 change: 2 routes, refusing, trust that buys time? (systems-check.md, Result 7)")
def choices():
    old, rules = OLD_CHOICES, OLD_CHOICE_RULES
    war_table([("none of the three, Cradle 55", old, rules), ("+ 2 routes", old, dict(rules, routes="two")),
               ("+ refusing", old, dict(rules, refusing="yes")), ("+ trust buys time", dict(old, grace=2), rules),
               ("all three, Cradle 55", dict(cradle_str=55), {}), ("all three, Cradle 57", dict(cradle_str=57), {}),
               ("all three, Cradle 58", dict(cradle_str=58), {})], 150)


@experiment("Is forcing a container open still always right? (systems-check.md, Result 7)")
def forcing():
    rows = [((g, f, s), dict(STYLES[s], force=f), dict(START, **({} if g else OLD_CHOICES)), {}) for g in (0, 1) for f in (1, 0) for s in PLANNERS]
    res = play_all(rows, 200)
    print(f"{'Wars won, %':<42}" + "".join(f"{s:>9}" for s in PLANNERS) + "  average")
    for g in (0, 1):
        for f in (1, 0):
            v = [won(res[g, f, s]) for s in PLANNERS]
            print(f"{('trust buys time' if g else 'trust is worth nothing') + (', forces' if f else ', never forces'):<42}"
                  + "".join(f"{x:>9.0f}" for x in v) + f"{mean(v):>9.0f}")


@experiment("What could Cradle's trust buy in the war? (systems-check.md, Result 6)")
def grace():
    war_table([(f"{g} turns without a new fleet per point", dict(grace=g), {}) for g in (0, 1, 2)], 200)


@experiment("What do salvage, convoys, letters, first victories and a third squadron change? (war-rhythm-check.md)")
def rhythm():
    rows = [("before", OLD_WAR, {}), ("before, easier war", dict(OLD_WAR, cradle_str=51, **EASIER), {}), ("the design now", {}, {}),
            ("the design now, easier war", dict(cradle_str=56, **EASIER), {}), ("without salvage", dict(salvage=0), {}),
            ("without convoys", dict(convoy_load=0), {}), ("without letters", dict(letters=0), {}),
            ("without first victories", dict(first_win=0), {}), ("without the third squadron", dict(bay_max=2, bay_step=0), {})]
    res = play_all([((name, s), STYLES[s], {**START, **ch}, {**START_RULES, **ru}) for name, ch, ru in rows for s in STYLES], 150)
    print(f"{'Wars won, %':<30}" + "".join(f"{s:>9}" for s in STYLES) + f"{'planners':>10}{'gap':>5}{'mutiny':>8}{'quiet turns':>13}")
    for name, _, _ in rows:
        v = [won(res[name, s]) for s in PLANNERS]
        games = [x for s in PLANNERS for x in res[name, s]]
        print(f"{name:<30}" + "".join(f"{won(res[name, s]):>9.0f}" for s in STYLES) + f"{mean(v):>10.0f}{max(v) - min(v):>5.0f}"
              f"{share(fought(games), lambda x: x['lost2'] == 'mutiny'):>8.0f}{100 * avg(games, 'silent'):>13.0f}")


def random_habits(r):
    return dict(prep=r.choice([0, 3, 6, 10]), cannons=r.choice([0, 2, 3, 4, 6]), mass=r.choice([2, 3, 4]), care=r.choice([.3, .45, .6, .75]),
                dodge=r.choice([0, 1]), buy=r.choice([0, 1]), pay=r.choice([0, 1]), dark=r.choice([0, 1]), help=r.choice([0, 1]),
                shy=r.choice([0, 1]), skip=r.choice([0, 1]), farms=r.choice([0, 1]), std=r.choice([1, 2, 3]), pat=r.choice([4, 8, 12]),
                keep=r.choice([5, 6, 8, 10, 12]), flaws=r.choice([0, 1, 2, 3]), labs=r.choice([1, 2, 3]), sats=r.choice([0, 1, 2]),
                focus=r.choice(["mix", "grow", "build", "research"]), bluff=r.choice([0, 1]), chase=r.choice([0, 1]),
                research=r.choice([(0, 1, 2), (1, 0, 2), (0, 2, 1), (2, 0, 1), (1, 2, 0), (2, 1, 0)]))


@experiment("How well can a simulated player do? Searches for good habits. Run it before you blame a number")
def search():
    r, first = random.Random(1), OPTIONS["first"]

    def best(habits, games, keep):
        res = play_all([(i, h, START, START_RULES) for i, h in enumerate(habits)], games)
        order = sorted(res, key=lambda i: (-won(res[i]), -share(fought(res[i]), lambda x: x["assault"])))
        return [(habits[i], won(res[i])) for i in order[:keep]]

    pool = best([random_habits(r) for _ in range(160)], 30, 12)
    for step in range(1, 4):  # keep the best, change three habits at a time, and use new dice in each round
        OPTIONS["first"] = first + 1000 * step
        pool = best([h for h, _ in pool] + [{**h, **{k: random_habits(r)[k] for k in r.sample(sorted(BASE.keys() & random_habits(r)), 3)}}
                                            for h, _ in pool for _ in range(4)], 50, 12)
    OPTIONS["first"] = first + 9000
    for habits, wins in best([h for h, _ in pool[:8]], 200, 4):
        print(f"won {wins:.0f}%  " + " ".join(f"{k}={v}" for k, v in habits.items()))
    OPTIONS["first"] = first


def pace_one(job):
    style, first, games = job
    n, out = numbers(), {k: [[], [], []] for k in KINDS}
    for seed in range(first, first + games):
        g = Game(seed, STYLES[style], n)
        reached, build = {}, g.build
        g.claim = lambda o, grade: None  # it never claims, so every order stays open and can be measured

        def watch(g=g, reached=reached, build=build):
            for o in g.orders:
                if o.heard is not None and o.kind not in ("colony", "heavy"):
                    for k in range(1, g.my_grade(o) + 1):
                        reached.setdefault((o.kind, k), g.t - o.heard)
            return build()

        g.build = watch
        g.chapter1()
        for o in g.orders:
            if o.heard is not None and o.heard < 40:
                for k in (1, 2, 3):
                    out[o.kind][k - 1].append(reached.get((o.kind, k), 99))
    return style, {k: [tuple(round(q) for q in quantiles(v, n=4)) if len(v) > 1 else None for v in out[k]] for k in out}


@experiment("How fast is a player ship at the orders about the ship? PACE in campaign.py was chosen by hand from this")
def pace():
    print("Turns until a quarter, half and three quarters of the ships had a valid / good / perfect claim. 99 = never.")
    jobs = [(s, OPTIONS["first"], max(20, round(300 * OPTIONS["size"]))) for s in PLANNERS]
    with ProcessPoolExecutor(max(1, min(6, (os.cpu_count() or 2) * 2 // 3))) as pool:
        for style, out in pool.map(pace_one, jobs):
            print(style)
            for kind in ("build", "grow", "satellite", "survey"):
                print(f"    {kind:<10}", *out[kind])


def main():
    args, names = sys.argv[1:], []
    while args:
        a = args.pop(0)
        if a == "--size":
            OPTIONS["size"] = float(args.pop(0))
        elif a == "--from":
            OPTIONS["first"] = int(args.pop(0))
        elif a == "--before":
            START.update({**OLD_WAR, **OLD_ORDERS, **BEFORE, **OLD_TRUST, **OLD_HULL, **OLD_CHOICES})
            START_RULES.update({**OLD_RULES, **OLD_CHOICE_RULES, **OLD_ORDER_RULES})
        elif a == "--old-orders":
            START.update(OLD_ORDERS)
            START_RULES.update(OLD_ORDER_RULES)
        elif a == "--old-war":
            START.update(OLD_WAR)
        elif a == "--try":
            read_tries(args, OPTIONS["changes"], OPTIONS["rules"])
        elif a in EXPERIMENTS:
            names.append(a)
        else:
            sys.exit(f"no experiment called '{a}'. There are: {', '.join(EXPERIMENTS)}")
    if not names:
        print(__doc__)
        for name, (question, _) in EXPERIMENTS.items():
            print(f"{name:<12}{question}")
    for name in names:
        question, run = EXPERIMENTS[name]
        t = time.time()
        print(f"\n{name}: {question}\n")
        run()
        print(f"\n{time.time() - t:.0f} seconds")


if __name__ == "__main__":
    main()
