# Builds - one folder per build stage

One job: take one stage of the roadmap from scope to a written verdict.

## Inputs
- Working (this stage): the stage's row in `roadmap.md`
- Working (this stage): the `playtest.md` of the build before it
- Reference (every stage): `../_shared/pillars.md`
- Reference (every stage): `../_shared/doc-rules.md`
- Reference (every stage): `risks.md`

Do NOT load: older builds, or design files that this stage does not name.

## Process
1. Check that the build before this one says `status: passed`. If not, stop and say so.
2. Settle every row in `../decisions/open.md` that blocks this stage.
3. Copy `../_templates/build/` to `NN_name/` and fill in its `CONTEXT.md` from the roadmap row. Name the exact design files it reads.
4. Write the stubs that the roadmap lists for this stage. Set the design files it uses to `in-build`.
5. Build only what is listed under "In". Anything else goes to `../decisions/parked.md`.
6. Play it. Fill in `playtest.md` right after each session, not the next day.
7. A person writes the verdict and sets the status.
8. Fold back: change `../design/`, settle or park what came up, then run `python3 -I _tools/index.py design builds`, `python3 -I _tools/links.py` and `python3 -I _tools/guide.py`, and do what the last one asks.

## Outputs
- `NN_name/CONTEXT.md` with its scope, gate and status
- `NN_name/playtest.md` with what happened and the verdict

## Check
A person compares the playtest with the gate in the roadmap and writes `passed`, `change` or `stopped`. An agent never writes `passed`.
