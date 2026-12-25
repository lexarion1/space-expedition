#!/usr/bin/env python3
"""Build guide/index.html, the whole game on one page, from the Markdown of this workspace.

    python3 -I _tools/guide.py                     build the page, and say what needs a human or an agent
    python3 -I _tools/guide.py --check             write nothing. Exit 1 if the page is behind the docs
    python3 -I _tools/guide.py --reread NAME ...   the text of these parts was read again and is right ("all" works)

Numbers and tables are copied out of the docs at every build, so they are never typed into the page.
Sentences are written by hand in guide/sections/. Each part names the files it was written from, and
guide/reviewed.json remembers what those files looked like. When one changes, the part is marked on the
page until somebody reads it again.

What a part may contain, next to plain HTML:
    {{name}}                                  a number from guide/facts.json
    {{table FILE # HEADING | cols=A; B | as=X; Y | nth=2 | class=flow}}
    {{section FILE # HEADING}}                everything below that heading, up to the next one
    {{para FILE # HEADING ~ First words}}     one paragraph
    {{last FILE # HEADING}}                   the last item of a list
    {{stage FILE}}  {{status FILE}}           from the frontmatter
    {{now}} {{stages}} {{blockers}} {{open}} {{settled}} {{counts}}   where the project stands
FILE without a folder means design/. HEADING may be empty: the text before the first ## heading.

What facts.json may contain:
    "economy.md | Any module | Price or size"          a table cell: row, column
    "economy.md | Any module | Price or size | \\d+"    only the part that matches
    "orders.md ~ starts a (\\d+)-turn countdown"        a number in a sentence
    "= farms * farm_food - crews"                      worked out from other facts

If a row, a sentence or a heading was renamed, this stops and names what it cannot find. Fix the label,
never copy the number. Python 3.9 or newer, standard library only.
"""
import datetime
import hashlib
import html
import json
import math
import os
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
GUIDE = ROOT / "guide"
PAGE = GUIDE / "index.html"
STAMPS = GUIDE / "reviewed.json"
OPEN, SETTLED = "decisions/open.md", "decisions/settled.md"
NAMES_WITH_DIGITS = re.compile(r"\b(Chapter|Expedition) \d\b")  # the only digits a sentence may hold

problems, docs = [], {}


class Missing(Exception):
    pass


# --- Reading the Markdown ---------------------------------------------------------------------------

def path_of(name):
    return name if "/" in name else f"design/{name}"


def doc(name):
    """(frontmatter, body) of a file, read once."""
    rel = path_of(name)
    if rel not in docs:
        if not (ROOT / rel).is_file():
            raise Missing(f"no such file: {rel}")
        text, front = (ROOT / rel).read_text(encoding="utf-8-sig"), {}
        if text.startswith("---"):
            end = text.find("\n---", 3)
            for line in text[3:end].splitlines():
                key, colon, value = line.partition(":")
                if colon:
                    front[key.strip()] = value.strip().strip('"')
            text = text[end + 4:]
        docs[rel] = (front, text.strip())
    return docs[rel]


def plain(s):
    """Markdown to bare text."""
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    return re.sub(r"\*\*|`|(?<!\w)\*|\*(?!\w)", "", s).strip()


def under(name, heading):
    """The lines below a heading, up to the next heading of any level."""
    lines, seen, out, inside = doc(name)[1].splitlines(), [], [], False
    for line in lines:
        h = re.match(r"^#{1,6}\s+(.*?)\s*$", line)
        if h:
            if inside:
                break
            seen.append(plain(h.group(1)))
            inside = not heading or seen[-1].lower() == heading.lower()
        elif inside:
            out.append(line)
    if not inside and not out:
        raise Missing(f'{path_of(name)} has no heading "{heading}". It has: {"; ".join(seen)}')
    return out


def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def blocks(lines):
    """Split lines into ("table", rows), ("ul", items), ("ol", items) and ("p", text)."""
    out, fenced = [], False
    for line in lines:
        s = line.strip()
        if s.startswith("```"):
            fenced = not fenced
            continue
        if fenced:
            continue
        item = re.match(r"^(?:([-*])|\d+\.)\s+(.*)$", s)
        if not s:
            out.append(("gap", None))
        elif s.startswith("|"):
            row = cells(s)
            if all(set(c) <= set("-: ") and c for c in row):
                continue
            if out and out[-1][0] == "table":
                out[-1][1].append(row)
            else:
                out.append(("table", [row]))
        elif item:
            kind = "ul" if item.group(1) else "ol"
            if out and out[-1][0] == kind:
                out[-1][1].append(item.group(2))
            else:
                out.append((kind, [item.group(2)]))
        elif out and out[-1][0] == "p":
            out[-1] = ("p", out[-1][1] + " " + s)
        else:
            out.append(("p", s))
    return [b for b in out if b[0] != "gap"]


