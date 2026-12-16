# EP12 Wouldhave - Blender Cycles background plates (helpers from shaw/plates/plates.py; 12-13 materials/DOF rules).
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


# ================================================================ EP12 Wouldhave - props
def sea_mat(name='sea', c1=(0.02, 0.17, 0.24), c2=(0.06, 0.32, 0.38), foam=0.0, scale=0.25):
    """sea: two-tone blue-green with noise waves (bump) and optional whitecaps (noise -> ramp -> white)"""
    m, nt, b = mat(name, c1, 0.42); m['nofin'] = 1; b.inputs['Specular IOR Level'].default_value = 0.22
    L = nt.links; tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale * 2.2, scale)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.6
    L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*c1, 1); cr.color_ramp.elements[1].color = (*c2, 1)
    if foam:
        e = cr.color_ramp.elements.new(1.0 - foam * 0.25); e.color = (*c2, 1)
        cr.color_ramp.elements[-1].position = 1.0; cr.color_ramp.elements[-1].color = (0.92, 0.95, 0.96, 1)
        e2 = cr.color_ramp.elements.new(1.0 - foam * 0.12); e2.color = (0.85, 0.9, 0.92, 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def hull(name, L, B, D, m, rise=0.45, keel=0.3, nx=40, na=18, solid=0.04, a_rng=(0.0, math.pi), off=0.0):
    """double-ended open boat along x (three.js), keel at y=0 amidships: half-beam b(x), sheer rising to the ends,
    curved keel rising to the ends. a_rng < (0, pi) + off > 0 builds an outer band (cork belt / stripe)"""
    me = bpy.data.meshes.new(name); vs = []; fs = []
    for i in range(nx + 1):
        u = -1 + 2 * i / nx; x = u * L / 2
        b = B / 2 * max(0.0, 1 - abs(u) ** 2.2) ** 0.55 + 0.02
        sh = D + rise * u * u; bot = keel * u ** 4
        for j in range(na + 1):
            a = a_rng[0] + (a_rng[1] - a_rng[0]) * j / na
            z = -b * math.cos(a); y = bot + (sh - bot) * (1 - math.sin(a)) ** 0.55
            if off:
                nzv, nyv = -math.cos(a), -math.sin(a) * 0.6; ln = math.hypot(nzv, nyv); z += off * nzv / ln; y += off * nyv / ln
            vs.append(T(x, y, z))
    for i in range(nx):
        for j in range(na):
            a0 = i * (na + 1) + j; fs.append((a0, a0 + 1, a0 + na + 2, a0 + na + 1))
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.append(gm(m)); [setattr(p, 'use_smooth', True) for p in me.polygons]
    if solid:
        s = o.modifiers.new('sol', 'SOLIDIFY'); s.thickness = solid
    return o

def lifeboat(paint='hullW', stripe='blueS'):
    """Greathead's lifeboat (the 'Original' type) along x, ~9 m x 3 m: white double-ended hull, a blue strake, a thick
    brown cork belt along the sides, curved keel, thwarts, ten oars stowed, steering oar"""
    Lb, Bb, Db = 9.0, 3.0, 1.05
    hull('lb', Lb, Bb, Db, paint, rise=0.5, keel=0.35)
    hull('strake', Lb * 0.97, Bb, Db, stripe, rise=0.5, keel=0.35, nx=40, na=4, solid=0.0, a_rng=(0.0, 0.14), off=0.03)
    hull('cork', Lb * 0.84, Bb, Db, 'corkB', rise=0.5, keel=0.35, nx=40, na=8, solid=0.0, a_rng=(0.16, 0.55), off=0.13)
    box('gun', -Lb * 0.42, Lb * 0.42, Db - 0.02, Db + 0.06, -0.06, 0.06, 'wood2', 0.01) if False else None
    for k in range(5):
        x = -2.8 + k * 1.4; w = Bb / 2 * (1 - abs(x / (Lb / 2)) ** 2.2) ** 0.55
        box('thwart', x - 0.13, x + 0.13, Db - 0.25, Db - 0.18, -w + 0.06, w - 0.06, 'wood2', 0.01)
    for k in range(5):
        x = -2.4 + k * 1.2
        seg((x, Db + 0.05, -1.7), (x + 0.4, Db + 0.08, 1.7), 0.03, 'oarW')
    seg((-4.4, Db + 0.5, 0), (-5.6, 0.4, 0.2), 0.04, 'oarW')
    hold('box', x=[-Lb / 2, Lb / 2], y=[0, Db + 0.4], z=[-Bb / 2 - 0.15, Bb / 2 + 0.15])

def wreck():
    """the collier Adventure aground on the Herd Sand: dark hull heeled over, two masts, yards, broken rigging, torn sails"""
    hull('wh', 26, 7.5, 4.6, 'hullD', rise=1.6, keel=0.8, solid=0.15)
    box('deck', -11, 11, 3.6, 3.75, -3.2, 3.2, 'wood2', 0.02)
    for (x, h) in ((-5, 22), (5, 25)):
        cyl('mast', x, 3.6, 0, 0.35, h, 'mastW', 16)
        for (yy, w) in ((h * 0.55, 8), (h * 0.85, 6)):
            seg((x, 3.6 + yy, -w), (x, 3.6 + yy, w), 0.14, 'mastW', 8)
            for s in (-1, 1): seg((x, 3.6 + yy, s * w), (x + (-4 if x < 0 else 4), 4.0, s * 3.4), 0.03, 'ropeD', 6)
        bpy.ops.mesh.primitive_plane_add(size=1, location=T(x + 0.4, 3.6 + h * 0.66, 0)); sl = bpy.context.object
        sl.scale = (0.1, 6.0, h * 0.22); sl.rotation_euler = (0, math.radians(90), 0); sl.data.materials.append(gm('sailT'))
        sl.rotation_euler = (math.radians(8), math.radians(90), 0)
        for k in range(6): seg((x, 3.6 + h, 0), (x - 10 + k * 4, 3.8, -3.4 if k % 2 else 3.4), 0.025, 'ropeD', 6)
    seg((-11, 4.2, 0), (-19, 6.5, 0), 0.25, 'mastW', 8)

def crowd_backdrop():
    """South Shields behind the beach: houses up the bank, the Lawe House lookout on top"""
    cols = ['houseA', 'houseB', 'houseC', 'houseD']
    for k in range(14):
        x = -40 + k * 6.2; z = 26 + (k % 3) * 3; h = 6 + (k % 4) * 1.5; y0 = 2 + (k % 3) * 1.6
        box('hs', x - 2.8, x + 2.8, y0, y0 + h, z, z + 5, cols[k % 4], 0.04)
        box('rf', x - 3.0, x + 3.0, y0 + h, y0 + h + 0.5, z - 0.3, z + 5.3, 'slateR', 0.03)
        for wx in (x - 1.4, x + 1.4): box('hw', wx - 0.45, wx + 0.45, y0 + h * 0.55, y0 + h * 0.55 + 1.2, z - 0.03, z, 'winD', 0)
        cyl('ch', x + 2.0, y0 + h, z + 2.5, 0.35, 1.6, 'brickR', 8)
    box('bank', -60, 60, -0.5, 3.5, 24, 60, 'grassD', 0.3)
    box('lawe', 8, 15, 6, 14, 36, 42, 'houseB', 0.05); box('lawer', 7.6, 15.4, 14, 14.6, 35.6, 42.4, 'slateR', 0.03)
    cyl('flagp', 11.5, 14.6, 39, 0.08, 6, 'white', 8)

def beach():
    """South Shields beach, 1789, a bright stormy morning: wet and dry sand, foam lines, a rough blue-green sea, the
    wreck heeled over on the Herd Sand far out, the town on the bank behind the crowd"""
    M['sand'] = ground('sand', (0.86, 0.68, 0.42), (0.78, 0.6, 0.36), 0.92, 2.0)
    M['wet'] = M_('wet', (0.55, 0.47, 0.34), 0.3); M['sea'] = sea_mat('sea', foam=0.9 if 'rescue' not in FLAGS else 0.6)
    M['foam'] = M_('foam', (0.95, 0.97, 0.98), 0.6); M['hullD'] = wood('hullD', (0.3, 0.2, 0.13), 0.6, 4)
    M['mastW'] = wood('mastW', (0.42, 0.3, 0.18), 0.6, 6); M['ropeD'] = M_('ropeD', (0.2, 0.15, 0.1), 0.8)
    M['sailT'] = M_('sailT', (0.85, 0.8, 0.68), 0.9); M['grassD'] = M_('grassD', (0.3, 0.5, 0.22), 0.85)
    for k, c in enumerate(((0.86, 0.62, 0.42), (0.78, 0.74, 0.62), (0.62, 0.38, 0.28), (0.84, 0.78, 0.6))): M['house' + 'ABCD'[k]] = plaster('house' + 'ABCD'[k], c)
    M['brickR'] = M_('brickR', (0.6, 0.3, 0.2), 0.8); M['slateR'] = M_('slateRb', (0.3, 0.34, 0.4), 0.5); M['winD'] = M_('winDb', (0.12, 0.16, 0.22), 0.08, 0.3)
    M['hullW'] = M_('hullW', (0.93, 0.92, 0.88), 0.4); M['blueS'] = M_('blueS', (0.1, 0.3, 0.62), 0.4); M['corkB'] = ground('corkB', (0.62, 0.4, 0.2), (0.45, 0.28, 0.14), 0.9, 60.0, 0.3)
    M['oarW'] = wood('oarW', (0.75, 0.6, 0.38), 0.5, 8)
    box('sand', -200, 200, -0.04, 0.0, -9.0, 40, 'sand', 0)
    box('wetb', -200, 200, -0.045, -0.005, -13.0, -9.0, 'wet', 0)
    box('sea', -600, 600, -0.18, -0.12, -900, -9.5, 'sea', 0)
    for k, z in enumerate((-10.2, -15.0, -23.0)):   # surf lines
        box('surf', -200, 200, -0.12, -0.08, z - 0.25 - k * 0.15, z + 0.25, 'foam', 0)
    for (x, z, r) in ((-6, -3, 0.5), (8, 2, 0.35), (3, 6, 0.3), (-12, 4, 0.6)): sphere('rock', x, -0.1, z, r, 'stoneD', 10)
    if 'rescue' not in FLAGS:
        box('sandbank', -60, 70, -0.14, -0.06, -150, -128, 'wet', 2.0)
        for z in (-127, -151): box('brk', -60, 70, -0.12, 0.0, z - 1.0, z + 1.0, 'foam', 0)
        g = group_new(wreck, 10, -1.2, -140, 0.35); g.rotation_euler = (math.radians(14), math.radians(-6), 0.35)
    else:
        group_new(lifeboat, -0.6, 0.0, -6.0, math.radians(82))
        for k in range(4): seg((-3.0 + k * 0.4, 0.0, -2.5 - k * 0.3), (-3.5 + k * 0.4, 0.0, -0.5), 0.05, 'ropeD', 6) if False else None
    crowd_backdrop()
    nishita(0.14, 24, 20)
    sun((-0.6, -0.65, 0.3), 4.6, (1.0, 0.93, 0.82))
    area((6.0, 4.0, 2.0), (0.0, 1.2, 0.0), 6.0, 350, (0.95, 0.97, 1.0))

def tub_and_room():
    """Wouldhave's front room, sunny: sage-green plaster, plank floor, a sash window on the right wall, the table with a
    staved wooden tub of water (the tin model floats in it - character layer), paint pots, a shelf with a ship model"""
    M['wallH'] = plaster('wallH', (0.66, 0.74, 0.62), 0.85); M['boardsH'] = wood('boardsH', (0.6, 0.42, 0.25), 0.5, 6, planks=2.2)
    M['tableW'] = wood('tableW', (0.48, 0.3, 0.16), 0.45, 8); M['stave'] = wood('stave', (0.62, 0.44, 0.26), 0.55, 12)
    M['hoop'] = M_('hoop', (0.25, 0.25, 0.27), 0.4, 0.8); M['tubwater'] = M_('tubwater', (0.05, 0.2, 0.28), 0.12, 0.0)
    M['dado'] = M_('dado', (0.36, 0.22, 0.14), 0.5)
    box('floor', -3, 3, -0.02, 0, -3, 3, 'boardsH', 0); box('ceil', -3, 3, 3.0, 3.05, -3, 3, 'white', 0)
    box('bw', -3, 3, 0, 3.0, -2.56, -2.5, 'wallH', 0); box('lw', -3.06, -3.0, 0, 3.0, -3, 3, 'wallH', 0)
    box('dadoB', -3, 3, 0.9, 0.96, -2.5, -2.46, 'dado', 0.006); box('skirtB', -3, 3, 0, 0.18, -2.5, -2.47, 'dado', 0.006)
    for (a, b2) in ((-3.0, -1.9), (-0.3, 3.0)): box('rw', 3.0, 3.06, 0, 3.0, a, b2, 'wallH', 0)
    box('rwB', 3.0, 3.06, 0, 0.9, -1.9, -0.3, 'wallH', 0); box('rwT', 3.0, 3.06, 2.4, 3.0, -1.9, -0.3, 'wallH', 0)
    for zz in (-1.9, -1.1, -0.3): box('mv', 2.98, 3.04, 0.9, 2.4, zz - 0.03, zz + 0.03, 'white', 0.004)
    for yy in (0.9, 1.65, 2.4): box('mh', 2.98, 3.04, yy - 0.03, yy + 0.03, -1.9, -0.3, 'white', 0.004)
    box('skyR', 9, 9.1, -3, 7, -8, 5, 'sky', 0)
    fine_table(-0.85, 0.85, -1.55, -0.65, 0.78, 'tableW')
    # the tub: staves (lathe) + two iron hoops + water surface
    tb = lathe('tub', [(0.0, 0.0), (0.27, 0.0), (0.3, 0.02), (0.32, 0.2), (0.3, 0.2), (0.28, 0.025), (0.0, 0.025)], 'stave', 40); tb.location = T(0.0, 0.78, -1.1)
    for yy in (0.04, 0.16): torus('hoopT', 0.0, 0.78 + yy, -1.1, 0.305 + yy * 0.08, 0.008, 'hoop')
    cyl('water', 0.0, 0.78 + 0.02, -1.1, 0.295, 0.13, 'tubwater', 48)
    hold('box', x=[-0.29, 0.29], y=[0.78, 0.92], z=[-1.39, -0.81])
    hold('box', x=[-0.32, 0.32], y=[0.78, 0.86], z=[-0.8, -0.79])   # front rim lip, keeps the hull 'in' the tub
    # bench clutter: paint pots + brushes (he trained as a house painter), papers, quill, candlestick
    for k, c in enumerate(('redp', 'yellowp', 'tealp')): cyl('pot', -0.65 + k * 0.13, 0.78, -1.35, 0.05, 0.1, c, 20)
    seg((-0.52, 0.86, -1.35), (-0.48, 1.02, -1.4), 0.008, 'wood2')
    box('paper', 0.36, 0.7, 0.78, 0.782, -0.95, -0.72, 'paper', 0); box('paper2', 0.4, 0.74, 0.782, 0.784, -0.98, -0.75, 'paper', 0)
    for k in range(5): box('ln', 0.42, 0.68, 0.784, 0.785, -0.94 + k * 0.035, -0.935 + k * 0.035, 'ink', 0)
    cyl('cand', 0.62, 0.78, -1.4, 0.05, 0.03, 'brass', 20); cyl('candw', 0.62, 0.81, -1.4, 0.018, 0.2, 'white', 16)
    # shelf on the back wall with a ship model, jugs, books
    box('shelf', -1.6, 0.2, 1.5, 1.54, -2.5, -2.28, 'tableW', 0.006)
    for k, c in enumerate(('redp', 'cobaltp', 'yellowp', 'tealp', 'redp')): box('book', -1.5 + k * 0.07, -1.44 + k * 0.07, 1.54, 1.78 - (k % 2) * 0.04, -2.46, -2.3, c, 0.004)
    cyl('jug', -0.9, 1.54, -2.38, 0.07, 0.18, 'china', 24); cyl('jug2', -0.7, 1.54, -2.38, 0.05, 0.14, 'pot', 24)
    g = group_new(hull, -0.25, 1.54, -2.38, 0.0, 'shipm', 0.5, 0.12, 0.08, 'hullD2', 0.03, 0.02, 20, 8, 0.006)
    seg((-0.25, 1.6, -2.38), (-0.25, 1.95, -2.38), 0.005, 'wood2')
    # a framed sea chart + a clock
    box('chartF', 1.0, 1.9, 1.4, 2.1, -2.5, -2.47, 'wood2', 0.01); box('chart', 1.05, 1.85, 1.45, 2.05, -2.47, -2.465, M_('chartp', (0.9, 0.84, 0.66), 0.8), 0)
    for k in range(6): seg((1.1 + k * 0.12, 1.5, -2.464), (1.2 + k * 0.1, 2.0, -2.464), 0.003, 'cobaltp', 4)
    box('rug', -1.4, 1.4, 0.0, 0.006, -0.4, 1.2, M_('rugR', (0.62, 0.2, 0.16), 0.9), 0)
    for (dx, dz) in ((-0.9, -0.3),): chair(dx - 0.4, -0.2, 0.0, 'tableW') if False else None
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.85, -0.45, -0.3), 3.4, (1.0, 0.95, 0.86))
    area((2.7, 1.9, -1.1), (-0.5, 1.0, -1.4), 2.4, 650, (1.0, 0.95, 0.86))    # window-side key
    area((-0.5, 1.9, 2.6), (0.0, 1.1, -1.2), 3.0, 220, (0.95, 0.97, 1.0))    # camera-side fill
    area((0.0, 2.95, -1.0), (0.0, 0.0, -1.2), 3.0, 140, (1.0, 0.95, 0.88))

