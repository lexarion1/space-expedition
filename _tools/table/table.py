#!/usr/bin/env python3
"""Referee for the paper test in builds/01_paper-test/rules.md. PLAYERS MUST NOT READ THIS FILE.

    python3 -I _tools/table/table.py setup DIR ROUND      make a table outside the project, for AI actors
    python3 -I DIR/table.py SEAT rules | look | <a command shown in the prompt> | answers key=value ...

A seat file holds only the commands. The game is replayed from them each time, so every game can be checked.
ROUNDS holds the rules that a round tried. Everything else is the paper test.
"""
import json
import random
import re
import shlex
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLAY = HERE / "play"
SALT = "signal-delay-round-4"  # later rounds keep the cards and dice of round 4, so they can be compared
# first: "news" = news you hear later can still make the rival first; "claim" = the first claim on your track stays first;
#        "owns" = the first claim also wins the order (only the simple players tried this)
# antenna: its price in supplies, 0 = there are none. Two antennas make messages instant. slot: it takes the one job at a stop
# hunger: "trust" = crew's trust -1; "choice" = that, or 1 crew leaves
# again: used orders are shuffled again when the pile is empty, all but "Grow the city". once: one colony per order
# tell: with that many antennas you hear how well the rival claims, 0 = never
# recall: after "wait" the table also asks again when a RESULT was decided, because containers change what you can pay
# third: with that many antennas 3 orders wait for you instead of 2, 0 = never. small: what a ship with 4 crews or fewer eats
# short: hunger costs as much trust as the supplies you are short, at most this. 0 = always 1
# second, crew: supplies and crews that the second antenna costs on top. top: supplies to raise good to perfect, 99 = you cannot
# early: giving an order back is free until the rival claims it, then impossible. Once between two stops
# (third, short, second, crew, top and early were tried only by the simple plans so far)
# aid: supplies that Earth sends when you call, for 1 of its trust, once between two stops. 0 = you cannot call
# drop: you may give an order back for 1 of Earth's trust. scale: where solid and excellent begin
OLD = dict(slot=False, again=False, once=False, tell=0, recall=False, third=0, small=3, short=0, aid=0, drop=False, second=0, crew=0, top=4, early=False, scale=(15, 23))
ROUNDS = {4: dict(OLD, first="news", antenna=0, hunger="trust"),
          5: dict(OLD, first="claim", antenna=2, hunger="choice"),
          6: dict(OLD, first="claim", antenna=2, hunger="trust", again=True, once=True, tell=2),
          7: dict(OLD, first="claim", antenna=2, hunger="trust", again=True, once=True, tell=2, recall=True, small=2, aid=4, drop=True, scale=(25, 35))}
FLAWS = ("air", "water", "soil", "temperature", "gravity")
PLANETS = [  # name, flaws, supplies, ruins
    ("Linna", (), 1, 0), ("Orrin", ("soil",), 2, 0), ("Tessaly", ("water",), 2, 1), ("Marrow", ("gravity",), 3, 0),
    ("Vireo", ("temperature",), 3, 0), ("Kestrel", ("gravity", "temperature"), 3, 0), ("Dunmere", ("water", "soil"), 4, 0),
    ("Brask", ("gravity", "air"), 4, 0), ("Ilmar", ("soil", "temperature"), 3, 1), ("Corvane", ("air", "water"), 4, 0),
    ("Skarn", ("gravity", "air", "temperature"), 5, 1), ("Pell", ("air", "water", "soil"), 5, 0),
    ("Umber", ("water", "soil", "temperature"), 5, 1), ("Grist", ("air", "water", "soil", "temperature"), 6, 0),
    ("Cinder", ("gravity", "air", "water", "temperature"), 6, 1)]
CARDS = ("+4 supplies", "+4 supplies", "+3 supplies", "+3 supplies", "+1 crew", "+1 fix", "Star map")
ORDERS = {
    "colony": ("Found a colony", "leave 3 or more crews; unfixed flaws: 2 weak, 1 good, 0 perfect"),
    "heavy": ("Settle a heavy world", "leave crews on a heavy-gravity planet, 1 must survive: 3 weak, 4 good, 6 perfect"),
    "relay": ("Build a relay line", "leave 1 crew per stop: 1 relay weak, 2 good, 4 perfect"),
    "grow": ("Grow the city", "crews aboard: 11 weak, 12 good, 14 perfect"),
    "ruins": ("Read the ruins", "spend supplies on a planet with ruins: 2 weak, 5 good, 8 perfect")}
GRADE = ("nothing", "weak", "good", "perfect")
QUESTIONS = {
    "hesitated": "How many times did you really hesitate between claiming and waiting? (a number)",
    "fun": "Fun, from 1 to 5",
    "again": "Do you want to play this game again? (yes or no, and why)",
    "best": "Best moment",
    "boring": "Most boring moment",
    "change": "One rule to change",
    "losing": "Did losing an order feel like your mistake, or like bad luck?",
    "news": "How did the news about the rival and your results feel?",
    "first": "Did being first feel worth it?",
    "confused": "Rules that confused you"}
LATER = {5: {"new": "The choice when supplies ran out, and the antennas if this game had them: how did they play?"},
         6: {"new": "The orders that kept coming, and the antennas if this game had them: how did they play?"},
         7: {"new": "Calling Earth for supplies, giving orders back, and the antennas if this game had them: how did they play?"}}


