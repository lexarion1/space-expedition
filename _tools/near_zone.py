#!/usr/bin/env python3
"""Is stage 2 a game on its own? The Near zone with two or three orders and one rival, and almost nothing else.

    python3 -I _tools/near_zone.py --turns 30 --delay 2     runs of 30 turns with the full delay, 1 minute
    python3 -I _tools/near_zone.py                          until every order is decided, also without delay, 2 minutes
    python3 -I _tools/near_zone.py --only then              only the orders with this word in their name
    python3 -I _tools/near_zone.py --try load=6             try a number without editing the design
    python3 -I _tools/near_zone.py --games 400 --from 90000 more games, other dice (default 150, from 0)

It plays campaign.py without satellites, tech, trust and crises, because stage 2 has none of them. Colonies are left
out too, except where a table tries the order "Found a colony": then 3 crews stay behind, and nobody calls or writes.
Numbers come from the design, as in campaign.py. What was learned is in research/near-zone-check.md.
This is not the game's code. Standard library only.
"""
import itertools
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean

sys.path.insert(0, str(Path(__file__).resolve().parent))
from campaign import BASE, Game, numbers, os  # noqa: E402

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


class Near(Game):
    """Chapter 1, cut down to stage 2. plan: lowest grade for each of the two orders. lead, first, leak: see HABITS."""

    def __init__(self, seed, plan, n, rival="Ostara", pair="Grow + Build big, as in the roadmap", lead="life", first=0, leak=3, last=0, rules=None, log=None):
        self.pair, self.grow_from = PAIRS[pair]
        self.plan, self.rival, self.first, self.lead = dict(zip(self.pair, plan)), rival, self.pair[first], lead
        self.last = last  # the last turn of a run. 0: play on until everything is decided
        style = {**BASE, "sats": 0, "shield": 0, "refuse": 0, "force": 0, "focus": "auto", "greed": 0, "leak": leak}
        super().__init__(seed, style, n, {"crises": "ship", **(rules or {})}, log)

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
        self.kinds, self.orders, self.events = list(self.pair), [], []
        self.send_order(-1)
        self.send_order(-1)

    def send_order(self, t):
        if len(self.orders) < len(self.pair):
            super().send_order(t)

    def trust(self, mood=0, cradle=0):
        pass

    def people_for(self, i, w):
        for o in self.open_orders():
            grade = max(0, 3 - self.unfixed(w))
            if o.kind == "colony" and self.crews >= 9 and self.wants(o, grade):
                return 3, [o], 4 * grade
        return 0, [], 0

    def my_grade(self, o, world=None, people=0):
        return max(0, min(3, self.crews - self.grow_from)) if o.kind == "grow" else super().my_grade(o, world, people)

    def rival_grade(self, r, o, zone, worlds, at):
        return max(0, min(3, r.crews - self.grow_from)) if o.kind == "grow" else super().rival_grade(r, o, zone, worlds, at)

    def news(self, kind, x):
        if kind != "call":
            super().news(kind, x)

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
        return grade >= self.plan[o.kind]

    def stop(self, i):
        super().stop(i)
        hungry_for = [o for o in self.open_orders() if o.kind == "grow" and self.crews < self.grow_from + self.plan["grow"]]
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
            goal = max(self.plan[o.kind], 2 if o.blind else 1)
            if o.kind == "build" and size < 13 + goal:
                goals.append("hex")
            if o.kind == "grow" and self.grow_from + goal > ship["homes"] * self.n.room:
                goals.append("homes")
        goals.sort(key=lambda g: (g == "homes") != (self.first == "grow") if "grow" in self.pair else 0)
        starving = self.have["food"] + 2 * min(0, job["food"]) < 0 or self.have["energy"] + 2 * min(0, job["energy"]) < 0
        out = out + goals if self.lead == "life" or starving else goals + out
        if job["idle"] and leak < 0:
            out.append(life)
        return list(dict.fromkeys(out)), ship, size, job

    def run(self):
        self.chapter1()
        out = dict(lost=bool(self.lost), hungry=self.st["hungry"], crews=self.crews, hull=self.hull, prize=0, known=0, late=0, choice=self.st["now_or_wait"])
        for o in self.orders:
            here = [c for c in o.claims if c[0] <= self.last]
            if self.last and o.decided is None and here:  # the run is over: the best claim that has reached Cradle wins
                _, o.winner, o.grade = max(here, key=lambda c: (c[2], -c[0], c[1] == "you"))
                o.decided = self.last
            mine = o.winner == "you"
            first = getattr(o, "first_by", None) == "you"
            bonus = (1 + (min(self.n.rise_max, (o.first - o.sent) // self.n.rise) if o.sent_as and o.sent_as > 1 else 0)) if first else 0
            out[o.kind] = (o.grade if mine else 0) + bonus  # an order may still be undecided at the end
            out[o.kind + "_won"], out[o.kind + "_first"] = mine, first
            out[o.kind + "_rival"] = next((a for a, w, _ in o.claims if w != "you"), None)
            out[o.kind + "_rival_grade"] = next((g for _, w, g in o.claims if w != "you"), 0)
            out[o.kind + "_mine"] = next((a - max(1, self.delay()) for a, w, _ in o.claims if w == "you"), None)
            out["prize"] += out[o.kind]
            out["known"] = max(out["known"], (o.decided if o.decided is not None else self.end) + self.delay())
            sent, heard = out[o.kind + "_mine"], out[o.kind + "_rival"]
            out["late"] += heard is not None and (sent is None or sent >= heard + self.delay())  # his news came before your claim
        return out


def work(job):
    seeds, kw, changes = job
    kw = dict(kw)
    n = numbers(**changes)
    plan = kw.pop("plan")
    return [Near(s, plan, n, **kw).run() for s in seeds]


def play(pool, rows, opt):
    """rows: list of (label, keywords for Near, number changes). Same seeds in every row."""
    seeds = range(opt["first"], opt["first"] + opt["games"])
    jobs = [(seeds, {**kw, "last": opt["turns"]}, {**ch, **opt["changes"]}) for _, kw, ch in rows]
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
    args, opt = sys.argv[1:], dict(games=150, first=0, changes={}, turns=0, delays=(2, 0), workers=max(1, min(8, (os.cpu_count() or 2) * 2 // 3)))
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
