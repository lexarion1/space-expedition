# Guide - the whole game on one page, for a person

One job: show the current design in `index.html`, so that a person sees the full picture without reading every file. Open it in a browser.

**It is a mirror, not a home.** Rules and numbers change in `../design/` first, and arrive here by a build.

| File | What it is |
|---|---|
| `index.html` | The page. Generated: never edit it |
| `sections/` | The sentences, one file for each part. The first comment names the files it was written from |
| `facts.json` | Which number stands in which row or sentence of the docs |
| `reviewed.json` | What those files looked like when each part was last read. Written by the tool |
| `page.html`, `style.css`, `script.js` | The frame, the look, and the two things to try |

## Inputs
- Working (this change): the design, decision or build files that changed
- Working (this change): only the `sections/` files that the build asks you to reread
- Reference (every change): `../_shared/doc-rules.md`

Do NOT load: all sections, or `index.html`.

## Process
1. Run `python3 -I _tools/guide.py` from the workspace root. New numbers, tables, decisions and statuses are now on the page.
2. **"broken"** means a row, sentence or heading was renamed, or a new design file is on no part. Fix the label in `facts.json` or the section, or add the file. Never type the number in.
3. **"reread"** means that a file changed after the sentences about it were written. Read that section against the changed file, and correct what is no longer true.
4. Then run the `--reread` command it prints. Do this only for parts you really read: until then the page itself warns the reader.
5. Is something new worth a picture or a part of its own? Add `NN-name.html` to `sections/`. The commands it may use are at the top of `../_tools/guide.py`.

## Outputs
- `index.html`, and `reviewed.json` if you reread something

## Check
`python3 -I _tools/guide.py --check` says "up to date".