def questions():
    return {**QUESTIONS, **LATER.get(next(n for n, r in ROUNDS.items() if r is table_round()), {})}


class Lost(Exception):
    pass


class Bad(Exception):
    pass


class Game:
    def __init__(self, seed, delay, trial=None):
        self.seed, self.trial = seed, trial or ROUNDS[4]
        self.lag = self.start_lag = 2 if delay else 0  # turns a message takes, one way
        self.antennas = []
        self.out, self.ev, self.said = [], [], []
        self.v = dict(crews=0, supplies=0, earth=0, mood=0)
        self.top = dict(crews=16, supplies=30, earth=12, mood=12)
        self.turn, self.fixed, self.next_stop, self.score, self.lost = 0, [], 1, None, None
        self.containers = self.colonies = self.shuffles = self.reshuffled = 0
        self.help, self.called = [], False  # turns on which supplies arrive, and whether you called since the last stop
        self.gave = False  # gave an order back since the last stop
        self.stats = dict(no_order=0, silent=0, forced=0, raised=0, close=0)
        self.planets, self.cards = self.shuffled("planets", PLANETS), self.shuffled("cards", CARDS)
        self.pile = self.shuffled("orders", list(ORDERS))
        self.orders = []

    # ---------------------------------------------------------------- luck, fixed in advance
    def shuffled(self, what, cards):
        self.shuffles += 1
        deck = list(cards)
        random.Random(f"{self.seed}/{what}/{self.shuffles if what != 'orders' else 0}").shuffle(deck)
        return deck

    def die(self, *what):
        return random.Random(f"{self.seed}/die/{what}").randint(1, 6)

    # ---------------------------------------------------------------- the ship
    def say(self, text):
        self.out.append(text)

    def add(self, what, n, why):
        old = self.v[what]
        self.v[what] = min(self.top[what], old + n)
        self.ev.append((self.turn, what, self.v[what] - old, why))
        if self.v[what] <= 0 and what != "supplies":
            raise Lost({"crews": "no crews are left aboard", "earth": "Earth's trust reached 0", "mood": "your crew's trust reached 0"}[what])

    def unfixed(self, p):
        return [f for f in p[1] if f not in self.fixed]

    def open_order(self):
        if not self.pile and self.trial["again"]:
            waiting = [o["kind"] for o in self.orders if not o["decided"] and not o["mine"]]
            self.pile = [k for k in ORDERS if k != "grow" and k not in waiting]
            self.reshuffled += 1
            random.Random(f"{self.seed}/orders/again/{self.reshuffled}").shuffle(self.pile)
        if self.pile and self.turn <= 20:
            kind = self.pile.pop(0)
            o = dict(id=chr(65 + len(self.orders)), kind=kind, have=0, relays=0, mine=0, rival=None, last=None, result=None, dropped=False,
                     first=None, decided=False, held=None, again=99, opened=self.turn)
            self.orders.append(o)
            self.say(f"NEW ORDER {o['id']}: {ORDERS[kind][0]} ({ORDERS[kind][1]}).")

    def grade(self, o):
        c = self.v["crews"]
        if o["kind"] == "grow":
            return 3 if c >= 14 else 2 if c >= 12 else 1 if c >= 11 else 0
        if o["kind"] == "relay":
            return (0, 1, 2, 2, 3)[min(4, o["relays"])]
        return o["have"]

    def my_time(self):
        return 10 + 2 * self.lag

    def answer_time(self):
        return min(9, 10 - 2 * self.lag)

    def alive(self, o, faster=0):
        """You have not claimed it, and a claim now would still count. faster: with that many more antennas."""
        if o["decided"] or o["mine"]:
            return False
        return self.turn <= o["last"] if o["rival"] else self.turn + self.my_time() - 2 * faster <= 30

    def rival_grade(self, o):
        d = self.die("quality", o["id"])
        return 1 if d <= 3 else 2 if d <= 5 else 3

    def heard(self, o):
        """What you know about the rival's claim: its grade, or 0."""
        return self.rival_grade(o) if o["rival"] and self.trial["tell"] and len(self.antennas) >= self.trial["tell"] else 0

    # ---------------------------------------------------------------- talking to the player
    def board(self):
        v = self.v
        lines = [f"[Turn {self.turn} of 20] crews {v['crews']}, supplies {v['supplies']}, Earth's trust {v['earth']}, crew's trust {v['mood']}, "
                 f"fixes: {', '.join(self.fixed) or 'none'}. Containers won {self.containers}, strong colonies {self.colonies}."
                 + (f" Antennas {len(self.antennas)}: messages " + (f"take {self.lag} turn{'s' * (self.lag > 1)}." if self.lag else "are instant.") if self.trial["antenna"] and (self.lag or self.antennas) else "")]
        for o in self.orders:
            if o["decided"]:
                continue
            bits = [f"  {o['id']} {ORDERS[o['kind']][0]} ({ORDERS[o['kind']][1]})"]
            if o["kind"] == "relay" and o["relays"]:
                bits.append(f"relays {o['relays']}")
            bits.append(f"you claimed {GRADE[o['mine']]}" if o["mine"] else f"you could claim: {GRADE[self.grade(o)]}")
            if o["rival"]:
                bits.append(f"{GRADE[self.heard(o)] + ' ' if self.heard(o) else ''}rival claim heard on turn {o['rival']}" + ("" if o["mine"] else f", LAST turn to answer {o['last']}" + (" (too late now)" if self.turn > o["last"] else "")))
            if o["result"]:
                bits.append(f"RESULT turn {o['result']}, first: {o['first']}")
            elif not self.alive(o):
                bits.append("a claim now would come too late to count")
            lines.append("; ".join(bits))
        return "\n".join(lines)

    def extras(self):
        """The commands that work at any prompt, if this round has them."""
        out = []
        if self.trial["aid"]:
            when = f"they arrive on turn {self.turn + 2 * self.lag}" if self.lag else "they arrive at once"
            if not self.called and self.v["earth"] > 1 and self.turn + 2 * self.lag <= 20:
                out.append(f"call (1 of Earth's trust for {self.trial['aid']} supplies, {when})")
        early = self.trial["early"]
        if early and not self.gave:
            ids = [o["id"] for o in self.orders if not o["decided"] and not o["mine"] and not o["rival"]]
            if ids:
                out.append(f"drop {'|'.join(ids)} (give that order back for nothing, and a new one comes)")
        elif self.trial["drop"] and not early and self.v["earth"] > 1:
            ids = [o["id"] for o in self.orders if not o["decided"] and not o["mine"]]
            if ids:
                out.append(f"drop {'|'.join(ids)} (give that order back for 1 of Earth's trust, and a new one comes)")
        return "\n> any time: " + " | ".join(out) if out else ""

    def extra(self, words):
        """Do one of them. True if it was one."""
        if self.trial["aid"] and words[:1] == ["call"]:
            due = self.turn + 2 * self.lag
            if len(words) > 1:
                raise Bad("Write only: call")
            if self.called:
                raise Bad("You can call only once between two stops.")
            if self.v["earth"] <= 1:
                raise Bad("That would bring Earth's trust to 0 and lose the ship.")
            if due > 20:
                raise Bad(f"The supplies would arrive on turn {due}, after the last turn.")
            self.called = True
            self.add("earth", -1, "call")
            self.said.append(dict(turn=self.turn, what="call", due=due))
            if self.lag:
                self.help.append(due)
                self.say(f"You call Earth. {self.trial['aid']} supplies arrive on turn {due}.")
            else:
                self.add("supplies", self.trial["aid"], "help")
                self.say(f"You call Earth, and {self.trial['aid']} supplies arrive at once.")
            return True
        if self.trial["drop"] and words[:1] == ["drop"]:
            o = next((o for o in self.orders if len(words) == 2 and o["id"] == words[1].upper() and not o["decided"] and not o["mine"]), None)
            if not o:
                raise Bad("Write drop and the letter of an order you have not claimed, for example: drop B")
            early = self.trial["early"]
            if early and (self.gave or o["rival"]):
                raise Bad("You can give back only an order that the rival has not claimed, and only one between two stops.")
            if not early and self.v["earth"] <= 1:
                raise Bad("That would bring Earth's trust to 0 and lose the ship.")
            self.gave = True
            o["decided"] = o["dropped"] = True
            self.said.append(dict(turn=self.turn, what="drop", order=o["id"], kind=o["kind"]))
            self.add("earth", -(not early), "drop")
            self.say(f"You give {o['id']} {ORDERS[o['kind']][0]} back.")
            self.open_order()
            return True
        return False

    def ask(self, text, check, again=False):
        """again: give back None after one of the extra commands, so the caller can work out the choices anew."""
        while True:
            words = yield self.board() + "\n" + (text() if callable(text) else text) + self.extras()
            try:
                if self.extra(words):
                    if again:
                        return None
                    continue
                if words[:1] == ["force"]:
                    if len(words) > 1:
                        raise Bad("Write only: force")
                    if self.v["earth"] <= 2:
                        raise Bad("That would bring Earth's trust to 0 and lose the ship.")
                    self.add("earth", -2, "force")
                    self.stats["forced"] += 1
                    self.said.append(dict(turn=self.turn, what="force"))
                    yield from self.container(False)
                    continue
                return check(words)
            except Bad as e:
                yield "ERROR " + str(e)

    def pick_fix(self):
        left = [f for f in FLAWS[:4] if f not in self.fixed]
        if not left:
            self.add("supplies", 3, "all fixes ticked")
            self.say("All four fixes are ticked already: +3 supplies.")
            return

        def check(w):
            if len(w) != 2 or w[0] != "fix" or w[1] not in left:
                raise Bad(f"Write: fix {'|'.join(left)}")
            return w[1]
        f = yield from self.ask(f"Choose a fix. That flaw no longer counts on any planet.\n> fix {'|'.join(left)}", check)
        self.fixed.append(f)
        self.said.append(dict(turn=self.turn, what="fix", fix=f))

    def container(self, won):
        if not self.cards:
            self.cards = self.shuffled("cards", CARDS)
        c = self.cards.pop(0)
        if won:
            self.containers += 1
            self.ev.append((self.turn, "container", 1, c))
        self.say(f"You open a container: {c}.")
        if self.turn > 20:
            return
        if "supplies" in c:
            self.add("supplies", int(c[1]), "container")
        elif c == "+1 crew":
            self.add("crews", 1, "container")
        elif c == "+1 fix":
            yield from self.pick_fix()
        else:
            while len(self.planets) < 5:
                self.planets += self.shuffled("planets", [p for p in PLANETS if p not in self.planets])
            five = self.planets[:5]
            text = "\n".join(f"  {i}: {self.describe(p)}" for i, p in enumerate(five, 1))

            def check(w):
                if w[:1] != ["order"] or sorted(w[1:]) != list("12345"):
                    raise Bad("Write all five numbers, for example: order 3 1 2 5 4")
                return [int(x) - 1 for x in w[1:]]
            new = yield from self.ask(f"The next 5 planet cards, top first:\n{text}\nPut them back in any order. You turn over 2 at each stop.\n> order 1 2 3 4 5", check)
            self.planets[:5] = [five[i] for i in new]

    def describe(self, p):
        bad = self.unfixed(p)
        done = [f for f in p[1] if f in self.fixed]
        return (f"{p[0]}: {'no flaws' if not p[1] else 'unfixed flaws: ' + (', '.join(bad) or 'none')}" + (f" (fixed: {', '.join(done)})" if done else "")
                + f"; +{p[2]} supplies" + ("; ruins" if p[3] else ""))

    # ---------------------------------------------------------------- the steps of a turn
    def decide(self, o):
        o["decided"] = True
        rival = 0
        if o["rival"]:
            rival = self.rival_grade(o)
        name = f"RESULT for {o['id']} {ORDERS[o['kind']][0]}"
        if not o["mine"]:
            self.say(f"{name}: the rival wins with a {GRADE[rival]} claim. You never claimed: Earth's trust -1.")
            self.said.append(dict(turn=self.turn, what="result", order=o["id"], mine=0, rival=rival, won=False, first=o["first"]))
            self.add("earth", -1, "never claimed")
            self.open_order()
            return
        won = o["mine"] > rival or (o["mine"] == rival and o["first"] == "you")
        self.said.append(dict(turn=self.turn, what="result", order=o["id"], mine=o["mine"], rival=rival, won=won, first=o["first"]))
        self.say(f"{name}: your claim was {GRADE[o['mine']]}, the rival's {GRADE[rival] if rival else 'never came'}. "
                 + ("YOU WIN. Earth's trust +1." if won else "You lose." + (" Equal claims go to whoever was first." if o["mine"] == rival else ""))
                 + (" You were first: 1 extra container." if o["first"] == "you" else ""))
        if won:
            self.add("earth", 1, "won")
        for _ in range((o["mine"] if won else 0) + (o["first"] == "you")):
            yield from self.container(True)

    def stop(self):
        two = []
        for _ in range(2):
            if not self.planets:
                self.planets = self.shuffled("planets", [p for p in PLANETS if p not in two])
            two.append(self.planets.pop(0))
        while True:
            got = yield from self.at_stop(two)
            if got:
                return

    def at_stop(self, two):
        price = self.trial["antenna"] + self.trial["second"] * (len(self.antennas) == 1) if self.lag else 0
        post = self.trial["crew"] * (len(self.antennas) == 1)
        full = [o for o in self.orders if self.trial["once"] and o["kind"] in ("colony", "heavy") and o["have"]]  # one colony per order
        opened = {o["kind"]: o for o in self.orders if self.alive(o) and o not in full}
        saved = {o["kind"]: o for o in self.orders if price and o not in full and not self.alive(o) and self.alive(o, 1)}  # an antenna built here brings the claim home in time
        opened.update(saved)
        most = self.v["crews"] - 1  # crews that may leave the ship here
        can = {"colony": any(most >= max(3, len(self.unfixed(p)) + 1) and len(self.unfixed(p)) <= 2 for p in two),
               "heavy": any(most >= max(3, len(self.unfixed(p)) + 1) and "gravity" in p[1] for p in two),
               "relay": most >= 1, "ruins": any(p[3] and self.v["supplies"] + p[2] >= 2 for p in two)}
        ways = ["take"] + [k if k == "relay" else k + " N" for k in ("colony", "heavy", "relay", "ruins") if k in opened and can[k]]

        def check(w):
            ant = bool(price) and len(w) > 3 and w[-1] == "antenna"
            w = w[:-1] if ant else w
            if len(w) < 3 or w[0] != "stop" or w[1] not in ("1", "2"):
                raise Bad("Write: stop 1 take, or stop 2 " + ways[-1].replace("N", "3"))
            p, what = two[int(w[1]) - 1], w[2]
            if ant and what == "relay":
                raise Bad("The relay already works as an antenna here.")
            if ant and self.trial["slot"] and what != "take":
                raise Bad("An antenna is your one job at this stop: stop 1 take antenna")
            if ant and self.v["supplies"] + p[2] - (int(w[3]) if what == "ruins" and w[3:] and w[3].isdigit() else 0) < price:
                raise Bad(f"An antenna costs {price} supplies, and you would not have them.")
            if what in saved and what != "relay" and not ant:
                raise Bad(f"A claim for that order would come too late, unless you leave an antenna here too: {' '.join(w)} antenna")
            got = one(p, what, w)
            if ant and post and self.v["crews"] - post - (got[2] if what in ("colony", "heavy") else 0) < 1:
                raise Bad("The antenna needs 1 crew, and at least 1 must stay aboard.")
            return (*got, ant)

        def one(p, what, w):
            if what not in [x.split()[0] for x in ways]:
                raise Bad("Possible here: " + ", ".join(ways) + ". You settle or build only for an open order you have not claimed" + (", and only once for each colony order." if self.trial["once"] else "."))
            if what in ("take", "relay"):
                if len(w) != 3:
                    raise Bad(f"Write: stop {w[1]} {what}")
                if what == "relay" and self.v["crews"] < 2:
                    raise Bad("At least 1 crew must stay aboard.")
                return p, what, 1
            if len(w) != 4 or not w[3].isdigit():
                raise Bad(f"Write a number: stop {w[1]} {what} 3")
            n, bad = int(w[3]), len(self.unfixed(p))
            if what == "ruins":
                if not p[3]:
                    raise Bad(f"{p[0]} has no ruins.")
                if n < 2 or n > min(30, self.v["supplies"] + p[2]):
                    raise Bad("Spend at least 2 supplies, and no more than you have after loading.")
                return p, what, n
            if n >= self.v["crews"]:
                raise Bad("At least 1 crew must stay aboard.")
            if what == "heavy" and "gravity" not in p[1]:
                raise Bad(f"{p[0]} has no heavy gravity.")
            if n < 3:
                raise Bad("Both colony orders need 3 crews or more.")
            if n - bad < 1:
                raise Bad(f"{bad} crews die there, and at least 1 must survive.")
            if what == "colony" and bad > 2:
                raise Bad("More than 2 unfixed flaws is not a valid claim.")
            return p, what, n
        text = "\n".join(f"  {i}: {self.describe(p)}" for i, p in enumerate(two, 1))
        got = yield from self.ask(
            f"STOP. Choose planet 1 or 2. You always load its supplies. You may also do one thing there for an open order (N = how many crews or supplies).\n{text}\n"
            + (f"  You may also leave an antenna, for {price} supplies{f' and {post} crew' if post else ''}: add the word antenna at the end. Messages {'then take 1 turn' if self.lag == 2 else 'are then instant'}.\n" if price else "")
            + "\n".join(f"> stop 1 {x}   (or stop 2 ...)" + ("   only load the supplies" if x == "take" else "") for x in ways), check, True)
        if not got:
            return False
        p, what, n, ant = got
        self.said.append(dict(turn=self.turn, what="stop", planet=p[0], other=[x[0] for x in two if x != p][0], act=what, n=n, antenna=ant, order=opened[what]["id"] if what in opened else None))
        self.add("supplies", p[2], "planet")
        bad = len(self.unfixed(p))
        if what == "relay":
            opened["relay"]["relays"] += 1
            self.add("crews", -1, "relay")
            if self.trial["antenna"] and self.lag:
                self.antenna("The relay also works as an antenna")
        elif what == "ruins":
            self.add("supplies", -n, "ruins")
            opened["ruins"]["have"] = max(opened["ruins"]["have"], 3 if n >= 8 else 2 if n >= 5 else 1)
        elif what in ("colony", "heavy"):
            g = 3 - bad if what == "colony" else 3 if n >= 6 else 2 if n >= 4 else 1
            opened[what]["have"] = max(opened[what]["have"], g)
            strong = n - bad >= 2
            self.colonies += strong
            self.ev.append((self.turn, "colony", int(strong), p[0]))
            self.say(f"You leave {n} crews on {p[0]}. {bad} die, {n - bad} live: " + ("a strong colony, crew's trust +1." if strong else "the colony struggles, crew's trust -1."))
            self.add("crews", -n, "settle")
            self.add("mood", 1 if strong else -1, "settle")
        if ant:
            self.add("supplies", -price, "antenna")
            if post:
                self.add("crews", -post, "antenna crew")
            self.antenna("You leave an antenna")
        return True

    def antenna(self, text):
        self.lag -= 1
        self.antennas.append(self.turn)
        self.say(f"{text}: from now on messages " + ("take 1 turn." if self.lag else "are instant."))
        if self.trial["third"] == len(self.antennas):
            self.open_order()
        if self.trial["tell"] == len(self.antennas):
            known = [f"{o['id']} {ORDERS[o['kind']][0]}: {GRADE[self.heard(o)]}" for o in self.orders if o["rival"] and not o["decided"]]
            self.say("You now also hear how well the rival claims." + (f" The rival's claims so far: {', '.join(known)}." if known else ""))

    def cost(self, grade):
        """Supplies to raise a claim of this grade by one."""
        return self.trial["top"] if grade == 2 else 4

    def claims(self, stopped):
        while True:
            can = [o for o in self.orders if self.alive(o) and self.grade(o)]
            news = sum(o["decided"] for o in self.orders) if self.trial["recall"] else 0
            now = {o["id"]: (self.grade(o), o["rival"], self.v["supplies"] >= self.cost(self.grade(o)), news) for o in can}
            final = [o for o in can if self.turn == (o["last"] if o["rival"] else 30 - self.my_time())]
            if not [o for o in can if o["held"] != now[o["id"]] or stopped or o in final or self.turn >= o["again"]]:
                return
            lines = []
            for o in can:
                g, res = self.grade(o), self.turn + self.my_time()
                more = f", or {GRADE[g + 1]} if you raise it for {self.cost(g)} supplies" if g < 3 and self.v["supplies"] >= self.cost(g) else ""
                lines.append(f"  {o['id']}: you can claim {GRADE[g]}{more}. " + (f"The rival is first{f', with a {GRADE[self.heard(o)]} claim' if self.heard(o) else ''}. LAST turn to answer: {o['last']}." if o["rival"] else f"Its RESULT would come on turn {res}.")
                             + (" THIS IS THE LAST TURN on which a claim counts." if o in final else ""))
            ids = [o["id"] for o in can]

            def check(w):
                keys = dict(x.split("=", 1) for x in w if "=" in x)
                rest = [x for x in w if "=" not in x]
                mark = "mark" in rest
                rest = [x for x in rest if x != "mark"]
                if set(keys) != {"sure"} or not keys["sure"].isdigit() or not 50 <= int(keys["sure"]) <= 100:
                    raise Bad("Add how sure you are that this is better than the other answer, 50 to 100: sure=80")
                if rest[:1] == ["wait"] and (len(rest) == 1 or len(rest) == 2 and rest[1].isdigit() and int(rest[1]) > 0):
                    return None, int(rest[1]) if rest[1:] else 99, int(keys["sure"]), mark
                if len(rest) in (2, 3) and rest[0] == "claim" and rest[1].upper() in ids and rest[2:] in ([], ["raise"]):
                    o = next(o for o in can if o["id"] == rest[1].upper())
                    if rest[2:] and (self.grade(o) == 3 or self.v["supplies"] < self.cost(self.grade(o))):
                        raise Bad("You cannot raise this claim.")
                    return o, bool(rest[2:]), int(keys["sure"]), mark
                raise Bad(f"Write: claim {ids[0]} sure=80, or claim {ids[0]} raise sure=80, or wait sure=80")
            got = yield from self.ask(
                "CLAIM OR WAIT?\n" + "\n".join(lines) + "\n> claim X sure=NN | claim X raise sure=NN | wait sure=NN | wait 2 sure=NN\n"
                "  wait: you are asked again at a stop, when something changes, and on the last turn that counts. wait 2: also in 2 turns.\n"
                "  sure: 50 = a coin toss, 100 = certain. Add the word mark if you really could not decide.", check, True)
            if not got:
                continue
            o, up, sure, mark = got
            self.said.append(dict(turn=self.turn, what="claim" if o else "wait", order=o["id"] if o else ids, grade=self.grade(o) + up if o else [now[i][0] for i in ids],
                                  up=bool(o and up), sure=sure, mark=mark, last=bool(final)))
            if not o:
                for x in can:
                    x["held"], x["again"] = now[x["id"]], self.turn + up
                return
            if up:
                self.add("supplies", -self.cost(self.grade(o)), "raise")
                self.stats["raised"] += 1
            o["mine"] = self.grade(o) + up
            res = self.turn + self.my_time()
            if not o["result"] or res < o["result"]:
                o["result"], o["first"] = res, "you"
            self.say(f"You claim {o['id']} as {GRADE[o['mine']]}. RESULT on turn {o['result']}, first: {o['first']}.")
            self.open_order()

    def play(self):
        try:
            self.turn = 1
            for k, n in (("crews", 10), ("supplies", 8), ("earth", 5), ("mood", 5)):
                self.add(k, n, "start")
            yield from self.pick_fix()
            self.open_order()
            self.open_order()
            for self.turn in range(1, 21):
                yield from self.one_turn()
            for self.turn in range(21, 31):
                for o in self.orders:
                    if not o["decided"] and o["result"] == self.turn:
                        self.say(f"-- box {self.turn}")
                        yield from self.decide(o)
        except Lost as e:
            self.lost = str(e)
        self.score = 0 if self.lost else self.containers + 2 * self.colonies + self.v["earth"] + self.v["mood"]
        self.say(f"GAME OVER. " + (f"You lost the ship: {self.lost}. Score 0." if self.lost else
                 f"Score {self.score}: {self.containers} containers, {self.colonies} strong colonies x 2, Earth's trust {self.v['earth']}, crew's trust {self.v['mood']}. "
                 f"Under {self.trial['scale'][0]} is weak, {self.trial['scale'][0]} to {self.trial['scale'][1] - 1} is solid, {self.trial['scale'][1]} or more is excellent."))

    def one_turn(self):
        t, before = self.turn, len(self.said)
        self.say(f"-- turn {t}")
        if t in (5, 10, 15, 20):
            if self.v["supplies"] >= 4:
                self.add("crews", 1, "printed")
                self.say("The track gives you 1 crew.")
            else:
                self.say("The track would give you 1 crew, but you have fewer than 4 supplies.")
            if t in (10, 20):
                self.say("The track gives you 1 fix.")
                yield from self.pick_fix()
        for _ in range(self.help.count(t)):
            self.add("supplies", self.trial["aid"], "help")
            self.say(f"The {self.trial['aid']} supplies from Earth arrive.")
        if t > 1:
            for o in list(self.orders):
                if not o["decided"] and not o["rival"] and o["opened"] < t and self.die("rival", t, o["id"]) == 6:
                    if o["mine"] and self.trial["first"] == "owns":
                        continue
                    o["rival"], o["last"] = t, min(20, t + self.answer_time())
                    if not o["result"] or self.trial["first"] == "news" and t + 10 < o["result"]:
                        o["result"], o["first"] = t + 10, "rival"
                    self.said.append(dict(turn=t, what="news", order=o["id"], after_mine=bool(o["mine"]), first=o["first"], lag=self.lag, heard=self.heard(o)))
                    if self.trial["first"] == "owns":
                        o["decided"] = True
                        self.said.append(dict(turn=t, what="result", order=o["id"], mine=0, rival=1, won=False, first="rival"))
                        self.add("earth", -1, "never claimed")
                        self.open_order()
                        continue
                    self.say(f"NEWS{f', {self.lag} turns old' if self.lag > 1 else ', 1 turn old' if self.lag else ''}: the rival claimed {o['id']} {ORDERS[o['kind']][0]}{f' with a {GRADE[self.heard(o)]} claim. ' if self.heard(o) else '. You do not hear how well. '}"
                             f"RESULT on turn {o['result']}, first: {o['first']}." + ("" if o["mine"] else f" LAST turn to answer: {o['last']}."))
        for o in list(self.orders):
            if not o["decided"] and o["result"] == t:
                yield from self.decide(o)
        stopped = t == self.next_stop
        if stopped:
            self.called = self.called and t == 1
            self.gave = False
            yield from self.stop()
        self.stats["no_order"] += not any(self.alive(o) for o in self.orders)
        yield from self.claims(stopped)
        cost = self.trial["small"] if self.v["crews"] <= 4 else 2
        if self.v["supplies"] >= cost:
            self.add("supplies", -cost, "upkeep")
            self.say(f"Upkeep: -{cost} supplies, {self.v['supplies']} left.")
        else:
            short = lambda: max(1, min(self.trial["short"], cost - self.v["supplies"]))  # noqa: E731
            leave = self.trial["hunger"] == "choice" and self.v["crews"] > 1

            def check(w):
                if w == ["pay"] or leave and w == ["leave"]:
                    return w[0]
                raise Bad("Write: pay, " + "leave, " * leave + "or force")
            text = lambda: (f"UPKEEP is {cost} supplies and you have {self.v['supplies']}. "  # noqa: E731
                            + ("Now you can pay it.\n> pay" if self.v["supplies"] >= cost else "You go to 0, and "
                               + ("you choose what it costs.\n> pay (crew's trust -1) | leave (1 crew leaves the ship)" if leave else f"your crew's trust drops by {short()}.\n> pay"))
                            + " | force (open a container first, for 2 of Earth's trust)")
            how = yield from self.ask(text, check)
            if self.v["supplies"] >= cost:  # a forced container paid for it
                self.add("supplies", -cost, "upkeep")
                self.say(f"Upkeep: -{cost} supplies, {self.v['supplies']} left.")
            else:
                n = short()
                self.add("supplies", -self.v["supplies"], "upkeep")
                self.said.append(dict(turn=t, what="hungry", how=how))
                self.say("You cannot pay the upkeep: " + ("1 crew leaves the ship." if how == "leave" else f"crew's trust -{n}."))
                self.add(*(("crews", -1) if how == "leave" else ("mood", -n)), "hunger")
        if stopped:
            self.next_stop = t + (2 if self.die("flight", t) <= 3 else 3)
            if self.next_stop <= 20:
                self.say(f"You fly on. The next stop is on turn {self.next_stop}.")
        if len([d for d in self.said[before:] if d["what"] != "hungry"]) == 0:
            self.stats["silent"] += 1


