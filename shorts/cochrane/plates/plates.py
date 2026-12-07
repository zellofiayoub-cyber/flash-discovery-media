# EP07 Josephine Cochrane - Blender Cycles background plates (owner 12-07 pipeline; template shorts/plates/lab_plate.py).
# Coordinates in three.js convention (x right, y up, z toward camera), converted with T(x,y,z) = (x,-z,y).
# usage: python3 plates.py <plate id> <out.png> [scale%] [samples]       plate ids: see CAMS
#        python3 plates.py --holdouts <out.json>   (writes the holdout boxes/cylinders + cameras for the character layer)
import bpy, math, sys, json
from mathutils import Vector

T = lambda x, y, z: (x, -z, y)
# camera per plate (three.js coords): pos, look, vertical fov (deg); loc = which set to build
CAMS = {
    'A1': dict(loc='kitchen', pos=(0.55, 1.62, 2.7), look=(0.05, 1.18, -2.0), fov=56),      # kitchen wide (table + sink)
    'A2': dict(loc='kitchen', pos=(0.72, 1.45, 0.19), look=(-0.75, 1.18, -1.95), fov=50),     # MCU at the sink
    'A3': dict(loc='kitchen', pos=(-0.7, 1.32, -2.2), look=(-0.75, 0.78, -2.7), fov=42),    # insert: chipped plate in the sink
    'B1': dict(loc='shed', pos=(0.5, 1.6, 3.2), look=(0.0, 1.0, -0.8), fov=52),                # shed wide
    'B2': dict(loc='shed', pos=(0.05, 1.5, 2.6), look=(0.0, 1.12, -0.6), fov=52),             # two-shot over the machine
    'B3': dict(loc='shed', pos=(0.12, 1.95, 0.05), look=(0.0, 0.82, -0.62), fov=44),           # insert: into the machine
    'C1': dict(loc='patent', pos=(0.05, 1.62, 0.6), look=(0.02, 0.77, -0.06), fov=44),         # insert: the patent on a desk
    'H1': dict(loc='hotel', pos=(1.3, 1.75, 4.3), look=(0.4, 1.1, -1.6), fov=54),              # hotel kitchen wide
    'D1': dict(loc='fair', pos=(0.7, 1.75, 3.9), look=(0.0, 1.45, -1.6), fov=56),               # World's Fair hall wide
    'D2': dict(loc='fair', pos=(-0.15, 1.55, 0.95), look=(-0.45, 1.3, -1.3), fov=50),          # MCU at the stand
    'E1': dict(loc='modern', pos=(0.45, 1.45, 1.5), look=(-0.2, 0.95, -2.2), fov=56),            # modern kitchen
}
HOLD = {}   # loc -> list of holdouts (three.js coords) for the character layer
LOC = None

def hold(kind, **k):
    HOLD.setdefault(LOC, []).append(dict(kind=kind, **k))

# ---------------------------------------------------------------- scene + materials
def reset(samples, scale):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 8
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, scale
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = -0.45
    sc.render.image_settings.file_format = 'PNG'
    return sc

def mat(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, trans=0.0, ior=1.45, emit=None, estr=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m, m.node_tree, b

def M_(name, *a, **k): return mat(name, *a, **k)[0]

WALLB = (math.pi / 2, 0, 0); WALLS = (0, math.pi / 2, 0)
def tiles(name, c1, c2, mortar, scale, rough=0.22, bump=0.25, w=0.5, h=0.5, rot=None):
    m, nt, b = mat(name, rough=rough)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    if rot: mp.inputs['Rotation'].default_value = rot
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.5 if w != h else 0.0; br.squash_frequency = 1
    br.inputs['Color1'].default_value = (*c1, 1); br.inputs['Color2'].default_value = (*c2, 1); br.inputs['Mortar'].default_value = (*mortar, 1)
    br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = 0.015; br.inputs['Brick Width'].default_value = w; br.inputs['Row Height'].default_value = h
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 0.06
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
    L = nt.links
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], br.inputs['Vector'])
    L.new(br.outputs['Color'], mix.inputs['A']); L.new(nz.outputs['Color'], mix.inputs['B']); L.new(mix.outputs['Result'], b.inputs['Base Color'])
    L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def checker(name, c1, c2, scale, rough=0.18):
    m, nt, b = mat(name, rough=rough)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    ch = nt.nodes.new('ShaderNodeTexChecker'); ch.inputs['Color1'].default_value = (*c1, 1); ch.inputs['Color2'].default_value = (*c2, 1); ch.inputs['Scale'].default_value = 1
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], ch.inputs['Vector']); nt.links.new(ch.outputs['Color'], b.inputs['Base Color'])
    return m

