# EP09 Earl Bakken - Blender Cycles background plates (owner 12-07 pipeline; helpers from otis/plates/plates.py).
# usage: python3 plates.py <plate id> <out.png> [scale%] [samples] | python3 plates.py --holdouts <out.json>
import bpy, math, sys, json
from mathutils import Vector

T = lambda x, y, z: (x, -z, y)
# OVERSCAN (owner 12-08: camera moves): plates are rendered with a field OS x wider than the base framing in CAMS, on a
# 1440x2560 canvas; final/composite.py then pans / zooms / rolls / whips inside it (the character layer does the same).
OS = 1.25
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
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = float(__import__('os').environ.get('EXPO', '-0.62'))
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

# ================================================================ EP09 Earl Bakken - sets
CAMS = {
    'A1': dict(loc='ward', pos=(0.95, 1.5, 2.5), look=(-0.45, 0.95, -2.3), fov=60),       # 1957 recovery ward wide: bed, cart pacemaker, cord to the wall
    'A2': dict(loc='ward', pos=(-1.45, 0.48, -2.1), look=(-2.0, 0.3, -2.98), fov=46),     # insert: the plug in the wall socket, cord to the cart
    'A3': dict(loc='ward', pos=(1.25, 1.42, -0.1), look=(0.75, 1.3, -1.7), fov=50),       # MCU at the bedside (Lillehei, later Bakken)
    'A4': dict(loc='ward', pos=(-1.75, 1.38, -1.05), look=(-0.15, 0.98, -2.45), fov=50),  # over the cart box to the child in bed
    'D1': dict(loc='ward', pos=(0.95, 1.5, 2.5), look=(-0.45, 0.95, -2.3), fov=60, dark=True),     # blackout: same as A1
    'D2': dict(loc='ward', pos=(1.25, 1.42, -0.1), look=(0.75, 1.3, -1.7), fov=50, dark=True),     # blackout: same as A3
    'G1': dict(loc='garage', pos=(0.55, 1.5, 1.5), look=(-0.35, 1.05, -2.4), fov=58),     # Bakken's garage shop wide (TVs, bench)
    'G2': dict(loc='garage', pos=(0.3, 1.42, -0.3), look=(-0.1, 1.3, -1.95), fov=50),      # MCU Bakken at the bench
    'G3': dict(loc='garage', pos=(0.56, 1.36, -1.98), look=(0.56, 0.93, -2.6), fov=46),    # insert: the magazine + the metronome (+ the new pacemaker)
    'G4': dict(loc='garage', pos=(1.06, 1.25, -2.08), look=(1.06, 0.93, -2.6), fov=42),  # insert: the ledger, $8.00
    'G5': dict(loc='garage', pos=(-1.15, 1.35, -0.3), look=(-2.25, 0.75, -2.35), fov=52),  # insert: the stack of TV sets being repaired
    'G6': dict(loc='garage', pos=(0.66, 1.2, -2.1), look=(0.74, 1.02, -2.62), fov=46),   # insert: the ticking metronome
    'L1': dict(loc='lab', pos=(0.55, 1.5, 1.7), look=(0.0, 0.98, -0.6), fov=54),         # animal lab: the dog on the table
    'M1': dict(loc='campus', pos=(0.6, 1.1, 4.5), look=(-0.2, 7.0, -30.0), fov=62),      # today: the little garage in front of a glass giant
    'T1': dict(loc='theater', pos=(0.1, 1.0, -0.72), look=(0.0, 0.92, 0.4), fov=50),    # 1931: kid Earl in the cinema, face lit by the screen
    'T2': dict(loc='theater', pos=(0.35, 1.25, 1.9), look=(0.0, 2.6, -6.0), fov=56),     # the screen: lightning and a lab tower, rows of heads
    'K1': dict(loc='lanai', pos=(0.45, 1.42, 0.65), look=(0.0, 1.3, -1.0), fov=52),      # Hawaii: old Bakken on his lanai
}

def bed(cx, w, z0, z1, top, frame, blanket, kid_hold=True):
    """1950s hospital bed: white tube frame head/foot boards, mattress, striped blanket, pillow"""
    x0, x1 = cx - w / 2, cx + w / 2
    for (z, h) in ((z0 + 0.04, 1.15), (z1 - 0.04, 0.9)):
        for x in (x0 + 0.03, x1 - 0.03): cyl('bpost', x, 0, z, 0.025, h, frame, 16); sphere('bknob', x, h, z, 0.035, frame, 12)
        for yy in (h - 0.06, top + 0.02):
            r = cyl('brail', 0, 0, 0, 0.018, w - 0.06, frame, 12); r.rotation_euler = (0, math.pi / 2, 0); r.location = T(cx, yy, z)
        for k in range(5):
            s = cyl('bspin', x0 + 0.08 + k * (w - 0.16) / 4, top + 0.02, z, 0.009, h - 0.08 - top - 0.02, frame, 8)
    box('bframe', x0 + 0.02, x1 - 0.02, top - 0.2, top - 0.12, z0 + 0.04, z1 - 0.04, frame, 0.01)
    for (x, z) in ((x0 + 0.05, z0 + 0.06), (x1 - 0.05, z0 + 0.06), (x0 + 0.05, z1 - 0.06), (x1 - 0.05, z1 - 0.06)):
        sphere('castor', x, 0.05, z, 0.05, 'rubber', 12)
    box('mattress', x0 + 0.03, x1 - 0.03, top - 0.12, top, z0 + 0.06, z1 - 0.06, 'cloth', 0.04)
    box('blanket', x0 + 0.0, x1 - 0.0, top - 0.06, top + 0.05, z0 + 0.55, z1 - 0.04, blanket, 0.04)
    box('turn', x0 + 0.0, x1 - 0.0, top + 0.05, top + 0.065, z0 + 0.55, z0 + 0.75, 'white', 0.01)
    p = box('pillow', x0 + 0.1, x1 - 0.1, top, top + 0.14, z0 + 0.08, z0 + 0.4, 'white', 0.06)
    if kid_hold: hold('box', x=[x0, x1], y=[0, top + 0.06], z=[z0 + 0.5, z1])

