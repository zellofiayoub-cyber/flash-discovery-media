# EP14 Forssmann - Blender Cycles background plates (helpers from wouldhave/plates/plates.py; 12-13 materials/DOF rules).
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


# ================================================================ EP13 Plimsoll - props + sets
def sea_mat(name='sea', c1=(0.02, 0.17, 0.24), c2=(0.06, 0.32, 0.38), foam=0.0, scale=0.25, rough=0.42):
    """sea: two-tone blue-green with noise waves (bump) and optional whitecaps (noise -> ramp -> white)"""
    m, nt, b = mat(name, c1, rough); m['nofin'] = 1; b.inputs['Specular IOR Level'].default_value = 0.22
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
    """double-ended hull along x (three.js), keel at y=0 amidships (from EP12)"""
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

def loadmark(x, y, z, s=1.0, yaw=0.0, m='paintW', letters=True, grid=True):
    """the Plimsoll mark facing +z (rotated by yaw about y), centred on the disc: a ring with a horizontal bar through
    it, the deck line above, L R beside the disc and the seasonal line grid (TF F T S W WNA) forward of it"""
    def P(dx, dy, dz=0.0):
        c, sn = math.cos(yaw), math.sin(yaw); return (x + dx * c + dz * sn, y + dy, z - dx * sn + dz * c)
    objs = []
    r = 0.25 * s
    tr = torus('disc', *P(0, 0), r, 0.022 * s, m, rot=(0, 0, 0)); tr.rotation_euler = (0, 0, -yaw); objs.append(tr)  # torus in Blender XY = three.js XZ? fix below
    tr.rotation_euler = (math.pi / 2, 0, yaw)
    def bar(cx, cy, w, h):
        a = P(cx - w / 2, cy - h / 2); b2 = P(cx + w / 2, cy + h / 2)
        o = box('mk', -w / 2, w / 2, -h / 2, h / 2, -0.004 * s, 0.004 * s, m, 0); o.location = T(*P(cx, cy)); o.rotation_euler = (0, 0, yaw); objs.append(o)
    bar(0, 0, 0.9 * s, 0.045 * s)                  # the line through the disc
    bar(0, 0.62 * s, 0.6 * s, 0.045 * s)           # deck line
    if letters:
        for (t, dx) in (('L', -0.36), ('R', 0.36)):
            o = text(t, *P(dx * s, 0.06 * s, 0.004), 0.17 * s, m, rot=(math.pi / 2, 0, yaw)); objs.append(o)
    if grid:
        gx = 0.75 * s; bar(gx, -0.05 * s, 0.04 * s, 0.62 * s)
        for k, (t, dy) in enumerate((('TF', 0.22), ('F', 0.14), ('T', 0.08), ('S', 0.0), ('W', -0.08), ('WNA', -0.2))):
            bar(gx + (0.14 if k < 2 else -0.14) * s * (1 if k >= 0 else 1), dy * s, 0.28 * s, 0.03 * s)
            o = text(t, *P(gx + (0.36 if k < 2 else -0.4) * s, dy * s - 0.03 * s, 0.004), 0.07 * s, m, rot=(math.pi / 2, 0, yaw), align='CENTER'); objs.append(o)
    return objs

def crate(x, y, z, w, h, d, m='crateW'):
    box('crate', x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, m, 0.02)
    for yy in (y + 0.05, y + h - 0.05): box('cband', x - w / 2 - 0.01, x + w / 2 + 0.01, yy - 0.03, yy + 0.03, z - d / 2 - 0.01, z + d / 2 + 0.01, 'crateD', 0.005)

def barrel(x, y, z, r=0.3, h=0.85, m='barrelW'):
    o = lathe('barrel', [(0, 0), (r * 0.85, 0), (r, h * 0.5), (r * 0.85, h), (0, h)], m, 28); o.location = T(x, y, z)
    for yy in (0.12, h - 0.12): torus('bhoop', x, y + yy, z, r * 0.9 + 0.01, 0.012, 'iron')

def cargo_ship():
    """a modern container ship moored along x, hull side at z=+2.5 (local), waterline at y=0 (local): navy topsides,
    red bottom, white boot-top, the load line mark amidships, colourful container stacks, white bridge + funnel"""
    Lh, H = 120.0, 14.0
    box('hullTop', -Lh / 2, Lh / 2, 0.0, H - 2, -14, 2.5, 'navyH', 0.05)
    box('hullBot', -Lh / 2 + 1, Lh / 2 - 1, -8.0, 0.0, -13.9, 2.45, 'redH', 0.05)
    box('boot', -Lh / 2, Lh / 2, -0.02, 0.08, -14.02, 2.52, 'paintW', 0)   # hidden at the waterline, keeps a crisp edge
    box('rail', -Lh / 2, Lh / 2, H - 2, H - 1.2, 2.3, 2.5, 'paintW', 0.01)
    for k in range(10):   # rows of hull plating seams
        box('seam', -Lh / 2, Lh / 2, 1.0 + k * 1.2, 1.03 + k * 1.2, 2.5, 2.52, 'navyS', 0)
    for k in range(40): box('vseam', -Lh / 2 + k * 3.0, -Lh / 2 + k * 3.0 + 0.03, 0.0, H - 2, 2.5, 2.52, 'navyS', 0)
    text('FLASH TRADER', 28, 8.5, 2.53, 1.6, 'paintW', rot=(math.pi / 2, 0, 0))
    loadmark(0.0, 0.0, 2.53, 2.5, 0.0)
    loadmark(0.0, 0.0, -14.03, 4.0, math.pi)   # the seaward side too (P2)
    text('FLASH TRADER', -28, 8.5, -14.03, 1.6, 'paintW', rot=(math.pi / 2, 0, math.pi))
    cols = ['contR', 'contB', 'contY', 'contG', 'contO', 'contT']
    for i in range(16):
        x = -48 + i * 6.3
        for j in range(4):
            for k in range(2 + (i * 7 + j) % 3):
                box('cont', x - 3.0, x + 3.0, H - 1.2 + k * 2.6, H - 1.2 + k * 2.6 + 2.5, -12.5 + j * 3.6, -9.6 + j * 3.6, cols[(i * 3 + j * 5 + k) % 6], 0.03)
    box('bridge', -60, -48, H - 1.2, H + 14, -13, 1.5, 'paintW', 0.08)
    for k in range(5): box('bwin', -59.5, -48.5, H + 1 + k * 2.6, H + 2 + k * 2.6, 1.5, 1.55, 'winD', 0)
    box('funnel', -58, -52, H + 14, H + 20, -9, -3, 'contR', 0.1)

def crane(x, z):
    for (dx, dz) in ((-4, -3), (4, -3), (-4, 3), (4, 3)): box('cleg', x + dx - 0.4, x + dx + 0.4, 0, 30, z + dz - 0.4, z + dz + 0.4, 'craneB', 0.05)
    box('cbeam', x - 4.5, x + 4.5, 30, 32, z - 3.5, z + 3.5, 'craneB', 0.05)
    box('boom', x - 1.0, x + 1.0, 30.5, 32.2, z - 50, z + 20, 'craneB', 0.05)
    box('cab', x - 1.5, x + 1.5, 27.5, 30, z - 28, z - 25, 'paintW', 0.05)
    for k in range(12): seg((x - 1.0, 30.5, z - 48 + k * 5.6), (x - 1.0, 32.2, z - 45 + k * 5.6), 0.12, 'craneB', 6)

