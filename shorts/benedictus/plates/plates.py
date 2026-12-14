# EP10 Benedictus - Blender Cycles background plates (helpers from bakken/plates/plates.py + 12-13 material/DOF rules).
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

def gasmask(x, y, z, yaw=0.0):
    """WWI mask lying face-up on a table: grey-green rubberised hood, two round glass eyepieces in brass rims on top,
    a snout and a filter tin at the chin end"""
    def b():
        h = sphere('hood', 0, 0.055, 0, 0.13, 'maskc', 24); h.scale = (1.0, 1.25, 0.45)
        for s in (-1, 1):
            torus('eyer', s * 0.056, 0.104, -0.035, 0.036, 0.009, 'brass')
            cyl('eyeg', s * 0.056, 0.098, -0.035, 0.033, 0.01, 'glass', 24)
        sn = cyl('snout', 0, 0.07, 0.07, 0.032, 0.05, 'maskc', 16)
        t = cyl('tin', 0, 0, 0, 0.045, 0.1, 'olive', 20); t.rotation_euler = (0, math.pi / 2, 0); t.location = T(0, 0.045, 0.2)
        seg((0, 0.08, 0.09), (0, 0.05, 0.17), 0.014, 'maskc')
    return group_new(b, x, y, z, yaw)

# ================================================================ EP10 Benedictus - cameras (three.js coords)
# focus = distance to the subject (DOF, f-stop fs); flags = per-plate set switches
CAMS = {
    'B1': dict(loc='lab', pos=(0.05, 1.55, 1.55), look=(-0.45, 1.25, -2.0), fov=54, fs=4.0, focus=3.6),     # lab wide: shelves, counter, bench, easel
    'B2': dict(loc='lab', pos=(-0.82, 0.24, -1.28), look=(-1.35, 0.09, -2.05), fov=40, fs=2.0, focus=0.92, flags=('floorflask', 'nocounter')),  # HOOK: the shattered flask in one piece
    'B3': dict(loc='lab', pos=(-0.95, 1.55, 0.35), look=(-1.42, 1.3, -2.2), fov=44, fs=2.8, focus=2.6),  # MCU Benedictus at the shelves
    'B4': dict(loc='lab', pos=(-1.22, 1.5, -1.9), look=(-1.6, 1.47, -2.8), fov=40, fs=2.2, focus=0.95),  # insert: the cellulose nitrate bottle
    'B5': dict(loc='lab', pos=(-0.92, 1.3, -1.18), look=(-1.17, 1.14, -1.86), fov=38, fs=2.0, focus=0.72), # insert: the cracked flask in his hands
    'B6': dict(loc='lab', pos=(-0.12, 1.5, -1.78), look=(0.3, 0.95, -2.62), fov=44, fs=2.6, focus=1.15),   # insert: the bench - glass, plastic, glass
    'S1': dict(loc='street', pos=(0.9, 1.5, 3.0), look=(-1.4, 1.25, -2.2), fov=54, fs=4.0, focus=5.0),  # Paris street, a red tourer
    'S2': dict(loc='street', pos=(0.55, 1.95, -1.3), look=(-1.42, 1.33, -1.6), fov=40, fs=2.8, focus=2.3), # its plain-glass windshield
    'S3': dict(loc='street', pos=(5.6, 1.5, 0.9), look=(3.6, 1.22, -2.4), fov=54, fs=4.0, focus=2.8, flags=('crash',)),  # the crash, shards
    'W1': dict(loc='depot', pos=(0.4, 1.6, 2.4), look=(0.0, 1.1, -2.0), fov=56, fs=4.0, focus=4.4),     # WWI depot: crates of TRIPLEX, masks
    'W2': dict(loc='depot', pos=(0.32, 1.32, -0.35), look=(0.12, 1.15, -1.95), fov=46, fs=2.4, focus=1.6), # the mask and its eyepieces
    'F1': dict(loc='showroom', pos=(2.5, 0.55, 3.1), look=(0.0, 1.0, -0.6), fov=50, fs=4.0, focus=4.0),  # 1927 showroom, low angle on the Model A
    'M1': dict(loc='modern', pos=(2.7, 1.45, 3.7), look=(0.0, 0.95, 0.0), fov=55, fs=4.0, focus=4.6),    # today: a cracked windshield that held
    'M2': dict(loc='modern', pos=(0.45, 1.55, 2.15), look=(-0.12, 1.16, 0.4), fov=34, fs=2.8, focus=1.85), # insert: the spider web
}
FLAGS = ()

