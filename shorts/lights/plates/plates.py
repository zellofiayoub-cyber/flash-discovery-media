# EP17 Lights (electric Christmas lights) - Blender Cycles background plates (helpers from stapp/plates/plates.py).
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
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = float(__import__('os').environ.get('EXPO', '-0.95'))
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
    L.new(br.outputs['Color'], si(mix, 'A_Color')); L.new(nz.outputs['Color'], si(mix, 'B_Color')); L.new(so(mix, 'Result_Color'), b.inputs['Base Color'])
    L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def ground(name, c1, c2, rough=0.85, scale=3.0, bump=0.08):
    """plain two-colour noise ground (sand, earth, granite) - the brick-based tiles() came out neutral grey here"""
    m, nt, b = mat(name, c1, rough); L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*c1, 1); cr.color_ramp.elements[1].color = (*c2, 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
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
        L.new(cr.outputs['Color'], si(mix, 'A_Color')); L.new(br.outputs['Color'], si(mix, 'B_Color')); L.new(so(mix, 'Result_Color'), b.inputs['Base Color'])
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
    d = Vector(T(*dir3)).normalized(); s.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return s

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


# ---------------------------------------------------------------- 12-13 rules: material finish, cracked glass, DOF
def si(node, ident):
    return next(s for s in node.inputs if s.identifier == ident)
def so(node, ident):
    return next(s for s in node.outputs if s.identifier == ident)

def finish_materials():
    """noise-varied roughness (0.4-0.8 style band around the base value), a Bevel normal so box edges catch light, AO
    darkening corners/contacts and a faint large-scale grime variation - on every opaque, non-emissive material"""
    for m in list(bpy.data.materials):
        if not m.use_nodes or m.get('fin'): continue
        m['fin'] = 1
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        if b is None or m.get('nofin'): continue
        if b.inputs['Transmission Weight'].default_value > 0.4 or b.inputs['Emission Strength'].default_value > 0: continue
        L = nt.links
        if not b.inputs['Roughness'].is_linked:
            r = b.inputs['Roughness'].default_value
            nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 6
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = max(0.05, r - 0.15); mr.inputs['To Max'].default_value = min(1.0, r + 0.15)
            L.new(nz.outputs['Fac'], mr.inputs['Value']); L.new(mr.outputs['Result'], b.inputs['Roughness'])
        bv = nt.nodes.new('ShaderNodeBevel'); bv.inputs['Radius'].default_value = 0.014; bv.samples = 4
        if b.inputs['Normal'].is_linked:
            src = b.inputs['Normal'].links[0].from_node
            if src.bl_idname == 'ShaderNodeBump': L.new(bv.outputs['Normal'], src.inputs['Normal'])
        else:
            L.new(bv.outputs['Normal'], b.inputs['Normal'])
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.3; ao.samples = 8
        a2 = nt.nodes.new('ShaderNodeMapRange'); a2.inputs['To Min'].default_value = 0.78; a2.inputs['To Max'].default_value = 1.0
        L.new(ao.outputs['AO'], a2.inputs['Value'])
        gz = nt.nodes.new('ShaderNodeTexNoise'); gz.inputs['Scale'].default_value = 2.5; gz.inputs['Detail'].default_value = 3
        g2 = nt.nodes.new('ShaderNodeMapRange'); g2.inputs['To Min'].default_value = 0.9; g2.inputs['To Max'].default_value = 1.05
        L.new(gz.outputs['Fac'], g2.inputs['Value'])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(a2.outputs['Result'], mu.inputs[0]); L.new(g2.outputs['Result'], mu.inputs[1])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
        bc = b.inputs['Base Color']
        if bc.is_linked: L.new(bc.links[0].from_socket, si(mx, 'A_Color'))
        else: si(mx, 'A_Color').default_value = bc.default_value
        L.new(mu.outputs['Value'], si(mx, 'B_Color')); L.new(so(mx, 'Result_Color'), bc)

def cracked_glass(name, scale=8.0, rings=0.0, tint=(0.95, 0.98, 1.0), line=0.03, center=(0, 0, 0)):
    """glass with white crack lines (Voronoi cell edges; rings > 0 adds concentric rings = a spider web around center,
    object coords)"""
    m, nt, b = mat(name, tint, 0.03, 0, 1.0, 1.5); m['nofin'] = 1
    L = nt.links; out = nt.nodes['Material Output']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-center[0], -center[1], -center[2])
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale
    L.new(mp.outputs['Vector'], vo.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (1, 1, 1, 1); cr.color_ramp.elements[1].position = line; cr.color_ramp.elements[1].color = (0, 0, 0, 1)
    L.new(vo.outputs['Distance'], cr.inputs['Fac']); mask = cr.outputs['Color']
    if rings:
        # radial cracks: a fine voronoi in polar-ish space via a second, stretched voronoi + concentric ring lines
        wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'RINGS'; wv.rings_direction = 'SPHERICAL'; wv.wave_profile = 'SAW'
        wv.inputs['Scale'].default_value = rings; wv.inputs['Distortion'].default_value = 1.5; wv.inputs['Detail'].default_value = 2
        L.new(mp.outputs['Vector'], wv.inputs['Vector'])
        r2 = nt.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = 0.0; r2.color_ramp.elements[0].color = (0, 0, 0, 1)
        r2.color_ramp.elements[1].position = 0.06; r2.color_ramp.elements[1].color = (0, 0, 0, 1)
        e = r2.color_ramp.elements.new(0.0); e.color = (1, 1, 1, 1)
        L.new(wv.outputs['Fac'], r2.inputs['Fac'])
        ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(mp.outputs['Vector'], ln.inputs[0])
        fade = nt.nodes.new('ShaderNodeMapRange'); fade.inputs['From Min'].default_value = 0.05; fade.inputs['From Max'].default_value = 0.6
        fade.inputs['To Min'].default_value = 1.0; fade.inputs['To Max'].default_value = 0.0; L.new(ln.outputs['Value'], fade.inputs['Value'])
        rm = nt.nodes.new('ShaderNodeMix'); rm.data_type = 'RGBA'; rm.blend_type = 'MULTIPLY'; rm.inputs['Factor'].default_value = 1.0
        L.new(r2.outputs['Color'], si(rm, 'A_Color')); L.new(fade.outputs['Result'], si(rm, 'B_Color'))
        vf = nt.nodes.new('ShaderNodeMix'); vf.data_type = 'RGBA'; vf.blend_type = 'MULTIPLY'; vf.inputs['Factor'].default_value = 1.0
        L.new(mask, si(vf, 'A_Color')); L.new(fade.outputs['Result'], si(vf, 'B_Color'))
        vm = nt.nodes.new('ShaderNodeMix'); vm.data_type = 'RGBA'; vm.blend_type = 'LIGHTEN'; vm.inputs['Factor'].default_value = 1.0
        L.new(so(vf, 'Result_Color'), si(vm, 'A_Color')); L.new(so(rm, 'Result_Color'), si(vm, 'B_Color')); mask = so(vm, 'Result_Color')
    df = nt.nodes.new('ShaderNodeBsdfPrincipled'); df.inputs['Base Color'].default_value = (0.97, 0.98, 1.0, 1); df.inputs['Roughness'].default_value = 0.35
    ms = nt.nodes.new('ShaderNodeMixShader')
    L.new(mask, ms.inputs['Fac']); L.new(b.outputs['BSDF'], ms.inputs[1]); L.new(df.outputs['BSDF'], ms.inputs[2]); L.new(ms.outputs['Shader'], out.inputs['Surface'])
    return m

def cglass(name, c, ior=1.45):
    return M_(name, c, 0.04, 0, 1.0, ior)

def group_new(fn, x, y, z, yaw=0.0, *a, **k):
    """build fn(*a) around the origin, then parent the new objects to an empty at (x, y, z) turned by yaw"""
    before = set(bpy.data.objects); nh = len(HOLD.get(LOC, [])); fn(*a, **k)
    c, sn = math.cos(yaw), math.sin(yaw)
    for h in HOLD.get(LOC, [])[nh:]:  # move this group's holdouts into world space (AABB of the turned box)
        xs = [px * c + pz * sn + x for px in h['x'] for pz in h['z']]; zs = [-px * sn + pz * c + z for px in h['x'] for pz in h['z']]
        h['x'] = [min(xs), max(xs)]; h['z'] = [min(zs), max(zs)]; h['y'] = [h['y'][0] + y, h['y'][1] + y]
    root = bpy.data.objects.new('grp', None); bpy.context.collection.objects.link(root)
    for o in set(bpy.data.objects) - before - {root}:
        if o.parent is None: o.parent = root
    root.location = T(x, y, z); root.rotation_euler = (0, 0, yaw); return root

def seg(a, b, r, m, verts=10):
    va, vb = Vector(T(*a)), Vector(T(*b)); d = vb - va
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, vertices=verts, location=(va + vb) / 2)
    o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(gm(m)); bpy.ops.object.shade_smooth(); return o
