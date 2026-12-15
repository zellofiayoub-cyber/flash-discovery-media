# EP11 Shaw - Blender Cycles background plates (helpers from benedictus/plates/plates.py; 12-13 materials/DOF rules).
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

# ---------------------------------------------------------------- props
FLASK = [(0, 0), (0.08, 0), (0.086, 0.008), (0.083, 0.02), (0.035, 0.15), (0.022, 0.17), (0.021, 0.24), (0.027, 0.25), (0.024, 0.253)]
def bottle(x, y, z, m, h=0.22, r=0.06, neck=0.018, kind=0, cork='wood'):
    if kind == 0: prof = [(0, 0), (r, 0), (r, h * 0.66), (r * 0.6, h * 0.8), (neck, h * 0.86), (neck, h)]
    elif kind == 1: prof = FLASK; prof = [(pr * r / 0.08, ph * h / 0.253) for pr, ph in prof]
    else: prof = [(0, 0), (r * 0.9, 0), (r, h * 0.1), (r, h * 0.45), (r * 0.7, h * 0.62), (neck, h * 0.7), (neck, h)]
    o = lathe('bot', prof, m, 32, solid=0.003); o.location = T(x, y, z)
    if cork: cyl('cork', x, y + prof[-1][1] - 0.01, z, neck * 1.1, 0.035, cork if cork != 'wood' else M['corkm'], 12)
    return o

def wheel(x, y, z, r, rim='brass', spokes=12, tire=0.045, hubm='ink'):
    torus('tire', x, y, z, r - tire * 0.4, tire, 'rubber', rot=(math.pi / 2, 0, 0))
    torus('rim', x, y, z, r - tire * 1.3, tire * 0.3, rim, rot=(math.pi / 2, 0, 0))
    h = cyl('hub', 0, 0, 0, r * 0.16, 0.12, hubm, 20); h.rotation_euler = (math.pi / 2, 0, 0); h.location = T(x, y, z)
    for k in range(spokes):
        a = math.pi * k / spokes
        L = r - tire * 1.3; seg((x - L * math.cos(a), y - L * math.sin(a), z), (x + L * math.cos(a), y + L * math.sin(a), z), 0.009, rim if spokes > 16 else 'spokeW', 6)

def car1900(color, smashed=False):
    """an open 1900s tourer facing +x, built around the origin: chassis, bonnet + brass radiator + lamps, tonneau body,
    buttoned leather seats, brass-framed upright windshield (intact or shattered), steering wheel, spoked wheels"""
    cm = M_('car' + str(id(color)), color, 0.22, 0.0)
    box('chassis', -1.35, 1.3, 0.42, 0.56, -0.55, 0.55, 'ink', 0.02)
    box('bonnet', 0.62, 1.3, 0.56, 0.98, -0.37, 0.37, cm, 0.05)
    for s in (-1, 1): box('louvre', 0.75, 1.2, 0.7, 0.86, s * 0.372 - 0.004, s * 0.372 + 0.004, 'ink', 0.002)
    box('rad', 1.3, 1.37, 0.5, 1.04, -0.36, 0.36, 'brass', 0.02); box('radg', 1.37, 1.375, 0.56, 0.98, -0.3, 0.3, 'iron', 0)
    for s in (-1, 1):
        l = cyl('lamp', 0, 0, 0, 0.085, 0.16, 'brass', 24); l.rotation_euler = (0, math.pi / 2, 0); l.location = T(1.38, 0.92, s * 0.5)
        g = cyl('lens', 0, 0, 0, 0.07, 0.01, 'lampg', 24); g.rotation_euler = (0, math.pi / 2, 0); g.location = T(1.465, 0.92, s * 0.5)
        seg((1.3, 0.85, s * 0.38), (1.36, 0.9, s * 0.5), 0.012, 'brass')
    box('body', -1.28, 0.6, 0.56, 1.04, -0.6, 0.6, cm, 0.06)
    box('trim', -1.29, 0.61, 1.02, 1.06, -0.61, 0.61, 'brass', 0.01)
    box('seatF', -0.15, 0.2, 0.9, 1.12, -0.52, 0.52, 'leather', 0.05); box('seatFb', -0.2, -0.08, 1.0, 1.42, -0.52, 0.52, 'leather', 0.06)
    box('seatR', -1.15, -0.65, 0.9, 1.15, -0.55, 0.55, 'leather', 0.05); box('seatRb', -1.25, -1.1, 1.0, 1.5, -0.56, 0.56, 'leather', 0.07)
    for k in range(4):
        for j in range(2): sphere('btn', -0.075, 1.12 + j * 0.15, -0.36 + k * 0.24, 0.012, 'ink', 8)
    for s in (-1, 1): seg((0.6, 1.02, s * 0.55), (0.6, 1.68, s * 0.55), 0.016, 'brass')
    seg((0.6, 1.68, -0.55), (0.6, 1.68, 0.55), 0.016, 'brass'); seg((0.6, 1.36, -0.55), (0.6, 1.36, 0.55), 0.012, 'brass')
    if not smashed:
        box('wsg', 0.592, 0.608, 1.05, 1.66, -0.53, 0.53, 'glass', 0)
    else:
        import random; rnd = random.Random(4)
        for k in range(7):  # jagged remains in the frame
            z0 = -0.53 + k * 0.15; hgt = 0.08 + rnd.random() * 0.22
            s = cyl('shardF', 0, 0, 0, 0.12, 0.008, M['shardm'] if 'shardm' in M else 'glass', 3); s.rotation_euler = (0, math.pi / 2, rnd.random()); s.scale = (1, 0.5 + hgt * 3, 1); s.location = T(0.6, 1.08 + hgt * 0.4, z0 + 0.07)
    seg((0.2, 0.95, -0.28), (0.42, 1.28, -0.28), 0.02, 'ink'); torus('steer', 0.43, 1.3, -0.28, 0.17, 0.014, 'wood2', rot=(0, math.radians(-55), 0))
    box('step', -0.55, 0.55, 0.4, 0.44, -0.84, -0.6, 'ink', 0.01); box('step2', -0.55, 0.55, 0.4, 0.44, 0.6, 0.84, 'ink', 0.01)
    for (wx, wz) in ((0.95, 0.68), (0.95, -0.68), (-0.9, 0.68), (-0.9, -0.68)):
        wheel(wx, 0.44, wz, 0.44, 'spokeW', 12)
        box('fender', wx - 0.5, wx + 0.5, 0.9, 0.93, (0.6 if wz > 0 else -0.8), (0.8 if wz > 0 else -0.6), 'ink', 0.015)
    seg((1.0, 1.0, 0.6), (1.1, 1.25, 0.66), 0.01, 'brass'); sphere('horn', 1.1, 1.27, 0.66, 0.05, 'brass', 12)
    hold('box', x=[-1.35, 1.4], y=[0, 1.05], z=[-0.84, 0.84])


