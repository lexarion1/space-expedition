#!/usr/bin/env python3
"""Is "claim now or wait" decided by the situation, or only by the world you found? One order, played many times.

    python3 -I _tools/claims.py                 120 setups, 6000 orders for each round of learning, about 15 seconds
    python3 -I _tools/claims.py --games 1500    faster and rougher
    python3 -I _tools/claims.py --dice 7        the same with other dice

A learning program plays one order "Found a colony" against 1 or 2 rivals. In each round of learning it finds out
what claiming and waiting earn in each situation: the stop, the grade in reach, the time left after a rival's news,
and the rival's grade if it is told. Then it plays by what it learned, and every choice it met is counted.

A choice is HARD if claiming and waiting earn within a fifth of each other, and the better one earns something.
"claim is right": how often claiming was better, for a valid / good / perfect world in reach.

A setup is a line in SETUPS: rivals, reward for the first claim, rival's grade hidden, a second and better claim
allowed, chances of a good world, a rival's patience. The delay and the countdown are DELAY and COUNTDOWN. They are
not read from the design: change them here if design/orders.md or design/messages-and-satellites.md changes.
Results and limits: research/mechanics-check.md, part 2. Standard library only.
"""
import os
import random
import sys
from concurrent.futures import ProcessPoolExecutor

DELAY, COUNTDOWN, LIMIT = 2, 10, 30  # turns: a message, the countdown, and until the order expires
# chance of each flaw, flaws the ship can fix, planets to choose from at a stop
WORLDS = {"poor": (.5, 1, 1), "middle": (.4, 1, 1), "rich": (.4, 1, 2)}
PATIENCE = ((3, 8), (6, 12))  # a rival accepts one grade less after this many turns (lowest, highest)
SETUPS = [(rivals, reward, hidden, 0, world, patience)
          for rivals in (1, 2) for world in WORLDS for hidden in (0, 1) for patience in PATIENCE for reward in (0, .25, .5, 1)]
SETUPS += [(rivals, reward, hidden, 1, world, (3, 8))
           for rivals in (1, 2) for world in WORLDS for hidden in (0, 1) for reward in (0, .5)]
WAIT, CLAIM = 0, 1


def grades(chance, fixed, planets):
    """How often a stop offers no claim, a valid, a good and a perfect one."""
    r, count = random.Random(1), [0] * 4
    for _ in range(40000):
        best = 0
        for _ in range(planets):
            flaws = [r.random() < chance for _ in range(5)]  # the last one is gravity, which nobody can fix
            best = max(best, 3 - max(0, sum(flaws[:4]) - fixed) - flaws[4])
        count[max(0, best)] += 1
    return [c / 40000 for c in count]