def nishita(strength=0.5, elev=40, rot=150):
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    for t in ('NISHITA', 'MULTIPLE_SCATTERING'):
        try: sky.sky_type = t; break
        except Exception: pass
    try: sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.radians(rot); sky.sun_disc = False
    except Exception as e: print('sky', e)
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength



# ================================================================ EP17 Lights - sets (three.js coords: y up)
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '../../tools'))
import polyhaven as PH
import ambientcg as ACG   # 12-20: second CC0 library (wallpaper, marble, carpet, plaster...)

def ph_model(aid, x, y, z, yaw=0.0, s=1.0):
    try: return PH.model(aid, x, y, z, yaw, s)
    except Exception as e: print('PH model fail', aid, e); return None

def rug(x0, x1, z0, z1, c1, c2, border):
    box('rugB', x0, x1, 0.0, 0.012, z0, z1, border, 0.004)
    M['rugI'] = ACG.pbr_material('Carpet016', 1.0, name='rugI', tint=tuple(min(1.0, c * 1.8) for c in c1)) or ground('rugI', c1, c2, 0.95, 6.0, 0.02)
    box('rugI', x0 + 0.18, x1 - 0.18, 0.012, 0.016, z0 + 0.18, z1 - 0.18, 'rugI', 0.002)

def left_window(xw, z0, z1, y0, y1, wallm, h=3.2, za=-3.0, zb=4.2):
    """window opening in the LEFT wall (plane x = xw), frame + mullions, snowy garden outside"""
    t = 0.08
    box('lw', xw - t, xw, 0, h, za, z0, wallm, 0); box('lw', xw - t, xw, 0, h, z1, zb, wallm, 0)
    box('lw', xw - t, xw, 0, y0, z0, z1, wallm, 0); box('lw', xw - t, xw, y1, h, z0, z1, wallm, 0)
    box('sill', xw - 0.1, xw + 0.1, y0 - 0.05, y0, z0 - 0.08, z1 + 0.08, 'white', 0.008)
    for zz in (z0, (z0 + z1) / 2, z1): box('mull', xw - 0.05, xw + 0.01, y0, y1, zz - 0.03, zz + 0.03, 'white', 0.004)
    for yy in (y0, y0 + (y1 - y0) * 0.6, y1): box('tr', xw - 0.05, xw + 0.01, yy - 0.03, yy + 0.03, z0, z1, 'white', 0.004)
    # curtains (deep red) gathered at both sides
    for zz in (z0 - 0.28, z1 + 0.06):
        for k in range(4): cyl('cur', xw + 0.06, 0, zz + k * 0.06, 0.05, y1 + 0.25, 'curtR', 12)
    box('pelmet', xw + 0.0, xw + 0.14, y1 + 0.2, y1 + 0.36, z0 - 0.35, z1 + 0.35, 'oak', 0.02)
    # outside: snow, a fence, snowy fir trees
    box('snow', xw - 40, xw - 0.1, -0.3, -0.25, -40, 40, 'snowM', 0)
    for k in range(9): box('fence', xw - 5.0, xw - 4.92, -0.25, 0.9, -6 + k * 1.3, -5.9 + k * 1.3, 'white', 0.01)
    box('rail', xw - 5.0, xw - 4.9, 0.6, 0.66, -6, 5, 'white', 0.01)
    for (dx, dz, s) in ((-7, -3, 1.0), (-9, 1.5, 1.3), (-12, -6, 1.6), (-8, 5, 1.1)):
        cyl('fir', xw + dx, -0.25, dz, 1.3 * s, 4.2 * s, 'firM', 24, r2=0.02); cyl('firS', xw + dx, 1.2 * s, dz, 0.9 * s, 2.2 * s, 'snowM', 24, r2=0.02)