# --- Writing HTML -----------------------------------------------------------------------------------

class Writer:
    """Turns the Markdown of one file into HTML. A link to a design file jumps to the part that explains it."""

    def __init__(self, homes, part):
        self.homes, self.part = homes, part

    def inline(self, text, source):
        def link(m):
            words, target = m.group(1), m.group(2).split("#")[0]
            if not target or re.match(r"^[a-z]+:", target):
                return words
            rel = Path(os.path.normpath((ROOT / source).parent / target))
            try:
                home = self.homes.get(rel.relative_to(ROOT).as_posix())
            except ValueError:
                home = None
            return f'<a href="#{home}">{words}</a>' if home and home != self.part else words

        s = html.escape(text, quote=False)
        s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
        s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"(?<!\w)\*(\S.*?)\*(?!\w)", r"<em>\1</em>", s)
        return re.sub(r"(?<![\w-])-(\d)", "\N{MINUS SIGN}\\1", s)

    def table(self, rows, source, cols=None, names=None, css=""):
        head, body = rows[0], rows[1:]
        titles = [plain(c) for c in head]
        if cols:
            pick = []
            for c in cols:
                if c.isdigit() and 0 < int(c) <= len(head):
                    pick.append(int(c) - 1)
                elif c in titles:
                    pick.append(titles.index(c))
                else:
                    raise Missing(f'{source}: no column "{c}". It has: {"; ".join(titles)}')
        else:
            pick = list(range(len(head)))
        shown = names or [titles[i] for i in pick]
        if len(shown) != len(pick):
            raise Missing(f"{source}: {len(pick)} columns but {len(shown)} names")
        out = [f'<table class="{css}">' if css else "<table>", "<thead><tr>"]
        out += [f'<th scope="col">{html.escape(t, quote=False)}</th>' for t in shown]
        out.append("</tr></thead><tbody>")
        for row in body:
            row = row + [""] * (len(head) - len(row))
            out.append("<tr>" + "".join(
                f'<td data-l="{html.escape(shown[k])}">{self.inline(row[i], source)}</td>'
                for k, i in enumerate(pick)) + "</tr>")
        return "".join(out) + "</tbody></table>"

    def block(self, kind, value, source):
        if kind == "table":
            return self.table(value, source)
        if kind == "p":
            return f"<p>{self.inline(value, source)}</p>"
        return f"<{kind}>" + "".join(f"<li>{self.inline(i, source)}</li>" for i in value) + f"</{kind}>"


# --- Facts ------------------------------------------------------------------------------------------

def number(value):
    s = str(value).replace(",", "").replace("\N{MINUS SIGN}", "-").strip()
    return int(s) if re.fullmatch(r"[+-]?\d+", s) else None


def load_facts():
    wanted, facts, files = json.loads((GUIDE / "facts.json").read_text(encoding="utf-8")), {}, set()
    for name, where in wanted.items():
        try:
            if where.startswith("="):
                known = {k: number(v) for k, v in facts.items() if number(v) is not None}
                known.update(ceil=math.ceil, abs=abs)
                facts[name] = str(eval(where[1:], {"__builtins__": {}}, known))  # our own file, arithmetic only
                continue
            if " ~ " in where:
                file, pattern = where.split(" ~ ", 1)
                m = re.search(pattern, plain(doc(file)[1]))
                if not m:
                    raise Missing(f"{path_of(file)} has no sentence like: {pattern}")
                facts[name] = m.group(1)
            else:
                file, row, col, *pattern = [p.strip() for p in where.split(" | ", 3)]
                facts[name] = cell(file, row, col)
                if pattern:
                    m = re.search(pattern[0], facts[name])
                    if not m:
                        raise Missing(f'"{facts[name]}" does not match {pattern[0]}')
                    facts[name] = m.group(1) if m.groups() else m.group(0)
            files.add(path_of(file))
        except (Missing, NameError, TypeError, SyntaxError) as e:
            problems.append(f"facts.json, {name}: {e}")
            facts[name] = "?"
    return facts, files