def wood(name, base=(0.42, 0.22, 0.09), rough=0.36, scale=9, planks=0.0, rot=None):
    m, nt, b = mat(name, rough=rough)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.3, 1, 1)
    mp2 = nt.nodes.new('ShaderNodeMapping')
    if rot: mp2.inputs['Rotation'].default_value = rot; mp.inputs['Rotation'].default_value = rot
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.bands_direction = 'Y'; wv.inputs['Scale'].default_value = scale; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 4
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (base[0] * 0.62, base[1] * 0.62, base[2] * 0.62, 1); cr.color_ramp.elements[1].color = (*base, 1)
    L = nt.links
    L.new(tc.outputs['Object'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], wv.inputs['Vector']); L.new(wv.outputs['Fac'], cr.inputs['Fac'])
    if planks:  # plank seams: brick texture multiplied over the grain
        br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = planks; br.inputs['Mortar Size'].default_value = 0.008
        br.inputs['Brick Width'].default_value = 1.6; br.inputs['Row Height'].default_value = 0.18
        br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (0.9, 0.9, 0.9, 1); br.inputs['Mortar'].default_value = (0.25, 0.2, 0.15, 1)
        L.new(tc.outputs['Object'], mp2.inputs['Vector']); L.new(mp2.outputs['Vector'], br.inputs['Vector'])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
        L.new(cr.outputs['Color'], mix.inputs['A']); L.new(br.outputs['Color'], mix.inputs['B']); L.new(mix.outputs['Result'], b.inputs['Base Color'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.3; L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    else:
        L.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m

def plaster(name, c, rough=0.85):
    m, nt, b = mat(name, base=c, rough=rough)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 25; nz.inputs['Detail'].default_value = 10
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.08
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def stripes(name, c1, c2, scale=14):
    """striped wallpaper (vertical stripes) with a little paper noise"""
    m, nt, b = mat(name, rough=0.8)
    tc = nt.nodes.new('ShaderNodeTexCoord'); wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
    wv.inputs['Scale'].default_value = scale; wv.inputs['Distortion'].default_value = 0
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'
    cr.color_ramp.elements[0].color = (*c1, 1); cr.color_ramp.elements[1].position = 0.55; cr.color_ramp.elements[1].color = (*c2, 1)
    nt.links.new(tc.outputs['Object'], wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m

def copper(name='copper'):
    m, nt, b = mat(name, (0.95, 0.52, 0.32), 0.28, 1.0)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 18
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.18; rr.inputs['To Max'].default_value = 0.42
    nt.links.new(nz.outputs['Fac'], rr.inputs['Value']); nt.links.new(rr.outputs['Result'], b.inputs['Roughness'])
    return m

M = {}
def base_mats():
    M.update({
        'steel': M_('steel', (0.85, 0.86, 0.88), 0.25, 1.0), 'iron': M_('iron', (0.12, 0.12, 0.13), 0.45, 0.8),
        'brass': M_('brass', (0.86, 0.64, 0.26), 0.25, 1.0), 'copper': copper(),
        'glass': M_('glass', (0.95, 0.98, 1.0), 0.02, 0, 1.0, 1.5), 'water': M_('water', (0.82, 0.92, 0.98), 0.04, 0, 0.9, 1.33),
        'china': M_('china', (0.97, 0.97, 0.95), 0.12), 'blue': M_('blue', (0.08, 0.22, 0.62), 0.15), 'gold': M_('gold', (0.95, 0.72, 0.25), 0.2, 1.0),
        'paper': M_('paper', (0.97, 0.95, 0.88), 0.8), 'ink': M_('ink', (0.05, 0.05, 0.08), 0.6), 'red': M_('red', (0.75, 0.06, 0.07), 0.35),
        'white': M_('white', (0.95, 0.95, 0.93), 0.5), 'cloth': M_('cloth', (0.96, 0.94, 0.88), 0.9), 'rubber': M_('rubber', (0.05, 0.05, 0.06), 0.6),
        'sky': M_('sky', (0, 0, 0), 1, emit=(0.80, 0.90, 1.0), estr=5.0), 'green': M_('green', (0.12, 0.5, 0.18), 0.6),
        'leaf': M_('leaf', (0.2, 0.55, 0.15), 0.6), 'pot': M_('pot', (0.72, 0.32, 0.16), 0.7), 'navy': M_('navy', (0.06, 0.12, 0.36), 0.5),
    })

def gm(m): return M[m] if isinstance(m, str) else m

def box(name, x0, x1, y0, y1, z0, z1, m, bevel=0.01, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.name = name
    o.location = T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.scale = (x1 - x0, z1 - z0, y1 - y0)
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3
    if rot: o.rotation_euler = rot
    o.data.materials.append(gm(m))
    return o

def cyl(name, x, y0, z, r, h, m, verts=40, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=T(x, y0 + h / 2, z))
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=verts, location=T(x, y0 + h / 2, z))
    o = bpy.context.object; o.name = name; o.data.materials.append(gm(m)); bpy.ops.object.shade_smooth(); return o

def sphere(name, x, y, z, r, m, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2, location=T(x, y, z))
    o = bpy.context.object; o.name = name; o.data.materials.append(gm(m)); bpy.ops.object.shade_smooth(); return o

def torus(name, x, y, z, R, r, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=64, minor_segments=10, location=T(x, y, z))
    o = bpy.context.object; o.name = name; o.rotation_euler = rot; o.data.materials.append(gm(m)); bpy.ops.object.shade_smooth(); return o

def lathe(name, prof, m, seg=48, arc=2 * math.pi, a0=0.0, solid=0.0):
    """profile [(r, h)] revolved around the (Blender) Z axis at the origin; place with o.location / rotation"""
    me = bpy.data.meshes.new(name); vs = []; fs = []
    full = abs(arc - 2 * math.pi) < 1e-6; n = seg if full else seg + 1
    for (pr, py) in prof:
        for k in range(n):
            a = a0 + arc * k / seg; vs.append((pr * math.cos(a), pr * math.sin(a), py))
    for i in range(len(prof) - 1):
        for k in range(seg):
            a, b2 = i * n + k, i * n + (k + 1) % n; fs.append((a, b2, b2 + n, a + n))
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(gm(m)); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if solid:
        so = o.modifiers.new('sol', 'SOLIDIFY'); so.thickness = solid
    return o

def dish(x, y, z, r=0.13, m='china', rim='blue', upright=False, yaw=0.0, tilt=0.0, chip=False):
    """a china plate (lathe), blue rim band. upright: standing on its edge (centre at y), facing along yaw"""
    prof = [(0, 0), (r * 0.55, 0.0), (r * 0.6, 0.006), (r * 0.62, 0.008), (r * 0.98, 0.02), (r, 0.024), (r * 0.99, 0.027), (r * 0.6, 0.013), (0, 0.011)]
    arc = 2 * math.pi - (0.32 if chip else 0); a0 = 0.16 if chip else 0
    if chip:
        o = lathe('dish', [(0, 0), (r * 0.55, 0.0), (r * 0.6, 0.006), (r * 0.64, 0.009), (r * 0.62, 0.0135), (0, 0.011)], m, 48)
        ring = lathe('dring', [(r * 0.62, 0.008), (r * 0.98, 0.02), (r, 0.024), (r * 0.99, 0.027), (r * 0.6, 0.013)], m, 48, arc, a0); ring.parent = o
    else:
        o = lathe('dish', prof, m, 48, arc, a0, 0.0)
    band = lathe('rim', [(r * 0.8, 0.0175), (r * 0.97, 0.0245)], rim, 48, arc, a0); band.location = (0, 0, 0.0025); band.parent = o
    ctr = lathe('ctr', [(r * 0.3, 0.0125), (r * 0.36, 0.0128)], rim, 48); ctr.location = (0, 0, 0.002); ctr.parent = o
    if chip:  # the broken-off piece lying beside the plate
        frag = lathe('frag', [(r * 0.62, 0.008), (r * 0.98, 0.02), (r, 0.024), (r * 0.99, 0.027), (r * 0.6, 0.013)], m, 6, 0.3, -0.15); frag.parent = o; frag.location = (r * 0.5, -r * 0.55, -0.004); frag.rotation_euler = (0.2, 0, 1.1)
    if upright:
        o.rotation_euler = (math.pi / 2 - tilt, 0, yaw); o.location = T(x, y, z)
    else:
        o.rotation_euler = (tilt, 0, yaw); o.location = T(x, y, z)
    return o

def cup(x, y, z, m='china', r=0.04):
    o = lathe('cup', [(0, 0), (r * 0.6, 0), (r * 0.62, 0.006), (r, 0.05), (r * 1.05, 0.065), (r * 0.98, 0.066), (r * 0.9, 0.012), (0, 0.012)], m, 32)
    o.location = T(x, y, z); return o

def text(body, x, y, z, size, m='ink', rot=(0, 0, 0), align='CENTER', extrude=0.0005):
    bpy.ops.object.text_add(location=T(x, y, z)); o = bpy.context.object; o.data.body = body; o.data.size = size
    o.data.align_x = align; o.data.extrude = extrude; o.rotation_euler = rot; o.data.materials.append(gm(m)); return o

def sun(dir3, energy=4.0, color=(1.0, 0.96, 0.9)):
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 10)); s = bpy.context.object; s.data.energy = energy; s.data.angle = math.radians(2); s.data.color = color
    d = Vector(T(*dir3)).normalized(); s.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); return s

def area(pos, look, size, energy, color=(1, 0.96, 0.9), sy=None):
    bpy.ops.object.light_add(type='AREA', location=T(*pos)); l = bpy.context.object; l.data.size = size; l.data.energy = energy; l.data.color = color
    if sy: l.data.shape = 'RECTANGLE'; l.data.size_y = sy
    l.rotation_euler = (Vector(T(*look)) - Vector(T(*pos))).to_track_quat('-Z', 'Y').to_euler(); return l

def world(color=(0.75, 0.86, 1.0), strength=0.45):
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*color, 1); bg.inputs['Strength'].default_value = strength

def window_back(x0, x1, y0, y1, zw, wallm, frame='white'):
    """window opening in a back wall (plane z = zw), with mullions, sill and a sky plane behind"""
    box('sill', x0 - 0.08, x1 + 0.08, y0 - 0.05, y0, zw - 0.02, zw + 0.12, frame, 0.008)
    for xx in (x0, (x0 + x1) / 2, x1): box('mull', xx - 0.03, xx + 0.03, y0, y1, zw - 0.04, zw + 0.02, frame, 0.004)
    for yy in (y0, (y0 + y1) / 2, y1): box('tr', x0, x1, yy - 0.03, yy + 0.03, zw - 0.04, zw + 0.02, frame, 0.004)
    box('sky', x0 - 3, x1 + 3, y0 - 2, y1 + 3, zw - 6.0, zw - 5.9, 'sky', 0)

def wall_with_window(x0, x1, h, zw, wx0, wx1, wy0, wy1, m, t=0.06):
    box('w', x0, wx0, 0, h, zw - t, zw, m, 0); box('w', wx1, x1, 0, h, zw - t, zw, m, 0)
    box('w', wx0, wx1, 0, wy0, zw - t, zw, m, 0); box('w', wx0, wx1, wy1, h, zw - t, zw, m, 0)