def fireplace(x0, x1, zb):
    box('fpS', x0, x1, 0, 1.22, zb, zb + 0.3, 'marble', 0.02)
    box('fpBox', x0 + 0.3, x1 - 0.3, 0.06, 0.82, zb + 0.29, zb + 0.31, 'ink', 0)
    box('hearth', x0 - 0.12, x1 + 0.12, 0, 0.05, zb, zb + 0.62, 'marble', 0.01)
    box('mantel', x0 - 0.1, x1 + 0.1, 1.22, 1.3, zb, zb + 0.4, 'oak', 0.015)
    box('grate', x0 + 0.4, x1 - 0.4, 0.08, 0.3, zb + 0.15, zb + 0.28, 'iron', 0.01)
    # garland along the mantel: green clumps + red bows
    for k in range(12):
        sphere('gar', x0 + (x1 - x0) * k / 11, 1.27 - 0.05 * math.sin(math.pi * k / 11), zb + 0.42, 0.07, 'firM', 10)
    for k in (0, 6, 11): sphere('bow', x0 + (x1 - x0) * k / 11, 1.25, zb + 0.47, 0.045, 'red', 10)
    # mirror above
    box('mirF', x0 + 0.1, x1 - 0.1, 1.45, 2.45, zb, zb + 0.04, 'gold', 0.01); box('mir', x0 + 0.18, x1 - 0.18, 1.53, 2.37, zb + 0.04, zb + 0.05, M_('mirM', (0.9, 0.92, 0.95), 0.03, 1.0), 0)
    hold('box', x=[x0 - 0.1, x1 + 0.1], y=[0, 1.3], z=[zb, zb + 0.4])

