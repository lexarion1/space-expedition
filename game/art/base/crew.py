"""The people who walk through the ship: six of them, in 8 directions, 12 steps and 4 moments of work, on one sheet.
   Each is a real 3D figure, made with Higgsfield from a photograph (body_NAME in ../pictures.py). They lie in ../raw/crew/NAME.glb, and walk.glb has one skeleton with a walk. Everybody gets that skeleton here.
   blender -b --factory-startup -P crew.py -- NAME OUT.png [CELL] [few]     one person: 128 cells in 32 x 4. cut.py joins them"""
import bpy, math, os, sys
from mathutils import Matrix, Vector
args = sys.argv[sys.argv.index('--') + 1:]; NAME, OUT, CELL, FEW = args[0], args[1], int(args[2]) if len(args) > 2 else 128, len(args) > 3
RAW = os.environ.get('CREW') or os.path.dirname(os.path.abspath(__file__)) + '/../raw/crew'
SPAN, DROP, STEPS = 1.76, .56, 12 # a cell shows so many metres, and the feet stand so far below its middle
TALL = {'mechanic': 1.74, 'pilot': 1.70, 'science': 1.78, 'garden': 1.77, 'cook': 1.80, 'child': 1.27}
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; V = Vector
def bring(path):
    old = set(sc.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in sc.objects if o not in old]
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
new = bring(RAW + '/walk.glb'); rig = next(o for o in new if o.type == 'ARMATURE'); walk = bpy.data.actions[0]
for o in new:
    if o is not rig: bpy.data.objects.remove(o)
rig.animation_data.action = None
for b in rig.pose.bones: b.matrix_basis = Matrix()
# the person: whole, upright, at the height of the skeleton, looking along -Y as it does
body = max((o for o in bring(f'{RAW}/{NAME}.glb') if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); m = body.matrix_world.copy(); body.parent = None; body.data.transform(m); body.matrix_world = Matrix()
def box(): c = [v.co for v in body.data.vertices]; return V([min(p[i] for p in c) for i in range(3)]), V([max(p[i] for p in c) for i in range(3)])
lo, hi = box()
if hi.y - lo.y > (hi.x - lo.x) * 1.3: body.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z')); lo, hi = box() # it looked along +X
high = max((rig.matrix_world @ b.tail_local).z for b in rig.data.bones); k = high / (hi.z - lo.z)
body.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(V((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))); lo, hi = box()
active(body); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0008); bpy.ops.object.mode_set(mode='OBJECT')
# the arms of the skeleton go where the hands of this person are
co = [v.co.copy() for v in body.data.vertices]; W = rig.matrix_world; back = W.inverted()
active(rig); bpy.ops.object.mode_set(mode='EDIT'); eb = rig.data.edit_bones
mid = sum(((W @ eb[n].head).y for n in ('LeftUpLeg', 'RightUpLeg', 'Spine')), 0) / 3; ch = [p for p in co if .95 < p.z < 1.35 and abs(p.x) < .12]; off = V((0, sum(p.y for p in ch) / len(ch) - mid, 0))
for b in eb:
    if not b.use_connect: b.head = back @ (W @ b.head + off)
    b.tail = back @ (W @ b.tail + off)
for side in ('Left', 'Right'):
    s = 1 if (W @ eb[side + 'Hand'].head).x > 0 else -1; tip = [p for p in co if p.x * s > max(q.x * s for q in co) - .07]; tip = sum(tip, V()) / len(tip); a = W @ eb[side + 'Arm'].head; h = W @ eb[side + 'Hand'].tail
    q = (h - a).rotation_difference(tip - a); f = (tip - a).length / (h - a).length; T = Matrix.Translation(a) @ q.to_matrix().to_4x4() @ Matrix.Scale(f, 4) @ Matrix.Translation(-a)
    chain = [eb[side + n] for n in ('Arm', 'ForeArm', 'Hand')] + [b for b in eb if b.name.startswith(side + 'Hand') and b.name != side + 'Hand']; pts = [(b, T @ W @ b.head, T @ W @ b.tail) for b in chain]
    for b, p, t in pts: b.use_connect = False; b.head, b.tail = back @ p, back @ t
    for n, n2 in (('UpLeg', 'Leg'), ('Leg', 'Foot')): # knees and ankles into the middle of the leg
        b = eb[side + n2]; z = (W @ b.head).z; x = (W @ b.head).x; near = [p for p in co if abs(p.z - z) < .03 and p.x * x > .02]
        if near: c = V(((min(p.x for p in near) + max(p.x for p in near)) / 2, (min(p.y for p in near) + max(p.y for p in near)) / 2 + (.02 if n2 == 'Foot' else 0), z)); eb[side + n].tail = back @ c; b.head = back @ c