# ================================================================ EP11 Shaw - props
def fogmat(name, c=(0.55, 0.62, 0.75), a=0.22, s=0.6):
    """a fog card: transparent mixed with a soft emission (cheap fog layers instead of a slow Cycles volume)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*c, 1); em.inputs['Strength'].default_value = s
    mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs['Fac'].default_value = a
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs['Surface'])
    m['nofin'] = 1; return m

def fog_cards(zs, x0, x1, y1, m, xs=(), z0=-80, z1=20):
    for z in zs: box('fogz', x0, x1, -30, y1, z - 0.005, z + 0.005, m, 0)
    for x in xs: box('fogx', x - 0.005, x + 0.005, -30, y1, z0, z1, m, 0)

def beam(p0, p1, r0, r1, m):
    """a fake headlight beam: open cone from p0 (radius r0) to p1 (radius r1), soft emissive transparent"""
    va, vb = Vector(T(*p0)), Vector(T(*p1)); d = vb - va
    bpy.ops.mesh.primitive_cone_add(radius1=r0, radius2=r1, depth=d.length, vertices=32, end_fill_type='NOTHING', location=(va + vb) / 2)
    o = bpy.context.object; o.rotation_euler = (-d).to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(gm(m)); bpy.ops.object.shade_smooth(); return o

def stud(x, z, glow=0.0, yaw=0.0):
    """a cat's eye road stud: cast-iron base flush with the road, white rubber pad, two glass 'eyes' facing each way
    along the road (+z and -z)"""
    def b():
        box('sbase', -0.15, 0.15, -0.02, 0.008, -0.1, 0.1, 'iron', 0.008)
        box('spad', -0.085, 0.085, 0.0, 0.034, -0.055, 0.055, 'rubW', 0.012)
        for s in (-1, 1):
            for xx in (-0.034, 0.034):
                c = cyl('eye', 0, 0, 0, 0.013, 0.012, 'lensG' if not glow else 'lensE', 20); c.rotation_euler = (math.pi / 2, 0, 0); c.location = T(xx, 0.019, s * 0.056)
                c2 = cyl('eyeb', 0, 0, 0, 0.016, 0.004, 'steel', 20); c2.rotation_euler = (math.pi / 2, 0, 0); c2.location = T(xx, 0.019, s * 0.052)
    return group_new(b, x, 0, z, yaw)

def rolls():
    """1960s Rolls-Royce Phantom limousine facing +x: deep burgundy body, black roof, tall chrome grille + mascot,
    round chrome lamps, whitewall-less chrome-disc wheels"""
    bm = M_('rrb', (0.32, 0.03, 0.06), 0.16, 0.1); blk = M_('rrk', (0.03, 0.03, 0.035), 0.2)
    box('body', -2.7, 2.5, 0.32, 1.02, -0.95, 0.95, bm, 0.12)
    box('bonnet', 0.75, 2.5, 1.0, 1.12, -0.62, 0.62, bm, 0.08)
    box('cab', -2.0, 0.6, 1.0, 1.66, -0.88, 0.88, blk, 0.12)
    for s in (-1, 1):
        box('win', -1.85, 0.45, 1.12, 1.55, s * 0.885 - 0.01, s * 0.885 + 0.01, 'darkg', 0.02)
        box('pill', -0.75, -0.65, 1.1, 1.6, s * 0.89 - 0.012, s * 0.89 + 0.012, blk, 0.005)
        box('chromeL', -2.6, 2.4, 0.62, 0.65, s * 0.955 - 0.006, s * 0.955 + 0.006, 'steel', 0.004)
        sphere('lamp', 2.45, 0.92, s * 0.68, 0.14, 'steel', 20); c = cyl('lensR', 0, 0, 0, 0.12, 0.01, 'lampg', 24); c.rotation_euler = (0, math.pi / 2, 0); c.location = T(2.58, 0.92, s * 0.68)
    box('ws', 0.6, 0.64, 1.08, 1.6, -0.8, 0.8, 'darkg', 0.02)
    box('grille', 2.5, 2.6, 0.5, 1.18, -0.34, 0.34, 'steel', 0.03)
    for k in range(9): box('gv', 2.6, 2.61, 0.56, 1.12, -0.3 + k * 0.075 - 0.008, -0.3 + k * 0.075 + 0.008, 'ink', 0)
    box('gtop', 2.48, 2.62, 1.16, 1.22, -0.36, 0.36, 'steel', 0.02)
    sphere('masc', 2.55, 1.3, 0, 0.04, 'steel', 12); seg((2.55, 1.22, 0), (2.55, 1.3, 0), 0.012, 'steel'); seg((2.55, 1.32, 0), (2.48, 1.38, 0), 0.02, 'steel')
    box('bump', 2.62, 2.72, 0.36, 0.46, -0.98, 0.98, 'steel', 0.03); box('bumpR', -2.8, -2.7, 0.36, 0.46, -0.98, 0.98, 'steel', 0.03)
    for (wx, wz) in ((1.75, 0.9), (1.75, -0.9), (-1.75, 0.9), (-1.75, -0.9)):
        t = torus('tire', wx, 0.4, wz, 0.3, 0.1, 'rubber', rot=(math.pi / 2, 0, 0))
        d = cyl('disc', 0, 0, 0, 0.26, 0.21, 'steel', 32); d.rotation_euler = (math.pi / 2, 0, 0); d.location = T(wx, 0.4, wz)
    hold('box', x=[-2.8, 2.72], y=[0, 1.66], z=[-0.98, 0.98])

def crate(x, y, z, w, h, d, label=None, yaw_side=False):
    box('crate', x, x + w, y, y + h, z, z + d, 'crate', 0.015)
    for xx in (x + 0.02, x + w - 0.06): box('slat', xx, xx + 0.04, y, y + h, z + d, z + d + 0.02, 'wood2', 0.004)
    if label: text(label, x + w / 2, y + h * 0.48, z + d + 0.005, min(0.07, w / len(label) * 1.3), 'stencil', rot=(math.pi / 2, 0, 0))

def terrace(xf, z0, z1, side, doors):
    """a row of Yorkshire stone terraced houses facing the street (front at x = xf, side = +1 right row / -1 left)"""
    t = 0.3
    xa, xb = (xf, xf + t) if side > 0 else (xf - t, xf)
    box('ter', xa, xb, 0, 6.2, z0, z1, 'stoneY', 0); box('tsill', min(xa, xb) - 0.05 * side, max(xa, xb), 6.2, 6.45, z0, z1, 'stoneD', 0.02)
    box('roofT', xa - 2.5 * (side > 0) * 0, xb, 6.45, 6.6, z0, z1, 'slateR', 0)
    k = 0
    for z in range(int(z0) + 2, int(z1) - 1, 5):
        dm = doors[k % len(doors)]; k += 1; fx = xf - 0.03 * side
        box('door', fx - 0.02, fx + 0.02, 0.15, 2.2, z - 0.45, z + 0.45, dm, 0.01); box('lintel', fx - 0.06, fx + 0.06, 2.2, 2.38, z - 0.6, z + 0.6, 'stoneD', 0.01)
        for (wz, wy) in ((z + 1.9, 0.9), (z - 0.1, 3.6), (z + 1.9, 3.6)):
            box('twin', fx - 0.02, fx + 0.02, wy, wy + 1.5, wz - 0.55, wz + 0.55, 'winD', 0)
            box('tsl', fx - 0.08, fx + 0.08, wy - 0.12, wy, wz - 0.7, wz + 0.7, 'stoneD', 0.01)
            box('tmul', fx - 0.04, fx + 0.04, wy, wy + 1.5, wz - 0.03, wz + 0.03, 'white', 0.003)
        cyl('chim', xf + 1.2 * side, 6.4, z, 0.25, 1.2, 'stoneD', 8)

# ================================================================ EP11 Shaw - cameras (three.js coords)
CAMS = {
    'R1': dict(loc='road', pos=(0.06, 0.1, 0.62), look=(0.0, 0.03, -0.3), fov=40, fs=2.8, focus=0.62),     # HOOK: two glass eyes staring up out of the road
    'R3': dict(loc='road', pos=(1.15, 0.55, 1.55), look=(0.0, 0.14, 0.0), fov=40, fs=3.2, focus=2.0),      # a tyre rolls over the stud   # HOOK macro: the glass eyes in the road (+ the tyre later)
    'R2': dict(loc='road', pos=(1.9, 1.45, 6.0), look=(0.0, 0.25, -20.0), fov=50, fs=5.6, focus=7.0),        # a modern road, a line of studs to the hills
    'N1': dict(loc='night', pos=(2.3, 2.35, 3.4), look=(-0.6, 0.7, -8.0), fov=52, fs=4.0, focus=4.8),        # 1930s fog road from behind the car
    'N2': dict(loc='night', pos=(-0.95, 1.95, -3.05), look=(0.12, 1.8, -1.05), fov=42, fs=2.8, focus=2.25),   # Percy MCU at the wheel
    'N3': dict(loc='night', pos=(-1.25, 1.42, -5.0), look=(-2.45, 1.25, -7.2), fov=38, fs=2.8, focus=2.5),    # the cat on the fence post at the edge
    'N4': dict(loc='night', pos=(2.0, 1.45, -8.5), look=(-8.0, -3.2, -8.5), fov=50, fs=4.0, focus=4.8, flags=('side',)),  # across the road: the fence, then nothing - the drop
    'W1': dict(loc='shop', pos=(1.6, 1.6, 2.4), look=(-0.6, 1.15, -2.4), fov=54, fs=4.0, focus=4.4),          # Halifax workshop wide
    'W2': dict(loc='shop', pos=(0.38, 1.5, -0.15), look=(-0.35, 1.25, -1.8), fov=44, fs=2.4, focus=1.8),      # MCU Percy with the stud
    'W3': dict(loc='shop', pos=(0.9, 1.35, 0.9), look=(-2.2, 0.95, -1.3), fov=48, fs=3.2, focus=3.2),         # the unsold crates
    'T1': dict(loc='town', pos=(0.15, 0.55, 5.0), look=(0.0, 0.85, -10.0), fov=46, fs=4.0, focus=8.0, flags=('fog',)),   # tram rails shining in the fog
    'B1': dict(loc='town', pos=(1.7, 1.25, 5.5), look=(0.0, 0.25, -12.0), fov=48, fs=4.0, focus=6.0, flags=('blackout',)),  # 1940 blackout: masked lamps, glowing studs
    'F1': dict(loc='factory', pos=(2.2, 2.2, 3.6), look=(-0.5, 1.0, -3.0), fov=56, fs=4.0, focus=5.0),       # factory: orders pour in
    'H1': dict(loc='house', pos=(5.2, 1.6, 8.6), look=(-0.4, 1.7, -2.0), fov=50, fs=4.0, focus=9.0),        # the house + the Rolls-Royce
    'H2': dict(loc='room', pos=(1.45, 1.5, 2.6), look=(-0.4, 1.25, -2.0), fov=54, fs=4.0, focus=4.0),        # bare room
}
FLAGS = ()

def countryside(far=-140):
    """hills, dry-stone walls, grass and a few trees around a road along z (x -3.4..3.4)"""
    box('grassL', -60, -3.4, -0.04, -0.01, far, 30, 'grass', 0); box('grassR', 3.4, 60, -0.04, -0.01, far, 30, 'grass', 0)
    for s in (-1, 1): box('wall', s * 5.2 - 0.3, s * 5.2 + 0.3, 0, 1.1, far, 30, 'dry', 0.04)
    for (x, z, r, c) in ((-40, -110, 32, 'hill1'), (30, -130, 40, 'hill2'), (-5, -170, 45, 'hill1'), (60, -90, 30, 'hill2')):
        h = sphere('hill', x, -r * 0.55, z, r, c, 32); h.scale = (1.6, 1.6, 1.0)
    for (x, z) in ((-9, -14), (-12, -40), (11, -26), (9, -60), (-14, -75)):
        cyl('trunk', x, 0, z, 0.22, 3.2, 'wood2', 10); sphere('crown', x, 4.3, z, 2.0, 'leaf', 16); sphere('crown2', x + 0.9, 3.6, z + 0.5, 1.4, 'leaf', 16)

def road():
    """today, a bright Yorkshire A-road in the afternoon: asphalt, white centre dashes with a cat's eye in every gap,
    edge lines, green verges, dry-stone walls, rolling hills (hero stud at z = 0 lives in the character layer)"""
    M['asph'] = tiles('asph', (0.075, 0.075, 0.085), (0.06, 0.06, 0.07), (0.1, 0.1, 0.11), 40, 0.95, 0.8, w=0.15, h=0.15)
    M['asph'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.08
    M['grass'] = M_('grass', (0.14, 0.4, 0.1), 0.8); M['dry'] = tiles('dry', (0.62, 0.58, 0.5), (0.52, 0.48, 0.4), (0.3, 0.28, 0.25), 3, 0.85, 0.6, w=0.4, h=0.25, rot=WALLS)
    M['hill1'] = M_('hill1', (0.3, 0.55, 0.22), 0.85); M['hill2'] = M_('hill2', (0.42, 0.6, 0.25), 0.85)
    box('road', -3.4, 3.4, -0.02, 0, -160, 30, 'asph', 0)
    for s in (-1, 1): box('edge', s * 3.2 - 0.06, s * 3.2 + 0.06, 0, 0.003, -160, 30, 'white', 0)
    for k in range(-3, 40):
        z = -k * 4.0
        if k >= 1: stud(0, z)
        box('dash', -0.06, 0.06, 0, 0.003, z - 3.0, z - 1.0, 'white', 0)
    countryside(-160)
    nishita(0.35, 32, 120)
    sun((-0.6, -0.55, -0.6), 3.2, (1.0, 0.93, 0.82))     # warm side key from the left, behind
    area((2.5, 1.5, 2.5), (0.0, 0.0, 0.0), 2.0, 60, (0.95, 0.97, 1.0))

def night():
    """1930s Yorkshire hill road at night in fog: tarmac road, a dry-stone wall on the right, a post-and-rail fence on the
    left at the very edge of a steep drop; a black Model-T-style tourer with its lamps on; moonlight, fog layers"""
    M['tar'] = tiles('tar', (0.2, 0.2, 0.22), (0.18, 0.18, 0.2), (0.16, 0.16, 0.17), 18, 0.8, 0.5, w=0.25, h=0.25)
    M['grass'] = M_('grassN', (0.12, 0.3, 0.12), 0.85); M['dry'] = tiles('dryN', (0.5, 0.48, 0.44), (0.42, 0.4, 0.36), (0.25, 0.24, 0.22), 3, 0.85, 0.6, w=0.4, h=0.25, rot=WALLS)
    M['post'] = wood('post', (0.42, 0.32, 0.22), 0.8, 7); M['slope'] = M_('slope', (0.16, 0.24, 0.14), 0.9)
    M['lampg'] = M_('lampgN', (1, 1, 0.9), 0.1, emit=(1.0, 0.9, 0.65), estr=40.0)
    M['beam'] = fogmat('beam', (1.0, 0.88, 0.62), 0.06, 1.0); M['fog'] = fogmat('fog', (0.5, 0.6, 0.78), 0.2, 0.5)
    box('road', -2.3, 2.3, -0.02, 0, -90, 20, 'tar', 0)
    box('vergeL', -2.75, -2.3, -0.03, 0.0, -90, 20, 'grass', 0); box('grassR', 2.3, 40, -0.04, 0.0, -90, 20, 'grass', 0)
    box('wall', 3.2, 3.8, 0, 1.15, -90, 20, 'dry', 0.04)
    # the drop: a steep slope falling away left of the fence, valley floor far below
    me = bpy.data.meshes.new('slope'); vs = [T(-2.75, 0.0, 20), T(-2.75, 0.0, -90), T(-16, -26, -90), T(-16, -26, 20)]
    me.from_pydata(vs, [], [(0, 1, 2, 3)]); me.update(); so_ = bpy.data.objects.new('slope', me); bpy.context.collection.objects.link(so_); so_.data.materials.append(gm('slope'))
    sub = so_.modifiers.new('sub', 'SUBSURF'); sub.levels = 0
    for k in range(40):  # rocks / scrub on the slope
        u = (k * 0.618) % 1.0; zz = 15 - k * 2.6; sphere('rock', -2.75 - 13.25 * u, -26 * u + 0.2, zz, 0.4 + (k % 3) * 0.25, 'dry' if k % 2 else 'slope', 10)
    box('valley', -120, -16, -26.2, -26, -150, 30, 'slope', 0)
    if 'side' in FLAGS: fog_cards((), 0, 0, 14, fogmat('fogS', (0.5, 0.6, 0.78), 0.14, 0.45), xs=(-14, -30), z0=-90, z1=20)
    for (x, z) in ((-40, -60), (-55, -30), (-70, -80), (-35, -100)):  # far farm lights in the valley
        sphere('vlight', x, -25.5, z, 0.25, M_('vl' + str(x), (0, 0, 0), 1, emit=(1.0, 0.8, 0.45), estr=30.0), 8)
    # fence posts + two rails at the edge
    for k in range(-6, 30):
        z = 6 - k * 2.4; box('fp', -2.5, -2.4, 0, 1.12, z - 0.05, z + 0.05, 'post', 0.01)
    for y in (0.55, 1.0): box('rail', -2.49, -2.43, y - 0.04, y + 0.04, -80, 18, 'post', 0.008)
    hold('box', x=[-2.5, -2.4], y=[0, 1.12], z=[-80, 18])
    # the car (facing -z), lamps on + beams
    group_new(car1900, 0.4, 0, -1.0, math.pi / 2, (0.05, 0.05, 0.06))
    for x in (-0.1, 0.9):
        bpy.ops.object.light_add(type='SPOT', location=T(x, 0.92, -2.5)); L = bpy.context.object; L.data.energy = 900; L.data.spot_size = math.radians(34); L.data.spot_blend = 0.6; L.data.color = (1.0, 0.88, 0.65)
        L.rotation_euler = (Vector(T(x * 0.6 - 1.0, 0.0, -14)) - Vector(T(x, 0.92, -2.5))).to_track_quat('-Z', 'Y').to_euler()
        beam((x, 0.92, -2.48), (x * 0.6 - 1.0, 0.3, -14), 0.08, 1.1, 'beam')
    fog_cards((-6, -11, -17, -25, -35, -50), -60, 40, 14, 'fog')
    world((0.1, 0.14, 0.24), 0.55)
    sun((0.5, -0.6, 0.5), 0.9, (0.6, 0.72, 1.0))                     # moon from the right, behind the camera side
    area((3.0, 3.0, 0.5), (-0.5, 1.0, -3.0), 3.0, 260, (0.62, 0.74, 1.0))    # cool moon key from the side
    area((-1.0, 2.2, -4.5), (0.0, 1.7, -1.0), 1.2, 40, (1.0, 0.85, 0.6))      # warm lamp spill back onto the driver

def shop():
    """Halifax 1930s workshop, sunny: warm brick dado + pale blue limewash above, plank floor, workbench with a vice,
    tins and rubber domes, a pegboard of tools, a framed PATENT, crates REFLECTING ROADSTUDS on the left, a tall
    window on the right wall"""
    M['brick'] = tiles('brick', (0.66, 0.32, 0.22), (0.6, 0.28, 0.2), (0.78, 0.72, 0.64), 6, 0.8, 0.4, w=0.5, h=0.25, rot=WALLB)
    M['brickS'] = tiles('brickS', (0.66, 0.32, 0.22), (0.6, 0.28, 0.2), (0.78, 0.72, 0.64), 6, 0.8, 0.4, w=0.5, h=0.25, rot=WALLS)
    M['lime'] = plaster('lime', (0.72, 0.8, 0.86), 0.85); M['planks'] = wood('planksS', (0.55, 0.38, 0.22), 0.55, 6, planks=2.5)
    M['bench'] = wood('benchw', (0.52, 0.34, 0.18), 0.5, 8); M['crate'] = wood('crateW', (0.76, 0.6, 0.38), 0.7, 9, planks=3.0)
    M['stencil'] = M_('stencilS', (0.12, 0.2, 0.45), 0.8); M['rubW'] = M_('rubW', (0.93, 0.93, 0.9), 0.55); M['lensG'] = M_('lensG', (0.85, 0.92, 1.0), 0.05, 0.6)
    M['green'] = M_('greenS', (0.15, 0.42, 0.3), 0.45, 0.2); M['peg'] = M_('peg', (0.78, 0.66, 0.46), 0.8)
    box('floor', -3.2, 3.2, -0.02, 0, -3.0, 3.4, 'planks', 0); box('ceil', -3.2, 3.2, 3.2, 3.25, -3.0, 3.4, 'lime', 0)
    box('bwD', -3.2, 3.2, 0, 1.2, -3.06, -3.0, 'brick', 0); box('bwU', -3.2, 3.2, 1.2, 3.2, -3.06, -3.0, 'lime', 0)
    box('lwD', -3.26, -3.2, 0, 1.2, -3.0, 3.4, 'brickS', 0); box('lwU', -3.26, -3.2, 1.2, 3.2, -3.0, 3.4, 'lime', 0)
    for (a, b2) in ((-3.0, -2.3), (-0.4, 3.4)): box('rw', 3.2, 3.26, 0, 3.2, a, b2, 'lime', 0)
    box('rwB', 3.2, 3.26, 0, 0.95, -2.3, -0.4, 'brickS', 0); box('rwT', 3.2, 3.26, 2.7, 3.2, -2.3, -0.4, 'lime', 0)
    box('skyR', 8, 8.1, -3, 6, -8, 4, 'sky', 0)
    for zz in (-2.3, -1.35, -0.4): box('mv', 3.18, 3.24, 0.95, 2.7, zz - 0.03, zz + 0.03, 'green', 0.004)
    for yy in (0.95, 1.55, 2.15, 2.7): box('mh', 3.18, 3.24, yy - 0.03, yy + 0.03, -2.3, -0.4, 'green', 0.004)
    box('beam', -3.2, 3.2, 2.95, 3.2, -1.2, -1.0, 'wood2', 0.01)
    # workbench along the back wall
    box('btop', -1.6, 1.2, 0.86, 0.93, -2.98, -2.25, 'bench', 0.012)
    for x in (-1.5, 1.1): box('bleg', x - 0.05, x + 0.05, 0, 0.86, -2.9, -2.35, 'bench', 0.01)
    box('shelfL', -1.55, 1.15, 0.25, 0.29, -2.9, -2.35, 'bench', 0.008)
    box('vice', 0.75, 0.95, 0.93, 1.08, -2.4, -2.25, 'green', 0.01); box('vjaw', 0.72, 0.98, 1.0, 1.12, -2.29, -2.24, 'iron', 0.006); seg((0.85, 1.05, -2.2), (0.85, 1.05, -2.05), 0.012, 'steel')
    for k in range(5): stud(-1.2 + k * 0.22, -2.75, 0, 0.0) if False else None
    for k in range(6):   # rubber pads + iron bases laid out on the bench
        box('pad', -1.35 + k * 0.17, -1.23 + k * 0.17, 0.93, 0.965, -2.75, -2.66, 'rubW', 0.01)
        box('base', -1.37 + k * 0.17, -1.21 + k * 0.17, 0.93, 0.95, -2.55, -2.45, 'iron', 0.006)
    for k, c in enumerate(('redp', 'tealp', 'yellowp')): cyl('tin', 0.2 + k * 0.17, 0.93, -2.8, 0.06, 0.14, c, 20)
    cyl('jar', 0.05, 0.93, -2.6, 0.07, 0.16, 'glass', 24)
    for k in range(12): sphere('bead', 0.05 + 0.03 * math.cos(k), 0.95 + 0.01 * (k % 3), -2.6 + 0.03 * math.sin(k * 1.7), 0.014, 'lensG', 10)
    # pegboard with tools
    box('pegb', -1.4, 0.3, 1.25, 2.2, -2.99, -2.97, 'peg', 0.006)
    for k in range(6):
        x = -1.25 + k * 0.27; seg((x, 1.95, -2.95), (x, 1.5, -2.95), 0.015, 'steel' if k % 2 else 'wood2'); box('th', x - 0.06, x + 0.06, 1.92, 2.02, -2.96, -2.93, 'iron' if k % 2 else 'redp', 0.005)
    # framed patent
    box('pfr', 0.55, 1.15, 1.35, 2.15, -2.99, -2.96, 'wood2', 0.01); box('ppa', 0.6, 1.1, 1.4, 2.1, -2.96, -2.955, 'paper', 0)
    text('PATENT', 0.85, 1.92, -2.952, 0.075, 'ink', rot=(math.pi / 2, 0, 0)); text('No. 436,290', 0.85, 1.82, -2.952, 0.05, 'ink', rot=(math.pi / 2, 0, 0))
    text('1934', 0.85, 1.72, -2.952, 0.06, 'redp', rot=(math.pi / 2, 0, 0)); box('seal', 0.95, 1.05, 1.47, 1.57, -2.955, -2.95, 'redp', 0.01)
    for k in range(4): box('pl', 0.66, 1.04, 1.52 + k * 0.035, 1.535 + k * 0.035, -2.955, -2.952, 'ink', 0)
    # crates on the left (W3: unsold)
    for (x, y, z, w, h) in ((-3.1, 0, -2.6, 0.9, 0.55), (-3.1, 0.55, -2.6, 0.9, 0.55), (-2.15, 0, -2.6, 0.9, 0.55), (-3.1, 0, -1.6, 0.9, 0.55),
                            (-3.1, 0.55, -1.6, 0.9, 0.55), (-3.1, 1.1, -1.6, 0.9, 0.55), (-2.15, 0, -1.6, 0.9, 0.55), (-2.15, 0.55, -1.6, 0.9, 0.55), (-3.1, 0, -0.6, 0.9, 0.55)):
        crate(x, y, z - 0.42, w, h, 0.84, 'ROADSTUDS'); hold('box', x=[x, x + w], y=[y, y + h], z=[z - 0.42, z + 0.44])
    text('REFLECTING', -2.15 + 0.45, 1.25, -1.6 + 0.425, 0.06, 'stencil', rot=(math.pi / 2, 0, 0)) if False else None
    cyl('lamp', 0.0, 2.6, -1.2, 0.008, 0.6, 'iron', 8); cyl('shade', 0.0, 2.5, -1.2, 0.25, 0.12, 'green', 24, r2=0.05)
    hold('box', x=[-1.6, 1.2], y=[0, 0.93], z=[-2.98, -2.25])
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.85, -0.45, -0.3), 3.6, (1.0, 0.95, 0.86))
    area((2.8, 2.1, -1.3), (-1.0, 1.2, -2.2), 2.6, 700, (1.0, 0.95, 0.86))    # window-side key
    area((0.4, 1.9, 2.8), (-0.6, 1.2, -2.0), 3.0, 220, (0.95, 0.97, 1.0))     # camera-side fill
    area((0.0, 3.1, -1.0), (0.0, 0.0, -1.5), 4.0, 160, (1.0, 0.95, 0.88))

def town():
    """a Halifax terrace street: setts, a single tram track (two shining rails), flagstone pavements, sandstone
    terraces with coloured doors, gas lamps. fog: a pale misty dusk; blackout: night, lamps off, glowing studs and a car
    with slotted (masked) headlamps"""
    M['setts'] = tiles('setts', (0.5, 0.48, 0.45), (0.44, 0.42, 0.4), (0.28, 0.27, 0.26), 8, 0.65, 0.5, w=0.4, h=0.25)
    M['flag'] = tiles('flagS', (0.66, 0.63, 0.57), (0.62, 0.59, 0.53), (0.42, 0.4, 0.37), 1.4, 0.8, 0.2, w=0.6, h=0.6)
    M['stoneY'] = tiles('stoneY', (0.84, 0.72, 0.5), (0.8, 0.68, 0.47), (0.62, 0.55, 0.42), 2.2, 0.85, 0.2, w=0.6, h=0.3, rot=WALLS)
    M['stoneD'] = M_('stoneD', (0.62, 0.55, 0.44), 0.8); M['slateR'] = M_('slateR', (0.32, 0.36, 0.42), 0.5)
    M['winD'] = M_('winD', (0.12, 0.17, 0.24), 0.08, 0.3); M['rail'] = M_('rail', (0.92, 0.93, 0.95), 0.08, 1.0)
    M['lampGr'] = M_('lampGr', (0.06, 0.25, 0.16), 0.4, 0.3)
    dm = [M_('d1', (0.1, 0.35, 0.6), 0.4), M_('d2', (0.7, 0.12, 0.12), 0.4), M_('d3', (0.12, 0.45, 0.25), 0.4), M_('d4', (0.85, 0.65, 0.15), 0.4)]
    box('street', -3.2, 3.2, -0.02, 0, -120, 20, 'setts', 0)
    for s in (-1, 1):
        box('pave', s * 3.2 if s > 0 else -5.6, 5.6 if s > 0 else -3.2, 0, 0.15, -120, 20, 'flag', 0); box('kerb', s * 3.2 - 0.08, s * 3.2 + 0.08, 0, 0.16, -120, 20, 'stoneD', 0.01)
        terrace(s * 5.6, -120, 20, s, dm)
    blackout = 'blackout' in FLAGS
    M['lampOn'] = M_('lampOn', (1, 1, 1), 0.2, emit=(1.0, 0.85, 0.55), estr=8.0)
    for z in range(-110, 18, 12):   # gas lamps on the right pavement
        cyl('lp', 3.6, 0.15, z, 0.05, 3.2, 'lampGr', 10); box('lant', 3.45, 3.75, 3.35, 3.75, z - 0.15, z + 0.15, 'lampOn' if not blackout else 'glass', 0.01)
        cyl('lcap', 3.6, 3.75, z, 0.2, 0.12, 'lampGr', 16, r2=0.03)
    if blackout:
        M['rubW'] = M_('rubWB', (0.6, 0.6, 0.6), 0.55); M['lensG'] = M_('lensGB', (0.85, 0.92, 1.0), 0.05, 0.6)
        M['lensE'] = M_('lensE', (0, 0, 0), 0.2, emit=(1.0, 0.92, 0.7), estr=18.0)
        for k in range(0, 30):
            stud(0.0, 2.0 - k * 3.0, 1.0)
        M['lampg'] = M_('lampgB', (0.05, 0.05, 0.05), 0.4)
        group_new(car1900, -1.6, 0, -9.0, -math.pi / 2, (0.08, 0.1, 0.08))   # facing +z (toward the lens), dark
        slot = M_('slot', (0, 0, 0), 1, emit=(1.0, 0.9, 0.65), estr=25.0)
        for x in (-2.1, -1.1):
            box('mask', x - 0.08, x + 0.08, 0.9, 0.915, -7.54, -7.52, slot, 0)
        fog_cards((-14, -24, -40), -60, 60, 14, fogmat('hz', (0.25, 0.32, 0.5), 0.12, 0.3))
        for x in (-0.72, 0.72): box('railT', x - 0.035, x + 0.035, 0, 0.012, -120, 20, 'rail', 0.004)
        world((0.06, 0.08, 0.16), 0.6)
        sun((-0.4, -0.7, -0.4), 0.6, (0.6, 0.72, 1.0))
        area((-3.0, 4.0, 3.0), (0.0, 0.5, -6.0), 4.0, 160, (0.6, 0.72, 1.0))
    else:
        M['lampg'] = M_('lampgT', (1, 1, 0.9), 0.1, emit=(1.0, 0.92, 0.72), estr=30.0)
        group_new(car1900, 0.0, 0, -11.0, -math.pi / 2, (0.05, 0.05, 0.06))   # Percy's car on the rails, coming at us
        for x in (-0.5, 0.5):
            bpy.ops.object.light_add(type='SPOT', location=T(x, 0.92, -9.5)); L = bpy.context.object; L.data.energy = 500; L.data.spot_size = math.radians(40); L.data.spot_blend = 0.6; L.data.color = (1.0, 0.9, 0.7)
            L.rotation_euler = (Vector(T(x, 0.0, 4.0)) - Vector(T(x, 0.92, -9.5))).to_track_quat('-Z', 'Y').to_euler()
        fog_cards((-9, -18, -28, -40, -56), -60, 60, 16, fogmat('fogT', (0.8, 0.84, 0.9), 0.13, 0.9))
        M['rail'] = M_('railT', (0.92, 0.93, 0.95), 0.05, 1.0, emit=(0.85, 0.9, 1.0), estr=2.2)
        for x in (-0.72, 0.72): box('railT', x - 0.035, x + 0.035, 0, 0.012, -120, 20, 'rail', 0.004)
        world((0.62, 0.7, 0.82), 0.7)
        sun((0.6, -0.5, -0.6), 2.0, (1.0, 0.9, 0.78))
        area((-3.0, 3.0, 4.0), (0.0, 0.5, -4.0), 4.0, 400, (0.95, 0.97, 1.0))

def factory():
    """1940s Reflecting Roadstuds factory, bright: pale blue-grey walls, high windows, long benches covered in white
    rubber pads and iron bases, crates stacked to the ceiling, a big wall clock, a red PRODUCTION banner"""
    M['wallF'] = plaster('wallF', (0.74, 0.8, 0.84), 0.85); M['floorF'] = tiles('floorF', (0.6, 0.55, 0.48), (0.56, 0.52, 0.46), (0.4, 0.38, 0.35), 1.2, 0.6, 0.1, w=0.8, h=0.8)
    M['crate'] = wood('crateF', (0.76, 0.6, 0.38), 0.7, 9, planks=3.0); M['stencil'] = M_('stencilF', (0.12, 0.2, 0.45), 0.8)
    M['rubW'] = M_('rubWF', (0.93, 0.93, 0.9), 0.55); M['bench'] = wood('benchF', (0.5, 0.34, 0.2), 0.5, 8); M['green'] = M_('greenF', (0.15, 0.42, 0.3), 0.45, 0.2)
    box('floor', -6, 6, -0.02, 0, -6, 6, 'floorF', 0); box('ceil', -6, 6, 5.0, 5.05, -6, 6, 'wallF', 0)
    box('bw', -6, 6, 0, 5, -6.06, -6, 'wallF', 0); box('lw', -6.06, -6, 0, 5, -6, 6, 'wallF', 0)
    box('rwl', 6, 6.06, 0, 5, -6, 6, 'wallF', 0)
    box('dado', -6, 6, 0, 1.0, -6.0, -5.97, 'green', 0.004)
    for x in (-4.5, -1.5, 1.5, 4.5):   # high windows in the back wall
        box('hw', x - 1.1, x + 1.1, 2.6, 4.4, -6.0, -5.98, 'sky', 0)
        for xx in (x - 1.1, x - 0.37, x + 0.37, x + 1.1): box('hm', xx - 0.03, xx + 0.03, 2.6, 4.4, -5.98, -5.95, 'green', 0.003)
        for yy in (2.6, 3.5, 4.4): box('hh', x - 1.1, x + 1.1, yy - 0.03, yy + 0.03, -5.98, -5.95, 'green', 0.003)
    for zz in (-4.0, -1.5):
        box('bt', -3.5, 1.5, 0.86, 0.92, zz - 0.45, zz + 0.45, 'bench', 0.01)
        for x in (-3.4, 1.4):
            box('bl', x - 0.05, x + 0.05, 0, 0.86, zz - 0.4, zz + 0.4, 'bench', 0.01)
        for k in range(16):
            x = -3.3 + k * 0.29; box('pad', x, x + 0.17, 0.92, 0.955, zz - 0.3, zz - 0.19, 'rubW', 0.01); box('base', x, x + 0.17, 0.92, 0.94, zz + 0.05, zz + 0.16, 'iron', 0.006)
        hold('box', x=[-3.5, 1.5], y=[0, 0.92], z=[zz - 0.45, zz + 0.45])
    for (x, y, z) in ((3.0, 0, -5.4), (3.95, 0, -5.4), (4.9, 0, -5.4), (3.0, 0.6, -5.4), (3.95, 0.6, -5.4), (4.9, 0.6, -5.4), (3.0, 1.2, -5.4), (3.95, 1.2, -5.4),
                      (4.9, 1.2, -5.4), (3.45, 1.8, -5.4), (4.4, 1.8, -5.4), (3.0, 0, -4.4), (3.95, 0, -4.4), (3.0, 0.6, -4.4), (3.95, 0.6, -4.4), (3.45, 1.2, -4.4)):
        crate(x, y, z, 0.9, 0.58, 0.85, 'ROADSTUDS')
    hold('box', x=[3.0, 5.8], y=[0, 2.4], z=[-5.4, -3.5])
    box('banner', -3.0, 1.0, 4.1, 4.7, -5.96, -5.93, 'redp', 0.01) if False else None
    cyl('clock', 0, 0, 0, 0.45, 0.06, 'white', 40).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(0.0, 3.4, -5.95)
    torus('clockr', 0.0, 3.4, -5.92, 0.45, 0.03, 'iron', rot=(math.pi / 2, 0, 0))
    seg((0.0, 3.4, -5.9), (0.0, 3.72, -5.9), 0.015, 'ink'); seg((0.0, 3.4, -5.9), (0.2, 3.4, -5.9), 0.018, 'ink')
    box('sign', -4.8, -2.2, 2.0, 2.45, -5.97, -5.94, 'redp', 0.01); text('REFLECTING ROADSTUDS LTD', -3.5, 2.17, -5.935, 0.13, 'white', rot=(math.pi / 2, 0, 0))
    for x in (-3, 0, 3):
        cyl('pl', x, 4.2, -2.8, 0.008, 0.8, 'iron', 8); cyl('psh', x, 4.1, -2.8, 0.35, 0.15, 'green', 24, r2=0.06)
    world((0.85, 0.9, 1.0), 0.6)
    sun((-0.3, -0.6, 0.75), 3.0, (1.0, 0.95, 0.86))
    area((4.5, 3.5, 0.0), (-1.0, 1.0, -3.0), 4.0, 1100, (1.0, 0.95, 0.86))
    area((1.0, 2.5, 4.5), (-0.5, 1.0, -3.0), 4.0, 380, (0.95, 0.97, 1.0))
    area((0.0, 4.9, -2.0), (0.0, 0.0, -2.0), 6.0, 350, (1.0, 0.96, 0.9))

def house():
    """Boothtown, Halifax: a big Victorian sandstone house with bare (curtainless) windows, a lawn and gravel drive,
    the Rolls-Royce parked in front, sunny afternoon"""
    M['stoneY'] = tiles('stoneH', (0.86, 0.74, 0.52), (0.82, 0.7, 0.49), (0.64, 0.57, 0.44), 2.0, 0.85, 0.2, w=0.6, h=0.3, rot=WALLB)
    M['stoneD'] = M_('stoneDH', (0.66, 0.58, 0.46), 0.8); M['slateR'] = M_('slateRH', (0.32, 0.36, 0.42), 0.5)
    M['grass'] = M_('grassH', (0.25, 0.56, 0.18), 0.8); M['gravel'] = tiles('gravel', (0.78, 0.72, 0.62), (0.72, 0.66, 0.56), (0.6, 0.55, 0.47), 25, 0.9, 0.5, w=0.2, h=0.2)
    M['winD'] = M_('winDH', (0.1, 0.14, 0.2), 0.06, 0.3); M['darkg'] = M_('darkgH', (0.05, 0.06, 0.08), 0.05, 0.4)
    M['hill1'] = M_('hill1H', (0.3, 0.55, 0.22), 0.85)
    box('lawn', -40, 40, -0.04, -0.01, -60, 20, 'grass', 0); box('drive', -12, 12, -0.01, 0.0, -2.0, 4.0, 'gravel', 0)
    F = -4.5   # facade plane
    box('fac', -8, 8, 0, 9.0, F - 0.4, F, 'stoneY', 0); box('roof', -8.3, 8.3, 9.0, 9.2, F - 6, F + 0.3, 'slateR', 0.03)
    r = box('roofP', -8.2, 8.2, 9.0, 11.5, F - 5.5, F - 0.6, 'slateR', 0.05)
    for x in (-6.5, 6.5): cyl('chim', x, 10.5, F - 2.0, 0.45, 2.2, 'stoneD', 8)
    box('corn', -8.2, 8.2, 8.8, 9.05, F - 0.1, F + 0.25, 'stoneD', 0.03); box('band', -8.1, 8.1, 4.4, 4.55, F - 0.05, F + 0.12, 'stoneD', 0.02)
    for x in (-5.5, -2.8, 2.8, 5.5):
        for y0 in (1.1, 5.2):
            box('w', x - 0.7, x + 0.7, y0, y0 + 2.4, F - 0.02, F + 0.02, 'winD', 0)
            for xx in (x - 0.7, x, x + 0.7): box('wm', xx - 0.04, xx + 0.04, y0, y0 + 2.4, F + 0.02, F + 0.06, 'white', 0.004)
            for yy in (y0, y0 + 1.2, y0 + 2.4): box('wh', x - 0.7, x + 0.7, yy - 0.04, yy + 0.04, F + 0.02, F + 0.06, 'white', 0.004)
            box('ws', x - 0.85, x + 0.85, y0 - 0.15, y0, F, F + 0.18, 'stoneD', 0.01)
    box('porch', -1.3, 1.3, 0, 3.4, F, F + 1.0, 'stoneD', 0.03); box('door', -0.6, 0.6, 0.2, 2.8, F + 0.98, F + 1.02, M_('doorH', (0.1, 0.3, 0.2), 0.4), 0.01)
    box('step', -1.5, 1.5, 0, 0.2, F + 1.0, F + 1.6, 'stoneD', 0.01)
    for x in (-1.2, 1.2): cyl('col', x, 0, F + 0.9, 0.12, 3.2, 'stoneD', 16)
    for (x, z) in ((-11, -10), (11, -9), (-14, -2)):
        cyl('trunk', x, 0, z, 0.3, 4.0, 'wood2', 10); sphere('crown', x, 5.5, z, 2.6, 'leaf', 16)
    for (x, z, rr) in ((-60, -120, 40), (40, -140, 50)):
        h = sphere('hill', x, -rr * 0.6, z, rr, 'hill1', 32); h.scale = (1.6, 1.6, 1.0)
    group_new(rolls, 0.6, 0, 0.6, 0.18)
    nishita(0.55, 38, 140)
    sun((-0.55, -0.6, -0.55), 4.0, (1.0, 0.94, 0.84))
    area((5.0, 3.5, 4.0), (0.0, 1.0, 0.0), 4.0, 500, (1.0, 0.97, 0.92))

def room():
    """inside: a big bare room - floorboards with no carpet, a tall window with no curtains, pale green walls, one
    worn armchair, a single hanging bulb, crates of bottled ale by the wall"""
    M['wallR'] = plaster('wallR', (0.72, 0.8, 0.68), 0.85); M['boards'] = wood('boards', (0.62, 0.44, 0.27), 0.5, 6, planks=2.2)
    M['velvet'] = M_('velvet', (0.62, 0.22, 0.16), 0.85); M['crate'] = wood('crateR', (0.76, 0.6, 0.38), 0.7, 9, planks=3.0); M['stencil'] = M_('stencilR', (0.12, 0.2, 0.45), 0.8)
    M['bulb'] = M_('bulb', (1, 1, 1), 0.3, emit=(1.0, 0.92, 0.75), estr=6.0); M['ale'] = cglass('ale', (0.35, 0.18, 0.05))
    box('floor', -3.5, 3.5, -0.02, 0, -3.0, 3.6, 'boards', 0); box('ceil', -3.5, 3.5, 3.4, 3.45, -3.0, 3.6, 'white', 0)
    box('skirt', -3.5, 3.5, 0, 0.2, -3.0, -2.97, 'wood2', 0.006)
    # back wall with a tall bare window (x -0.9..0.9)
    wall_with_window(-3.5, 3.5, 3.4, -2.97, -0.9, 0.9, 0.8, 2.9, 'wallR', 0.08)
    for xx in (-0.9, 0.0, 0.9): box('mull', xx - 0.04, xx + 0.04, 0.8, 2.9, -3.0, -2.95, 'white', 0.004)
    for yy in (0.8, 1.85, 2.9): box('tr', -0.9, 0.9, yy - 0.04, yy + 0.04, -3.0, -2.95, 'white', 0.004)
    box('sill', -1.0, 1.0, 0.76, 0.8, -3.0, -2.85, 'white', 0.008)
    box('skyB', -6, 6, -2, 7, -9, -8.9, 'sky', 0)
    for (x, z) in ((-3.0, -7.0), (2.5, -7.5)): cyl('trunk', x, -1, z, 0.2, 3.0, 'wood2', 8); sphere('crown', x, 2.4, z, 1.6, 'leaf', 16)
    box('lw', -3.56, -3.5, 0, 3.4, -3.0, 3.6, 'wallR', 0); box('rw', 3.5, 3.56, 0, 3.4, -3.0, 3.6, 'wallR', 0)
    for z in (-2.0, 0.5): box('pic', -3.5, -3.47, 1.4, 1.9, z, z + 0.5, M_('picmark' + str(z), (0.66, 0.74, 0.62), 0.85), 0)  # pale patches where pictures hung
    # the armchair (left of the window)
    ax, az = -1.6, -1.6
    box('aseat', ax - 0.45, ax + 0.45, 0.25, 0.5, az - 0.42, az + 0.42, 'velvet', 0.08); box('aback', ax - 0.45, ax + 0.45, 0.5, 1.15, az - 0.42, az - 0.22, 'velvet', 0.1)
    for s in (-1, 1): box('aarm', ax + s * 0.45 - 0.12, ax + s * 0.45 + 0.12, 0.25, 0.75, az - 0.42, az + 0.42, 'velvet', 0.08)
    for (dx, dz) in ((-0.38, -0.36), (0.38, -0.36), (-0.38, 0.36), (0.38, 0.36)): cyl('afoot', ax + dx, 0, az + dz, 0.035, 0.25, 'wood2', 10)
    hold('box', x=[ax - 0.57, ax + 0.57], y=[0, 1.15], z=[az - 0.42, az + 0.42])
    # crates of ale bottles along the right wall
    for (x, z) in ((2.3, -2.4), (2.3, -1.6), (2.3, -2.4)):
        crate(x, 0, z, 0.8, 0.32, 0.6, None)
        for i in range(4):
            for j in range(3): bottle(x + 0.12 + i * 0.18, 0.12, z + 0.12 + j * 0.18, 'ale', 0.26, 0.032, 0.012, 0, None)
    hold('box', x=[2.3, 3.1], y=[0, 0.4], z=[-2.4, -1.0])
    cyl('flex', 0.3, 2.6, -0.8, 0.006, 0.8, 'ink', 6); sphere('bulbo', 0.3, 2.56, -0.8, 0.06, 'bulb', 16)
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.2, -0.5, 0.8), 3.2, (1.0, 0.95, 0.86))
    area((0.0, 2.0, -2.6), (0.5, 1.0, 1.0), 2.0, 300, (1.0, 0.96, 0.9))       # window light into the room
    area((2.8, 2.2, 0.5), (-1.0, 1.2, -1.8), 2.5, 520, (1.0, 0.95, 0.86))     # side key
    area((0.6, 1.9, 3.0), (-0.4, 1.2, -2.0), 3.0, 200, (0.95, 0.97, 1.0))

def add_base():
    M.update({'tealp': M_('tealp', (0.12, 0.55, 0.58), 0.45), 'yellowp': M_('yellowp', (1.0, 0.8, 0.18), 0.45), 'redp': M_('redp', (0.85, 0.14, 0.12), 0.45),
              'cobaltp': M_('cobaltp', (0.12, 0.25, 0.75), 0.45), 'spokeW': M_('spokeW', (0.95, 0.82, 0.5), 0.4), 'leather': M_('leather', (0.45, 0.18, 0.1), 0.45),
              'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45), 'lampg': M_('lampg', (1, 1, 0.95), 0.1, emit=(1.0, 0.97, 0.88), estr=1.5),
              'corkm': M_('corkm0', (0.66, 0.48, 0.3), 0.8), 'darkg': M_('darkg0', (0.07, 0.09, 0.12), 0.06, 0.3),
              'rubW': M_('rubW0', (0.93, 0.93, 0.9), 0.55), 'lensG': M_('lensG0', (0.85, 0.92, 1.0), 0.05, 0.6), 'lensE': M_('lensE0', (0, 0, 0), 0.2, emit=(1.0, 0.9, 0.7), estr=10.0),
              'crate': wood('crate0', (0.76, 0.6, 0.38), 0.7, 9, planks=3.0), 'stencil': M_('stencil0', (0.12, 0.2, 0.45), 0.8),
              'leaf': M_('leaf0', (0.2, 0.55, 0.15), 0.6)})

def nishita(strength=0.5, elev=40, rot=150):
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.radians(rot)
    except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength

SETS = dict(road=road, night=night, shop=shop, town=town, factory=factory, house=house, room=room)

def build(loc, flags=()):
    global LOC, FLAGS
    LOC = loc; FLAGS = flags; M.clear(); base_mats(); add_base()
    SETS[loc]()
    finish_materials()

def camera(c):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = 2 * math.atan(OS * math.tan(math.radians(c['fov']) / 2)); cam.clip_start = 0.02; cam.clip_end = 1000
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