def parlor(flag):
    """1880s parlor at Christmas, bright afternoon: wallpaper above oak wainscoting, red rug, fireplace with garland,
    a window with snow outside on the left, grandfather clock, armchair, side table. flag 'A' = a family home (sage
    wallpaper), 'B' = Edward Johnson's home, New York 1882 (teal-blue wallpaper)"""
    pa, pb = ((0.52, 0.66, 0.42), (0.45, 0.59, 0.36)) if flag == 'A' else ((0.3, 0.55, 0.64), (0.25, 0.49, 0.58))
    M['wp'] = ACG.pbr_material('Wallpaper001A', 1.2, name='wp', tint=tuple(min(1.0, c * 1.6) for c in pa)) or stripes('wp', pa, pb, 9); M['oak'] = wood('oak', (0.46, 0.26, 0.12), 0.4, 14, rot=WALLB)
    M['marble'] = ACG.pbr_material('Marble012', 1.0, name='marble') or ground('marble', (0.92, 0.9, 0.86), (0.8, 0.78, 0.74), 0.25, 3.0, 0.01); M['curtR'] = M_('curtR', (0.6, 0.08, 0.1), 0.85)
    M['snowM'] = M_('snowM', (0.95, 0.97, 1.0), 0.7); M['firM'] = M_('firM', (0.1, 0.32, 0.16), 0.8)
    M['floorW'] = PH.pbr_material('wood_floor', scale=0.5) or wood('floorW', (0.5, 0.3, 0.15), 0.4, 9, planks=0.8)
    H = 3.2; XL, XR, ZB, ZF = -3.6, 3.6, -3.0, 4.2
    box('floor', XL, XR, -0.02, 0, ZB, ZF, 'floorW', 0); box('ceil', XL, XR, H, H + 0.05, ZB, ZF, 'white', 0)
    for (a, b, c, d) in ((XL, XR, ZB - 0.06, ZB), (XL, XR, ZF, ZF + 0.06)):
        box('wainB', a, b, 0, 1.0, c, d, 'oak', 0); box('wpB', a, b, 1.0, H, c, d, 'wp', 0)
    box('chairrail', XL, XR, 0.97, 1.04, ZB, ZB + 0.04, 'oak', 0.01)
    for k in range(13): box('stile', XL + 0.3 + k * 0.55, XL + 0.36 + k * 0.55, 0.14, 0.97, ZB, ZB + 0.025, 'oak', 0.006)   # raised-panel stiles
    box('crown', XL, XR, H - 0.14, H, ZB, ZB + 0.1, 'white', 0.02)
    # left wall with the window, right wall plain (wainscot + paper)
    left_window(XL, -1.7, -0.1, 0.85, 2.7, 'wp')
    box('wainL', XL, XL + 0.03, 0, 1.0, ZB, -1.75, 'oak', 0); box('wainL2', XL, XL + 0.03, 0, 1.0, -0.05, ZF, 'oak', 0)
    box('rw', XR, XR + 0.06, 1.0, H, ZB, ZF, 'wp', 0); box('rwW', XR - 0.03, XR, 0, 1.0, ZB, ZF, 'oak', 0)
    box('crownR', XR - 0.1, XR, H - 0.14, H, ZB, ZF, 'white', 0.02); box('crownL', XL, XL + 0.1, H - 0.14, H, ZB, ZF, 'white', 0.02)
    # baseboards
    box('baseB', XL, XR, 0, 0.14, ZB, ZB + 0.03, 'oak', 0.005)
    fireplace(1.0, 2.4, ZB)
    rug(-2.2, 1.6, -2.2, 1.4, (0.48, 0.05, 0.06), (0.36, 0.04, 0.05), 'gold')
    ph_model('mantel_clock_01', 1.7, 1.3, ZB + 0.18, 0, 1.0)
    ph_model('vintage_grandfather_clock_01', -2.9, 0, ZB + 0.3, 0, 1.0); hold('box', x=[-3.25, -2.55], y=[0, 2.2], z=[ZB, ZB + 0.55])
    ph_model('wooden_bookshelf_worn', XR - 0.25, 0, 0.9, -math.pi / 2, 1.0)
    ph_model('ArmChair_01', 2.55, 0, 0.6, -2.3, 1.0); hold('box', x=[2.1, 3.0], y=[0, 0.95], z=[0.15, 1.05])
    # side table for the insert shot (N1): lace cloth, a vase
    fine_table(1.95, 2.65, -1.3, -0.75, 0.74, M_('tbl', (0.42, 0.22, 0.1), 0.35), cloth=M_('lace', (0.96, 0.94, 0.88), 0.85))
    ph_model('ceramic_vase_01', 2.55, 0.744, -1.22, 0, 0.45)
    # framed pictures on the back wall, a brass gasolier
    for (x0, x1) in ((-1.8, -0.9), (-0.6, 0.3)):
        box('pic', x0, x1, 1.6, 2.35, ZB, ZB + 0.04, 'gold', 0.01); box('picI', x0 + 0.06, x1 - 0.06, 1.66, 2.29, ZB + 0.04, ZB + 0.045, M_('picS' + str(x0), (0.4, 0.55, 0.7) if x0 < -1 else (0.75, 0.6, 0.4), 0.6), 0)
    seg((0.0, H, 0.0), (0.0, 2.55, 0.0), 0.015, 'brass', 8)
    for k in range(4):
        a = k * math.pi / 2; seg((0.0, 2.55, 0.0), (0.35 * math.cos(a), 2.6, 0.35 * math.sin(a)), 0.012, 'brass', 8)
        sphere('glb', 0.35 * math.cos(a), 2.68, 0.35 * math.sin(a), 0.07, M_('glbM', (1, 0.95, 0.85), 0.2, 0, 0, 1.45, (1.0, 0.85, 0.6), 1.5), 12)
    try: PH.hdri_world('winter_sky', strength=0.8)
    except Exception as e: print('hdri', e); world((0.85, 0.9, 1.0), 0.6)
    area((XL - 1.2, 2.0, -0.9), (0.0, 1.0, -0.9), 2.2, 1400, (0.95, 0.97, 1.0), sy=2.4)   # window key (soft, from the left)
    area((1.5, 2.6, 3.6), (-0.4, 1.0, -1.0), 2.5, 380, (1.0, 0.94, 0.85))                  # warm fill from the camera side
    area((0.0, 3.05, -0.5), (0.0, 0.0, -0.5), 3.0, 260, (1.0, 0.92, 0.8))                  # ceiling bounce

