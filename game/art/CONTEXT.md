# Art - how the pictures of the game are made

One job: from a sentence to a picture that the game can load. What the pictures should look like is decided in [look and mood](../../design/look-and-mood.md).

## What is here

| File | What it is |
|---|---|
| `pictures.py` | Every picture of the game: what it shows, and the words it was asked for with. They ask for photographs, like stills from a serious space film, with people who look real. They name no film and no person |
| `base/room.png` | The exact outline of a room, made in Blender. Every room is made over it, so all of them fit together |
| `base/style.png` | One finished room. It goes along with every other room, so that metal, light and brightness are the same in all of them |
| `make.sh`, `gen.py` | Send the words to Higgsfield, through its add-on in Blender, with the account that is signed in there |
| `cut.py` | Cuts the pictures into what the game loads: `../public/art/`, 59 files, about 10 MB |
| `measure.py`, `sheet.py` | Find the rim of a room, and put many pictures on one sheet to look at them |
| `raw/` | The pictures as they came, 500 MB. **Not in git.** They are also in the history of the Higgsfield account. `ledger.jsonl` in each folder says what each one cost. `raw/painted/` is the first set, which looked painted, and `raw/tests/` are pictures that were not taken: the game needs neither |

## How it gets deep

Every picture has a second one, its depth map: white is near, black is far. The game moves the near parts a little more than the far ones when the mouse moves, and lets lamps shine on what is near. The names of the depth maps end in `_d`. How the game draws all that is in `../src/screen/stage.ts` and `shaders.ts`. The sun, the orbits and the balls of the worlds are not pictures: `shaders.ts` draws them, with a map of the ground around each ball.

## The class

`class_full` and `class_empty` are the same room, once with all 24 children and once without anybody. The game cuts a child out of the first one and shows the second one there, so the two must match to the pixel. Where each child sits is in `SEATS`, in `../src/screen/art.ts`. New pictures of the class need new numbers there.

## Inputs
- Working (this picture): one line in `P`, in `pictures.py`
- Reference (every picture): `base/style.png`, and [look and mood](../../design/look-and-mood.md)

## Process
1. Write the line in `pictures.py`. Say what is near, in the middle and far away.
2. `./make.sh FAMILY MAX_CREDITS NAME`, for example `./make.sh offer 1.5 offer_mine`. **It costs credits**: 1.25 for a small picture, 2 for a big one, 1 for a depth map. It stops at the limit you give it, and at 400 for everything in `raw/` together. What is there already is never made or paid again.
3. Look at the picture. Then the same with `./make.sh depth 1.2 depth_offer_mine`.
4. A new room: `measure.py` finds the four numbers of its rim, and they go into `MEASURED` in `cut.py`.
5. Cut it. The Python inside Blender has everything that needs:

```bash
/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I game/art/cut.py
```

## Outputs
- `../public/art/`. The program names the files in `../src/screen/art.ts`

## Check
`npm test` in `game/` finds every picture that the page asks for, and it looks right in the browser.