def cart_pacer(x, z, dark):
    """the 1957 line-powered external pacemaker on a steel instrument cart: two shelves, castors, a big cream box with
    a round meter, two black knobs, a red pilot lamp (lit unless dark), a mains cable down to the floor"""
    for (dx, dz) in ((-0.25, -0.2), (0.25, -0.2), (-0.25, 0.2), (0.25, 0.2)):
        cyl('cleg', x + dx, 0.06, z + dz, 0.016, 0.8, 'steel', 12); sphere('ccast', x + dx, 0.05, z + dz, 0.045, 'rubber', 12)
    for y in (0.3, 0.84): box('shelf', x - 0.29, x + 0.29, y - 0.02, y, z - 0.24, z + 0.24, 'steel', 0.008)
    box('pbox', x - 0.24, x + 0.24, 0.84, 1.18, z - 0.2, z + 0.2, 'cream', 0.02)
    box('pface', x - 0.22, x + 0.22, 0.86, 1.16, z + 0.2, z + 0.21, 'grey', 0.006)
    cyl('meter', x - 0.08, 1.04, z + 0.21, 0.075, 0.02, 'white', 32).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(x - 0.08, 1.04, z + 0.215)
    torus('mring', x - 0.08, 1.04, z + 0.225, 0.078, 0.008, 'steel', rot=(math.pi / 2, 0, 0))
    for (kx, ky) in ((0.1, 1.07), (0.1, 0.94), (-0.12, 0.92)):
        c = cyl('knob', 0, 0, 0, 0.025, 0.03, 'ink', 20); c.rotation_euler = (math.pi / 2, 0, 0); c.location = T(x + kx, ky, z + 0.225)
    sphere('pilot', x + 0.17, 1.12, z + 0.21, 0.016, 'ink' if dark else 'redglow', 12)
    box('plate', x - 0.2, x + 0.0, 0.875, 0.9, z + 0.21, z + 0.215, 'brass', 0.002)
    box('lowbox', x - 0.2, x + 0.2, 0.3, 0.5, z - 0.18, z + 0.18, 'grey', 0.015)   # transformer on the low shelf
    hold('box', x=[x - 0.29, x + 0.29], y=[0, 1.18], z=[z - 0.24, z + 0.24])