def modern():
    """a modern living room today: pale blue-grey walls, oak floor, big snowy window, grey sofa, a coffee table, a side
    table with a power strip (the kid plugs the tree lights in there), a white ceiling lamp"""
    M['wallM'] = plaster('wallM', (0.72, 0.78, 0.84), 0.85); M['snowM'] = M_('snowM', (0.95, 0.97, 1.0), 0.7); M['firM'] = M_('firM', (0.1, 0.32, 0.16), 0.8)
    M['floorW'] = PH.pbr_material('wood_floor', scale=0.5) or wood('floorW', (0.55, 0.36, 0.2), 0.4, 9, planks=0.8)
    M['oak'] = wood('oak', (0.6, 0.42, 0.25), 0.4, 7); M['curtR'] = M_('curtR', (0.85, 0.82, 0.74), 0.9)
    H = 2.7; XL, XR, ZB, ZF = -3.2, 3.2, -2.6, 3.6
    box('floor', XL, XR, -0.02, 0, ZB, ZF, 'floorW', 0); box('ceil', XL, XR, H, H + 0.05, ZB, ZF, 'white', 0)
    # back wall with a wide window (x -0.4..2.4)
    wall_with_window(XL, XR, H, ZB, -0.2, 2.4, 0.5, 2.3, 'wallM', 0.08)
    for xx in (-0.2, 1.1, 2.4): box('mullM', xx - 0.03, xx + 0.03, 0.5, 2.3, ZB - 0.06, ZB, 'white', 0.004)
    box('sillM', -0.3, 2.5, 0.46, 0.5, ZB - 0.02, ZB + 0.14, 'white', 0.008)
    box('snowO', -40, 40, -0.3, -0.25, -60, ZB - 0.2, 'snowM', 0)
    for (dx, dz, s) in ((-3, -6, 1.0), (2.5, -8, 1.3), (6, -12, 1.6), (-7, -10, 1.2)):
        cyl('fir', dx, -0.25, dz, 1.2 * s, 4.0 * s, 'firM', 24, r2=0.02); cyl('firS', dx, 1.1 * s, dz, 0.85 * s, 2.1 * s, 'snowM', 24, r2=0.02)
    box('lwM', XL - 0.06, XL, 0, H, ZB, ZF, 'wallM', 0); box('rwM', XR, XR + 0.06, 0, H, ZB, ZF, 'wallM', 0); box('fwM', XL, XR, 0, H, ZF, ZF + 0.06, 'wallM', 0)
    box('skirt', XL, XR, 0, 0.1, ZB, ZB + 0.02, 'white', 0.004)
    rug(-1.6, 1.8, -1.0, 1.6, (0.88, 0.86, 0.8), (0.8, 0.78, 0.72), M_('rugBm', (0.3, 0.42, 0.55), 0.9))
    ph_model('sofa_03', 2.1, 0, 0.3, -math.pi / 2, 1.0); hold('box', x=[1.6, 2.6], y=[0, 0.85], z=[-0.8, 1.4])
    ph_model('CoffeeTable_01', 0.5, 0, 0.6, 0, 1.0)
    ph_model('modern_ceiling_lamp_01', 0.3, H - 0.02, 0.2, 0, 1.0)
    # side table + power strip (white, 4 sockets, a red switch)
    box('stT', 0.15, 0.75, 0.56, 0.6, -1.75, -1.35, 'oak', 0.01)
    for (x, z) in ((0.2, -1.7), (0.7, -1.7), (0.2, -1.4), (0.7, -1.4)): cyl('stL', x, 0, z, 0.018, 0.56, 'oak', 10)
    box('strip', 0.25, 0.65, 0.6, 0.64, -1.6, -1.52, 'white', 0.008)
    for k in range(4): box('sock', 0.3 + k * 0.08, 0.35 + k * 0.08, 0.64, 0.642, -1.58, -1.54, 'ink', 0)
    box('sw', 0.6, 0.63, 0.64, 0.65, -1.58, -1.54, 'red', 0.003)
    hold('box', x=[0.15, 0.75], y=[0, 0.6], z=[-1.75, -1.35])
    # a framed print, plant pot
    box('frm', -2.6, -1.4, 1.3, 2.1, ZB, ZB + 0.03, 'white', 0.01); box('frmI', -2.54, -1.46, 1.36, 2.04, ZB + 0.03, ZB + 0.035, M_('prt', (0.95, 0.55, 0.35), 0.7), 0)
    cyl('potM', -2.6, 0, 0.8, 0.2, 0.4, 'pot', 24); sphere('plant', -2.6, 0.75, 0.8, 0.38, 'leaf', 16)
    try: PH.hdri_world('snow_field_puresky', strength=0.9)
    except Exception as e: print('hdri', e); world((0.85, 0.9, 1.0), 0.6)
    area((1.1, 1.5, ZB - 1.0), (0.4, 1.0, 0.0), 2.6, 1100, (0.95, 0.97, 1.0), sy=1.8)
    area((2.0, 2.3, 3.0), (-0.3, 1.0, -1.2), 2.5, 360, (1.0, 0.95, 0.88))
    area((0.0, 2.6, 0.0), (0.0, 0.0, 0.0), 3.0, 200, (1.0, 0.96, 0.9))