def chair(x, z, yaw, m):
    o = []; hold('box', x=[x - 0.22, x + 0.22], y=[0, 0.49], z=[z - 0.22, z + 0.22]); hold('box', x=[x - 0.21, x + 0.21], y=[0.49, 0.96], z=[z - 0.21, z - 0.16])
    o.append(box('seat', x - 0.21, x + 0.21, 0.44, 0.48, z - 0.21, z + 0.21, m, 0.01))
    for (dx, dz) in ((-0.18, -0.18), (0.18, -0.18), (-0.18, 0.18), (0.18, 0.18)): o.append(cyl('leg', x + dx, 0, z + dz, 0.02, 0.44, m, 12))
    for dx in (-0.18, 0.18): o.append(cyl('post', x + dx, 0.48, z - 0.19, 0.018, 0.5, m, 12))
    o.append(box('crest', x - 0.2, x + 0.2, 0.86, 0.96, z - 0.21, z - 0.17, m, 0.01))
    for dx in (-0.08, 0, 0.08): o.append(cyl('spindle', x + dx, 0.48, z - 0.19, 0.01, 0.4, m, 8))
    return o

def fine_table(x0, x1, z0, z1, top, mwood, cloth=None):
    box('top', x0, x1, top - 0.04, top, z0, z1, mwood, 0.012)
    box('apron', x0 + 0.06, x1 - 0.06, top - 0.16, top - 0.04, z0 + 0.06, z1 - 0.06, mwood, 0.008)
    for (x, z) in ((x0 + 0.1, z0 + 0.1), (x1 - 0.1, z0 + 0.1), (x0 + 0.1, z1 - 0.1), (x1 - 0.1, z1 - 0.1)):
        lg = lathe('leg', [(0.0, 0), (0.035, 0), (0.03, 0.05), (0.022, 0.12), (0.03, 0.3), (0.04, 0.38), (0.026, 0.46), (0.03, top - 0.2), (0.042, top - 0.16), (0.0, top - 0.16)], mwood, 24)
        lg.location = T(x, 0, z)
    if cloth:
        box('cloth', x0 + 0.12, x1 - 0.12, top, top + 0.004, z0 - 0.01, z1 + 0.01, cloth, 0.002)
    hold('box', x=[x0, x1], y=[0, top + 0.01], z=[z0, z1])

