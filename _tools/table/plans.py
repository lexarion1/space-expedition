#!/usr/bin/env python3
"""Fixed plans against the referee: does one of them always win, and is a trial rule worth using?

    python3 -B -I _tools/table/plans.py antennas | price | hunger | first | recipes | ship | hold | orders | round6 | next | round7 | greedy | after7     5 to 20 seconds each

The plans see only what a player sees. They are simple: they never change their mind, so a small gain may be bigger for a person.
"""
import random  # noqa: F401
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import check  # noqa: E402
import table as T  # noqa: E402

BY = {p[0]: p for p in T.PLANETS}
N = 2000
# least: lowest grade it claims. up: raises when it can, and keeps `reserve` supplies. keep: crews kept aboard, `late` from turn 12
# hold: from this turn it leaves colony orders unclaimed until the last moment, and settles for them again and again
# call: "food" = asks Earth for supplies when it will go hungry, "fuel" = also to raise claims. drop: gives back orders it cannot meet
# listen: with 2 antennas it uses what it hears about the rival
# antennas: how many it wants, each when it keeps `spare` supplies. hungry: pay (trust), leave (a crew), mix (trust above 3, else a crew)
BASE = dict(least=1, up=1, reserve=4, keep=4, late=None, hold=99, antennas=0, spare=0, hungry="pay", listen=1, call="", drop=0)


def choose(g, prompt, s):
    if s["drop"] and "drop " in prompt and (g.v["earth"] > 2 or g.trial["early"]) and g.turn < 17:
        for o in g.orders:
            if o["id"] in re.search(r"drop ([A-Z|]+)", prompt)[1] and not o["mine"] and not o["decided"] and (o["kind"] == "grow" and g.v["crews"] < 9 or o["kind"] in ("colony", "heavy") and not o["have"] and g.v["crews"] < 4 or not g.alive(o)):
                return f"drop {o['id']}"
    if s["call"] and "call (" in prompt and g.v["earth"] > 2:
        broke = "Now you can pay" not in prompt if "UPKEEP" in prompt else "STOP." in prompt and g.v["supplies"] < (2 if not g.lag else 4)
        fuel = s["call"] == "fuel" and "CLAIM OR" in prompt and not g.lag and g.v["supplies"] < 4 + s["reserve"] and any(0 < g.grade(o) < 3 for o in g.orders if g.alive(o))
        if broke or fuel:
            return "call"
    if "Choose a fix" in prompt:
        left = re.search(r"> fix (.*)", prompt)[1].split("|")
        return "fix " + next(f for f in ("water", "temperature", "soil", "air") if f in left)
    if "> order" in prompt:
        return "order 1 2 3 4 5"
    if "UPKEEP" in prompt:
        if "| leave" not in prompt or s["hungry"] == "pay" or s["hungry"] == "mix" and g.v["mood"] > 3 and g.turn < 15:
            return "pay"
        return "leave"
    if "STOP." in prompt:
        keep = s["late"] if s["late"] and g.turn >= 12 else s["keep"]
        two = [BY[n] for n in re.findall(r"^  [12]: (\w+):", prompt, re.M)]
        op = {o["kind"]: o for o in g.orders if g.alive(o) and not (g.trial["once"] and o["kind"] in ("colony", "heavy") and o["have"])}
        best = (-99, "", 0)
        for i, p in enumerate(two, 1):
            base, bad = p[2] * (1 if g.v["supplies"] < 8 else .5), len(g.unfixed(p))
            tries = [("take", 0, 0)]
            for kind in ("colony", "heavy"):
                if kind not in op or kind == "heavy" and "gravity" not in p[1] or kind == "colony" and bad > 2:
                    continue
                for n in range(3, 7):
                    if n - bad < 1 or g.v["crews"] - n < keep:
                        continue
                    gr = 3 - bad if kind == "colony" else 3 if n >= 6 else 2 if n >= 4 else 1
                    tries.append((f"{kind} {n}", 2.5 * max(0, gr - op[kind]["have"]) - .75 * n + (3 if n - bad >= 2 else -1), 0))
            if "relay" in op and g.v["crews"] - 1 >= keep:
                tries.append(("relay", (2, 2, .5, 1.5, -1)[min(4, op["relay"]["relays"])], 0))
            if "ruins" in op and p[3]:
                for n, gr in ((2, 1), (5, 2), (8, 3)):
                    if n <= g.v["supplies"] + p[2]:
                        tries.append((f"ruins {n}", 2.5 * max(0, gr - op["ruins"]["have"]) - .5 * n, n))
            for what, v, cost in tries:
                if v + base > best[0]:
                    best = (v + base, f"stop {i} {what}", g.v["supplies"] + p[2] - cost)
        price = int((re.search(r"antenna, for (\d+)", prompt) or [0, 0])[1])
        ant = "antenna, for" in prompt and len(g.antennas) < s["antennas"] and best[2] >= price + s["spare"] and "relay" not in best[1]
        if ant and len(g.antennas) == 1 and g.trial["crew"]:
            ant = g.v["crews"] - g.trial["crew"] - (int(best[1].split()[3]) if best[1].split()[2] in ("colony", "heavy") else 0) >= max(2, keep)
        if ant and g.trial["slot"]:
            return best[1][:6] + " take antenna"
        return best[1] + " antenna" * ant
    for o in g.orders:
        if g.alive(o) and g.grade(o):
            gr, final = g.grade(o), g.turn >= (o["last"] if o["rival"] else 30 - g.my_time())
            up = s["up"] and gr < 3 and g.v["supplies"] >= g.cost(gr) + s["reserve"]
            if s["listen"] and g.heard(o) and o["first"] == "rival":  # raise only if that beats the claim it heard
                up = up and gr <= g.heard(o) < gr + 1
            wait = o["kind"] in ("colony", "heavy") and g.turn >= s["hold"] and g.v["crews"] - 3 >= (s["late"] or s["keep"])
            if gr + bool(up) >= s["least"] and not wait or final:
                return f"claim {o['id']}{' raise' if up else ''} sure=80"
    return "wait sure=80"