def home():
    M['hullD2'] = wood('hullD2', (0.45, 0.28, 0.16), 0.5, 10)
    tub_and_room()

def hall():
    """Lawe House committee room, sunny: soft teal walls, wood dado, long table with a green baize cloth, candlesticks,
    a ledger and quill, a brass telescope at the sea window, a framed chart and portraits"""
    M['wallT'] = plaster('wallT', (0.6, 0.74, 0.74), 0.85); M['boardsT'] = wood('boardsT', (0.56, 0.38, 0.22), 0.5, 6, planks=2.2)
    M['tableT'] = wood('tableT', (0.42, 0.24, 0.12), 0.4, 8); M['baize'] = M_('baize', (0.12, 0.42, 0.24), 0.9); M['dadoT'] = wood('dadoT', (0.45, 0.28, 0.15), 0.5, 7)
    M['ledger'] = M_('ledger', (0.95, 0.92, 0.82), 0.8); M['ledgerC'] = M_('ledgerC', (0.45, 0.12, 0.1), 0.6)
    box('floor', -4, 4, -0.02, 0, -3.5, 3.5, 'boardsT', 0); box('ceil', -4, 4, 3.3, 3.35, -3.5, 3.5, 'white', 0)
    wall_with_window(-4, 4, 3.3, -3.0, -0.8, 0.8, 0.9, 2.7, 'wallT', 0.08)
    for xx in (-0.8, 0.0, 0.8): box('mull', xx - 0.035, xx + 0.035, 0.9, 2.7, -3.03, -2.97, 'white', 0.004)
    for yy in (0.9, 1.5, 2.1, 2.7): box('tr', -0.8, 0.8, yy - 0.035, yy + 0.035, -3.03, -2.97, 'white', 0.004)
    box('sill', -0.9, 0.9, 0.86, 0.9, -3.05, -2.88, 'white', 0.008)
    M['seaW'] = sea_mat('seaW', foam=0.5); box('seaview', -40, 40, -6, 0.5, -60, -12, 'seaW', 0); box('skyB', -40, 40, 0.5, 30, -61, -60, 'sky', 0)
    box('lw', -4.06, -4, 0, 3.3, -3.5, 3.5, 'wallT', 0); box('rw', 4, 4.06, 0, 3.3, -3.5, 3.5, 'wallT', 0)
    for (x0, x1, z0, z1) in ((-4, 4, -2.97, -2.93),): box('dado', x0, x1, 0, 0.95, z0, z1, 'dadoT', 0.01)
    box('dadoL', -3.99, -3.95, 0, 0.95, -3.0, 3.5, 'dadoT', 0.01)
    # long table + baize + chairs behind
    fine_table(-1.7, 1.7, -1.5, -0.6, 0.78, 'tableT', 'baize')
    for x in (-1.1, 0.0, 1.1): chair(x, -1.95, 0.0, 'tableT')
    for x in (-1.2, 1.2):
        cyl('cs', x, 0.78, -1.15, 0.06, 0.02, 'brass', 20); cyl('cst', x, 0.8, -1.15, 0.02, 0.2, 'brass', 12); cyl('cw', x, 1.0, -1.15, 0.018, 0.16, 'white', 12)
    # the ledger (open), quill + inkpot, the H2 insert: "Wm. Wouldhave ... one guinea ... PAID"
    box('ledL', -0.05, 0.3, 0.78, 0.8, -1.12, -0.78, 'ledgerC', 0.004); box('ledP', -0.03, 0.28, 0.8, 0.805, -1.1, -0.8, 'ledger', 0)
    box('ledL2', 0.3, 0.65, 0.78, 0.8, -1.12, -0.78, 'ledgerC', 0.004); box('ledP2', 0.32, 0.63, 0.8, 0.805, -1.1, -0.8, 'ledger', 0)
    rx = (-math.pi / 2 + math.pi / 2, 0, 0)
    for k, (t, s) in enumerate((('LAWE HOUSE 1789', 0.016), ('Life Boat premium', 0.014), ('Wm. Wouldhave', 0.016), ('one guinea  - PAID', 0.016))):
        text(t, 0.475, 0.806, -1.06 + k * 0.07, s, 'ink' if k != 3 else 'redp', rot=(0, 0, 0))
    for k in range(7): box('lnl', 0.0, 0.26, 0.805, 0.806, -1.07 + k * 0.04, -1.068 + k * 0.04, 'ink', 0)
    cyl('inkp', -0.3, 0.78, -1.0, 0.03, 0.05, 'ink', 16); seg((-0.3, 0.83, -1.0), (-0.38, 1.05, -1.08), 0.006, 'white', 6)
    # telescope at the window, chart + portraits
    seg((1.4, 0.0, -2.4), (1.4, 1.1, -2.4), 0.025, 'wood2'); seg((1.2, 1.15, -2.3), (1.7, 1.35, -2.7), 0.05, 'brass', 20)
    box('chartF', -3.2, -1.6, 1.4, 2.4, -2.93, -2.9, 'wood2', 0.01); box('chart', -3.12, -1.68, 1.48, 2.32, -2.9, -2.895, M_('chartT', (0.9, 0.84, 0.66), 0.8), 0)
    for k in range(5): seg((-3.0 + k * 0.28, 1.6, -2.893), (-2.9 + k * 0.25, 2.2, -2.893), 0.004, 'cobaltp', 4)
    for (z, c) in ((-1.6, (0.5, 0.22, 0.2)), (0.4, (0.22, 0.3, 0.5))):
        box('pf', -3.99, -3.95, 1.5, 2.4, z, z + 0.7, 'gold', 0.01); box('pp', -3.95, -3.94, 1.58, 2.32, z + 0.08, z + 0.62, M_('pp' + str(z), c, 0.8), 0)
    hold('box', x=[-1.7, 1.7], y=[0, 0.8], z=[-1.5, -0.6])
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.2, -0.5, 0.8), 3.0, (1.0, 0.95, 0.86))
    area((3.6, 2.2, -0.6), (-0.5, 1.1, -1.2), 2.8, 700, (1.0, 0.95, 0.86))
    area((0.8, 2.0, 3.2), (0.0, 1.1, -1.2), 3.0, 260, (0.95, 0.97, 1.0))
    area((0.0, 2.0, -2.6), (0.0, 1.0, 0.5), 1.8, 260, (0.95, 0.97, 1.0))