def port():
    """a modern container port on a bright morning: concrete quay (top y=0, edge z=0) with a yellow edge line, bollards
    and rubber fenders; harbour water at y=-0.6; the container ship moored alongside (hull side z=-2.5) with its load line
    exactly at the waterline; gantry cranes, other ships and the city across the water"""
    M['quayC'] = ground('quayC', (0.72, 0.7, 0.66), (0.62, 0.6, 0.56), 0.85, 6.0)
    M['navyH'] = M_('navyH', (0.05, 0.12, 0.32), 0.35); M['navyS'] = M_('navyS', (0.03, 0.08, 0.22), 0.35)
    M['redH'] = M_('redH', (0.62, 0.08, 0.06), 0.4); M['paintW'] = M_('paintW', (0.95, 0.95, 0.93), 0.35)
    M['yel'] = M_('yel', (1.0, 0.78, 0.08), 0.5); M['craneB'] = M_('craneB', (0.12, 0.38, 0.72), 0.4)
    for k, c in enumerate(((0.75, 0.12, 0.1), (0.1, 0.32, 0.68), (0.95, 0.72, 0.1), (0.12, 0.5, 0.25), (0.92, 0.42, 0.08), (0.1, 0.55, 0.58))):
        M['cont' + 'RBYGOT'[k]] = tiles('cont' + 'RBYGOT'[k], c, tuple(v * 0.9 for v in c), tuple(v * 0.7 for v in c), 3.0, 0.45, 0.4, w=0.08, h=2.0, rot=WALLB)
    M['harb'] = sea_mat('harb', (0.05, 0.28, 0.38), (0.1, 0.42, 0.5), 0.15, 0.35, 0.2)
    box('quay', -200, 200, -2.5, 0.0, 0.0, 60, 'quayC', 0.02)
    box('edge', -200, 200, 0.0, 0.004, 0.15, 0.35, 'yel', 0)
    lathe('bollard', [(0, 0), (0.22, 0), (0.2, 0.25), (0.16, 0.32), (0.26, 0.42), (0.26, 0.48), (0, 0.48)], 'iron', 24).location = T(0.3, 0, 0.6)
    for x in range(-60, 61, 12):
        lathe('bollard', [(0, 0), (0.22, 0), (0.2, 0.25), (0.16, 0.32), (0.26, 0.42), (0.26, 0.48), (0, 0.48)], 'iron', 24).location = T(x + 5.0, 0, 0.9)
    for x in range(-60, 61, 8): box('fender', x - 0.9, x + 0.9, -1.4, -0.2, -0.5, 0.0, 'rubber', 0.15)
    box('water', -900, 900, -0.7, -0.6, -900, 0.0, 'harb', 0)
    group_new(cargo_ship, 0.0, -0.6, -5.0, 0.0)  # hull side at z = -2.5
    for x in (-24.0, -48.0): crane(x, 10.0)
    for k in range(8):  # city / far quay across the water
        x = -150 + k * 42; box('far', x, x + 30, -0.6, 10 + (k % 3) * 8, -420, -400, M_('far' + str(k), [(0.85, 0.8, 0.72), (0.7, 0.78, 0.86), (0.9, 0.7, 0.55)][k % 3], 0.8), 0.2)
    cyl('farground', 0, -1.2, 0, 4000, 0.5, 'quayC', 64)
    nishita(0.14, 40, 160)
    sun((-0.5, -0.7, 0.5) if 'seaside' in FLAGS else (-0.5, -0.7, -0.5), 4.8, (1.0, 0.95, 0.85))
    area((4.0, 3.0, 4.0), (0.0, -0.4, -2.5), 4.0, 600, (0.95, 0.97, 1.0))

def tallship(L=26, B=7.5, D=4.6, deck=4.2, masts=((-5, 20), (5, 23)), sails=False):
    """an old wooden merchant ship (EP12 wreck hull) with masts, yards, shrouds"""
    hull('sh', L, B, D, 'hullD', rise=1.4, keel=0.8, solid=0.15)
    hull('shs', L * 0.98, B, D, 'stripeY', rise=1.4, keel=0.8, nx=40, na=3, solid=0.0, a_rng=(0.0, 0.1), off=0.04)
    box('deck', -L * 0.42, L * 0.42, deck, deck + 0.15, -B * 0.42, B * 0.42, 'wood2', 0.02)
    for (x, h) in masts:
        cyl('mast', x, deck, 0, 0.3, h, 'mastW', 16)
        for (yy, w) in ((h * 0.5, 7), (h * 0.8, 5)):
            seg((x, deck + yy, -w), (x, deck + yy, w), 0.12, 'mastW', 8)
            for s in (-1, 1): seg((x, deck + h * 0.9, 0), (x + 1.5, deck + 0.3, s * B * 0.45), 0.025, 'ropeD', 6)
        if sails:
            box('furl', x - 0.25, x + 0.25, deck + h * 0.5 + 0.1, deck + h * 0.5 + 0.45, -6.5, 6.5, 'sailT', 0.1)
    seg((L * 0.42, deck + 0.8, 0), (L * 0.42 + 7, deck + 3.5, 0), 0.2, 'mastW', 8)

def dock_mats():
    M['stoneQ'] = tiles('stoneQ', (0.78, 0.7, 0.58), (0.72, 0.64, 0.52), (0.5, 0.45, 0.38), 1.5, 0.8, 0.3, w=0.9, h=0.45)
    M['hullD'] = wood('hullD', (0.36, 0.22, 0.13), 0.6, 4, planks=1.0); M['mastW'] = wood('mastW', (0.48, 0.34, 0.2), 0.6, 6)
    M['ropeD'] = M_('ropeD', (0.32, 0.24, 0.15), 0.8); M['sailT'] = M_('sailT', (0.9, 0.86, 0.74), 0.9); M['stripeY'] = M_('stripeY', (0.9, 0.7, 0.2), 0.5)
    M['crateW'] = wood('crateW', (0.72, 0.55, 0.34), 0.6, 8, planks=3.0); M['crateD'] = M_('crateD', (0.35, 0.24, 0.14), 0.6)
    M['barrelW'] = wood('barrelW', (0.58, 0.38, 0.2), 0.55, 10); M['harbD'] = sea_mat('harbD', (0.06, 0.3, 0.36), (0.12, 0.44, 0.48), 0.2, 0.35, 0.22)
    M['brickW'] = tiles('brickW', (0.72, 0.36, 0.24), (0.66, 0.32, 0.22), (0.8, 0.76, 0.68), 4.0, 0.8, 0.3, w=0.25, h=0.08, rot=WALLS)
    M['paintW'] = M_('paintW', (0.96, 0.96, 0.94), 0.35); M['funB'] = M_('funB', (0.1, 0.1, 0.11), 0.4); M['funR'] = M_('funR', (0.78, 0.12, 0.08), 0.4)
    M['steamH'] = M_('steamH', (0.12, 0.14, 0.16), 0.45); M['sackC'] = M_('sackC', (0.82, 0.72, 0.52), 0.9)

