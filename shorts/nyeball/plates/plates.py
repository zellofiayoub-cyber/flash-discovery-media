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


import os
D = os.path.dirname(os.path.abspath(__file__))
def fac(name, estr=2.6, k=1.0):
    key = 'fac_%s_%s' % (name, estr)
    if key in M: return M[key]
    m, nt, b = mat(key, rough=0.75); L = nt.links; tc = nt.nodes.new('ShaderNodeTexCoord')
    for suf, sock in (('a', 'Base Color'), ('e', 'Emission Color')):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(D + '/tx_%s_%s.png' % (name, suf)); L.new(tc.outputs['UV'], t.inputs['Vector']); L.new(t.outputs['Color'], b.inputs[sock])
    b.inputs['Emission Strength'].default_value = estr; M[key] = m; return m
def quad(p, m, u=1.0, v=1.0):
    """p = 4 three.js points: bottom-left, bottom-right, top-right, top-left (seen from outside)"""
    me = bpy.data.meshes.new('q'); me.from_pydata([T(*q) for q in p], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for li, c in zip(range(4), ((0, 0), (u, 0), (u, v), (0, v))): uv.data[li].uv = c
    o = bpy.data.objects.new('q', me); bpy.context.collection.objects.link(o); o.data.materials.append(gm(m)); return o
def building(x0, x1, y0, y1, z0, z1, tex, trim='stoneT', estr=2.6, uf=1.0, us=1.0, vv=1.0, cornice=True):
    """a building: front (+z) + both sides textured, dark roof, projecting cornice"""
    m = fac(tex, estr)
    quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], m, uf, vv)
    quad([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], m, us, vv)
    quad([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], m, us, vv)
    box('roof', x0, x1, y1 - 0.05, y1, z0, z1, 'roofD', 0)
    if cornice:
        d = max(0.12, (x1 - x0) * 0.03); box('corn', x0 - d, x1 + d, y1 - d, y1 + d * 0.8, z0 - d, z1 + d, trim, 0)
def common():
    M['roofD'] = M_('roofD', (0.03, 0.03, 0.05), 0.9); M['stoneT'] = M_('stoneT', (0.42, 0.36, 0.28), 0.7); M['snowM'] = M_('snowM', (0.75, 0.82, 0.95), 0.7)
    M['globe'] = M_('globe', (0, 0, 0), 0.3, emit=(1.0, 0.72, 0.36), estr=22.0); M['shop'] = M_('shop', (0, 0, 0), 0.3, emit=(1.0, 0.6, 0.24), estr=5.0)
    M['blk'] = M_('blk', (0.02, 0.02, 0.025), 0.4, 0.3)