def cell(file, row, col):
    for kind, rows in blocks(doc(file)[1].splitlines()):
        if kind == "table":
            titles = [plain(c) for c in rows[0]]
            if col in titles:
                for r in rows[1:]:
                    if plain(r[0]) == row:
                        return plain(r[titles.index(col)])
    raise Missing(f'{path_of(file)} has no row "{row}" with a column "{col}"')


# --- Where the project stands -----------------------------------------------------------------------

def stages():
    """Every row of the roadmap, with the status of its folder. No folder means not started."""
    status = {}
    for f in sorted((ROOT / "builds").glob("[0-9][0-9]_*/CONTEXT.md")):
        rel = f.relative_to(ROOT).as_posix()
        front = doc(rel)[0]
        status[front.get("stage", str(int(f.parent.name[:2])))] = front.get("status", "?")
    rows = next(v for k, v in blocks(doc("builds/roadmap.md")[1].splitlines()) if k == "table")
    return [(r[0], r[1], r[2], status.get(r[0], "not started")) for r in rows[1:]]


def current_stage():
    rows = stages()
    return next((r for r in rows if r[3] not in ("passed", "not started")),
                next((r for r in rows if r[3] == "not started"), rows[-1]))


def decision_rows(file):
    return next(v for k, v in blocks(doc(file)[1].splitlines()) if k == "table")[1:]


def view(name, w):
    if name == "now":
        n, build, _, status = current_stage()
        return (f"stage {n} of {len(stages())}, {w.inline(plain(build), 'builds/roadmap.md')} "
                f"(status: <strong>{status}</strong>{'' if status == 'passed' else ', not passed yet'})")
    if name == "stages":
        here = current_stage()[0]
        return '<ol class="stages">' + "".join(
            f'<li class="{"here" if n == here else ""}"><span>{html.escape(s)}</span>'
            f'<div><strong>{w.inline(b, "builds/roadmap.md")}</strong>'
            f'<p>Goes on only if: {w.inline(g, "builds/roadmap.md")}</p></div></li>'
            for n, b, g, s in stages()) + "</ol>"
    if name in ("blockers", "open"):
        here = int(current_stage()[0])
        rows = [r for r in decision_rows(OPEN) if (int(r[2]) <= here) == (name == "blockers")]
        if not rows:
            return "<p>No open question blocks the current stage.</p>"
        return '<div class="asks">' + "".join(
            f'<details{" open" if name == "blockers" else ""}><summary>{w.inline(r[0], OPEN)} '
            f"<small>stage {r[2]}</small></summary><p><strong>Suggested:</strong> {w.inline(r[1], OPEN)}</p></details>"
            for r in rows) + "</div>"
    if name == "settled":
        rows = [["Question", "Choice", "Date"]] + [[r[1], r[2], r[0]] for r in decision_rows(SETTLED)]
        rest = len(rows) - 11
        first = w.table(rows[:11], SETTLED)
        return first if rest < 1 else first + (
            f"<details><summary>{rest} older decisions</summary>{w.table(rows[:1] + rows[11:], SETTLED)}</details>")
    if name == "counts":
        found = {}
        for f in design_files():
            found.setdefault(doc(f)[0].get("status", "?"), []).append(doc(f)[0].get("title", f))
        words = {"stub": "only questions so far", "proposal": "written, never played",
                 "in-build": "used by the current build", "tested": "a build passed with it"}
        rows = "".join(f'<tr><td data-l="Status">{s}</td><td data-l="Files">{len(found[s])}</td>'
                       f'<td data-l="Means">{words[s]}</td><td data-l="Which">{html.escape(", ".join(sorted(found[s])))}</td></tr>'
                       for s in words if s in found)
        return ('<table><thead><tr><th scope="col">Status</th><th scope="col">Files</th><th scope="col">Means</th>'
                f'<th scope="col">Which</th></tr></thead><tbody>{rows}</tbody></table>')
    return None


def design_files():
    return sorted(f"design/{f.name}" for f in (ROOT / "design").glob("*.md")
                  if f.name not in ("CONTEXT.md", "_index.md"))


# --- The page ---------------------------------------------------------------------------------------

TOKEN = re.compile(r"\{\{(.+?)\}\}", re.S)