def dock():
    """Victorian dock, 1860s, a bright windy day: stone quay (top y=0, edge z=0), water at y=-1.0, the overloaded
    'coffin ship' moored alongside, deck barely above the water, crates and sacks piled high; a gangplank; barrels and
    crates on the quay; brick warehouses along the quay to -x; the steamer with the tall funnel at x=+40"""
    dock_mats()
    box('quay', -200, 200, -3.0, 0.0, 0.0, 60, 'stoneQ', 0.02)
    box('qedge', -200, 200, -0.12, 0.0, 0.0, 0.4, M_('qedge', (0.7, 0.64, 0.54), 0.7), 0.02)
    box('water', -900, 900, -1.1, -1.0, -900, 0.0, 'harbD', 0)
    # the coffin ship: hull side at z ~ -2.8, deck top 0.35 m above the water
    g = group_new(tallship, -2.0, -5.0, -6.6, 0.0)
    for i in range(7):   # crates piled high on deck: straight columns of 3-4
        x = -10 + i * 2.8
        for j, zc in enumerate((-7.6, -6.2, -4.8)):
            for k in range(2 + (i + j) % 3):
                crate(x + (j % 2) * 0.4, -0.65 + k * 0.9, zc, 1.3, 0.88, 1.25)
    for k in range(5): cyl('sack', -8.6 + k * 5.6, -0.65, -3.6, 0.42, 0.55, 'sackC', 16)
    box('plank', 0.6, 1.4, -0.33, -0.27, -3.25, 0.35, 'wood2', 0.01, rot=(math.radians(-9.7), 0, 0))
    # quay clutter
    for (x, z) in ((-4.2, 3.0), (-4.9, 3.6), (6.5, 3.4), (7.2, 4.2), (-7.5, 1.4)): barrel(x, 0, z)
    for (x, z, s) in ((-5.6, 2.2, 0.9), (7.4, 2.0, 1.0), (8.4, 2.6, 0.8), (-9.0, 2.0, 1.1)): crate(x, 0, z, s, s, s)
    for x in (-12, -1.0, 9.0, 30.0): lathe('bollard', [(0, 0), (0.2, 0), (0.18, 0.3), (0.26, 0.42), (0.26, 0.5), (0, 0.5)], 'iron', 20).location = T(x, 0, 0.6)
    seg((-1.0, 0.45, 0.6), (-6.0, -0.2, -3.0), 0.03, 'ropeD', 6); seg((9.0, 0.45, 0.6), (7.0, -0.2, -3.0), 0.03, 'ropeD', 6)
    # warehouses along the quay to -x and behind
    for k in range(6):
        x = -70 + k * 9.5; h = 9 + (k % 3) * 2.5
        box('wh', x, x + 9, 0, h, 8.0, 18.0, 'brickW', 0.05); box('whr', x - 0.2, x + 9.2, h, h + 0.6, 7.8, 18.2, M_('whr', (0.32, 0.36, 0.42), 0.5), 0.03)
        for wy in (1.0, 4.0, 7.0):
            if wy + 1.8 < h: box('whw', x + 1.5, x + 3.0, wy, wy + 1.8, 7.97, 8.0, M_('whw', (0.14, 0.2, 0.28), 0.1), 0); box('whw', x + 6.0, x + 7.5, wy, wy + 1.8, 7.97, 8.0, 'winD', 0)
        box('whd', x + 3.6, x + 5.4, 0, 2.6, 7.96, 8.0, M_('whd' + str(k), [(0.1, 0.35, 0.55), (0.12, 0.45, 0.25), (0.6, 0.15, 0.1)][k % 3], 0.5), 0.02)
    for k in range(5): box('whB', -70 + k * 22, -52 + k * 22, 0, 12, 30, 40, 'brickW', 0.05)
    # the steamer at x = +40: black hull, a tall black funnel with a red band - the load line painted ON THE FUNNEL
    box('stH', 26, 56, -3.0, 0.9, -10.5, -3.0, 'steamH', 0.1); box('stD', 27, 55, 0.9, 1.1, -10.3, -3.2, 'wood2', 0.02)
    box('stHouse', 36, 44, 1.1, 3.6, -9.0, -4.6, 'paintW', 0.04)
    cyl('funnel', 40.0, 3.6, -6.8, 2.0, 9.0, 'funB', 64); cyl('funband', 40.0, 10.2, -6.8, 2.01, 1.0, 'funR', 64)
    for x in (31.0, 50.0): cyl('smast', x, 1.1, -6.8, 0.18, 14, 'mastW', 12)
    # (the mark on the funnel is a curved decal in the character layer)
    cyl('farground', 0, -1.6, 0, 4000, 0.5, 'harbD', 64)
    for k in range(6): box('farq', -250 + k * 90, -170 + k * 90, -1.0, 6 + (k % 3) * 4, -260, -240, M_('fq' + str(k), [(0.85, 0.72, 0.55), (0.72, 0.5, 0.4), (0.8, 0.8, 0.74)][k % 3], 0.8), 0.2)
    nishita(0.14, 38, 150)
    sun((-0.55, -0.65, -0.5), 4.8, (1.0, 0.94, 0.84))
    area((4.0, 3.0, 5.0), (0.0, 1.0, 0.0), 5.0, 700, (0.95, 0.97, 1.0))

def sea():
    """open sea in a daylight storm: big displaced waves with whitecaps, the overloaded ship heeled over, green water
    breaking across her deck, low grey-blue sky (bright, not night)"""
    dock_mats()
    M['stormS'] = sea_mat('stormS', (0.03, 0.26, 0.36), (0.1, 0.45, 0.52), 1.6, 0.35, 0.3)
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=220, y_subdivisions=220, size=260, location=T(0, -1.0, -60))
    o = bpy.context.object; o.data.materials.append(M['stormS'])
    tx = bpy.data.textures.new('wv', 'CLOUDS'); tx.noise_scale = 6.0; tx.noise_depth = 3
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = 5.0; d.mid_level = 0.5
    sm = o.modifiers.new('s', 'SUBSURF'); sm.levels = 1; bpy.ops.object.shade_smooth()
    g = group_new(tallship, 0.0, -4.6, -32.0, 0.5, 26, 7.5, 4.6, 4.2, ((-5, 20), (5, 23)), True); g.rotation_euler = (math.radians(-24), math.radians(12), 0.5)
    for k in range(5): crate(-6 + k * 2.5, -0.4 + (k % 2) * 0.6, -31.0, 1.2, 0.8, 1.2) if False else None
    cyl('farground', 0, -3.6, 0, 4000, 0.5, 'stormS', 64)
    world((0.62, 0.7, 0.78), 1.1)
    sun((-0.3, -0.6, -0.7), 2.4, (0.95, 0.96, 1.0))
    area((10.0, 12.0, 0.0), (0.0, 1.0, -30.0), 20.0, 9000, (0.92, 0.95, 1.0))

