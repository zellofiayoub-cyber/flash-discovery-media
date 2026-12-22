# EP19 NORAD / the Santa phone (1955 CONAD war room; the home set + H plates come from EP18 snow/) - Blender Cycles background plates (helpers from lights/plates/plates.py).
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
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = float(__import__('os').environ.get('EXPO', '-1.45'))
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
    l.rotation_euler = (Vector(T(*look)) - Vector(T(*pos))).to_track_quat('-Z', 'Y').to_euler()
    try: l.visible_glossy = False; l.visible_camera = False
    except Exception: pass
    return l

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



# ================================================================ EP18 Snow - sets (three.js coords: y up)
# OWNER 12-20 LOOK: deep, saturated colours and strong light/shadow contrast (no pale beige), real CC0 assets everywhere.
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '../../tools'))
import polyhaven as PH
import ambientcg as ACG

def ph_model(aid, x, y, z, yaw=0.0, s=1.0):
    try: return PH.model(aid, x, y, z, yaw, s)
    except Exception as e: print('PH model fail', aid, e); return None

def home():
    """an American living room, Christmas 1940s, evening: deep emerald wallpaper over walnut wainscot, oxblood rug,
    a dusk-blue window on the left, a warm lamp key from the right, deep shadows. The flocked tree (character layer)
    stands at (-1.0, 0, -1.6)."""
    M['wp'] = ACG.pbr_material('Wallpaper002A', 1.3, name='wp', tint=(0.035, 0.2, 0.12)) or stripes('wp', (0.03, 0.2, 0.12), (0.02, 0.16, 0.1), 9)
    M['oak'] = wood('oak', (0.16, 0.06, 0.025), 0.32, 14, rot=WALLB)
    M['floorW'] = PH.pbr_material('wood_floor', scale=0.5) or wood('floorW', (0.4, 0.2, 0.08), 0.4, 9, planks=0.8)
    M['curtR'] = M_('curtR', (0.42, 0.02, 0.04), 0.8); M['snowM'] = M_('snowM', (0.7, 0.78, 0.95), 0.7); M['firM'] = M_('firM', (0.02, 0.12, 0.06), 0.8)
    M['trim'] = M_('trim', (0.5, 0.42, 0.3), 0.4)
    H = 2.75; XL, XR, ZB, ZF = -3.4, 3.4, -2.9, 4.0
    box('floor', XL, XR, -0.02, 0, ZB, ZF, 'floorW', 0); box('ceil', XL, XR, H, H + 0.05, ZB, ZF, M_('ceilM', (0.16, 0.12, 0.08), 0.9), 0)
    for (a, b, c, d) in ((XL, XR, ZB - 0.06, ZB), (XL, XR, ZF, ZF + 0.06)):
        box('wainB', a, b, 0, 0.9, c, d, 'oak', 0); box('wpB', a, b, 0.9, H, c, d, 'wp', 0)
    box('chairrail', XL, XR, 0.87, 0.94, ZB, ZB + 0.04, 'oak', 0.01)
    for k in range(13): box('stile', XL + 0.3 + k * 0.52, XL + 0.36 + k * 0.52, 0.14, 0.87, ZB, ZB + 0.025, 'oak', 0.006)
    box('crown', XL, XR, H - 0.12, H, ZB, ZB + 0.09, 'trim', 0.02)
    # left wall: window with a dusk-blue snowy garden
    xw = XL; z0, z1, y0, y1 = -1.7, -0.2, 0.8, 2.35; t = 0.08
    box('lw', xw - t, xw, 0, H, ZB, z0, 'wp', 0); box('lw', xw - t, xw, 0, H, z1, ZF, 'wp', 0)
    box('lw', xw - t, xw, 0, y0, z0, z1, 'oak', 0); box('lw', xw - t, xw, y1, H, z0, z1, 'wp', 0)
    box('sill', xw - 0.1, xw + 0.1, y0 - 0.05, y0, z0 - 0.08, z1 + 0.08, 'trim', 0.008)
    for zz in (z0, (z0 + z1) / 2, z1): box('mull', xw - 0.05, xw + 0.01, y0, y1, zz - 0.03, zz + 0.03, 'trim', 0.004)
    for yy in (y0, y0 + (y1 - y0) * 0.55, y1): box('tr', xw - 0.05, xw + 0.01, yy - 0.03, yy + 0.03, z0, z1, 'trim', 0.004)
    for zz in (z0 - 0.3, z1 + 0.06):
        for k in range(4): cyl('cur', xw + 0.07, 0, zz + k * 0.06, 0.05, y1 + 0.3, 'curtR', 12)
    box('snow', xw - 40, xw - 0.1, -0.3, -0.25, -40, 40, 'snowM', 0)
    for (dx, dz, s) in ((-6, -3, 1.0), (-9, 1.5, 1.3), (-12, -6, 1.6), (-8, 5, 1.1)):
        cyl('fir', xw + dx, -0.25, dz, 1.3 * s, 4.2 * s, 'firM', 24, r2=0.02); cyl('firS', xw + dx, 1.2 * s, dz, 0.9 * s, 2.2 * s, 'snowM', 24, r2=0.02)
    box('rw', XR, XR + 0.06, 0.9, H, ZB, ZF, 'wp', 0); box('rwW', XR - 0.03, XR, 0, 0.9, ZB, ZF, 'oak', 0)
    box('baseB', XL, XR, 0, 0.12, ZB, ZB + 0.03, 'oak', 0.005)
    # oxblood rug with a gold border
    box('rugB', -2.3, 1.7, 0.0, 0.012, -2.3, 1.5, 'gold', 0.004)
    M['rugI'] = ACG.pbr_material('Carpet016', 1.0, name='rugI', tint=(0.32, 0.01, 0.02)) or ground('rugI', (0.3, 0.02, 0.03), (0.22, 0.01, 0.02), 0.95, 6.0, 0.02)
    box('rugI', -2.12, 1.52, 0.012, 0.016, -2.12, 1.32, 'rugI', 0.002)
    # furniture (Poly Haven): sofa on the right, armchair, cabinet with a radio-era lamp, side table
    ph_model('Sofa_01', 2.6, 0, -0.2, -math.pi / 2, 1.0); hold('box', x=[2.1, 3.2], y=[0, 0.85], z=[-1.3, 0.9])
    ph_model('GreenChair_01', 1.1, 0, -2.2, 0.35, 1.0); hold('box', x=[0.7, 1.5], y=[0, 0.9], z=[-2.6, -1.8])
    ph_model('vintage_cabinet_01', 2.3, 0, ZB + 0.3, 0, 1.0)
    ph_model('wooden_bookshelf_worn', -2.6, 0, ZB + 0.25, 0, 1.0)
    import random; RB = random.Random(3); BC = [(0.45, 0.03, 0.04), (0.03, 0.12, 0.4), (0.05, 0.25, 0.1), (0.5, 0.3, 0.04), (0.12, 0.05, 0.2)]
    for sh_y in (0.42, 0.78, 1.14, 1.5):
        xx = -3.0
        while xx < -2.25:
            w = RB.uniform(0.025, 0.05); hh = RB.uniform(0.2, 0.28); box('book', xx, xx + w, sh_y, sh_y + hh, ZB + 0.12, ZB + 0.36, M_('bk%d' % RB.randrange(5), BC[RB.randrange(5)], 0.6), 0.003); xx += w + 0.004
    hold('box', x=[-3.1, -2.1], y=[0, 1.9], z=[ZB, ZB + 0.5])
    # framed pictures, a brass floor lamp with a glowing shade (the warm practical)
    for (x0, x1) in ((-1.5, -0.6), (0.1, 0.9)):
        box('pic', x0, x1, 1.45, 2.15, ZB, ZB + 0.04, 'gold', 0.01); box('picI', x0 + 0.06, x1 - 0.06, 1.51, 2.09, ZB + 0.04, ZB + 0.045, M_('picS' + str(x0), (0.5, 0.12, 0.05) if x0 < -1 else (0.05, 0.12, 0.45), 0.6), 0)
    cyl('lampP', 1.75, 0, -2.45, 0.018, 1.45, 'brass', 12); cyl('lampB', 1.75, 0, -2.45, 0.16, 0.03, 'brass', 24)
    cyl('shade', 1.75, 1.42, -2.45, 0.26, 0.3, M_('shadeM', (1.0, 0.75, 0.4), 0.6, 0, 0, 1.45, (1.0, 0.62, 0.28), 6.0), 32, r2=0.15)
    # garland + stockings on the back wall
    for k in range(14): sphere('gar', -1.9 + 3.4 * k / 13, 2.3 - 0.12 * math.sin(math.pi * k / 13), ZB + 0.08, 0.07, 'firM', 10)
    for k in (0, 5, 9, 13): sphere('bow', -1.9 + 3.4 * k / 13, 2.27, ZB + 0.13, 0.05, 'red', 10)
    try: PH.hdri_world('qwantani_dusk_1_puresky', strength=0.35)
    except Exception as e: print('hdri', e); world((0.15, 0.25, 0.6), 0.3)
    # LIGHT: strong warm key from the front-right (lamp side), weak cool window fill from the left -> deep shadows
    area((2.2, 1.9, 0.4), (-1.0, 0.9, -1.6), 1.2, 900, (1.0, 0.72, 0.42))
    area((XL - 1.0, 1.8, -0.95), (0.0, 1.0, -0.9), 1.6, 260, (0.45, 0.6, 1.0), sy=1.6)
    area((1.75, 1.3, -2.1), (0.5, 0.6, -1.0), 0.6, 120, (1.0, 0.6, 0.3))