def load_parts():
    parts = []
    for f in sorted((GUIDE / "sections").glob("[0-9][0-9]-*.html")):
        text = f.read_text(encoding="utf-8")
        head = re.match(r"\s*<!--(.*?)-->", text, re.S)
        info = dict(re.findall(r"^\s*(\w+):\s*(.+?)\s*$", head.group(1), re.M)) if head else {}
        if "title" not in info or "sources" not in info:
            raise SystemExit(f"{f.name}: the first comment must hold title: and sources:")
        parts.append(dict(id=f.stem[3:], file=f.name, title=info["title"],
                          sources=[path_of(s) for s in info["sources"].split()], text=text[head.end():]))
    return parts


def split_token(body):
    """table FILE # HEADING ~ WORDS | key=value -> parts"""
    word, _, rest = body.strip().partition(" ")
    where, *options = [p.strip() for p in rest.split(" | ")]
    where, _, words = where.partition(" ~ ")
    file, _, heading = where.partition("#")
    return word, file.strip(), heading.strip(), words.strip(), dict(o.split("=", 1) for o in options)


def fill(text, facts, w, used_facts, used_files, label):
    def replace(m):
        body = " ".join(m.group(1).split())
        try:
            if body in facts:
                used_facts.add(body)
                return html.escape(facts[body].replace("-", "\N{MINUS SIGN}") if number(facts[body]) is not None
                                   else facts[body], quote=False)
            if " " not in body:
                made = view(body, w)
                if made is None:
                    raise Missing(f"no fact called {body}")
                return made
            word, file, heading, words, options = split_token(body)
            rel = path_of(file)
            used_files.add(rel)
            if word in ("stage", "status"):
                return html.escape(doc(file)[0].get(word, "?"))
            found = blocks(under(file, heading))
            if word == "section":
                return "".join(w.block(k, v, rel) for k, v in found)
            if word == "table":
                tables = [v for k, v in found if k == "table"]
                nth = int(options.get("nth", 1))
                if len(tables) < nth:
                    raise Missing(f'{rel}: fewer than {nth} tables under "{heading}"')
                split = lambda key: [c.strip() for c in options[key].split(";")] if key in options else None
                return w.table(tables[nth - 1], rel, split("cols"), split("as"), options.get("class", ""))
            if word == "para":
                hit = [v for k, v in found if k == "p" and plain(v).startswith(words)]
                if not hit:
                    raise Missing(f'{rel}: no paragraph under "{heading}" starts with "{words}"')
                return f"<p>{w.inline(hit[0], rel)}</p>"
            if word == "last":
                lists = [v for k, v in found if k in ("ul", "ol")]
                if not lists:
                    raise Missing(f'{rel}: no list under "{heading}"')
                return f"<p>{w.inline(lists[-1][-1], rel)}</p>"
            raise Missing(f"unknown command {word}")
        except Missing as e:
            problems.append(f"{label}: {e}")
            return "<mark>?</mark>"
    return TOKEN.sub(replace, text)


def typed_numbers(part):
    """Digits in a sentence are numbers without a home. Numbers in tags, tokens and names are fine."""
    text = re.sub(r"<!--.*?-->|<(script|style|svg)\b.*?</\1>", " ", part["text"], flags=re.S)
    text = NAMES_WITH_DIGITS.sub(" ", re.sub(r"<[^>]+>", " ", TOKEN.sub(" ", text)))
    return [" ".join(text[max(0, m.start() - 30):m.end() + 20].split()) for m in re.finditer(r"\d+", text)]


def fingerprint(rel):
    return hashlib.sha256(doc(rel)[1].encode("utf-8")).hexdigest()[:12]


