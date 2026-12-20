# Poly Haven (CC0) assets for the Blender plates - owner 12-17. Source: api.polyhaven.com when the sandbox allows it,
# otherwise (12-18) its GitHub mirror through phmirror.py (works here: ~1,000 HDRIs, ~880 textures, ~520 models).
# Files are cached in ~/assets/polyhaven/<id>/.
# CLI:  python3 polyhaven.py check                      -> prints OK / BLOCKED
#       python3 polyhaven.py list hdris|textures|models [category]   -> asset ids
#       python3 polyhaven.py get <id> [1k|2k|4k]         -> downloads the HDRI / texture maps / model (.blend)
# In plates.py:  import polyhaven as PH
#   PH.hdri_world('kloofendal_48d_partly_cloudy_puresky', strength=1.0)   # real sky + light (replaces nishita())
#   m = PH.pbr_material('brown_planks_03', scale=2.0)                     # real PBR wood/stone/metal (replaces wood()/tiles())
# Every helper returns None when the site is blocked, so plates.py must keep its procedural fallback:
#   M['deck'] = PH.pbr_material('brown_planks_03') or wood('deck', ...)
import os, sys, json, urllib.request
API = 'https://api.polyhaven.com'; CACHE = os.path.expanduser('~/assets/polyhaven')
UA = {'User-Agent': 'flash-discovery-plates/1.0'}
def _get(url, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
_API_OK = None
def api_ok():
    global _API_OK
    if _API_OK is None:
        try: _get(API + '/types', 15); _API_OK = True
        except Exception: _API_OK = False
    return _API_OK
def ok():
    if api_ok(): return True
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import phmirror; return phmirror.ok()
def assets(kind='hdris', category=None):
    q = f'{API}/assets?t={kind}' + (f'&c={category}' if category else '')
    return sorted(json.loads(_get(q)).keys())
def _dl(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True); data = _get(url, 300); open(path, 'wb').write(data)
    return path
def get(aid, res='2k'):
    """download one asset; returns {map_name: local_path} (API, else the GitHub mirror)"""
    if not api_ok():
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import phmirror; return phmirror.get(aid, res)
    return _get_api(aid, res)
def _get_api(aid, res='2k'):
    files = json.loads(_get(f'{API}/files/{aid}')); out = {}
    if 'hdri' in files:
        f = files['hdri'][res]['hdr']; out['hdri'] = _dl(f['url'], f'{CACHE}/{aid}/{os.path.basename(f["url"])}')
    elif 'blend' in files:  # model: the .blend + its textures (include map)
        b = files['blend'][res]['blend']; base = f'{CACHE}/{aid}'
        out['blend'] = _dl(b['url'], f'{base}/{os.path.basename(b["url"])}')
        for rel, inc in b.get('include', {}).items(): _dl(inc['url'], f'{base}/{rel}')
    else:  # texture: Diffuse / nor_gl / Rough / AO / Displacement as jpg/png
        for key in ('Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement', 'arm'):
            if key in files and res in files[key]:
                fm = files[key][res]; f = fm.get('jpg') or fm.get('png')
                if f: out[key] = _dl(f['url'], f'{CACHE}/{aid}/{os.path.basename(f["url"])}')
    return out
def hdri_world(aid, strength=1.0, rot_z=0.0, res='2k'):
    try: p = get(aid, res)['hdri']
    except Exception as e: print('polyhaven blocked/failed:', e); return None
    import bpy, math
    sc = bpy.context.scene; w = sc.world = bpy.data.worlds.new('ph'); w.use_nodes = True; nt = w.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(p)
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, rot_z)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    bg = nt.nodes['Background']; nt.links.new(env.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = strength
    return w
def _blend_maps(maps):
    """12-20: the API path returns textures as a .blend + textures/<id>_diff/_rough/_nor_gl files: map those to keys"""
    if 'blend' not in maps or 'Diffuse' in maps: return maps
    d = os.path.join(os.path.dirname(maps['blend']), 'textures'); out = dict(maps)
    for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        f = os.path.join(d, fn)
        if '_diff_' in fn: out['Diffuse'] = f
        elif '_rough_' in fn: out['Rough'] = f
        elif '_nor_gl_' in fn: out['nor_gl'] = f
    return out
def pbr_material(aid, scale=1.0, res='2k', name=None):
    try: maps = get(aid, res)
    except Exception as e: print('polyhaven blocked/failed:', e); return None
    maps = _blend_maps(maps)
    import bpy
    m = bpy.data.materials.new(name or aid); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(key, non_color):
        if key not in maps: return None
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(maps[key]); t.projection = 'BOX'; t.projection_blend = 0.2
        if non_color: t.image.colorspace_settings.name = 'Non-Color'
        L.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    d = img('Diffuse', False); r = img('Rough', True); n = img('nor_gl', True)
    if d: L.new(d.outputs['Color'], b.inputs['Base Color'])
    if r: L.new(r.outputs['Color'], b.inputs['Roughness'])
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap'); L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], b.inputs['Normal'])
    m['fin'] = 1   # real maps already carry roughness/grime: plates.py finish_materials() skips it
    return m
def model(aid, x=0.0, y=0.0, z=0.0, yaw=0.0, scale=1.0, res='1k'):
    """import a Poly Haven glTF model at three.js position (x, y, z), turned by yaw about the vertical; returns its root
    empty (None if unavailable). Models are real-world size in metres."""
    try: fs = get(aid, res)
    except Exception as e: print('polyhaven model failed:', e); return None
    p = fs.get('gltf'); bl = fs.get('blend')
    if not p and not bl: return None
    import bpy
    before = set(bpy.data.objects)
    if p: bpy.ops.import_scene.gltf(filepath=p)
    else:  # 12-20: the API serves models as .blend (+ textures/): append every object, link it to the scene
        with bpy.data.libraries.load(bl, link=False) as (src, dst): dst.objects = list(src.objects)
        for o in dst.objects:
            if o is not None and o.type != 'CAMERA' and o.type != 'LIGHT': bpy.context.collection.objects.link(o)
    root = bpy.data.objects.new(aid, None); bpy.context.collection.objects.link(root)
    for o in set(bpy.data.objects) - before - {root}:
        if o.parent is None: o.parent = root
    root.location = (x, -z, y); root.rotation_euler = (0, 0, yaw); root.scale = (scale, scale, scale)
    return root
if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'check': print('OK (api)' if api_ok() else 'OK (GitHub mirror)' if ok() else 'BLOCKED - allow api.polyhaven.com + dl.polyhaven.org, or github.com')
    elif a[0] == 'list': print('\n'.join(assets(a[1] if len(a) > 1 else 'hdris', a[2] if len(a) > 2 else None)))
    elif a[0] == 'get': print(json.dumps(get(a[1], a[2] if len(a) > 2 else '2k'), indent=1))