def jail():
    """a stone prison cell, bright shaft of sun from a small barred window: flagstone floor, stone-block walls, plank
    bench, a tin cup; the cell front = iron bars at z = +1.0 (camera outside)"""
    M['stoneJ'] = tiles('stoneJ', (0.78, 0.62, 0.46), (0.7, 0.55, 0.42), (0.48, 0.4, 0.32), 2.0, 0.85, 0.4, w=0.55, h=0.3, rot=WALLB)
    M['stoneJs'] = tiles('stoneJs', (0.78, 0.62, 0.46), (0.7, 0.55, 0.42), (0.48, 0.4, 0.32), 2.0, 0.85, 0.4, w=0.55, h=0.3, rot=WALLS)
    M['flag'] = tiles('flagJ', (0.6, 0.56, 0.5), (0.55, 0.51, 0.46), (0.4, 0.37, 0.33), 1.2, 0.85, 0.3, w=0.7, h=0.6)
    M['barI'] = M_('barI', (0.16, 0.16, 0.18), 0.45, 0.8); M['benchW'] = wood('benchW', (0.5, 0.34, 0.2), 0.6, 8)
    box('floor', -3, 3, -0.02, 0, -3, 4, 'flag', 0); box('ceil', -3, 3, 2.8, 2.85, -3, 4, 'stoneJ', 0)
    wall_with_window(-3, 3, 2.8, -1.6, -0.45, 0.45, 1.85, 2.45, 'stoneJ', 0.3)
    for xx in (-0.25, 0.0, 0.25): box('wbar', xx - 0.02, xx + 0.02, 1.85, 2.45, -1.75, -1.7, 'barI', 0)
    box('skyJ', -4, 4, 0, 6, -8, -7.9, 'sky', 0)
    box('lwJ', -2.1, -2.0, 0, 2.8, -1.6, 1.0, 'stoneJs', 0); box('rwJ', 2.0, 2.1, 0, 2.8, -1.6, 1.0, 'stoneJs', 0)
    box('bench', -1.6, 0.4, 0.42, 0.48, -1.55, -1.1, 'benchW', 0.01)
    for x in (-1.4, 0.2): box('bleg', x - 0.04, x + 0.04, 0, 0.42, -1.5, -1.15, 'benchW', 0.005)
    hold('box', x=[-1.6, 0.4], y=[0, 0.48], z=[-1.55, -1.1])
    cup(0.0, 0.48, -1.3, 'iron', 0.045)
    seg((-1.7, 0.02, -0.4), (-1.0, 0.02, 0.3), 0.012, 'ropeD', 6) if 'ropeD' in M else None
    # the cell front: bars every 0.24 m, two cross bars, a door frame
    for k in range(-8, 9):
        xx = k * 0.24
        cyl('bar', xx, 0, 1.0, 0.022, 2.8, 'barI', 12); hold('box', x=[xx - 0.022, xx + 0.022], y=[0, 2.8], z=[0.978, 1.022])
    for yy in (0.15, 2.0): box('xbar', -2.0, 2.0, yy - 0.03, yy + 0.03, 0.97, 1.03, 'barI', 0.005)
    hold('box', x=[-2.0, 2.0], y=[0.12, 0.18], z=[0.97, 1.03]); hold('box', x=[-2.0, 2.0], y=[1.97, 2.03], z=[0.97, 1.03])
    box('corr', -3, 3, -0.02, 0.0, 1.0, 6, 'flag', 0); box('corrW', -3, 3, 0, 2.8, 6.0, 6.1, 'stoneJ', 0)
    world((0.85, 0.88, 0.95), 0.6)
    sun((0.3, -0.6, 0.75), 4.0, (1.0, 0.94, 0.82))
    area((0.0, 2.3, -1.3), (-0.4, 0.6, -0.4), 1.2, 260, (1.0, 0.94, 0.82))
    area((0.3, 1.8, 2.8), (0.0, 1.1, -0.6), 2.5, 320, (0.95, 0.97, 1.0))
    area((-1.2, 2.6, 0.0), (-0.4, 0.8, -0.8), 2.0, 160, (1.0, 0.95, 0.88))