def build(parts, facts, fact_files, stamps):
    homes = {}
    for p in parts:
        for s in p["sources"]:
            homes.setdefault(s, p["id"])
    used_facts, used_files, body, stale = set(), set(fact_files), [], {}
    for p in parts:
        w, files = Writer(homes, p["id"]), set()
        inner = fill(p["text"], facts, w, used_facts, files, p["file"])
        for words in typed_numbers(p):
            problems.append(f'{p["file"]}: a number is typed into a sentence, give it a fact: "...{words}..."')
        used_files |= files | set(p["sources"])
        old = stamps.get(p["id"], {})
        changed = [s for s in p["sources"] if old.get(s) != fingerprint(s)]
        note = ""
        if changed:
            stale[p["id"]] = changed
            note = ('<p class="stale"><strong>Being updated.</strong> The rules behind this part changed after its text was '
                    f'written ({html.escape(", ".join(changed))}). Tables and numbers are current, sentences may not be.</p>')
        shown = list(dict.fromkeys(p["sources"] + sorted(files)))
        foot = ", ".join(f'<a href="../{html.escape(s)}">{html.escape(s)}</a>' for s in shown)
        body.append(f'<section id="{p["id"]}">{note}{inner}<footer>From {foot}</footer></section>')
        for target in re.findall(r'href="\.\./([^"#]+)', p["text"]):
            if not (ROOT / target).exists():
                problems.append(f'{p["file"]}: link to a missing file: {target}')
    for f in design_files():
        if f not in used_files:
            problems.append(f"{f} is not on the page. Use it in a part, or name it in that part's sources")

    shell = (GUIDE / "page.html").read_text(encoding="utf-8")
    shell = fill(shell, facts, Writer(homes, ""), used_facts, set(), "page.html")
    code = (GUIDE / "script.js").read_text(encoding="utf-8")
    used_facts |= set(re.findall(r"\bF\.(\w+)", code))
    for name in sorted(used_facts - set(facts)):
        problems.append(f"script.js uses F.{name}, which is not in facts.json")
    needed = set(re.findall(r"[a-z_]\w*", " ".join(
        v[1:] for v in json.loads((GUIDE / "facts.json").read_text(encoding="utf-8")).values() if v.startswith("="))))
    for name in sorted(set(facts) - used_facts - needed):
        problems.append(f"facts.json: nothing uses {name}")
    numbers = {k: number(v) for k, v in facts.items() if number(v) is not None}
    ship = [[int(q), int(r), kind] for q, r, kind in
            re.findall(r"^\| (-?\d+), (-?\d+) \| (\w+) \|$", doc("design/city-ship.md")[1], re.M)]
    if len(ship) != numbers.get("hull_start"):
        problems.append(f"design/city-ship.md: the table of the ship at launch has {len(ship)} hexes, but the hull starts with {numbers.get('hull_start')}")
    for mark, value in {
        "<!--style-->": "<style>\n" + (GUIDE / "style.css").read_text(encoding="utf-8") + "</style>",
        "<!--nav-->": "".join(f'<a href="#{p["id"]}">{html.escape(p["title"])}</a>' for p in parts),
        "<!--parts-->": "\n".join(body),
        "<!--script-->": f"<script>\nconst F = {json.dumps(numbers)}, SHIP = {json.dumps(ship)};\n{code}</script>",
    }.items():
        shell = shell.replace(mark, value)
    return shell, stale


DATE = re.compile(r"(?<=<time>)[\d-]*(?=</time>)")


def main():
    args = sys.argv[1:]
    if args and args[0] not in ("--check", "--reread"):
        sys.exit(__doc__)
    parts = load_parts()
    stamps = json.loads(STAMPS.read_text(encoding="utf-8")) if STAMPS.is_file() else {}
    if args[:1] == ["--reread"]:
        names = [p["id"] for p in parts] if args[1:] == ["all"] else args[1:]
        unknown = [n for n in names if n not in [p["id"] for p in parts]]
        if unknown or not names:
            sys.exit(f"which part? {', '.join(p['id'] for p in parts)}")
        for p in parts:
            if p["id"] in names:
                stamps[p["id"]] = {s: fingerprint(s) for s in p["sources"]}
        STAMPS.write_text(json.dumps(stamps, indent=1, sort_keys=True) + "\n", encoding="utf-8")

    facts, fact_files = load_facts()
    page, stale = build(parts, facts, fact_files, stamps)
    old = PAGE.read_text(encoding="utf-8") if PAGE.is_file() else ""
    same = DATE.sub("", page) == DATE.sub("", old)
    for p in problems:
        print(f"broken: {p}")
    for name, files in stale.items():
        print(f'reread: guide/sections/*-{name}.html, because {", ".join(files)} changed')
    if stale:
        print(f"Fix the sentences that are wrong now, then: python3 -I _tools/guide.py --reread {' '.join(stale)}")
    if args[:1] == ["--check"]:
        if not same:
            print("behind: guide/index.html is older than the docs. Run python3 -I _tools/guide.py")
        if same and not problems and not stale:
            print("guide/index.html is up to date")
        sys.exit(1 if problems or stale or not same else 0)
    if problems:
        sys.exit("nothing written")
    if not same:
        PAGE.write_bytes(DATE.sub(datetime.date.today().isoformat(), page).encode("utf-8"))
    print(f'{"wrote" if not same else "no change in"} guide/index.html: {len(parts)} parts, {len(facts)} facts, '
          f"{len(stale)} to reread")


if __name__ == "__main__":
    main()