def ward(dark=False):
    """1957 children's recovery ward: teal dado + butter-yellow walls, mint/cream checker floor, two white beds, the
    cart pacemaker beside bed 1 with its long orange extension cord running to the wall socket, red-striped curtains,
    a jack-o'-lantern on the sill (Halloween), ceiling dome lamps. dark=True: the blackout (lamps off, moonlight)."""
    M['floorw'] = checker('floorw', (0.95, 0.93, 0.8), (0.22, 0.66, 0.56), 2.2, 0.2)
    M['teal'] = plaster('teal', (0.06, 0.5, 0.56), 0.6); M['butter'] = plaster('butter', (1.0, 0.78, 0.32))
    M['tealS'] = M['teal']; M['cream'] = M_('cream', (0.93, 0.89, 0.78), 0.4); M['grey'] = M_('grey', (0.55, 0.58, 0.6), 0.4, 0.3)
    M['redglow'] = M_('redglow', (0.8, 0.1, 0.1), 0.3, emit=(1.0, 0.15, 0.1), estr=12.0)
    M['blanket'] = stripes('blanket', (0.42, 0.66, 0.92), (0.95, 0.95, 1.0), 10); M['blanket2'] = stripes('blanket2', (0.95, 0.62, 0.3), (1.0, 0.95, 0.85), 10)
    M['curt'] = stripes('curt', (0.85, 0.18, 0.2), (1.0, 0.96, 0.9), 22); M['orange'] = M_('orangec', (1.0, 0.3, 0.0), 0.4)
    M['pump'] = M_('pump', (1.0, 0.45, 0.04), 0.5); M['stem'] = M_('stem', (0.3, 0.45, 0.15), 0.6)
    M['pglow'] = M_('pglow', (0, 0, 0), 1, emit=(1.0, 0.7, 0.2), estr=25.0 if dark else 1.5)
    M['lamp'] = M_('lampw', (0.95, 0.95, 0.9), 0.4, emit=None if dark else (1.0, 0.95, 0.85), estr=0 if dark else 8.0)
    if dark: M['sky'] = M_('skyn', (0, 0, 0), 1, emit=(0.25, 0.35, 0.7), estr=1.2)
    box('floor', -3.2, 3.4, -0.02, 0, -3.0, 4.0, 'floorw', 0); box('ceil', -3.2, 3.4, 3.0, 3.05, -3.0, 4.0, 'white', 0)
    # back wall (z -3.0) with a window at x 1.4..2.6 above bed 2
    for (m, y0, y1) in (('teal', 0, 1.0), ('butter', 1.0, 3.0)):
        box('bwL', -3.2, 1.4, y0, y1, -3.06, -3.0, m, 0); box('bwR', 2.6, 3.4, y0, y1, -3.06, -3.0, m, 0)
    box('bwB', 1.4, 2.6, 0, 1.0, -3.06, -3.0, 'teal', 0); box('bwT', 1.4, 2.6, 2.3, 3.0, -3.06, -3.0, 'butter', 0)
    box('chair_rail', -3.2, 3.4, 0.98, 1.04, -3.0, -2.97, 'white', 0.006)
    window_back(1.4, 2.6, 1.0, 2.3, -3.0, 'teal', 'white')
    for sx in (1.25, 2.55): box('curtain', sx, sx + 0.2, 0.9, 2.45, -2.96, -2.9, 'curt', 0.03)
    box('crod', 1.2, 2.8, 2.45, 2.48, -2.95, -2.92, 'brass', 0.006)
    # jack-o'-lantern on the sill
    pk = sphere('pumpkin', 1.75, 1.1, -2.88, 0.11, 'pump', 24); pk.scale = (1.15, 1.15, 0.85)
    cyl('pstem', 1.75, 1.18, -2.88, 0.015, 0.05, 'stem', 8)
    for (dx, dy, s) in ((-0.04, 1.12, 0.022), (0.04, 1.12, 0.022)):
        e = cyl('peye', 0, 0, 0, s, 0.02, 'pglow', 3); e.rotation_euler = (math.pi / 2, 0, 0); e.location = T(1.75 + dx, dy, -2.775)
    box('pmouth', 1.69, 1.81, 1.065, 1.085, -2.79, -2.775, 'pglow', 0.004)
    # left wall
    box('lwT', -3.26, -3.2, 0, 1.0, -3.0, 4.0, 'teal', 0); box('lwU', -3.26, -3.2, 1.0, 3.0, -3.0, 4.0, 'butter', 0)
    box('rwT', 3.4, 3.46, 0, 1.0, -3.0, 4.0, 'teal', 0); box('rwU', 3.4, 3.46, 1.0, 3.0, -3.0, 4.0, 'butter', 0)
    # bed 1 (the child with the pacemaker) and bed 2 under the window
    bed(0.0, 1.0, -2.98, -1.0, 0.62, 'white', 'blanket')
    bed(2.05, 0.95, -2.98, -1.05, 0.62, 'white', 'blanket2')
    # cart pacemaker on bed 1's left, and its cord
    cart_pacer(-0.95, -2.25, dark)
    # wall socket (back wall, x -2.0) + plug + orange extension cord along the floor to the cart
    box('socket', -2.09, -1.91, 0.24, 0.42, -3.0, -2.98, 'cream', 0.01)
    for dx in (-0.03, 0.03): box('slot', -2.0 + dx - 0.006, -2.0 + dx + 0.006, 0.34, 0.37, -2.98, -2.975, 'ink', 0)
    box('plug', -2.04, -1.96, 0.31, 0.38, -2.98, -2.9, 'ink', 0.012)
    pts = [(-2.0, 0.33, -2.9), (-2.0, 0.2, -2.82), (-1.95, 0.02, -2.7), (-1.7, 0.015, -2.55), (-1.45, 0.015, -2.6), (-1.2, 0.015, -2.45), (-1.05, 0.12, -2.3), (-0.95, 0.3, -2.25)]
    for a, b in zip(pts, pts[1:]):
        va, vb = Vector(T(*a)), Vector(T(*b)); d = vb - va
        bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=d.length, vertices=12, location=(va + vb) / 2)
        o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(gm('orange')); bpy.ops.object.shade_smooth()
        sphere('cj', *b, 0.02, 'orange', 10)
    # bedside table with a toy, a vase, a get-well card
    fine_table(0.6, 1.1, -2.95, -2.5, 0.68, wood('tblw', (0.7, 0.45, 0.22), 0.4))
    box('card', 0.7, 0.86, 0.68, 0.86, -2.8, -2.79, M_('cardc', (0.3, 0.6, 0.95), 0.6), 0.002)
    v = lathe('vase', [(0, 0), (0.05, 0), (0.06, 0.06), (0.035, 0.16), (0.045, 0.2), (0, 0.2)], 'blue', 24); v.location = T(0.98, 0.68, -2.72)
    for k in range(5): sphere('flower', 0.98 + 0.04 * math.cos(k * 1.3), 0.92 + 0.03 * (k % 2), -2.72 + 0.04 * math.sin(k * 1.3), 0.03, ['red', 'gold', 'white'][k % 3], 10)
    # toys on bed 2 + a teddy on the chair
    box('blocks', 2.2, 2.3, 0.67, 0.77, -1.5, -1.4, 'red', 0.01); box('blocks2', 2.32, 2.42, 0.67, 0.77, -1.45, -1.35, 'gold', 0.01)
    sphere('ball', 1.85, 0.72, -1.35, 0.06, 'blue', 16)
    chair(-1.9, -1.2, 0.6, wood('chairw', (0.62, 0.38, 0.18), 0.4))
    # ceiling dome lamps
    for x in (0.0, 2.0):
        cyl('lstem', x, 2.6, -1.8, 0.01, 0.4, 'steel', 8)
        d = sphere('dome', x, 2.6, -1.8, 0.2, 'lamp', 24); d.scale = (1, 1, 0.55)
    # a framed picture + a wall clock on the left part of the back wall
    box('pframe', -2.6, -1.6, 1.4, 2.1, -3.0, -2.97, 'gold', 0.01); box('pic', -2.53, -1.67, 1.47, 2.03, -2.97, -2.965, M_('picc', (0.45, 0.75, 0.95), 0.6), 0)
    sphere('sun', -2.3, 1.85, -2.96, 0.08, 'gold', 16); box('hill', -2.53, -1.67, 1.47, 1.65, -2.966, -2.962, 'green', 0)
    cyl('clock', -0.6, 2.25, -3.0, 0.17, 0.04, 'white', 32).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(-0.6, 2.25, -2.98)
    torus('clockr', -0.6, 2.25, -2.96, 0.17, 0.015, 'red', rot=(math.pi / 2, 0, 0))
    box('hand1', -0.605, -0.595, 2.25, 2.37, -2.955, -2.95, 'ink', 0); box('hand2', -0.6, -0.5, 2.245, 2.255, -2.955, -2.95, 'ink', 0)
    if not dark:
        world((0.88, 0.92, 1.0), 0.75)
        area((0.8, 2.9, -1.0), (0.8, 0, -1.5), 5.0, 900, (1.0, 0.96, 0.88))
        area((2.0, 1.6, -4.0), (0.5, 1.0, -1.5), 1.6, 300, (0.85, 0.92, 1.0), 1.3)
        area((1.2, 1.8, 2.8), (-0.3, 1.0, -2.0), 3.0, 260, (1.0, 0.96, 0.9))
        area((-2.8, 2.0, 0.5), (-0.8, 1.0, -2.0), 2.0, 120, (1.0, 0.97, 0.92))
    else:
        world((0.12, 0.16, 0.32), 0.35)
        area((2.0, 1.6, -4.0), (0.3, 0.6, -1.5), 1.6, 420, (0.55, 0.68, 1.0), 1.3)    # moonlight through the window
        area((1.2, 1.8, 2.8), (-0.3, 1.0, -2.0), 3.0, 70, (0.5, 0.6, 1.0))            # cool fill so the room still reads
        bpy.ops.object.light_add(type='POINT', location=T(1.75, 1.12, -2.7)); l = bpy.context.object; l.data.energy = 6; l.data.color = (1.0, 0.6, 0.2); l.data.shadow_soft_size = 0.05
    hold('box', x=[-2.09, -1.91], y=[0.24, 0.42], z=[-3.0, -2.9])