def study():
    """Plimsoll's study, sunny: warm-sand walls, bookshelves with coloured spines, a big desk with a green leather top,
    papers, an ink stand, an oil lamp, and the TEST TROUGH: a long wooden trough of water (the model ship floats in it -
    character layer), lead weights in a dish beside it"""
    M['wallS'] = plaster('wallS', (0.86, 0.76, 0.6), 0.85); M['boardsS'] = wood('boardsS', (0.56, 0.38, 0.22), 0.5, 6, planks=2.2)
    M['deskW'] = wood('deskW', (0.42, 0.24, 0.12), 0.4, 8); M['leather'] = M_('leather', (0.12, 0.38, 0.22), 0.6)
    M['troughW'] = wood('troughW', (0.62, 0.44, 0.26), 0.55, 10); M['tw'] = M_('tw', (0.1, 0.34, 0.42), 0.06)
    M['lead'] = M_('lead', (0.42, 0.44, 0.48), 0.4, 0.8); M['shelfW'] = wood('shelfW', (0.46, 0.28, 0.14), 0.45, 8)
    box('floor', -3.5, 3.5, -0.02, 0, -3.5, 3.5, 'boardsS', 0); box('ceil', -3.5, 3.5, 3.0, 3.05, -3.5, 3.5, 'white', 0)
    box('bw', -3.5, 3.5, 0, 3.0, -2.56, -2.5, 'wallS', 0); box('rw', 3.0, 3.06, 0, 3.0, -3.5, 3.5, 'wallS', 0)
    # left wall with a tall window
    for (a, b2) in ((-3.5, -1.8), (-0.2, 3.5)): box('lw', -3.06, -3.0, 0, 3.0, a, b2, 'wallS', 0)
    box('lwB', -3.06, -3.0, 0, 0.8, -1.8, -0.2, 'wallS', 0); box('lwT', -3.06, -3.0, 2.6, 3.0, -1.8, -0.2, 'wallS', 0)
    for zz in (-1.8, -1.0, -0.2): box('mv', -3.04, -2.98, 0.8, 2.6, zz - 0.03, zz + 0.03, 'white', 0.004)
    for yy in (0.8, 1.7, 2.6): box('mh', -3.04, -2.98, yy - 0.03, yy + 0.03, -1.8, -0.2, 'white', 0.004)
    box('skyL', -9.1, -9.0, -3, 7, -8, 5, 'sky', 0)
    # bookshelves on the back wall
    for (x0, x1) in ((-2.9, -0.9), (0.9, 2.9)):
        box('bcase', x0, x1, 0, 2.5, -2.5, -2.15, 'shelfW', 0.01)
        for k in range(5):
            yy = 0.15 + k * 0.48; box('sh', x0 + 0.05, x1 - 0.05, yy, yy + 0.03, -2.45, -2.18, 'shelfW', 0.005)
            xx = x0 + 0.08; j = 0
            while xx < x1 - 0.12:
                w = 0.05 + ((j * 7 + k * 3) % 5) * 0.012; h = 0.3 + ((j * 5 + k) % 4) * 0.03
                box('bk', xx, xx + w, yy + 0.03, yy + 0.03 + h, -2.42, -2.2, ['redp', 'cobaltp', 'tealp', 'yellowp', 'bookG', 'bookB'][(j + k * 2) % 6], 0.004); xx += w + 0.008; j += 1
    M['bookG'] = M['bookG'];
    box('chartF', -0.75, 0.75, 1.3, 2.3, -2.5, -2.47, 'gold', 0.01); box('chart', -0.68, 0.68, 1.37, 2.23, -2.47, -2.465, M_('chartP', (0.9, 0.84, 0.66), 0.8), 0)
    group_new(hull, 0.0, 1.6, -2.46, 0.0, 'chartship', 0.9, 0.05, 0.25, 'hullDs', 0.08, 0.03, 20, 6, 0.0)
    # desk (z -1.25 .. -0.45), the trough on it, papers
    box('dtop', -1.2, 1.2, 0.74, 0.78, -1.25, -0.45, 'deskW', 0.012); box('dleath', -1.05, 1.05, 0.78, 0.783, -1.15, -0.55, 'leather', 0.002)
    for (a, b2) in ((-1.15, -0.6), (0.6, 1.15)):
        box('ped', a, b2, 0, 0.74, -1.2, -0.5, 'deskW', 0.01)
        for k in range(3): box('drw', a + 0.05, b2 - 0.05, 0.08 + k * 0.22, 0.26 + k * 0.22, -0.5, -0.49, 'shelfW', 0.006); sphere('knob', (a + b2) / 2, 0.17 + k * 0.22, -0.48, 0.015, 'brass', 8)
    hold('box', x=[-1.2, 1.2], y=[0, 0.79], z=[-1.25, -0.45])
    if 'office' in FLAGS:
        world((0.85, 0.9, 1.0), 0.5); sun((0.85, -0.45, -0.25), 3.4, (1.0, 0.95, 0.86)); area((-2.7, 1.9, -0.9), (0.3, 1.0, -0.9), 2.4, 650, (1.0, 0.95, 0.86)); area((0.6, 1.9, 2.6), (0.0, 1.1, -0.9), 3.0, 240, (0.95, 0.97, 1.0))
        box('blotter', -0.35, 0.35, 0.783, 0.786, -1.0, -0.7, M_('blot', (0.55, 0.12, 0.12), 0.8), 0); return
    # the trough: 0.9 x 0.26, 0.14 deep, water surface at y 0.9
    box('trB', -0.45, 0.45, 0.783, 0.8, -0.98, -0.72, 'troughW', 0.005)
    for (z0, z1) in ((-0.98, -0.96), (-0.74, -0.72)): box('trS', -0.45, 0.45, 0.783, 0.908, z0, z1, 'troughW', 0.004)
    for x0 in (-0.45, 0.43): box('trE', x0, x0 + 0.02, 0.783, 0.908, -0.98, -0.72, 'troughW', 0.004)
    box('trWater', -0.43, 0.43, 0.8, 0.9, -0.96, -0.74, 'tw', 0)
    hold('box', x=[-0.43, 0.43], y=[0.78, 0.9], z=[-0.96, -0.74]); hold('box', x=[-0.45, 0.45], y=[0.78, 0.908], z=[-0.74, -0.72])
    # lead weights in a brass dish, papers with a drawn mark, inkstand, lamp
    cyl('dish', 0.68, 0.783, -0.82, 0.09, 0.02, 'brass', 24)
    for k in range(5): box('lw', 0.62 + (k % 3) * 0.04, 0.655 + (k % 3) * 0.04, 0.803, 0.83, -0.86 + (k // 3) * 0.06, -0.83 + (k // 3) * 0.06, 'lead', 0.004)
    box('paperS', -0.95, -0.6, 0.783, 0.785, -0.98, -0.72, 'paper', 0)
    torus('pmk', -0.78, 0.787, -0.85, 0.045, 0.004, 'ink'); box('pml', -0.87, -0.69, 0.785, 0.788, -0.853, -0.847, 'ink', 0)
    cyl('inkS', -0.4, 0.783, -1.12, 0.035, 0.05, 'ink', 16); seg((-0.4, 0.83, -1.12), (-0.48, 1.0, -1.18), 0.005, 'white', 6)
    cyl('lampB', 0.95, 0.783, -1.1, 0.07, 0.04, 'brass', 20); cyl('lampS', 0.95, 0.82, -1.1, 0.018, 0.22, 'brass', 12)
    sphere('lampG', 0.95, 1.12, -1.1, 0.09, M_('lampG', (0.95, 0.9, 0.7), 0.1, 0, 0, 1.45, (1.0, 0.85, 0.55), 2.0), 20)
    box('rug', -1.8, 1.8, 0.0, 0.006, -2.0, 1.4, M_('rugS', (0.55, 0.18, 0.16), 0.9), 0)
    world((0.85, 0.9, 1.0), 0.5)
    sun((0.85, -0.45, -0.25), 3.4, (1.0, 0.95, 0.86))
    area((-2.7, 1.9, -0.9), (0.3, 1.0, -0.9), 2.4, 650, (1.0, 0.95, 0.86))
    area((0.6, 1.9, 2.6), (0.0, 1.1, -0.9), 3.0, 240, (0.95, 0.97, 1.0))
    area((0.0, 2.95, -0.9), (0.0, 0.0, -0.9), 3.0, 140, (1.0, 0.95, 0.88))

def commons():
    """the House of Commons, 1875, daylight: green leather benches in four tiers on both sides of the floor (benches run
    along z), the Table with the gold mace and two dispatch boxes, the canopied Speaker's chair at the far end (z -12),
    dark oak panelling, tall bright windows above the galleries"""
    M['oak'] = wood('oak', (0.4, 0.24, 0.12), 0.45, 7, planks=1.2); M['oakL'] = wood('oakL', (0.52, 0.34, 0.18), 0.45, 7)
    M['greenL'] = M_('greenL', (0.12, 0.42, 0.22), 0.55); M['carpet'] = M_('carpetC', (0.16, 0.36, 0.22), 0.95)
    M['stoneC'] = plaster('stoneC', (0.84, 0.78, 0.66), 0.8); M['winC'] = M_('winC', (0, 0, 0), 1, emit=(0.95, 0.96, 1.0), estr=4.0)
    box('floor', -8, 8, -0.02, 0, -16, 6, 'carpet', 0)
    box('aisle', -0.9, 0.9, 0.0, 0.004, -11, 4, M_('redC', (0.6, 0.12, 0.1), 0.9), 0)
    for s in (-1, 1):
        for k in range(4):
            xi = 2.4 + k * 0.85; y0 = k * 0.42
            def X(a, b2): return (a, b2) if s > 0 else (-b2, -a)
            box('riser', *X(xi, xi + 0.85), 0, y0 + 0.02, -11, 3.5, 'oak', 0.01)
            box('seat', *X(xi + 0.05, xi + 0.6), y0 + 0.02, y0 + 0.46, -11, 3.5, 'greenL', 0.04)
            box('back', *X(xi + 0.6, xi + 0.72), y0 + 0.46, y0 + 1.0, -11, 3.5, 'greenL', 0.04)
            for z in (-11.05, 3.5): box('bend', *X(xi, xi + 0.85), 0, y0 + 0.9, z, z + 0.06, 'oak', 0.01)
            a, b2 = X(xi, xi + 0.6); hold('box', x=[a, b2], y=[0, y0 + 0.46], z=[-11, 3.5])
        box('panel', (5.8 if s > 0 else -6.2), (6.2 if s > 0 else -5.8), 0, 5.0, -16, 6, 'oak', 0.02)
        box('gall', (4.6 if s > 0 else -6.2), (6.2 if s > 0 else -4.6), 4.2, 4.5, -12, 4, 'oakL', 0.02)
        for k in range(6):
            z = -11 + k * 2.6; box('win', (6.15 if s > 0 else -6.2), (6.2 if s > 0 else -6.15), 5.6, 8.6, z, z + 1.4, 'winC', 0)
        box('upper', (6.2 if s > 0 else -6.3), (6.3 if s > 0 else -6.2), 5.0, 10, -16, 6, 'stoneC', 0)
    box('ceilC', -8, 8, 10, 10.2, -16, 6, 'oakL', 0)
    for k in range(9): box('beam', -6.2, 6.2, 9.6, 10.0, -14 + k * 2.4, -13.7 + k * 2.4, 'oak', 0.02)
    # the Table + mace + dispatch boxes
    box('table', -0.75, 0.75, 0.72, 0.82, -8.4, -5.2, 'oak', 0.015); box('tcloth', -0.7, 0.7, 0.82, 0.825, -8.3, -5.3, 'greenL', 0)
    for (x, z) in ((-0.65, -8.3), (0.65, -8.3), (-0.65, -5.3), (0.65, -5.3)): cyl('tleg', x, 0, z, 0.05, 0.72, 'oak', 16)
    hold('box', x=[-0.75, 0.75], y=[0, 0.83], z=[-8.4, -5.2])
    for (x, z) in ((-0.5, -6.0), (0.5, -6.0)): box('dbox', x - 0.18, x + 0.18, 0.825, 1.0, z - 0.14, z + 0.14, 'oakL', 0.01); box('dbrass', x - 0.19, x + 0.19, 0.95, 0.97, z - 0.15, z + 0.15, 'brass', 0.003)
    seg((0.0, 0.92, -7.9), (0.0, 0.92, -6.6), 0.03, 'gold', 16); sphere('maceH', 0.0, 0.94, -7.95, 0.09, 'gold', 16); cyl('crown', 0.0, 0.95, -8.05, 0.07, 0.08, 'gold', 16) if False else None
    # Speaker's chair: high canopied throne
    box('spBase', -1.0, 1.0, 0, 0.5, -12.8, -11.8, 'oak', 0.02); box('spSeat', -0.6, 0.6, 0.5, 1.0, -12.6, -12.0, 'greenL', 0.04)
    box('spBack', -0.75, 0.75, 0.5, 3.6, -12.9, -12.6, 'oak', 0.02)
    for x in (-0.75, 0.75): box('spPost', x - 0.08, x + 0.08, 0.5, 4.2, -12.3, -12.14, 'oak', 0.02)
    box('canopy', -1.0, 1.0, 4.2, 4.6, -12.95, -11.9, 'oak', 0.03); cyl('spire', 0.0, 4.6, -12.4, 0.35, 1.6, 'oakL', 8, r2=0.02)
    box('arms', -0.4, 0.4, 2.6, 3.3, -12.59, -12.55, 'gold', 0.01)
    box('endw', -8, 8, 0, 10, -14.0, -13.9, 'oak', 0.02)
    for k in range(-3, 4): box('arch', k * 1.6 - 0.5, k * 1.6 + 0.5, 5.5, 8.6, -13.89, -13.85, 'winC', 0) if abs(k) > 0 else None
    world((0.9, 0.9, 0.92), 0.6)
    area((0.0, 9.0, -4.0), (0.0, 0.0, -4.0), 10.0, 2600, (1.0, 0.96, 0.88), 18.0)
    area((5.5, 6.5, -4.0), (0.0, 1.0, -4.0), 6.0, 1400, (0.95, 0.97, 1.0), 14.0)
    area((-5.5, 6.5, -4.0), (0.0, 1.0, -4.0), 6.0, 900, (1.0, 0.95, 0.88), 14.0)

def add_base():
    M.update({'tealp': M_('tealp', (0.12, 0.55, 0.58), 0.45), 'yellowp': M_('yellowp', (1.0, 0.8, 0.18), 0.45), 'redp': M_('redp', (0.85, 0.14, 0.12), 0.45),
              'cobaltp': M_('cobaltp', (0.12, 0.25, 0.75), 0.45), 'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45),
              'leaf': M_('leaf0', (0.2, 0.55, 0.15), 0.6), 'stoneD': M_('stoneD0', (0.66, 0.58, 0.46), 0.8), 'slateR': M_('slateR0', (0.32, 0.36, 0.42), 0.5),
              'winD': M_('winD0', (0.12, 0.16, 0.22), 0.08, 0.3), 'paintW': M_('paintW0', (0.95, 0.95, 0.93), 0.35),
              'bookG': M_('bookG', (0.15, 0.42, 0.22), 0.5), 'bookB': M_('bookB', (0.45, 0.2, 0.12), 0.5), 'hullDs': wood('hullDs', (0.45, 0.28, 0.16), 0.5, 10),
              'foamS': M_('foamS', (0.92, 0.95, 0.96), 0.6), 'ropeD': M_('ropeD0', (0.32, 0.24, 0.15), 0.8)})

def tiles_wall(name, c1, c2, rot=WALLB, scale=6.0):
    return tiles(name, c1, c2, tuple(v * 0.82 for v in c1), scale, 0.3, 0.2, w=0.5, h=0.5, rot=rot)

def xray():
    """1929 X-ray room, bright: mint walls over white tiles, plank floor, the X-ray tube on a tall wooden stand behind
    the patient spot (the fluoroscope screen in front of his chest is in the character layer), cables, a lead apron on
    a hook, a window"""
    M['mint'] = plaster('mint', (0.66, 0.82, 0.74), 0.85); M['tileW'] = tiles_wall('tileW', (0.94, 0.94, 0.9), (0.9, 0.9, 0.86))
    M['tileS'] = tiles_wall('tileS', (0.94, 0.94, 0.9), (0.9, 0.9, 0.86), WALLS); M['boardsX'] = wood('boardsX', (0.58, 0.4, 0.24), 0.5, 6, planks=2.2)
    M['standW'] = wood('standW', (0.45, 0.28, 0.14), 0.45, 8); M['bulb'] = M_('bulb', (0.85, 0.95, 1.0), 0.03, 0, 0.9, 1.5)
    M['cable'] = M_('cable', (0.12, 0.12, 0.12), 0.5)
    box('floor', -4, 4, -0.02, 0, -4, 4, 'boardsX', 0); box('ceil', -4, 4, 3.1, 3.15, -4, 4, 'white', 0)
    box('bwT', -4, 4, 0, 1.3, -2.56, -2.5, 'tileW', 0); box('bw', -4, 4, 1.3, 3.1, -2.56, -2.5, 'mint', 0)
    box('rail', -4, 4, 1.28, 1.34, -2.5, -2.47, 'white', 0.006)
    box('lwT', -3.06, -3.0, 0, 1.3, -4, 4, 'tileS', 0); box('lw', -3.06, -3.0, 1.3, 3.1, -4, 4, 'mint', 0)
    box('rwT', 3.0, 3.06, 0, 1.3, -4, -0.6, 'tileS', 0); box('rw', 3.0, 3.06, 1.3, 3.1, -4, -0.6, 'mint', 0)
    box('rwB', 3.0, 3.06, 0, 3.1, 1.2, 4, 'mint', 0); box('rwW0', 3.0, 3.06, 0, 0.9, -0.6, 1.2, 'mint', 0); box('rwW1', 3.0, 3.06, 2.6, 3.1, -0.6, 1.2, 'mint', 0)
    for zz in (-0.6, 0.3, 1.2): box('mv', 2.98, 3.04, 0.9, 2.6, zz - 0.03, zz + 0.03, 'white', 0.004)
    box('skyX', 9, 9.1, -3, 7, -8, 5, 'sky', 0)
    # the tube stand behind the patient spot (x 0, z -1.3): two posts, a cross arm, the glass tube in a wooden box
    for x in (-0.55, 0.55): box('post', x - 0.05, x + 0.05, 0, 2.4, -1.75, -1.65, 'standW', 0.01)
    box('base', -0.75, 0.75, 0, 0.08, -1.95, -1.45, 'standW', 0.01); box('xarm', -0.6, 0.6, 1.25, 1.38, -1.75, -1.65, 'standW', 0.01)
    box('tbox', -0.25, 0.25, 1.1, 1.55, -1.95, -1.65, 'standW', 0.02); sphere('tube', 0.0, 1.32, -1.8, 0.13, 'bulb', 24)
    seg((0.0, 1.55, -1.8), (0.6, 2.9, -2.3), 0.015, 'cable'); seg((0.25, 1.4, -1.8), (1.6, 2.6, -2.45), 0.015, 'cable')
    # control desk with dials, a lead apron on a hook, a chair
    box('ctl', 1.6, 2.6, 0, 0.9, -2.45, -1.9, 'standW', 0.02); box('ctlTop', 1.55, 2.65, 0.9, 0.94, -2.5, -1.85, 'iron', 0.01)
    for k in range(3): cyl('dial', 1.8 + k * 0.3, 0.94, -2.2, 0.06, 0.02, 'brass', 20); box('needle', 1.79 + k * 0.3, 1.81 + k * 0.3, 0.96, 0.965, -2.25, -2.18, 'ink', 0)
    box('apron', -2.4, -1.85, 0.8, 1.75, -2.48, -2.42, M_('apron', (0.32, 0.36, 0.5), 0.6), 0.03)
    box('poster', -1.6, -0.9, 1.6, 2.5, -2.5, -2.48, M_('poster', (0.92, 0.88, 0.75), 0.8), 0.004)
    for k in range(6): box('pl', -1.5, -1.0, 2.35 - k * 0.12, 2.37 - k * 0.12, -2.478, -2.476, 'ink', 0)
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.85, -0.45, -0.3), 3.2, (1.0, 0.95, 0.86))
    area((2.7, 1.9, 0.3), (0.0, 1.2, -1.2), 2.4, 650, (1.0, 0.95, 0.86))
    area((-0.6, 1.9, 2.8), (0.0, 1.2, -1.2), 3.0, 260, (0.95, 0.97, 1.0))