# ---------------------------------------------------------------- sets
def kitchen():
    """1883 Shelbyville kitchen: butter-yellow striped wallpaper, teal wainscot, oak plank floor, enamel sink under a big
    sunny window, a dresser full of blue-and-white china, round table with bills"""
    M['floor'] = wood('floor', (0.78, 0.55, 0.3), 0.4, 6, planks=3.0)
    M['paper_w'] = stripes('paper_w', (0.98, 0.86, 0.5), (0.96, 0.78, 0.38), 16)
    M['wains'] = M_('wains', (0.16, 0.52, 0.5), 0.35); M['wtrim'] = M_('wtrim', (0.97, 0.96, 0.92), 0.35)
    M['oak'] = wood('oak', (0.62, 0.36, 0.16), 0.32); M['dres'] = M_('dres', (0.18, 0.42, 0.66), 0.35)
    M['enamel'] = M_('enamel', (0.96, 0.96, 0.94), 0.12); M['ceil'] = M_('ceil', (0.97, 0.95, 0.9), 0.9)
    M['ctile'] = tiles('ctile', (0.96, 0.96, 0.95), (0.86, 0.93, 0.96), (0.6, 0.62, 0.62), 9, rot=WALLB)
    M['range'] = M_('range', (0.1, 0.1, 0.11), 0.4, 0.6)
    box('floor', -3.2, 3.2, -0.02, 0, -3.0, 4.0, 'floor', 0); box('ceil', -3.2, 3.2, 3.0, 3.05, -3.0, 4.0, 'ceil', 0)
    # back wall with the window over the sink (x -1.5..0.1, y 1.15..2.45)
    for (y0, y1, m) in ((0, 0.95, 'wains'), (0.95, 3.0, 'paper_w')):
        box('bw', -3.2, -1.5, y0, y1, -3.06, -3.0, m, 0); box('bw', 0.1, 3.2, y0, y1, -3.06, -3.0, m, 0)
    box('bw', -1.5, 0.1, 0, 1.15, -3.06, -3.0, 'ctile', 0); box('bw', -1.5, 0.1, 2.45, 3.0, -3.06, -3.0, 'paper_w', 0)
    window_back(-1.5, 0.1, 1.15, 2.45, -3.0, 'wtrim')
    box('rail', -3.2, 3.2, 0.93, 0.99, -3.0, -2.97, 'wtrim', 0.006)
    box('base', -3.2, 3.2, 0, 0.12, -3.0, -2.98, 'wtrim', 0.004)
    # curtains (soft gingham-red) either side of the window
    for x in (-1.72, 0.32): box('curtain', x - 0.14, x + 0.14, 1.05, 2.6, -2.98, -2.9, 'red', 0.03)
    box('crod', -1.95, 0.55, 2.6, 2.63, -2.97, -2.93, 'brass', 0.006)
    # plants on the sill
    for x in (-1.25, -0.2):
        cyl('pot', x, 1.15, -2.94, 0.06, 0.1, 'pot', 24, 0.075)
        for k in range(5): sphere('leaf', x + 0.04 * math.cos(k * 1.3), 1.3 + 0.03 * (k % 2), -2.94 + 0.04 * math.sin(k * 1.3), 0.055, 'leaf', 12)
    # side walls
    box('lw', -3.26, -3.2, 0, 3.0, -3.0, 4.0, 'paper_w', 0); box('lw2', -3.2, -3.17, 0, 0.95, -3.0, 4.0, 'wains', 0)
    box('rw', 3.2, 3.26, 0, 3.0, -3.0, 4.0, 'paper_w', 0); box('rw2', 3.17, 3.2, 0, 0.95, -3.0, 4.0, 'wains', 0)
    # sink counter under the window (x -1.65..0.25, top 0.9) - cabinet doors, brass pulls, enamel basin, brass pump tap
    for (a0, a1, b0, b1) in ((-1.7, -1.12, -3.0, -2.4), (-0.32, 0.3, -3.0, -2.4), (-1.12, -0.32, -3.0, -2.95), (-1.12, -0.32, -2.46, -2.4)):
        box('ctop', a0, a1, 0.86, 0.9, b0, b1, 'oak', 0.006)
    box('ccab', -1.65, 0.25, 0, 0.68, -2.98, -2.45, 'wains', 0.01); box('capron', -1.65, 0.25, 0.68, 0.86, -2.5, -2.45, 'wains', 0.006)
    box('cside', -1.65, -1.12, 0.68, 0.86, -2.98, -2.45, 'wains', 0.004); box('cside', -0.32, 0.25, 0.68, 0.86, -2.98, -2.45, 'wains', 0.004)
    for i in range(3):
        x0 = -1.62 + i * 0.62
        box('door', x0 + 0.03, x0 + 0.58, 0.1, 0.8, -2.46, -2.43, 'wains', 0.012)
        box('panel', x0 + 0.09, x0 + 0.52, 0.17, 0.73, -2.43, -2.42, 'wtrim', 0.006)
        cyl('knob', x0 + 0.48, 0.47, -2.41, 0.018, 0.03, 'brass', 16).rotation_euler = (math.pi / 2, 0, 0)
    basin = lathe('basin', [(0.0, 0.0), (0.3, 0.0), (0.33, 0.2), (0.35, 0.21), (0.34, 0.22)], 'enamel', 48, solid=0.012)
    basin.scale = (1.2, 0.68, 1); basin.location = T(-0.72, 0.7, -2.7)
    water = cyl('water', -0.72, 0.7, -2.7, 0.3, 0.06, 'water', 48); water.scale = (1.15, 0.64, 1)
    # soapy suds (white blobs) and dishes in the basin
    for k in range(30): sphere('suds', -0.72 + 0.28 * math.cos(k * 2.1) * (0.4 + 0.5 * (k % 3) / 2), 0.765, -2.7 + 0.13 * math.sin(k * 2.1), 0.012 + 0.006 * (k % 3), 'cloth', 12)
    dish(-0.74, 0.775, -2.66, 0.13, chip=True, tilt=0.1, yaw=0.7)   # THE chipped heirloom plate (insert A3)
    dish(-0.5, 0.83, -2.78, 0.11, upright=True, yaw=0.3, tilt=0.4)
    cup(-0.98, 0.79, -2.75)
    # pump / tap
    cyl('pump', -0.72, 0.9, -2.93, 0.035, 0.32, 'brass', 24); box('spout', -0.74, -0.7, 1.12, 1.15, -2.93, -2.8, 'brass', 0.008)
    box('handle', -0.74, -0.7, 1.2, 1.24, -3.0, -2.9, 'brass', 0.008)
    # drying rack with plates (left of the sink)
    box('rack', -1.6, -1.15, 0.9, 0.93, -2.9, -2.55, 'oak', 0.005)
    for k in range(5): dish(-1.55 + k * 0.09, 1.03, -2.72, 0.1, upright=True, yaw=math.pi / 2)
    # dresser full of blue-and-white china (back wall right, x 1.0..2.5)
    box('dbase', 1.0, 2.5, 0, 0.92, -3.0, -2.5, 'dres', 0.012); box('dtop', 0.97, 2.53, 0.92, 0.96, -3.02, -2.47, 'oak', 0.008)
    for i in range(2):
        box('ddoor', 1.05 + i * 0.73, 1.72 + i * 0.73, 0.1, 0.62, -2.51, -2.48, 'dres', 0.01); cyl('dk', 1.62 + i * 0.73 - 0.27 * i * 2 + 0.27 * i, 0.38, -2.47, 0.016, 0.03, 'brass', 16).rotation_euler = (math.pi / 2, 0, 0)
        box('ddraw', 1.05 + i * 0.73, 1.72 + i * 0.73, 0.68, 0.86, -2.51, -2.48, 'dres', 0.01); box('dpull', 1.32 + i * 0.73, 1.45 + i * 0.73, 0.76, 0.78, -2.48, -2.46, 'brass', 0.004)
    box('dback', 1.0, 2.5, 0.96, 2.45, -3.0, -2.95, 'dres', 0); box('dside', 0.98, 1.02, 0.96, 2.45, -3.0, -2.75, 'dres', 0.006); box('dside', 2.48, 2.52, 0.96, 2.45, -3.0, -2.75, 'dres', 0.006)
    box('dcorn', 0.95, 2.55, 2.45, 2.53, -3.02, -2.72, 'wtrim', 0.012)
    for s, y in enumerate((1.32, 1.72, 2.1)):
        box('dshelf', 1.02, 2.48, y - 0.02, y, -2.98, -2.77, 'oak', 0.004); box('dlip', 1.02, 2.48, y, y + 0.03, -2.79, -2.77, 'oak', 0.003)
        for k in range(6 if s < 2 else 5): dish(1.15 + k * (0.235 if s < 2 else 0.29), y + 0.13, -2.9, 0.12 if s < 2 else 0.14, upright=True, yaw=0, tilt=0.18, rim='blue' if (k + s) % 2 else 'gold')
    for k in range(5): cup(1.12 + k * 0.3, 0.96, -2.65)
    # iron range on the left wall with a kettle
    box('range', -3.2, -2.55, 0, 0.82, -1.9, -0.8, 'range', 0.02); box('rtop', -3.2, -2.5, 0.82, 0.86, -1.95, -0.75, 'iron', 0.01)
    cyl('flue', -2.95, 0.86, -1.6, 0.09, 2.2, 'iron', 24)
    k = lathe('kettle', [(0, 0), (0.12, 0), (0.14, 0.06), (0.12, 0.14), (0.06, 0.18), (0.02, 0.2), (0, 0.2)], 'copper', 32); k.location = T(-2.8, 0.86, -1.2)
    # round-ish table with tablecloth, bills, teapot (centre x 0.75, z -0.9)
    fine_table(0.1, 1.4, -1.35, -0.45, 0.76, 'oak', 'cloth')
    for k in range(5): box('bill', 0.45 + 0.12 * k, 0.65 + 0.12 * k, 0.764 + 0.002 * k, 0.766 + 0.002 * k, -1.0 + 0.05 * (k % 2), -0.75 + 0.05 * (k % 2), 'paper', 0.001, rot=(0, 0, 0.2 * (k - 2)))
    tp = lathe('teapot', [(0, 0), (0.07, 0), (0.1, 0.05), (0.09, 0.11), (0.04, 0.14), (0.015, 0.17), (0, 0.17)], 'china', 32); tp.location = T(1.15, 0.765, -1.1)
    cup(0.3, 0.765, -0.7)
    for (x, z, yw) in ((-0.15, -0.9, -math.pi / 2), (1.65, -0.9, math.pi / 2)): chair(x, z, yw, 'oak')
    # clock + framed picture on the wall
    cyl('clock', -2.3, 2.0, -2.99, 0.18, 0.05, 'oak', 40).rotation_euler = (math.pi / 2, 0, 0)
    c = cyl('face', -2.3, 2.0, -2.95, 0.15, 0.01, 'white', 40); c.rotation_euler = (math.pi / 2, 0, 0); c.location = T(-2.3, 2.0, -2.935)
    box('frame', 1.3, 2.2, 2.6, 2.95, -2.99, -2.96, 'gold', 0.008)
    # light: sun through the window + sky, soft fill from the camera side, a warm bounce
    world((0.8, 0.88, 1.0), 0.5)
    sun((0.35, -0.6, 1.0), 4.5)
    area((-0.7, 1.8, -2.85), (-0.7, 1.2, -1.0), 1.6, 160, (0.88, 0.93, 1.0), 1.3)
    area((0.8, 2.5, 3.0), (0.0, 1.1, -1.5), 2.5, 140, (1.0, 0.95, 0.88))
    area((0.0, 2.95, -0.5), (0.0, 0.0, -0.5), 2.0, 120, (1.0, 0.96, 0.9))
    # holdouts for the character layer: sink counter + dresser base
    hold('box', x=[-1.7, 0.3], y=[0, 0.9], z=[-3.0, -2.4]); hold('box', x=[1.0, 2.5], y=[0, 0.96], z=[-3.0, -2.47])