def well():
    """South Shields, a sunny street by St Hilda's: cobbles, a round stone well with a wooden winch frame, a bucket on
    the ground beside it (water surface; the curved float is in the character layer), houses and the church tower"""
    M['cob'] = tiles('cob', (0.62, 0.58, 0.52), (0.56, 0.52, 0.47), (0.36, 0.34, 0.3), 9, 0.7, 0.5, w=0.3, h=0.22)
    M['wstone'] = tiles('wstone', (0.78, 0.7, 0.56), (0.72, 0.64, 0.5), (0.5, 0.46, 0.4), 6, 0.85, 0.4, w=0.4, h=0.2, rot=WALLB)
    M['stoneY'] = tiles('stoneYw', (0.84, 0.74, 0.54), (0.8, 0.7, 0.5), (0.62, 0.55, 0.42), 2.2, 0.85, 0.2, w=0.6, h=0.3, rot=WALLB)
    M['stoneD'] = M_('stoneDw', (0.66, 0.58, 0.46), 0.8); M['slateR'] = M_('slateRw', (0.32, 0.36, 0.42), 0.5); M['winD'] = M_('winDw', (0.12, 0.16, 0.22), 0.08, 0.3)
    M['bucketW'] = wood('bucketW', (0.62, 0.44, 0.26), 0.55, 12); M['hoop'] = M_('hoopW', (0.25, 0.25, 0.27), 0.4, 0.8); M['bwater'] = M_('bwater', (0.22, 0.42, 0.48), 0.03)
    M['roofW'] = wood('roofW', (0.5, 0.32, 0.18), 0.6, 6); M['grassW'] = M_('grassW', (0.22, 0.52, 0.18), 0.8)
    box('street', -300, 300, -0.03, 0, -300, 60, 'cob', 0)
    # the well at (0, 0, -0.4)
    w = lathe('wellR', [(0.55, 0.0), (0.78, 0.0), (0.78, 0.82), (0.74, 0.86), (0.55, 0.86), (0.55, 0.0)], 'wstone', 48); w.location = T(0, 0, -0.4)
    cyl('wdark', 0, 0.3, -0.4, 0.56, 0.5, M_('wdark', (0.04, 0.05, 0.06), 0.9), 32)
    for s in (-1, 1): box('post', s * 0.72 - 0.07, s * 0.72 + 0.07, 0.86, 2.3, -0.47, -0.33, 'roofW', 0.01)
    seg((-0.8, 1.75, -0.4), (0.8, 1.75, -0.4), 0.06, 'roofW', 14); seg((0.8, 1.75, -0.4), (0.95, 1.55, -0.4), 0.02, 'iron', 6)
    seg((0.0, 1.72, -0.4), (0.0, 1.2, -0.4), 0.008, 'ropeW', 6) if 'ropeW' in M else None
    for s in (-1, 1): box('roofP', -1.0, 1.0, 2.25, 2.3, -0.4 + s * 0.02, -0.4 + s * 0.65, 'roofW', 0.01, rot=(s * math.radians(-30), 0, 0))
    hold('box', x=[-0.78, 0.78], y=[0, 0.86], z=[-1.18, 0.38])
    # the bucket on the ground beside the well
    bk = lathe('bucket', [(0.0, 0.0), (0.14, 0.0), (0.16, 0.02), (0.17, 0.3), (0.155, 0.3), (0.145, 0.025), (0.0, 0.025)], 'bucketW', 36); bk.location = T(0.95, 0, 0.35)
    for yy in (0.05, 0.25): torus('bh', 0.95, yy, 0.35, 0.163 + yy * 0.03, 0.006, 'hoop')
    cyl('bw', 0.95, 0.02, 0.35, 0.152, 0.22, 'bwater', 36)
    seg((0.79, 0.3, 0.35), (0.95, 0.5, 0.35), 0.006, 'iron', 6); seg((0.95, 0.5, 0.35), (1.11, 0.3, 0.35), 0.006, 'iron', 6)
    hold('box', x=[0.81, 1.09], y=[0.0, 0.24], z=[0.21, 0.49])
    # houses left, the church tower behind
    cols = [(0.86, 0.7, 0.5), (0.78, 0.5, 0.36), (0.88, 0.82, 0.66), (0.7, 0.76, 0.8)]
    for k in range(5):
        z = -6 + k * 5.0; m = plaster('hw' + str(k), cols[k % 4])
        box('house', -7.5, -4.0, 0, 5.5 + (k % 2), z - 2.4, z + 2.4, m, 0.03); box('hroof', -7.6, -3.8, 5.5 + (k % 2), 5.8 + (k % 2), z - 2.5, z + 2.5, 'slateR', 0.02)
        box('door', -4.02, -3.98, 0.1, 2.1, z - 0.45, z + 0.45, M_('dw' + str(k), [(0.1, 0.35, 0.6), (0.7, 0.12, 0.12), (0.12, 0.45, 0.25), (0.85, 0.65, 0.15)][k % 4], 0.4), 0.01)
        for (wz, wy) in ((z + 1.4, 1.0), (z - 1.2, 3.2), (z + 1.2, 3.2)): box('hwin', -4.02, -3.98, wy, wy + 1.2, wz - 0.45, wz + 0.45, 'winD', 0)
    # St Hilda's: nave + square tower with battlements
    box('nave', 1.0, 9.0, 0, 7.0, -16, -11, 'stoneY', 0.05); box('naveR', 0.8, 9.2, 7.0, 7.4, -16.2, -10.8, 'slateR', 0.04)
    box('tower', -2.5, 1.5, 0, 14.0, -15.5, -11.5, 'stoneY', 0.05)
    for k in range(4):
        box('batt', -2.5 + k * 1.15, -2.0 + k * 1.15, 14.0, 14.7, -11.6, -11.4, 'stoneY', 0.02)
    box('clock', -1.0, 0.0, 10.0, 11.0, -11.45, -11.4, 'white', 0.02); box('belfry', -0.9, -0.1, 11.8, 13.2, -11.46, -11.42, 'winD', 0)
    for k in range(3): box('nwin', 2.5 + k * 2.2, 3.4 + k * 2.2, 2.0, 5.0, -11.02, -10.98, 'winD', 0)
    # (a grass strip here rendered as a black band - removed)
    for (x, z) in ((14, -14), (12, -6), (-12, -14)): cyl('trunk', x, 0, z, 0.2, 3.0, 'wood2', 10); sphere('crown', x, 4.0, z, 1.9, 'leaf', 16)
    cyl('farground', 0, -0.6, 0, 4000, 0.5, 'cob', 64)   # no black below-horizon sky past the street
    nishita(0.14, 40, 120)
    sun((-0.6, -0.6, -0.5), 4.8, (1.0, 0.93, 0.82))
    area((3.0, 2.5, 3.0), (0.3, 1.0, 0.0), 3.0, 500, (0.95, 0.97, 1.0))