def oroom():
    """1929 operating room, bright: white tiles to 1.6 m, pale green above, terrazzo floor, an iron operating table with a
    white sheet and leather straps, a big round lamp above, a glass instrument cabinet, a side table for his arm, a sink"""
    M['green'] = plaster('greenO', (0.72, 0.84, 0.76), 0.85); M['tileW'] = tiles_wall('tileWo', (0.95, 0.95, 0.92), (0.91, 0.91, 0.88))
    M['tileS'] = tiles_wall('tileSo', (0.95, 0.95, 0.92), (0.91, 0.91, 0.88), WALLS); M['terr'] = ground('terr', (0.78, 0.76, 0.72), (0.66, 0.64, 0.6), 0.5, 40.0, 0.02)
    M['enamel'] = M_('enamel', (0.92, 0.93, 0.92), 0.25, 0.1); M['sheet'] = M_('sheet', (0.97, 0.97, 0.95), 0.85); M['strap'] = M_('strap', (0.45, 0.25, 0.12), 0.6)
    M['glassC'] = M_('glassC', (0.9, 0.97, 1.0), 0.03, 0, 1.0, 1.5)
    box('floor', -4, 4, -0.02, 0, -4, 4, 'terr', 0); box('ceil', -4, 4, 3.2, 3.25, -4, 4, 'white', 0)
    box('bwT', -4, 4, 0, 1.6, -2.56, -2.5, 'tileW', 0); box('bw', -4, 4, 1.6, 3.2, -2.56, -2.5, 'green', 0)
    box('lwT', -3.06, -3.0, 0, 1.6, -4, 4, 'tileS', 0)
    for (a, b2) in ((-4, -1.6), (0.4, 4)): box('lw', -3.06, -3.0, 1.6, 3.2, a, b2, 'green', 0)
    box('lwB', -3.06, -3.0, 1.6, 1.7, -1.6, 0.4, 'green', 0); box('lwTop', -3.06, -3.0, 2.9, 3.2, -1.6, 0.4, 'green', 0)
    for zz in (-1.6, -0.6, 0.4): box('mv', -3.04, -2.98, 1.7, 2.9, zz - 0.03, zz + 0.03, 'white', 0.004)
    box('skyO', -9.1, -9.0, -3, 7, -8, 5, 'sky', 0)
    box('rwT', 3.0, 3.06, 0, 1.6, -4, 4, 'tileS', 0); box('rw', 3.0, 3.06, 1.6, 3.2, -4, 4, 'green', 0)
    # operating table along x at z -1.2: pedestal, top, sheet, straps
    cyl('ped', 0.0, 0, -1.2, 0.18, 0.7, 'iron', 24); box('ttop', -1.0, 1.0, 0.7, 0.8, -1.5, -0.9, 'enamel', 0.02)
    box('tsheet', -0.95, 0.95, 0.8, 0.83, -1.48, -0.92, 'sheet', 0.01); box('pillow', -0.95, -0.6, 0.83, 0.9, -1.4, -1.0, 'sheet', 0.03)
    hold('box', x=[-1.0, 1.0], y=[0, 0.83], z=[-1.5, -0.9])
    # the lamp above
    cyl('lampP', 0.0, 2.5, -1.2, 0.02, 0.7, 'iron', 8); lathe('lampS', [(0.0, 0.0), (0.45, 0.0), (0.42, 0.12), (0.12, 0.25), (0.0, 0.25)], 'enamel', 40).location = T(0.0, 2.25, -1.2)
    cyl('lampG', 0.0, 2.24, -1.2, 0.38, 0.01, M_('lampGl', (0, 0, 0), 1, emit=(1.0, 0.97, 0.9), estr=6.0), 40)
    # glass instrument cabinet on the back wall
    box('cab', 1.3, 2.5, 0.0, 2.0, -2.5, -2.1, 'enamel', 0.02); box('cabG', 1.36, 2.44, 0.9, 1.94, -2.1, -2.08, 'glassC', 0)
    for yy in (1.2, 1.55): box('csh', 1.36, 2.44, yy, yy + 0.02, -2.46, -2.12, 'glassC', 0)
    for k in range(7): seg((1.45 + k * 0.13, 1.23, -2.3), (1.5 + k * 0.13, 1.23, -2.2), 0.008, 'steel', 6)
    for k in range(5): cyl('jar', 1.5 + k * 0.2, 1.57, -2.3, 0.04, 0.14, 'glassC', 16)
    # side table for the arm + a stool (he sits at the table's foot, x 1.3)
    box('side', 1.25, 1.75, 0.78, 0.82, -0.75, -0.35, 'enamel', 0.01); cyl('sideP', 1.5, 0, -0.55, 0.03, 0.78, 'steel', 10)
    box('towel', 1.3, 1.7, 0.82, 0.83, -0.72, -0.4, 'sheet', 0.004)
    hold('box', x=[1.25, 1.75], y=[0, 0.83], z=[-0.75, -0.35])
    # sink + mirror on the left wall
    box('sink', -2.95, -2.45, 0.8, 0.95, 0.6, 1.3, 'enamel', 0.03); cyl('tap', -2.85, 0.95, 0.95, 0.015, 0.25, 'steel', 8)
    world((0.85, 0.9, 1.0), 0.5)
    sun((0.85, -0.45, -0.3), 3.2, (1.0, 0.95, 0.86))
    area((-2.7, 2.0, -0.6), (0.3, 1.0, -1.0), 2.4, 650, (1.0, 0.95, 0.86))
    area((0.6, 2.0, 3.0), (0.3, 1.0, -1.0), 3.0, 280, (0.95, 0.97, 1.0))
    area((0.0, 2.2, -1.2), (0.0, 0.8, -1.2), 1.0, 260, (1.0, 0.97, 0.9))