def tv(x, y, z, yaw, screen, wood_m, s=1.0):
    """a 1950s table TV: wooden cabinet, rounded grey screen, speaker grille, two knobs, rabbit-ear antenna"""
    w, h, d = 0.56 * s, 0.46 * s, 0.42 * s
    g = []
    b = box('tvcab', -w / 2, w / 2, 0, h, -d / 2, d / 2, wood_m, 0.02); g.append(b)
    sc = box('tvscr', -w / 2 + 0.04 * s, w / 2 - 0.16 * s, 0.06 * s, h - 0.06 * s, d / 2, d / 2 + 0.012, screen, 0.03 * s); g.append(sc)
    gr = box('grille', w / 2 - 0.13 * s, w / 2 - 0.04 * s, 0.2 * s, h - 0.08 * s, d / 2, d / 2 + 0.006, 'gold', 0.004); g.append(gr)
    for ky in (0.08, 0.15):
        k = cyl('tvk', 0, 0, 0, 0.018 * s, 0.02, 'ink', 16); k.rotation_euler = (math.pi / 2, 0, 0); k.location = T(w / 2 - 0.085 * s, ky * s, d / 2 + 0.01); g.append(k)
    for a in (-0.4, 0.4):
        r = cyl('ant', 0, 0, 0, 0.004, 0.45 * s, 'steel', 6); r.rotation_euler = (0, a, 0); r.location = T(math.sin(a) * 0.2 * s, h + 0.2 * s, 0); g.append(r)
    sphere('antb', 0, h + 0.01, 0, 0.04 * s, 'ink', 12).scale = (1, 1, 0.5); g.append(bpy.context.object)
    root = bpy.data.objects.new('tv', None); bpy.context.collection.objects.link(root)
    for o in g: o.parent = root
    root.location = T(x, y, z); root.rotation_euler = (0, 0, yaw)
    return root