def lab():
    """Paris 1903: Benedictus' lab - pale sage plaster above a blue-grey wainscot, terracotta/cream tile floor, a tall
    walnut shelf of coloured bottles (the amber CELLULOSE NITRATE bottle), a solid lab counter in front, the workbench
    against the back wall (burner, test tubes, microscope, glass panes + a celluloid sheet, TRIPLEX plaque), an easel with
    an Art Deco painting, a sunny window on the right wall (side key light)"""
    M['floorL'] = checker('floorL', (0.8, 0.42, 0.27), (0.93, 0.87, 0.76), 3.2, 0.3)
    M['sage'] = plaster('sage', (0.7, 0.78, 0.66), 0.8); M['dado'] = wood('dado', (0.36, 0.48, 0.56), 0.45, 4, planks=1.2, rot=WALLB)
    M['dadoS'] = wood('dadoS', (0.36, 0.48, 0.56), 0.45, 4, planks=1.2, rot=WALLS)
    M['walnut'] = wood('walnut', (0.46, 0.26, 0.13), 0.4, 8); M['slate'] = M_('slate', (0.12, 0.13, 0.15), 0.35)
    M['corkm'] = M_('corkm', (0.66, 0.48, 0.3), 0.8); M['amber'] = cglass('amber', (0.95, 0.55, 0.12)); M['cobalt'] = cglass('cobalt', (0.15, 0.3, 0.95))
    M['emerald'] = cglass('emerald', (0.2, 0.8, 0.35)); M['ruby'] = cglass('ruby', (0.95, 0.15, 0.2)); M['label'] = M_('label', (0.96, 0.92, 0.8), 0.7)
    M['celluloid'] = M_('celluloid', (1.0, 0.82, 0.45), 0.08, 0, 0.85, 1.5); M['flame'] = M_('flame', (0, 0, 0), 1, emit=(0.4, 0.6, 1.0), estr=6.0)
    M['canvas'] = M_('canvas', (0.97, 0.95, 0.9), 0.85); M['lampw'] = M_('lampw', (1, 1, 1), 0.4, emit=(1.0, 0.94, 0.82), estr=4.0)
    M['crackflask'] = cracked_glass('crackflask', 15.0, 0, line=0.018)
    box('floor', -3.2, 3.2, -0.02, 0, -3.0, 3.6, 'floorL', 0); box('ceil', -3.2, 3.2, 3.2, 3.25, -3.0, 3.6, 'white', 0)
    box('bwU', -3.2, 3.2, 1.0, 3.2, -3.06, -3.0, 'sage', 0); box('bwD', -3.2, 3.2, 0, 1.0, -3.06, -3.0, 'dado', 0)
    box('rail', -3.2, 3.2, 0.98, 1.04, -3.0, -2.97, 'walnut', 0.008)
    box('lwU', -3.26, -3.2, 1.0, 3.2, -3.0, 3.6, 'sage', 0); box('lwD', -3.26, -3.2, 0, 1.0, -3.0, 3.6, 'dadoS', 0)
    # right wall with a tall window (z -2.4..-0.6, y 0.95..2.65)
    for (a, b2) in ((-3.0, -2.4), (-0.6, 3.6)): box('rw', 3.2, 3.26, 0, 3.2, a, b2, 'sage', 0)
    box('rwB', 3.2, 3.26, 0, 0.95, -2.4, -0.6, 'sage', 0); box('rwT', 3.2, 3.26, 2.65, 3.2, -2.4, -0.6, 'sage', 0)
    box('skyR', 8, 8.1, -3, 6, -8, 4, 'sky', 0)
    for zz in (-2.4, -1.5, -0.6): box('mv', 3.18, 3.24, 0.95, 2.65, zz - 0.03, zz + 0.03, 'white', 0.004)
    for yy in (0.95, 1.8, 2.65): box('mh', 3.18, 3.24, yy - 0.03, yy + 0.03, -2.4, -0.6, 'white', 0.004)
    # tall shelf of bottles (x -2.3..-0.7 against the back wall)
    box('shback', -2.3, -0.7, 0.0, 2.45, -3.0, -2.97, 'walnut', 0)
    for x in (-2.3, -0.75): box('shside', x, x + 0.05, 0, 2.45, -3.0, -2.6, 'walnut', 0.006)
    for y in (0.45, 0.95, 1.4, 1.85, 2.3): box('shelf', -2.28, -0.73, y - 0.03, y, -2.98, -2.62, 'walnut', 0.006)
    box('shcrown', -2.36, -0.64, 2.45, 2.55, -3.0, -2.55, 'walnut', 0.01)
    import random; rnd = random.Random(3)
    cols = ['amber', 'cobalt', 'emerald', 'ruby', 'glass', 'china']
    for y in (0.45, 0.95, 1.4, 1.85):
        x = -2.18
        while x < -0.85:
            if y == 1.4 and -1.75 < x < -1.2: x += 0.1; continue   # room for the hero bottle
            if y == 1.85 and -1.5 < x < -1.2: x += 0.1; continue   # the flask's empty spot
            r = 0.035 + rnd.random() * 0.03; h = 0.12 + rnd.random() * 0.18
            bottle(x + r, y, -2.8 + rnd.random() * 0.06, rnd.choice(cols), h, r, r * 0.35, rnd.randint(0, 2), 'wood' if rnd.random() < 0.6 else None)
            x += 2 * r + 0.03 + rnd.random() * 0.04
    # hero bottle: amber, paper label CELLULOSE / NITRATE
    bottle(-1.6, 1.4, -2.78, 'amber', 0.3, 0.075, 0.024, 0, 'wood')
    box('lab1', -1.67, -1.53, 1.47, 1.6, -2.706, -2.702, 'label', 0.002)
    text('NITRATE', -1.6, 1.55, -2.7, 0.026, 'ink', rot=(math.pi / 2, 0, 0)); text('DE CELLULOSE', -1.6, 1.51, -2.7, 0.017, 'ink', rot=(math.pi / 2, 0, 0))
    box('labstripe', -1.67, -1.53, 1.48, 1.49, -2.7, -2.699, 'red', 0)
    # a dried drip ring on the shelf where the flask stood
    torus('ring', -1.36, 1.851, -2.78, 0.075, 0.004, M_('ringm', (0.85, 0.7, 0.45), 0.2))
    # lab counter (solid cabinet) in front, unless hidden for the floor insert
    if 'nocounter' not in FLAGS:
        box('ctr', -2.4, -0.5, 0.0, 0.86, -1.75, -1.2, 'walnut', 0.015); box('ctrtop', -2.45, -0.45, 0.86, 0.92, -1.8, -1.15, 'slate', 0.01)
        for k in range(3):
            x0 = -2.32 + k * 0.62; box('drw', x0, x0 + 0.56, 0.5, 0.8, -1.16, -1.14, 'walnut', 0.01); sphere('pull', x0 + 0.28, 0.65, -1.13, 0.018, 'brass', 10)
            box('door', x0, x0 + 0.56, 0.06, 0.46, -1.16, -1.14, 'walnut', 0.01); sphere('knobd', x0 + 0.48, 0.26, -1.13, 0.016, 'brass', 10)
        bottle(-2.2, 0.92, -1.5, 'cobalt', 0.2, 0.05, 0.016, 1); bottle(-2.05, 0.92, -1.35, 'ruby', 0.14, 0.035, 0.012, 2)
        box('book', -0.95, -0.65, 0.92, 0.96, -1.62, -1.38, M_('bookc', (0.55, 0.12, 0.12), 0.6), 0.006)
        hold('box', x=[-2.45, -0.45], y=[0, 0.92], z=[-1.8, -1.15])
    if 'floorflask' in FLAGS:  # the shattered flask lying on the tiles, still in one piece
        o = lathe('flaskB', FLASK, 'crackflask', 48, solid=0.003); o.rotation_euler = (math.pi / 2 + 0.05, 0.0, 0.9); o.location = T(-1.35, 0.083, -2.05)
        for k in range(3):  # three tiny glints / chips on the tiles
            s = cyl('chip', 0, 0, 0, 0.008, 0.002, 'glass', 3); s.location = T(-1.2 + k * 0.05, 0.002, -1.95 + k * 0.03)
    # workbench against the back wall (x -0.4..1.0)
    box('btop', -0.45, 1.05, 0.86, 0.92, -2.98, -2.32, 'walnut', 0.012)
    box('bcab', -0.4, 1.0, 0.0, 0.86, -2.95, -2.38, 'dado', 0.012)
    for k in range(2): box('bdr', -0.35 + k * 0.7, 0.3 + k * 0.7, 0.6, 0.8, -2.38, -2.36, 'walnut', 0.008); sphere('bp', -0.025 + k * 0.7, 0.7, -2.35, 0.016, 'brass', 10)
    # bunsen burner + flame, test-tube rack, microscope
    cyl('bun', -0.25, 0.92, -2.75, 0.04, 0.02, 'brass', 20); cyl('bunt', -0.25, 0.94, -2.75, 0.012, 0.14, 'brass', 12); cyl('fl', -0.25, 1.08, -2.75, 0.01, 0.06, 'flame', 10, r2=0.001)
    box('rack', 0.55, 0.9, 0.92, 0.95, -2.85, -2.75, 'walnut', 0.005); box('rack2', 0.55, 0.9, 1.02, 1.04, -2.85, -2.75, 'walnut', 0.005)
    for k, c in enumerate(['ruby', 'amber', 'emerald', 'cobalt', 'ruby', 'amber']): cyl('tt', 0.58 + k * 0.055, 0.93, -2.8, 0.012, 0.16, c, 12)
    cyl('mic', 0.0, 0.92, -2.85, 0.06, 0.02, 'brass', 20); seg((0.0, 0.94, -2.88), (0.0, 1.2, -2.86), 0.015, 'brass'); seg((0.0, 1.12, -2.86), (0.02, 1.28, -2.8), 0.022, 'brass')
    # glass panes + an amber celluloid sheet + the TRIPLEX plaque (B6 insert)
    for k in range(3): box('pane', 0.05 + k * 0.012, 0.42 + k * 0.012, 0.92 + k * 0.008, 0.926 + k * 0.008, -2.95 + k * 0.01, -2.7 + k * 0.01, 'glass', 0.002)
    box('cell', 0.48, 0.82, 0.92, 0.923, -2.7, -2.45, 'celluloid', 0.002)
    box('plq', 0.1, 0.5, 1.02, 1.22, -2.975, -2.96, 'brass', 0.006); text('TRIPLEX', 0.3, 1.1, -2.955, 0.065, 'ink', rot=(math.pi / 2, 0, 0))
    box('note', -0.3, -0.05, 0.92, 0.925, -2.6, -2.42, 'paper', 0.002)
    # wall chart above the bench + clock
    box('chart', -0.3, 0.95, 1.5, 2.35, -3.0, -2.98, 'paper', 0.004)
    for i in range(9):
        for j in range(5):
            if (i * 3 + j) % 7 == 0: continue
            box('cell', -0.25 + i * 0.13, -0.15 + i * 0.13, 1.58 + j * 0.15, 1.7 + j * 0.15, -2.98, -2.975, ['tealp', 'yellowp', 'redp', 'cobaltp'][(i + j) % 4], 0)
    cyl('clock', 0, 0, 0, 0.16, 0.04, 'white', 32).rotation_euler = (math.pi / 2, 0, 0); bpy.context.object.location = T(1.6, 2.4, -2.98)
    torus('clockr', 1.6, 2.4, -2.96, 0.16, 0.014, 'brass', rot=(math.pi / 2, 0, 0))
    # easel with an Art Deco painting (x 1.0, z -1.75), turned toward the room
    def easel():
        for (a, b2) in (((-0.3, 0, 0.12), (-0.05, 1.9, 0.0)), ((0.3, 0, 0.12), (0.05, 1.9, 0.0)), ((0, 0, -0.45), (0, 1.75, 0.0))): seg(a, b2, 0.018, 'walnut')
        box('ledge', -0.4, 0.4, 0.78, 0.82, 0.02, 0.12, 'walnut', 0.006)
        box('canv', -0.36, 0.36, 0.82, 1.72, 0.06, 0.09, 'canvas', 0.006)
        for k, (c, r) in enumerate((('cobaltp', 0.3), ('canvas', 0.25), ('tealp', 0.2), ('yellowp', 0.14), ('redp', 0.07))):
            d = cyl('arc', 0, 0, 0, r, 0.004, c, 48); d.rotation_euler = (math.pi / 2, 0, 0); d.location = T(-0.05, 1.12, 0.093 + k * 0.002)
        for k in range(5): box('ray', -0.3 + k * 0.14, -0.26 + k * 0.14, 1.36, 1.68, 0.092, 0.1, ['redp', 'yellowp', 'tealp', 'cobaltp', 'yellowp'][k], 0)
        box('stem', 0.18, 0.21, 0.84, 1.3, 0.092, 0.099, 'green', 0)
    group_new(easel, 0.62, 0, -1.85, 0.3)
    hold('box', x=[0.22, 1.02], y=[0.0, 1.9], z=[-2.0, -1.65])
    # ceiling globe lamps
    for x in (-1.2, 1.0):
        cyl('lst', x, 2.6, -1.4, 0.01, 0.6, 'brass', 8); sphere('globe', x, 2.55, -1.4, 0.16, 'lampw', 24)
    world((0.85, 0.9, 1.0), 0.5)
    sun((-0.85, -0.45, -0.25), 3.6, (1.0, 0.95, 0.86))
    area((2.7, 2.1, -1.4), (-1.2, 1.2, -2.2), 2.6, 650, (1.0, 0.95, 0.86))   # key from the window side (~60 deg off the lens)
    area((0.4, 1.9, 2.8), (-0.6, 1.2, -2.0), 3.0, 200, (0.95, 0.97, 1.0))    # soft fill from the camera side (~3:1)
    area((0.0, 3.1, -1.0), (0.0, 0.0, -1.5), 4.0, 160, (1.0, 0.95, 0.88))    # ceiling bounce
    hold('box', x=[-0.45, 1.05], y=[0, 0.92], z=[-2.98, -2.32]); hold('box', x=[-2.3, -0.7], y=[0, 2.45], z=[-3.0, -2.62])

