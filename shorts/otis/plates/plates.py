# EP08 Elisha Otis - Blender Cycles background plates (owner 12-07 pipeline; helpers copied from cochrane/plates/plates.py).
# Coordinates in three.js convention (x right, y up, z toward camera), converted with T(x,y,z) = (x,-z,y).
# usage: python3 plates.py <plate id> <out.png> [scale%] [samples]
#        python3 plates.py --holdouts <out.json>   (holdout boxes/cylinders + cameras for the character layer)
import bpy, math, sys, json
from mathutils import Vector

T = lambda x, y, z: (x, -z, y)
# OVERSCAN (owner 12-08: camera moves): plates are rendered with a field OS x wider than the base framing in CAMS, on a
# 1440x2560 canvas; final/composite.py then pans / zooms / rolls / whips inside it (the character layer does the same).
OS = 1.25
CAMS = {
    'H1': dict(loc='fair', pos=(1.7, 1.25, 6.6), look=(0.0, 3.5, -2.0), fov=62),       # Crystal Palace wide, low (tower + crowd)
    'H2': dict(loc='fair', pos=(0.2, 4.45, 0.1), look=(0.0, 4.2, -2.0), fov=50),     # MCU Otis on the raised platform
    'H4': dict(loc='fair', pos=(0.85, 0.45, 1.3), look=(0.0, 3.6, -2.0), fov=58),        # low angle up at the platform from the dais front
    'H5': dict(loc='fair', pos=(-0.35, 1.55, -0.55), look=(0.1, 1.45, 2.2), fov=54),      # reverse: the crowd's faces looking up
    'H3': dict(loc='fair', pos=(2.75, 1.45, 0.35), look=(1.45, 1.1, -1.45), fov=50),     # MCU assistant at the rope cleat
    'F1': dict(loc='factory', pos=(0.6, 1.62, 3.6), look=(0.05, 1.25, -1.8), fov=56),   # Yonkers bed factory wide (hoist)
    'F2': dict(loc='factory', pos=(-1.05, 1.42, 0.25), look=(-0.3, 1.12, -1.35), fov=50),  # MCU worker (hoist behind)
    'F4': dict(loc='factory', pos=(-0.6, 1.65, -2.6), look=(0.95, 1.22, -0.85), fov=50),     # over the worker's shoulder onto Otis
    'F3': dict(loc='factory', pos=(0.3, 1.42, 0.78), look=(0.95, 1.12, -0.85), fov=50),    # MCU Otis (bedsteads behind)
    'W1': dict(loc='bench', pos=(0.0, 1.3, 0.62), look=(0.0, 1.22, -0.3), fov=42),        # insert: brake model (spring + toothed rails)
    'T1': dict(loc='bench', pos=(1.25, 1.24, 0.42), look=(1.25, 1.06, -0.3), fov=44),     # insert: train-brake model (wheel + shoe)
    'S1': dict(loc='store', pos=(0.45, 1.6, 3.9), look=(0.1, 1.4, -2.2), fov=54),        # 1857 Haughwout store, the first passenger elevator
    'K1': dict(loc='city', pos=(0.0, 1.6, 0.0), look=(0.0, 30.0, -60.0), fov=72),        # skyline: buildings grow taller
    'M1': dict(loc='lobby', pos=(0.05, 1.45, 0.95), look=(-0.42, 1.15, -1.6), fov=52),       # modern elevator lobby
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
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1440, 2560, scale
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


def teeth_rail(name, x, z, y0, y1, face, m, w=0.06, pitch=0.08):
    """a ratchet bar on the inner face of an upright: a backing strip + saw teeth (wedges) pointing at +x*face"""
    box(name, x - w / 2, x + w / 2, y0, y1, z - 0.05, z + 0.05, m, 0.004)
    n = int((y1 - y0) / pitch)
    for k in range(n):
        y = y0 + k * pitch
        o = cyl('tooth', 0, 0, 0, pitch * 0.55, 0.09, m, 3); o.rotation_euler = (math.pi / 2, 0, 0)
        o.location = T(x + face * w / 2, y + pitch / 2, z); o.scale = (0.7, 1, 1)

def bedstead(x, z, yaw, m, h=1.1, w=1.3):
    """an iron bedstead end (head/foot board): two posts with brass knobs, top + bottom rails, spindles"""
    o = []
    for dx in (-w / 2, w / 2):
        p = cyl('post', 0, 0, 0, 0.025, h, m, 16); p.location = T(x + dx * math.cos(yaw), h / 2, z - dx * math.sin(yaw)); o.append(p)
        sphere('knob', x + dx * math.cos(yaw), h + 0.03, z - dx * math.sin(yaw), 0.04, 'brass', 16)
    for yy in (h - 0.08, 0.35):
        r = cyl('rail', 0, 0, 0, 0.015, w, m, 12); r.rotation_euler = (0, math.pi / 2, yaw); r.location = T(x, yy, z)
    for k in range(7):
        dx = -w / 2 + w * (k + 1) / 8
        s = cyl('spin', 0, 0, 0, 0.008, h - 0.43, m, 8); s.location = T(x + dx * math.cos(yaw), 0.35 + (h - 0.43) / 2, z - dx * math.sin(yaw))
    torus('ring', x, (h + 0.35) / 2 + 0.05, z, 0.12, 0.012, 'brass', rot=(math.pi / 2, 0, -yaw))

# ---------------------------------------------------------------- sets
def fair():
    """1854 New York Crystal Palace: cast-iron + glass hall, cream/sky-blue painted iron, glass roof and dome glow,
    flags and bunting, exhibits; Otis's tall hoist tower in the middle (uprights with toothed guide rails, pulleys)."""
    M['floorf'] = checker('floorf', (0.96, 0.9, 0.76), (0.78, 0.36, 0.22), 1.0, 0.25)
    M['ironc'] = M_('ironc', (0.98, 0.84, 0.52), 0.4, 0.2); M['ironb'] = M_('ironb', (0.18, 0.48, 0.86), 0.4, 0.2)
    M['oak'] = wood('oak', (0.66, 0.4, 0.18), 0.35); M['oakS'] = wood('oakS', (0.66, 0.4, 0.18), 0.35, rot=WALLS)
    M['velvet'] = M_('velvet', (0.66, 0.06, 0.12), 0.8); M['bunt_b'] = M_('bunt_b', (0.1, 0.25, 0.7), 0.6)
    M['glow'] = M_('glow', (0, 0, 0), 1, emit=(0.62, 0.8, 1.0), estr=3.4); M['rope'] = M_('ropeM', (0.78, 0.66, 0.42), 0.9)
    box('floor', -12, 12, -0.02, 0, -10, 10, 'floorf', 0)
    # back wall: tall arched windows of glowing glass between cast-iron pilasters
    box('bw', -12, 12, 0, 1.2, -9.1, -9.0, 'ironc', 0)
    for k in range(9):
        x = -10 + k * 2.5
        box('pil', x - 0.18, x + 0.18, 0, 10, -9.0, -8.8, 'ironb', 0.02)
        if k < 8:
            box('win', x + 0.18, x + 2.32, 1.2, 9.0, -9.12, -9.08, 'glow', 0)
            for yy in (2.8, 4.6, 6.4): box('mul', x + 0.18, x + 2.32, yy - 0.03, yy + 0.03, -9.05, -9.0, 'ironc', 0)
            box('mulv', x + 1.22, x + 1.28, 1.2, 9.0, -9.05, -9.0, 'ironc', 0)
    box('gal', -12, 12, 4.4, 4.7, -9.0, -6.8, 'ironc', 0.02)            # gallery balcony
    box('fw', -12, 12, 0, 1.2, 9.0, 9.1, 'ironc', 0)                  # front wall (seen in the reverse angle H5)
    for k in range(9):
        x = -10 + k * 2.5
        box('fpil', x - 0.18, x + 0.18, 0, 10, 8.8, 9.0, 'ironb', 0.02)
        if k < 8:
            box('fwin', x + 0.18, x + 2.32, 1.2, 9.0, 9.08, 9.12, 'glow', 0)
            for yy in (2.8, 4.6, 6.4): box('fmul', x + 0.18, x + 2.32, yy - 0.03, yy + 0.03, 9.0, 9.05, 'ironc', 0)
    box('fgal', -12, 12, 4.4, 4.7, 6.8, 9.0, 'ironc', 0.02)
    for k in range(48): cyl('fbal', -11.8 + k * 0.5, 4.7, 6.85, 0.025, 0.9, 'ironb', 8)
    for k in range(34):
        x = -8.5 + k * 0.52; y = 6.6 - 0.4 * math.sin(math.pi * ((k % 11) / 10.0))
        tri = cyl('fflag', x, 0, 6.7, 0.19, 0.3, ['red', 'white', 'bunt_b'][k % 3], 3); tri.rotation_euler = (math.pi / 2, math.pi, 0); tri.location = T(x, y, 6.7)
    for x in (-6.0, 6.0):
        box('fstall', x - 1.4, x + 1.4, 0, 1.0, 5.0, 6.4, 'oak', 0.02); box('fawn', x - 1.5, x + 1.5, 2.4, 2.5, 4.8, 6.6, ['gold', 'green'][x > 0], 0.02)
    for k in range(48): cyl('bal', -11.8 + k * 0.5, 4.7, -6.85, 0.025, 0.9, 'ironb', 8)
    box('galrail', -12, 12, 5.58, 5.64, -6.9, -6.8, 'ironb', 0.01)
    # side walls (glass)
    for sx in (-12, 12):
        box('sw', sx - 0.05, sx + 0.05, 0, 10, -10, 10, 'glow', 0)
        for z in range(-9, 10, 2): box('swp', sx - 0.2 * (1 if sx < 0 else -1) - 0.12, sx + 0.12, 0, 10, z - 0.12, z + 0.12, 'ironb', 0.01)
    # roof: glass with iron ribs + the dome glow
    box('roof', -12, 12, 11.0, 11.05, -10, 10, 'glow', 0)
    for z in (-6, -2, 2, 6): torus('rib', 0, 3.0, z, 9.0, 0.08, 'ironc', rot=(math.pi / 2, 0, 0))
    for x in range(-11, 12, 2): box('rr', x - 0.05, x + 0.05, 10.9, 11.0, -10, 10, 'ironc', 0)
    # columns in the hall
    for (x, z) in ((-5.5, -5), (5.5, -5), (-5.5, 1), (5.5, 1)):
        c = lathe('col', [(0, 0), (0.28, 0), (0.28, 0.3), (0.2, 0.42), (0.17, 7.4), (0.26, 7.6), (0.3, 7.8), (0, 7.8)], 'ironb', 32); c.location = T(x, 0, z)
    # bunting + flags
    for k in range(34):
        x = -8.5 + k * 0.52; y = 6.6 - 0.4 * math.sin(math.pi * ((k % 11) / 10.0))
        tri = cyl('flag', x, 0, -6.7, 0.19, 0.3, ['red', 'white', 'bunt_b'][k % 3], 3); tri.rotation_euler = (math.pi / 2, math.pi, 0); tri.location = T(x, y, -6.7)
    for x in (-4.2, 4.2):
        cyl('pole', x, 0, -5.5, 0.035, 5.6, 'gold', 12); box('flag', x + 0.03, x + 1.3, 4.6, 5.4, -5.52, -5.48, 'red', 0.005)
        for s in range(3): box('fs', x + 0.03, x + 1.3, 4.66 + s * 0.26, 4.78 + s * 0.26, -5.48, -5.47, 'white', 0)
        box('canton', x + 0.03, x + 0.6, 5.0, 5.4, -5.475, -5.46, 'bunt_b', 0)
    # exhibit stalls left/right (background)
    for x in (-7.5, 7.5):
        box('stall', x - 1.4, x + 1.4, 0, 1.0, -5.2, -3.6, 'oak', 0.02); box('awn', x - 1.5, x + 1.5, 2.4, 2.5, -5.3, -3.4, ['red', 'bunt_b'][x > 0], 0.02)
        for k in range(4): cyl('jar', x - 0.9 + 0.6 * k, 1.0, -4.4, 0.12, 0.34, 'glass', 24)
        box('crate', x - 1.0, x - 0.2, 0, 0.7, -2.6, -1.8, 'oak', 0.02)
    # THE TOWER: a low dais, two tall uprights with ratchet bars on their inner faces, cross-head with pulleys, back braces
    box('dais', -1.7, 1.7, 0, 0.12, -3.2, -0.8, 'oak', 0.02); box('daisdrape', -1.72, 1.72, 0.0, 0.12, -0.82, -0.78, 'velvet', 0.01)
    for sx in (-1, 1):
        x = sx * 1.0
        box('upright', x - 0.08, x + 0.08, 0.12, 8.2, -2.08, -1.92, 'oak', 0.012)
        teeth_rail('rack', x - sx * 0.11, -2.0, 0.3, 8.0, -sx, 'iron')
        br = box('brace', -0.05, 0.05, 0, 4.2, -0.05, 0.05, 'oakS', 0.008); br.location = T(x, 2.05, -2.9); br.rotation_euler = (math.radians(-17), 0, 0)
    box('cross', -1.25, 1.25, 8.2, 8.45, -2.12, -1.88, 'oak', 0.015)
    for px in (0.0, 1.32):
        w = torus('pulley', px, 8.6, -2.0, 0.16, 0.035, 'iron', rot=(math.pi / 2, 0, 0)); cyl('axle', px, 8.6, -2.0, 0.03, 0.1, 'steel', 12).rotation_euler = (math.pi / 2, 0, 0)
    box('arm', 0.0, 1.5, 8.45, 8.55, -2.06, -1.94, 'iron', 0.01)
    # the cleat post where the rope is tied off (assistant + axe stand here)
    box('cleatpost', 1.26, 1.4, 0.0, 1.5, -2.07, -1.93, 'oak', 0.01); box('cleat', 1.22, 1.44, 1.05, 1.1, -1.95, -1.9, 'iron', 0.006)
    box('chop', 1.45, 1.95, 0, 0.5, -1.9, -1.4, 'oak', 0.02)  # chopping block
    # rope stanchions keeping the crowd back
    for x in (-2.2, -1.1, 0.0, 1.1, 2.2):
        cyl('stan', x, 0, 0.1, 0.03, 0.95, 'brass', 16); sphere('stk', x, 0.97, 0.1, 0.045, 'brass', 16)
    box('cord', -2.2, 2.2, 0.86, 0.89, 0.085, 0.115, 'velvet', 0.01)  # straight velvet cord (swag tori read as rings)
    world((0.86, 0.92, 1.0), 0.9)
    sun((0.35, -0.85, -0.3), 3.2)
    area((0, 10.5, -2), (0, 0, -2), 12.0, 2200, (1.0, 0.98, 0.95))
    area((1.0, 3.2, 6.5), (0, 2.0, -2.0), 4.0, 600, (1.0, 0.96, 0.9))
    area((0.6, 5.2, 1.2), (0, 4.3, -2.0), 2.0, 240, (1.0, 0.96, 0.92))
    area((-4, 3, 0), (0, 1.5, -2.0), 3.0, 260, (0.95, 0.97, 1.0))
    hold('box', x=[-1.08, -0.92], y=[0, 8.2], z=[-2.08, -1.92]); hold('box', x=[0.92, 1.08], y=[0, 8.2], z=[-2.08, -1.92])
    hold('box', x=[1.26, 1.4], y=[0, 1.5], z=[-2.07, -1.93]); hold('box', x=[1.45, 1.95], y=[0, 0.5], z=[-1.9, -1.4])
    hold('box', x=[-1.7, 1.7], y=[0, 0.12], z=[-3.2, -0.8])

def factory():
    """1852 Yonkers bedstead factory: whitewashed brick, tall sunny windows, plank floor, beams, an open hoist with a
    heavy machine in a crate going upstairs, iron bedsteads stacked, a wood-turning lathe"""
    M['floor'] = wood('floor', (0.76, 0.54, 0.3), 0.45, 6, planks=3.0)
    M['brickB'] = tiles('brickB', (0.8, 0.42, 0.28), (0.72, 0.36, 0.24), (0.9, 0.84, 0.74), 4, 0.8, 0.3, w=0.24, h=0.075, rot=WALLB)
    M['brickS'] = tiles('brickS', (0.8, 0.42, 0.28), (0.72, 0.36, 0.24), (0.9, 0.84, 0.74), 4, 0.8, 0.3, w=0.24, h=0.075, rot=WALLS)
    M['beam'] = wood('beam', (0.55, 0.33, 0.15), 0.5); M['oak'] = wood('oak', (0.66, 0.4, 0.18), 0.35)
    M['green'] = M_('greenp', (0.16, 0.5, 0.36), 0.45); M['bediron'] = M_('bediron', (0.14, 0.2, 0.32), 0.35, 0.5)
    M['redp'] = M_('redp', (0.78, 0.2, 0.14), 0.45); M['rope'] = M_('ropeM', (0.78, 0.66, 0.42), 0.9)
    box('floor', -4, 4, -0.02, 0, -3.2, 5, 'floor', 0); box('ceil', -4, 4, 3.4, 3.46, -3.2, 5, 'beam', 0)
    for z in (-2.4, -0.8, 0.8, 2.4): box('beamc', -4, 4, 3.1, 3.4, z - 0.1, z + 0.1, 'beam', 0.01)
    box('bw', -4, 4, 0, 3.4, -3.26, -3.2, 'brickB', 0); box('rw', 3.94, 4.0, 0, 3.4, -3.2, 5, 'brickS', 0)
    box('fw', -4, 4, 0, 3.4, 5.0, 5.06, 'brickB', 0); box('fwains', -4, 4, 0, 0.9, 4.97, 5.0, 'green', 0.004)  # front wall (reverse angle F4)
    box('wains', -4, 4, 0, 0.9, -3.2, -3.17, 'green', 0.004)
    # left wall with three tall sunny windows
    box('lw', -4.06, -4.0, 0, 0.8, -3.2, 5, 'brickS', 0); box('lw', -4.06, -4.0, 2.8, 3.4, -3.2, 5, 'brickS', 0)
    for (z0, z1) in ((-3.2, -2.4), (-1.3, -0.6), (0.5, 1.2), (2.3, 5)): box('lwp', -4.06, -4.0, 0.8, 2.8, z0, z1, 'brickS', 0)
    for (z0, z1) in ((-2.4, -1.3), (-0.6, 0.5), (1.2, 2.3)):
        box('skyw', -9, -8.9, 0, 6, z0 - 2, z1 + 2, 'sky', 0)
        for zz in (z0, (z0 + z1) / 2, z1): box('mv', -4.04, -3.98, 0.8, 2.8, zz - 0.025, zz + 0.025, 'white', 0.004)
        for yy in (0.8, 1.47, 2.13, 2.8): box('mh', -4.04, -3.98, yy - 0.025, yy + 0.025, z0, z1, 'white', 0.004)
    # the hoist (back wall, x -0.5..0.9): two posts, a top beam through a hole in the ceiling, platform with a crated machine
    for x in (-0.55, 0.95): box('hpost', x - 0.07, x + 0.07, 0, 3.4, -2.75, -2.61, 'beam', 0.01)
    box('hbeam', -0.65, 1.05, 2.95, 3.1, -2.75, -2.61, 'beam', 0.01)
    box('hplat', -0.45, 0.85, 0.06, 0.14, -2.9, -1.95, 'oak', 0.01)
    box('crateM', -0.25, 0.65, 0.14, 0.9, -2.75, -2.1, 'oak', 0.02)
    for yy in (0.3, 0.75): box('slat', -0.27, 0.67, yy, yy + 0.06, -2.1, -2.08, 'beam', 0.004)
    gw = torus('gear', 0.2, 1.08, -2.42, 0.17, 0.04, 'iron', rot=(math.pi / 2, 0, 0)); box('mach', -0.05, 0.45, 0.9, 1.0, -2.6, -2.25, 'iron', 0.01)
    for (x, z) in ((-0.43, -2.88), (0.83, -2.88), (-0.43, -1.97), (0.83, -1.97)):
        c = cyl('chain', 0, 0, 0, 0.008, 1.0, 'iron', 6); c.location = T(x * 0.7 + 0.06, 1.28, z * 0.5 - 1.2); c.rotation_euler = ((z + 2.42) * 0.5, 0, -(x - 0.2) * 0.4)
    cyl('hook', 0.2, 1.78, -2.42, 0.04, 0.1, 'iron', 12)
    cyl('rope', 0.2, 1.85, -2.42, 0.016, 1.6, 'rope', 10)
    box('sign', 1.2, 2.3, 1.8, 2.25, -3.19, -3.16, 'redp', 0.01)
    text('BEDSTEADS', 1.75, 1.97, -3.155, 0.14, 'white', rot=(math.pi / 2, 0, 0))
    # bedsteads stacked against the right wall + one assembled bed
    for k in range(5): bedstead(3.75 - 0.08 * k, -2.2 + 0.25 * k, math.pi / 2, 'bediron', 1.15 - 0.03 * (k % 2), 1.3)
    for k in range(3): bedstead(2.3 + 0.12 * k, -2.95, 0, ['bediron', 'redp', 'green'][k], 1.0, 1.2)
    # wood-turning lathe on a bench, spindles, sawdust
    box('lbench', -3.6, -2.2, 0.82, 0.9, -1.6, -0.9, 'oak', 0.01)
    for x in (-3.5, -2.3):
        for z in (-1.5, -1.0): box('lbl', x - 0.04, x + 0.04, 0, 0.82, z - 0.04, z + 0.04, 'oak', 0.006)
    box('head', -3.5, -3.3, 0.9, 1.15, -1.35, -1.15, 'iron', 0.01); box('tail', -2.55, -2.4, 0.9, 1.1, -1.32, -1.18, 'iron', 0.01)
    sp = lathe('spindle', [(0, 0), (0.03, 0), (0.045, 0.1), (0.03, 0.2), (0.05, 0.35), (0.03, 0.5), (0.045, 0.7), (0.03, 0.8), (0, 0.8)], 'oak', 24); sp.rotation_euler = (0, math.pi / 2, 0); sp.location = T(-3.3, 1.05, -1.25)
    for k in range(6):
        s2 = lathe('sp2', [(0, 0), (0.022, 0), (0.034, 0.1), (0.022, 0.25), (0.034, 0.45), (0.022, 0.6), (0, 0.6)], 'oak', 16); s2.rotation_euler = (math.pi / 2, 0, 0.1 * k); s2.location = T(-3.4 + 0.15 * k, 0.92, -0.95)
    torus('belt', -3.4, 2.0, -1.25, 0.9, 0.012, 'rubber', rot=(0, math.pi / 2, 0)).scale = (1, 1, 1)
    cyl('lineshaft', 0, 0, 0, 0.03, 8, 'steel', 12).rotation_euler = (0, math.pi / 2, 0)
    bpy.context.object.location = T(0, 2.95, -1.25)
    # crates + barrels front right
    box('cr', 2.2, 2.9, 0, 0.6, 0.6, 1.3, 'oak', 0.02); box('cr2', 2.4, 2.9, 0.6, 1.0, 0.75, 1.2, 'oak', 0.02)
    b = lathe('barrel', [(0, 0), (0.26, 0), (0.3, 0.35), (0.26, 0.7), (0, 0.7)], 'oak', 32); b.location = T(-2.9, 0, 1.4)
    world((0.85, 0.9, 1.0), 0.6)
    sun((0.85, -0.55, 0.2), 5.0)
    area((-3.8, 1.8, -0.5), (0.5, 1.0, -1.0), 3.0, 520, (1.0, 0.96, 0.88), 2.2)
    area((0.6, 2.6, 3.6), (0, 1.2, -1.5), 3.0, 260, (1.0, 0.96, 0.9))
    area((0.5, 3.0, -1.0), (0.5, 0, -1.0), 3.0, 220, (1.0, 0.97, 0.92))
    hold('box', x=[-0.62, 1.02], y=[0, 3.4], z=[-2.75, -2.61]); hold('box', x=[-0.45, 0.85], y=[0, 0.9], z=[-2.9, -1.95])
    hold('box', x=[-3.6, -2.2], y=[0, 0.9], z=[-1.6, -0.9])

def bench():
    """Otis's workbench under a sunny window: a working brake model (two uprights with ratchet bars), a train-brake
    model (red spoked wheel on a rail stub with an iron brake shoe on a lever), drawings, tools"""
    M['benchw'] = wood('benchw', (0.6, 0.36, 0.16), 0.4); M['oak'] = wood('oak', (0.7, 0.45, 0.22), 0.35)
    M['wallp'] = plaster('wallp', (0.95, 0.88, 0.7)); M['redw'] = M_('redw', (0.82, 0.12, 0.1), 0.35, 0.2)
    M['bp'] = M_('bp', (0.16, 0.38, 0.78), 0.7)
    box('floor', -3, 3, -0.02, 0, -2, 3, M_('fl', (0.55, 0.35, 0.18), 0.5), 0)
    box('wall', -3, 3, 0, 3, -0.9, -0.85, 'wallp', 0)
    box('top', -0.8, 2.0, 0.84, 0.92, -0.85, -0.1, 'benchw', 0.012); box('front', -0.8, 2.0, 0.7, 0.84, -0.14, -0.1, 'benchw', 0.006)
    box('peg', -0.8, 2.0, 1.75, 2.4, -0.85, -0.83, 'oak', 0.006)
    for k in range(6):
        x = -0.6 + k * 0.48
        box('tool', x - 0.015, x + 0.015, 1.85, 2.25, -0.83, -0.81, 'oak', 0.004); box('toolh', x - 0.06, x + 0.06, 2.2, 2.27, -0.83, -0.8, 'iron', 0.004)
    # window above the bench (right part)
    box('wfr', 0.7, 1.9, 1.05, 1.7, -0.86, -0.84, 'white', 0.004); box('sky', 0.76, 1.84, 1.11, 1.64, -0.87, -0.865, 'sky', 0)
    # BRAKE MODEL (x 0): base board, two uprights with ratchet bars on their inner faces, cross-head with a little pulley
    box('mbase', -0.3, 0.3, 0.92, 0.95, -0.45, -0.15, 'oak', 0.006)
    for sx in (-1, 1):
        x = sx * 0.21
        box('mup', x - 0.02, x + 0.02, 0.95, 1.62, -0.32, -0.28, 'oak', 0.004)
        teeth_rail('mrack', x - sx * 0.026, -0.3, 0.97, 1.6, -sx, 'iron', w=0.012, pitch=0.03)
    box('mcross', -0.25, 0.25, 1.62, 1.66, -0.33, -0.27, 'oak', 0.004)
    torus('mpul', 0, 1.7, -0.3, 0.035, 0.008, 'brass', rot=(math.pi / 2, 0, 0))
    # drawings + pencil
    box('draw', -0.75, -0.35, 0.921, 0.923, -0.7, -0.3, 'bp', 0.001, rot=(0, 0, 0.15))
    for k in range(4): box('dl', -0.7, -0.42, 0.9235, 0.924, -0.62 + 0.07 * k, -0.615 + 0.07 * k, 'white', 0, rot=(0, 0, 0.15))
    # TRAIN-BRAKE MODEL (x 1.25): rail stub, red spoked wheel, brake shoe on a lever
    box('rail', 1.0, 1.5, 0.92, 0.95, -0.33, -0.29, 'steel', 0.003); box('tie', 1.05, 1.45, 0.92, 0.935, -0.4, -0.22, 'oak', 0.003)
    wx, wy, wz = 1.22, 0.95 + 0.14, -0.31
    torus('tyre', wx, wy, wz, 0.13, 0.016, 'steel', rot=(math.pi / 2, 0, 0)); torus('rim', wx, wy, wz, 0.115, 0.012, 'redw', rot=(math.pi / 2, 0, 0))
    cyl('hub', wx, wy, wz, 0.03, 0.06, 'redw', 16).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(wx, wy, wz)
    for k in range(10):
        s = cyl('spk', 0, 0, 0, 0.006, 0.22, 'redw', 8); s.rotation_euler = (0, k * math.pi / 10, 0); s.location = T(wx, wy, wz)
    box('shoe', 1.36, 1.39, 1.02, 1.16, -0.335, -0.285, 'iron', 0.004)
    lv = box('lever', 1.385, 1.405, 1.0, 1.42, -0.32, -0.3, 'iron', 0.003); lv.rotation_euler = (0, math.radians(-12), 0)
    sphere('lk', 1.43, 1.42, -0.31, 0.015, 'brass', 12)
    world((0.85, 0.9, 1.0), 0.6)
    sun((0.6, -0.7, 0.5), 4.0)
    area((0.0, 1.9, 0.9), (0, 1.1, -0.3), 1.2, 90, (1.0, 0.96, 0.9))
    area((1.3, 1.9, 0.7), (1.25, 1.0, -0.3), 1.0, 70, (1.0, 0.96, 0.9))
    area((-1.2, 1.5, 0.2), (0.3, 1.1, -0.3), 1.0, 60, (0.9, 0.95, 1.0))
    hold('box', x=[-0.23, -0.19], y=[0.95, 1.62], z=[-0.32, -0.28]); hold('box', x=[0.19, 0.23], y=[0.95, 1.62], z=[-0.32, -0.28])
    hold('box', x=[-0.8, 2.0], y=[0, 0.92], z=[-0.85, -0.1])

def store():
    """March 1857, E.V. Haughwout's store on Broadway: cream + gold, white cast-iron columns, chandeliers, glass cases of
    china and silver, red carpet, the first passenger elevator car (panelled wood, lit inside, brass gate folded open)"""
    M['wallc'] = plaster('wallc', (0.97, 0.92, 0.8)); M['carpet'] = M_('carpet', (0.66, 0.1, 0.14), 0.85)
    M['floors'] = checker('floors', (0.95, 0.93, 0.88), (0.3, 0.3, 0.34), 1.6, 0.15)
    M['mahog'] = wood('mahog', (0.45, 0.16, 0.08), 0.3); M['mahogB'] = wood('mahogB', (0.45, 0.16, 0.08), 0.3, rot=WALLB)
    M['col'] = M_('colw', (0.96, 0.95, 0.92), 0.35); M['warm'] = M_('warm', (0, 0, 0), 1, emit=(1.0, 0.85, 0.6), estr=6.0)
    box('floor', -5, 5, -0.02, 0, -3.5, 6, 'floors', 0); box('carpet', -0.6, 1.0, 0, 0.006, -1.5, 4.5, 'carpet', 0.002)
    box('ceil', -5, 5, 3.8, 3.86, -3.5, 6, M_('ceil', (0.97, 0.95, 0.88), 0.8), 0)
    box('bw', -5, 5, 0, 3.8, -3.56, -3.5, 'wallc', 0); box('lw', -5.06, -5, 0, 3.8, -3.5, 6, 'wallc', 0); box('rw', 5, 5.06, 0, 3.8, -3.5, 6, 'wallc', 0)
    box('cornice', -5, 5, 3.55, 3.8, -3.5, -3.3, 'gold', 0.02)
    box('dado', -5, 5, 0, 0.9, -3.5, -3.46, 'mahogB', 0.01)
    for x in (-3.5, -1.8, 2.2, 3.8):  # framed mirrors/pictures
        box('frame', x - 0.45, x + 0.45, 1.5, 2.7, -3.48, -3.44, 'gold', 0.012); box('mirror', x - 0.38, x + 0.38, 1.57, 2.63, -3.44, -3.43, M_('mir', (0.85, 0.9, 0.95), 0.05, 1.0), 0)
    for (x, z) in ((-2.4, -1.0), (2.8, -1.0), (-2.4, 2.4), (2.8, 2.4)):
        c = lathe('col', [(0, 0), (0.2, 0), (0.2, 0.25), (0.14, 0.35), (0.12, 3.3), (0.18, 3.5), (0.24, 3.6), (0.24, 3.8), (0, 3.8)], 'col', 32); c.location = T(x, 0, z)
        torus('cap', x, 3.45, z, 0.15, 0.03, 'gold')
    # chandeliers
    for (x, z) in ((0.2, -0.5), (0.2, 2.5)):
        cyl('chst', x, 3.0, z, 0.015, 0.8, 'gold', 8); torus('chr', x, 3.0, z, 0.35, 0.02, 'gold')
        for k in range(6): sphere('bulb', x + 0.35 * math.cos(k * 1.047), 3.08, z + 0.35 * math.sin(k * 1.047), 0.05, 'warm', 12)
    # glass display cases left and right with china and silver
    for sx in (-1, 1):
        x0 = -3.9 if sx < 0 else 2.0
        box('case', x0, x0 + 1.9, 0, 0.75, -2.2, -1.5, 'mahog', 0.012); box('cglass', x0 + 0.02, x0 + 1.88, 0.75, 1.15, -2.18, -1.52, 'glass', 0.004)
        box('ctop', x0, x0 + 1.9, 1.15, 1.18, -2.2, -1.5, 'mahog', 0.006)
        for k in range(6):
            cup(x0 + 0.2 + k * 0.3, 0.76, -1.85, 'china', 0.045)
        for k in range(3):
            p = lathe('pitcher', [(0, 0), (0.05, 0), (0.07, 0.08), (0.05, 0.16), (0.06, 0.2), (0, 0.2)], 'steel', 24); p.location = T(x0 + 0.4 + k * 0.55, 1.18, -1.85)
        hold('box', x=[x0, x0 + 1.9], y=[0, 1.2], z=[-2.2, -1.5])
    # THE ELEVATOR CAR at the back (x -0.6..1.0, z -3.45..-2.35): panelled, lit inside, gate open, sign above
    cx0, cx1, cz0, cz1 = -0.6, 1.0, -3.45, -2.4
    box('cback', cx0, cx1, 0.1, 2.5, cz0, cz0 + 0.05, 'mahogB', 0.01)
    box('cside', cx0, cx0 + 0.06, 0.1, 2.5, cz0, cz1, 'mahog', 0.01); box('cside', cx1 - 0.06, cx1, 0.1, 2.5, cz0, cz1, 'mahog', 0.01)
    box('croof', cx0 - 0.05, cx1 + 0.05, 2.5, 2.62, cz0, cz1 + 0.05, 'mahog', 0.012); box('cfloor', cx0, cx1, 0.0, 0.1, cz0, cz1, 'mahog', 0.01)
    for k in range(3): box('panel', cx0 + 0.15 + k * 0.48, cx0 + 0.55 + k * 0.48, 0.4, 2.1, cz0 + 0.05, cz0 + 0.07, 'gold', 0.004)
    box('clamp', cx0 + 0.3, cx1 - 0.3, 2.3, 2.4, cz0 + 0.2, cz0 + 0.3, 'warm', 0.01)
    box('bench', cx0 + 0.1, cx1 - 0.1, 0.1, 0.5, cz0 + 0.05, cz0 + 0.4, 'carpet', 0.02)
    for k in range(9):  # folded brass gate at the left jamb
        box('gate', cx0 - 0.12 + 0.012 * k, cx0 - 0.1 + 0.012 * k, 0.1, 2.4, cz1 - 0.02, cz1 + 0.02, 'brass', 0.002)
    box('shaftL', cx0 - 0.3, cx0 - 0.15, 0, 3.8, cz0, cz1 + 0.1, 'col', 0.01); box('shaftR', cx1 + 0.15, cx1 + 0.3, 0, 3.8, cz0, cz1 + 0.1, 'col', 0.01)
    box('lint', cx0 - 0.3, cx1 + 0.3, 2.7, 3.2, cz1 - 0.05, cz1 + 0.1, 'mahog', 0.01)
    text('PASSENGER  ELEVATOR', 0.2, 2.86, cz1 + 0.105, 0.13, 'gold', rot=(math.pi / 2, 0, 0))
    world((0.9, 0.9, 0.95), 0.6)
    sun((0.4, -0.7, -0.5), 2.5)
    area((0.2, 3.7, 0.5), (0.2, 0, 0.5), 5.0, 900, (1.0, 0.95, 0.85))
    area((0.6, 2.6, 4.2), (0.1, 1.3, -2.0), 3.0, 380, (1.0, 0.96, 0.9))
    area((0.2, 2.3, -3.0), (0.2, 1.0, -2.6), 1.0, 60, (1.0, 0.85, 0.6))
    hold('box', x=[cx0, cx1], y=[0, 0.1], z=[cz0, cz1]); hold('box', x=[cx0 - 0.3, cx0 + 0.06], y=[0, 3.8], z=[cz0, cz1 + 0.1]); hold('box', x=[cx1 - 0.06, cx1 + 0.3], y=[0, 3.8], z=[cz0, cz1 + 0.1])

def city():
    """today: a bright plaza looking up at towers of every height (glass, brick, art-deco tops)"""
    import random; random.seed(8)
    M['plaza'] = tiles('plaza', (0.86, 0.84, 0.8), (0.8, 0.78, 0.74), (0.6, 0.58, 0.55), 0.6)
    box('ground', -200, 200, -0.02, 0, -400, 20, 'plaza', 0)
    pal = [(0.35, 0.62, 0.95), (0.95, 0.75, 0.45), (0.85, 0.38, 0.28), (0.92, 0.92, 0.95), (0.25, 0.7, 0.72), (0.98, 0.82, 0.35)]
    for i, c in enumerate(pal):
        M[f'twB{i}'] = tiles(f'twB{i}', c, tuple(v * 0.9 for v in c), tuple(v * 0.5 for v in c), 0.3, 0.25, 0.1, w=0.5, h=0.5, rot=WALLB)
        M[f'twS{i}'] = tiles(f'twS{i}', c, tuple(v * 0.9 for v in c), tuple(v * 0.5 for v in c), 0.3, 0.25, 0.1, w=0.5, h=0.5, rot=WALLS)
    def tower(x, z, w, h, i):
        box('tf', x - w / 2, x + w / 2, 0, h, z + w / 2 - 0.2, z + w / 2, f'twB{i}', 0); box('tb', x - w / 2, x + w / 2, 0, h, z - w / 2, z - w / 2 + 0.2, f'twB{i}', 0)
        box('tl', x - w / 2, x - w / 2 + 0.2, 0, h, z - w / 2, z + w / 2, f'twS{i}', 0); box('tr', x + w / 2 - 0.2, x + w / 2, 0, h, z - w / 2, z + w / 2, f'twS{i}', 0)
        box('tt', x - w / 2, x + w / 2, h - 0.2, h, z - w / 2, z + w / 2, f'twB{i}', 0)
    k = 0
    for side in (-1, 1):
        z = -14
        while z > -260:
            w = 10 + random.random() * 9; h = 40 + random.random() * 160 + (-z) * 0.3
            x = side * (11 + w / 2 + random.random() * 3); tower(x, z - w / 2, w, h, k % 6)
            if k % 3 == 0: box('crown', x - w * 0.3, x + w * 0.3, h, h + w * 0.7, z - w / 2 - w * 0.3, z - w / 2 + w * 0.3, f'twB{k % 6}', 0); cyl('spire', x, h + w * 0.7, z - w / 2, 0.4, w * 1.4, 'steel', 8, 0.05)
            z -= w + 2 + random.random() * 6; k += 1
    for j in range(5):  # far end of the avenue
        x = (j - 2) * 14; w = 12; h = 160 + 60 * ((j * 7) % 3); tower(x, -300, w, h, (j + 2) % 6)
    for k in range(6): sphere('cloud', -60 + k * 25, 260 + 25 * (k % 2), -330, 20 + 5 * (k % 3), 'white', 16)
    for (x, z) in ((-6, -8), (6, -10)): cyl('tree', x, 0, z, 0.2, 3, 'oak' if 'oak' in M else 'iron', 8); sphere('crownT', x, 4, z, 1.8, 'leaf', 16)
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(50); sky.sun_rotation = math.radians(200)
    except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.6
    sun((0.4, -0.8, 0.45), 4.5)

def lobby():
    """today: a bright office lobby, pale marble floor, warm wood wall, two brushed-steel elevator doors in brass
    frames (left one open, cab lit), floor indicator, call buttons, a plant"""
    M['marble'] = plaster('marbleF', (0.9, 0.82, 0.7), 0.12); M['woodw'] = wood('woodw', (0.72, 0.48, 0.28), 0.35, 5, rot=WALLB)
    M['ss'] = M_('ss', (0.82, 0.83, 0.85), 0.22, 1.0); M['cab'] = M_('cabw', (0.9, 0.85, 0.75), 0.3)
    M['led'] = M_('led', (0, 0, 0), 1, emit=(1.0, 0.55, 0.15), estr=8.0); M['warm'] = M_('warm', (0, 0, 0), 1, emit=(1.0, 0.95, 0.85), estr=5.0)
    box('floor', -4, 4, -0.02, 0, -2.6, 4, 'marble', 0); box('ceil', -4, 4, 3.2, 3.25, -2.6, 4, 'white', 0)
    box('bw', -4, 4, 0, 3.2, -2.66, -2.6, 'woodw', 0); box('lw', -4.06, -4, 0, 3.2, -2.6, 4, M_('lwm', (0.3, 0.66, 0.68), 0.6), 0)
    box('rw', 4, 4.06, 0, 3.2, -2.6, 4, M_('rwm', (0.3, 0.66, 0.68), 0.6), 0)
    for (x0, opened) in ((-1.25, True), (0.45, False)):
        x1 = x0 + 1.1
        box('frame', x0 - 0.1, x1 + 0.1, 0, 2.35, -2.6, -2.52, 'brass', 0.01)
        if opened:
            box('cabB', x0, x1, 0, 2.25, -3.9, -3.85, 'cab', 0); box('cabL', x0 - 0.02, x0, 0, 2.25, -3.9, -2.6, 'cab', 0); box('cabR', x1, x1 + 0.02, 0, 2.25, -3.9, -2.6, 'cab', 0)
            box('cabF', x0, x1, 0, 0.01, -3.9, -2.6, 'marble', 0); box('cabC', x0, x1, 2.25, 2.27, -3.9, -2.6, 'warm', 0)
            box('rail', x0 + 0.05, x1 - 0.05, 0.9, 0.94, -3.84, -3.8, 'ss', 0.01)
            box('dl', x0 - 0.5, x0, 0, 2.25, -2.58, -2.55, 'ss', 0.004); box('dr', x1, x1 + 0.5, 0, 2.25, -2.58, -2.55, 'ss', 0.004)
            box('sill', x0, x1, 0, 0.012, -2.62, -2.45, 'ss', 0.002)
        else:
            box('dl', x0, (x0 + x1) / 2 - 0.004, 0, 2.25, -2.58, -2.55, 'ss', 0.004); box('dr', (x0 + x1) / 2 + 0.004, x1, 0, 2.25, -2.58, -2.55, 'ss', 0.004)
        box('ind', (x0 + x1) / 2 - 0.25, (x0 + x1) / 2 + 0.25, 2.5, 2.7, -2.6, -2.56, 'ink', 0.01)
        text('▲ 87' if opened else '12', (x0 + x1) / 2, 2.55, -2.555, 0.11, 'led', rot=(math.pi / 2, 0, 0))
    text('OTIS', -0.7, 2.38, -2.515, 0.07, 'ink', rot=(math.pi / 2, 0, 0))
    box('cbp', 0.05, 0.25, 1.0, 1.35, -2.6, -2.58, 'ss', 0.006)
    for y in (1.1, 1.24): cyl('btn', 0.15, y, -2.58, 0.03, 0.02, 'led', 16).rotation_euler = (math.pi / 2, 0, 0)
    cyl('pot', 2.4, 0, -2.1, 0.28, 0.6, M_('potw', (0.95, 0.95, 0.93), 0.4), 32, 0.22)
    for k in range(9):
        lf = cyl('frond', 0, 0, 0, 0.03, 1.1, 'leaf', 6); lf.rotation_euler = (math.radians(30), 0, k * 0.7); lf.location = T(2.4 + 0.15 * math.cos(k * 0.7), 1.0, -2.1 + 0.15 * math.sin(k * 0.7))
    for x in (-2.5, 0.0, 2.5): box('dl', x - 0.6, x + 0.6, 3.17, 3.2, -1.0, -0.4, 'warm', 0)
    world((0.9, 0.93, 1.0), 0.7)
    sun((0.6, -0.6, 0.6), 2.0)
    area((0.0, 3.1, 0.0), (0, 0, -0.5), 4.0, 600, (1.0, 0.97, 0.92))
    area((0.6, 2.4, 3.6), (0, 1.2, -2), 3.0, 260, (1.0, 0.96, 0.9))
    hold('box', x=[-1.35, -1.25], y=[0, 2.35], z=[-2.6, -2.52]); hold('box', x=[-0.15, -0.05], y=[0, 2.35], z=[-2.6, -2.52])

SETS = dict(fair=fair, factory=factory, bench=bench, store=store, city=city, lobby=lobby)

def build(loc):
    global LOC
    LOC = loc; M.clear(); base_mats(); SETS[loc]()

def camera(c):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = 2 * math.atan(OS * math.tan(math.radians(c['fov']) / 2)); cam.clip_start = 0.02; cam.clip_end = 1000
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = T(*c['pos']); co.rotation_euler = (Vector(T(*c['look'])) - Vector(T(*c['pos']))).to_track_quat('-Z', 'Y').to_euler()

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--holdouts':
        for loc in SETS:
            reset(8, 10); build(loc)
        json.dump({'holdouts': HOLD, 'cams': CAMS}, open(a[1], 'w'), indent=1); print('holdouts', {k: len(v) for k, v in HOLD.items()})
    else:
        pid, out = a[0], a[1]; scale = int(a[2]) if len(a) > 2 else 100; samples = int(a[3]) if len(a) > 3 else 64
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc']); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