def garage():
    """1957 Medtronic garage shop: brick walls, red-painted door frame open to a sunny driveway, pegboard with tools,
    a long workbench (oscilloscope with a green trace, soldering iron, tubes, the hobby magazine, a wooden metronome,
    the ledger), a stack of TV sets being repaired, a wall phone, a hand-painted shop sign"""
    M['concrete'] = plaster('concrete', (0.5, 0.54, 0.6), 0.7)
    M['brickB'] = tiles('brickB', (0.78, 0.3, 0.17), (0.68, 0.25, 0.14), (0.9, 0.84, 0.74), 4, 0.8, 0.3, w=0.24, h=0.075, rot=WALLB)
    M['brickS'] = tiles('brickS', (0.78, 0.3, 0.17), (0.68, 0.25, 0.14), (0.9, 0.84, 0.74), 4, 0.8, 0.3, w=0.24, h=0.075, rot=WALLS)
    M['bench'] = wood('benchg', (0.72, 0.48, 0.24), 0.4, 7, planks=2.0); M['peg'] = M_('peg', (0.2, 0.58, 0.62), 0.7)
    M['tvwood'] = wood('tvwood', (0.5, 0.26, 0.12), 0.3); M['tvwood2'] = wood('tvwood2', (0.78, 0.55, 0.3), 0.3)
    M['scr'] = M_('scr', (0.25, 0.3, 0.3), 0.15); M['scrOn'] = M_('scrOn', (0, 0, 0), 0.2, emit=(0.6, 0.85, 1.0), estr=3.0)
    M['trace'] = M_('trace', (0, 0, 0), 0.2, emit=(0.3, 1.0, 0.4), estr=6.0); M['grey'] = M_('grey', (0.55, 0.58, 0.6), 0.4, 0.3)
    M['redp'] = M_('redp', (0.85, 0.15, 0.12), 0.45); M['yellowp'] = M_('yellowp', (1.0, 0.82, 0.2), 0.45); M['tealp'] = M_('tealp', (0.15, 0.58, 0.6), 0.45)
    M['mag'] = M_('magc', (1.0, 0.72, 0.0), 0.6); M['lawn'] = M_('lawn', (0.35, 0.7, 0.25), 0.8)
    box('floor', -3, 3, -0.02, 0, -3.0, 3.2, 'concrete', 0); box('ceil', -3, 3, 2.7, 2.75, -3.0, 3.2, wood('ceilw', (0.75, 0.6, 0.4), 0.6), 0)
    box('bw', -3, 3, 0, 2.7, -3.06, -3.0, 'brickB', 0)
    box('lw', -3.06, -3.0, 0, 2.7, -3.0, 3.2, 'brickS', 0)
    # right wall with a sunny window
    box('rwA', 3.0, 3.06, 0, 0.95, -3.0, 3.2, 'brickS', 0); box('rwB', 3.0, 3.06, 2.0, 2.7, -3.0, 3.2, 'brickS', 0)
    box('rwC', 3.0, 3.06, 0.95, 2.0, -3.0, -1.6, 'brickS', 0); box('rwD', 3.0, 3.06, 0.95, 2.0, -0.4, 3.2, 'brickS', 0)
    box('skyR', 7, 7.1, -2, 6, -6, 4, 'sky', 0)
    for zz in (-1.6, -1.0, -0.4): box('rmv', 2.98, 3.04, 0.95, 2.0, zz - 0.03, zz + 0.03, 'white', 0.004)
    box('rmh', 2.98, 3.04, 1.45, 1.51, -1.6, -0.4, 'white', 0.004)
    # the open garage door frame at the front (z 3.2), red, with the sunny drive + lawn beyond (seen in reverse? no: behind G1)
    box('dfL', -3, -2.4, 0, 2.7, 3.2, 3.3, 'redp', 0.01); box('dfR', 2.4, 3, 0, 2.7, 3.2, 3.3, 'redp', 0.01); box('dfT', -3, 3, 2.3, 2.7, 3.2, 3.3, 'redp', 0.01)
    # pegboard + tools over the bench
    box('pegb', -1.3, 1.5, 1.25, 2.05, -3.0, -2.98, 'peg', 0.006)
    for i in range(14):
        for j in range(4): sphere('hole', -1.2 + i * 0.2, 1.35 + j * 0.2, -2.978, 0.008, 'ink', 6)
    tools = [('redp', 0.04, 0.32), ('steel', 0.025, 0.28), ('yellowp', 0.04, 0.25), ('tealp', 0.035, 0.3), ('steel', 0.02, 0.22), ('redp', 0.04, 0.26), ('yellowp', 0.035, 0.3), ('steel', 0.03, 0.24)]
    for k, (m, w, h) in enumerate(tools):
        x = -1.1 + k * 0.32
        box('toolh', x - w, x + w, 1.62, 1.62 + h * 0.45, -2.975, -2.95, m, 0.01); box('toolb', x - 0.008, x + 0.008, 1.62 + h * 0.45, 1.62 + h, -2.975, -2.96, 'steel', 0.003)
    torus('coilw', 1.3, 1.72, -2.96, 0.12, 0.02, 'redp', rot=(math.pi / 2, 0, 0))
    # shop sign
    box('sign', -0.6, 1.0, 2.12, 2.42, -2.98, -2.95, 'yellowp', 0.01)
    text('MEDTRONIC  REPAIRS', 0.2, 2.235, -2.945, 0.095, 'redp', rot=(math.pi / 2, 0, 0))
    # the workbench
    box('btop', -1.3, 1.5, 0.86, 0.92, -2.98, -2.3, 'bench', 0.012); box('bshelf', -1.25, 1.45, 0.25, 0.29, -2.95, -2.35, 'bench', 0.008)
    for x in (-1.25, 1.45):
        for z in (-2.92, -2.36): box('bleg', x - 0.035, x + 0.035, 0, 0.86, z - 0.035, z + 0.035, 'bench', 0.006)
    box('drawer', 0.2, 0.7, 0.72, 0.86, -2.32, -2.3, 'bench', 0.006); sphere('pull', 0.45, 0.79, -2.29, 0.015, 'brass', 10)
    # oscilloscope (left part of bench)
    box('scope', -1.15, -0.75, 0.92, 1.28, -2.95, -2.6, 'grey', 0.02)
    cyl('scr', 0, 0, 0, 0.11, 0.02, 'scr', 32).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(-0.95, 1.12, -2.595)
    for k in range(12):
        a = k / 11; box('tr', -1.03 + a * 0.16 - 0.007, -1.03 + a * 0.16 + 0.007, 1.11 + 0.04 * math.sin(a * 12.6) - 0.004, 1.11 + 0.04 * math.sin(a * 12.6) + 0.004, -2.585, -2.58, 'trace', 0)
    for kx in (-1.07, -0.83): cyl('sk', 0, 0, 0, 0.018, 0.02, 'ink', 12).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(kx, 0.98, -2.595)
    # radio tubes in a rack + soldering iron
    for k in range(5):
        tb = lathe('tube', [(0, 0), (0.016, 0), (0.016, 0.06), (0.012, 0.075), (0, 0.08)], 'glass', 16); tb.location = T(-0.6 + k * 0.05, 0.92, -2.85)
        cyl('tbase', -0.6 + k * 0.05, 0.92, -2.85, 0.017, 0.015, 'ink', 12)
    cyl('solder', -0.35, 0.96, -2.75, 0.008, 0.25, 'steel', 8).rotation_euler = (0, math.radians(70), 0); bpy.context.object.location = T(-0.3, 0.97, -2.7)
    cyl('solderh', -0.44, 0.97, -2.75, 0.016, 0.1, 'redp', 12).rotation_euler = (0, math.radians(70), 0); bpy.context.object.location = T(-0.42, 0.95, -2.74)
    torus('sstand', -0.2, 0.95, -2.72, 0.03, 0.006, 'steel', rot=(0.5, 0, 0))
    # the LEDGER (x 1.06): open book, ruled lines, "$ 8.00"
    lb = box('ledger', 0.87, 1.25, 0.92, 0.935, -2.72, -2.48, M_('ledc', (0.12, 0.3, 0.2), 0.6), 0.004)
    box('lpage', 0.88, 1.24, 0.935, 0.94, -2.71, -2.49, 'paper', 0.002)
    for k in range(5): box('lline', 0.89, 1.23, 0.9405, 0.9408, -2.69 + k * 0.04, -2.688 + k * 0.04, 'blue', 0)
    text('MAY 1949', 0.95, 0.9415, -2.66, 0.022, 'ink', rot=(0, 0, 0), align='LEFT')
    text('$ 8.00', 1.06, 0.9415, -2.55, 0.05, 'red', rot=(0, 0, 0), align='CENTER')
    # the MAGAZINE (x 0.5): yellow cover with a big circuit drawing
    box('magz', 0.36, 0.6, 0.92, 0.93, -2.75, -2.45, 'mag', 0.003)
    box('magban', 0.37, 0.59, 0.9302, 0.9306, -2.75, -2.68, 'redp', 0)
    text('ELECTRONICS', 0.48, 0.931, -2.715, 0.024, 'white', rot=(0, 0, 0))
    for k in range(4): box('circ', 0.4, 0.56, 0.9303, 0.9306, -2.64 + k * 0.045, -2.636 + k * 0.045, 'ink', 0)
    for k in range(4): box('circv', 0.42 + k * 0.045, 0.424 + k * 0.045, 0.9303, 0.9306, -2.64, -2.505, 'ink', 0)
    for k in range(3): sphere('cdot', 0.44 + k * 0.05, 0.931, -2.59, 0.008, 'redp', 8)
    # the METRONOME (x 0.85): wooden pyramid, brass scale plate; its pendulum arm is animated in the character layer
    mt = lathe('metro', [(0, 0), (0.085, 0), (0.08, 0.02), (0.035, 0.24), (0, 0.26)], 'tvwood', 4); mt.location = T(0.74, 0.92, -2.64); mt.rotation_euler = (0, 0, math.pi / 4)
    box('mscale', 0.725, 0.755, 0.97, 1.13, -2.585, -2.58, 'gold', 0.002)
    # TV sets: a stack at the left + one open on a stool
    tv(-2.3, 0, -2.4, 0.5, 'scr', 'tvwood'); tv(-2.3, 0.46, -2.4, 0.45, 'scrOn', 'tvwood2'); tv(-2.25, 0.92, -2.45, 0.55, 'scr', 'tvwood', 0.85)
    tv(-1.85, 0, -1.3, 0.9, 'scr', 'tvwood2', 0.9)
    box('stool', -1.2, -0.9, 0, 0.5, -1.0, -0.7, 'redp', 0.02)
    # wall phone on the back wall (x -0.75)
    box('phone', -0.85, -0.65, 1.32, 1.58, -3.0, -2.93, 'ink', 0.015); cyl('dial', 0, 0, 0, 0.05, 0.01, 'white', 24).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(-0.75, 1.42, -2.925)
    box('hook', -0.66, -0.62, 1.45, 1.55, -2.95, -2.9, 'steel', 0.004)
    # boxes on the floor, a calendar
    box('crate1', 1.9, 2.5, 0, 0.45, -2.8, -2.3, wood('crw', (0.8, 0.6, 0.35), 0.5), 0.02); box('crate2', 2.0, 2.4, 0.45, 0.75, -2.75, -2.4, 'tealp', 0.02)
    box('cal', 1.7, 2.1, 1.2, 1.75, -3.0, -2.98, 'white', 0.004); box('calh', 1.7, 2.1, 1.6, 1.75, -2.98, -2.975, 'redp', 0)
    # outside: sunny drive + lawn (beyond the front opening and the window)
    box('drive', -6, 6, -0.03, -0.01, 3.2, 12, 'concrete', 0); box('lawnF', -12, 12, -0.04, -0.02, 3.2, 20, 'lawn', 0)
    world((0.85, 0.9, 1.0), 0.75)
    sun((0.5, -0.7, -0.55), 4.0)
    area((0.3, 2.6, -1.4), (0.3, 0, -2.0), 3.0, 420, (1.0, 0.95, 0.85))
    area((0.6, 1.9, 3.0), (-0.2, 1.1, -2.4), 3.5, 380, (1.0, 0.96, 0.9))
    area((2.9, 1.5, -1.0), (0.0, 1.0, -2.0), 1.6, 260, (0.95, 0.97, 1.0), 1.2)
    area((0.3, 1.6, -1.5), (0.3, 0.95, -2.6), 1.0, 70, (1.0, 0.96, 0.9))
    hold('box', x=[-1.3, 1.5], y=[0, 0.92], z=[-2.98, -2.3])