def nishita(strength=0.5, elev=40, rot=150):
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexSky')
    try: sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(elev); sky.sun_rotation = math.radians(rot)
    except Exception: pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength

def street():
    """Paris ~1909, bright morning: cream stone facades with blue-grey mansard, shopfronts with striped awnings (a cafe),
    iron balconies, cobbles, green lamp posts; a red tourer parked (S1/S2); with 'crash': a blue tourer into a lamp post
    at x 3.6, its windshield shattered, shards on the cobbles"""
    M['cobble'] = tiles('cobble', (0.62, 0.58, 0.52), (0.55, 0.5, 0.45), (0.35, 0.33, 0.3), 9, 0.7, 0.5, w=0.5, h=0.32)
    M['stone'] = tiles('stone', (0.93, 0.87, 0.74), (0.89, 0.82, 0.69), (0.8, 0.74, 0.62), 1.6, 0.8, 0.15, w=0.6, h=0.3, rot=WALLB)
    M['pave'] = tiles('pave', (0.8, 0.77, 0.7), (0.76, 0.72, 0.66), (0.55, 0.52, 0.48), 2.2, 0.75, 0.2, w=0.5, h=0.5)
    M['slateR'] = M_('slateR', (0.36, 0.42, 0.5), 0.5); M['awnR'] = stripes('awnR', (0.85, 0.15, 0.15), (0.98, 0.95, 0.9), 10); M['awnG'] = stripes('awnG', (0.1, 0.5, 0.3), (0.98, 0.95, 0.9), 10)
    M['shopT'] = M_('shopT', (0.1, 0.42, 0.45), 0.4); M['shopM'] = M_('shopM', (0.5, 0.1, 0.16), 0.4); M['winD'] = M_('winD', (0.15, 0.22, 0.3), 0.08, 0.3)
    M['lampG'] = M_('lampG', (0.06, 0.25, 0.16), 0.4, 0.3); M['blueC'] = M_('blueC', (0.12, 0.3, 0.75), 0.2)
    M['shardm'] = M_('shardm', (0.85, 0.93, 1.0), 0.08, 0.2, 0.5, 1.5); M['shardm']['nofin'] = 1
    box('cob', -14, 14, -0.02, 0, -2.6, 9, 'cobble', 0)
    box('walk', -14, 14, 0, 0.15, -5.0, -2.6, 'pave', 0); box('curb', -14, 14, 0, 0.16, -2.68, -2.6, 'stone', 0.01)
    # facade
    box('fac', -14, 14, 0, 9.5, -5.3, -5.0, 'stone', 0); box('roof', -14, 14, 9.5, 11.5, -6.5, -5.0, 'slateR', 0.05)
    box('cornice', -14, 14, 9.3, 9.55, -5.1, -4.85, 'stone', 0.02); box('band', -14, 14, 3.4, 3.55, -5.05, -4.9, 'stone', 0.015)
    for k, x in enumerate(range(-12, 13, 3)):
        # upper windows: tall, white frames, dark glass, iron balcony
        for y0 in (4.0, 6.6):
            box('win', x - 0.55, x + 0.55, y0, y0 + 1.9, -5.02, -4.99, 'winD', 0)
            for xx in (x - 0.55, x, x + 0.55): box('wf', xx - 0.04, xx + 0.04, y0, y0 + 1.9, -4.99, -4.96, 'white', 0.004)
            for yy in (y0, y0 + 1.0, y0 + 1.9): box('wfh', x - 0.55, x + 0.55, yy - 0.04, yy + 0.04, -4.99, -4.96, 'white', 0.004)
            box('bal', x - 0.75, x + 0.75, y0 - 0.1, y0, -4.98, -4.6, 'stone', 0.01)
            seg((x - 0.72, y0 + 0.75, -4.62), (x + 0.72, y0 + 0.75, -4.62), 0.012, 'iron')
            for j in range(9): seg((x - 0.72 + j * 0.18, y0, -4.62), (x - 0.72 + j * 0.18, y0 + 0.75, -4.62), 0.006, 'iron', 6)
        # shopfront
        sm = 'shopT' if k % 2 else 'shopM'
        box('shop', x - 1.2, x + 1.2, 0.15, 3.2, -5.0, -4.92, sm, 0.01); box('shopw', x - 1.0, x + 0.3, 0.6, 2.8, -4.92, -4.9, 'winD', 0)
        box('door', x + 0.5, x + 1.0, 0.15, 2.6, -4.92, -4.9, 'winD', 0)
        a = box('awn', x - 1.3, x + 1.3, 2.85, 2.9, -4.95, -3.9, 'awnR' if k % 2 else 'awnG', 0.01); a.rotation_euler = (0.32, 0, 0); a.location.z += 0.0
    text('CAFE', -3.0, 3.0, -4.88, 0.3, 'gold', rot=(math.pi / 2, 0, 0)); text('PHARMACIE', 3.0, 3.0, -4.88, 0.24, 'gold', rot=(math.pi / 2, 0, 0))
    # cafe chairs + tables on the pavement
    for x in (-4.2, -2.6):
        cyl('ctab', x, 0.15, -4.2, 0.02, 0.72, 'iron', 8); cyl('ctop', x, 0.85, -4.2, 0.3, 0.02, 'stone', 24)
    # lamp posts
    for x in (-6.5, -0.8, 3.75):
        cyl('lpb', x, 0.15, -2.85, 0.09, 0.5, 'lampG', 16); cyl('lp', x, 0.6, -2.85, 0.045, 3.1, 'lampG', 12)
        box('lant', x - 0.16, x + 0.16, 3.7, 4.1, -3.01, -2.69, 'glass', 0.01); cyl('lcap', x, 4.1, -2.85, 0.2, 0.12, 'lampG', 16, r2=0.03)
        hold('box', x=[x - 0.1, x + 0.1], y=[0, 3.7], z=[-2.95, -2.75])
    # trees in planters far right/left
    for x in (-9, 7.5):
        cyl('trunk', x, 0.15, -3.6, 0.12, 3.0, 'wood2', 10); sphere('crown', x, 4.0, -3.6, 1.4, 'leaf', 16)
    # the red tourer parked (x -2.0, z -1.6), facing +x
    group_new(car1900, -2.0, 0, -1.6, 0, (0.85, 0.08, 0.06))
    if 'crash' in FLAGS:
        group_new(car1900, 2.55, 0, -2.0, 0.42, (0.12, 0.3, 0.75), True)
        import random; rnd = random.Random(9)
        for k in range(70):  # glass shards on the cobbles in front of it
            s = cyl('shard', 0, 0, 0, 0.03 + rnd.random() * 0.07, 0.005, 'shardm', 3)
            s.rotation_euler = (rnd.random() * 0.3, rnd.random() * 0.3, rnd.random() * 6); s.location = T(2.9 + rnd.random() * 1.4, 0.004, -2.55 + rnd.random() * 1.6)
        hold('box', x=[1.3, 4.0], y=[0, 1.05], z=[-3.2, -1.0])
    nishita(0.55, 38, 200)
    sun((0.55, -0.7, -0.45), 4.2)
    area((-3.0, 4.0, 4.0), (0.0, 1.0, -2.0), 5.0, 600, (0.95, 0.97, 1.0))

