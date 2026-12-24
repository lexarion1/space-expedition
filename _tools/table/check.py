#!/usr/bin/env python3
"""Checks the referee, and reads a finished round. It counts every game a second time, without the referee's own totals.

    python3 -B -I _tools/table/check.py random            3,000 random games for each round's rules
    python3 -B -I _tools/table/check.py ideas             the same for ideas that only the simple plans tried
    python3 -B -I _tools/table/check.py ROUND games       one line per game. ROUND is 4, 5 ... or a table's folder and its round: DIR:5
    python3 -B -I _tools/table/check.py ROUND answers     what the players said
    python3 -B -I _tools/table/check.py ROUND claims      every claim, wait and result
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
    want = 0 if g.lost else box + 2 * col + tot["earth"] + tot["mood"]
    assert want == g.score, (want, g.score)
    res = [r for r in g.said if r["what"] == "result"]
    owed = sum((r["mine"] if r["won"] else 0) + (r["first"] == "you" and r["mine"] > 0) for r in res)
    assert owed == box or g.lost, (owed, box)
    for r in res:
        if r["mine"]:
            assert r["won"] == (r["mine"] > r["rival"] or (r["mine"] == r["rival"] and r["first"] == "you"))
    claims = {d["order"]: d["turn"] for d in g.said if d["what"] == "claim"}
    news = {d["order"]: d["turn"] for d in g.said if d["what"] == "news"}
    stops = {d["turn"]: d for d in g.said if d["what"] == "stop"}
    if g.lost and g.turn in stops and g.turn not in g.antennas:  # the ship was lost at this stop, before the antenna stood
        stops[g.turn] = {**stops[g.turn], "antenna": False}
    built = sorted(t for t, d in stops.items() if d.get("antenna"))
    built += [e[0] for e in g.ev if e[1] == "crews" and e[3] == "relay"] if g.trial["antenna"] and g.start_lag else []
    assert sorted(built)[:2] == g.antennas and g.lag == max(0, g.start_lag - len(built)), (built, g.antennas, g.lag)
    assert sum(e[2] for e in g.ev if e[3] == "antenna") == -sum(g.trial["antenna"] + g.trial["second"] * (sorted(built).index(k) == 1) for k, d in stops.items() if d.get("antenna"))
    assert sum(e[2] for e in g.ev if e[3] == "antenna crew") == -g.trial["crew"] * any(d.get("antenna") and sorted(built).index(k) == 1 for k, d in stops.items())
    paid = [4 if d["grade"] == 2 else g.trial["top"] for d in g.said if d["what"] == "claim" and d["up"]]
    assert sum(-e[2] for e in g.ev if e[3] == "raise") == sum(paid), paid
    for r in res:  # who was first, from the turns alone
        c, n = claims.get(r["order"]), news.get(r["order"])
        if c and g.trial["first"] == "claim":
            assert r["first"] == ("rival" if n and n <= c else "you"), r
        if c:
            lag = g.start_lag - sum(b <= c for b in sorted(built)[:2])
            due = [c + 10 + 2 * lag] + ([n + 10] if n and (n <= c or g.trial["first"] == "news") else [])
            assert r["turn"] == min(due), (r, due)
            assert not n or n > c or c <= min(20, n + min(9, 10 - 2 * (g.start_lag - sum(b < n for b in sorted(built)[:2])))), r
        if n and c:  # what the player heard about the rival's claim was true, and only with enough antennas
            assert g.rival_grade(next(o for o in g.orders if o["id"] == r["order"])) == r["rival"]
    for d in g.said:
        if d["what"] == "news":
            tell = g.trial["tell"] and sum(b < d["turn"] for b in sorted(built)[:2]) >= g.trial["tell"]
            assert bool(d["heard"]) == bool(tell), d
    settled = [d["order"] for d in stops.values() if d["act"] in ("colony", "heavy")]
    assert not g.trial["once"] or len(settled) == len(set(settled)), settled
    waiting = [o["kind"] for o in g.orders if not o["decided"] and not o["mine"]]
    assert len(waiting) == len(set(waiting)) and sum(o["kind"] == "grow" for o in g.orders) <= 1
    assert len(g.orders) <= 5 or g.trial["again"]
    calls, drops = [[d for d in g.said if d["what"] == w] for w in ("call", "drop")]
    assert sum(-e[2] for e in g.ev if e[3] == "call") == len(calls) and sum(-e[2] for e in g.ev if e[3] == "drop") == len(drops) * (not g.trial["early"])
    if g.trial["early"]:
        assert not any(d["order"] in news for d in drops)
    for d in calls:  # help comes after a message there and back
        assert d["due"] == d["turn"] + 2 * (g.start_lag - sum(b < d["turn"] for b in sorted(built)[:2])) or d["turn"] in built, d
    came = [d for d in calls if d["due"] <= g.turn]
    assert sum(e[3] == "help" for e in g.ev) == len(came) or g.lost, (calls, g.turn)
    legs = [sum(s <= d["turn"] for s in stops) for d in calls]  # one call between two stops
    assert all(legs.count(x) <= 2 for x in legs) and not any(d["order"] in claims for d in drops)
    assert not {d["order"] for d in drops} & {r["order"] for r in res}
    hungry = [d for d in g.said if d["what"] == "hungry"]
    assert sum(e[3] == "hunger" for e in g.ev) == len(hungry)
    assert sum(-e[2] for e in g.ev if e[3] == "hunger" and e[1] == "crews") == sum(d["how"] == "leave" for d in hungry)


def bot(prompt, r):
    if "any time:" in prompt and r.random() < .15:
        return r.choice((["call"] if "call (" in prompt else []) + (["drop " + r.choice(re.search(r"drop ([A-Z|]+)", prompt)[1].split("|"))] if "drop " in prompt else []))
    if "Choose a fix" in prompt:
        return "fix " + r.choice(re.search(r"> fix (.*)", prompt)[1].split("|"))
    if "> order" in prompt:
        x = list("12345")
        r.shuffle(x)
        return "order " + " ".join(x)
    if "UPKEEP" in prompt:
        return r.choice(["pay", "leave", "force"])
    if "STOP." in prompt:
        w = r.choice(re.findall(r"^> stop 1 (\w+(?: N)?)", prompt, re.M))
        n = r.choice([3, 4, 4, 5]) if "ruins" not in w else r.choice([2, 5, 8])
        return f"stop {r.choice('12')} {w.replace('N', str(n))}" + r.choice([" antenna", ""])
    i, gr = r.choice(re.findall(r"^  ([A-Z]): you can claim (\w+)", prompt, re.M))
    return r.choice([f"claim {i} sure=80", f"claim {i} raise sure=70"]) if gr != "weak" or r.random() < .3 else r.choice(["wait sure=80", "wait 2 sure=60"])


def one(seed, delay, trial, r):
    g = T.Game(seed, delay, trial)
    run, cmds, n = g.play(), [], 0
    p = next(run)
    while True:
        c = bot(p, r) if n < 60 else "stop 1 take" if "STOP." in p else "pay" if "UPKEEP" in p else "wait sure=50"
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
    elif len(a) == 2 and a[1] in ("games", "answers", "claims"):
        R = load(a[0])
        if a[1] == "games":
            games(R)
        for s, k, n, g, ans in R if a[1] != "games" else []:
            print(f"\n## {s}, {('first', 'second')[k - 1]} game, Game {n}, score {g.score}")
            for q in ans if a[1] == "answers" else []:
                print(f"  {q}: {ans[q]}")
            for d in g.said if a[1] == "claims" else []:
                if d["what"] in ("claim", "wait", "force", "result", "news"):
                    print("  ", d)
    else:
        sys.exit(__doc__)
