"""The people who walk through the ship: six of them, in 8 directions, 8 steps and 4 moments of work, on one sheet of 32 x 18 cells.
   blender -b --factory-startup -P crew.py -- OUT.png [CELL]"""
import bpy, math, sys
from mathutils import Matrix, Vector
args = sys.argv[sys.argv.index('--') + 1:]; OUT, CELL = args[0], int(args[1]) if len(args) > 1 else 64
COLS, ROWS, SPAN = 32, 18, 2.6 # a cell shows so many metres
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(name, col, rough=.75):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12); ball = bpy.context.object.data; [setattr(f, 'use_smooth', True) for f in ball.polygons]; bpy.data.objects.remove(bpy.context.object)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=1, depth=2); rod = bpy.context.object.data; [setattr(f, 'use_smooth', True) for f in rod.polygons]; bpy.data.objects.remove(bpy.context.object)
made = {}
def part(mesh, m, M):
    if (mesh.name, m.name) not in made: c = mesh.copy(); c.materials.clear(); c.materials.append(m); made[(mesh.name, m.name)] = c
    o = bpy.data.objects.new('p', made[(mesh.name, m.name)]); o.matrix_world = M; sc.collection.objects.link(o)
def blob(at, s, m, W): part(ball, m, W @ Matrix.Translation(at) @ Matrix.Diagonal((*s, 1)))
def limb(p, q, r, m, W):
    d = q - p; part(rod, m, W @ Matrix.Translation((p + q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((r, r, d.length / 2, 1)))
    for e in (p, q): blob(e, (r, r, r), m, W)
# skin, hair, top, legs, extra (a vest, a coat, a stripe), height
WHO = [((.42, .24, .15), (.03, .02, .02), (.50, .24, .05), (.45, .21, .045), (.75, .72, .62), 1.80), ((.72, .48, .36), (.30, .12, .05), (.05, .13, .22), (.05, .12, .20), (.80, .33, .04), 1.72),
       ((.24, .13, .08), (.02, .02, .02), (.74, .75, .74), (.10, .12, .15), (.05, .35, .42), 1.76), ((.66, .43, .30), (.05, .04, .03), (.10, .22, .10), (.13, .10, .07), (.55, .42, .22), 1.68),
       ((.55, .34, .22), (.45, .44, .42), (.30, .05, .05), (.08, .08, .10), (.20, .20, .22), 1.70), ((.70, .47, .35), (.33, .20, .08), (.75, .50, .06), (.10, .16, .30), (.75, .12, .10), 1.18)]
MATS = [[mat(f'{i}{n}', w[k], r) for k, n, r in ((0, 'skin', .55), (1, 'hair', .6), (2, 'top', .85), (3, 'legs', .9), (4, 'extra', .8))] + [mat(f'{i}boot', (.03, .028, .025), .6)] for i, w in enumerate(WHO)]
def person(i, turn, step, work, W0):
    skin, hair, top, legs, extra, boot = MATS[i]; h = WHO[i][5] / 1.8; kid = h < .8; W = W0 @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Diagonal((h, h, h, 1)); V = Vector # it looks along +Y
    a = step / 8 * math.tau; bob = 0 if work else abs(math.sin(a)) * .035; hip, sh = .92 + bob, 1.42 + bob
    for s in (-1, 1): # legs
        p = 0 if work else math.sin(a) * s; lift = 0 if work else max(0, math.cos(a) * s); foot = V((s * .10, p * .27, .06 + lift * .13)); knee = V((s * .10, p * .13 + .07 + lift * .10, .49 + lift * .05))
        limb(V((s * .10, 0, hip)), knee, .088, legs, W); limb(knee, foot + V((0, -.02, .04)), .066, legs, W); blob(foot + V((0, .06, 0)), (.065, .14, .06), boot, W)
        q = -p; up = V((s * .235, 0, sh)) # arms swing against the legs
        if work: t = step / 4 * math.tau + (s > 0) * 2.2; el = V((s * .27, .14, 1.16)); hand = V((s * .15 + .05 * math.cos(t), .42 + .06 * math.sin(t), 1.12 + .07 * math.cos(t)))
        else: el = V((s * .285, q * .13 - .03, 1.14 + bob)); hand = V((s * .27, q * .30 + .05, .93 + bob + abs(q) * .06))
        limb(up, el, .062, top, W); limb(el, hand, .05, top, W); blob(hand, (.05, .05, .055), skin, W)
    blob(V((0, 0, hip + .03)), (.185, .13, .15), legs, W); blob(V((0, .005, 1.22 + bob)), (.205, .135, .29), top, W); blob(V((0, 0, sh - .02)), (.245, .115, .10), top, W); limb(V((0, 0, sh)), V((0, .01, 1.56 + bob)), .055, skin, W)
    if i == 2: blob(V((0, -.01, 1.02 + bob)), (.225, .16, .34), top, W) # a white coat
    if i in (0, 1): blob(V((0, .02, 1.27 + bob)), (.215, .142, .10), extra, W) # a bright band around the chest
    if i == 3: blob(V((0, -.16, 1.24 + bob)), (.15, .09, .21), extra, W) # a pack on the back
    if i == 5: blob(V((0, -.15, 1.22 + bob)), (.15, .10, .19), extra, W)
    k = 1.32 if kid else 1.; blob(V((0, .015, 1.69 + bob)), (.10 * k, .115 * k, .125 * k), skin, W); blob(V((0, -.018, 1.73 + bob)), (.112 * k, .122 * k, .115 * k), hair, W)
    if i == 1: blob(V((0, -.13, 1.66 + bob)), (.06, .07, .10), hair, W)
e = math.radians(50); right, up, back = Vector((1, 0, 0)), Vector((0, math.sin(e), math.cos(e))), Vector((0, -math.cos(e), math.sin(e)))
for n in range(COLS * ROWS): # one person after the other: 12 pictures for each direction, 8 directions, 6 people
    f, d, i = n % 12, n // 12 % 8, n // 96
    if i > 5: break
    at = right * ((n % COLS - COLS / 2 + .5) * SPAN) + up * ((ROWS / 2 - n // COLS - .5) * SPAN - .62); person(i, -d * math.pi / 4, f if f < 8 else f - 8, f > 7, Matrix.Translation(at))
for kind, en, col, rot in (('SUN', 2.6, (1, .88, .72), (38, 0, -40)), ('SUN', .9, (.6, .75, 1), (60, 0, 150))):
    l = bpy.data.lights.new('l', kind); l.energy = en; l.color = col; l.angle = .3; o = bpy.data.objects.new('l', l); o.rotation_euler = [math.radians(x) for x in rot]; sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .30, .26, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = COLS * SPAN; cam.clip_end = 900; co = bpy.data.objects.new('c', cam); co.location = back * 300; co.rotation_euler = (math.radians(40), 0, 0); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = COLS * CELL, ROWS * CELL; sc.view_settings.view_transform = 'AgX'; sc.render.filter_size = 1.0
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