def depot():
    """WWI 1916 army depot, bright: warm sand plaster, plank floor, tricolour flag, crates stencilled TRIPLEX, a long
    table of gas masks, shelves of filter tins, a tall window on the right"""
    M['sand'] = plaster('sandw', (0.88, 0.78, 0.6), 0.85); M['planks'] = wood('planks', (0.6, 0.42, 0.25), 0.55, 6, planks=2.5)
    M['crate'] = wood('crate', (0.74, 0.58, 0.36), 0.7, 9, planks=3.0); M['crateS'] = wood('crateS', (0.74, 0.58, 0.36), 0.7, 9, planks=3.0, rot=WALLS)
    M['frB'] = M_('frB', (0.05, 0.2, 0.6), 0.7); M['frR'] = M_('frR', (0.85, 0.1, 0.12), 0.7); M['olive'] = M_('olive', (0.36, 0.4, 0.25), 0.5, 0.2)
    M['maskc'] = M_('maskc', (0.46, 0.5, 0.42), 0.75); M['stencil'] = M_('stencil', (0.75, 0.1, 0.08), 0.8); M['tabw'] = wood('tabw', (0.68, 0.48, 0.28), 0.45)
    box('floor', -3.4, 3.4, -0.02, 0, -3.0, 3.4, 'planks', 0); box('ceil', -3.4, 3.4, 3.2, 3.25, -3.0, 3.4, 'planks', 0)
    box('bw', -3.4, 3.4, 0, 3.2, -3.06, -3.0, 'sand', 0); box('lw', -3.46, -3.4, 0, 3.2, -3.0, 3.4, 'sand', 0)
    for (a, b2) in ((-3.0, -2.2), (-0.4, 3.4)): box('rw', 3.4, 3.46, 0, 3.2, a, b2, 'sand', 0)
    box('rwB', 3.4, 3.46, 0, 1.0, -2.2, -0.4, 'sand', 0); box('rwT', 3.4, 3.46, 2.7, 3.2, -2.2, -0.4, 'sand', 0)
    box('skyR', 8, 8.1, -3, 6, -8, 4, 'sky', 0)
    for zz in (-2.2, -1.3, -0.4): box('mv', 3.38, 3.44, 1.0, 2.7, zz - 0.03, zz + 0.03, 'white', 0.004)
    for yy in (1.0, 1.85, 2.7): box('mh', 3.38, 3.44, yy - 0.03, yy + 0.03, -2.2, -0.4, 'white', 0.004)
    box('beam', -3.4, 3.4, 2.95, 3.2, -1.2, -1.0, 'wood2', 0.01)
    # tricolour flag
    for k, m in enumerate(('frB', 'white', 'frR')): box('flag', -0.55 + k * 0.37, -0.18 + k * 0.37, 1.75, 2.45, -2.99, -2.97, m, 0.004)
    seg((-0.62, 2.48, -2.96), (0.62, 2.48, -2.96), 0.015, 'brass')
    # crates (left), stencilled
    for (x, y, z, w, h) in ((-2.9, 0, -2.4, 1.0, 0.6), (-1.85, 0, -2.4, 1.0, 0.6), (-2.4, 0.6, -2.4, 1.0, 0.6), (-2.9, 0, -1.5, 0.9, 0.55), (-2.6, 0.55, -1.5, 0.8, 0.5)):
        box('crate', x, x + w, y, y + h, z - 0.45, z + 0.45, 'crate', 0.015)
        for xx in (x + 0.02, x + w - 0.06): box('slat', xx, xx + 0.04, y, y + h, z + 0.45, z + 0.47, 'wood2', 0.004)
        text('TRIPLEX', x + w / 2, y + h * 0.55, z + 0.455, 0.12, 'stencil', rot=(math.pi / 2, 0, 0)); text('FRAGILE', x + w / 2, y + h * 0.25, z + 0.455, 0.07, 'stencil', rot=(math.pi / 2, 0, 0))
        hold('box', x=[x, x + w], y=[y, y + h], z=[z - 0.45, z + 0.47])
    # shelves of filter tins (right)
    for y in (0.5, 1.1, 1.7):
        box('sh', 1.8, 3.3, y - 0.03, y, -2.98, -2.6, 'wood2', 0.005)
        for k in range(7): cyl('tinS', 1.9 + k * 0.2, y, -2.8, 0.07, 0.18, 'olive', 16)
    # long table + masks (the hero mask is in the character layer at (0.12, 0.86, -1.6))
    fine_table(-1.2, 1.4, -2.0, -1.25, 0.86, 'tabw')
    for (x, yw) in ((-0.95, 0.3), (-0.5, -0.2), (0.65, 0.25), (1.1, -0.3)): gasmask(x, 0.86, -1.62, yw)
    nishita(0.35, 40, 130)
    sun((-0.8, -0.5, -0.3), 3.8, (1.0, 0.95, 0.86))
    area((3.0, 2.2, -1.0), (-0.5, 1.0, -1.8), 2.6, 620, (1.0, 0.95, 0.86))
    area((0.3, 1.9, 2.6), (0.0, 1.1, -2.0), 3.0, 190, (0.95, 0.97, 1.0))
    area((0.0, 3.1, -1.0), (0.0, 0.0, -1.5), 4.0, 140, (1.0, 0.95, 0.88))

