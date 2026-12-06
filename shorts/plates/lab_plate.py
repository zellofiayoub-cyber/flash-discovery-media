# Realistic background plate (Blender Cycles) for the "real set + cartoon characters" test.
# Coordinates are given in the three.js convention (x right, y up, z toward camera) and converted to Blender (z up).
# usage: python3 lab_plate.py out.png [scale%] [samples]
import bpy, math, sys
from mathutils import Vector

OUT = sys.argv[1]; SCALE = int(sys.argv[2]) if len(sys.argv) > 2 else 100; SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 96
T = lambda x, y, z: (x, -z, y)
CAM = dict(pos=(0.35, 1.45, 2.9), look=(0.4, 1.12, -0.7), fov=42)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 8
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, SCALE
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = -0.45
sc.render.image_settings.file_format = 'PNG'

# ---------- materials ----------
def mat(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, trans=0.0, ior=1.45, emit=None, estr=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m, m.node_tree, b

def tiles(name, c1, c2, mortar, scale, rough=0.22, bump=0.25):
    m, nt, b = mat(name, rough=rough)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.0; br.squash_frequency = 1
    br.inputs['Color1'].default_value = (*c1, 1); br.inputs['Color2'].default_value = (*c2, 1); br.inputs['Mortar'].default_value = (*mortar, 1)
    br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = 0.015; br.inputs['Brick Width'].default_value = 0.5; br.inputs['Row Height'].default_value = 0.5
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 0.06
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
    L = nt.links
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], br.inputs['Vector'])
    L.new(br.outputs['Color'], mix.inputs['A']); L.new(nz.outputs['Color'], mix.inputs['B']); L.new(mix.outputs['Result'], b.inputs['Base Color'])
    L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def checker(name, c1, c2, scale):
    m, nt, b = mat(name, rough=0.18)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Color1'].default_value = (*c1, 1); ch.inputs['Color2'].default_value = (*c2, 1); ch.inputs['Scale'].default_value = 1
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 8; nz.inputs['Detail'].default_value = 8
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.12; rr.inputs['To Max'].default_value = 0.32
    L = nt.links
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], ch.inputs['Vector']); L.new(ch.outputs['Color'], b.inputs['Base Color'])
    L.new(nz.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs['Result'], b.inputs['Roughness'])
    return m

def wood(name, base=(0.42, 0.22, 0.09)):
    m, nt, b = mat(name, rough=0.32)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.3, 1, 1)
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.bands_direction = 'Y'; wv.inputs['Scale'].default_value = 9; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 4
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (base[0] * 0.55, base[1] * 0.55, base[2] * 0.55, 1); cr.color_ramp.elements[1].color = (*base, 1)
    L = nt.links
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], wv.inputs['Vector']); L.new(wv.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m

def plaster(name, c):
    m, nt, b = mat(name, base=c, rough=0.85)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 25; nz.inputs['Detail'].default_value = 10
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.08
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

M = {
    'floor': checker('floor', (0.90, 0.88, 0.80), (0.12, 0.50, 0.44), 1.6),
    'wall': plaster('wall', (0.55, 0.80, 0.72)),
    'wtile': tiles('wtile', (0.95, 0.95, 0.93), (0.92, 0.93, 0.92), (0.6, 0.62, 0.6), 6.5),
    'trim': mat('trim', (0.10, 0.45, 0.40), 0.35)[0],
    'ceil': mat('ceil', (0.95, 0.95, 0.93), 0.9)[0],
    'wood': wood('wood', (0.36, 0.15, 0.05)),
    'cab': mat('cab', (0.16, 0.42, 0.62), 0.3)[0],
    'steel': mat('steel', (0.85, 0.86, 0.88), 0.22, 1.0)[0],
    'glass': mat('glass', (0.95, 0.98, 1.0), 0.02, 0, 1.0, 1.5)[0],
    'blood': mat('blood', (0.42, 0.01, 0.03), 0.08, 0, 0.35, 1.35)[0],
    'plasma': mat('plasma', (0.92, 0.70, 0.22), 0.08, 0, 0.55, 1.35)[0],
    'rubber': mat('rubber', (0.05, 0.05, 0.06), 0.6)[0],
    'label': mat('label', (0.95, 0.92, 0.84), 0.7)[0],
    'frame': mat('frame', (0.96, 0.96, 0.95), 0.4)[0],
    'enamel': mat('enamel', (0.95, 0.95, 0.92), 0.18)[0],
    'brass': mat('brass', (0.85, 0.62, 0.25), 0.25, 1.0)[0],
    'red': mat('red', (0.62, 0.04, 0.05), 0.35)[0],
    'paper': mat('paper', (0.96, 0.95, 0.90), 0.8)[0],
    'sky': mat('sky', (0, 0, 0), 1, emit=(0.80, 0.90, 1.0), estr=6.0)[0],
}

def box(name, x0, x1, y0, y1, z0, z1, m, bevel=0.01):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.name = name
    o.location = T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.scale = (x1 - x0, z1 - z0, y1 - y0)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3
    o.data.materials.append(M[m] if isinstance(m, str) else m)
    return o

def cyl(name, x, y0, z, r, h, m, verts=40):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=T(x, y0 + h / 2, z))
    o = bpy.context.object; o.name = name; o.data.materials.append(M[m]); bpy.ops.object.shade_smooth(); return o