def lab():
    """University animal lab, 1957: pale-blue tiles with a yellow band, a steel table with a green towel (the dog lies on
    it), a big surgical lamp, glass-front cabinets with jars, a big clock"""
    M['tileB'] = tiles('tileB', (0.38, 0.68, 0.95), (0.34, 0.64, 0.92), (0.95, 0.97, 1.0), 6, 0.2, 0.15, rot=WALLB)
    M['tileS'] = tiles('tileS', (0.38, 0.68, 0.95), (0.34, 0.64, 0.92), (0.95, 0.97, 1.0), 6, 0.2, 0.15, rot=WALLS)
    M['floorl'] = checker('floorl', (0.95, 0.9, 0.75), (0.95, 0.42, 0.15), 2.0, 0.22)
    M['towel'] = M_('towel', (0.25, 0.65, 0.45), 0.85); M['yellowb'] = M_('yellowb', (1.0, 0.8, 0.2), 0.4)
    M['lampg'] = M_('lampg', (0, 0, 0), 1, emit=(1.0, 0.97, 0.9), estr=10.0); M['cab'] = M_('cabl', (0.95, 0.95, 0.92), 0.4)
    box('floor', -3, 3, -0.02, 0, -2.5, 3, 'floorl', 0); box('ceil', -3, 3, 3.0, 3.05, -2.5, 3, 'white', 0)
    box('bw', -3, 3, 0, 3, -2.56, -2.5, 'tileB', 0); box('band', -3, 3, 1.2, 1.3, -2.5, -2.48, 'yellowb', 0.004)
    box('lw', -3.06, -3, 0, 3, -2.5, 3, 'tileS', 0); box('rw', 3, 3.06, 0, 3, -2.5, 3, 'tileS', 0)
    # steel table + towel
    box('ltop', -0.65, 0.65, 0.8, 0.85, -0.95, -0.25, 'steel', 0.01); box('towel', -0.55, 0.55, 0.85, 0.87, -0.9, -0.3, 'towel', 0.02)
    for (x, z) in ((-0.6, -0.9), (0.6, -0.9), (-0.6, -0.3), (0.6, -0.3)): cyl('tl', x, 0, z, 0.025, 0.8, 'steel', 12)
    box('tshelf', -0.6, 0.6, 0.25, 0.28, -0.9, -0.3, 'steel', 0.005)
    # surgical lamp
    cyl('lpole', -1.0, 0, -1.2, 0.03, 2.4, 'steel', 12); arm = cyl('larm', 0, 0, 0, 0.02, 1.0, 'steel', 8); arm.rotation_euler = (0, math.pi / 2, 0); arm.location = T(-0.5, 2.35, -1.2)
    lp = lathe('lshade', [(0, 0.1), (0.25, 0.0), (0.27, -0.02), (0, -0.02)], 'cab', 32); lp.location = T(0.0, 2.25, -0.9)
    d = cyl('lglow', 0.0, 2.21, -0.9, 0.22, 0.01, 'lampg', 32)
    # cabinets with jars
    for x0 in (-2.6, 1.2):
        box('cabb', x0, x0 + 1.4, 0, 0.9, -2.5, -2.0, 'cab', 0.02); box('cabt', x0, x0 + 1.4, 1.4, 2.4, -2.5, -2.2, 'cab', 0.02)
        box('cabg', x0 + 0.05, x0 + 1.35, 1.45, 2.35, -2.2, -2.19, 'glass', 0.004)
        for k in range(5):
            for r in range(2): cyl('jar', x0 + 0.18 + k * 0.26, 1.5 + r * 0.45, -2.35, 0.07, 0.2, ['blue', 'red', 'gold', 'green', 'white'][(k + r) % 5], 16)
    cyl('clk', 0, 0, 0, 0.2, 0.04, 'white', 32).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(0.2, 2.4, -2.47)
    torus('clkr', 0.2, 2.4, -2.45, 0.2, 0.018, 'yellowb', rot=(math.pi / 2, 0, 0))
    world((0.88, 0.92, 1.0), 0.8)
    area((0.0, 2.9, -0.6), (0, 0, -0.6), 3.0, 600, (1.0, 0.97, 0.92))
    area((0.6, 2.0, 2.0), (0, 1.0, -0.6), 3.0, 300, (1.0, 0.96, 0.9))
    area((-2.5, 2.0, 0.5), (0, 1.0, -0.8), 2.0, 160, (0.95, 0.97, 1.0))
    hold('box', x=[-0.65, 0.65], y=[0, 0.87], z=[-0.95, -0.25])