def emis_img(name, path, strength=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; m['nofin'] = 1
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = bpy.data.images.load(path); tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['UV'], tx.inputs['Vector']); nt.links.new(tx.outputs['Color'], em.inputs['Color']); em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs['Emission'], out.inputs['Surface']); return m

def plane_xy(name, x0, x1, y0, y1, z, m):
    """a vertical plane facing +z (three.js), UV 0..1 left-right / bottom-top"""
    me = bpy.data.meshes.new(name); vs = [T(x0, y0, z), T(x1, y0, z), T(x1, y1, z), T(x0, y1, z)]
    me.from_pydata(vs, [], [(0, 1, 2, 3)]); me.update(); uv = me.uv_layers.new()
    for li, (u, v) in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = (u, v)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o

def warroom():
    """CONAD combat operations centre, Colorado Springs, Christmas 1955 (owner 12-20 look: deep colour, hard contrast):
    a dark room in deep teal steel panels, a huge glowing plexiglass map board of the US + Canada on the back wall
    (cyan light), rows of operator consoles with green radar scopes, and the colonel's desk (the RED phone itself lives
    in the character layer - it rings and is picked up) under a warm brass desk lamp = the face key."""
    D = __import__('os').path.dirname(__import__('os').path.abspath(__file__))
    M['panel'] = ACG.pbr_material('Metal032', 1.5, name='panel', tint=(0.02, 0.16, 0.18)) or M_('panel', (0.02, 0.14, 0.16), 0.45, 0.5)
    M['floorT'] = ACG.pbr_material('Tiles141', 1.2, name='floorT', tint=(0.22, 0.05, 0.05)) or checker('floorT', (0.25, 0.04, 0.04), (0.05, 0.05, 0.06), 2.0)
    M['ceilW'] = M_('ceilW', (0.03, 0.04, 0.05), 0.8)
    M['desk'] = M_('desk', (0.18, 0.24, 0.2), 0.4, 0.3); M['deskTop'] = M_('deskTop', (0.08, 0.06, 0.05), 0.3)
    M['scope'] = M_('scope', (0, 0, 0), 0.2, emit=(0.15, 1.0, 0.35), estr=6.0); M['cons'] = M_('cons', (0.12, 0.17, 0.16), 0.4, 0.4)
    M['amber'] = M_('amber', (0, 0, 0), 0.3, emit=(1.0, 0.6, 0.1), estr=8.0); M['redL'] = M_('redL', (0, 0, 0), 0.3, emit=(1.0, 0.08, 0.05), estr=10.0)
    H = 3.9; XL, XR, ZB, ZF = -5.2, 5.2, -4.3, 4.5
    box('floor', XL, XR, -0.02, 0, ZB, ZF, 'floorT', 0); box('ceil', XL, XR, H, H + 0.05, ZB, ZF, 'ceilW', 0)
    box('wB', XL, XR, 0, H, ZB - 0.06, ZB, 'panel', 0); box('wL', XL - 0.06, XL, 0, H, ZB, ZF, 'panel', 0); box('wR', XR, XR + 0.06, 0, H, ZB, ZF, 'panel', 0)
    box('wF', XL, XR, 0, H, ZF, ZF + 0.06, 'panel', 0)
    for k in range(11): box('rib', XL + 0.2, XR - 0.2, 0.05 + k * 0.36, 0.08 + k * 0.36, ZB, ZB + 0.03, 'iron', 0.004)
    # the map board: a big plexiglass sheet in a steel frame, lit from inside
    bx0, bx1, by0, by1, bz = -3.3, 3.3, 0.75, 3.85, -3.95
    plane_xy('board', bx0, bx1, by0, by1, bz, emis_img('boardM', D + '/board.png', 2.2))
    box('bframeT', bx0 - 0.1, bx1 + 0.1, by1, by1 + 0.08, bz - 0.08, bz + 0.05, 'iron', 0.01); box('bframeB', bx0 - 0.1, bx1 + 0.1, by0 - 0.12, by0, bz - 0.08, bz + 0.08, 'iron', 0.01)
    for x in (bx0 - 0.1, bx1): box('bframeS', x, x + 0.1, by0 - 0.12, by1 + 0.08, bz - 0.08, bz + 0.05, 'iron', 0.01)
    # status lamps under the board
    for k in range(14): box('lamp', -3.0 + k * 0.45, -2.85 + k * 0.45, 0.48, 0.56, bz + 0.0, bz + 0.03, 'redL' if k in (3, 9) else 'amber', 0.005)
    # operator consoles: two banks of three on each side, scopes facing the room centre
    def console():
        box('cbody', -0.45, 0.45, 0, 0.78, -0.3, 0.3, 'cons', 0.02); box('cupper', -0.45, 0.45, 0.78, 1.3, -0.3, -0.05, 'cons', 0.02)
        o = cyl('scope', 0, 0.95, 0.0, 0.17, 0.02, 'scope', 32); o.rotation_euler = (math.radians(-90 + 12), 0, 0); o.location = T(0, 1.04, -0.04)
        for j in range(5): box('knob', -0.36 + j * 0.18, -0.32 + j * 0.18, 0.72, 0.76, 0.18, 0.24, 'iron', 0.004)
        sphere('ind', 0.33, 1.2, -0.04, 0.025, 'amber', 10)
        hold('box', x=[-0.45, 0.45], y=[0, 1.3], z=[-0.3, 0.3])
    for (x, z, yaw) in ((-3.4, -1.9, math.pi / 2), (-3.4, -0.7, math.pi / 2), (-3.4, 0.5, math.pi / 2), (3.4, -1.9, -math.pi / 2), (3.4, -0.7, -math.pi / 2), (3.4, 0.5, -math.pi / 2)):
        group_new(console, x, 0, z, yaw)
    # the colonel's desk (hand-built so the holdout is exact): steel body, dark linoleum top, at (0, 0, 0)
    box('dtop', -0.8, 0.8, 0.72, 0.76, -0.38, 0.38, 'deskTop', 0.01); box('dbody', -0.78, 0.78, 0.04, 0.72, -0.36, 0.3, 'desk', 0.015)
    box('dkick', -0.74, 0.74, 0, 0.05, -0.32, 0.26, 'iron', 0.005)
    for (x0, x1) in ((-0.74, -0.3), (0.3, 0.74)):
        for j in range(3): box('drw', x0, x1, 0.1 + j * 0.2, 0.27 + j * 0.2, 0.3, 0.32, 'desk', 0.008); box('pull', (x0 + x1) / 2 - 0.05, (x0 + x1) / 2 + 0.05, 0.18 + j * 0.2, 0.2 + j * 0.2, 0.32, 0.34, 'steel', 0.003)
    hold('box', x=[-0.8, 0.8], y=[0, 0.76], z=[-0.38, 0.38])
    # desk things: a log book, a black phone, an ash tray, papers (the red phone is in the character layer at (0.32, 0.76, 0.12))
    box('log', -0.55, -0.2, 0.76, 0.79, -0.05, 0.2, M_('logM', (0.05, 0.1, 0.3), 0.6), 0.004); box('logp', -0.53, -0.22, 0.79, 0.795, -0.03, 0.18, 'paper', 0.002)
    box('ph2b', -0.1, 0.1, 0.76, 0.82, -0.3, -0.12, M.setdefault('blk', M_('blk', (0.02, 0.02, 0.02), 0.25)), 0.02)
    seg((-0.08, 0.86, -0.21), (0.08, 0.86, -0.21), 0.025, 'blk', 12)
    cyl('ash', 0.6, 0.76, -0.2, 0.07, 0.025, 'steel', 24)
    ph_model('desk_lamp_arm_01', -0.62, 0.76, -0.22, 0.6, 1.0)
    # overhead industrial lamps (Poly Haven) + glowing bulbs
    for (x, z) in ((0, 2.0), (-2.8, -0.7), (2.8, -0.7)):
        ph_model('hanging_industrial_lamp', x, H - 0.7, z, 0, 1.0)
    ph_model('vintage_radio_transceiver', 2.6, 0.78, 1.6, -math.pi / 2, 1.0)
    ph_model('metal_office_desk', 2.6, 0, 1.6, -math.pi / 2, 1.0); hold('box', x=[2.1, 3.2], y=[0, 0.8], z=[1.0, 2.2])
    world((0.02, 0.04, 0.07), 0.25)
    # LIGHT: warm hard key from front-right above the desk (the desk lamp side) onto the colonel's face, cyan board glow
    # behind him (rim), green scope spill on the sides, deep dark everywhere else
    area((1.3, 2.4, 1.2), (0.0, 1.2, -0.5), 0.8, 700, (1.0, 0.74, 0.45))
    area((0, 2.2, -3.6), (0, 1.2, -0.5), 4.5, 450, (0.35, 0.85, 1.0), sy=1.6)
    area((-2.5, 3.3, -0.5), (-3.4, 0.9, -0.7), 1.2, 160, (0.4, 1.0, 0.55)); area((2.5, 3.3, -0.5), (3.4, 0.9, -0.7), 1.2, 160, (0.4, 1.0, 0.55))
    area((-1.4, 1.8, 2.0), (0, 1.2, -0.4), 1.5, 90, (0.5, 0.65, 1.0))