def bottle(x, z, liquid='blood', fill=0.75, h=0.24, base=0.9):
    r = h * 0.2
    prof = [(0.0, 0), (r, 0), (r * 1.02, h * 0.05), (r, h * 0.66), (r * 0.45, h * 0.82), (r * 0.38, h * 0.9), (r * 0.40, h * 0.92), (0.0, h * 0.92)]
    me = bpy.data.meshes.new('bot'); seg = 40; vs = []; fs = []
    for i, (pr, py) in enumerate(prof):
        for k in range(seg):
            a = 2 * math.pi * k / seg; vs.append((x + pr * math.cos(a), -(z + pr * math.sin(a)), base + py))
    for i in range(len(prof) - 1):
        for k in range(seg):
            a, b2 = i * seg + k, i * seg + (k + 1) % seg; fs.append((a, b2, b2 + seg, a + seg))
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new('bottle', me); bpy.context.collection.objects.link(o)
    o.data.materials.append(M['glass']); [setattr(p, 'use_smooth', True) for p in me.polygons]
    so = o.modifiers.new('sol', 'SOLIDIFY'); so.thickness = 0.003
    cyl('liq', x, base + 0.004, z, r * 0.9, h * 0.66 * fill, liquid)
    cyl('stopper', x, base + h * 0.9, z, r * 0.45, h * 0.1, 'rubber')
    lb = cyl('label', x, base + h * 0.24, z, r * 1.015, h * 0.24, 'label'); return o

# ---------- room (x -3.5..3.5, z -3..4, h 3.2) ----------
box('floor', -3.5, 3.5, -0.02, 0, -3.0, 4.0, 'floor', 0)
box('ceil', -3.5, 3.5, 3.2, 3.25, -3.0, 4.0, 'ceil', 0)
box('back_low', -3.5, 3.5, 0, 1.15, -3.06, -3.0, 'wtile', 0)
box('back_up', -3.5, 3.5, 1.15, 3.2, -3.06, -3.0, 'wall', 0)
box('trim', -3.5, 3.5, 1.12, 1.18, -3.0, -2.97, 'trim', 0.005)
box('right_wall', 3.5, 3.56, 0, 3.2, -3.0, 4.0, 'wall', 0)
# left wall with two tall windows (openings), sky beyond
for (z0, z1) in ((-3.0, -2.2), (-1.0, -0.6), (0.6, 4.0)): box('lw', -3.56, -3.5, 0, 3.2, z0, z1, 'wall', 0)
for (z0, z1) in ((-2.2, -1.0), (-0.6, 0.6)):
    box('lw_low', -3.56, -3.5, 0, 0.95, z0, z1, 'wall', 0); box('lw_up', -3.56, -3.5, 2.75, 3.2, z0, z1, 'wall', 0)
    for zz in (z0, (z0 + z1) / 2, z1): box('mull', -3.55, -3.49, 0.95, 2.75, zz - 0.03, zz + 0.03, 'frame', 0.004)
    for yy in (0.95, 1.85, 2.75): box('tr', -3.55, -3.49, yy - 0.03, yy + 0.03, z0, z1, 'frame', 0.004)
    box('sill', -3.6, -3.38, 0.92, 0.96, z0 - 0.05, z1 + 0.05, 'frame', 0.006)