def model_a():
    """1927 Ford Model A coupe facing +x: dark green body, black fenders/roof, chrome radiator shell + round lamps, spoked
    wheels, glass windows (laminated windshield)"""
    g = M_('mag', (0.08, 0.32, 0.22), 0.18); blk = M_('mab', (0.04, 0.04, 0.05), 0.25)
    box('chas', -1.7, 1.6, 0.38, 0.5, -0.6, 0.6, 'ink', 0.02)
    box('hood', 0.7, 1.6, 0.5, 1.12, -0.42, 0.42, g, 0.06)
    box('cowl', 0.25, 0.75, 0.5, 1.15, -0.62, 0.62, g, 0.05)
    box('body', -1.65, 0.3, 0.5, 1.15, -0.66, 0.66, g, 0.06)
    box('cab', -1.2, 0.32, 1.15, 1.85, -0.62, 0.62, blk, 0.07)
    box('ws', 0.3, 0.33, 1.2, 1.78, -0.55, 0.55, 'glass', 0.004)
    for s in (-1, 1): box('sw', -1.0, 0.15, 1.22, 1.72, s * 0.622 - 0.01, s * 0.622 + 0.01, 'glass', 0.004)
    box('belt', -1.66, 0.76, 1.1, 1.16, -0.67, 0.67, 'mab2', 0.01)
    box('shell', 1.6, 1.68, 0.5, 1.14, -0.4, 0.4, 'steel', 0.04); box('grille', 1.68, 1.69, 0.56, 1.08, -0.33, 0.33, 'iron', 0)
    for s in (-1, 1):
        sphere('lampA', 1.62, 1.08, s * 0.55, 0.11, 'steel', 20); c = cyl('lensA', 0, 0, 0, 0.095, 0.01, 'lampg', 24); c.rotation_euler = (0, math.pi / 2, 0); c.location = T(1.72, 1.08, s * 0.55)
    for (wx, wz) in ((1.15, 0.72), (1.15, -0.72), (-1.15, 0.72), (-1.15, -0.72)):
        wheel(wx, 0.42, wz, 0.42, 'steel', 0, 0.07); d = cyl('disc', 0, 0, 0, 0.3, 0.05, 'steel', 32); d.rotation_euler = (math.pi / 2, 0, 0); d.location = T(wx, 0.42, wz)
        f = cyl('fend', 0, 0, 0, 0.52, 0.26, blk, 32); f.rotation_euler = (math.pi / 2, 0, 0); f.location = T(wx, 0.42, wz); f.scale = (1, 1, 1)
        bpy.ops.object.modifier_add(type='BOOLEAN')  # cut the lower half off the fender drum
        cut = box('fcut', wx - 0.6, wx + 0.6, -0.3, 0.6, wz - 0.3, wz + 0.3, 'ink', 0); f.modifiers[-1].object = cut; cut.hide_render = True
        f.modifiers[-1].operation = 'DIFFERENCE'
    box('runb', -0.7, 0.7, 0.42, 0.47, -0.84, -0.62, blk, 0.01); box('runb2', -0.7, 0.7, 0.42, 0.47, 0.62, 0.84, blk, 0.01)
    torus('spare', -1.72, 0.85, 0, 0.36, 0.07, 'rubber', rot=(0, math.pi / 2, 0))
    box('bump', 1.75, 1.8, 0.36, 0.44, -0.75, 0.75, 'steel', 0.015)
    hold('box', x=[-1.8, 1.8], y=[0, 1.85], z=[-0.84, 0.84])

