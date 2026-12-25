#!/usr/bin/env python3
"""Fixed plans against the referee: does one of them always win, and is a trial rule worth using?

    python3 -B -I _tools/table/plans.py antennas | price | hunger | first | recipes | ship | hold | orders | round6 | next | round7 | greedy | after7 | round8 | prize | prize2 | rise | loud9 | blind9 | round10 | blind10 | round11 | blind11 | round12 | blind12 | round13 | blind13 | round14 | round15 | round16 | blind16 | deaf | cards | repairs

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
# care: sends help when a colony asks (2 = also calls Earth for it), and keeps `spare2` supplies unless it is the last turn to answer
# greed: leaves an order alone until its prize has grown by this much, unless the rival claims it first or it is the last turn
# lean: asks its colonies for supplies when it will go hungry. own: from this turn it founds colonies that no order asks for
# guard: makes its claim better when the rival answers it: never, always, or by the odds. watch: lets a prize grow while it knows that the rival is busy elsewhere
# read: lets a prize grow whenever it can work out that he will not land there on the next turn: he is busy, or he left too late. mast: builds no antennas from this turn on
# step: waits only if the prize grows within this many turns. folk: asks a colony for 1 crew when it has this many crews or fewer, and food
# snipe: lets every prize grow until it hears that the rival flies to that order, and claims just before him
# antennas: how many it wants, each when it keeps `spare` supplies. hungry: pay (trust), leave (a crew), mix (trust above 3, else a crew)
BASE = dict(least=1, up=1, reserve=4, keep=4, late=None, hold=99, antennas=0, spare=0, hungry="pay", listen=1, call="", drop=0, care=1, spare2=2, greed=0, lean=0, own=99, guard="odds", watch=0, snipe=0, read=0, mast=99, step=0, folk=0)


def worth(g, o):
    """Containers and trust that a defence adds on average, as far as the player can know."""
    known, plus = g.heard(o), (g.trial["open"] if o["loud"] else 0) + (o["kind"] in g.trial["suits"])
    rolls = [known] * 6 if known else [g.grade_of(x + plus) for x in range(1, 7)]
    back = (7 - g.trial["counter"]) / 6 if g.trial["counter"] else 0  # how often he answers a defence
    wins = lambda m, up=0: sum(m > min(4, r + up) or m == min(4, r + up) and o["first"] == "you" for r in rolls) / 6  # noqa: E731
    pay = lambda m: g.trial["prize"][min(3, m) - 1] + g.prize(o) + 1  # noqa: E731
    m = o["mine"] + 1
    return ((1 - back) * wins(m) + back * wins(m, 1)) * pay(m) - wins(o["mine"]) * pay(o["mine"])


def choose(g, prompt, s):
    if s["guard"] != "never" and "defend " in prompt:
        for o in g.can_defend():
            if g.v["supplies"] >= g.shield() and (s["guard"] == "always" or worth(g, o) >= g.shield() / (4 if g.turn <= 20 else 5)):
                return f"defend {o['id']}"
    if "YOUR CLAIM for" in prompt:
        return "leave"
    if "THE LAST DECISION" in prompt:
        return "done"
    if "ANSWER" in prompt and ("WAITS FOR" in prompt or "LAST TURN TO ANSWER " in prompt):
        way = re.findall(r"\n> (?:send (\w+) \((\d+) supplies\) \| )?(later|refuse)", prompt)[0]
        if way[0] and s["care"] and (way[2] == "refuse" or g.v["supplies"] - int(way[1]) >= s["spare2"]):
            return f"send {way[0]}"
        if not way[0] and s["call"] and g.v["earth"] > 2 and s["care"] > 1:
            return "call"
        return way[2]
    if "WHO HEARS" in prompt:
        return "tell earth" if g.v["earth"] <= g.v["mood"] else "tell crew"
    if "BEFORE THE UPKEEP" in prompt:
        return "call" if "call (" in prompt and s["call"] and g.v["earth"] > 2 else "go"
    if s["drop"] and g.trial["concede"] and "drop " in prompt and g.turn < 17:
        for o in g.orders:
            if o["id"] in "|".join(re.findall(r"drop ([A-Z|]+)", prompt)) and not o["mine"] and not o["decided"]:
                far = o["kind"] == "grow" and g.v["crews"] < 9 or o["kind"] in ("colony", "heavy") and not o["have"] and g.v["crews"] < 4
                if o["rival"] and g.v["earth"] > 3 and (far or not g.alive(o) or g.heard(o) >= 3) or not o["rival"] and far and g.v["supplies"] >= 6:
                    return f"drop {o['id']}"
    elif s["drop"] and "drop " in prompt and (g.v["earth"] > 2 or g.trial["early"]) and g.turn < 17:
        for o in g.orders:
            if o["id"] in re.search(r"drop ([A-Z|]+)", prompt)[1] and not o["mine"] and not o["decided"] and (o["kind"] == "grow" and g.v["crews"] < 9 or o["kind"] in ("colony", "heavy") and not o["have"] and g.v["crews"] < 4 or not g.alive(o)):
                return f"drop {o['id']}"
    if s["call"] and "call (" in prompt and g.v["earth"] > 2:
        broke = "Now you can pay" not in prompt if "UPKEEP" in prompt else "STOP." in prompt and g.v["supplies"] < (2 if not g.lag else 4)
        fuel = s["call"] == "fuel" and "CLAIM OR" in prompt and not g.lag and g.v["supplies"] < 4 + s["reserve"] and any(0 < g.grade(o) < 3 for o in g.orders if g.alive(o))
        if broke or fuel:
            return "call"
    if s["lean"] and "ask " in prompt and "| ask" in prompt.replace("> any time: ask", "| ask") and ("Now you can pay" not in prompt if "UPKEEP" in prompt else "STOP." in prompt and g.v["supplies"] < (2 if not g.lag else 4)):
        return "ask " + re.search(r"ask (\w+)", prompt.split("any time:")[1])[1]
    if s["folk"] and "the word crew" in prompt and g.v["crews"] <= s["folk"] and g.v["supplies"] >= 4 and g.turn < 18:
        return "ask " + re.search(r"ask (\w+)", prompt.split("any time:")[1])[1] + " crew"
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
            if g.trial["free"] and g.turn >= s["own"] and bad <= 2:
                tries += [(f"settle {n}", (3 if n - bad >= 2 else -1) - .75 * n, 0) for n in range(3, 7) if n - bad >= 1 and g.v["crews"] - n >= keep]
            for what, v, cost in tries:
                if v + base > best[0]:
                    best = (v + base, f"stop {i} {what}", g.v["supplies"] + p[2] - cost)
        price = int((re.search(r"antenna, for (\d+)", prompt) or [0, 0])[1])
        ant = "leave an antenna" in prompt and g.near() < s["antennas"] and g.turn < s["mast"] and best[2] >= price + s["spare"] and ("relay" not in best[1] or g.trial["apart"])
        if ant and (g.near() == 1 and g.trial["crew"] or g.trial["staff"]):
            ant = g.v["crews"] - g.trial["crew"] * (g.near() == 1) - g.trial["staff"] - (int(best[1].split()[3]) if best[1].split()[2] in ("colony", "heavy", "settle") else 1 if "relay" in best[1] else 0) >= max(2, keep)
        if ant and g.trial["slot"]:
            return best[1][:6] + " take antenna"
        return best[1] + " antenna" * ant
    for o in g.orders:
        if g.alive(o) and g.grade(o):
            gr, final = g.grade(o), g.turn >= (o["last"] if o["rival"] else g.end() - g.my_time())
            up = s["up"] and "raise" in prompt and gr < 3 and g.v["supplies"] >= g.cost(gr) + s["reserve"]
            if g.junk(o) and not up:
                continue
            if s["listen"] and g.heard(o) and o["first"] == "rival" and not g.junk(o):  # raise only if that beats the claim it heard
                up = up and gr <= g.heard(o) < gr + 1
            greedy = g.trial["rise"] and not o["rival"] and g.prize(o) < s["greed"] and g.grows(o)
            x = g.ship if g.trial["course"] else None
            if s["watch"] and x and x.get("known") and x["order"] != o["id"] and not o["rival"] and g.turn + 1 < g.soonest(x) and g.turn < 19:
                greedy = greedy or (g.grows(o) or 99) - g.turn in range(1, 3) and g.grows(o)
            if s["snipe"] and not o["rival"] and g.grows(o) and g.turn < 19 and not (x and x.get("known") and x["order"] == o["id"]):
                greedy = True
            if s["read"] and x and not o["rival"] and g.grows(o) and g.turn < 19:
                heard = g.turn >= x["left"] + g.lag  # you know when he left, because you heard where he landed
                greedy = greedy or heard and g.turn + 1 < g.soonest(x) or heard and not g.trial["whim"] and [d for d in g.said if d["what"] == "course"][-1]["mine"] or bool(x.get("known") and x["order"] != o["id"])
            if s["step"] and not o["rival"] and g.turn < 19 and g.grows(o) and g.grows(o) - g.turn <= s["step"]:
                greedy = True
            wait = greedy or o["kind"] in ("colony", "heavy") and g.turn >= s["hold"] and g.v["crews"] - 3 >= (s["late"] or s["keep"])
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


def cards(number):
    """How good are the cards that a round dealt? Twelve plans play each set, with the delay and without it."""
    r, p = T.ROUNDS[number], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
    plans = [dict(p, **x) for x in ({}, dict(step=1), dict(greed=1), dict(antennas=0), dict(antennas=2), dict(guard="never"), dict(keep=7, late=None), dict(reserve=0, keep=2), dict(reserve=0, keep=2, step=1),
                                    dict(reserve=0, own=1, keep=1), dict(reserve=0, own=1, keep=1, folk=3), dict(reserve=0, keep=3, late=1, drop=0, own=99, lean=0, guard="always"))]

    def score(persona, n, delay):
        out = []
        for plan in plans:
            g = T.Game(f"{T.SALT}{r['deal']}/{persona}/{n}", delay, r)
            q = g.play()
            prompt = next(q)
            try:
                while True:
                    prompt = q.send(choose(g, prompt, {**BASE, **plan}).split())
            except StopIteration:
                out.append(g.score)
        return mean(out)
    print(f"\nThe cards of round {number}: the average score of {len(plans)} plans\n{'':12}set 1: with delay, without   | set 2: with delay, without")
    for persona in ("veteran", "explorer", "newcomer", "breaker"):
        a = [score(persona, n, d) for n in (1, 2) for d in (True, False)]
        print(f"{persona:12}{a[0]:17.1f}{a[1]:9.1f}   |{a[2]:18.1f}{a[3]:9.1f}")
    print("Game 1 got set " + ("2, and Game 2 got set 1" if r["mirror"] else "1, and Game 2 got set 2"))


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
    elif what == "round8":
        seven, eight, p = T.ROUNDS[7], T.ROUNDS[8], dict(reserve=4, keep=5, late=1, call="fuel", drop=1)
        table("Round 8, one rule at a time", [(f"{n}: {a} antennas", r, dict(p, antennas=a)) for a in (0, 1, 2) for n, r in (
            ("round 7", seven), ("no raise to perfect, early", {**seven, "top": 99, "early": True}), ("+ loud antennas", {**seven, "top": 99, "early": True, "loud": 1}),
            ("+ letters", {**seven, "top": 99, "early": True, "loud": 1, "letters": 4}), ("+ last shipment, late orders = round 8", eight), ("round 8, not loud", {**eight, "loud": 0}), ("round 8, twice as loud", {**eight, "loud": 2}))])
        table("Round 8: does a blind recipe win?", [(n, eight, dict(p, **x)) for n, x in (
            ("claim at once, raise, 1 antenna", dict(antennas=1)), ("the same, ignores the letters", dict(antennas=1, care=0)), ("the same, calls Earth for them", dict(antennas=1, care=2)),
            ("go broke, 2 antennas", dict(reserve=0, keep=2, antennas=2)), ("go broke, none", dict(reserve=0, keep=2)), ("wait for good, never raise", dict(least=2, up=0)), ("wait for perfect", dict(least=3)),
            ("wait until the last turn", dict(least=4)), ("wait until the last turn, 2 antennas", dict(least=4, antennas=2)), ("few crews stay aboard", dict(keep=3)), ("many crews stay aboard", dict(keep=7, late=None)))])
    elif what in ("rise", "loud9", "blind9"):
        nine, p = T.ROUNDS[9], dict(reserve=4, keep=5, late=1, call="fuel", drop=1)
        if what == "rise":
            table("Round 9: is it worth letting a prize grow?", [(f"+1 every {r} turns, at most {m}, {a} antennas: greed {k}", {**nine, "rise": r, "most": m}, dict(p, greed=k, antennas=a))
                                                              for r, m in ((3, 3), (2, 3)) for a in (0, 2) for k in (0, 1, 2)])
        elif what == "loud9":
            table("Round 9: how many antennas?", [(f"{n}: {a} antennas", {**nine, **r}, dict(p, greed=0, antennas=a)) for n, r in (
                ("round 9", {}), ("second needs no crew", dict(crew=0)), ("rival suits nothing", dict(suits=()))) for a in (0, 1, 2)])
        else:
            table("Round 9: does a blind recipe win?", [(n, nine, dict(p, **x)) for n, x in (
                ("claims at once, raises", {}), ("never raises", dict(up=0)), ("waits for good", dict(least=2, up=0)), ("waits for perfect", dict(least=3)), ("waits until the last turn", dict(least=4)),
                ("go broke", dict(reserve=0, keep=2)), ("many crews stay aboard", dict(keep=7, late=None)), ("ignores letters", dict(care=0)), ("never gives back", dict(drop=0)))])
    elif what in ("round10", "blind10"):
        nine, ten, p = T.ROUNDS[9], T.ROUNDS[10], dict(reserve=4, keep=5, late=1, call="fuel", drop=1)
        if what == "round10":
            table("Round 10, one rule at a time", [(f"{n}", {**nine, **r}, dict(p, antennas=a, **x)) for a in (0, 2) for n, r, x in (
                (f"round 9, {a} antennas", {}, {}), ("+ a lost claim pays 3", dict(comfort=3), {}), ("+ ask colonies", dict(lend=4), dict(lean=1)), ("+ colonies of your own, from turn 12", dict(free=True), dict(own=12)),
                ("+ colonies of your own, always", dict(free=True), dict(own=1)), ("+ the rival is one ship", dict(course=True, loud=0, long=True), {}), ("+ claims can be defended", dict(course=True, loud=0, long=True, defend=5), {}),
                ("all of them", ten, dict(lean=1, own=12)), ("all of them, waits while he is away", ten, dict(lean=1, own=12, watch=1)), ("all of them, never defends", ten, dict(lean=1, own=12, guard="never")), ("all of them, always defends", ten, dict(lean=1, own=12, guard="always")))])
        else:
            table("Round 10: does a blind recipe win?", [(n, ten, dict(p, **{"lean": 1, "own": 12, **x})) for n, x in (
                ("claims at once, raises", {}), ("never raises", dict(up=0)), ("waits for good", dict(least=2, up=0)), ("waits for perfect", dict(least=3)), ("waits until the last turn", dict(least=4)),
                ("go broke", dict(reserve=0, keep=2)), ("only colonies", dict(own=1, keep=1)), ("only colonies, never claims early", dict(own=1, keep=1, least=4)), ("many crews stay aboard", dict(keep=7, late=None)),
                ("ignores letters", dict(care=0)), ("never gives back", dict(drop=0)), ("never asks", dict(lean=0)), ("lets a prize grow by 2", dict(greed=2)))])
    elif what in ("round11", "blind11"):
        ten, eleven, p = T.ROUNDS[10], T.ROUNDS[11], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
        if what == "round11":
            table("Round 11, one rule at a time", [(n, r, dict(p, **x)) for n, r, x in (
                ("round 10", ten, {}), ("+ gifts always come", {**ten, "gift": 0}, {}), ("+ an antenna is 1 crew, no supplies", {**ten, "gift": 0, "antenna": 0, "crew": 0, "staff": 1}, {}),
                ("+ 12 supplies at the start", {**ten, "gift": 0, "antenna": 0, "crew": 0, "staff": 1, "start": 12}, {}), ("+ the prize grows every turn, his course comes late", {**eleven, "glance": False, "counter": 0}, {}),
                ("+ his grades are read out once", {**eleven, "counter": 0}, {}), ("+ he may answer a defence", eleven, {}), ("all of them, never defends", eleven, dict(guard="never")), ("all of them, always defends", eleven, dict(guard="always")))])
        else:
            table("Round 11: does a blind recipe win?", [(n, eleven, dict(p, **x)) for n, x in (
                ("claims at once, raises", {}), ("no antennas", dict(antennas=0)), ("two antennas early", dict(antennas=2)), ("never raises", dict(up=0)), ("waits for good", dict(least=2, up=0)), ("waits for perfect", dict(least=3)),
                ("waits until the last turn", dict(least=4)), ("lets a prize grow by 1", dict(greed=1)), ("lets a prize grow by 2", dict(greed=2)), ("lets a prize grow by 3", dict(greed=3)), ("claims just before he lands", dict(antennas=2, snipe=1)),
                ("go broke", dict(reserve=0, keep=2)), ("only colonies", dict(own=1, keep=1)), ("many crews stay aboard", dict(keep=7, late=None)), ("ignores letters", dict(care=0)), ("never gives back", dict(drop=0)), ("never asks", dict(lean=0)))])
    elif what in ("round12", "blind12"):
        eleven, twelve, p = T.ROUNDS[11], T.ROUNDS[12], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
        if what == "round12":
            steps, x = [("round 11", eleven)], dict(eleven)
            for n, more in (("+ he does not answer a defence", dict(counter=0)), ("+ prizes grow after 1, 3, 5 and 7 turns", dict(grow=twelve["grow"])), ("+ a die picks his next order", dict(whim=True)),
                            (f"+ an antenna works for {twelve['reach']} turns", dict(reach=twelve["reach"])), ("+ giving back is 2 supplies, no lost trust", dict(mild=True)), ("+ one last decision", dict(final=True, clear=True))):
                x = {**x, **more}
                steps.append((n, x))
            table("Round 12, one rule at a time", [(n, r, p) for n, r in steps] + [("all of them, never defends", twelve, dict(p, guard="never")), ("all of them, always defends", twelve, dict(p, guard="always"))])
        else:
            table("Round 12: does a blind recipe win?", [(n, twelve, dict(p, **x)) for n, x in (
                ("claims at once, raises", {}), ("no antennas", dict(antennas=0)), ("two antennas", dict(antennas=2)), ("two antennas, only before turn 8", dict(antennas=2, mast=8)), ("never raises", dict(up=0)), ("waits for good", dict(least=2, up=0)),
                ("waits for perfect", dict(least=3)), ("waits until the last turn", dict(least=4)), ("lets a prize grow by 1", dict(greed=1)), ("lets a prize grow by 2", dict(greed=2)), ("lets a prize grow by 3", dict(greed=3)), ("lets a prize grow by 4", dict(greed=4)),
                ("works out when he is busy", dict(antennas=2, read=1)), ("go broke", dict(reserve=0, keep=2)), ("only colonies", dict(own=1, keep=1)), ("many crews stay aboard", dict(keep=7, late=None)), ("ignores letters", dict(care=0)),
                ("never gives back", dict(drop=0)), ("never asks", dict(lean=0)))])
    elif what in ("round13", "blind13"):
        twelve, new, p = T.ROUNDS[12], T.ROUNDS[13], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
        if what == "round13":
            steps, x = [("round 12", twelve)], dict(twelve)
            for n, more in (("+ he can land on any turn", dict(roam=new["roam"])), ("+ what has grown goes to the first claim", dict(pot=True)), ("+ defend more than once", dict(many=True)),
                            ("+ colonies can send people", dict(folk=True)), ("+ a point for every 2 crews aboard", dict(aboard=new["aboard"])), ("+ giving back costs 2, 4, 6", dict(swap=new["swap"])), ("+ the mistakes of the table are gone", dict(fair=True))):
                x = {**x, **more}
                steps.append((n, x))
            table("Round 13, one rule at a time", [(n, r, p) for n, r in steps] + [("all of them, asks for people", new, dict(p, folk=3)), ("all of them, never defends", new, dict(p, guard="never"))])
        else:
            table("Round 13: does a blind recipe win?", [(n, new, dict(p, **x)) for n, x in (
                ("claims at once, raises", {}), ("no antennas", dict(antennas=0)), ("two antennas", dict(antennas=2)), ("never raises", dict(up=0)), ("waits for good", dict(least=2, up=0)), ("waits for perfect", dict(least=3)),
                ("waits 1 turn for a bigger bonus", dict(step=1)), ("waits up to 2 turns for it", dict(step=2)), ("lets the bonus grow by 1", dict(greed=1)), ("by 2", dict(greed=2)), ("by 3", dict(greed=3)), ("by 4", dict(greed=4)),
                ("go broke", dict(reserve=0, keep=2)), ("go broke, asks for people", dict(reserve=0, keep=2, folk=3)), ("only colonies", dict(own=1, keep=1)), ("only colonies, asks for people", dict(reserve=0, own=1, keep=1, folk=3)),
                ("many crews stay aboard", dict(keep=7, late=None)), ("never gives back", dict(drop=0)), ("never defends", dict(guard="never")), ("always defends", dict(guard="always")))])
    elif what in ("round14", "round15", "round16"):
        n, p = int(what[5:]), dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
        old, new = T.ROUNDS[n - 1], T.ROUNDS[n]
        steps, x = [(f"round {n - 1}", old)], dict(old)
        for k in new:
            if new[k] != old.get(k) and not (k == "honest" and n == 15):  # clock takes the place of honest
                x = {**x, k: new[k], **({"honest": False} if k == "clock" and n == 15 else {})}
                steps.append((f"+ {k} {new[k]}", x))
        table(f"Round {n}, one rule at a time", [(a, r, p) for a, r in steps] + [("all of them, never defends", new, dict(p, guard="never")), ("all of them, never gives back", new, dict(p, drop=0))])
    elif what == "blind16":
        new, p = T.ROUNDS[16], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1)
        table("Round 16: does a blind recipe win?", [(n, new, dict(p, **x)) for n, x in (
            ("claims at once, raises", {}), ("no antennas", dict(antennas=0)), ("two antennas", dict(antennas=2)), ("waits for good", dict(least=2, up=0)), ("waits for perfect", dict(least=3)),
            ("waits 1 turn for a bigger bonus", dict(step=1)), ("waits up to 2 turns for it", dict(step=2)), ("lets the bonus grow by 1", dict(greed=1)), ("by 2", dict(greed=2)), ("by 3", dict(greed=3)),
            ("go broke", dict(reserve=0, keep=2)), ("only colonies, asks for people", dict(reserve=0, own=1, keep=1, folk=3)), ("many crews stay aboard", dict(keep=7, late=None)), ("never gives back", dict(drop=0)),
            ("never defends", dict(guard="never")), ("always defends", dict(guard="always")), ("a beginner", dict(reserve=0, keep=3, late=1, drop=0, own=99, lean=0, guard="always")))])
    elif what == "deaf":
        p = dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12)
        table("Is an antenna worth its price, or is it better to stay deaf?", [(f"{n}: {a} antennas", r, dict(p, antennas=a)) for n, r in (
            ("round 14", T.ROUNDS[14]), ("round 15", T.ROUNDS[15]), ("round 16, an antenna is 1 crew", {**T.ROUNDS[16], "staff": 1, "antenna": 0}), ("round 16, an antenna is 2 supplies", T.ROUNDS[16])) for a in (0, 1, 2)])
    elif what == "repairs":
        p, old = dict(reserve=4, keep=5, late=1, call="fuel", drop=1, lean=1, own=12, antennas=1), T.ROUNDS[17]
        table("After round 18: what do three small repairs do?", [(f"{n}: {w}", r, dict(p, **x)) for n, r in (
            ("round 17", old), ("+ flights of 5 turns at most", {**old, "haste": 5}), ("+ only good work answers him, exact file", {**old, "haste": 5, "better": True, "exact": True})) for w, x in (
            ("at once", {}), ("waits 1", dict(step=1)), ("two ant.", dict(antennas=2)), ("no ant.", dict(antennas=0)), ("beginner", dict(reserve=0, keep=3, late=1, drop=0, own=99, lean=0, guard="always")))])
    elif what == "cards":
        for n in (14, 17, 18):
            cards(n)
    elif what in ("prize", "prize2"):
        eight, p = T.ROUNDS[8], dict(reserve=4, keep=5, late=1, call="fuel", drop=1, antennas=1)
        table("Round 8: is it worth waiting for a better claim?", [(f"{n}: {w}", {**eight, "prize": z}, dict(p, **x)) for n, z in (
            (("1, 2, 3", (1, 2, 3)), ("1, 2, 4", (1, 2, 4))) if what == "prize" else (("1, 2, 5", (1, 2, 5)), ("1, 3, 5", (1, 3, 5)))) for w, x in (
            ("claims at once, raises", {}), ("claims at once, never raises", dict(up=0)), ("waits for good, raises", dict(least=2)), ("waits for perfect", dict(least=3)))])
    elif what == "ship":
        table("Emptying the ship from turn 12", [(f"{n}: keep {k}, late {l or k}", t, dict(keep=k, late=l, reserve=6)) for n, t in (("round 4", four), ("round 5", five)) for k in (5, 7) for l in (None, 1)])
    else:
        sys.exit(__doc__)