def add_base():
    M.update({'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45)})

# ================================================================ EP18 cameras (three.js coords)
# the flocked tree stands at (-1.0, 0, -1.6) in the character layer (home); the actress at (0, 0, -1.5) (studio)
CAMS = {
    'W1': dict(loc='war', pos=(0.45, 1.08, 1.2), look=(0.08, 1.0, -0.6), fov=48, fs=2.8, focus=1.6),      # HOOK MCU: the colonel behind his desk + the RED phone ringing in front
    'W2': dict(loc='war', pos=(0.55, 1.0, 0.75), look=(0.2, 0.98, -0.2), fov=40, fs=2.4, focus=0.65),     # insert: the red phone close, his face above it
    'W3': dict(loc='war', pos=(3.2, 2.5, 3.6), look=(-0.4, 1.0, -1.6), fov=56, fs=8.0, focus=4.8),         # high wide: the whole ops room, the board, airmen at the consoles
    'W4': dict(loc='war', pos=(0.9, 1.25, -1.2), look=(-0.4, 2.15, -3.95), fov=52, fs=5.6, focus=3.0),     # low on the board: the map (+ the sleigh drawing, character layer)
    'W5': dict(loc='war', pos=(-0.85, 1.3, 1.0), look=(0.05, 1.22, -0.55), fov=44, fs=2.8, focus=1.7),     # reverse MCU from the left: barking / playing Santa
    'H1': dict(loc='home', pos=(0.42, 0.9, 0.95), look=(-0.16, 0.88, -0.42), fov=42, fs=2.8, focus=1.5),     # (EP18 plate, reused) the kid close by the tree: on the phone, crying
    'H3': dict(loc='home', pos=(0.5, 1.4, 0.45), look=(-0.2, 1.24, -1.05), fov=44, fs=2.8, focus=1.75),     # (EP18 plate, reused) MCU mom with the newspaper ad
    'H4': dict(loc='home', pos=(2.2, 2.05, 2.8), look=(-0.6, 0.7, -1.3), fov=56, fs=8.0, focus=4.8),        # (EP18 plate, reused) wide room
}
FLAGS = ()
SETS = dict(home=home, war=warroom)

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
