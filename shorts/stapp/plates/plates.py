# EP15 Stapp - Blender Cycles background plates (helpers from wouldhave/plates/plates.py; 12-13 materials/DOF rules).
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



# ================================================================ EP15 Stapp - sets (three.js coords: y up, track along x)
def bush(x, z, s=1.0):
    for k in range(3):
        sphere('bush', x + 0.25 * s * math.cos(k * 2.1), 0.18 * s, z + 0.25 * s * math.sin(k * 2.1), 0.3 * s * (0.8 + 0.15 * k), 'brush', 10)

def desert():
    """Holloman test track, New Mexico, bright midday: pale gypsum-tan desert, a long concrete bed with two steel rails
    along x, the water-brake trough between the rails (x 0..140), telemetry poles, a concrete blockhouse at the start
    (x -62), creosote bushes, purple-brown mountains on the horizon, deep blue sky"""
    M['sand'] = ground('sand', (0.9, 0.66, 0.4), (0.76, 0.5, 0.3), 0.95, 0.35, 0.05)
    M['concr'] = ground('concr', (0.78, 0.77, 0.74), (0.66, 0.65, 0.62), 0.8, 4.0, 0.03)
    M['rail'] = M_('rail', (0.55, 0.55, 0.56), 0.35, 0.9); M['brush'] = M_('brush', (0.32, 0.42, 0.16), 0.8)
    M['mtn'] = ground('mtn', (0.52, 0.4, 0.42), (0.42, 0.33, 0.36), 0.9, 0.02, 0.0)
    M['wtr'] = M_('wtr', (0.18, 0.42, 0.5), 0.08, 0, 0.6, 1.33); M['bunker'] = ground('bunker', (0.86, 0.84, 0.78), (0.74, 0.72, 0.66), 0.8, 2.0, 0.04)
    M['orangeP'] = M_('orangeP', (0.95, 0.42, 0.08), 0.45); M['poleW'] = wood('poleW', (0.42, 0.3, 0.2), 0.6, 9)
    cyl('farground', 0, -0.5, 0, 4000, 0.5, 'sand', 96)
    box('bed', -3000, 400, 0, 0.25, -1.6, 1.6, 'concr', 0.02)
    for zz in (-1.07, 1.07):
        box('rail', -3000, 400, 0.25, 0.4, zz - 0.04, zz + 0.04, 'rail', 0.005)
        box('railW', -3000, 400, 0.25, 0.28, zz - 0.09, zz + 0.09, 'rail', 0.004)
    # water-brake trough: a shallow channel between the rails, filled with water
    box('trough', 0, 140, 0.25, 0.3, -0.7, 0.7, 'wtr', 0)
    for zz in (-0.75, 0.7): box('tw', 0, 140, 0.25, 0.36, zz, zz + 0.05, 'concr', 0.01)
    for k in range(0, 140, 12): box('dam', k, k + 0.06, 0.25, 0.34, -0.7, 0.7, 'orangeP', 0.005)
    # telemetry / camera poles every 30 m on the north side, orange-white marker boards on the south side
    for k in range(-1500, 400, 30): cyl('pole', k, 0, -6.0, 0.12, 7.0, 'poleW', 10); box('xarm', k - 0.06, k + 0.06, 6.4, 6.5, -6.8, -5.2, 'poleW', 0)
    for k in range(-600, 400, 50): box('mk', k, k + 0.06, 0, 1.6, 3.0, 3.08, 'poleW', 0); box('mkb', k - 0.02, k + 0.08, 1.2, 1.7, 2.7, 3.4, 'orangeP' if (k // 50) % 2 else 'white', 0.01)
    # blockhouse at the start: thick concrete box with slit windows + a door, a steel tower beside it
    box('bh', -70, -60, 0, 3.4, -16, -11, 'bunker', 0.15); box('bhroof', -70.4, -59.6, 3.4, 3.8, -16.4, -10.6, 'bunker', 0.1)
    for k in range(4): box('slit', -68.5 + k * 2.2, -67.3 + k * 2.2, 2.2, 2.5, -10.99, -10.95, 'ink', 0)
    box('door', -62.5, -61.3, 0, 2.2, -10.99, -10.95, M_('doorG', (0.3, 0.45, 0.38), 0.5), 0.02)
    for (dx, dz) in ((0, 0), (2, 0), (0, 2), (2, 2)): seg((-56 + dx, 0, -20 + dz), (-55 + dx * 0.5, 14, -19 + dz * 0.5), 0.08, 'orangeP', 8)
    box('twtop', -56, -54, 14, 15.5, -20, -18, 'white', 0.05)
    # a few bushes and rocks scattered on both sides
    import random; R = random.Random(15)
    for k in range(260):
        x = R.uniform(-300, 200); z = R.choice((-1, 1)) * R.uniform(3.2, 90)
        if -75 < x < -50 and -22 < z < -9: continue
        bush(x, z, R.uniform(0.6, 1.4))
    # mountains: a ring of broad cones far away
    for k in range(16):
        a = k / 16 * 2 * math.pi + 0.2; d = 2800 + 700 * ((k * 7) % 5) / 5
        cyl('mtn', d * math.cos(a), -1, d * math.sin(a), 700 + 220 * (k % 3), 170 + 90 * ((k * 3) % 4), 'mtn', 48, r2=60)
    nishita(0.16, 55, 150)
    sun((-0.5, -0.75, -0.45), 5.0, (1.0, 0.95, 0.86))

def press():
    """1950s press conference room, bright: warm oak panelling to 1.2 m, butter-yellow walls above, a green chalkboard
    with MURPHY'S LAW chalked on it, a wooden podium with two microphones, a tall window on the right, a blue curtain,
    flash lamps on stands"""
    M['oakP'] = wood('oakP', (0.5, 0.3, 0.15), 0.45, 7, planks=1.4, rot=WALLB); M['yel'] = plaster('yel', (0.95, 0.84, 0.5), 0.85)
    M['carpP'] = ground('carpP', (0.55, 0.14, 0.12), (0.45, 0.1, 0.1), 0.95, 30.0, 0.02); M['board'] = M_('board', (0.12, 0.3, 0.22), 0.8)
    M['chalk'] = M_('chalk', (0.96, 0.96, 0.92), 0.9); M['curt'] = M_('curt', (0.12, 0.25, 0.62), 0.85); M['podW'] = wood('podW', (0.46, 0.27, 0.13), 0.4, 8)
    box('floor', -5, 5, -0.02, 0, -4, 5, 'carpP', 0); box('ceil', -5, 5, 3.2, 3.25, -4, 5, 'white', 0)
    box('bwP', -5, 5, 0, 1.2, -2.56, -2.5, 'oakP', 0); box('bw', -5, 5, 1.2, 3.2, -2.56, -2.5, 'yel', 0); box('rail', -5, 5, 1.18, 1.24, -2.5, -2.46, 'podW', 0.01)
    box('lw', -3.56, -3.5, 0, 3.2, -4, 5, 'yel', 0); box('lwP', -3.5, -3.47, 0, 1.2, -4, 5, 'oakP', 0)
    box('rwA', 3.5, 3.56, 0, 3.2, -4, -1.6, 'yel', 0); box('rwB', 3.5, 3.56, 0, 3.2, 0.6, 5, 'yel', 0)
    box('rwW0', 3.5, 3.56, 0, 0.9, -1.6, 0.6, 'yel', 0); box('rwW1', 3.5, 3.56, 2.7, 3.2, -1.6, 0.6, 'yel', 0)
    for zz in (-1.6, -0.5, 0.6): box('mv', 3.48, 3.54, 0.9, 2.7, zz - 0.03, zz + 0.03, 'white', 0.004)
    box('skyP', 9, 9.1, -3, 7, -8, 6, 'sky', 0)
    # chalkboard behind the podium, right of centre
    box('cbF', 0.45, 2.75, 1.05, 2.45, -2.5, -2.44, 'podW', 0.01); box('cb', 0.52, 2.68, 1.12, 2.38, -2.44, -2.43, 'board', 0)
    R90 = (math.pi / 2, 0, 0)
    text("MURPHY'S LAW", 1.6, 2.08, -2.428, 0.2, 'chalk', R90); text('ANYTHING THAT CAN', 1.6, 1.78, -2.428, 0.13, 'chalk', R90); text('GO WRONG, WILL.', 1.6, 1.56, -2.428, 0.13, 'chalk', R90)
    box('tray', 0.52, 2.68, 1.08, 1.11, -2.44, -2.36, 'podW', 0.005)
    # curtain on the left of the back wall, a framed jet photo
    for k in range(8): cyl('cu', -3.2 + k * 0.14, 0, -2.4, 0.08, 3.1, 'curt', 12)
    box('pic', -1.9, -0.9, 1.6, 2.3, -2.5, -2.47, 'podW', 0.01); box('picI', -1.84, -0.96, 1.66, 2.24, -2.47, -2.465, M_('picS', (0.55, 0.75, 0.95), 0.6), 0)
    seg((-1.7, 1.9, -2.46), (-1.1, 2.05, -2.46), 0.03, 'steel', 8)
    # podium + two microphones on it + a long table with name cards
    box('pod', -0.35, 0.35, 0, 1.08, -1.15, -0.78, 'podW', 0.02); box('podT', -0.4, 0.4, 1.08, 1.12, -1.2, -0.72, 'podW', 0.015)
    box('seal', -0.15, 0.15, 0.55, 0.85, -0.78, -0.77, 'gold', 0.004)
    hold('box', x=[-0.4, 0.4], y=[0, 1.12], z=[-1.2, -0.72])
    for x in (-0.12,):
        seg((x, 1.12, -0.82), (x, 1.36, -0.86), 0.008, 'steel', 8); cyl('micH', x, 1.36, -0.86, 0.03, 0.07, 'steel', 16)
    box('tbl', -3.0, -1.2, 0.72, 0.76, -1.6, -0.9, 'podW', 0.01); box('tcl', -2.95, -1.25, 0.76, 0.765, -1.55, -0.95, M_('tclP', (0.2, 0.32, 0.6), 0.9), 0)
    for (x, z) in ((-2.9, -1.5), (-1.3, -1.5), (-2.9, -1.0), (-1.3, -1.0)): cyl('tl', x, 0, z, 0.03, 0.72, 'podW', 10)
    hold('box', x=[-3.0, -1.2], y=[0, 0.77], z=[-1.6, -0.9])
    # photographers' flash lamps on stands
    for (x, z) in ((2.6, -0.2), (-2.6, 0.4)):
        seg((x, 0, z), (x, 1.9, z), 0.02, 'iron', 8); lathe('refl', [(0.0, 0.0), (0.22, 0.0), (0.2, 0.1), (0.05, 0.16), (0.0, 0.16)], 'steel', 32).location = T(x, 1.95, z)
    world((0.9, 0.9, 0.92), 0.55)
    sun((-0.85, -0.45, -0.3), 3.0, (1.0, 0.95, 0.86))
    area((2.8, 2.2, 1.0), (0.0, 1.3, -1.2), 2.4, 700, (1.0, 0.95, 0.86))
    area((-1.0, 2.2, 3.5), (0.0, 1.3, -1.2), 3.0, 320, (0.95, 0.97, 1.0))
    area((0.0, 3.0, -0.5), (0.0, 0.0, -0.5), 3.0, 260, (1.0, 0.96, 0.9))

def car():
    """a modern car interior on a sunny day: light-grey fabric seats, dark dashboard with a teal screen, steering wheel,
    the driver's seat at x 0 (facing -z), the seat-belt buckle at x 0.3, bright sky + green trees through the windows"""
    M['fab'] = ground('fab', (0.2, 0.26, 0.36), (0.16, 0.2, 0.3), 0.95, 60.0, 0.05); M['dash'] = M_('dash', (0.16, 0.17, 0.19), 0.6)
    M['trim'] = M_('trim', (0.5, 0.52, 0.56), 0.5); M['scr'] = M_('scr', (0, 0, 0), 1, emit=(0.2, 0.75, 0.8), estr=2.0); M['buck'] = M_('buck', (0.08, 0.08, 0.09), 0.5)
    M['tree'] = M_('tree', (0.25, 0.55, 0.2), 0.8); M['road'] = ground('roadC', (0.36, 0.36, 0.38), (0.3, 0.3, 0.32), 0.95, 2.0, 0.02)
    box('floor', -1.0, 1.6, 0.05, 0.25, -1.4, 1.4, 'dash', 0)
    for sx in (0.0, 0.85):
        box('cush', sx - 0.28, sx + 0.28, 0.25, 0.55, -0.1, 0.42, 'fab', 0.06); box('back', sx - 0.28, sx + 0.28, 0.5, 1.22, 0.38, 0.56, 'fab', 0.07)
        box('head', sx - 0.15, sx + 0.15, 1.24, 1.42, 0.44, 0.56, 'fab', 0.05); seg((sx - 0.08, 1.2, 0.5), (sx - 0.08, 1.26, 0.5), 0.008, 'steel', 6); seg((sx + 0.08, 1.2, 0.5), (sx + 0.08, 1.26, 0.5), 0.008, 'steel', 6)
    hold('box', x=[-0.28, 0.28], y=[0, 0.55], z=[-0.1, 0.42]); hold('box', x=[-0.28, 0.28], y=[0.5, 1.22], z=[0.42, 0.56])
    box('console', 0.32, 0.55, 0.25, 0.62, -0.7, 0.4, 'dash', 0.03)
    # the buckle receptacle beside the seat, at the driver's right hip
    box('buckle', 0.29, 0.35, 0.5, 0.64, 0.2, 0.28, 'buck', 0.01); box('bslot', 0.3, 0.34, 0.64, 0.645, 0.22, 0.26, 'ink', 0); box('bbtn', 0.305, 0.335, 0.6, 0.62, 0.195, 0.2, 'red', 0.003)
    # dashboard, screen, wheel
    box('dashB', -0.9, 1.5, 0.55, 0.98, -1.1, -0.62, 'dash', 0.06); box('dashT', -0.9, 1.5, 0.94, 1.0, -1.15, -0.75, 'dash', 0.03)
    box('screen', 0.32, 0.62, 0.78, 0.96, -0.62, -0.6, 'scr', 0.005)
    seg((0.0, 0.85, -0.72), (0.0, 0.98, -0.5), 0.035, 'dash', 12)
    torus('wheel', 0.0, 1.0, -0.47, 0.19, 0.022, 'dash', (math.radians(90 - 25), 0, 0)); cyl('hub', 0.0, 0.99, -0.48, 0.06, 0.05, 'trim', 20).rotation_euler = (math.radians(90 - 25), 0, 0)
    hold('box', x=[-0.9, 1.5], y=[0.55, 1.0], z=[-1.15, -0.62])
    # door + windows: left door with a window, pillars, roof, windshield
    box('doorL', -0.62, -0.55, 0.25, 0.95, -0.9, 0.7, 'trim', 0.03); box('arm', -0.55, -0.45, 0.7, 0.76, -0.6, 0.3, 'fab', 0.02)
    box('pillB', -0.62, -0.5, 0.95, 1.55, 0.55, 0.72, 'trim', 0.03); box('pillA', -0.62, -0.5, 0.95, 1.5, -1.0, -0.88, 'trim', 0.03)
    box('roof', -0.7, 1.6, 1.52, 1.6, -1.0, 1.0, 'trim', 0.03)
    box('doorR', 1.4, 1.47, 0.25, 0.95, -0.9, 0.7, 'trim', 0.03)
    box('rear', -0.7, 1.6, 0.25, 1.55, 0.95, 1.0, 'trim', 0.02)
    # outside: road, trees, sky
    box('roadO', -40, 40, 0, 0.01, -60, 40, 'road', 0)
    import random; R = random.Random(3)
    for k in range(40):
        x = R.choice((-1, 1)) * R.uniform(5, 25); z = R.uniform(-60, 30)
        cyl('trunk', x, 0, z, 0.15, 2.0, 'wood2', 8); sphere('crown', x, 3.0, z, R.uniform(1.4, 2.2), 'tree', 12)
    cyl('farground', 0, -0.5, 0, 4000, 0.49, M_('grassF', (0.35, 0.55, 0.25), 0.9), 64)
    nishita(0.2, 50, 150)
    sun((0.4, -0.7, -0.6), 4.0, (1.0, 0.95, 0.86))
    area((0.4, 1.45, -0.3), (0.0, 1.0, 0.3), 1.2, 60, (1.0, 0.97, 0.92))
    area((-2.0, 1.2, 0.2), (0.0, 1.0, 0.2), 1.5, 220, (0.95, 0.97, 1.0))

def add_base():
    M.update({'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45)})

# ================================================================ EP15 cameras (three.js coords)
CAMS = {
    'D1': dict(loc='desert', pos=(7.0, 0.9, 3.0), look=(-3.0, 1.25, 0.0), fov=50, fs=5.6, focus=7.0),           # HOOK + loop end: low beside the track, the sled screams past
    'D2': dict(loc='desert', pos=(31.7, 1.32, 0.3), look=(30.0, 1.12, 0.0), fov=48, fs=2.8, focus=1.65),        # MCU: Stapp's face in the sled (sled at x 30), track behind him
    'D3': dict(loc='desert', pos=(37.0, 4.2, 11.0), look=(23.0, 0.7, 0.0), fov=50, fs=8.0, focus=18.0),         # high wide: the water brakes
    'D4': dict(loc='desert', pos=(-52.0, 1.6, 7.5), look=(-60.0, 1.1, 0.5), fov=50, fs=5.6, focus=8.5),          # the start: blockhouse, sled, volunteers
    'P1': dict(loc='press', pos=(1.0, 1.65, 3.6), look=(0.0, 1.3, -1.3), fov=52, fs=4.0, focus=4.9),             # press conference wide (reporters in front)
    'P2': dict(loc='press', pos=(0.35, 1.42, 0.45), look=(0.0, 1.3, -1.45), fov=46, fs=2.8, focus=1.95),         # MCU Stapp at the podium, chalkboard behind
    'C1': dict(loc='car', pos=(0.6, 1.15, -0.55), look=(0.0, 1.0, 0.15), fov=56, fs=2.8, focus=0.95),            # today: a driver reaches for the belt
    'C2': dict(loc='car', pos=(0.8, 1.05, -0.25), look=(0.32, 0.62, 0.24), fov=40, fs=2.0, focus=0.82),           # insert: the buckle clicks
}
FLAGS = ()
SETS = dict(desert=desert, press=press, car=car)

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