def machine(cx, cz, s=1.0, open_lid=True, spray=False):
    """Cochrane's dishwasher (patent 355,139): a copper boiler on iron legs, a wire wheel of plate compartments lying flat
    inside it, a crank + belt to the motor (pulley), a hinged lid. s = scale (hotel/fair models are bigger)."""
    R = 0.46 * s; y0 = 0.38 * s; H = 0.58 * s
    boiler = lathe('boiler', [(0, y0), (R * 0.94, y0), (R, y0 + 0.04 * s), (R, y0 + H), (R * 1.06, y0 + H + 0.01), (R * 1.06, y0 + H + 0.04 * s), (R * 0.98, y0 + H + 0.04 * s)], 'copper', 64, solid=0.01)
    boiler.location = T(cx, 0, cz)
    for yy in (y0 + 0.12 * s, y0 + H - 0.1 * s): torus('band', cx, yy, cz, R * 1.01, 0.012 * s, 'brass')
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4; lx, lz = cx + R * 0.8 * math.cos(a), cz + R * 0.8 * math.sin(a)
        lg = lathe('leg', [(0, 0), (0.035 * s, 0), (0.03 * s, 0.05 * s), (0.02 * s, 0.2 * s), (0.028 * s, y0 + 0.02), (0, y0 + 0.02)], 'iron', 16); lg.location = T(lx, 0, lz)
    # water + suds inside
    w = cyl('water', cx, y0 + 0.02, cz, R * 0.95, 0.14 * s, 'water', 48)
    # the wire wheel: two rings + spokes + vertical wire posts, plates standing radially, cups on an inner ring
    wy = y0 + 0.2 * s
    for rr in (R * 0.9, R * 0.45): torus('ring', cx, wy, cz, rr, 0.006 * s, 'steel'); torus('ring2', cx, wy + 0.24 * s, cz, rr, 0.005 * s, 'steel')
    cyl('hub', cx, wy - 0.1 * s, cz, 0.04 * s, 0.4 * s, 'steel', 24)
    n = 14
    for k in range(n):
        a = 2 * math.pi * k / n
        sp = cyl('spoke', 0, 0, 0, 0.005 * s, R * 0.9, 'steel', 8); sp.rotation_euler = (0, math.pi / 2, a); sp.location = T(cx + 0.45 * R * math.cos(a), wy, cz - 0.45 * R * math.sin(a))
        for rr in (R * 0.48, R * 0.88): cyl('post', cx + rr * math.cos(a + 0.11), wy, cz - rr * math.sin(a + 0.11), 0.004 * s, 0.24 * s, 'steel', 6)
        # plate standing in its compartment, facing along the tangent
        dish(cx + R * 0.68 * math.cos(a), wy + 0.13 * s, cz - R * 0.68 * math.sin(a), 0.12 * s, upright=True, yaw=a + math.pi / 2, rim='blue' if k % 2 else 'gold')
    for k in range(6):
        a = 2 * math.pi * k / 6 + 0.3; cup(cx + R * 0.25 * math.cos(a), wy, cz - R * 0.25 * math.sin(a), r=0.035 * s)
    if open_lid:
        lid = lathe('lid', [(0, 0.12 * s), (R * 0.5, 0.1 * s), (R * 1.04, 0.02 * s), (R * 1.08, 0), (R * 1.08, -0.02 * s)], 'copper', 64, solid=0.008)
        lid.rotation_euler = (math.radians(-80), 0, 0); lid.location = T(cx, y0 + H + 0.05 * s + R * 0.98, cz - R * 1.15)
        knob = sphere('lidknob', cx, y0 + H + 0.05 * s + R * 0.98, cz - R * 1.15 - 0.12 * s, 0.03 * s, 'brass')
    # crank wheel + belt pulley on the right side
    px = cx + R + 0.18 * s
    box('arm', cx + R - 0.02, px + 0.02, y0 + H - 0.08 * s, y0 + H - 0.04 * s, cz - 0.03, cz + 0.03, 'iron', 0.006)
    fw = torus('flywheel', px, y0 + H * 0.55, cz, 0.22 * s, 0.018 * s, 'iron', rot=(math.pi / 2, 0, math.pi / 2))
    for k in range(6):
        sp = cyl('fsp', 0, 0, 0, 0.008 * s, 0.42 * s, 'iron', 8); sp.rotation_euler = (k * math.pi / 6, 0, 0); sp.location = T(px, y0 + H * 0.55, cz)
    cyl('crank', px + 0.04, y0 + H * 0.55 + 0.15 * s, cz, 0.012 * s, 0.14 * s, 'iron', 8).rotation_euler = (0, math.pi / 2, 0)
    box('chandle', px + 0.1, px + 0.14, y0 + H * 0.55 + 0.12 * s, y0 + H * 0.55 + 0.22 * s, cz - 0.02, cz + 0.02, 'oak' if 'oak' in M else 'iron', 0.01)
    hold('cyl', x=cx, z=cz, r=R * 1.06, y=[0, y0 + H + 0.05 * s])

def shed():
    """the shed behind her house: sunlit plank walls, big open door with a garden, workbench with tools, the prototype"""
    M['planks'] = wood('planks', (0.72, 0.5, 0.3), 0.6, 4, planks=2.2, rot=WALLB); M['planksS'] = wood('planksS', (0.72, 0.5, 0.3), 0.6, 4, planks=2.2, rot=WALLS); M['planksR'] = wood('planksR', (0.74, 0.52, 0.32), 0.6, 4, planks=2.2); M['floorb'] = wood('floorb', (0.6, 0.42, 0.25), 0.55, 5, planks=2.6)
    M['oak'] = wood('oak', (0.62, 0.36, 0.16), 0.32); M['bench'] = wood('bench', (0.55, 0.32, 0.14), 0.4)
    M['paint'] = M_('paint', (0.85, 0.25, 0.18), 0.45); M['grass'] = M_('grass', (0.25, 0.62, 0.18), 0.8)
    box('floor', -2.6, 2.6, -0.02, 0, -2.6, 4.0, 'floorb', 0)
    box('roof', -2.6, 2.6, 2.8, 2.86, -2.6, 4.0, 'planksR', 0)
    for x in (-1.8, -0.6, 0.6, 1.8): box('beam', x - 0.06, x + 0.06, 2.62, 2.8, -2.6, 4.0, 'bench', 0.01)
    box('rw', 2.6, 2.66, 0, 3.0, -2.6, 4.0, 'planksS', 0)
    # left wall with a big open door (z -1.4..0.2) -> sunny garden
    box('lw', -2.66, -2.6, 0, 3.0, -2.6, -1.4, 'planksS', 0); box('lw', -2.66, -2.6, 0, 3.0, 0.2, 4.0, 'planksS', 0); box('lw', -2.66, -2.6, 2.2, 3.0, -1.4, 0.2, 'planksS', 0)
    box('jamb', -2.68, -2.56, 0, 2.25, -1.48, -1.4, 'paint', 0.01); box('jamb', -2.68, -2.56, 0, 2.25, 0.2, 0.28, 'paint', 0.01); box('lint', -2.68, -2.56, 2.18, 2.26, -1.48, 0.28, 'paint', 0.01)
    door = box('door', -2.6, -2.56, 0.02, 2.16, 0.25, 1.75, 'paint', 0.01)
    box('grass', -9, -2.66, -0.03, -0.01, -6, 6, 'grass', 0); box('skyL', -9.5, -9.4, -1, 8, -10, 10, 'sky', 0)
    for (z, h) in ((-1.0, 1.4), (-0.2, 1.1)): sphere('bush', -4.0, h * 0.5, z, h * 0.5, 'leaf', 16)
    # back-wall window
    wall_with_window(-2.6, 2.6, 3.2, -2.6, -2.2, -1.0, 1.3, 2.2, 'planks')
    window_back(-2.2, -1.0, 1.3, 2.2, -2.6, 'paint')
    # workbench (back wall right x -0.6..2.4) with vice, tools, gears, a lamp
    box('btop', -0.7, 2.4, 0.86, 0.92, -2.55, -1.95, 'bench', 0.01)
    for x in (-0.6, 2.3):
        for z in (-2.5, -2.0): box('bleg', x - 0.04, x + 0.04, 0, 0.86, z - 0.04, z + 0.04, 'bench', 0.008)
    box('shelfb', -0.6, 2.3, 0.2, 0.24, -2.5, -2.0, 'bench', 0.006)
    box('vice', 1.9, 2.1, 0.92, 1.02, -2.05, -1.95, 'iron', 0.01); cyl('vbar', 2.0, 1.0, -1.9, 0.01, 0.18, 'steel', 8).rotation_euler = (0, math.pi / 2, 0)
    box('pegboard', -0.5, 2.3, 1.15, 2.2, -2.6, -2.57, 'oak', 0.006)
    for k in range(7):
        x = -0.3 + k * 0.36
        if k % 3 == 0: box('saw', x - 0.12, x + 0.12, 1.5, 1.62, -2.57, -2.55, 'steel', 0.004); box('sawh', x + 0.1, x + 0.2, 1.48, 1.64, -2.57, -2.54, 'bench', 0.01)
        elif k % 3 == 1: box('hammerh', x - 0.06, x + 0.06, 1.85, 1.9, -2.56, -2.52, 'iron', 0.006); box('hammers', x - 0.012, x + 0.012, 1.55, 1.85, -2.56, -2.54, 'bench', 0.004)
        else: torus('coil', x, 1.7, -2.55, 0.08, 0.008, 'copper', rot=(math.pi / 2, 0, 0))
    for k in range(4):
        g = torus('gear', 0.2 + k * 0.35, 0.95, -2.3 + 0.08 * (k % 2), 0.06 + 0.02 * (k % 2), 0.018, 'brass')
    box('blueprint', 0.6, 1.2, 0.921, 0.924, -2.4, -2.05, M_('bp', (0.15, 0.35, 0.75), 0.7), 0.002, rot=(0, 0, 0.1))
    for k in range(3): torus('wirecoil', -0.3 + k * 0.18, 0.93, -2.2, 0.06, 0.004, 'steel')
    # barrels / crates on the right
    for (x, z) in ((2.1, -0.9), (2.15, -0.2)):
        b = lathe('barrel', [(0, 0), (0.26, 0), (0.3, 0.35), (0.26, 0.7), (0, 0.7)], 'oak', 32); b.location = T(x, 0, z)
        for yy in (0.1, 0.6): torus('hoop', x, yy, z, 0.28, 0.01, 'iron')
    box('crate', 1.6, 2.2, 0, 0.5, 0.5, 1.1, 'bench', 0.02)
    # the prototype (centre)
    machine(0.0, -0.75, 1.0, True)
    # hanging lantern
    cyl('lantern', 0.6, 2.2, -0.5, 0.06, 0.2, 'brass', 16)
    world((0.82, 0.9, 1.0), 0.5)
    sun((0.9, -0.55, -0.15), 5.0)   # low-ish sun through the door from the left
    area((-2.4, 1.3, -0.6), (0.0, 1.1, -0.7), 1.6, 260, (1.0, 0.95, 0.85), 2.0)
    area((0.5, 2.5, 3.2), (0.0, 1.1, -0.8), 2.5, 150, (1.0, 0.96, 0.9))
    area((0.0, 2.7, -0.8), (0.0, 0.0, -0.8), 1.6, 90, (1.0, 0.97, 0.92))
    hold('box', x=[-0.7, 2.4], y=[0, 0.92], z=[-2.55, -1.95])

