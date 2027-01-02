# WQ02 "What if you fell into the Mariana Trench?" - Blender Cycles background plates (owner 12-31 rule D6: places in Blender with
# Poly Haven / ambientCG HDRIs + materials, deep saturated colours). No floor contact in this episode (the hero is
# falling the whole time), so plates need no holdouts: the character layer has its own camera.
# usage: python3 plates.py <plate id> <out.png> [scale%] [samples]
import bpy, math, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
import polyhaven as PH

def reset(samples, scale, expo=-0.6):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4; sc.cycles.transparent_max_bounces = 24
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1440, 2560, scale
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = expo
    sc.render.image_settings.file_format = 'PNG'
    return sc

def node(nt, kind, **inp):
    n = nt.nodes.new(kind)
    for k, v in inp.items(): n.inputs[k].default_value = v
    return n

def ramp(nt, stops):
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    while len(el) < len(stops): el.new(0.5)
    for e, (p, c) in zip(el, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
    return cr

def camera(pos, look, lens=24):
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; cd.sensor_fit = 'VERTICAL'
    c = bpy.data.objects.new('cam', cd); bpy.context.collection.objects.link(c); c.location = pos
    d = Vector(look) - Vector(pos); c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = c
    return c

def sun(direction, energy, color=(1, 1, 1), angle=0.02):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = energy; l.color = color; l.angle = angle
    o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o)
    o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler(); return o

def world_color(col, strength=1.0, stars=False):
    w = bpy.context.scene.world = bpy.data.worlds.new('w'); w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    bg.inputs['Strength'].default_value = strength
    if not stars: bg.inputs['Color'].default_value = (*col, 1); return w
    # star field: tiny Voronoi points + a faint coloured nebula
    tc = nt.nodes.new('ShaderNodeTexCoord'); vo = node(nt, 'ShaderNodeTexVoronoi', Scale=420.0); vo.feature = 'F1'
    nt.links.new(tc.outputs['Generated'], vo.inputs['Vector'])
    st = ramp(nt, [(0.0, (6, 6, 7)), (0.035, (0, 0, 0))]); nt.links.new(vo.outputs['Distance'], st.inputs['Fac'])
    vr = node(nt, 'ShaderNodeTexNoise', Scale=60.0); nt.links.new(tc.outputs['Generated'], vr.inputs['Vector'])
    gate = ramp(nt, [(0.55, (0, 0, 0)), (0.7, (1, 1, 1))]); nt.links.new(vr.outputs['Fac'], gate.inputs['Fac'])
    m1 = nt.nodes.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.blend_type = 'MULTIPLY'; m1.inputs['Factor'].default_value = 1
    nt.links.new(st.outputs['Color'], m1.inputs[6]); nt.links.new(gate.outputs['Color'], m1.inputs[7])
    nz = node(nt, 'ShaderNodeTexNoise', Scale=2.2, Detail=6.0); nt.links.new(tc.outputs['Generated'], nz.inputs['Vector'])
    neb = ramp(nt, [(0.35, (0.0, 0.0, 0.004)), (0.6, (0.05, 0.01, 0.09)), (0.8, (0.01, 0.05, 0.12))]); nt.links.new(nz.outputs['Fac'], neb.inputs['Fac'])
    add = nt.nodes.new('ShaderNodeMix'); add.data_type = 'RGBA'; add.blend_type = 'ADD'; add.inputs['Factor'].default_value = 1
    nt.links.new(neb.outputs['Color'], add.inputs[6]); nt.links.new(m1.outputs[2], add.inputs[7]); nt.links.new(add.outputs[2], bg.inputs['Color'])
    return w

def tint_world(rgb):
    """multiply a Poly Haven HDRI world by a colour (Jupiter's air is ochre / rust, not Earth-blue)"""
    w = bpy.context.scene.world; nt = w.node_tree; bg = nt.nodes['Background']; env = [n for n in nt.nodes if n.type == 'TEX_ENVIRONMENT'][0]
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
    mx.inputs[7].default_value = (*rgb, 1); nt.links.new(env.outputs['Color'], mx.inputs[6]); nt.links.new(mx.outputs[2], bg.inputs['Color'])