def night(strength=0.5):
    """deep navy sky, lighter and violet at the horizon, with stars"""
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; nt = w.node_tree; L = nt.links; bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sx.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = 0.0; e[0].color = (0.36, 0.12, 0.30, 1); e[1].position = 0.75; e[1].color = (0.006, 0.018, 0.10, 1)
    m = e.new(0.22); m.color = (0.07, 0.06, 0.32, 1); L.new(sx.outputs['Z'], cr.inputs['Fac'])
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 90; L.new(tc.outputs['Generated'], vo.inputs['Vector'])
    st = nt.nodes.new('ShaderNodeMapRange'); st.inputs['From Min'].default_value = 0.035; st.inputs['From Max'].default_value = 0.0; st.inputs['To Max'].default_value = 2.5; L.new(vo.outputs['Distance'], st.inputs['Value'])
    ad = nt.nodes.new('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.blend_type = 'ADD'; ad.inputs['Factor'].default_value = 1.0; L.new(cr.outputs['Color'], si(ad, 'A_Color')); L.new(st.outputs['Result'], si(ad, 'B_Color'))
    L.new(so(ad, 'Result_Color'), bg.inputs['Color']); bg.inputs['Strength'].default_value = strength * 2.0
def tower(cx, zf, w, base_h, d, modern=False):
    """our stylised slim stone newspaper tower: shaft, arched top storeys, stepped crown, flagpole"""
    x0, x1 = cx - w / 2, cx + w / 2
    building(x0, x1, 0, base_h, zf - d, zf, 'tower', estr=2.8)
    g = w * 0.08; building(x0 + g, x1 - g, base_h, base_h + w * 0.8, zf - d + g, zf - g, 'towertop', estr=4.5)
    top = base_h + w * 0.8; box('crown', x0 + g * 2, x1 - g * 2, top, top + w * 0.12, zf - d + g * 2, zf - g * 2, 'stoneT', 0.05)
    for sx in (-1, 1): cyl('pin', cx + sx * (w / 2 - g * 1.6), top, zf - g * 1.6, w * 0.05, w * 0.3, 'stoneT', 8, r2=0.02)
    cyl('pole', cx, top, zf - d / 2, 0.22, 17, 'steel', 12); return top
def street():
    """Broadway on New Year's Eve in the 1900s: wet asphalt, brick blocks with lit windows, shopfronts + awnings, globe
    lamps, a dense hatted crowd and the slim newspaper tower closing the view (z -110)"""
    common(); night(0.55)
    M['road'] = PH.pbr_material('asphalt_02', scale=0.25) or M_('road', (0.03, 0.03, 0.045), 0.35)
    M['walk'] = PH.pbr_material('concrete_pavement', scale=0.3) or M_('walk', (0.2, 0.2, 0.22), 0.8)
    box('road', -60, 60, -0.05, 0, -160, 30, 'road', 0)
    for s in (-1, 1): box('walk', min(s * 7, s * 12), max(s * 7, s * 12), 0, 0.12, -100, 20, 'walk', 0.02); box('sn', min(s * 6.6, s * 7.1), max(s * 6.6, s * 7.1), 0, 0.16, -100, 20, 'snowM', 0.05)
    T_ = ['brickA', 'stoneC', 'ochreD', 'brickB', 'stoneC', 'brickA', 'ochreD']; Hs = [19, 27, 17, 25, 30, 22, 26]
    aw = [(0.5, 0.03, 0.04), (0.03, 0.25, 0.12), (0.05, 0.1, 0.42), (0.55, 0.3, 0.03)]
    for s in (-1, 1):
        z = 16
        for k in range(7):
            t = T_[(k + (3 if s > 0 else 0)) % 7]; h = Hs[(k * 3 + (2 if s > 0 else 0)) % 7]; z1 = z; z0 = z - 15.4
            x0, x1 = (12, 26) if s > 0 else (-26, -12)
            building(x0, x1, 3.8, h, z0, z1, t, us=1.0, vv=1.0)
            box('base', x0, x1, 0, 3.8, z0, z1, 'stoneT', 0.02)
            xx = s * 12
            for j in range(3):
                a = z0 + 0.9 + j * 4.9; box('shop', min(xx, xx - s * 0.06), max(xx, xx - s * 0.06), 0.7, 3.0, a, a + 3.9, 'shop', 0)
                for q in (0, 1.3, 2.6, 3.9): box('mul', min(xx, xx - s * 0.14), max(xx, xx - s * 0.14), 0.4, 3.1, a + q - 0.06, a + q + 0.06, 'blk', 0.01)
                c = M_('aw%d%d%d' % (s, k, j), aw[(k + j) % 4], 0.8); quad([(xx - s * 1.5, 2.75, a - 0.2), (xx - s * 1.5, 2.75, a + 4.1), (xx, 3.5, a + 4.1), (xx, 3.5, a - 0.2)], c)
            z = z0 - 0.2
        for k in range(8):
            zz = 5 - k * 12.5; cyl('lp', s * 7.6, 0, zz, 0.09, 4.3, 'blk', 12, r2=0.05); cyl('lb', s * 7.6, 0, zz, 0.2, 0.5, 'blk', 12, r2=0.1); sphere('gl', s * 7.6, 4.55, zz, 0.3, 'globe', 16)
            if k < 5: area((s * 7.6, 4.1, zz), (s * 5, 0, zz), 0.5, 420, (1.0, 0.66, 0.34))
    # generic electric signs
    for (tx, x, y, zz, col) in (('THEATRE', -11.2, 10.5, -21, (1.0, 0.25, 0.1)), ('HOTEL', 11.2, 12.5, -33, (1.0, 0.75, 0.2)), ('CAFE', -11.2, 8.5, -50, (0.2, 0.9, 1.0)), ('MUSIC', 11.2, 9.0, -8, (1.0, 0.3, 0.45))):
        for q, ch in enumerate(tx): text(ch, x + (1.0 if x < 0 else -1.0), y - q * 1.5, zz, 1.7, M.setdefault('sg' + tx, M_('sg' + tx, (0, 0, 0), 0.4, emit=col, estr=9.0)), (math.pi / 2, 0, 0), extrude=0.05)
        box('sgb', min(x, x + (2.0 if x < 0 else -2.0)), max(x, x + (2.0 if x < 0 else -2.0)), y - (len(tx) - 1) * 1.5 - 0.5, y + 1.7, zz - 0.35, zz - 0.1, 'blk', 0.02)
    tower(0, -110, 17, 56, 22)
    # crowd: simple hatted figures, instanced meshes (they sit behind the drawn cast, in the lens blur)
    import random; R = random.Random(8)
    cm = [M_('cc%d' % k, c, 0.85) for k, c in enumerate(((0.04, 0.05, 0.12), (0.2, 0.03, 0.04), (0.03, 0.12, 0.09), (0.18, 0.1, 0.04), (0.1, 0.05, 0.16)))]
    sk = M_('csk', (0.10, 0.045, 0.02), 0.6); base = []
    for k, c in enumerate(cm):
        o = [lathe('b', [(0, 0), (0.27, 0.02), (0.25, 0.5), (0.22, 1.0), (0.12, 1.2), (0, 1.22)], c, 14), lathe('h', [(0, 1.18), (0.13, 1.24), (0.19, 1.4), (0.17, 1.56), (0, 1.64)], sk, 14),
             lathe('t', [(0, 1.62), (0.27, 1.55), (0.27, 1.57), (0.17, 1.58), (0.15 if k % 2 else 0.17, 1.74 if k % 2 else 1.9), (0, 1.76 if k % 2 else 1.9)], M['blk'] if k % 3 else c, 16)]
        for q in o: q.location = (0, 0, -50)
        base.append(o)
    for n in range(420):
        z = -6.5 - 85 * (R.random() ** 1.4); x = R.uniform(-6.6, 6.6)
        if -58 < z < -40 and (abs(x - 1.2) < 1.6 or z > -47): continue
        s = R.uniform(0.92, 1.08); r = R.uniform(0, 6.28)
        for q in R.choice(base): c = q.copy(); c.location = T(x, 0, z); c.scale = (s, s, s); c.rotation_euler = (0, 0, r); bpy.context.collection.objects.link(c)
    # light on the near crowd: warm from the right shopfronts, cool from above, orange glow from the tower fireworks
    area((7, 6, 2), (0, 1, -8), 4, 1600, (1.0, 0.62, 0.3)); area((-6, 14, -12), (0, 0, -20), 8, 2600, (0.35, 0.5, 1.0)); area((0, 60, -85), (0, 40, -110), 14, 60000, (1.0, 0.6, 0.35))
def skyline(modern):
    import random; R = random.Random(5); T_ = ['brickA', 'stoneC', 'ochreD', 'brickB', 'tower']
    for n in range(64):
        zz = -14 - (n % 6) * 13 - R.uniform(0, 5); x = R.uniform(-62, 62); w = R.uniform(9, 15); h = (R.uniform(-7, 5) if not modern else R.uniform(-2, 26)) + (n % 6) * 1.6
        if abs(x) < 9 and modern: h = R.uniform(-10, 0)
        building(x - w / 2, x + w / 2, -70, h, zz - 11, zz, R.choice(T_), estr=4.5 if not modern else 3.0, vv=2.0)
        if modern and n % 6 < 4:
            a = max(-8, h - 13); quad([(x - w * 0.4, a, zz + 0.3), (x + w * 0.4, a, zz + 0.3), (x + w * 0.4, a + 11, zz + 0.3), (x - w * 0.4, a + 11, zz + 0.3)], M.setdefault('scr%d' % (n % 8), emis_img('scr%d' % (n % 8), D + '/tx_s%d.png' % (n // 2 % 4 + 1), 2.6)))
    box('gd', -90, 90, -71, -70, -120, 10, M_('gd', (0.5, 0.3, 0.1), 0.8, emit=(1.0, 0.5, 0.15), estr=0.6), 0)
def roof(modern=False):
    common(); night(0.6)
    M['deck'] = ACG.pbr_material('Concrete034', 2.0, name='deck', tint=(0.12, 0.14, 0.2)) or M_('deck', (0.1, 0.12, 0.18), 0.7)
    M['par'] = ACG.pbr_material('Bricks085', 1.2, name='par', tint=(0.4, 0.32, 0.24)) or M['stoneT']
    box('deck', -6, 6, -0.3, 0, -4.4, 7, 'deck', 0)
    if modern:
        for k in range(17): cyl('rl', -6 + k * 0.75, 0, -4.2, 0.025, 1.1, 'steel', 10)
        box('rt', -6, 6, 1.08, 1.14, -4.25, -4.15, 'steel', 0.01); box('led', -6, 6, 0.02, 0.07, -4.1, -4.02, M_('led', (0, 0, 0), 0.4, emit=(1.0, 0.1, 0.6), estr=12.0), 0)
    else:
        box('parB', -6, 6, 0, 0.8, -4.4, -4.0, 'par', 0.02); box('cap', -6.1, 6.1, 0.8, 0.92, -4.5, -3.9, 'stoneT', 0.03); box('sn', -6, 6, 0.92, 0.97, -4.45, -3.95, 'snowM', 0.03)
        for x in (-6, 5.6): box('parS', x, x + 0.4, 0, 0.8, -4.4, 7, 'par', 0.02)
        for x in (-4.6, 4.2): box('pier', x - 0.35, x + 0.35, 0, 1.5, -4.5, -3.85, 'stoneT', 0.03); sphere('ball', x, 1.72, -4.17, 0.25, 'stoneT', 20)
        box('hut', -5.4, -3.2, 0, 2.3, -3.6, -1.8, 'par', 0.02); box('hutr', -5.5, -3.1, 2.3, 2.42, -3.7, -1.7, 'stoneT', 0.02); box('door', -3.2, -3.17, 0.02, 1.95, -3.1, -2.3, M_('drr', (0.05, 0.25, 0.2), 0.5), 0.01); sphere('hl', -3.05, 2.1, -2.7, 0.09, 'globe', 14)
        for (x, z, r) in ((-2, -3.4, 0.8), (3.2, -3.0, 1.1), (2.8, 1.2, 0.6), (-4, 1.6, 0.9)): o = sphere('sno', x, 0, z, r, 'snowM', 20); o.scale = (1, 0.7, 0.09)
        for k in range(3): torus('coil', 2.3, 0.04 + k * 0.05, -0.3, 0.27, 0.028, M.setdefault('ropeM', M_('ropeM', (0.5, 0.33, 0.14), 0.9)))
        box('tb', -1.95, -1.4, 0, 0.3, -2.1, -1.8, M_('tbm', (0.45, 0.04, 0.03), 0.4, 0.3), 0.02)
    cyl('pole', 0.6, 0, -1.9, 0.07, 14, 'steel', 20); cyl('poleb', 0.6, 0, -1.9, 0.2, 0.14, 'iron', 20)
    skyline(modern)
    if modern:
        area((3, 3, 4), (0, 1, -1.5), 2, 700, (1.0, 0.45, 0.8)); area((-4, 3, 1), (0, 0, -2), 3, 600, (0.2, 0.6, 1.0))
    else:
        area((3.4, 3.2, 3.0), (-0.4, 0.8, -1.6), 1.2, 900, (1.0, 0.66, 0.34)); area((-4, 4, 2), (0, 0, -2), 3, 420, (0.35, 0.5, 1.0))
def room(wp, wains, floor_tint, H=3.4):
    M['wp'] = ACG.pbr_material('Wallpaper002A', 1.3, name='wp', tint=wp) or plaster('wp', wp); M['oak'] = wood('oak', wains, 0.32, 14, rot=WALLB)
    M['fl'] = PH.pbr_material('wood_floor', scale=0.5) or wood('fl', (0.3, 0.14, 0.06), 0.4, 9, planks=0.8)
    XL, XR, ZB, ZF = -3.6, 3.6, -3.6, 4
    box('floor', XL, XR, -0.02, 0, ZB, ZF, 'fl', 0); box('ceil', XL, XR, H, H + 0.05, ZB, ZF, M_('ceilM', (0.1, 0.07, 0.05), 0.9), 0)
    M['rugI'] = ACG.pbr_material('Carpet016', 1.0, name='rugI', tint=floor_tint) or M_('rugI', floor_tint, 0.95); box('rug', -2.4, 2.4, 0, 0.014, -2.6, 2, 'rugI', 0.004)
    for x in (XL, XR): box('sw', x - 0.03, x + 0.03, 0, H, ZB, ZF, 'wp', 0); box('swo', x - 0.05, x + 0.05, 0, 1.0, ZB, ZF, 'oak', 0)
    box('crown', XL, XR, H - 0.16, H, ZB, ZB + 0.12, 'gold', 0.03); return XL, XR, ZB, ZF
def office():
    """the publisher's office high in the tower: bottle-green paper, walnut, a tall window on the night city"""
    common(); night(0.5); XL, XR, ZB, ZF = room((0.02, 0.16, 0.1), (0.17, 0.065, 0.028), (0.3, 0.015, 0.02)); H = 3.4
    wx0, wx1, wy0, wy1 = 0.15, 1.75, 0.75, 2.9
    wall_with_window(XL, XR, H, ZB, wx0, wx1, wy0, wy1, 'wp'); box('wo', XL, wx0 - 0.1, 0, 1.0, ZB, ZB + 0.05, 'oak', 0.01)
    for xx in (wx0, (wx0 + wx1) / 2, wx1): box('m', xx - 0.04, xx + 0.04, wy0, wy1, ZB - 0.05, ZB + 0.05, 'oak', 0.008)
    for yy in (wy0, 1.85, wy1): box('m', wx0, wx1, yy - 0.04, yy + 0.04, ZB - 0.05, ZB + 0.05, 'oak', 0.008)
    for sx in (wx0 - 0.3, wx1 + 0.02):
        for k in range(5): cyl('cur', sx + k * 0.065, 0, ZB + 0.12, 0.05, 3.05, M.setdefault('curR', M_('curR', (0.4, 0.02, 0.035), 0.8)), 12)
    for (x, zz, h, t) in ((-3, -22, 2, 'brickA'), (6, -26, 5, 'stoneC'), (14, -30, 1, 'ochreD'), (1, -40, 6, 'brickB')): building(x - 5, x + 5, -30, h, zz - 6, zz, t, estr=5, vv=1.5)
    ph_model('wooden_bookshelf_worn', -2.5, 0, ZB + 0.28, 0, 1.0)
    import random; RB = random.Random(3); BC = [(0.45, 0.03, 0.04), (0.03, 0.12, 0.4), (0.05, 0.25, 0.1), (0.5, 0.3, 0.04)]
    for y in (0.42, 0.78, 1.14, 1.5):
        xx = -2.9
        while xx < -2.15: w = RB.uniform(0.025, 0.05); box('bk', xx, xx + w, y, y + RB.uniform(0.2, 0.28), ZB + 0.15, ZB + 0.38, M_('bk%d' % RB.randrange(4), BC[RB.randrange(4)], 0.6), 0.003); xx += w + 0.004
    box('pic', -1.55, -0.55, 1.5, 2.5, ZB, ZB + 0.05, 'gold', 0.015); box('pi', -1.47, -0.63, 1.58, 2.42, ZB + 0.05, ZB + 0.055, M_('pim', (0.05, 0.14, 0.4), 0.6), 0)
    box('dt', -1.15, 0.35, 0.72, 0.77, -0.55, 0.15, 'oak', 0.012); box('db', -1.08, 0.28, 0, 0.72, -0.5, 0.08, 'oak', 0.015); hold('box', x=[-1.15, 0.35], y=[0, 0.77], z=[-0.55, 0.15])
    for x in (-1.0, -0.36): box('pn', x, x + 0.56, 0.1, 0.64, 0.08, 0.1, 'oak', 0.02)
    box('pp', -0.95, -0.6, 0.77, 0.80, -0.3, -0.05, 'paper', 0.002); box('ledg', -0.1, 0.2, 0.77, 0.82, -0.4, -0.15, 'red', 0.006)
    cyl('lpb', -1.0, 0.77, -0.42, 0.07, 0.02, 'brass', 24); cyl('lps', -1.0, 0.79, -0.42, 0.012, 0.3, 'brass', 12); o = cyl('lsh', -1.0, 1.05, -0.42, 0.13, 0.09, M_('lsh', (0.02, 0.4, 0.15), 0.2, emit=(0.05, 0.9, 0.3), estr=2.0), 32, r2=0.06)
    area((2.3, 2.3, 1.4), (-0.3, 1.0, -0.8), 1.0, 520, (1.0, 0.7, 0.4)); area((1, 2.4, ZB + 0.3), (0, 0.8, 0), 1.5, 160, (0.35, 0.5, 1.0)); area((-2.4, 2.8, -1.5), (-2.4, 1.3, ZB), 0.8, 90, (1, 0.7, 0.4))
def cafe():
    """a deluxe restaurant near the square, midnight: crimson damask, gold mirrors, a chandelier, white tablecloths"""
    common(); XL, XR, ZB, ZF = room((0.34, 0.012, 0.03), (0.16, 0.06, 0.03), (0.02, 0.05, 0.16)); H = 3.4
    box('wb', XL, XR, 0, H, ZB - 0.06, ZB, 'wp', 0); box('wo', XL, XR, 0, 1.0, ZB, ZB + 0.05, 'oak', 0.01)
    M['mir'] = M_('mir', (0.35, 0.2, 0.1), 0.12, 0.9, emit=(1.0, 0.5, 0.2), estr=0.25)
    for x in (-2.3, 0, 2.3): box('mf', x - 0.72, x + 0.72, 1.2, 2.95, ZB, ZB + 0.06, 'gold', 0.03); box('mi', x - 0.62, x + 0.62, 1.3, 2.85, ZB + 0.06, ZB + 0.065, 'mir', 0)
    for x in (-1.15, 1.15):
        cyl('sc', x, 1.75, ZB + 0.14, 0.03, 0.12, 'brass', 12); sphere('sg', x - 0.12, 1.98, ZB + 0.16, 0.07, 'globe', 16); sphere('sg', x + 0.12, 1.98, ZB + 0.16, 0.07, 'globe', 16)
    for r, y, n in ((0.62, 2.55, 12), (0.36, 2.75, 7)):
        torus('ch', 0.2, y, -1.9, r, 0.018, 'gold')
        for k in range(n): a = k * 2 * math.pi / n; sphere('cb', 0.2 + r * math.cos(a), y + 0.08, -1.9 + r * math.sin(a), 0.045, 'globe', 12); cyl('cd', 0.2 + r * math.cos(a), y - 0.14, -1.9 + r * math.sin(a), 0.012, 0.12, 'glass', 6)
    cyl('cr', 0.2, 2.6, -1.9, 0.02, 0.8, 'gold', 10)
    for (x, z) in ((-2.0, -2.3), (2.1, -2.2), (-2.5, 0.0), (2.6, 0.1)):
        o = lathe('tc', [(0.62, 0.02), (0.58, 0.4), (0.55, 0.74), (0, 0.745)], 'white', 40); o.location = T(x, 0, z); hold('box', x=[x - 0.55, x + 0.55], y=[0, 0.74], z=[z - 0.55, z + 0.55])
        cyl('cs', x, 0.745, z, 0.05, 0.02, 'gold', 16); cyl('cn', x, 0.76, z, 0.014, 0.18, 'paper', 10); sphere('fl', x, 0.97, z, 0.02, 'globe', 10)
        for dx in (-0.3, 0.3): cyl('gs', x + dx, 0.745, z + 0.1, 0.03, 0.17, 'glass', 14, r2=0.045); cyl('wn', x + dx, 0.80, z + 0.1, 0.028, 0.1, M.setdefault('ch', M_('ch', (0.95, 0.7, 0.25), 0.1)), 14, r2=0.038)
    world((0.2, 0.1, 0.06), 0.15); area((2.0, 2.6, 1.6), (0, 1.1, -0.6), 1.0, 480, (1.0, 0.7, 0.4)); area((0.2, 2.4, -1.9), (0.2, 0, -1.9), 1.0, 260, (1.0, 0.75, 0.45)); area((-2.5, 2.4, 1.0), (0, 1, -1), 1.2, 90, (0.5, 0.5, 1.0))
def add_base(): M.update({'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45)})
CAMS = {
    'S1': dict(loc='street', pos=(0.25, 1.05, 1.35), look=(0.0, 1.62, -1.4), fov=54, fs=2.8, focus=2.0),   # HOOK: the couple, the tower + fireworks above them
    'S2': dict(loc='street', pos=(1.6, 1.5, -46.0), look=(0.0, 40.0, -110.0), fov=60, fs=11.0, focus=40.0),  # low angle on the tower
    'S3': dict(loc='street', pos=(-4.6, 4.6, 6.0), look=(0.6, 1.6, -8.0), fov=58, fs=8.0, focus=8.0),        # high wide: the crowd scatters
    'S4': dict(loc='street', pos=(-0.55, 1.15, 0.9), look=(1.1, 1.5, -2.8), fov=50, fs=2.8, focus=1.8),      # MCU against the shops (boy / policeman)
    'O1': dict(loc='office', pos=(0.35, 1.3, 2.35), look=(-0.1, 1.2, -0.8), fov=48, fs=3.5, focus=2.9),
    'R1': dict(loc='roof', pos=(0.35, 1.2, 2.3), look=(0.12, 1.28, -1.6), fov=52, fs=3.5, focus=3.4),        # electrician + the ball
    'R2': dict(loc='roof', pos=(3.4, 1.0, 4.6), look=(-0.3, 2.35, -1.7), fov=60, fs=8.0, focus=6.0),         # wide: men on the ropes
    'C1': dict(loc='cafe', pos=(0.3, 1.25, 1.75), look=(0.0, 1.5, -0.7), fov=52, fs=2.8, focus=2.2),
    'M1': dict(loc='roofM', pos=(1.7, 0.95, 5.4), look=(0.2, 2.55, -1.6), fov=60, fs=8.0, focus=7.0),
}
FLAGS = ()
SETS = dict(street=street, office=office, roof=roof, cafe=cafe, roofM=lambda: roof(True))
def build(loc, flags=()):
    global LOC, FLAGS
    LOC = loc; FLAGS = flags; HOLD.setdefault(loc, []); M.clear(); base_mats(); add_base(); SETS[loc](); finish_materials()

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
