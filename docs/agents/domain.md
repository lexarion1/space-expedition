# Domain docs

How the engineering skills find and use this repo's words and decisions. The repo had both before the skills came, under other names.

## Which file is meant

| When a skill says | Use here |
|---|---|
| `GLOSSARY.md` | [glossary](../../_shared/glossary.md) |
| `GLOSSARY-MAP.md` | Nothing. There is one glossary for the whole repo |
| An ADR, or `docs/adr/` | [settled decisions](../../decisions/settled.md), one row for each decision |
| `CONTEXT.md` as a glossary (skills before version 1.3) | [glossary](../../_shared/glossary.md). The `CONTEXT.md` files here say how to work in their folder, and are not glossaries |

Update these files. Do not create a second glossary or a `docs/adr/` folder.

## Before exploring, read these

- The [glossary](../../_shared/glossary.md)
- The rows of [settled decisions](../../decisions/settled.md) that touch the area you work in
- The [design index](../../design/_index.md), and from there only the file you need
- For work on the program: [game](../../game/CONTEXT.md)

## Use the glossary's words

When you name something from the game in an issue title, a proposal or a test name, use the word from the glossary. If the word is missing, either the project does not use it (think again) or there is a real gap (add it with `/domain-modeling`).

A new row in the glossary has the word, one meaning, and a link to its home. Numbers stay in the design file.

## Decisions

- A person makes the choice. Then follow the steps in [decisions](../../decisions/CONTEXT.md) to write it down.
- Until then the question belongs in [open decisions](../../decisions/open.md).
- If your proposal goes against a settled decision, say so and name its row: _"Goes against the decision of 2026-12-25 on how each run starts, but worth opening again because…"_

## After a change

Follow the end of [doc rules](../../_shared/doc-rules.md#rules), so that the indexes, the links and the guide stay right.
