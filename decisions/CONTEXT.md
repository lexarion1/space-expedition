# Decisions - open, settled, parked

One job: keep every choice visible, so nobody decides it twice or by accident.

## Inputs
- Working (this decision): `open.md`
- Working (this decision): the design files named in the row's "Touches" column
- Reference (every decision): `settled.md`
- Reference (every decision): `../_shared/pillars.md`

Do NOT load: `../design/` as a whole.

## Process
**To settle a question**
1. Show the question, the suggestion and what it blocks. A person chooses.
2. Move the row from `open.md` to `settled.md`, with the date and the reason.
3. Change the design files it touches, and remove their "open" links.
4. Run `python3 -I _tools/guide.py` and do what it asks, so that the page shows the decision.

**When a new idea comes up**
1. Check it against the pillars. If it breaks one, say which and stop.
2. If the current build does not need it to pass its gate, add it to `parked.md`, with the moment to look at it again.
3. If the current build needs it, add it to `open.md`.

## Outputs
- `open.md`, `settled.md` and `parked.md`, each row in exactly one of them

## Check
A person made the choice. An agent may suggest and write it down, but never moves a row to `settled.md` on its own.
