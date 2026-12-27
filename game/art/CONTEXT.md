# Art - how the pictures of the game are made

One job: from a sentence to a picture that the game can load. What the pictures should look like is decided in [look and mood](../../design/look-and-mood.md).

## What is here

| File | What it is |
|---|---|
| `pictures.py` | Every picture of the game: what it shows, and the words it was asked for with. They ask for photographs, like stills from a serious space film, with people who look real. They name no film and no person |
| `base/module.py`, `module.png` | An empty hall of the ship at its true size, built in Blender: 25 metres wide, walls of 4 metres, six doors. Every hall is made over this picture, so all of them fit together |
| `base/crew.py` | The people who walk through the ship: six of them, in eight directions, walking and at work. Each is a real 3D figure, made with Higgsfield from a photograph of a whole person (`body_NAME` in `pictures.py`). Blender gives all of them one skeleton and one walk, and takes 128 pictures of each |
| `base/style.png` | One finished picture. It goes along with others, so that metal, light and brightness are the same in all of them |
| `font.py` | Draws the letters of the game: `every-sun.ttf` and `every-sun-bold.ttf` |
| `make.sh`, `gen.py` | Send the words to Higgsfield, through its add-on in Blender, with the account that is signed in there |
| `cut.py` | Cuts the pictures into what the game loads: `../public/art/`, about 80 files and 17 MB. It also makes `fine_*`: small pieces of ground and cloud that repeat without a seam, cut out of the land pictures and the maps, for a world that you see from near by |
| `measure.py`, `sheet.py` | Find the front edge of a hall, and put many pictures on one sheet to look at them |
| `raw/` | The pictures as they came, 500 MB. **Not in git.** They are also in the history of the Higgsfield account. `ledger.jsonl` in each folder says what each one cost. `raw/painted/` is the first set, which looked painted, and `raw/tests/` are pictures that were not taken: the game needs neither |

## How it gets deep

Every picture has a second one, its depth map: white is near, black is far. The game moves the near parts a little more than the far ones when the mouse moves, and lets lamps shine on what is near. The names of the depth maps end in `_d`. How the game draws all that is in `../src/screen/stage.ts`, `depth.ts` and `shaders.ts`. Suns, orbits, rocks, the black hole and the balls of the worlds are not pictures: `space.ts` and `space-shaders.ts` draw them, with a map of the ground around each ball. A hall has no depth map: its shader knows how deep the floor lies.

## The halls of the ship

Each kind of room has four pictures: as it is built, better, and the two versions of the last step. A better version is made from the picture of the one before it, so it is the same hall with other machines. `cut.py` bends each picture a little until its rim lies on one exact hexagon. That is why halls join without a gap, and why the game can turn one version into the next with a line of light. The game draws the people between the floor and the walls in front: `../src/screen/hull.ts` and `HALL` in `shaders.ts`. If a picture of a room changes, look again at the places of its people (`WAYS` in `../src/screen/walk.ts`) and at the line in its floor (`LINE` in `../src/screen/shape.ts`).

## The people of the ship

From a photograph to somebody who walks, in four steps:

1. `make.sh body` asks for a photograph of the whole person, from the front, arms a little away from the body.
2. Higgsfield makes a 3D figure from it: `tripo_h3_1_image_to_3d` for the five adults, 9 credits each, and `sam_3_3d` for the child, 1 credit. They lie in `raw/crew/NAME.glb`.
3. `raw/crew/walk.glb` is one of them with a skeleton and the walk "Casual Walk", from `3d_rigging`, 8 credits. One is enough: `base/crew.py` fits the same skeleton into everybody.
4. `blender -b --factory-startup -P base/crew.py -- NAME raw/crew/NAME.png` takes the pictures, in about three minutes. `cut.py crew` puts them on one sheet, adds the shadow at the feet, and dresses two of them in other colours, so that there are eight.

Who works in which room is in `WHO`, in `../src/screen/hull.ts`. People are drawn almost twice as big as they are (`TALL`), or nobody would see them. Beside whole houses they are a quarter smaller (`BESIDE`, in `../src/screen/walk.ts`).

## The class

`class_full` and `class_empty` are the same room, once with all 24 children and once without anybody. The game cuts a child out of the first one and shows the second one there, so the two must match to the pixel. Where each child sits is in `SEATS`, in `../src/screen/art.ts`. New pictures of the class need new numbers there.

## Inputs
- Working (this picture): one line in `P`, in `pictures.py`
- Reference (every picture): `base/style.png`, and [look and mood](../../design/look-and-mood.md)

## Process
1. Write the line in `pictures.py`. Say what is near, in the middle and far away.
2. `./make.sh FAMILY MAX_CREDITS NAME`, for example `./make.sh offer 1.5 offer_mine`. **It costs credits**: 1.25 for a small picture, 2 for a big one, 1 for a depth map. It stops at the limit you give it, and at 400 for everything in `raw/` together. What is there already is never made or paid again.
3. Look at the picture. Then the same with `./make.sh depth 1.2 depth_offer_mine`.
4. A new hall: `measure.py` finds where its front edge lies, and the number goes into `FRONT` in `cut.py`.
5. Cut it. The Python inside Blender has everything that needs:

```bash
/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I game/art/cut.py
```

## Outputs
- `../public/art/`. The program names the files in `../src/screen/art.ts`

## Check
`npm test` in `game/` finds every picture that the page asks for, and it looks right in the browser.