def yard():
    """Greathead's boatyard on the Tyne, sunny: packed earth + planks, the white lifeboat on trestles, two more hulls
    behind, timber stacks, a tarred shed, the river and far bank"""
    M['earth'] = ground('earth', (0.6, 0.45, 0.3), (0.5, 0.37, 0.24), 0.9, 1.5)
    M['hullW'] = M_('hullWy', (0.94, 0.93, 0.89), 0.4); M['blueS'] = M_('blueSy', (0.1, 0.3, 0.62), 0.4)
    M['corkB'] = ground('corkBy', (0.62, 0.4, 0.2), (0.45, 0.28, 0.14), 0.9, 60.0, 0.3)
    M['oarW'] = wood('oarWy', (0.75, 0.6, 0.38), 0.5, 8); M['timber'] = wood('timber', (0.7, 0.52, 0.32), 0.6, 8)
    M['tar'] = wood('tarS', (0.18, 0.14, 0.12), 0.7, 5, planks=2.0); M['hullR'] = M_('hullR', (0.72, 0.2, 0.14), 0.45); M['hullG'] = M_('hullG', (0.2, 0.45, 0.32), 0.45)
    M['river'] = sea_mat('river', (0.12, 0.32, 0.4), (0.2, 0.45, 0.52), 0.0, 0.5); M['grassY'] = M_('grassY', (0.3, 0.55, 0.22), 0.85)
    box('ground', -200, 200, -0.03, 0, -12, 80, 'earth', 0)
    box('river', -200, 200, -0.4, -0.3, -120, -12, 'river', 0); box('farbank', -200, 200, -0.4, 3.0, -140, -100, 'grassY', 1.0)
    for k in range(10):
        x = -60 + k * 13; box('fh', x, x + 6, 3.0, 8 + (k % 3) * 2, -125, -118, M_('fh' + str(k), [(0.85, 0.7, 0.5), (0.75, 0.48, 0.36), (0.8, 0.8, 0.72)][k % 3], 0.8), 0.05)
    for x in (-2.8, 0.0, 2.8):
        box('trest', x - 0.12, x + 0.12, 0, 0.55, -2.2, 0.2, 'timber', 0.01)
    group_new(lifeboat, 0.0, 0.55, -1.0, 0.0)
    for (x, z, mm, yaw) in ((-7.5, -5.5, 'hullR', 0.4), (7.0, -6.5, 'hullG', -0.3)):
        group_new(hull, x, 0.0, z, yaw, 'oh', 6.5, 2.2, 0.8, mm, 0.35, 0.25)
    for k in range(5): box('tstack', 4.2, 7.8, 0.12 * k, 0.12 * k + 0.1, 1.0, 1.8, 'timber', 0.01)
    box('shed', -14, -6.5, 0, 4.0, -4.0, 2.0, 'tar', 0.03); box('shedR', -14.3, -6.2, 4.0, 4.3, -4.3, 2.3, 'slateR', 0.03) if 'slateR' in M else None
    for k in range(3): seg((-5.2 + k * 0.3, 0, 2.0), (-5.0 + k * 0.3, 2.6, 1.7), 0.04, 'oarW')
    nishita(0.14, 38, 200)
    sun((-0.65, -0.6, -0.45), 5.0, (1.0, 0.93, 0.82))
    area((5.0, 3.0, 5.0), (0.0, 1.2, -1.0), 5.0, 900, (0.95, 0.97, 1.0))