def jupiter_mat(spot=Vector((0.55, -0.62, -0.56)), scale=1.0):
    """banded gas-giant: Wave bands along Z, warped by noise, cream/ochre/rust/brown + a Great Red Spot"""
    m = bpy.data.materials.new('jup'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    b.inputs['Roughness'].default_value = 0.9
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = node(nt, 'ShaderNodeTexNoise', Scale=0.05 * scale, Detail=10.0, Roughness=0.62); L.new(tc.outputs['Object'], nz.inputs['Vector'])
    wv = node(nt, 'ShaderNodeTexWave', Scale=0.03, Distortion=9.0, Detail=6.0); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'
    mixv = nt.nodes.new('ShaderNodeMix'); mixv.data_type = 'VECTOR'; mixv.inputs['Factor'].default_value = 0.12
    L.new(tc.outputs['Object'], mixv.inputs[4]); L.new(nz.outputs['Color'], mixv.inputs[5]); L.new(mixv.outputs[1], wv.inputs['Vector'])
    bands = ramp(nt, [(0.0, (0.62, 0.25, 0.07)), (0.22, (0.95, 0.80, 0.55)), (0.42, (0.48, 0.16, 0.05)), (0.6, (0.98, 0.9, 0.72)),
                      (0.78, (0.72, 0.32, 0.09)), (1.0, (0.30, 0.11, 0.04))])
    L.new(wv.outputs['Fac'], bands.inputs['Fac'])
    # Great Red Spot: distance from a point on the unit sphere, swirled by noise
    obj_n = nt.nodes.new('ShaderNodeVectorMath'); obj_n.operation = 'NORMALIZE'; L.new(tc.outputs['Object'], obj_n.inputs[0])
    dist = nt.nodes.new('ShaderNodeVectorMath'); dist.operation = 'DISTANCE'; dist.inputs[1].default_value = spot.normalized()
    L.new(obj_n.outputs['Vector'], dist.inputs[0])
    sw = node(nt, 'ShaderNodeTexNoise', Scale=0.25, Detail=4.0); L.new(tc.outputs['Object'], sw.inputs['Vector'])
    dm = nt.nodes.new('ShaderNodeMath'); dm.operation = 'MULTIPLY_ADD'; dm.inputs[1].default_value = 0.05
    L.new(sw.outputs['Fac'], dm.inputs[0]); L.new(dist.outputs['Value'], dm.inputs[2])
    sp = ramp(nt, [(0.0, (0.62, 0.10, 0.04, 1)), (0.09, (0.78, 0.22, 0.07, 1)), (0.13, (0.95, 0.85, 0.7, 1)), (0.16, (0, 0, 0, 0))])
    L.new(dm.outputs['Value'], sp.inputs['Fac'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(sp.outputs['Alpha'], mx.inputs['Factor'])
    L.new(bands.outputs['Color'], mx.inputs[6]); L.new(sp.outputs['Color'], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    bp = node(nt, 'ShaderNodeBump', Strength=0.15); L.new(wv.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def sphere(r, loc=(0, 0, 0), seg=128):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc); o = bpy.context.object
    bpy.ops.object.shade_smooth(); return o

def atmo_shell(o_r, loc, col=(0.9, 0.75, 0.55), strength=3.0):
    s = sphere(o_r * 1.025, loc, 96); m = bpy.data.materials.new('atmo'); m.use_nodes = True; nt = m.node_tree; L = nt.links
    out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    lw = node(nt, 'ShaderNodeLayerWeight', Blend=0.35); em = node(nt, 'ShaderNodeEmission', Color=(*col, 1), Strength=strength); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    p = nt.nodes.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 2.2; L.new(lw.outputs['Facing'], p.inputs[0])
    mx = nt.nodes.new('ShaderNodeMixShader'); L.new(p.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    m.blend_method = 'BLEND'; s.data.materials.append(m); return s

def cloud_mat(name, c_lo, c_hi, scale, cover=0.45, soft=0.22, emit=0.0, stretch=(1, 1, 1), seed=0.0):
    """a cloud deck: noise -> alpha (cover = how much sky shows), lit, slightly self-lit so it never goes grey"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale * stretch[0], scale * stretch[1], scale * stretch[2])
    mp.inputs['Location'].default_value = (seed, seed * 0.7, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = node(nt, 'ShaderNodeTexNoise', Scale=1.0, Detail=12.0, Roughness=0.6, Distortion=0.6); L.new(mp.outputs['Vector'], nz.inputs['Vector'])
    a = ramp(nt, [(cover, (0, 0, 0)), (cover + soft, (1, 1, 1))]); L.new(nz.outputs['Fac'], a.inputs['Fac']); L.new(a.outputs['Color'], b.inputs['Alpha'])
    c = ramp(nt, [(cover, c_lo), (min(1, cover + soft * 2.2), c_hi)]); L.new(nz.outputs['Fac'], c.inputs['Fac']); L.new(c.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 1.0
    if emit: L.new(c.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    bp = node(nt, 'ShaderNodeBump', Strength=0.6); L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    m.blend_method = 'BLEND'; return m

def plane(size, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc, rotation=rot); o = bpy.context.object; o.data.materials.append(mat); return o

def swirl_mat(name, cols, scale=0.02, twist=0.08, emit=0.25):
    """a storm seen from above: coordinates rotated by an angle that grows toward the eye (Vector Rotate), then bands"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(tc.outputs['Object'], ln.inputs[0])
    ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'MULTIPLY'; ang.inputs[1].default_value = -twist; L.new(ln.outputs['Value'], ang.inputs[0])
    # ang = 6 * exp(-r * twist): strong twist in the eye, gentle outside
    ex = nt.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; L.new(ang.outputs[0], ex.inputs[0])
    k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 7.0; L.new(ex.outputs[0], k.inputs[0])
    vr = nt.nodes.new('ShaderNodeVectorRotate'); vr.rotation_type = 'Z_AXIS'; L.new(tc.outputs['Object'], vr.inputs['Vector']); L.new(k.outputs[0], vr.inputs['Angle'])
    sc = node(nt, 'ShaderNodeMapping'); sc.inputs['Scale'].default_value = (scale, scale * 3.5, scale); L.new(vr.outputs['Vector'], sc.inputs['Vector'])
    nz = node(nt, 'ShaderNodeTexNoise', Scale=6.0, Detail=12.0, Roughness=0.6, Distortion=1.2); L.new(sc.outputs['Vector'], nz.inputs['Vector'])
    c = ramp(nt, cols); L.new(nz.outputs['Fac'], c.inputs['Fac']); L.new(c.outputs['Color'], b.inputs['Base Color'])
    L.new(c.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit; b.inputs['Roughness'].default_value = 0.95
    bp = node(nt, 'ShaderNodeBump', Strength=0.5); L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


import ambientcg as ACG

def dots_mat(name, col, scale, size=0.03, strength=6.0, seed=0.0):
    """transparent plane with glowing specks (marine snow / bioluminescence)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; L = nt.links; out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = node(nt, 'ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed, seed * 1.3, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    vo = node(nt, 'ShaderNodeTexVoronoi', Scale=scale); vo.feature = 'F1'; L.new(mp.outputs['Vector'], vo.inputs['Vector'])
    st = ramp(nt, [(0.0, (1, 1, 1)), (size, (0, 0, 0))]); L.new(vo.outputs['Distance'], st.inputs['Fac'])
    # random subset only
    gate = ramp(nt, [(0.6, (0, 0, 0)), (0.62, (1, 1, 1))]); L.new(vo.outputs['Color'], gate.inputs['Fac'])
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(st.outputs['Color'], mu.inputs[0]); L.new(gate.outputs['Color'], mu.inputs[1])
    em = node(nt, 'ShaderNodeEmission', Color=(*col, 1), Strength=strength); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader'); L.new(mu.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    m.blend_method = 'BLEND'; return m

def grad_world(top, bottom, strength=1.0):
    """underwater 'sky': bright toward the surface (+Z), deep toward the bottom"""
    w = bpy.context.scene.world = bpy.data.worlds.new('w'); w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; L = nt.links
    bg.inputs['Strength'].default_value = strength
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sep.inputs[0])
    c = ramp(nt, [(0.0, bottom), (0.5, tuple(0.5 * (a + b) for a, b in zip(top, bottom))), (1.0, top)])
    # Generated for world = view direction; map z from -1..1
    mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = -1.0; L.new(sep.outputs['Z'], mp.inputs['Value'])
    tcw = nt.nodes['Texture Coordinate'] if 'Texture Coordinate' in nt.nodes else tc
    # use normalized view vector
    L.remove(sep.inputs[0].links[0]); L.new(tc.outputs['Window'] if False else tc.outputs['Generated'], sep.inputs[0])
    L.new(mp.outputs[0], c.inputs['Fac']); L.new(c.outputs['Color'], bg.inputs['Color']); return w

def water_surface(z, col=(0.5, 0.9, 1.0), strength=3.0):
    m = bpy.data.materials.new('surf'); m.use_nodes = True; nt = m.node_tree; L = nt.links; out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    tc = nt.nodes.new('ShaderNodeTexCoord'); vo = node(nt, 'ShaderNodeTexVoronoi', Scale=1.1); vo.feature = 'DISTANCE_TO_EDGE'
    nz = node(nt, 'ShaderNodeTexNoise', Scale=0.2, Detail=4.0); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'VECTOR'; mx.inputs['Factor'].default_value = 0.35
    L.new(tc.outputs['Object'], mx.inputs[4]); L.new(nz.outputs['Color'], mx.inputs[5]); L.new(mx.outputs[1], vo.inputs['Vector'])
    c = ramp(nt, [(0.0, (0.9, 1.0, 1.0)), (0.05, (0.2, 0.65, 0.95)), (0.25, (0.02, 0.25, 0.6))]); L.new(vo.outputs['Distance'], c.inputs['Fac'])
    em = node(nt, 'ShaderNodeEmission', Strength=strength); L.new(c.outputs['Color'], em.inputs['Color']); L.new(em.outputs[0], out.inputs['Surface'])
    return plane(3000, (0, 0, z), m)

def shaft_mat(name, col, strength=1.2):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; L = nt.links; out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['UV'], sep.inputs[0])
    gx = ramp(nt, [(0.0, (0, 0, 0)), (0.5, (1, 1, 1)), (1.0, (0, 0, 0))]); L.new(sep.outputs['X'], gx.inputs['Fac'])
    gy = ramp(nt, [(0.0, (0, 0, 0)), (1.0, (1, 1, 1))]); L.new(sep.outputs['Y'], gy.inputs['Fac'])
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(gx.outputs['Color'], mu.inputs[0]); L.new(gy.outputs['Color'], mu.inputs[1])
    mu2 = nt.nodes.new('ShaderNodeMath'); mu2.operation = 'MULTIPLY'; mu2.inputs[1].default_value = 0.5; L.new(mu.outputs[0], mu2.inputs[0])
    em = node(nt, 'ShaderNodeEmission', Color=(*col, 1), Strength=strength); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader'); L.new(mu2.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    m.blend_method = 'BLEND'; return m

def shafts(n, zt, zb, spread, col, strength, seed=1):
    import random; r = random.Random(seed); mt = shaft_mat('shaft', col, strength)
    for i in range(n):
        x = r.uniform(-spread, spread); y = r.uniform(5, 60); h = zt - zb
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, (zt + zb) / 2)); o = bpy.context.object
        o.scale = (r.uniform(1.5, 5), h, 1); o.rotation_euler = (math.radians(90), r.uniform(-0.25, 0.25), r.uniform(-0.3, 0.3)); o.data.materials.append(mt)

def rock(aid, scale, tint=None, fallback=(0.2, 0.2, 0.22)):
    m = None
    try: m = ACG.pbr_material(aid, scale, tint=tint)
    except Exception as e: print('ACG fail', e)
    if not m:
        m = bpy.data.materials.new('rockf'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*fallback, 1)
    return m

def wall(x, mat, yaw):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160, y_subdivisions=160, size=400, location=(x, 100, -60)); o = bpy.context.object
    o.rotation_euler = (math.radians(90), 0, math.radians(yaw)); o.data.materials.append(mat)
    tx = bpy.data.textures.new('d', 'CLOUDS'); tx.noise_scale = 18; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = 14
    bpy.ops.object.shade_smooth(); return o

def spot(loc, target, energy, col, size=0.8):
    l = bpy.data.lights.new('sp', 'SPOT'); l.energy = energy; l.color = col; l.spot_size = size; l.spot_blend = 0.6
    o = bpy.data.objects.new('sp', l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def anglerfish(loc, s=6.0):
    x, y, z = loc
    bm = bpy.data.materials.new('fish'); bm.use_nodes = True; b = bm.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.09, 0.05, 0.05, 1); b.inputs['Roughness'].default_value = 0.35; b.inputs['Coat Weight'].default_value = 0.6
    body = sphere(s, (x, y, z), 64); body.scale = (1.0, 0.85, 0.8); body.data.materials.append(bm)
    # open mouth: a dark disc + teeth
    mm = bpy.data.materials.new('mouth'); mm.use_nodes = True; mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.01, 0.0, 0.0, 1)
    mo = sphere(s * 0.62, (x, y - s * 0.55, z - s * 0.12), 48); mo.scale = (1.0, 0.5, 0.55); mo.data.materials.append(mm)
    tm = bpy.data.materials.new('teeth'); tm.use_nodes = True; tb = tm.node_tree.nodes['Principled BSDF']; tb.inputs['Base Color'].default_value = (0.9, 0.88, 0.8, 1); tb.inputs['Roughness'].default_value = 0.2
    for i in range(11):
        a = math.radians(-70 + i * 14)
        for up in (1, -1):
            bpy.ops.mesh.primitive_cone_add(radius1=s * 0.05, depth=s * 0.28, location=(x + math.sin(a) * s * 0.55, y - s * 0.78, z - s * 0.12 + up * s * 0.27))
            t = bpy.context.object; t.rotation_euler = (math.radians(0 if up < 0 else 180), 0, 0); t.data.materials.append(tm)
    # eyes
    em = bpy.data.materials.new('eye'); em.use_nodes = True; eb = em.node_tree.nodes['Principled BSDF']; eb.inputs['Base Color'].default_value = (0.6, 0.7, 0.75, 1); eb.inputs['Roughness'].default_value = 0.05
    for sx in (-1, 1): e = sphere(s * 0.12, (x + sx * s * 0.42, y - s * 0.55, z + s * 0.45), 24); e.data.materials.append(em)
    # lure: a curved stalk + glowing bulb
    curve = bpy.data.curves.new('st', 'CURVE'); curve.dimensions = '3D'; curve.bevel_depth = s * 0.03
    sp = curve.splines.new('BEZIER'); sp.bezier_points.add(2)
    for p, c in zip(sp.bezier_points, [(x, y - s * 0.2, z + s * 0.75), (x, y - s * 0.8, z + s * 1.6), (x, y - s * 1.6, z + s * 1.1)]):
        p.co = c; p.handle_left_type = p.handle_right_type = 'AUTO'
    co = bpy.data.objects.new('st', curve); bpy.context.collection.objects.link(co); co.data.materials.append(bm)
    gm = bpy.data.materials.new('lure'); gm.use_nodes = True; nt = gm.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
    g = node(nt, 'ShaderNodeEmission', Color=(0.5, 1.0, 0.95, 1), Strength=60.0); nt.links.new(g.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    bl = sphere(s * 0.13, (x, y - s * 1.6, z + s * 1.02), 32); bl.data.materials.append(gm)
    l = bpy.data.lights.new('lure', 'POINT'); l.energy = 9000 * s / 6; l.color = (0.5, 1.0, 0.95); l.shadow_soft_size = 0.4
    o = bpy.data.objects.new('lure', l); bpy.context.collection.objects.link(o); o.location = (x, y - s * 1.9, z + s * 1.0)

def build(pid):
    if pid == 'T1':
        # SUNLIT SEA just under the surface: bright caustic surface above, god rays, turquoise
        grad_world((0.2, 0.75, 1.0), (0.0, 0.1, 0.35), 1.0)
        water_surface(40, strength=1.6)
        shafts(14, 40, -60, 70, (0.7, 0.95, 1.0), 1.6, 3)
        plane(1500, (0, 0, -20), dots_mat('snow', (0.8, 0.95, 1.0), 0.6, 0.02, 2.0, 1.0), (math.radians(90), 0, 0)).location = (0, 30, 0)
        camera((0, -20, -6), (0, 40, 8), 22)
    elif pid == 'T2':
        # TWILIGHT ZONE 200 m: dim blue, last light above, marine snow
        grad_world((0.03, 0.25, 0.55), (0.0, 0.01, 0.05), 1.0)
        shafts(8, 40, -80, 60, (0.3, 0.6, 1.0), 0.5, 7)
        for k, y in enumerate((20, 45, 80)):
            plane(900, (0, y, 0), dots_mat(f's{k}', (0.6, 0.8, 1.0), 0.5 + k * 0.3, 0.02, 1.5, k * 3.1), (math.radians(90), 0, 0))
        camera((0, -20, 0), (0, 40, 10), 22)
    elif pid == 'T3':
        # MIDNIGHT ZONE 1 km: black, only bioluminescent sparks (cyan, blue, a few pink)
        world_color((0.0, 0.004, 0.015), 1.0)
        for k, (y, col, sc) in enumerate([(15, (0.2, 0.9, 1.0), 0.6), (35, (0.3, 0.5, 1.0), 0.45), (60, (1.0, 0.35, 0.8), 0.3), (90, (0.2, 1.0, 0.7), 0.5)]):
            plane(900, (0, y, 0), dots_mat(f'b{k}', col, sc * 0.6, 0.07, 14.0, k * 2.7), (math.radians(90), 0, 0))
        camera((0, -20, 0), (0, 40, -4), 22)
    elif pid == 'T4':
        # ANGLERFISH: looming out of the black, lit only by its lure
        world_color((0.0, 0.004, 0.012), 1.0)
        anglerfish((4, 30, -2), 7.0)
        plane(900, (0, 60, 0), dots_mat('b', (0.2, 0.9, 1.0), 0.4, 0.03, 7.0, 4.2), (math.radians(90), 0, 0))
        spot((-10, -5, 15), (4, 30, -2), 40000, (0.3, 0.5, 1.0), 0.5); spot((25, 40, 10), (4, 30, -2), 30000, (0.2, 0.9, 1.0), 0.5)
        camera((0, -12, 2), (3, 30, 2), 24)
    elif pid == 'T5':
        # ABYSS 4 km: cold, near freezing, trench walls of wet rock in icy blue light
        world_color((0.0, 0.03, 0.08), 1.0)
        m = rock('Rock064', 0.06, tint=(0.55, 0.7, 0.9))
        wall(-45, m, 75); wall(45, m, -75)
        spot((0, -10, 30), (0, 80, -60), 4e6, (0.5, 0.8, 1.0), 1.2)
        spot((-20, 40, 40), (-40, 120, -80), 3e6, (0.3, 0.6, 1.0), 0.9); spot((20, 40, 40), (40, 120, -80), 3e6, (0.2, 0.5, 1.0), 0.9)
        plane(900, (0, 30, 0), dots_mat('s', (0.7, 0.9, 1.0), 0.5, 0.02, 1.2, 9.0), (math.radians(90), 0, 0))
        camera((0, -20, 0), (0, 60, -40), 22)
    elif pid == 'T6':
        # THE BOTTOM, ~11 km: pale sediment floor in a headlamp pool, black all around, crushing
        world_color((0.0, 0.006, 0.02), 1.0)
        m = PH.pbr_material('aerial_sand', scale=0.08) or rock('Ground068', 0.1)
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=200, y_subdivisions=200, size=300, location=(0, 60, -20)); fl = bpy.context.object; fl.data.materials.append(m)
        tx = bpy.data.textures.new('d', 'CLOUDS'); tx.noise_scale = 10; d = fl.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = 3; bpy.ops.object.shade_smooth()
        spot((0, 0, 12), (0, 30, -20), 1.2e5, (0.75, 0.9, 1.0), 0.9)
        spot((20, 60, 30), (0, 90, -20), 8e4, (0.3, 0.55, 1.0), 0.7)
        plane(900, (0, 25, 0), dots_mat('s', (0.7, 0.9, 1.0), 0.5, 0.02, 1.0, 5.0), (math.radians(90), 0, 0))
        camera((0, -10, -6), (0, 40, -20), 22)
    elif pid == 'T7':
        # EVEREST IN THE TRENCH: the mountain underwater, the surface far above its snowy peak
        grad_world((0.05, 0.45, 0.85), (0.0, 0.02, 0.08), 1.1)
        water_surface(70, strength=1.4)
        shafts(10, 70, -40, 90, (0.5, 0.85, 1.0), 0.8, 11)
        m = rock('Rock063', 0.02, tint=(0.45, 0.55, 0.75))
        bpy.ops.mesh.primitive_cone_add(vertices=256, radius1=140, depth=150, location=(0, 180, -100)); mt = bpy.context.object
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=40); bpy.ops.object.mode_set(mode='OBJECT')
        tx = bpy.data.textures.new('d', 'CLOUDS'); tx.noise_scale = 25; tx.noise_depth = 4; d = mt.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = 22
        mt.data.materials.append(m); bpy.ops.object.shade_smooth()
        sun((0.3, 0.5, -1.0), 4.0, (0.7, 0.9, 1.0), 0.1)
        camera((0, -60, 20), (0, 180, -10), 20)

if __name__ == '__main__':
    pid, out = sys.argv[1], sys.argv[2]; scale = int(sys.argv[3]) if len(sys.argv) > 3 else 60; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 16
    expo = {'T1': -0.6, 'T2': -0.2, 'T3': 0.0, 'T4': 0.0, 'T5': -0.2, 'T6': -0.2, 'T7': -0.4}.get(pid, -0.4)
    sc = reset(spp, scale, expo); build(pid); sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
