# Every Sun We Leave - game development workspace

The documentation for a turn-based strategy game (working title). You run one company's city-ship and fly away from Earth, sun after sun, while a class of children there lives on what you send. What leaves this workspace: one playable build per stage, each with a written verdict.

## Where things live

| Folder | What it holds |
|---|---|
| `_shared/` | factory: pillars, glossary, rules for writing docs, where it all came from |
| `design/` | one file per game system, and stubs for documents still to write |
| `decisions/` | questions still open, choices already settled, ideas parked for later |
| `builds/` | the roadmap, the risks, and one folder per build stage |
| `game/` | the program that can be played, for the current build |
| `research/` | evidence: closest games, balance simulations |
| `guide/` | the whole game on one page for a person: open `guide/index.html`. Generated from the folders above |
| `docs/agents/` | settings for the engineering skills: issue tracker, triage labels, where glossary and decisions are |
| `_templates/` | blank starters: a new system or build is a copy, not a blank page |
| `_tools/` | `index.py` rebuilds the indexes, `links.py` checks every link and input, `guide.py` builds the page in `guide/`, and the simulations try the rules: its `CONTEXT.md` says which one answers what |

## Route by task

| If you are asked to | Go to | Then stop at |
|---|---|---|
| say where the project stands | [builds index](builds/_index.md) | report each status as written |
| work on the current build | that build's `CONTEXT.md`, from the [builds index](builds/_index.md) | the build's check |
| start the next build | [builds](builds/CONTEXT.md) | the gate of the build before it |
| explain how a system works | [design index](design/_index.md) | the one file you need |
| change a rule or a number | [design](design/CONTEXT.md) | its check |
| try a rule or a number in a simulation | [tools](_tools/CONTEXT.md) | a result, not a change |
| start the game, or run any other command | [README](README.md), or `make` for the full list | it runs |
| change the program of the game | [game](game/CONTEXT.md) | its check |
| settle a question, or handle a new idea | [decisions](decisions/CONTEXT.md) | a person decides |
| see what is planned after this build | [roadmap](builds/roadmap.md) | report, do not start |
| show the full picture, or change that page | [guide](guide/CONTEXT.md) | its check |
| judge whether something fits the game | [pillars](_shared/pillars.md) | a yes or no with the pillar named |

## The one rule

Do not start a build stage until a person has written that the one before it passed its gate.

## Before you finish

Did you change anything in `_shared/`, `design/`, `decisions/`, `builds/` or `research/`? Then run `python3 -I _tools/guide.py` and do what it asks, in the same session. A person reads the game there, so the page may never be behind: see [guide](guide/CONTEXT.md).

## Agent skills

Settings for [Matt Pocock's engineering skills](https://github.com/mattpocock/skills).

### Issue tracker

Local markdown: one folder for each feature in `.scratch/`, committed. No GitHub issues. See [issue tracker](docs/agents/issue-tracker.md).

### Triage labels

The five default labels, on the `Status:` line of a ticket. See [triage labels](docs/agents/triage-labels.md).

### Domain docs

Single-context. Where a skill says `GLOSSARY.md`, use `_shared/glossary.md`. Where it says ADR or `docs/adr/`, use `decisions/settled.md`. The `CONTEXT.md` files here are folder instructions, not glossaries. See [domain docs](docs/agents/domain.md).