def campus():
    """today: a sunny campus lawn, a huge curved glass headquarters with blue-sky reflections, and in front of it the tiny
    white 1949 garage with its red door"""
    import random; random.seed(3)
    M['lawn'] = M_('lawn', (0.32, 0.68, 0.22), 0.85); M['path'] = tiles('path', (0.9, 0.86, 0.78), (0.85, 0.8, 0.72), (0.6, 0.58, 0.55), 1.2)
    M['gl'] = M_('glassB', (0.45, 0.65, 0.9), 0.05, 0.9); M['fin'] = M_('fin', (0.95, 0.95, 0.97), 0.3, 0.2)
    M['garw'] = plaster('garw', (0.97, 0.95, 0.9)); M['redd'] = M_('redd', (0.85, 0.12, 0.1), 0.4); M['roof'] = M_('roofg', (0.3, 0.32, 0.38), 0.6)
    box('lawn', -200, 200, -0.03, 0, -300, 30, 'lawn', 0); box('path', -1.2, 1.2, 0, 0.01, -40, 20, 'path', 0)
    # the giant: a curved glass block (lathe arc) with white fins
    box('hq', -32, 32, 0, 38, -60, -26, 'gl', 0)
    for k in range(33): box('fin', -32 + k * 2 - 0.2, -32 + k * 2 + 0.2, 0, 38.5, -26.3, -25.9, 'fin', 0)
    for y in range(4, 38, 4): box('band', -32, 32, y - 0.15, y + 0.15, -26.2, -25.95, 'fin', 0)
    box('roofhq', -32.5, 32.5, 38, 38.8, -60, -25.8, 'fin', 0)
    # the tiny 1949 garage in front
    gx, gz = -1.6, -1.0
    box('gw', gx - 1.4, gx + 1.4, 0, 2.3, gz - 2.8, gz, 'garw', 0.02)
    box('gdoor', gx - 1.1, gx + 1.1, 0.02, 2.0, gz - 0.0, gz + 0.03, 'redd', 0.01)
    for k in range(5): box('gdl', gx - 1.1, gx + 1.1, 0.35 + k * 0.38, 0.37 + k * 0.38, gz + 0.03, gz + 0.04, M_('gdl', (0.6, 0.07, 0.06), 0.5), 0)
    r1 = box('groof', gx - 1.55, gx + 1.55, 2.25, 2.35, gz - 3.0, gz + 0.2, 'roof', 0.01)
    cyl('gl1', gx + 1.25, 1.9, gz + 0.06, 0.06, 0.18, 'gold', 12)
    # trees + flowers
    for (x, z) in ((5, -6), (-7, -9), (9, -14), (-11, -16), (3, -3)):
        cyl('trunk', x, 0, z, 0.2, 2.4, wood('trk', (0.45, 0.3, 0.18), 0.6), 8); sphere('crown', x, 3.2, z, 1.4 + random.random() * 0.5, 'leaf', 16)
    for k in range(0): sphere('fl', -3 + random.random() * 6, 0.08, -0.2 + random.random() * 1.5, 0.06, ['red', 'gold', 'white', 'blue'][k % 4], 8)
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(45); sky.sun_rotation = math.radians(160)
    except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.55
    sun((0.45, -0.75, -0.45), 4.5)

def theater():
    """1931 neighbourhood cinema: red velvet seats in rows, gold trim, red curtains framing a big screen glowing with a
    black-and-white storm: lightning bolts over a lab tower"""
    M['velvet'] = M_('velvet', (0.72, 0.08, 0.12), 0.8); M['carpetT'] = M_('carpT', (0.5, 0.08, 0.15), 0.9)
    M['wallT'] = stripes('wallT', (0.5, 0.12, 0.25), (0.6, 0.18, 0.3), 8); M['scrn'] = M_('scrn', (0, 0, 0), 1, emit=(0.55, 0.6, 0.7), estr=2.2)
    M['bolt'] = M_('bolt', (0, 0, 0), 1, emit=(0.9, 0.95, 1.0), estr=14.0); M['silh'] = M_('silh', (0.06, 0.06, 0.08), 0.8)
    M['warmb'] = M_('warmb', (0, 0, 0), 1, emit=(1.0, 0.75, 0.4), estr=8.0)
    box('floor', -5, 5, -0.02, 0, -7, 4, 'carpetT', 0); box('ceil', -5, 5, 5.0, 5.05, -7, 4, 'wallT', 0)
    box('lw', -5.06, -5, 0, 5, -7, 4, 'wallT', 0); box('rw', 5, 5.06, 0, 5, -7, 4, 'wallT', 0); box('bw', -5, 5, 0, 5, -7.06, -7, 'wallT', 0)
    box('fw', -5, 5, 0, 5, 4.0, 4.06, 'wallT', 0)
    # screen + curtains + gold proscenium
    box('screen', -2.6, 2.6, 1.3, 4.3, -6.95, -6.9, 'scrn', 0)
    for (x0, x1) in ((-4.2, -2.5), (2.5, 4.2)): box('curtain', x0, x1, 0.6, 4.8, -6.88, -6.7, 'velvet', 0.05)
    box('valance', -4.2, 4.2, 4.4, 4.9, -6.88, -6.6, 'velvet', 0.05); box('pros', -4.4, 4.4, 4.85, 5.0, -6.9, -6.5, 'gold', 0.02)
    box('stage', -4.2, 4.2, 0, 0.6, -7.0, -6.3, 'gold', 0.03)
    # the picture on the screen: a dark lab tower silhouette + lightning bolts
    box('tower', -0.35, 0.35, 1.3, 3.3, -6.89, -6.885, 'silh', 0); box('towtop', -0.6, 0.6, 3.3, 3.45, -6.89, -6.885, 'silh', 0)
    box('hill', -2.6, 2.6, 1.3, 1.7, -6.889, -6.884, 'silh', 0)
    for (x0, y0, segs) in ((-1.6, 4.25, [(0.25, -0.45), (-0.2, -0.35), (0.3, -0.55), (-0.15, -0.4)]), (1.2, 4.25, [(-0.2, -0.4), (0.25, -0.5), (-0.3, -0.45)]), (0.0, 4.25, [(0.1, -0.35), (-0.12, -0.3), (0.08, -0.25)])):
        x, y = x0, y0
        for (dx, dy) in segs:
            v1, v2 = Vector(T(x, y, -6.883)), Vector(T(x + dx, y + dy, -6.883)); d = v2 - v1
            bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=d.length, vertices=8, location=(v1 + v2) / 2)
            o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(gm('bolt')); x += dx; y += dy
    # rows of seats: z = 0.0 (kid's row), -1.0, -2.0 ... (seat backs face +z, people face -z toward the screen)
    def seat(x, z):
        box('sb', x - 0.24, x + 0.24, 0.42, 0.5, z - 0.22, z + 0.2, 'velvet', 0.03)
        box('sback', x - 0.24, x + 0.24, 0.45, 1.05, z + 0.18, z + 0.3, 'velvet', 0.04)
        box('sarm', x + 0.24, x + 0.28, 0, 0.7, z - 0.2, z + 0.3, 'gold', 0.01)
    for r, z in enumerate((-4.2, -3.2, -2.2, -1.2, 0.0, 1.0)):
        for k in range(-5, 6):
            x = k * 0.56 + (0.28 if r % 2 else 0)
            if abs(x) > 4.4: continue
            seat(x, z)
    # silhouetted heads in the front rows (seen in T2)
    for r, z in enumerate((-4.2, -3.2, -2.2)):
        for k in (-3, -1, 1, 2, 4):
            x = k * 0.56 + (0.28 if r % 2 else 0) + 0.05 * ((k * 7 + r) % 3)
            sphere('head', x, 1.05, z + 0.05, 0.13, 'silh', 16); box('shoul', x - 0.2, x + 0.2, 0.55, 0.9, z - 0.05, z + 0.15, 'silh', 0.08)
    # wall sconces
    for x in (-4.95, 4.95):
        for z in (-4.0, -1.0, 2.0): sphere('sconce', x, 2.6, z, 0.12, 'warmb', 12)
    world((0.4, 0.3, 0.35), 0.35)
    area((0, 2.8, -6.5), (0, 1.0, 0.5), 5.0, 700, (0.75, 0.82, 1.0), 3.0)     # screen light onto the audience
    area((1.5, 3.0, 2.5), (0, 1.0, -0.5), 3.0, 200, (1.0, 0.8, 0.6))          # warm house light
    area((0.0, 4.8, -2.0), (0, 0, -2.0), 6.0, 250, (1.0, 0.85, 0.7))
    hold('box', x=[-4.4, 4.4], y=[0.0, 0.5], z=[-0.22, 0.2]); hold('box', x=[-4.4, 4.4], y=[0.45, 1.05], z=[0.18, 0.3])
    hold('box', x=[-4.4, 4.4], y=[0.0, 1.05], z=[-1.42, -0.9])