def add_base():
    M.update({'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45)})

# ================================================================ EP17 cameras (three.js coords)
# tree A (candles) and tree B (Johnson's 80 bulbs, on a turning box) stand at (-1.0, 0, -1.6) in the character layer
CAMS = {
    'P1': dict(loc='parlorA', flags=('A',), pos=(1.5, 1.45, 2.7), look=(-0.35, 1.15, -1.2), fov=50, fs=5.6, focus=4.3),     # HOOK + loop end: the burning tree, the family jumps back
    'P2': dict(loc='parlorA', flags=('A',), pos=(0.25, 0.75, 0.25), look=(-1.0, 1.45, -1.6), fov=48, fs=2.8, focus=2.3),    # low on the candles: a branch catches
    'P5': dict(loc='parlorA', flags=('A',), pos=(3.0, 2.85, 3.5), look=(-0.4, 0.8, -1.0), fov=56, fs=8.0, focus=5.8),       # high wide: smoke, the family backs out
    'N1': dict(loc='parlorA', flags=('A',), pos=(2.3, 1.62, -0.55), look=(2.3, 0.74, -1.02), fov=48, fs=4.0, focus=1.0),    # insert: newspapers / the $300 bill drop on the side table
    'J1': dict(loc='parlorB', flags=('B',), pos=(1.05, 1.42, 1.05), look=(0.55, 1.45, -0.55), fov=46, fs=2.8, focus=1.7),   # MCU: Johnson wiring a bulb / the reporter writing
    'J2': dict(loc='parlorB', flags=('B',), pos=(0.15, 0.95, 0.3), look=(-1.0, 1.3, -1.6), fov=46, fs=3.2, focus=2.2),      # low on the bulb tree (bulbs light up, the tree turns)
    'J3': dict(loc='parlorB', flags=('B',), pos=(-2.4, 2.75, 3.3), look=(-0.2, 0.85, -1.2), fov=56, fs=8.0, focus=5.0),     # high wide: the turning tree, guests / the electrician on a ladder
    'M1': dict(loc='modern', pos=(1.7, 1.3, 1.9), look=(-0.2, 0.95, -1.4), fov=52, fs=4.0, focus=3.5),                      # today: a kid plugs the lights in
}
FLAGS = ()
SETS = dict(parlorA=lambda: parlor('A'), parlorB=lambda: parlor('B'), modern=modern)

def build(loc, flags=()):
    global LOC, FLAGS
    LOC = loc; FLAGS = flags; M.clear(); base_mats(); add_base()
    SETS[loc]()
    finish_materials()

def camera(c):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = 2 * math.atan(OS * math.tan(math.radians(c['fov']) / 2)); cam.clip_start = 0.02; cam.clip_end = 6000
    cam.dof.use_dof = True; cam.dof.focus_distance = c.get('focus', (Vector(c['look']) - Vector(c['pos'])).length); cam.dof.aperture_fstop = c.get('fs', 4.0)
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
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc'], c.get('flags', ())); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
