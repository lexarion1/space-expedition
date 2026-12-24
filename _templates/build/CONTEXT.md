---
type: build
title: "{NN Name}"
description: {The question this build answers, in one line}
status: ready
stage: {N}
---

# {NN Name} - {what it proves, in a few words}

**It must prove:** {one sentence. If it needs an "and", think about two builds.}

## Inputs
- Working (this build): `../../design/{system}.md`
- Working (this build): `../{previous build}/playtest.md`
- Reference (every session): `../roadmap.md`
- Reference (every session): `../../_shared/pillars.md`

Do NOT load: design files that are not in this list, older builds.

## Scope
**In:** {only what the gate needs}
**Out:** {what people will ask for, and where it is parked}
**Different from the design on purpose:** {numbers or rules, with the reason, or "nothing"}

## Process
1. {Smallest version that can be played}
2. {Next step}
3. Play it with {who}. Fill in `playtest.md` right after.
4. A person writes the verdict and sets `status` above.

## Outputs
- {the playable build: where it is and the command that starts it}
- `playtest.md`, filled in

## Check
{The gate, copied word for word from the roadmap.} A person confirms it. An agent never writes `passed`.
