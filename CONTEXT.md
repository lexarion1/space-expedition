# Every Sun We Leave - how the work flows

The flow in one line: pick the next stage, build only that, play it, write the verdict, fold what you learned back into the design.

| Step | Where it happens |
|---|---|
| Pick the next stage | `builds/roadmap.md` |
| Scope it, build it, play it, judge it | `builds/NN_name/`, one folder per stage |
| Fold the result back | `design/` for rules and numbers, `decisions/` for choices |

Each folder's own `CONTEXT.md` holds its inputs, process, outputs and check.

Factory (stable, every build): `_shared/`, `_templates/`, `_tools/`
Living (changes when a build teaches something): `design/`, `decisions/`, `research/`
Product (new for each stage): `builds/NN_name/`

Status is one line in the frontmatter of the file it describes. `_index.md` files are generated from those lines.

**Broken on purpose:** the build folders are records on a shelf, not a pipeline with `output/` folders. The product of a stage is a playable build plus its `playtest.md`, and what the next stage reads is the updated `design/`, not the last build's output.
