# WQ01 "What if you fell into Jupiter?" - Blender Cycles background plates (owner 12-31 rule D6: places in Blender with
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

def build(pid):
    if pid in ('J1', 'J7'):
        # SPACE: Jupiter fills the frame below, the Sun from the left, a starfield + faint nebula
        world_color(None, 1.0, stars=True)
        jp = sphere(60); jp.data.materials.append(jupiter_mat()); jp.rotation_euler = (0.12, 0.0, 0.5)
        atmo_shell(60, (0, 0, 0), (1.0, 0.78, 0.5), 2.2)
        sun((1.0, 0.55, -0.35), 5.5, (1.0, 0.95, 0.88))
        # a few far moons for scale (Io = yellow, Europa = white)
        for (p, r, c) in (((-70, 160, 40), 1.6, (0.95, 0.8, 0.25)), ((90, 260, 70), 1.4, (0.85, 0.85, 0.82))):
            mo = sphere(r, p, 48); mm = bpy.data.materials.new('moon'); mm.use_nodes = True; mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1); mo.data.materials.append(mm)
        if pid == 'J1': camera((0, -98, 52), (0, -10, 30), 26)        # close: the cloud tops fill the lower 2/3, curved limb above
        else: camera((0, -260, 70), (0, 0, 8), 30)                   # wide: the whole planet, tiny in the dark
    elif pid == 'J2':
        # CLOUD TOPS: frozen ammonia decks seen from just above, ochre sky (Poly Haven HDRI, tinted)
        PH.hdri_world('industrial_sunset_puresky', 0.9) or world_color((0.8, 0.5, 0.25), 0.8); tint_world((1.0, 0.72, 0.42))
        sun((0.6, 0.5, -0.45), 3.2, (1.0, 0.86, 0.66), 0.05)
        for k, (z, cov, lo, hi, sc) in enumerate([(-6, 0.5, (0.9, 0.86, 0.8), (1.0, 0.99, 0.97), 0.05), (-18, 0.42, (0.85, 0.66, 0.42), (1.0, 0.92, 0.78), 0.03),
                                                  (-40, 0.36, (0.75, 0.45, 0.2), (0.98, 0.78, 0.5), 0.018), (-80, 0.2, (0.55, 0.25, 0.08), (0.9, 0.55, 0.25), 0.01)]):
            plane(3000, (0, 0, z), cloud_mat(f'c{k}', lo, hi, sc, cov, 0.2, 0.18, (1, 2.6, 1), k * 13.1))
        plane(6000, (0, 0, -140), cloud_mat('deep', (0.45, 0.2, 0.06), (0.75, 0.4, 0.15), 0.006, 0.0, 0.3, 0.25))
        camera((0, -30, 14), (0, 40, -40), 22)
    elif pid == 'J3':
        # THE STORM: a Great-Red-Spot-like vortex below, wind streaks across it
        PH.hdri_world('industrial_sunset_puresky', 0.7) or world_color((0.8, 0.5, 0.25), 0.7); tint_world((1.0, 0.6, 0.35))
        sun((-0.5, 0.4, -0.6), 3.0, (1.0, 0.85, 0.65), 0.05)
        plane(4000, (0, 0, -60), swirl_mat('storm', [(0.2, (0.45, 0.06, 0.03)), (0.42, (0.85, 0.22, 0.06)), (0.58, (0.98, 0.6, 0.3)), (0.75, (1.0, 0.92, 0.8)), (0.9, (0.65, 0.3, 0.12))], 0.02, 0.012, 0.3))
        for k, (z, cov, sc) in enumerate([(-8, 0.55, 0.04), (-26, 0.5, 0.025)]):
            plane(3000, (0, 0, z), cloud_mat(f'w{k}', (0.95, 0.8, 0.62), (1.0, 0.97, 0.92), sc, cov, 0.18, 0.2, (1, 7, 1), 3.3 + k))
        camera((-10, -70, 40), (10, 20, -60), 22)
    elif pid == 'J4':
        # DEEP: thick rust haze, glow from below, the light from above fading
        world_color((0.12, 0.03, 0.01), 1.0)
        sun((0.2, 0.3, -1.0), 0.9, (1.0, 0.55, 0.3), 0.2)
        for k, (z, cov, lo, hi, sc, em) in enumerate([(-5, 0.52, (0.22, 0.04, 0.01), (0.6, 0.18, 0.05), 0.04, 0.12), (-20, 0.45, (0.3, 0.06, 0.01), (0.8, 0.3, 0.07), 0.025, 0.25),
                                                     (-50, 0.38, (0.55, 0.15, 0.03), (1.0, 0.5, 0.12), 0.015, 0.6)]):
            plane(3000, (0, 0, z), cloud_mat(f'h{k}', lo, hi, sc, cov, 0.25, em, (1, 1.8, 1), k * 7.7))
        g = plane(6000, (0, 0, -120), cloud_mat('glow', (0.9, 0.35, 0.05), (1.0, 0.7, 0.25), 0.006, 0.0, 0.4, 2.0))
        camera((0, -20, 10), (0, 30, -45), 22)
    elif pid == 'J5':
        # LIQUID METAL: an ocean of metallic hydrogen, silver-blue, glowing hot from below
        PH.hdri_world('belfast_sunset_puresky', 0.6) or world_color((0.3, 0.2, 0.2), 0.6); tint_world((0.75, 0.55, 0.9))
        m = bpy.data.materials.new('metal'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
        b.inputs['Base Color'].default_value = (0.78, 0.82, 0.95, 1); b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.06
        tc = nt.nodes.new('ShaderNodeTexCoord'); wv = node(nt, 'ShaderNodeTexWave', Scale=0.06, Distortion=9.0, Detail=8.0); L.new(tc.outputs['Object'], wv.inputs['Vector'])
        nz = node(nt, 'ShaderNodeTexNoise', Scale=0.25, Detail=10.0); L.new(tc.outputs['Object'], nz.inputs['Vector'])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; L.new(wv.outputs['Fac'], ad.inputs[0]); L.new(nz.outputs['Fac'], ad.inputs[1])
        bp = node(nt, 'ShaderNodeBump', Strength=0.55, Distance=0.6); L.new(ad.outputs[0], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
        gl = ramp(nt, [(0.55, (0, 0, 0)), (0.85, (0.2, 0.6, 1.0))]); L.new(nz.outputs['Fac'], gl.inputs['Fac']); L.new(gl.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 2.2
        plane(5000, (0, 0, 0), m)
        for k, (z, sc) in enumerate([(26, 0.03), (55, 0.015)]):
            plane(4000, (0, 0, z), cloud_mat(f'm{k}', (0.6, 0.18, 0.1), (1.0, 0.6, 0.3), sc, 0.5, 0.25, 1.6, (1, 2, 1), k * 5.0))
        sun((-0.3, 0.8, -0.25), 2.5, (1.0, 0.6, 0.45), 0.1)
        camera((0, -12, 6), (0, 40, -2), 22)
    elif pid == 'J6':
        # HOTTER THAN THE SUN'S SURFACE: a blinding, boiling glow
        world_color((0.3, 0.06, 0.01), 1.0)
        m = bpy.data.materials.new('core'); m.use_nodes = True; nt = m.node_tree; L = nt.links; out = nt.nodes['Material Output']; nt.nodes.remove(nt.nodes['Principled BSDF'])
        tc = nt.nodes.new('ShaderNodeTexCoord'); vo = node(nt, 'ShaderNodeTexVoronoi', Scale=0.18); L.new(tc.outputs['Object'], vo.inputs['Vector'])
        nz = node(nt, 'ShaderNodeTexNoise', Scale=0.08, Detail=10.0, Distortion=2.0); L.new(tc.outputs['Object'], nz.inputs['Vector'])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 0.6; L.new(vo.outputs['Distance'], ad.inputs[0]); L.new(nz.outputs['Fac'], ad.inputs[2])
        c = ramp(nt, [(0.35, (0.6, 0.05, 0.0)), (0.6, (1.0, 0.35, 0.02)), (0.8, (1.0, 0.75, 0.25)), (1.0, (1.0, 0.97, 0.85))]); L.new(ad.outputs[0], c.inputs['Fac'])
        em = node(nt, 'ShaderNodeEmission', Strength=2.2); L.new(c.outputs['Color'], em.inputs['Color']); L.new(em.outputs[0], out.inputs['Surface'])
        plane(5000, (0, 0, 0), m)
        plane(4000, (0, 0, 18), cloud_mat('heat', (0.5, 0.08, 0.0), (1.0, 0.5, 0.1), 0.03, 0.45, 0.3, 1.2, (1, 1.5, 1), 2.0))
        camera((0, -16, 34), (0, 30, 0), 22)

if __name__ == '__main__':
    pid, out = sys.argv[1], sys.argv[2]; scale = int(sys.argv[3]) if len(sys.argv) > 3 else 60; spp = int(sys.argv[4]) if len(sys.argv) > 4 else 16
    expo = {'J1': -0.3, 'J7': -0.2, 'J2': -0.7, 'J3': -0.6, 'J4': -0.6, 'J5': -0.1, 'J6': -1.1}.get(pid, -0.6)
    sc = reset(spp, scale, expo); build(pid); sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