def lanai():
    """Hawaii, late in life: a sunny wooden lanai over a turquoise bay, palms, hibiscus, a rattan chair, black lava rocks"""
    import random; random.seed(5)
    M['deck'] = wood('deck', (0.75, 0.5, 0.28), 0.4, 7, planks=2.5); M['sea'] = M_('sea', (0.05, 0.55, 0.7), 0.06, 0.0)
    M['sand'] = M_('sand', (0.95, 0.85, 0.62), 0.8); M['lava'] = M_('lava', (0.12, 0.11, 0.12), 0.7); M['palm'] = wood('palm', (0.55, 0.4, 0.25), 0.7)
    M['hib'] = M_('hib', (0.95, 0.15, 0.25), 0.5); M['rattan'] = wood('rattan', (0.85, 0.65, 0.38), 0.5, 20)
    box('deck', -4, 4, -0.02, 0, -2.0, 3, 'deck', 0)
    box('rail', -4, 4, 0.95, 1.0, -2.05, -1.95, 'deck', 0.01)
    for k in range(17): box('bal', -4 + k * 0.5 - 0.025, -4 + k * 0.5 + 0.025, 0, 0.95, -2.02, -1.98, 'white', 0.004)
    box('sea', -300, 300, -2.0, -1.99, -400, -6, 'sea', 0); box('sand', -40, 40, -1.9, -0.5, -6, -2.1, 'sand', 0)
    for k in range(14): sphere('rock', -12 + k * 1.8 + random.random(), -1.0, -5.5 - random.random() * 2, 0.5 + random.random() * 0.4, 'lava', 12)
    def palm(x, z, h, lean):
        cur = [(x, -1.9, z)]
        for i in range(8):
            px, py, pz = cur[-1]; cur.append((px + lean * h / 8, py + h / 8, pz))
        for a, b in zip(cur, cur[1:]):
            va, vb = Vector(T(*a)), Vector(T(*b)); d = vb - va
            bpy.ops.mesh.primitive_cone_add(radius1=0.22, radius2=0.18, depth=d.length, vertices=12, location=(va + vb) / 2)
            o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(gm('palm'))
        tx, ty, tz = cur[-1]
        for k in range(9):
            lf = cyl('frond', 0, 0, 0, 0.18, 2.4, 'leaf', 4); lf.scale = (1, 0.15, 1)
            lf.rotation_euler = (math.radians(65), 0, k * 0.7); lf.location = T(tx + 1.0 * math.cos(k * 0.7), ty - 0.35, tz + 1.0 * math.sin(k * 0.7))
    palm(-3.6, -5.5, 6.5, 0.25); palm(3.8, -6.5, 7.0, -0.2); palm(-6, -9, 7.5, 0.1)
    # hibiscus bushes + a rattan chair + a little table with a coconut drink
    for (x, z) in ((-3.2, -1.6), (3.0, -1.5)):
        sphere('bush', x, 0.45, z, 0.55, 'leaf', 16)
        for k in range(8): sphere('hibf', x + 0.45 * math.cos(k * 0.8), 0.45 + 0.3 * math.sin(k * 1.7), z + 0.45 * math.sin(k * 0.8), 0.07, 'hib', 10)
    box('chair', 1.2, 1.9, 0.4, 0.46, -1.4, -0.8, 'rattan', 0.04); box('chairb', 1.2, 1.9, 0.46, 1.0, -1.45, -1.35, 'rattan', 0.04)
    for (x, z) in ((1.25, -1.35), (1.85, -1.35), (1.25, -0.85), (1.85, -0.85)): cyl('cl', x, 0, z, 0.025, 0.4, 'rattan', 8)
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(40); sky.sun_rotation = math.radians(150)
    except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.5
    sun((0.5, -0.7, -0.5), 4.2)
    area((0.4, 1.8, 1.5), (0, 1.3, -1.0), 2.5, 220, (1.0, 0.95, 0.88))
    hold('box', x=[-4, 4], y=[0, 1.0], z=[-2.05, -1.95])

SETS = dict(ward=ward, garage=garage, lab=lab, campus=campus, theater=theater, lanai=lanai)

def build(loc, dark=False):
    global LOC
    LOC = loc; M.clear(); base_mats()
    if loc == 'ward': ward(dark)
    else: SETS[loc]()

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
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc'], c.get('dark', False)); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
