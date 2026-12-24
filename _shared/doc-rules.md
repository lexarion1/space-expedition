# Doc rules - how files here are written

## Frontmatter for every file in `design/`

```yaml
type: system
title: Orders from Cradle
description: One line saying what the file answers. It builds the index.
status: proposal
chapter: 1
stage: 2
```

- `chapter`: `1`, `2`, `finale` or `all`.
- `stage`: the first build stage that needs the file, from the [roadmap](../builds/roadmap.md).

## Status words

| Where | Words, in order |
|---|---|
| `design/` | `stub` (questions only), `proposal` (written, never played), `in-build` (the current build uses it), `tested` (a build passed with it) |
| `builds/` | `ready`, `building`, `testing`, then `passed`, `change` or `stopped` |

A file is `tested` only for the part a passed build really contained. Say which part in the file.

## Rules

- **One home per number.** A number lives in one design file. Everywhere else links to it. A build that uses a different number on purpose writes it in its own folder, with the reason.
- **Proposal or settled?** Only what is listed in [settled](../decisions/settled.md) is settled. Every other name and number is a proposal, even when it sounds certain.
- **Never close an open question by writing around it.** Link to [open](../decisions/open.md).
- **Plain, short English.** Short sentences, tables for rules, one worked example where timing matters.
- **File names** are kebab-case. Build folders are `NN_kebab-name`, with the stage number.
- **After a change,** run all three from the workspace root:
  - `python3 -I _tools/index.py design builds`
  - `python3 -I _tools/links.py`
  - `python3 -I _tools/guide.py`, and then what it asks for: see [guide](../guide/CONTEXT.md)