def run(job):
    trial, delay, plan, a, b = job
    trial, s, out = dict(trial), {**BASE, **dict(plan)}, []
    for k in range(a, b):
        g = T.Game(f"plans/{k}", delay, trial)
        r = g.play()
        p = next(r)
        try:
            while True:
                q = r.send(choose(g, p, s).split())
                assert not q.startswith("ERROR"), (q, p)
                p = q
        except StopIteration:
            pass
        check.check(g)
        res = [d for d in g.said if d["what"] == "result"]
        out.append((g.score, bool(g.lost), sum(d["won"] for d in res), g.stats["no_order"], len(g.antennas), sum(d["what"] == "hungry" for d in g.said),
                    max([d["turn"] for d in g.said if d["what"] == "claim"] or [0]), sum(d["what"] == "claim" for d in g.said), sum(e[3] == "never claimed" for e in g.ev)))
    return out


def table(title, rows):
    """rows: (name, trial, plan). Two halves with other dice: a difference that shows in only one half is luck."""
    print(f"\n{title}\n{'':52}Game 1: score (half 1/half 2), lost, won, turns with no order, antennas, hungry, last claim, claims, never claimed   | Game 2: score, lost, no order, last claim")
    jobs = [(tuple(t.items()), d, tuple(p.items()), a, a + N // 2) for _, t, p in rows for d in (True, False) for a in (0, N // 2)]
    with ProcessPoolExecutor(4) as ex:
        got = list(ex.map(run, jobs))
    for i, (name, _, _) in enumerate(rows):
        a, b, c, d = got[4 * i:4 * i + 4]
        v, w = a + b, c + d
        m = lambda x, j: mean(e[j] for e in x)  # noqa: E731
        print(f"{name:52}{m(v, 0):5.1f} ({m(a, 0):.1f}/{m(b, 0):.1f}) {100 * m(v, 1):3.0f}%  {m(v, 2):.1f}  {m(v, 3):4.1f}  {m(v, 4):.1f}  {m(v, 5):.1f}  {m(v, 6):4.1f}  {m(v, 7):.1f}  {m(v, 8):.1f}   | {m(w, 0):5.1f} {100 * m(w, 1):3.0f}%  {m(w, 3):4.1f}  {m(w, 6):4.1f}")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    four, five = T.ROUNDS[4], T.ROUNDS[5]
    if what == "first":
        table("Who was first?", [(f"{n}, plan: claim from {('', 'weak', 'good')[l]}, raise {('never', 'yes')[u]}", {**four, "first": f}, dict(least=l, up=u))
                                 for f, n in (("news", "news can flip it"), ("claim", "first claim stays first"), ("owns", "first claim wins the order")) for l, u in ((1, 1), (1, 0), (2, 0))])
    elif what == "antennas":
        rows = [("no antennas", {**four, "first": "claim"}, {})]
        for slot in (False, True):
            for price in (1, 2, 3, 4):
                rows += [(f"price {price}{', takes the stop' * slot}: wants {n}", {**four, "first": "claim", "antenna": price, "slot": slot}, dict(antennas=n)) for n in ((1, 2) if not slot else (2,))]
        rows += [(f"price {p}: wants 2, only with 4 supplies to spare", {**four, "first": "claim", "antenna": p}, dict(antennas=2, spare=4)) for p in (2, 3, 4)]
        table("Is an antenna worth its price?", rows)
    elif what == "price":
        table("Antenna prices with the round 5 rules, hungry crews may leave", [(f"price {p}: wants {n}", {**five, "antenna": p}, dict(antennas=n, hungry="mix"))
                                                                              for p in (1, 2, 3) for n in (0, 1, 2)])
    elif what == "hunger":
        table("Hunger as a choice", [(f"keep {k} crews, {h}", {**four, "first": "claim", "hunger": "choice"}, dict(keep=k, hungry=h, reserve=r)) for k, r in ((2, 0), (4, 4), (5, 6)) for h in ("pay", "leave", "mix")])
    elif what == "recipes":
        table("Round 5 rules: does a blind recipe win?", [(n, five, p) for n, p in (
            ("claim at once, raise, go broke", dict(reserve=0, keep=2)), ("the same, crews leave when hungry", dict(reserve=0, keep=2, hungry="leave")),
            ("claim at once, never raise, 2 antennas", dict(up=0, antennas=2)), ("claim at once, never raise", dict(up=0)),
            ("wait for good, never raise, 2 antennas", dict(least=2, up=0, antennas=2)), ("wait for good, never raise", dict(least=2, up=0)),
            ("wait for perfect, raise", dict(least=3)), ("wait until the last turn", dict(least=4)))])
    elif what == "hold":
        table("Settle again and again for one unclaimed order", [(f"keep {k}{f', late {l}' if l else ''}: hold from turn {h if h < 99 else 'never'}", five, dict(keep=k, late=l, hold=h, hungry="mix"))
                                                                 for k, l in ((4, None), (4, 1)) for h in (99, 1, 10, 14)])
    elif what == "orders":
        steps = [("round 5, hunger costs trust", {**five, "hunger": "trust"}), ("+ orders keep coming", {**five, "hunger": "trust", "again": True}),
                 ("+ one colony per order", {**five, "hunger": "trust", "again": True, "once": True}), ("+ antennas tell = round 6", T.ROUNDS[6])]
        table("Round 6, one rule at a time", [(f"{n}: keep {k}, late {l or k}, {a} antennas", r, dict(keep=k, late=l, antennas=a, reserve=6)) for k, l, a in ((4, None, 0), (4, 1, 2)) for n, r in steps])
    elif what == "round6":
        six = T.ROUNDS[6]
        table("Round 6: does a blind recipe win?", [(n, six, p) for n, p in (
            ("claim at once, raise, go broke", dict(reserve=0, keep=2)), ("claim at once, raise, keep 5 crews", dict(reserve=6, keep=5)),
            ("the same, empty the ship from turn 12", dict(reserve=6, keep=5, late=1)), ("the same, 1 antenna", dict(reserve=6, keep=5, late=1, antennas=1)),
            ("the same, 2 antennas", dict(reserve=6, keep=5, late=1, antennas=2)), ("the same, 2 antennas, does not listen", dict(reserve=6, keep=5, late=1, antennas=2, listen=0)),
            ("wait for good, never raise", dict(least=2, up=0, keep=5)), ("wait for perfect, raise", dict(least=3, keep=5)), ("wait until the last turn", dict(least=4, keep=5)))])
    elif what == "next":
        six = T.ROUNDS[6]
        table("After round 6: a third order with 2 antennas, and small ships that eat less", [
            (f"{n}: {a} antennas", {**six, **r}, dict(reserve=6, keep=5, late=1, antennas=a))
            for n, r in (("round 6", {}), ("3 orders", dict(third=2)), ("small ship eats 2", dict(small=2)), ("both", dict(third=2, small=2)), ("eats 2, trust by shortage", dict(small=2, short=2)), ("trust by shortage", dict(short=2))) for a in (0, 1, 2)])
    elif what == "round7":
        seven, p = T.ROUNDS[7], dict(reserve=6, keep=5, late=1)
        table("Round 7: calling for supplies and giving orders back", [(f"{a} antennas: {n}", seven, dict(p, antennas=a, **x)) for a in (0, 1, 2) for n, x in (
            ("neither", {}), ("calls when hungry", dict(call="food")), ("calls to raise too", dict(call="fuel")), ("gives back", dict(drop=1)), ("calls to raise, gives back", dict(call="fuel", drop=1)))])
    elif what == "after7":
        seven, p = T.ROUNDS[7], dict(reserve=4, keep=5, late=1, call="fuel", drop=1)
        table("After round 7: a dearer second antenna, a dearer perfect, giving back early for nothing", [
            (f"{n}: {a} antennas", {**seven, **r}, dict(p, antennas=a))
            for n, r in (("round 7", {}), ("second antenna 4 supplies", dict(second=2)), ("second antenna 2 supplies, 1 crew", dict(crew=1)), ("perfect costs 6", dict(top=6)), ("no raise to perfect", dict(top=99)),
                         ("give back early, free", dict(early=True)), ("all three: crew, no raise to perfect, early", dict(crew=1, top=99, early=True))) for a in (0, 2)])
    elif what == "greedy":
        seven = T.ROUNDS[7]
        table("Round 7: does burning everything pay now?", [(n, seven, dict(p, call="fuel", drop=1)) for n, p in (
            ("go broke", dict(reserve=0, keep=2)), ("go broke, 2 antennas", dict(reserve=0, keep=2, antennas=2)), ("keep 3 crews, 2 antennas", dict(reserve=0, keep=3, late=1, antennas=2)),
            ("keep 5, 2 antennas", dict(reserve=0, keep=5, late=1, antennas=2)))])
    elif what == "ship":
        table("Emptying the ship from turn 12", [(f"{n}: keep {k}, late {l or k}", t, dict(keep=k, late=l, reserve=6)) for n, t in (("round 4", four), ("round 5", five)) for k in (5, 7) for l in (None, 1)])
    else:
        sys.exit(__doc__)