def patent():
    """insert: the patent on a desk - J. G. COCHRAN, DISH WASHING MACHINE, No. 355,139, Dec. 28, 1886"""
    M['desk'] = wood('desk', (0.5, 0.26, 0.12), 0.3, 7); M['green_felt'] = M_('felt', (0.12, 0.42, 0.3), 0.9)
    box('desk', -1.2, 1.2, 0.7, 0.76, -1.0, 0.6, 'desk', 0.01); box('felt', -0.6, 0.6, 0.76, 0.762, -0.6, 0.35, 'green_felt', 0.002)
    box('floor', -4, 4, -0.02, 0, -4, 4, M_('fl', (0.5, 0.3, 0.15), 0.5), 0); box('wall', -4, 4, 0, 4, -2.5, -2.45, plaster('pw', (0.96, 0.9, 0.75)), 0)
    pz = -0.05; py = 0.766
    box('sheet', -0.27, 0.27, py, py + 0.002, pz - 0.36, pz + 0.3, 'paper', 0.001, rot=(0, 0, 0.04))
    R = (-math.pi / 2 + math.pi / 2, 0, 0.04)  # flat on the desk, reading toward the camera
    flat = (0, 0, 0.04)
    text('J. G. COCHRAN.', 0.0, py + 0.003, pz - 0.29, 0.034, 'ink', rot=flat)
    text('DISH WASHING MACHINE.', 0.0, py + 0.003, pz - 0.245, 0.026, 'ink', rot=flat)
    text('No. 355,139.        Patented Dec. 28, 1886.', 0.0, py + 0.003, pz - 0.205, 0.016, 'ink', rot=flat)
    # the drawing: wheel of compartments seen from above + boiler outline
    for rr in (0.15, 0.085, 0.03): torus('dr', 0.0, py + 0.003, pz + 0.04, rr, 0.0018, 'ink')
    for k in range(14):
        a = 2 * math.pi * k / 14
        sp = cyl('drs', 0, 0, 0, 0.0016, 0.12, 'ink', 6); sp.rotation_euler = (0, math.pi / 2, a + 0.04); sp.location = T(0.0 + 0.09 * math.cos(a + 0.04), py + 0.003, pz + 0.04 - 0.09 * math.sin(a + 0.04))
    # red wax seal + ribbon
    cyl('seal', -0.17, py + 0.002, pz + 0.2, 0.045, 0.01, 'red', 40)
    box('ribbon', -0.22, -0.14, py + 0.001, py + 0.003, pz + 0.24, pz + 0.38, 'red', 0.001, rot=(0, 0, 0.5))
    box('ribbon2', -0.16, -0.1, py + 0.001, py + 0.003, pz + 0.24, pz + 0.36, 'red', 0.001, rot=(0, 0, -0.3))
    # pen + inkwell + spectacles + a chipped blue plate as a paperweight (story callback)
    cyl('inkwell', -0.42, py, pz - 0.25, 0.05, 0.07, 'glass', 32); cyl('ink', -0.42, py, pz - 0.25, 0.044, 0.05, 'ink', 32)
    pen = cyl('pen', 0, 0, 0, 0.006, 0.2, 'navy', 12); pen.rotation_euler = (math.radians(70), 0, 0.6); pen.location = T(-0.38, py + 0.05, pz - 0.2)
    dish(0.26, py + 0.002, pz + 0.2, 0.1, chip=True, yaw=2.0)
    world((0.85, 0.9, 1.0), 0.6)
    sun((0.5, -0.8, -0.4), 4.0)
    area((-0.8, 1.6, 0.6), (0, 0.76, -0.05), 1.5, 120, (1.0, 0.96, 0.9))
    area((0.6, 1.8, 1.2), (0, 0.76, -0.05), 1.5, 80, (0.9, 0.95, 1.0))