def run(job):
    (rivals, reward, hidden, again, world, patience), games, dice = job
    odds, r = grades(*WORLDS[world]), random.Random(dice)
    memory = {}  # situation: [[times waited, what it earned], [times claimed, what it earned]]

    def look():
        x, total = r.random(), 0
        for grade, p in enumerate(odds):
            total += p
            if x < total:
                return grade
        return 3

    def rival_claims(plans, player):
        """(arrival, grade) of each rival. player: arrival of your first claim. They react to each other's news."""
        out = []
        for _ in range(3):
            new = []
            for i, (calm, stops) in enumerate(plans):
                first = min([a for j, (a, _) in enumerate(out) if j != i and a] + ([player] if player is not None else []) + [999])
                heard, claim = first + DELAY, (0, 0)
                for t, grade in stops:
                    if t > LIMIT:
                        break
                    need = max(1, 3 - t // calm)
                    if t >= heard:
                        if t + DELAY > first + COUNTDOWN:
                            break
                        need = 2 if t + 5 + DELAY <= first + COUNTDOWN else 1  # is there time for one more stop?
                    if grade >= need:
                        claim = (t + DELAY, grade)
                        break
                new.append(claim)
            if new == out:
                break
            out = new
        return [c for c in out if c[0]]

    def play(explore):
        """One order. Returns the choices you met, as (situation, what you did), and what the order earned."""
        plans = []
        for _ in range(rivals):
            t, calm, stops = r.randint(0, 5), r.randint(*patience), []
            while t <= LIMIT + 12:
                stops.append((t, look()))
                t += r.randint(4, 6)
            plans.append((calm, stops))
        alone = rival_claims(plans, None)
        t, stop, mine, path = r.randint(0, 4), 0, None, []  # mine: first arrival, grade, arrival of the best claim
        while t <= LIMIT:
            grade = look()
            others = alone if mine is None else rival_claims(plans, mine[0])
            first = min([a for a, _ in others] + ([mine[0]] if mine else []) + [999])
            if t + DELAY > first + COUNTDOWN:
                break
            if grade and mine is None:
                news = [x for x in others if x[0] + DELAY <= t]
                left = first + COUNTDOWN - DELAY - t if news else -1
                told = max(g for _, g in news) if news and not hidden else 0
                situation = (min(stop, 5), grade, -1 if left < 0 else min(left // 2, 3), told)
                seen = memory.setdefault(situation, [[0, 0.], [0, 0.]])
                if r.random() < explore or not seen[WAIT][0] or not seen[CLAIM][0]:
                    choice = r.random() < .5
                else:
                    choice = seen[CLAIM][1] / seen[CLAIM][0] > seen[WAIT][1] / seen[WAIT][0]
                path.append((situation, int(choice)))
                if choice:
                    mine = (t + DELAY, grade, t + DELAY)
                    if not again:
                        break
            elif grade and again and grade > mine[1]:
                mine = (mine[0], grade, t + DELAY)
            t += r.randint(4, 6)
            stop += 1
        others, earned = rival_claims(plans, mine[0] if mine else None), 0
        if mine:
            first = min([a for a, _ in others] + [mine[0]])
            best = max([(g, -a) for a, g in others if a <= first + COUNTDOWN] + [(0, 0)])
            if (mine[1], -mine[2]) >= best:
                earned = mine[1]
            if mine[0] <= first:
                earned += reward
        return path, earned

    for number, explore in enumerate((1., .3, .2, .15)):  # four rounds of learning, with less and less trying out
        if number:
            for seen in memory.values():  # old rounds count as 30 tries, so that new ones can change its mind
                for v in seen:
                    if v[0]:
                        v[:] = 30, v[1] / v[0] * 30
        for _ in range(games):
            path, earned = play(explore)
            for situation, choice in path:
                memory[situation][choice][0] += 1
                memory[situation][choice][1] += earned
    choices = hard = right = total = 0
    by = {}
    for _ in range(games):
        path, earned = play(0)
        total += earned
        for situation, _ in path:
            wait, claim = (v[1] / max(1, v[0]) for v in memory[situation])
            is_hard = max(claim, wait) >= .3 and abs(claim - wait) <= .2 * max(claim, wait)
            choices, right, hard = choices + 1, right + (claim > wait), hard + is_hard
            b = by.setdefault((situation[2] >= 0, situation[1]), [0, 0])
            b[0] += 1
            b[1] += claim > wait
    return job[0], choices / games, 100 * hard / choices, total / games, {k: 100 * v[1] // v[0] for k, v in by.items()}


def main():
    args, games, dice = sys.argv[1:], 6000, 99
    while args:
        flag = args.pop(0)
        if flag == "--games":
            games = int(args.pop(0))
        elif flag == "--dice":
            dice = int(args.pop(0))
        else:
            sys.exit(__doc__)
    with ProcessPoolExecutor(max(1, min(8, (os.cpu_count() or 2) * 2 // 3))) as pool:
        rows = list(pool.map(run, [(s, games, dice) for s in SETUPS]))
    print("rivals world  patience  rival's grade  claims    first gets | choices  hard  earned | claim is right: no news yet / after news")
    for (rivals, reward, hidden, again, world, patience), choices, hard, earned, by in rows:
        show = [" ".join(f"{by[news, g]:>3}%" if (news, g) in by else "   -" for g in (1, 2, 3)) for news in (False, True)]
        print(f"{rivals:<7}{world:<8}{patience[0]}-{patience[1]:<7}{'hidden' if hidden else 'told':<15}{'may improve' if again else 'one':<13}"
              f"{reward:<8} | {choices:>5.1f} {hard:>6.0f}% {earned:>6.2f} | {show[0]} / {show[1]}")
    print("\nHard choices, average of the setups (lowest to highest)")
    for again in (0, 1):
        for hidden in (0, 1):
            for reward in (0, .25, .5, 1):
                v = [x[2] for x in rows if x[0][1:4] == (reward, hidden, again)]
                if v:
                    print(f"  {'may improve' if again else 'one claim':<12} grade {'hidden' if hidden else 'told':<7} first gets {reward:<5}"
                          f"{sum(v) / len(v):>4.0f}% ({min(v):.0f} to {max(v):.0f})")


if __name__ == "__main__":
    main()