def cathlab():
    """a modern cath lab, bright: pale blue walls, grey floor, the patient table, a big white C-arm over it, a boom with
    three monitors (the angiogram on them is in the character layer), teal accents"""
    M['blueW'] = plaster('blueW', (0.72, 0.82, 0.9), 0.8); M['vinyl'] = ground('vinyl', (0.7, 0.72, 0.74), (0.62, 0.64, 0.66), 0.5, 20.0, 0.02)
    M['plastW'] = M_('plastW', (0.94, 0.95, 0.95), 0.35); M['tealA'] = M_('tealA', (0.1, 0.55, 0.6), 0.4); M['screenK'] = M_('screenK', (0.02, 0.02, 0.03), 0.2)
    box('floor', -4, 4, -0.02, 0, -4, 4, 'vinyl', 0); box('ceil', -4, 4, 3.0, 3.05, -4, 4, 'plastW', 0)
    box('bw', -4, 4, 0, 3.0, -2.56, -2.5, 'blueW', 0); box('lw', -3.06, -3.0, 0, 3.0, -4, 4, 'blueW', 0); box('rw', 3.0, 3.06, 0, 3.0, -4, 4, 'blueW', 0)
    box('stripe', -4, 4, 1.0, 1.08, -2.5, -2.48, 'tealA', 0)
    for k in range(4): box('cl', -2.5 + k * 1.6, -1.7 + k * 1.6, 2.99, 3.0, -1.6, 0.4, M_('clight', (0, 0, 0), 1, emit=(1.0, 1.0, 0.98), estr=3.0), 0)
    box('table', -1.2, 1.2, 0.85, 0.95, -1.35, -0.85, 'plastW', 0.02); box('tpad', -1.15, 1.15, 0.95, 1.0, -1.32, -0.88, 'tealA', 0.02)
    box('tbase', -0.4, 0.4, 0, 0.85, -1.25, -0.95, 'plastW', 0.03)
    hold('box', x=[-1.2, 1.2], y=[0, 1.0], z=[-1.35, -0.85])
    # C-arm: a ring segment around the table at x -0.2
    o = lathe('carm', [(0.95, -0.08), (1.1, -0.08), (1.1, 0.08), (0.95, 0.08)], 'plastW', 48, arc=math.pi * 1.1, a0=-math.pi * 0.05)
    o.rotation_euler = (math.pi / 2, 0, math.pi / 2); o.location = T(-0.2, 1.0, -1.1)
    box('carmB', -0.45, 0.05, 0, 0.3, -2.4, -1.9, 'plastW', 0.03); seg((-0.2, 0.3, -2.15), (-0.2, 0.0, -2.15), 0.2, 'plastW')
    cyl('det', -0.2, 1.95, -1.1, 0.25, 0.2, 'plastW', 32)
    # monitor boom: three screens facing the camera side (+z), above the table's far side
    box('boom', 0.4, 2.2, 2.0, 2.06, -1.9, -1.84, 'plastW', 0.01)
    for k in range(3): box('mon', 0.45 + k * 0.6, 1.0 + k * 0.6, 1.45, 1.95, -1.9, -1.84, 'screenK', 0.01)
    world((0.88, 0.92, 1.0), 0.6)
    area((0.0, 2.9, -0.8), (0.0, 0.0, -0.8), 3.0, 900, (1.0, 0.98, 0.95))
    area((2.5, 2.0, 2.0), (0.0, 1.2, -1.0), 3.0, 350, (0.95, 0.97, 1.0))

