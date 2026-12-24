# Design - one file per game system

One job: hold the current rules and numbers of the game, each in exactly one place.

## Inputs
- Working (this change): the one file you are changing, found through `_index.md`
- Working (this change): the files it links to under "Touches", only if the change reaches them
- Reference (every change): `../_shared/pillars.md`
- Reference (every change): `../_shared/doc-rules.md`
- Reference (every change): `../decisions/settled.md`

Do NOT load: the whole folder, or files whose `stage` is later than the current build.

## Process
1. Find the file in the index. If no file fits, copy `../_templates/system.md`.
2. If the change breaks a pillar, stop and say which one.
3. If the change reverses something settled, stop and ask. Do not edit around it.
4. Change the rule or number in its one home. Follow the "Touches" links and fix what the change breaks there.
5. If the file was `tested`, set it back to `proposal` for the part you changed.
6. If you changed a price, an output or a length of flight, run `python3 -I _tools/economy.py` and `python3 -I _tools/campaign_tables.py target`. A missed target goes back to step 4, or to a person.
7. Run `python3 -I _tools/index.py design builds`, then `python3 -I _tools/links.py`, then `python3 -I _tools/guide.py` and do what it asks.

## Outputs
- The edited file, a rebuilt `_index.md` and a rebuilt [guide](../guide/CONTEXT.md)

## Check
A person reads the changed rule and can say what the player now does differently. If the answer is "nothing", the change goes back out.
