#!/usr/bin/env python3
"""Checks the referee, and reads a finished round. It counts every game a second time, without the referee's own totals.

    python3 -B -I _tools/table/check.py random            3,000 random games for each round's rules
    python3 -B -I _tools/table/check.py ROUND games       one line per game. ROUND is 4, 5 ... or a table's folder and its round: DIR:5
    python3 -B -I _tools/table/check.py ROUND answers     what the players said
    python3 -B -I _tools/table/check.py ROUND claims      every claim, wait and result
    python3 -B -I _tools/table/check.py ROUND cheat FILE...   tool calls of AI actors that were not table commands
"""
import json
import random
import re
import sys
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
    built = sorted(t for t, d in stops.items() if d.get("antenna"))
    built += [e[0] for e in g.ev if e[1] == "crews" and e[3] == "relay"] if g.trial["antenna"] and g.start_lag else []
    assert sorted(built)[:2] == g.antennas and g.lag == max(0, g.start_lag - len(built)), (built, g.antennas, g.lag)
    assert sum(e[2] for e in g.ev if e[3] == "antenna") == -g.trial["antenna"] * sum(bool(d.get("antenna")) for d in stops.values())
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
    hungry = [d for d in g.said if d["what"] == "hungry"]
    assert sum(e[3] == "hunger" for e in g.ev) == len(hungry)
    assert sum(-e[2] for e in g.ev if e[3] == "hunger" and e[1] == "crews") == sum(d["how"] == "leave" for d in hungry)


def bot(prompt, r):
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


def try_random():
    for number, trial in T.ROUNDS.items():
        for delay in (True, False):
            S, lost, ant = [], 0, []
            for k in range(1500):
                g, cmds = one(f"test/{k}", delay, trial, random.Random(k))
                check(g)
                S.append(g.score)
                lost += bool(g.lost)
                ant.append(len(g.antennas))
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
            print(f"round {number}, Game {1 if delay else 2}: 1,500 random games counted twice, no difference. Score {mean(S):.1f}, ships lost {100 * lost / 1500:.0f}%, antennas {mean(ant):.1f}")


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