def grave():
    """St Hilda's churchyard, sunny: grass, a flat granite slab carved with a lifeboat and the words, the church wall
    behind, flowers"""
    M['granite'] = ground('granite', (0.5, 0.48, 0.47), (0.36, 0.35, 0.36), 0.7, 40.0, 0.05)
    M['granL'] = M_('granL', (0.7, 0.69, 0.68), 0.5); M['grassG'] = M_('grassG', (0.24, 0.55, 0.2), 0.8)
    M['wstoneG'] = tiles('wstoneG', (0.82, 0.72, 0.54), (0.76, 0.66, 0.5), (0.55, 0.5, 0.42), 3, 0.85, 0.4, w=0.5, h=0.25, rot=WALLB)
    box('grass', -200, 200, -0.03, 0, -200, 60, 'grassG', 0)
    box('plinth', -0.75, 0.75, 0, 0.18, -1.15, 1.15, 'granite', 0.02); box('slab', -0.65, 0.65, 0.18, 0.28, -1.05, 1.05, 'granite', 0.015)
    # carved lifeboat (raised relief, lighter granite) + words, readable from the foot of the slab (+z)
    g = group_new(hull, 0.0, 0.28, -0.35, 0.0, 'relief', 0.95, 0.28, 0.07, 'gold', 0.06, 0.04, 30, 10, 0.0)
    g.scale = (1.0, 1.0, 0.35)
    for k in range(4): seg((-0.3 + k * 0.2, 0.31, -0.42), (-0.2 + k * 0.2, 0.31, -0.25), 0.007, 'gold', 6)
    for (t, z, s) in (('WILLIAM WOULDHAVE', 0.0, 0.07), ('INVENTOR OF THE', 0.22, 0.055), ('LIFEBOAT', 0.36, 0.09), ('1751 - 1821', 0.58, 0.05)):
        text(t, 0.0, 0.282, z, s, 'gold', rot=(0, 0, 0), extrude=0.002)
    box('cwall', -20, 20, 0, 1.4, -7.0, -6.4, 'wstoneG', 0.05); box('ccap', -20, 20, 1.4, 1.5, -7.1, -6.3, 'stoneD', 0.02)
    box('nave', -8, 6, 0, 7.5, -16, -10, 'wstoneG', 0.05)
    for k in range(4): box('cwin', -6.5 + k * 3.2, -5.6 + k * 3.2, 2.4, 5.4, -10.02, -9.98, M_('cwinG', (0.12, 0.16, 0.22), 0.08, 0.3), 0)
    for (x, z) in ((-2.2, -2.5), (2.4, -3.2), (-3.4, 1.5)):  # older headstones
        box('hs', x - 0.35, x + 0.35, 0, 1.0, z - 0.07, z + 0.07, 'granL', 0.04)
    for k in range(14):
        x = -1.1 + (k % 7) * 0.36; z = 1.45 + (k // 7) * 0.25
        cyl('stem', x, 0, z, 0.008, 0.22, 'green', 6); sphere('flw', x, 0.24, z, 0.04, ['redp', 'yellowp', 'white', 'cobaltp'][k % 4], 8)
    for (x, z) in ((-6, -4), (6, -5)): cyl('trunk', x, 0, z, 0.25, 3.5, 'wood2', 10); sphere('crown', x, 4.6, z, 2.2, 'leaf', 16)
    hold('box', x=[-0.75, 0.75], y=[0, 0.28], z=[-1.15, 1.15])
    nishita(0.14, 42, 160)
    sun((-0.5, -0.7, -0.5), 4.8, (1.0, 0.93, 0.82))
    area((2.5, 3.0, 3.0), (0.0, 0.2, 0.0), 3.0, 400, (0.95, 0.97, 1.0))

def add_base():
    M.update({'tealp': M_('tealp', (0.12, 0.55, 0.58), 0.45), 'yellowp': M_('yellowp', (1.0, 0.8, 0.18), 0.45), 'redp': M_('redp', (0.85, 0.14, 0.12), 0.45),
              'cobaltp': M_('cobaltp', (0.12, 0.25, 0.75), 0.45), 'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45),
              'leaf': M_('leaf0', (0.2, 0.55, 0.15), 0.6), 'stoneD': M_('stoneD0', (0.66, 0.58, 0.46), 0.8), 'slateR': M_('slateR0', (0.32, 0.36, 0.42), 0.5),
              'ropeW': M_('ropeW', (0.62, 0.52, 0.36), 0.85), 'hullD2': wood('hullD20', (0.45, 0.28, 0.16), 0.5, 10)})

# ================================================================ EP12 cameras (three.js coords)
CAMS = {
    'K1': dict(loc='home', pos=(0.02, 1.3, -0.58), look=(0.0, 0.92, -1.1), fov=40, fs=2.8, focus=0.65),        # HOOK: the tin boat in the tub
    'K2': dict(loc='home', pos=(0.55, 1.42, 0.55), look=(-0.05, 1.18, -1.5), fov=46, fs=3.2, focus=2.0),     # MCU Wouldhave behind the table
    'B1': dict(loc='beach', pos=(2.0, 2.6, 8.0), look=(6.0, 0.6, -60.0), fov=48, fs=5.6, focus=9.0),          # behind the crowd, the wreck far out
    'B2': dict(loc='beach', pos=(0.5, 2.2, -6.0), look=(9.0, 8.5, -140.0), fov=17, fs=8.0, focus=134.0),      # telephoto: the wreck, sailors on the yards
    'B3': dict(loc='beach', pos=(0.4, 1.15, -4.6), look=(0.0, 1.55, 2.0), fov=50, fs=3.2, focus=5.0),         # low reverse: the crowd's faces, town behind
    'Z1': dict(loc='beach', pos=(3.8, 1.7, 1.6), look=(-0.8, 0.9, -5.0), fov=52, fs=4.0, focus=6.5, flags=('rescue',)),  # the Zetland on the beach
    'H1': dict(loc='hall', pos=(2.3, 1.75, 2.0), look=(-0.3, 1.2, -1.2), fov=54, fs=4.0, focus=3.8),          # Lawe House committee wide
    'H2': dict(loc='hall', pos=(0.45, 1.2, -0.3), look=(0.4, 0.8, -0.95), fov=40, fs=2.4, focus=0.8),         # insert: ledger + the guinea
    'W1': dict(loc='well', pos=(4.2, 1.7, 6.0), look=(0.3, 1.5, -3.0), fov=52, fs=4.0, focus=6.5),            # the street, the church, the well
    'W2': dict(loc='well', pos=(2.6, 1.5, 2.6), look=(0.8, 0.95, -0.3), fov=48, fs=3.2, focus=3.1),          # at the well: the girl + Wouldhave
    'W3': dict(loc='well', pos=(1.12, 0.72, 0.78), look=(0.95, 0.2, 0.35), fov=40, fs=2.4, focus=0.65),       # insert: the float in the bucket
    'W4': dict(loc='well', pos=(0.3, 1.42, 1.6), look=(1.4, 1.3, -0.6), fov=44, fs=2.8, focus=2.45),          # MCU Wouldhave: the idea
    'Y1': dict(loc='yard', pos=(5.6, 1.6, 7.2), look=(0.0, 1.2, -1.0), fov=50, fs=4.0, focus=7.2),           # low angle: the lifeboat + Greathead
    'G1': dict(loc='grave', pos=(0.0, 2.25, 1.9), look=(0.0, 0.25, -0.1), fov=44, fs=4.0, focus=2.6),         # the gravestone with the carved lifeboat
}
FLAGS = ()

SETS = dict(home=home, beach=beach, hall=hall, well=well, yard=yard, grave=grave)

def build(loc, flags=()):
    global LOC, FLAGS
    LOC = loc; FLAGS = flags; M.clear(); base_mats(); add_base()
    SETS[loc]()
    finish_materials()

def camera(c):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = 2 * math.atan(OS * math.tan(math.radians(c['fov']) / 2)); cam.clip_start = 0.02; cam.clip_end = 2000
    cam.dof.use_dof = True; cam.dof.focus_distance = c.get('focus', (Vector(c['look']) - Vector(c['pos'])).length); cam.dof.aperture_fstop = c.get('fs', 4.0)
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = T(*c['pos']); co.rotation_euler = (Vector(T(*c['look'])) - Vector(T(*c['pos']))).to_track_quat('-Z', 'Y').to_euler()

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--holdouts':
        for loc in SETS:
            reset(8, 10); build(loc, ())
        json.dump({'holdouts': HOLD, 'cams': CAMS}, open(a[1], 'w'), indent=1); print('holdouts', {k: len(v) for k, v in HOLD.items()})
    else:
        pid, out = a[0], a[1]; scale = int(a[2]) if len(a) > 2 else 100; samples = int(a[3]) if len(a) > 3 else 64
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc'], c.get('flags', ())); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
