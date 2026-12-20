# ambientCG (https://ambientcg.com, CC0 1.0 - no attribution needed, commercial use OK; docs.ambientcg.com/license)
# second realistic asset library next to Poly Haven (owner 12-20: "use real textures/props from every free library").
# ambientCG is strongest for PBR MATERIALS (2,000+: wallpaper, plaster, bricks, fabric, carpet, marble, tiles, wood,
# metal, leather, paper...) plus some HDRIs and models. Files are cached in ~/assets/ambientcg/<id>/.
# CLI:  python3 ambientcg.py find <words> [Material|HDRI|3DModel]   -> ids (best matches first)
#       python3 ambientcg.py get <id> [1K|2K|4K]                     -> downloads + unpacks the JPG zip, prints maps
# In plates.py:  import ambientcg as ACG
#   M['wp'] = ACG.pbr_material('Wallpaper001A', scale=1.5) or stripes('wp', ...)   # procedural fallback always
# Every helper returns None when the site is unreachable, so plates.py keeps its procedural fallback.
import os, sys, json, zipfile, io, urllib.request, urllib.parse
API = 'https://ambientcg.com/api/v2/full_json'
CACHE = os.path.expanduser('~/assets/ambientcg')

def _get(url, timeout=120):
    req = urllib.request.Request(url, headers={'User-Agent': 'flash-discovery-plates/1.0'})
    return urllib.request.urlopen(req, timeout=timeout).read()

def find(q, kind='Material', limit=20):
    p = urllib.parse.urlencode({'q': q, 'type': kind, 'limit': limit, 'sort': 'Popular'})
    d = json.loads(_get(f'{API}?{p}', 30)); return [a['assetId'] for a in d.get('foundAssets', [])]

def get(aid, res='2K'):
    """download <aid>_<res>-JPG.zip once, unpack only image files (no paths - zip-slip safe), check each opens"""
    d = os.path.join(CACHE, aid); os.makedirs(d, exist_ok=True)
    maps = {}
    have = [f for f in os.listdir(d) if f.lower().endswith(('.jpg', '.png', '.exr', '.hdr'))]
    if not have:
        z = zipfile.ZipFile(io.BytesIO(_get(f'https://ambientcg.com/get?file={aid}_{res}-JPG.zip', 300)))
        for n in z.namelist():
            b = os.path.basename(n)
            if b.lower().endswith(('.jpg', '.png')) and not b.startswith('.'):
                open(os.path.join(d, b), 'wb').write(z.read(n))
        have = os.listdir(d)
        try:
            from PIL import Image
            for f in have: Image.open(os.path.join(d, f)).verify()
        except ImportError: pass
    for f in sorted(have):
        for key, tag in (('Color', '_Color'), ('Rough', '_Roughness'), ('nor_gl', '_NormalGL'), ('AO', '_AmbientOcclusion'), ('Metal', '_Metalness')):
            if tag in f: maps[key] = os.path.join(d, f)
    return maps

def pbr_material(aid, scale=1.0, res='2K', name=None, tint=None):
    """Blender material from an ambientCG material (box-projected in object space, like polyhaven.pbr_material);
    tint=(r,g,b) multiplies the colour map (e.g. to recolour a wallpaper to the set's 60-30-10 palette)"""
    try: maps = get(aid, res)
    except Exception as e: print('ambientcg blocked/failed:', aid, e); return None
    if 'Color' not in maps: print('ambientcg: no colour map for', aid); return None
    import bpy
    m = bpy.data.materials.new(name or aid); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(key, non_color):
        if key not in maps: return None
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(maps[key]); t.projection = 'BOX'; t.projection_blend = 0.2
        if non_color: t.image.colorspace_settings.name = 'Non-Color'
        L.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    c = img('Color', False); r = img('Rough', True); n = img('nor_gl', True); mt = img('Metal', True)
    col = c.outputs['Color']
    if tint:
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
        a_in = next(s for s in mx.inputs if s.identifier == 'A_Color'); b_in = next(s for s in mx.inputs if s.identifier == 'B_Color')
        L.new(col, a_in); b_in.default_value = (*tint, 1); col = next(s for s in mx.outputs if s.identifier == 'Result_Color')
    L.new(col, b.inputs['Base Color'])
    if r: L.new(r.outputs['Color'], b.inputs['Roughness'])
    if mt: L.new(mt.outputs['Color'], b.inputs['Metallic'])
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap'); L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], b.inputs['Normal'])
    m['fin'] = 1   # real maps already carry roughness/grime: plates.py finish_materials() skips it
    return m

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'check':
        try: print('OK' if find('wood', limit=1) else 'EMPTY')
        except Exception as e: print('BLOCKED', e)
    elif a[0] == 'find': print('\n'.join(find(a[1], a[2] if len(a) > 2 else 'Material')))
    elif a[0] == 'get': print(json.dumps(get(a[1], a[2] if len(a) > 2 else '2K'), indent=1))