box('skyplane', -9.0, -8.9, -3, 8, -12, 12, 'sky', 0)
box('lw_tile', -3.5, -3.47, 0, 0.92, -3.0, 4.0, 'wtile', 0)
box('rw_tile', 3.47, 3.5, 0, 1.15, -3.0, 4.0, 'wtile', 0)
# ceiling lamps
for (x, z) in ((-1.2, -0.8), (1.4, -0.8), (0.2, 1.6)):
    cyl('lampshade', x, 2.95, z, 0.28, 0.08, 'enamel'); cyl('rod', x, 3.03, z, 0.01, 0.2, 'steel', 8)
    bpy.ops.object.light_add(type='AREA', location=T(x, 2.9, z)); l = bpy.context.object; l.data.size = 0.5; l.data.energy = 90; l.data.color = (1.0, 0.95, 0.86)
# ---------- bench (top y 0.9) ----------
box('benchtop', -1.25, 1.25, 0.86, 0.9, -0.48, 0.48, 'wood', 0.006)
box('benchcab', -1.18, 1.18, 0.0, 0.86, -0.42, 0.42, 'cab', 0.01)
for i in range(4):
    x0 = -1.15 + i * 0.58
    box('drawer', x0 + 0.02, x0 + 0.55, 0.62, 0.82, 0.42, 0.44, 'cab', 0.008)
    box('pull', x0 + 0.22, x0 + 0.35, 0.71, 0.73, 0.44, 0.46, 'brass', 0.004)
    box('door', x0 + 0.02, x0 + 0.55, 0.08, 0.58, 0.42, 0.44, 'cab', 0.008)
    cyl('knob', x0 + 0.47, 0.5, 0.45, 0.015, 0.02, 'brass', 16).rotation_euler = (math.pi / 2, 0, 0)
box('kick', -1.18, 1.18, 0.0, 0.07, 0.38, 0.43, 'trim', 0.004)
for i, x in enumerate((-0.08, 0.06)): bottle(x, 0.3, 'blood' if i % 3 else 'plasma', 0.6 + 0.1 * (i % 3))
for i, x in enumerate((0.76, 0.9)): bottle(x, 0.3, 'plasma' if i % 2 else 'blood', 0.7)
# notebook + pencil on the bench
box('notebook', 0.2, 0.5, 0.9, 0.915, 0.05, 0.28, 'red', 0.004); box('pages', 0.21, 0.49, 0.9, 0.912, 0.055, 0.275, 'paper', 0.002)
# ---------- back wall furniture ----------
# glass-front refrigerator (x -2.6..-1.6)
box('fridge', -2.75, -1.75, 0, 1.95, -2.95, -2.35, 'enamel', 0.04)
box('fridge_in', -2.62, -1.88, 0.25, 1.8, -2.36, -2.33, 'frame', 0.0)
for k in range(4):
    box('shelf', -2.6, -1.9, 0.42 + k * 0.36, 0.43 + k * 0.36, -2.75, -2.38, 'steel', 0.002)
    for i in range(4): bottle(-2.5 + i * 0.16, -2.5, 'plasma' if k == 3 else 'blood', 0.75, 0.2, 0.43 + k * 0.36)