def showroom():
    """1927 dealer showroom, Art Deco: cream walls with teal pilasters, a big back window onto a sunny street, teal/cream
    checker floor, a round turntable with the new Model A, potted palms, a sign MODEL A - SAFETY GLASS 1927"""
    M['cream'] = plaster('creamw', (0.93, 0.88, 0.76), 0.8); M['tealw'] = M_('tealw', (0.1, 0.48, 0.5), 0.5); M['mab2'] = M_('mab2', (0.85, 0.7, 0.25), 0.3, 0.8)
    M['floorS'] = checker('floorS', (0.93, 0.9, 0.82), (0.2, 0.45, 0.47), 1.6, 0.15)
    box('floor', -5, 5, -0.02, 0, -4.2, 5, 'floorS', 0); box('ceil', -5, 5, 4.0, 4.05, -4.2, 5, 'cream', 0)
    box('bwl', -5, -3.4, 0, 4, -4.26, -4.2, 'cream', 0); box('bwr', 3.4, 5, 0, 4, -4.26, -4.2, 'cream', 0); box('bwt', -3.4, 3.4, 3.2, 4, -4.26, -4.2, 'cream', 0)
    box('bwb', -3.4, 3.4, 0, 0.5, -4.26, -4.2, 'cream', 0)
    for xx in (-3.4, -1.7, 0, 1.7, 3.4): box('wm', xx - 0.05, xx + 0.05, 0.5, 3.2, -4.24, -4.16, 'tealw', 0.006)
    box('wmh', -3.4, 3.4, 1.85, 1.92, -4.24, -4.16, 'tealw', 0.006)
    box('skyB', -12, 12, -2, 14, -14, -13.9, 'sky', 0)
    for x in (-6, -2, 2.5, 6.5): cyl('tr', x, 0, -9, 0.15, 2.5, 'wood2', 8); sphere('trc', x, 3.2, -9, 1.3, 'leaf', 16)
    box('road', -14, 14, -0.05, -0.02, -13, -4.3, 'pave', 0)
    box('lw', -5.06, -5, 0, 4, -4.2, 5, 'cream', 0); box('rw', 5, 5.06, 0, 4, -4.2, 5, 'cream', 0)
    for z in (-3.0, -0.5, 2.0):
        for x in (-4.95, 4.95): box('pil', x - 0.08, x + 0.08, 0, 4, z - 0.2, z + 0.2, 'tealw', 0.01)
    cyl('turn', 0, 0, -0.6, 2.4, 0.12, 'wood2', 64); torus('turnr', 0, 0.12, -0.6, 2.4, 0.03, 'brass')
    group_new(model_a, 0, 0.12, -0.6, -0.5)
    box('signb', -3.2, -1.2, 2.3, 2.9, -4.15, -4.1, 'tealw', 0.01)
    text('MODEL A', -2.2, 2.62, -4.09, 0.26, 'gold', rot=(math.pi / 2, 0, 0)); text('SAFETY GLASS  1927', -2.2, 2.4, -4.09, 0.12, 'white', rot=(math.pi / 2, 0, 0))
    for (x, z) in ((-3.8, -3.3), (3.8, -3.3), (3.9, 1.5)):
        cyl('pot', x, 0, z, 0.3, 0.55, 'pot', 24, r2=0.22)
        for k in range(8):
            lf = cyl('frond', 0, 0, 0, 0.12, 1.1, 'leaf', 4); lf.scale = (1, 0.18, 1); lf.rotation_euler = (math.radians(50), 0, k * 0.8); lf.location = T(x + 0.35 * math.cos(k * 0.8), 1.1, z + 0.35 * math.sin(k * 0.8))
    nishita(0.5, 35, 160)
    sun((-0.3, -0.6, 0.6), 3.5)
    area((3.8, 2.6, 1.8), (0.0, 0.9, -0.6), 3.5, 800, (1.0, 0.95, 0.86))   # key from the right, ~60 deg off the lens
    area((-1.0, 1.6, 3.5), (0.0, 1.0, -0.6), 3.0, 220, (0.95, 0.97, 1.0))
    area((0.0, 3.9, -0.6), (0.0, 0.0, -0.6), 5.0, 300, (1.0, 0.96, 0.9))

