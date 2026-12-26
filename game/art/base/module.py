"""One room of the ship, true to scale, seen as the game sees it. blender -b -P module.py -- OUTDIR"""
import bpy, math, sys, random
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]
R = 14.43; W = R * math.sqrt(3); WALL = 0.85; HIGH = 4.0; DEEP = 5.6; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(name, col, rough=.5, metal=0., emit=None, power=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power
    return m
def worn(m, scale=1.6, much=.35, bump=.12): # panels are never one colour
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9
    nt.links.new(tc.outputs['Object'], n.inputs['Vector']); mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = much; c = b.inputs['Base Color'].default_value[:]
    mix.inputs['Color1'].default_value = c; nt.links.new(n.outputs['Color'], mix.inputs['Color2']); nt.links.new(mix.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal']); return m
HULL = worn(mat('hull', (.20, .21, .23), .55, .55)); WHITE = worn(mat('white', (.62, .62, .60), .5, .1)); DARK = worn(mat('dark', (.045, .05, .058), .6, .5)); FLOOR = worn(mat('floor', (.16, .17, .185), .45, .4), 3)
GRATE = worn(mat('grate', (.085, .09, .10), .5, .6), 6); FOIL = worn(mat('foil', (.75, .42, .10), .22, 1.), 7, .5, .9); LED = mat('led', (1, 1, 1), emit=(.75, .9, 1), power=9.); WARM = mat('warm', (1, .8, .5), emit=(1, .66, .32), power=7.); STEEL = worn(mat('steel', (.42, .43, .45), .3, .9))
def hexpts(r, z): return [Vector((r * math.cos(math.radians(60 * i + 30)), r * math.sin(math.radians(60 * i + 30)), z)) for i in range(6)]
def mesh(name, v, f, m, bevel=0.):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
def box(x, y, z, sx, sy, sz, m, a=0., bevel=.04, name='box'):
    v = [(sx * i / 2, sy * j / 2, sz * k / 2) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel); o.location = (x, y, z); o.rotation_euler[2] = a; return o
def tube(p, q, r, m):
    d = Vector(q) - Vector(p); bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=14, location=(Vector(p) + Vector(q)) / 2); o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(m)
    for f in o.data.polygons: f.use_smooth = True
    return o
def prism(r, z0, z1, m, bevel=.05): a, b = hexpts(r, z0), hexpts(r, z1); return mesh('prism', a + b, [tuple(range(5, -1, -1)), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], m, bevel)
# floor: a hall with a walkway all around and an island in the middle
prism(R - .05, -DEEP, -.02, HULL, .12); prism(R - WALL, -.02, .0, GRATE, 0); prism(R * .60, 0, .16, FLOOR, .06)
for i in range(6): # thin light line around the island
    a, b = hexpts(R * .615, .05)[i], hexpts(R * .615, .05)[(i + 1) % 6]; tube(a, b, .045, LED)
# walls with a door in the middle of each
for i in range(6):
    p, q = hexpts(R, 0)[i], hexpts(R, 0)[(i + 1) % 6]; mid = (p + q) / 2; d = (q - p).normalized(); n = mid.normalized(); ang = math.atan2(d.y, d.x); door = 3.2; c = mid - n * (WALL / 2)
    half = (R - door) / 2
    for s in (-1, 1):
        at = c + d * s * (door / 2 + half / 2 - .12); box(at.x, at.y, HIGH / 2, half - .24, WALL, HIGH, WHITE, ang, .07)
        for k in range(4): # inner panels with depth
            pp = c + d * s * (door / 2 + .75 + k * 1.3) - n * (WALL / 2 + .03); box(pp.x, pp.y, HIGH * .52, 1.15, .1, HIGH * .8, (WHITE, HULL, WHITE, STEEL)[(k + i) % 4], ang, .03)
        jamb = c + d * s * (door / 2 + .12); box(jamb.x, jamb.y, HIGH / 2, .34, WALL + .3, HIGH, DARK, ang, .05); l = c + d * s * (door / 2 - .03) - n * .2; box(l.x, l.y, 1.5, .06, .12, 2.6, WARM, ang, 0)
    box(c.x, c.y, HIGH - .35, door + .5, WALL + .3, .7, DARK, ang, .06)
    # top of the wall: seams, cables, a rail, lights
    for k in range(9): s = c + d * (-R / 2 + 1 + k * (R - 2) / 8); box(s.x, s.y, HIGH + .03, .07, WALL * .96, .06, DARK, ang, 0)
    tube(c + n * .18 - d * (R / 2 - .9) + Vector((0, 0, HIGH + .14)), c + n * .18 + d * (R / 2 - .9) + Vector((0, 0, HIGH + .14)), .1, STEEL); tube(c - n * .12 - d * (R / 2 - .9) + Vector((0, 0, HIGH + .10)), c - n * .12 + d * (R / 2 - .9) + Vector((0, 0, HIGH + .10)), .06, DARK)
    for k in (-.33, .3): s = c + d * R * k; box(s.x, s.y, HIGH + .2, 1.1, .5, .4, HULL, ang, .06)
    cor = p * ((R - WALL * .55) / R); tube((cor.x, cor.y, -.2), (cor.x, cor.y, HIGH + .32), .62, STEEL); tube((cor.x, cor.y, HIGH + .3), (cor.x, cor.y, HIGH + .42), .3, DARK)
    # the outer hull: plates, foil, pipes, a row of windows
    out = mid + n * .02
    for k in range(6):
        s = out + d * (-R / 2 + 1.35 + k * (R - 2.7) / 5); mm = (HULL, WHITE, HULL, FOIL, WHITE, HULL)[(k + i * 2) % 6]; box(s.x, s.y, -DEEP * .36, (R - 2.7) / 5 - .16, .14, DEEP * .52, mm, ang, .03)
        if (k + i) % 3: box(s.x + n.x * .1, s.y + n.y * .1, .9, .9, .08, .75, WARM, ang, .02); box(s.x + n.x * .06, s.y + n.y * .06, .9, 1.2, .08, 1.05, DARK, ang, .03)
    for z, rr in ((-DEEP * .72, .24), (-DEEP * .86, .16)): tube(out + n * .28 - d * (R / 2 - .5) + Vector((0, 0, z)), out + n * .28 + d * (R / 2 - .5) + Vector((0, 0, z)), rr, STEEL if rr > .2 else DARK)
# light of the room itself, and the sun
for i in range(6): p = hexpts(R * .72, HIGH - .3)[i]; l = bpy.data.lights.new('l', 'POINT'); l.energy = 260; l.color = (1, .86, .68); l.shadow_soft_size = .4; o = bpy.data.objects.new('l', l); o.location = p; sc.collection.objects.link(o)
s = bpy.data.lights.new('sun', 'SUN'); s.energy = 2.2; s.angle = .01; s.color = (1, .93, .84); o = bpy.data.objects.new('sun', s); o.rotation_euler = (math.radians(48), 0, math.radians(-128)); sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .075, .12, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
# the camera of the game: from the south, 50 degrees above the floor, no perspective
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W * 1024 / 700; co = bpy.data.objects.new('c', cam); e = math.radians(50); mid = Vector((0, 0, -.3)); co.location = mid + Vector((0, -math.cos(e), math.sin(e))) * 90; co.rotation_euler = (math.radians(40), 0, 0); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 1024; sc.view_settings.view_transform = 'AgX'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as x: print('cpu', x)
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT + '/module.png'; bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT + '/module.blend')
def px(v): # where a point of the module lies in the picture
    k = 700 / W; return (512 + v[0] * k, 512 - ((v[1] - mid.y) * math.sin(e) + (v[2] - mid.z) * math.cos(e)) * k)
print('RIM', [tuple(round(c, 1) for c in px(p)) for p in hexpts(R, HIGH)], 'FLOOR', [tuple(round(c, 1) for c in px(p)) for p in hexpts(R - WALL, 0)], 'FOOT', [tuple(round(c, 1) for c in px(p)) for p in hexpts(R, -DEEP)])