def hotel():
    """a big white-tiled hotel kitchen: copper pans, a long dresser of plates, her bigger machine, stacks of dishes"""
    M['wtile'] = tiles('wtile', (0.96, 0.96, 0.94), (0.88, 0.94, 0.97), (0.58, 0.6, 0.6), 7, rot=WALLB); M['wtileS'] = tiles('wtileS', (0.96, 0.96, 0.94), (0.88, 0.94, 0.97), (0.58, 0.6, 0.6), 7, rot=WALLS)
    M['floorc'] = checker('floorc', (0.92, 0.9, 0.84), (0.75, 0.15, 0.12), 1.4)
    M['oak'] = wood('oak', (0.62, 0.36, 0.16), 0.32); M['range'] = M_('range', (0.1, 0.1, 0.11), 0.4, 0.6); M['ceil'] = M_('ceil', (0.97, 0.96, 0.92), 0.9)
    box('floor', -4, 4, -0.02, 0, -3.2, 5, 'floorc', 0); box('ceil', -4, 4, 3.4, 3.45, -3.2, 5, 'ceil', 0)
    wall_with_window(-4, 4, 3.4, -3.2, -2.6, -1.0, 1.2, 2.9, 'wtile'); window_back(-2.6, -1.0, 1.2, 2.9, -3.2, 'white')
    box('bw2', 0.6, 2.2, 1.2, 2.9, -3.3, -3.2, 'sky', 0)  # second window (glow)
    for xx in (0.6, 1.4, 2.2): box('mull', xx - 0.03, xx + 0.03, 1.2, 2.9, -3.2, -3.16, 'white', 0.004)
    box('lw', -4.06, -4, 0, 3.4, -3.2, 5, 'wtileS', 0); box('rw', 4, 4.06, 0, 3.4, -3.2, 5, 'wtileS', 0)
    box('stripe', -4, 4, 1.05, 1.12, -3.2, -3.17, M_('st', (0.1, 0.4, 0.62), 0.3), 0.004)
    # range + hood + copper pans on a rail (left)
    box('range', -3.9, -2.9, 0, 0.88, -3.1, -2.2, 'range', 0.02); box('hood', -3.95, -2.85, 2.2, 2.6, -3.2, -2.3, 'steel', 0.02)
    box('prail', -3.9, -2.9, 1.8, 1.82, -3.18, -3.14, 'brass', 0.004)
    for k in range(4):
        p = lathe('pan', [(0, 0), (0.1 + 0.02 * k, 0), (0.11 + 0.02 * k, 0.08), (0.105 + 0.02 * k, 0.085)], 'copper', 32, solid=0.004); p.rotation_euler = (math.pi / 2, 0, 0); p.location = T(-3.8 + 0.27 * k, 1.6, -3.1)
    # dresser of plates (right wall area, back)
    box('dres', 1.0, 3.8, 0, 0.9, -3.15, -2.6, 'oak', 0.012); box('dtop', 0.98, 3.82, 0.9, 0.94, -3.17, -2.58, 'oak', 0.008)
    for y in (1.35, 1.8, 2.25):
        box('sh', 1.0, 3.8, y - 0.02, y, -3.18, -2.95, 'oak', 0.004)
        for k in range(11): dish(1.15 + k * 0.245, y + 0.13, -3.05, 0.12, upright=True, tilt=0.18, rim='blue' if k % 2 else 'gold')
    # stacks of plates on a work table (front right) + the big machine (centre)
    box('wt', 1.4, 2.8, 0.84, 0.88, -1.3, -0.5, 'oak', 0.01)
    for x in (1.45, 2.75):
        for z in (-1.25, -0.55): box('wl', x - 0.04, x + 0.04, 0, 0.84, z - 0.04, z + 0.04, 'oak', 0.006)
    for s_ in range(4):
        for k in range(9 + 2 * (s_ % 2)): dish(1.6 + 0.32 * s_, 0.88 + 0.025 * k, -0.95 + 0.1 * (s_ % 2), 0.12, rim='blue' if s_ % 2 else 'gold')
    hold('box', x=[1.4, 2.8], y=[0, 0.88], z=[-1.3, -0.5])
    machine(-0.3, -1.3, 1.35, True)
    world((0.85, 0.9, 1.0), 0.55)
    sun((0.3, -0.65, 1.0), 4.0)
    area((-1.8, 2.0, -3.0), (-0.5, 1.0, -1.0), 2.0, 260, (0.9, 0.95, 1.0), 1.8)
    area((0.6, 2.6, 3.5), (0, 1.1, -1), 3.0, 200, (1.0, 0.96, 0.9))
    area((0, 3.3, -0.5), (0, 0, -0.5), 3.0, 180, (1, 0.97, 0.92))
    hold('box', x=[1.0, 3.8], y=[0, 0.94], z=[-3.15, -2.58])

def fair():
    """1893 World's Columbian Exposition, a white exhibition hall: columns, skylit roof trusses, bunting, her stand"""
    M['marble'] = plaster('marble', (0.97, 0.95, 0.9), 0.4); M['floorf'] = tiles('floorf', (0.9, 0.86, 0.78), (0.82, 0.76, 0.66), (0.5, 0.45, 0.4), 1.3, 0.3, 0.2)
    M['oak'] = wood('oak', (0.62, 0.36, 0.16), 0.32); M['velvet'] = M_('velvet', (0.62, 0.05, 0.12), 0.8); M['bunt_b'] = M_('bunt_b', (0.1, 0.25, 0.7), 0.6)
    M['canvas'] = M_('canvas', (0.98, 0.96, 0.9), 0.9, emit=(1, 0.98, 0.94), estr=0.6)
    box('floor', -8, 8, -0.02, 0, -6, 8, 'floorf', 0)
    box('bw', -8, 8, 0, 9, -6.06, -6, 'marble', 0)
    box('carpet', -1.9, 1.9, 0.0, 0.006, -0.86, 3.5, 'velvet', 0.002)
    for k, x in enumerate((-3.75, -1.25, 1.25, 3.75)): box('banner', x - 0.6, x + 0.6, 2.2, 4.8, -5.98, -5.95, ['bunt_b', 'red', 'gold', 'green'][k], 0.01)
    box('skyroof', -8, 8, 9.0, 9.05, -6, 8, M_('glow', (0, 0, 0), 1, emit=(0.95, 0.97, 1.0), estr=3.0), 0)
    for x in (-5, -2.5, 0, 2.5, 5):
        for z in (-5.4,):
            c = lathe('col', [(0, 0), (0.34, 0), (0.34, 0.3), (0.26, 0.4), (0.24, 0.45), (0.22, 5.4), (0.3, 5.6), (0.36, 5.75), (0, 5.75)], 'marble', 40); c.location = T(x, 0, z)
            for k in range(16):
                a = 2 * math.pi * k / 16; box('flute', x + 0.235 * math.cos(a) - 0.01, x + 0.235 * math.cos(a) + 0.01, 0.45, 5.4, z + 0.235 * math.sin(a) - 0.01, z + 0.235 * math.sin(a) + 0.01, 'marble', 0)
    box('entab', -8, 8, 5.75, 6.4, -5.9, -5.0, 'marble', 0.02); box('cornice', -8, 8, 6.4, 6.55, -5.95, -4.9, 'gold', 0.02)
    # arched truss ribs overhead
    for z in (-4.0, -1.5, 1.0, 3.5):
        rib = torus('rib', 0, 5.6, z, 7.5, 0.06, 'white', rot=(math.pi / 2, 0, 0)); rib.scale = (1, 1, 1)
    # bunting: swags of red/white/blue triangles across the back
    for k in range(26):
        x = -6.5 + k * 0.52; y = 5.0 - 0.35 * math.sin(math.pi * ((k % 9) / 8.0))
        tri = cyl('flag', x, y - 0.32, -4.85, 0.18, 0.32, ['red', 'white', 'bunt_b'][k % 3], 3, 0.0); tri.rotation_euler = (math.pi / 2, math.pi, 0); tri.location = T(x, y - 0.1, -4.85)
    # flags on poles
    for x in (-4.0, 4.0):
        cyl('pole', x, 0, -4.6, 0.03, 4.2, 'gold', 12); box('flag', x + 0.02, x + 1.1, 3.4, 4.1, -4.62, -4.58, 'red', 0.005)
        for s in range(3): box('fs', x + 0.02, x + 1.1, 3.45 + s * 0.22, 3.55 + s * 0.22, -4.58, -4.57, 'white', 0)
        box('canton', x + 0.02, x + 0.5, 3.75, 4.1, -4.575, -4.56, 'bunt_b', 0)
    # her stand: velvet-draped platform, sign board, the machine, stacks of plates, potted palms
    box('stage', -1.8, 1.8, 0, 0.2, -2.6, -0.9, 'oak', 0.02); box('drape', -1.82, 1.82, 0.02, 0.18, -0.92, -0.86, 'velvet', 0.01)
    box('signpost', -1.65, -1.55, 0.2, 3.2, -2.5, -2.4, 'oak', 0.01); box('signpost', 1.55, 1.65, 0.2, 3.2, -2.5, -2.4, 'oak', 0.01)
    box('signboard', -1.7, 1.7, 2.55, 3.15, -2.5, -2.42, 'navy', 0.02); box('signtrim', -1.75, 1.75, 2.5, 3.2, -2.52, -2.5, 'gold', 0.01)
    text('GARIS-COCHRAN', 0, 2.88, -2.405, 0.24, 'gold', rot=(math.pi / 2, 0, 0)); text('DISH  WASHING  MACHINE', 0, 2.62, -2.405, 0.13, 'white', rot=(math.pi / 2, 0, 0))
    machine(0.25, -1.75, 1.25, True)
    box('ptable', -1.6, -0.6, 0.2, 0.95, -2.2, -1.5, 'white', 0.01)
    for s_ in range(3):
        for k in range(10 + 3 * (s_ % 2)): dish(-1.45 + 0.33 * s_, 0.95 + 0.025 * k, -1.85, 0.13, rim='gold' if s_ % 2 else 'blue')
    for x in (-2.4, 2.4):
        cyl('urn', x, 0, -1.6, 0.22, 0.5, 'marble', 32, 0.3)
        for k in range(7):
            lf = cyl('frond', 0, 0, 0, 0.02, 0.9, 'leaf', 6); lf.rotation_euler = (math.radians(50), 0, k * 0.9); lf.location = T(x + 0.25 * math.cos(k * 0.9), 0.85, -1.6 + 0.25 * math.sin(k * 0.9))
    # side exhibits (blurred background stalls)
    for x in (-5.5, 5.5):
        box('stall', x - 1.2, x + 1.2, 0, 1.0, -4.2, -3.0, 'oak', 0.02); box('awning', x - 1.3, x + 1.3, 2.3, 2.4, -4.3, -2.8, ['red', 'bunt_b'][x > 0], 0.02)
        for k in range(4): cyl('jar', x - 0.8 + 0.5 * k, 1.0, -3.6, 0.1, 0.3, 'glass', 24)
    world((0.9, 0.93, 1.0), 0.8)
    sun((0.25, -0.85, -0.4), 3.0)
    area((0, 8.5, -1), (0, 0, -1), 10.0, 1200, (1.0, 0.98, 0.95))
    area((0.8, 2.8, 5.0), (0, 1.3, -1.5), 3.5, 380, (1.0, 0.96, 0.9))
    area((-4, 3, 0), (0, 1.2, -1.8), 2.5, 200, (0.95, 0.97, 1.0))
    hold('box', x=[-1.8, 1.8], y=[0, 0.2], z=[-2.6, -0.86]); hold('box', x=[-1.6, -0.6], y=[0, 1.3], z=[-2.2, -1.5])