def modern_car():
    """a modern coral-red hatchback facing +z, built around the origin; its windshield is cracked in a spider web"""
    cm = M_('modc', (0.92, 0.25, 0.2), 0.18, 0.1)
    box('low', -0.88, 0.88, 0.3, 0.92, -2.0, 2.0, cm, 0.2)
    box('cab', -0.8, 0.8, 0.9, 1.42, -1.55, 0.1, 'darkg', 0.16)
    box('roof', -0.78, 0.78, 1.38, 1.46, -1.5, -0.05, cm, 0.06)
    box('dash', -0.75, 0.75, 0.9, 1.02, 0.1, 0.8, 'ink', 0.02)
    ws = box('ws', -0.76, 0.76, -0.006, 0.006, -0.47, 0.47, 'webglass', 0.0, rot=(0.0, 0, 0))
    ws.location = T(0, 1.17, 0.45); ws.rotation_euler = (-0.56, 0, 0)
    wb = box('wsback', -0.75, 0.75, -0.12, 0.12, -0.46, 0.46, 'darkg', 0.0); wb.location = T(0, 1.06, 0.38); wb.rotation_euler = (-0.56, 0, 0)
    for s in (-1, 1):
        box('side', s * 0.81 - 0.01, s * 0.81 + 0.01, 0.98, 1.36, -1.4, -0.05, 'darkg', 0.02)
        box('mirror', s * 0.95 - 0.08, s * 0.95 + 0.08, 0.95, 1.05, 0.05, 0.15, cm, 0.02)
        box('hl', s * 0.6 - 0.2, s * 0.6 + 0.2, 0.74, 0.82, 1.94, 2.01, 'hlw', 0.02)
        box('tl', s * 0.65 - 0.15, s * 0.65 + 0.15, 0.8, 0.9, -2.01, -1.95, 'redp', 0.02)
    box('grill', -0.45, 0.45, 0.45, 0.62, 1.96, 2.02, 'ink', 0.02); box('plate', -0.25, 0.25, 0.36, 0.46, 2.0, 2.03, 'white', 0.01)
    for (wx, wz) in ((0.82, 1.3), (-0.82, 1.3), (0.82, -1.3), (-0.82, -1.3)):
        t = torus('tire', 0, 0, 0, 0.26, 0.1, 'rubber'); t.rotation_euler = (0, 0, math.pi / 2); t.rotation_euler = (math.pi / 2, 0, math.pi / 2); t.location = T(wx, 0.34, wz)
        h = cyl('alloy', 0, 0, 0, 0.22, 0.16, 'steel', 24); h.rotation_euler = (0, math.pi / 2, 0); h.location = T(wx, 0.34, wz)
    hold('box', x=[-0.95, 0.95], y=[0, 1.46], z=[-2.0, 2.0])

