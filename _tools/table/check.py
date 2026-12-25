#!/usr/bin/env python3
"""Checks the referee, and reads a finished round. It counts every game a second time, without the referee's own totals.

    python3 -B -I _tools/table/check.py random            3,000 random games for each round's rules
    python3 -B -I _tools/table/check.py ideas             the same for ideas that only the simple plans tried
    python3 -B -I _tools/table/check.py ROUND games       one line per game. ROUND is 4, 5 ... or a table's folder and its round: DIR:5
    python3 -B -I _tools/table/check.py ROUND answers     what the players said
    python3 -B -I _tools/table/check.py ROUND claims      every claim, wait and result
    python3 -B -I _tools/table/check.py ROUND pulse       suspense, good news, empty turns and hard choices: what a log can show of a feeling
    python3 -B -I _tools/table/check.py ROUND cheat FILE...   tool calls of AI actors that were not table commands
"""
import json
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import table as T  # noqa: E402

SEATS = [f"{p}-{o}" for p in ("veteran", "explorer", "newcomer", "breaker") for o in "ab"]


def check(g):
    """Rebuild the totals from the list of events and results."""
    tot = {k: 0 for k in g.v}
    for t, what, n, why in g.ev:
        if what in tot:
            tot[what] += n
    assert tot == g.v, (tot, g.v)
    box = sum(e[1] == "container" for e in g.ev)
    col = sum(e[1] == "colony" and e[2] for e in g.ev)
    ships = min(col * g.trial["ships"], tot["supplies"] // g.trial["ship"]) if g.trial["ship"] and not g.lost else 0
    lent = [d for d in g.said if d["what"] == "ask"]  # each strong colony sends a boat once, for 1 point
    want = 0 if g.lost else box + 2 * col + tot["earth"] + tot["mood"] + ships - len(lent) + (tot["crews"] // g.trial["aboard"] if g.trial["aboard"] else 0)
    assert want == g.score, (want, g.score)
    res = [r for r in g.said if r["what"] == "result"]
    first = {}  # the first turn on which anybody claimed each order
    for d in g.said:
        if d["what"] in ("claim", "news"):
            first.setdefault(d["order"], d["turn"])
    born = {o["id"]: max(1, o["opened"]) for o in g.orders}
    weak = {d["order"] for d in g.said if d["what"] == "claim" and d["grade"] == 1} if g.trial["rich"] else set()
    extra = lambda i: 0 if i in weak else sum(first[i] - born[i] >= x for x in g.trial["grow"]) if g.trial["grow"] else min(g.trial["most"], (first[i] - born[i]) // g.trial["rise"]) if g.trial["rise"] else 0  # noqa: E731
    defences = [d for d in g.said if d["what"] == "defend"]
    backed = {i: sum(d["order"] == i for d in defences) for i in {d["order"] for d in defences}}
    assert g.trial["many"] or all(n == 1 for n in backed.values()), backed
    assert sum(-e[2] for e in g.ev if e[3] == "defend") == sum((g.trial["reset"] if g.trial["reset"] and part[k]["turn"] > 20 else g.trial["defend"]) + g.trial["dearer"] * k for part in ([[d for d in defences if d["turn"] <= 20], [d for d in defences if d["turn"] > 20]] if g.trial["reset"] else [defences]) for k in range(len(part)))
    sent = {d["order"]: d["grade"] for d in g.said if d["what"] == "claim"}
    assert all(r["mine"] == sent.get(r["order"], 0) + backed.get(r["order"], 0) for r in res), (res, sent, backed)
    if g.trial["course"]:  # one ship: it never does two things at once, and arrives `pace` to `pace` + 2 turns after it turned
        fly, came = [d for d in g.said if d["what"] == "course"], [d for d in g.said if d["what"] == "news"]
        late = {d["order"] for d in g.said if d["what"] == "drop"} if g.trial["tidy"] else set()  # he flew on to the next order
        assert all((d["there"] > d["turn"] if g.trial["roam"] else 0 <= d["there"] - d["turn"] - g.trial["pace"] <= 2) or late for d in fly) and all(any(d.get("veer", d["order"]) == n["order"] and d["there"] == n["turn"] for d in fly) for n in came), (fly, came)
        assert all(a["there"] <= b["turn"] or next(o for o in g.orders if o["id"] == a["order"])["decided"] for a, b in zip(fly, fly[1:])), fly
        if g.trial["haste"]:
            assert all(d["there"] - d["turn"] <= g.trial["haste"] for d in fly), fly
        if g.trial["clock"] or g.trial["mend"]:  # he has read your claim if it could travel to him, and his could travel to you
            away = {}
            for d in g.said:
                if d["what"] == "claim":
                    away[d["order"]] = d["turn"]
                assert d["what"] != "news" or d["after_mine"] == (away.get(d["order"], 99) <= d["turn"] - 2 * d["lag"]), (d, away)
        for o in defences:
            n = next(x for x in came if x["order"] == o["order"])
            r = next((x for x in res if x["order"] == o["order"]), None)
            if g.trial["final"] and (o["turn"] > 20 or r and r["turn"] > 20):  # the last decision counts for every claim that is still open
                assert o["turn"] <= 21 and (n["turn"] <= o["turn"] or o["turn"] == 21) and (not r or n["turn"] <= r["turn"]), o
                continue
            near = sum(b <= o["turn"] < b + (g.trial["reach"] or 99) for b in g.antennas)
            assert n["turn"] <= o["turn"] and (not r or o["turn"] <= r["turn"] - 2 * max(0, g.start_lag - near)), o
    pay = lambda grade: g.trial["prize"][min(3, grade) - 1]  # noqa: E731  a masterly claim pays like a perfect one
    was = lambda r: r["first"] == "you" and r["mine"] > 0  # noqa: E731
    owed = sum(pay(r["mine"]) * r["won"] + (extra(r["order"]) if (was(r) if g.trial["pot"] else r["won"]) else 0) + was(r) for r in res)
    assert owed == box or g.lost, (owed, box)
    for r in res:
        if r["mine"]:
            assert r["won"] == (r["mine"] > r["rival"] or (r["mine"] == r["rival"] and r["first"] == "you"))
    if g.trial["comfort"]:
        n = sum(1 for r in res if r["mine"] and not r["won"] and r["turn"] <= 20)
        assert sum(e[3] == "report paid" for e in g.ev) == n or g.lost, n
    strong = {e[3]: e[0] for e in reversed(g.ev) if e[1] == "colony" and e[2]}  # the first time: a world can come back
    assert len({d["planet"] for d in lent}) == len(lent) and all(strong[d["planet"]] <= d["turn"] for d in lent), lent
    assert all(sum(e[3] == why for e in g.ev) == sum(d["due"] <= g.turn and bool(d.get("crew")) == folk for d in lent) for why, folk in (("boat", False), ("boat crew", True))) or g.lost, lent
    claims = {d["order"]: d["turn"] for d in g.said if d["what"] == "claim"}
    news = {d["order"]: d["turn"] for d in g.said if d["what"] == "news"}
    stops = {d["turn"]: d for d in g.said if d["what"] == "stop"}
    if g.lost and g.turn in stops and g.turn not in g.antennas:  # the ship was lost at this stop, before the antenna stood
        stops[g.turn] = {**stops[g.turn], "antenna": False}
    built = sorted(t for t, d in stops.items() if d.get("antenna"))
    built += [e[0] for e in g.ev if e[1] == "crews" and e[3] == "relay"] if g.masts and g.start_lag and not g.trial["apart"] else []
    reach, up = g.trial["reach"] or 99, []
    for b in sorted(built):  # with instant messages another relay is only a relay
        if g.trial["fair"] or sum(b < x + reach for x in up) < 2:
            up.append(b)
    built = up
    near = lambda t, same=False: sum((b < t or same and b == t) and t < b + reach for b in built)  # noqa: E731  antennas in range
    assert built == g.antennas and g.lag == max(0, g.start_lag - near(g.turn, True)), (built, g.antennas, g.lag)
    assert sum(e[2] for e in g.ev if e[3] == "antenna") == -sum(g.trial["antenna"] + g.trial["second"] * (near(k) == 1) for k, d in stops.items() if d.get("antenna"))
    assert sum(e[2] for e in g.ev if e[3] == "antenna crew") == -sum(g.trial["staff"] + g.trial["crew"] * (near(k) == 1) for k, d in stops.items() if d.get("antenna"))
    paid = [4 if d["grade"] == 2 else g.trial["top"] for d in g.said if d["what"] == "claim" and d["up"]]
    assert sum(-e[2] for e in g.ev if e[3] == "raise") == sum(paid), paid
    for r in res:  # who was first, from the turns alone
        c, n = claims.get(r["order"]), news.get(r["order"])
        if c and g.trial["first"] == "claim":
            assert r["first"] == ("rival" if n and n <= c else "you"), r
        if c:
            at = [(d["what"], d.get("order")) for d in g.said if d["turn"] == c and d["what"] in ("claim", "stop")]
            before = ("stop" in [x for x, _ in at]) and at.index(("claim", r["order"])) < [x for x, _ in at].index("stop")  # claimed before this stop's antenna stood
            lag = max(0, g.start_lag - near(c, not before))
            due = [c + g.trial["count"] + 2 * lag] + ([n + g.trial["count"]] if n and (n <= c or g.trial["first"] == "news") else [])
            assert r["turn"] == min(due), (r, due)
            assert not n or n > c or n == c and before or c <= min(20, n + min(g.trial["count"] - 1, g.trial["count"] - 2 * max(0, g.start_lag - near(n)))), r
        if n and c:  # what the player heard about the rival's claim was true, and only with enough antennas
            assert g.rival_grade(next(o for o in g.orders if o["id"] == r["order"])) == r["rival"]
    for d in g.said:
        if d["what"] == "news":
            tell = g.trial["tell"] and not g.trial["glance"] and near(d["turn"]) >= g.trial["tell"]
            assert bool(d["heard"]) == bool(tell), d
    never = [d for d in res if not d["mine"]]  # an order that opened late costs nothing
    late = {o["id"] for o in g.orders if g.trial["late"] and o["opened"] >= g.trial["late"]}
    assert sum(e[3] == "never claimed" for e in g.ev) == sum(d["order"] not in late and not g.trial["mild"] for d in never), never
    if g.trial["letters"]:
        lag = lambda t: max(0, g.start_lag - near(t))  # noqa: E731
        due = sorted(t + g.trial["letters"] + lag(t) for t, d in stops.items() if d["act"] in ("colony", "heavy", "settle") and any(e[0] == t and e[1] == "colony" and e[2] for e in g.ev))
        got = [d["turn"] for d in g.said if d["what"] == "letter"]
        assert got == [t for t in due if t <= 20] or g.lost, (due, got)
        asked = [d for d in g.said if d["what"] == "letter" and d["card"] == "help"]
        told = [d for d in g.said if d["what"] == "answer"]
        assert len(asked) == len(told) or g.lost, (asked, told)
        assert all(any(a["planet"] == d["planet"] and a["turn"] <= d["turn"] <= min(20, a["turn"] + g.trial["reply"]) for a in asked) for d in told), (asked, told)
        price = {a["turn"]: g.trial["ask"] + g.trial["step"] * k for k, a in enumerate(asked)}
        assert all(d["price"] in price.values() for d in told) and sum(-e[2] for e in g.ev if e[3] == "help sent") == sum(d["price"] for d in told if d["sent"])
        assert sum(e[3] == "friend" for e in g.ev) == sum(d["sent"] for d in told) and sum(e[3] == "ignored" for e in g.ev) == sum(not d["sent"] for d in told)
    settled = [d["order"] for d in stops.values() if d["act"] in ("colony", "heavy")]
    assert not g.trial["once"] or len(settled) == len(set(settled)), settled
    waiting = [o["kind"] for o in g.orders if not o["decided"] and not o["mine"]]
    assert len(waiting) == len(set(waiting)) and sum(o["kind"] == "grow" for o in g.orders) <= 1
    assert len(g.orders) <= 5 or g.trial["again"]
    calls, drops = [[d for d in g.said if d["what"] == w] for w in ("call", "drop")]
    assert sum(-e[2] for e in g.ev if e[3] == "call") == len(calls) and sum(-e[2] for e in g.ev if e[3] == "drop") == sum(d["order"] in news and not g.trial["mild"] if g.trial["concede"] else not g.trial["early"] for d in drops)
    if g.trial["concede"]:
        assert sum(-e[2] for e in g.ev if e[3] == "gave back") == g.trial["back"] * sum(d["order"] not in news or g.trial["mild"] for d in drops) + g.trial["swap"] * sum(range(len(drops)))
        assert all(sum(s <= d["turn"] for s in stops) != sum(s <= x["turn"] for s in stops) or d["turn"] in stops or x["turn"] in stops for d, x in zip(drops, drops[1:])), drops
        rose = {o["id"]: any(d["what"] == "defend" and d["order"] == o["id"] for d in g.said) and 0 < g.trial["counter"] <= g.die("counter", o["id"]) for o in g.orders}
        rolled = {o["id"]: g.die("quality", o["id"]) + o["loud"] + (o["kind"] in g.trial["suits"]) for o in g.orders}
        assert all(r["rival"] == (0 if r["order"] not in news else min(4, rose[r["order"]] + (1 if rolled[r["order"]] < g.trial["good"] else 2 if rolled[r["order"]] < g.trial["great"] else 3 if rolled[r["order"]] <= 6 else 4))) for r in res), (res, rolled)
        loud = {d["order"]: g.trial["open"] * d["after_mine"] for d in g.said if d["what"] == "news"} if g.trial["course"] else {d["order"]: (near(d["turn"]) * g.trial["loud"] if g.start_lag else g.trial["open"]) if d["after_mine"] else 0 for d in g.said if d["what"] == "news"}
        assert all(o["loud"] == loud.get(o["id"], 0) for o in g.orders), loud
    elif g.trial["early"]:
        assert not any(d["order"] in news for d in drops)
    for d in lent:
        assert d["due"] == d["turn"] + 2 * max(0, g.start_lag - near(d["turn"])) or d["turn"] in built or g.trial["final"] and d["due"] == d["turn"] == 21, d
    for d in calls:  # help comes after a message there and back
        assert d["due"] == d["turn"] + 2 * max(0, g.start_lag - near(d["turn"])) or d["turn"] in built, d
    came = [d for d in calls if d["due"] <= g.turn]
    assert sum(e[3] == "help" for e in g.ev) == len(came) or g.lost, (calls, g.turn)
    legs = [sum(s <= d["turn"] for s in stops) for d in calls]  # one call between two stops
    assert all(legs.count(x) <= 2 for x in legs) and not any(d["order"] in claims for d in drops)
    assert not {d["order"] for d in drops} & {r["order"] for r in res}
    hungry = [d for d in g.said if d["what"] == "hungry"]
    assert sum(e[3] == "hunger" for e in g.ev) == len(hungry)
    assert sum(-e[2] for e in g.ev if e[3] == "hunger" and e[1] == "crews") == sum(d["how"] == "leave" for d in hungry)


def bot(prompt, r):
    if "THE LAST DECISION" in prompt:
        return r.choice(["done"] + ["defend " + x for x in re.findall(r"defend (\w) \(", prompt)] + ["ask " + r.choice(x.split("|")) + r.choice(["", " crew"]) * ("the word crew" in prompt) for x in re.findall(r"ask ([\w|]+) \(", prompt)])
    if "YOUR CLAIM for" in prompt:
        return r.choice(["leave", "defend " + re.search(r"> defend (\w)", prompt)[1]])
    if "WAITS FOR AN ANSWER" in prompt or "LAST TURN TO ANSWER " in prompt:
        way = re.findall(r"> (?:send (\w+) \(\d+ supplies\) \| )?(later|refuse)", prompt)[0]
        return f"send {way[0]}" if way[0] and r.random() < .5 else "call" if "call (" in prompt and r.random() < .3 else way[1]
    if "WHO HEARS" in prompt:
        return r.choice(["tell earth", "tell crew"])
    if "BEFORE THE UPKEEP" in prompt:
        drops = re.findall(r"drop ([A-Z|]+)", prompt)
        return r.choice(["go", "go", "call"] + ["drop " + r.choice(x.split("|")) for x in drops] + ["ask " + r.choice(x.split("|")) + r.choice(["", " crew"]) * ("the word crew" in prompt) for x in re.findall(r"ask ([\w|]+) \(", prompt)])
    if "any time:" in prompt and r.random() < .15:
        any_time = prompt.split("any time:")[1]
        return r.choice((["call"] if "call (" in any_time else []) + ["drop " + r.choice(x.split("|")) for x in re.findall(r"drop ([A-Z|]+)", any_time)]
                        + ["send " + x for x in re.findall(r"send (\w+) \(", any_time)] + ["ask " + r.choice(x.split("|")) + r.choice(["", " crew"]) * ("the word crew" in prompt) for x in re.findall(r"ask ([\w|]+) \(", any_time)] + ["defend " + x for x in re.findall(r"defend (\w) \(", any_time)])
    if "Choose a fix" in prompt:
        return "fix " + r.choice(re.search(r"> fix (.*)", prompt)[1].split("|"))
    if "> order" in prompt:
        x = list("12345")
        r.shuffle(x)
        return "order " + " ".join(x)
    if "UPKEEP" in prompt:
        return r.choice(["pay", "leave", "force"] if "force" in prompt else ["pay"])
    if "STOP." in prompt:
        w = r.choice(re.findall(r"^> stop 1 (\w+(?: N)?)", prompt, re.M))
        n = r.choice([3, 4, 4, 5]) if "ruins" not in w else r.choice([2, 5, 8])
        return f"stop {r.choice('12')} {w.replace('N', str(n))}" + r.choice([" antenna", ""])
    i, gr = r.choice(re.findall(r"^  ([A-Z]): (?:you can claim|your work is) (\w+)", prompt, re.M))
    if f"  {i}: your work is" in prompt:  # he was first, so weak work must be raised
        return r.choice([f"claim {i} raise sure=70", "wait sure=80"])
    return r.choice([f"claim {i} sure=80", f"claim {i} raise sure=70"]) if gr != "weak" or r.random() < .3 else r.choice(["wait sure=80", "wait 2 sure=60"])


def one(seed, delay, trial, r):
    g = T.Game(seed, delay, trial)
    run, cmds, n = g.play(), [], 0
    p = next(run)
    while True:
        c = bot(p, r) if n < 60 else "stop 1 take" if "STOP." in p else "go" if "BEFORE THE UPKEEP" in p else "pay" if "UPKEEP" in p else "wait sure=50"
        try:
            q = run.send(c.split())
        except StopIteration:
            return g, cmds + [c]
        if q.startswith("ERROR"):
            n += 1
            assert n < 100, (p, q)
            p = next(run)
            continue
        cmds.append(c)
        p, n = q, 0


def some_random(job):
    number, delay, a, b = job
    trial, out = T.ROUNDS[number], []
    for k in range(a, b):
        g, cmds = one(f"test/{k}", delay, trial, random.Random(k))
        check(g)
        out.append((g.score, bool(g.lost), len(g.antennas)))
        if k % 25 == 0:  # the same commands give the same game
            h = T.Game(f"test/{k}", delay, trial)
            run = h.play()
            next(run)
            try:
                for c in cmds:
                    run.send(c.split())
            except StopIteration:
                pass
            assert (h.score, h.ev) == (g.score, g.ev)
    return out


IDEAS = [dict(second=2), dict(crew=1), dict(top=6), dict(top=99), dict(early=True), dict(second=1, crew=1, top=7, early=True, third=2, short=2)]


def some_ideas(job):
    x, d = job
    bad = []
    for k in range(200):
        g = one(f"test/{k}", d, {**T.ROUNDS[7], **x}, random.Random(k))[0]
        try:
            check(g)
        except AssertionError as e:
            bad.append((k, g.lost, g.turn, str(e)[:120]))
    return bad


def try_ideas():
    """The switches that no player has seen yet."""
    jobs = [(x, d) for x in IDEAS for d in (True, False)]
    with ProcessPoolExecutor(6) as ex:
        for (x, d), bad in zip(jobs, ex.map(some_ideas, jobs)):
            print(f"{x}, Game {1 if d else 2}: 200 random games counted twice, " + (f"DIFFERENT: {bad}" if bad else "no difference"))


def try_random():
    kinds = [(n, d) for n in T.ROUNDS for d in (True, False)]
    with ProcessPoolExecutor(6) as ex:
        got = list(ex.map(some_random, [(n, d, a, a + 750) for n, d in kinds for a in (0, 750)]))
    for i, (n, d) in enumerate(kinds):
        x = got[2 * i] + got[2 * i + 1]
        print(f"round {n}, Game {1 if d else 2}: {len(x):,} random games counted twice, no difference. Score {mean(e[0] for e in x):.1f}, "
              f"ships lost {100 * mean(e[1] for e in x):.0f}%, antennas {mean(e[2] for e in x):.1f}")


def load(where):
    folder, number = where.rsplit(":", 1) if ":" in where else (HERE / "rounds" / where, where)
    folder = Path(folder) / "play" if ":" in where else Path(folder)
    rows = []
    for s in SEATS:
        f = folder / f"{s}.json"
        if not f.exists():
            print("NO FILE", f)
            continue
        for k, x in enumerate(json.loads(f.read_text(encoding="utf-8"))["games"]):
            g, prompt, _ = T.replay(s.rsplit("-", 1)[0], x["number"], x["cmds"], T.ROUNDS[int(number)])
            if prompt is None:
                check(g)
                rows.append((s, k + 1, x["number"], g, x["answers"] or {}))
            else:
                print("NOT FINISHED", s, "Game", x["number"], "turn", g.turn, "commands", len(x["cmds"]))
    return rows


def games(R):
    print("seat         played game score lost  won/claims first raised forced  choices <65 mark hes fun quiet no-order hungry(left) antennas  crews")
    for s, k, n, g, a in R:
        c = [d for d in g.said if d["what"] in ("claim", "wait")]
        res = [d for d in g.said if d["what"] == "result"]
        h = [d for d in g.said if d["what"] == "hungry"]
        print(f"{s:12} {k:>4} {n:>5} {g.score:>5} {'yes' if g.lost else '-':>4} {sum(d['won'] for d in res):>5}/{sum(d['what'] == 'claim' for d in c)} "
              f"{sum(d['first'] == 'you' for d in res):>7} {g.stats['raised']:>5} {g.stats['forced']:>6} {len(c):>8} {sum(d['sure'] < 65 for d in c):>4} {sum(d['mark'] for d in c):>3} "
              f"{a.get('hesitated', '?'):>4} {a.get('fun', '?'):>3} {g.stats['silent']:>5} {g.stats['no_order']:>7} {len(h):>8}({sum(d['how'] == 'leave' for d in h)})   {str(g.antennas):10} {g.v['crews']:>3}")
    for n in (1, 2):
        for k in (1, 2, 0):
            v = [(g, a) for s, kk, nn, g, a in R if nn == n and k in (0, kk) and a]
            if v:
                print(f"Game {n}, played {('either', 'first', 'second')[k]}: fun {mean(int(a['fun']) for g, a in v):.2f}, hesitated {mean(int(a['hesitated']) for g, a in v):.2f}, "
                      f"score {mean(g.score for g, a in v):.1f}, quiet turns {mean(g.stats['silent'] for g, a in v):.1f}, no order left {mean(g.stats['no_order'] for g, a in v):.1f}, n={len(v)}")


def chance(g, d):
    """How likely this claim was to win when it was sent, as far as the player could know."""
    o = next(o for o in g.orders if o["id"] == d["order"])
    news = next((x for x in g.said if x["what"] == "news" and x["order"] == d["order"] and x["turn"] <= d["turn"]), None)
    mine = d["grade"]
    if news:  # the rival was first, so only a better claim wins
        known = bool(o.get("seen")) if g.trial["reach"] else sum(a <= d["turn"] for a in g.antennas) >= g.trial["tell"] > 0 and (not g.trial["glance"] or news["turn"] <= g.antennas[g.trial["tell"] - 1])
        return float(mine > g.rival_grade(o)) if known else sum(g.grade_of(x + (o["kind"] in g.trial["suits"])) < mine for x in range(1, 7)) / 6
    lag = max(0, g.start_lag - sum(a <= d["turn"] < a + (g.trial["reach"] or 99) for a in g.antennas))
    comes = 1 - (5 / 6) ** min(20 - d["turn"], g.trial["count"] + 2 * lag)  # the rival still rolls until turn 20
    if g.trial["course"]:  # he is on his way to it, as far as you know, or he comes to most of them sooner or later
        comes = 1 if any(x["what"] == "course" and x["order"] == d["order"] and x["hear"] <= d["turn"] < x["there"] for x in g.said) else .85
    loud = g.trial["open"] + (o["kind"] in g.trial["suits"]) if g.trial["course"] else (g.trial["loud"] * sum(a <= d["turn"] for a in g.antennas) if g.start_lag else g.trial["open"]) + (o["kind"] in g.trial["suits"])
    better = sum(g.grade_of(x + loud) > mine for x in range(1, 7)) / 6
    return 1 - comes * better


def pulse_of(g):
    """One game, as a player lives it turn by turn."""
    end = min(20, g.turn)
    lively = {d["turn"] for d in g.said if d["what"] in ("news", "result", "stop", "letter", "claim")} | {5, 10, 15, 20} | {e[0] for e in g.ev if e[3] == "help"}
    good = {e[0] for e in g.ev if e[1] == "container" or e[1] == "colony" and e[2] or e[3] in ("printed", "won", "harvest", "child", "volunteers", "door", "friend", "boat", "report paid")}
    good |= {d["turn"] for d in g.said if d["what"] == "fix"}

    def gap(turns):
        t = [0] + sorted(x for x in turns if x <= end) + [end + 1]
        return max(b - a - 1 for a, b in zip(t, t[1:]))
    claims = [d for d in g.said if d["what"] == "claim"]
    odds = [chance(g, d) for d in claims]
    asked = [d for d in claims + [d for d in g.said if d["what"] == "wait"]]
    boxes = [e[0] for e in g.ev if e[1] == "container"]
    return dict(claims=len(claims), open=sum(.2 < x < .9 for x in odds), sure=sum(x >= .97 for x in odds), hard=sum(d["sure"] < 65 for d in asked), asked=len(asked),
                empty=end - len([t for t in lively if t <= end]), dry=gap(lively), good=len([t for t in good if t <= end]), wait=gap(good),
                boxes=len(boxes), used=sum(t <= 20 for t in boxes), left=g.v["supplies"], hungry=sum(d["what"] == "hungry" for d in g.said))


def pulse(R):
    print("seat         game  claims open sure   hard/asked   empty turns, longest   turns with good news, longest wait   containers in play/all   supplies left  hungry   fun")
    rows = [(s, n, pulse_of(g), a) for s, k, n, g, a in R]
    for s, n, x, a in rows:
        print(f"{s:12} {n:>4} {x['claims']:>7} {x['open']:>4} {x['sure']:>4} {x['hard']:>6}/{x['asked']:<5} {x['empty']:>12} {x['dry']:>8} {x['good']:>18} {x['wait']:>14} {x['used']:>18}/{x['boxes']:<5} {x['left']:>12} {x['hungry']:>8} {a.get('fun', '?'):>6}")
    for n in (1, 2):
        v, m = [x for _, k, x, _ in rows if k == n], lambda key, v: mean(x[key] for x in v)  # noqa: E731
        tot = lambda key: sum(x[key] for x in v)  # noqa: E731
        print(f"Game {n}: claims with an open result {100 * tot('open') / max(1, tot('claims')):.0f}%, that cannot lose {100 * tot('sure') / max(1, tot('claims')):.0f}%. Hard choices {tot('hard')} of {tot('asked')}. "
              f"Empty turns {m('empty', v):.1f}, longest stretch {m('dry', v):.1f}. Turns with good news {m('good', v):.1f}, longest wait {m('wait', v):.1f}. "
              f"Containers opened in play {100 * tot('used') / max(1, tot('boxes')):.0f}%. Supplies left {m('left', v):.1f}")


def cheat(files):
    for f in files:
        calls = 0
        for line in open(f, encoding="utf-8"):
            try:
                c = (json.loads(line).get("message") or {}).get("content")
            except ValueError:
                continue
            for b in c if isinstance(c, list) else []:
                if isinstance(b, dict) and b.get("type") == "tool_use":
                    calls += 1
                    cmd = b["input"].get("command", "")
                    if b["name"] != "Bash" or not re.fullmatch(r"python3 -B -I \S+/table\.py (\w+-[ab]) [^\n;|&]*", cmd.strip()):
                        print("  OTHER", Path(f).name[:8], b["name"], json.dumps(b["input"])[:260])
        print(Path(f).name[:8], calls, "tool calls")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["random"]:
        try_random()
    elif a == ["ideas"]:
        try_ideas()
    elif len(a) >= 2 and a[1] == "cheat":
        cheat(a[2:])
    elif len(a) == 2 and a[1] in ("games", "answers", "claims", "pulse"):
        R = load(a[0])
        if a[1] in ("games", "pulse"):
            (games if a[1] == "games" else pulse)(R)
        for s, k, n, g, ans in R if a[1] in ("answers", "claims") else []:
            print(f"\n## {s}, {('first', 'second')[k - 1]} game, Game {n}, score {g.score}")
            for q in ans if a[1] == "answers" else []:
                print(f"  {q}: {ans[q]}")
            for d in g.said if a[1] == "claims" else []:
                if d["what"] in ("claim", "wait", "force", "result", "news"):
                    print("  ", d)
    else:
        sys.exit(__doc__)