def add_base():
    M.update({'tealp': M_('tealp', (0.12, 0.55, 0.58), 0.45), 'yellowp': M_('yellowp', (1.0, 0.8, 0.18), 0.45), 'redp': M_('redp', (0.85, 0.14, 0.12), 0.45),
              'cobaltp': M_('cobaltp', (0.12, 0.25, 0.75), 0.45), 'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45),
              'leaf': M_('leaf0', (0.2, 0.55, 0.15), 0.6), 'stoneD': M_('stoneD0', (0.66, 0.58, 0.46), 0.8), 'slateR': M_('slateR0', (0.32, 0.36, 0.42), 0.5),
              'winD': M_('winD0', (0.12, 0.16, 0.22), 0.08, 0.3), 'paintW': M_('paintW0', (0.95, 0.95, 0.93), 0.35),
              'bookG': M_('bookG', (0.15, 0.42, 0.22), 0.5), 'bookB': M_('bookB', (0.45, 0.2, 0.12), 0.5), 'hullDs': wood('hullDs', (0.45, 0.28, 0.16), 0.5, 10),
              'foamS': M_('foamS', (0.92, 0.95, 0.96), 0.6), 'ropeD': M_('ropeD0', (0.32, 0.24, 0.15), 0.8)})

# ================================================================ EP14 cameras (three.js coords)
CAMS = {
    'X1': dict(loc='xray', pos=(0.35, 1.45, 1.55), look=(0.0, 1.32, -1.3), fov=46, fs=3.2, focus=2.6),          # HOOK: the fluoroscope screen on his chest
    'O1': dict(loc='oroom', pos=(2.6, 1.7, 2.6), look=(0.2, 1.0, -1.1), fov=54, fs=4.0, focus=4.2),            # wide: table, cabinet, lamp
    'O2': dict(loc='oroom', pos=(1.0, 1.42, 0.65), look=(1.5, 1.3, -1.0), fov=46, fs=2.8, focus=1.72),        # MCU Forssmann at the side table
    'O3': dict(loc='oroom', pos=(1.95, 1.2, 0.05), look=(1.5, 0.86, -0.55), fov=42, fs=2.4, focus=0.85),       # insert: his arm, the tube
    'B1': dict(loc='office', pos=(0.55, 1.42, 1.25), look=(-0.05, 1.22, -1.4), fov=46, fs=3.2, focus=2.3, flags=('office',)),   # the boss says no
    'N1': dict(loc='office', pos=(0.3, 1.25, -0.25), look=(0.0, 0.8, -0.85), fov=42, fs=2.4, focus=0.75, flags=('office',)),   # insert: the Nobel medal on the desk
    'M1': dict(loc='cathlab', pos=(1.6, 1.55, 2.2), look=(0.6, 1.4, -1.6), fov=50, fs=4.0, focus=3.8),          # today: cath lab, the angiogram on the monitors
}
FLAGS = ()

SETS = dict(xray=xray, oroom=oroom, office=study, cathlab=cathlab)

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
            reset(8, 10); build(loc, ('office',) if loc == 'office' else ())
        json.dump({'holdouts': HOLD, 'cams': CAMS}, open(a[1], 'w'), indent=1); print('holdouts', {k: len(v) for k, v in HOLD.items()})
    else:
        pid, out = a[0], a[1]; scale = int(a[2]) if len(a) > 2 else 100; samples = int(a[3]) if len(a) > 3 else 64
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc'], c.get('flags', ())); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