# -------------------------------------------------------------------- seats
def seat_games(seat):
    persona, order = seat.rsplit("-", 1)
    if order not in ("a", "b") or not persona.isalpha():
        sys.exit("unknown seat")
    return persona, (1, 2) if order == "a" else (2, 1)


def replay(persona, number, cmds, trial=None):
    """The game after these commands, the prompt it waits at (None at the end), and the generator."""
    g = Game(f"{SALT}/{persona}/{number}", number == 1, trial or table_round())
    run = g.play()
    prompt = next(run)
    for c in cmds:
        g.out.clear()
        try:
            prompt = run.send(c.split())
        except StopIteration:
            return g, None, run
        assert not prompt.startswith("ERROR"), (c, prompt)
    return g, prompt, run


def table_round():
    f = HERE / "round.txt"
    return ROUNDS[int(f.read_text())] if f.exists() else ROUNDS[max(ROUNDS)]


def rules_text(trial):
    """The rules as the players see them: rules.md, the rules on trial, and how the referee works.

    rules.md has the rules of round 6 now. For the text that rounds 4 and 5 saw, look at rules.md and this file in commit 6cb49a0.
    """
    text = (HERE.parents[1] / "builds/01_paper-test/rules.md").read_text(encoding="utf-8")

    def swap(old, new):
        nonlocal text
        assert text.count(old) == 1, f"rules.md no longer says: {old}"
        text = text.replace(old, new)
    a, z = text.index('"Earth" is Cradle'), text.index("## Set up")
    text = text[:a] + text[z:]
    a, z = text.index("These numbers follow from"), text.index("- **LAST** is the last turn")
    text = text[:a] + text[z:]
    swap("Play two games in one evening: Game 1 with the delay, Game 2 without it.",
         "You play two games: Game 1 with the delay, Game 2 without it. The referee tells you which one comes first.")
    swap("make a mark on the ship sheet. That is what this tests.", "add the word mark to your command.")
    if trial["small"] == 2:
        swap("Pay 2 supplies, or 3 if you have 4 crews or fewer.", "Pay 2 supplies.")
    if trial["aid"]:
        swap("## Deciding an order", f"""## Calling Earth for supplies

- **At any time, you may ask Earth for {trial['aid']} supplies.** It costs 1 of Earth's trust.
- **They arrive after a message there and back:** 4 turns later with no antenna, 2 turns later with 1, and at once with 2 antennas and in Game 2. An antenna you build later does not make them faster.
- **Once between two stops,** and only if they arrive by turn 20.

## Deciding an order""")
    if trial["drop"]:
        swap("An order that comes back is new:", "**Give an order back:** at any time, for 1 of Earth's trust, if you have not claimed it. Turn over the next order at once. An order that comes back is new:")
        swap("An order is used when you claim it, or when it is decided.", "An order is used when you claim it, give it back, or when it is decided.")
    if trial["scale"] != OLD["scale"]:
        a, z = trial["scale"]
        swap("- Under 15 is weak, 15–22 is solid, 23 or more is excellent.", f"- Under {a} is weak, {a}–{z - 1} is solid, {z} or more is excellent.")
    return text.rstrip("\n") + """

## How the table works

A referee holds the cards, rolls the dice, moves the numbers and passes the quiet turns. It stops whenever you have something to decide, and shows the commands you can use.

- You settle, build a relay or read ruins only for an open order that you have not claimed, and once per stop.
- You may claim on any turn, also between two stops.
- On a heavy world, "3 crews" means 3 crews left there.
- If two RESULTs fall on the same turn, whoever wrote theirs first was first.
- Crews may leave the ship after you claimed "Grow the city".
- force works at any prompt. It is one word on its own.
""" + ("- call and drop work at any prompt too, and the table shows them when you can use them.\n" if trial["aid"] else "")