box('fridge_glass', -2.64, -1.86, 0.24, 1.82, -2.33, -2.32, 'glass', 0.0)
box('handle', -1.95, -1.91, 0.8, 1.3, -2.32, -2.28, 'steel', 0.008)
bpy.ops.object.light_add(type='AREA', location=T(-2.25, 1.85, -2.6)); l = bpy.context.object; l.data.size = 0.6; l.data.energy = 25; l.rotation_euler = (0, 0, 0)
# sterilizer on a steel stand (x 1.9)
box('stand', 1.55, 2.35, 0.84, 0.88, -2.85, -2.35, 'steel', 0.004)
for (x, z) in ((1.6, -2.8), (2.3, -2.8), (1.6, -2.4), (2.3, -2.4)): cyl('leg', x, 0, z, 0.018, 0.84, 'steel', 12)
st = cyl('sterilizer', 1.95, 0.88, -2.6, 0.24, 0.62, 'steel', 48); st.rotation_euler = (0, math.pi / 2, 0); st.location = T(1.95, 1.12, -2.6)
dial = cyl('dial', 1.95, 1.38, -2.6, 0.07, 0.03, 'enamel', 32)
# wall shelf with bottles + rack of test tubes
box('wallshelf', -0.9, 1.1, 1.78, 1.81, -2.98, -2.72, 'wood', 0.004)
for i in range(11): bottle(-0.8 + i * 0.18, -2.85, ['blood', 'plasma', 'blood'][i % 3], 0.5 + 0.15 * (i % 3), 0.2, 1.81)
box('wallshelf2', -0.9, 1.1, 2.28, 2.31, -2.98, -2.72, 'wood', 0.004)
for i in range(6): box('book', -0.8 + i * 0.09, -0.73 + i * 0.09, 2.31, 2.56, -2.95, -2.75, ['red', 'trim', 'cab', 'red', 'wood', 'trim'][i], 0.004)
# a framed chart on the back wall
box('chart_f', 2.6, 3.3, 1.5, 2.5, -2.99, -2.96, 'wood', 0.006); box('chart', 2.65, 3.25, 1.55, 2.45, -2.96, -2.95, 'paper', 0)
# stool
cyl('stool', 1.7, 0.6, 0.0, 0.18, 0.04, 'red'); cyl('stoolleg', 1.7, 0.0, 0.0, 0.02, 0.6, 'steel', 12)

# ---------- light: sun through the left windows + sky ----------
w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.75, 0.86, 1.0, 1); bg.inputs['Strength'].default_value = 0.4
bpy.ops.object.light_add(type='SUN', location=(0, 0, 10)); sun = bpy.context.object; sun.data.energy = 4.0; sun.data.angle = math.radians(2)
d = Vector(T(1.0, -0.75, -0.35)).normalized(); sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
for (z0, z1) in ((-2.2, -1.0), (-0.6, 0.6)):
    bpy.ops.object.light_add(type='AREA', location=T(-3.3, 1.85, (z0 + z1) / 2)); l = bpy.context.object; l.data.shape = 'RECTANGLE'; l.data.size = 1.1; l.data.size_y = 1.7
    l.data.energy = 220; l.data.color = (0.86, 0.92, 1.0); l.rotation_euler = (math.radians(90), 0, math.radians(-90))
# soft front fill from behind the camera
bpy.ops.object.light_add(type='AREA', location=T(0.6, 2.2, 3.6)); l = bpy.context.object; l.data.size = 2.0; l.data.energy = 70; l.data.color = (1.0, 0.96, 0.9)
l.rotation_euler = (Vector(T(0.5, 1.0, -0.7)) - Vector(T(0.6, 2.2, 3.6))).to_track_quat('-Z', 'Y').to_euler()

# ---------- camera ----------
cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(CAM['fov'])
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
co.location = T(*CAM['pos']); co.rotation_euler = (Vector(T(*CAM['look'])) - Vector(T(*CAM['pos']))).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('done', OUT)