bpy.ops.object.mode_set(mode='OBJECT')
active(body); rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
bare = sum(1 for v in body.data.vertices if not v.groups); print('@@', NAME, len(body.data.vertices), 'points,', bare, 'without a bone')
for mt in body.data.materials: # cloth and skin, never metal
    b = next(n for n in mt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for key, v in (('Metallic', 0), ('Roughness', .85), ('Specular IOR Level', .2)):
        for l in list(b.inputs[key].links): mt.node_tree.links.remove(l)
        b.inputs[key].default_value = v
bpy.context.view_layer.objects.active = body; bpy.ops.object.shade_smooth()
# one whole cycle of the walk: from one step of the left foot to its next
rig.animation_data.action = walk; f0, f1 = map(int, walk.frame_range); ahead = []
if walk.slots and not rig.animation_data.action_slot: rig.animation_data.action_slot = walk.slots[0]
for f in range(f0, f1 + 1): sc.frame_set(f); P = rig.pose.bones; ahead.append((P['LeftFoot'].head - P['RightFoot'].head).y)
tops = [i for i in range(2, len(ahead) - 2) if ahead[i] == max(ahead[max(0, i - 6):i + 7])]; A, B = tops[0], tops[1]; print('@@ steps at', tops, 'one cycle carries', round(2 * (max(ahead) - min(ahead)) / 2 * TALL[NAME] / high, 2), 'm')
root = bpy.data.objects.new('root', None); sc.collection.objects.link(root); rig.parent = root; root.scale = [TALL[NAME] / high] * 3
aim = {}
for side in ('Left', 'Right'): e = bpy.data.objects.new(side, None); sc.collection.objects.link(e); e.parent = rig; c = rig.pose.bones[side + 'ForeArm'].constraints.new('IK'); c.target = e; c.chain_count = 2; c.influence = 0; aim[side] = (e, c, 1 if rig.data.bones[side + 'Hand'].head_local.x > 0 else -1)
def pose(step, work):
    for e, c, s in aim.values(): c.influence = 1. if work else 0.
    if not work: rig.animation_data.action = walk; f = A + (B - A) * step / STEPS; sc.frame_set(int(f), subframe=f % 1); return
    rig.animation_data.action = None
    for b in rig.pose.bones: b.matrix_basis = Matrix()
    P = rig.pose.bones; t = step / 4 * math.tau; up = rig.matrix_world.to_3x3()
    for n, deg, ax in [('Spine02', 9, 'X'), ('Spine01', 5, 'X'), ('neck', 10, 'X')] + [(x + 'ForeArm', 35, 'X') for x in aim]:
        b = P[n]; bpy.context.view_layer.update(); M = b.matrix.copy(); at = M.translation.copy(); b.matrix = Matrix.Translation(at) @ Matrix.Rotation(math.radians(deg if n[-3:] != 'Arm' else -deg), 4, ax) @ Matrix.Translation(-at) @ M
    for e, c, s in aim.values(): q = t + (s > 0) * 2.2; e.location = V((s * (.15 + .05 * math.cos(q)), -.33 - .05 * math.sin(q), 1.06 + .07 * math.cos(q)))
    bpy.context.view_layer.update()
for kind, en, col, rot in (('SUN', 3.4, (1, .93, .84), (28, 0, -35)), ('SUN', 1.1, (.72, .84, 1), (55, 0, 150))):
    l = bpy.data.lights.new('l', kind); l.energy = en; l.color = col; l.angle = .5; o = bpy.data.objects.new('l', l); o.rotation_euler = [math.radians(x) for x in rot]; sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .60, .58, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
e = math.radians(50); up, away = V((0, math.sin(e), math.cos(e))), V((0, -math.cos(e), math.sin(e))); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = SPAN; co_ = bpy.data.objects.new('c', cam); co_.location = up * DROP + away * 20; co_.rotation_euler = (math.radians(40), 0, 0); sc.collection.objects.link(co_); sc.camera = co_
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.max_bounces = 3; sc.cycles.use_denoising = False; sc.render.use_persistent_data = True; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = CELL; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
sc.view_settings.view_transform = 'Standard'; sc.render.filter_size = 1.1; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
import numpy as np
sheet = np.zeros((4 * CELL, 32 * CELL, 4), np.float32); ALL = STEPS + 4; tmp = OUT + '.cell.png'
for d in range(8): # 0 looks away from us, and then it turns to its left, as hull.ts counts
    if FEW and d % 2: continue
    root.rotation_euler = (0, 0, math.pi + d * -math.pi / 4)
    for f in range(ALL):
        if FEW and f % 3: continue
        n = d * ALL + f; pose(f if f < STEPS else f - STEPS, f >= STEPS); sc.render.filepath = tmp; bpy.ops.render.render(write_still=True)
        i = bpy.data.images.load(tmp); a = np.empty(CELL * CELL * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); r, c = n // 32, n % 32; sheet[(3 - r) * CELL:(4 - r) * CELL, c * CELL:(c + 1) * CELL] = a.reshape(CELL, CELL, 4)
os.remove(tmp); i = bpy.data.images.new('s', 32 * CELL, 4 * CELL, alpha=True); i.pixels.foreach_set(sheet.ravel()); i.filepath_raw = OUT; i.file_format = 'PNG'; i.save(); print('@@ done')