def setup(folder, number):
    if number < 6:
        sys.exit("Rounds 4 and 5 are over, and rules.md has changed since. You can still count them again with check.py.")
    d = Path(folder)
    if d.exists() and any(d.iterdir()):
        sys.exit(f"{d} is not empty")
    (d / "play").mkdir(parents=True)
    (d / "table.py").write_text(Path(__file__).read_text(encoding="utf-8"), encoding="utf-8")
    (d / "rules.txt").write_text(rules_text(ROUNDS[number]), encoding="utf-8")
    (d / "round.txt").write_text(str(number))
    print(f"Table for round {number}: {d}")


def rules():
    return (HERE / "rules.txt").read_text(encoding="utf-8")


def split(args):
    """Commands may come as one quoted text or as many words. Answers keep their spaces."""
    out = []
    for a in args:
        if re.match(r"\w+=", a) and " " in a:
            out.append(a)
        elif "'" in a or '"' in a:
            try:
                out += shlex.split(a)
            except ValueError:
                sys.exit("ERROR Put each answer in single quotes, with no apostrophe inside.")
        else:
            out += a.split()
    return out


def main():
    if len(sys.argv) == 4 and sys.argv[1] == "setup":
        return setup(sys.argv[2], int(sys.argv[3]))
    if len(sys.argv) < 3:
        sys.exit("python3 -I table.py SEAT rules | look | COMMAND")
    if not (HERE / "round.txt").exists():
        sys.exit("Players use a table outside the project: python3 -I _tools/table/table.py setup DIR ROUND")
    seat, words = sys.argv[1], split(sys.argv[2:])
    persona, order = seat_games(seat)
    PLAY.mkdir(exist_ok=True)
    f = PLAY / f"{seat}.json"
    s = json.loads(f.read_text()) if f.exists() else dict(games=[dict(number=n, cmds=[], answers=None) for n in order])
    if words == ["rules"]:
        return print(rules())
    k = next((i for i, x in enumerate(s["games"]) if x["answers"] is None), None)
    if k is None:
        return print("Both games are finished. You are done.")
    now = s["games"][k]
    g, prompt, run = replay(persona, now["number"], now["cmds"])
    head = f"=== Your {('first', 'second')[k]} game. This is Game {now['number']}: " + (("every message takes 2 turns, unless you build antennas." if table_round()["antenna"] else "every message takes 2 turns.") if now["number"] == 1 else "messages arrive at once.")
    ask = "The game is over. Answer now, before anything else:\n" + "\n".join(f"  {q}= {t}" for q, t in questions().items()) \
        + f"\n> answers hesitated=N fun=N again='...' best='...' (all {len(questions())} keys, each value in single quotes, no apostrophes inside)"
    if words == ["look"]:
        return print(head + "\n" + "\n".join(g.out) + "\n" + (prompt or ask))
    if prompt is None:
        got = dict(w.split("=", 1) for w in words[1:] if "=" in w)
        if words[0] != "answers" or set(got) != set(questions()):
            sys.exit(ask + "\nMissing or unknown: " + ", ".join(sorted(set(got) ^ set(questions()))))
        if not got["fun"].strip().isdigit() or not 1 <= int(got["fun"]) <= 5 or not got["hesitated"].strip().isdigit():
            sys.exit("fun must be 1 to 5, and hesitated a number")
        now["answers"] = got
        f.write_text(json.dumps(s, indent=1))
        return print("Thank you." + (" Type look to start your second game." if k == 0 else " Both games are finished. You are done."))
    g.out.clear()
    try:
        prompt = run.send(words)
    except StopIteration:
        prompt = None
    if prompt and prompt.startswith("ERROR"):
        sys.exit(prompt + "\nNothing happened. Type look to see the table again.")
    now["cmds"].append(" ".join(words))
    f.write_text(json.dumps(s, indent=1))
    print("\n".join(g.out) + "\n" + (prompt or ask))


if __name__ == "__main__":
    main()