def modern():
    """today, a bright parking street: asphalt with white bays, a pale blue-grey glass office front with an orange
    canopy, trees, the coral car with the cracked-but-holding windshield"""
    M['asph'] = M_('asph', (0.22, 0.23, 0.25), 0.75); M['darkg'] = M_('darkg', (0.07, 0.09, 0.12), 0.06, 0.3)
    M['webglass'] = cracked_glass('webglass', 14.0, 16.0, (0.9, 0.95, 1.0), line=0.02, center=(-0.3, 0.1, 0.0))
    M['hlw'] = M_('hlw', (1, 1, 1), 0.2, emit=(1.0, 0.98, 0.92), estr=3.0); M['gpanel'] = M_('gpanel', (0.62, 0.7, 0.78), 0.1, 0.4)
    M['orng'] = M_('orng', (1.0, 0.5, 0.12), 0.45); M['pavem'] = M_('pavem', (0.78, 0.77, 0.74), 0.7)
    box('road', -20, 20, -0.02, 0, -6, 14, 'asph', 0)
    for x in (-3.4, -1.15, 1.15, 3.4): box('line', x - 0.06, x + 0.06, 0, 0.004, -3.0, 2.6, 'white', 0)
    box('walk', -20, 20, 0, 0.15, -9, -6, 'pavem', 0)
    for k in range(-8, 9):
        x = k * 1.6; box('gp', x - 0.78, x + 0.78, 0.15, 6.0, -9.3, -9.2, 'gpanel', 0.004); box('mull', x + 0.78, x + 0.82, 0.15, 6.0, -9.2, -9.15, 'steel', 0.004)
    box('canopy', -6, 6, 3.0, 3.12, -9.2, -7.4, 'orng', 0.02); box('fac2', -20, 20, 6.0, 14, -9.4, -9.2, 'gpanel', 0)
    for x in (-7, -3.2, 4.5, 8): cyl('tr', x, 0.15, -6.8, 0.13, 2.8, 'wood2', 10); sphere('trc', x, 3.6, -6.8, 1.3, 'leaf', 16)
    group_new(modern_car, 0, 0, 0, 0.0)
    nishita(0.6, 45, 230)
    sun((0.5, -0.75, -0.4), 4.0)
    area((3.5, 2.5, 1.0), (0.0, 1.0, 0.0), 3.0, 400, (1.0, 0.96, 0.9))

def add_base():
    M.update({'tealp': M_('tealp', (0.12, 0.55, 0.58), 0.45), 'yellowp': M_('yellowp', (1.0, 0.8, 0.18), 0.45), 'redp': M_('redp', (0.85, 0.14, 0.12), 0.45),
              'cobaltp': M_('cobaltp', (0.12, 0.25, 0.75), 0.45), 'spokeW': M_('spokeW', (0.95, 0.82, 0.5), 0.4), 'leather': M_('leather', (0.45, 0.18, 0.1), 0.45),
              'wood2': wood('wood2', (0.5, 0.33, 0.18), 0.45), 'lampg': M_('lampg', (1, 1, 0.95), 0.1, emit=(1.0, 0.97, 0.88), estr=1.5),
              'maskc': M_('maskc0', (0.46, 0.5, 0.42), 0.75), 'olive': M_('olive0', (0.36, 0.4, 0.25), 0.5, 0.2), 'corkm': M_('corkm0', (0.66, 0.48, 0.3), 0.8),
              'pave': M_('pave0', (0.8, 0.77, 0.7), 0.75), 'mab2': M_('mab20', (0.85, 0.7, 0.25), 0.3, 0.8)})

SETS = dict(lab=lab, street=street, depot=depot, showroom=showroom, modern=modern)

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
            reset(8, 10); build(loc, ('crash',) if loc == 'street' else ())
        json.dump({'holdouts': HOLD, 'cams': CAMS}, open(a[1], 'w'), indent=1); print('holdouts', {k: len(v) for k, v in HOLD.items()})
    else:
        pid, out = a[0], a[1]; scale = int(a[2]) if len(a) > 2 else 100; samples = int(a[3]) if len(a) > 3 else 64
        c = CAMS[pid]; sc = reset(samples, scale); build(c['loc'], c.get('flags', ())); camera(c)
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('done', out)