def modern():
    """today: a bright modern kitchen, white + sage cabinets, quartz counter, an open stainless dishwasher full of plates"""
    M['cab'] = M_('cab', (0.55, 0.72, 0.6), 0.35); M['quartz'] = plaster('quartz', (0.95, 0.95, 0.94), 0.2)
    M['floorm'] = wood('floorm', (0.8, 0.62, 0.42), 0.35, 5, planks=2.4); M['wallm'] = plaster('wallm', (0.97, 0.96, 0.94))
    M['subway'] = tiles('subway', (0.97, 0.97, 0.96), (0.9, 0.95, 0.97), (0.65, 0.66, 0.66), 7, 0.15, 0.2, w=0.5, h=0.25, rot=WALLB)
    M['dw'] = M_('dw', (0.82, 0.83, 0.85), 0.28, 1.0); M['dwin'] = M_('dwin', (0.6, 0.62, 0.65), 0.3, 1.0); M['rack'] = M_('rack', (0.55, 0.57, 0.6), 0.4, 0.6)
    box('floor', -3.5, 3.5, -0.02, 0, -3.0, 4, 'floorm', 0)
    wall_with_window(-3.5, 3.5, 3.0, -3.0, -1.5, 0.5, 1.15, 2.4, 'wallm'); window_back(-1.5, 0.5, 1.15, 2.4, -3.0, 'white')
    box('splash', -3.5, -1.5, 0.92, 1.6, -3.0, -2.98, 'subway', 0); box('splash', 0.5, 3.5, 0.92, 1.6, -3.0, -2.98, 'subway', 0)
    box('lw', -3.56, -3.5, 0, 3, -3, 4, 'wallm', 0); box('rw', 3.5, 3.56, 0, 3, -3, 4, 'wallm', 0)
    # base cabinets along the back with the dishwasher open (x -0.1..0.5)
    box('ctr', -3.5, 3.5, 0.88, 0.92, -3.0, -2.38, 'quartz', 0.006)
    for i in range(10):
        x0 = -3.45 + i * 0.68
        if -0.3 < x0 < 0.4: continue
        box('cdoor', x0 + 0.01, x0 + 0.66, 0.1, 0.86, -2.42, -2.4, 'cab', 0.01); box('cpull', x0 + 0.25, x0 + 0.42, 0.78, 0.8, -2.4, -2.37, 'steel', 0.006)
    box('cbody', -3.5, 3.5, 0.0, 0.88, -3.0, -2.42, 'cab', 0)
    # dishwasher: dark cavity, door open flat toward the camera, two racks pulled out full of plates
    dx0, dx1 = -0.3, 0.32
    box('cav', dx0, dx1, 0.08, 0.86, -2.98, -2.41, 'dwin', 0.004)
    box('ddoor', dx0, dx1, 0.06, 0.1, -2.41, -1.8, 'dw', 0.01)
    box('panel', dx0, dx1, 0.86, 0.88, -2.42, -2.39, 'iron', 0.002)
    for (ry, rz) in ((0.22, -2.0), (0.55, -2.5)):
        box('rackb', dx0 + 0.03, dx1 - 0.03, ry, ry + 0.012, rz - 0.28, rz + 0.25, 'rack', 0.003)
        for k in range(6): dish(dx0 + 0.1 + k * 0.08, ry + 0.12, rz, 0.11, upright=True, yaw=math.pi / 2, tilt=0.1, rim='blue' if k % 2 else 'gold')
    # upper cabinets, plants, a fruit bowl, pendant lamps
    box('upper', 0.9, 3.5, 1.75, 2.6, -3.0, -2.7, 'cab', 0.01); box('upper', -3.5, -1.9, 1.75, 2.6, -3.0, -2.7, 'cab', 0.01)
    for x in (-1.2, 0.2): cyl('pot', x, 0.92, -2.85, 0.07, 0.14, 'pot', 24, 0.09); sphere('plant', x, 1.18, -2.85, 0.12, 'leaf', 16)
    bowl = lathe('bowl', [(0, 0), (0.08, 0), (0.18, 0.09), (0.19, 0.1)], 'white', 32, solid=0.01); bowl.location = T(1.6, 0.92, -2.65)
    for k in range(5): sphere('fruit', 1.6 + 0.08 * math.cos(k * 1.3), 1.0, -2.65 + 0.06 * math.sin(k * 1.3), 0.05, ['red', 'gold', 'green'][k % 3], 16)
    for x in (-1.0, 0.8): cyl('pend', x, 2.3, -1.6, 0.16, 0.2, 'navy', 32, 0.05); cyl('cord', x, 2.5, -1.6, 0.005, 0.6, 'ink', 6)
    world((0.85, 0.92, 1.0), 0.6)
    sun((0.3, -0.6, 1.0), 4.5)
    area((-0.5, 1.8, -2.85), (-0.3, 1.0, -1.0), 2.0, 200, (0.9, 0.95, 1.0), 1.3)
    area((0.7, 2.5, 3.0), (0, 1.0, -1.2), 2.5, 160, (1.0, 0.96, 0.9))
    area((0, 2.95, -0.8), (0, 0, -0.8), 2.0, 120, (1, 0.97, 0.92))
    hold('box', x=[-3.5, 3.5], y=[0, 0.92], z=[-3.0, -2.38]); hold('box', x=[dx0, dx1], y=[0, 0.1], z=[-2.41, -1.8])

SETS = dict(kitchen=kitchen, shed=shed, patent=patent, hotel=hotel, fair=fair, modern=modern)

def build(loc):
    global LOC
    LOC = loc; base_mats(); SETS[loc]()

def camera(c):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(c['fov']); cam.clip_start = 0.02
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = T(*c['pos']); co.rotation_euler = (Vector(T(*c['look'])) - Vector(T(*c['pos']))).to_track_quat('-Z', 'Y').to_euler()

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--holdouts':
        out = {}
        for loc in SETS:
            reset(8, 10); build(loc)
        json.dump({'holdouts': HOLD, 'cams': CAMS}, open(a[1], 'w'), indent=1); print('holdouts', {k: len(v) for k, v in HOLD.items()})
    else:
        pid, out = a[0], a[1]; scale = int(a[2]) if len(a) > 2 else 100; samples = int(a[3]) if len(a) > 3 else 64
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc']); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
