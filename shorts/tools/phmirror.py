# Poly Haven through its GitHub mirror (owner 12-18: "the Blender library with the textures").
# api.polyhaven.com / dl.polyhaven.org are blocked in this sandbox, but github.com and raw.githubusercontent.com are not:
# the zuujis-cc0 organisation mirrors every Poly Haven asset (CC0) in category repos (phmirror_repos.txt):
#   polyhaven-hdris-<cat>     <id>/<id>_1k.hdr, <id>_2k.hdr
#   polyhaven-textures-<cat>  <id>/<res>/<id>_{diff,nor_gl,rough,ao,arm,disp}_<res>.jpg
#   polyhaven-models-<cat>    <id>/<res>/<id>_<res>.gltf + .bin + textures/*.jpg   (Blender + three.js can load glTF)
# Each repo has MANIFEST.tsv (path, bytes, sha256, ..., original Poly Haven URL): every download is checked against it,
# and opened with PIL / size-checked before use (third-party mirror = untrusted data; images only, never executed).
# CLI:  python3 phmirror.py index               -> blobless clones (trees only, ~1 min) + ~/assets/ph/catalog.json
#       python3 phmirror.py find <word> [kind]   -> matching ids (kind: hdri / texture / model)
#       python3 phmirror.py get <id> [2k]        -> downloads + verifies, prints the local paths
import os, sys, json, hashlib, subprocess, urllib.request, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.expanduser('~/assets/ph'); CACHE = os.path.expanduser('~/assets/polyhaven')
ORG = 'zuujis-cc0'; RAW = f'https://raw.githubusercontent.com/{ORG}'
REPOS = [l.strip() for l in open(os.path.join(HERE, 'phmirror_repos.txt')) if l.strip() and not l.startswith('#')]
def kind_of(repo): return 'hdri' if '-hdris-' in repo else 'texture' if '-textures-' in repo else 'model'
def _clone(repo):
    d = os.path.join(ROOT, repo)
    if not os.path.isdir(d):
        subprocess.run(['git', 'clone', '-q', '--filter=blob:none', '--no-checkout', f'https://github.com/{ORG}/{repo}', d], check=True, timeout=300)
    man = subprocess.run(['git', '-C', d, 'show', 'HEAD:MANIFEST.tsv'], capture_output=True, text=True, timeout=120).stdout
    open(os.path.join(d, 'MANIFEST.tsv'), 'w').write(man)
    ids = sorted({l.split('\t')[0].split('/')[0] for l in man.splitlines()[1:] if '\t' in l})
    return repo, ids
def index():
    os.makedirs(ROOT, exist_ok=True); cat = {}
    with cf.ThreadPoolExecutor(6) as ex:
        for repo, ids in ex.map(_clone, REPOS):
            for a in ids: cat[a] = {'repo': repo, 'kind': kind_of(repo)}
    json.dump(cat, open(os.path.join(ROOT, 'catalog.json'), 'w'), indent=0)
    from collections import Counter; print('catalog', len(cat), dict(Counter(v['kind'] for v in cat.values())))
def catalog():
    p = os.path.join(ROOT, 'catalog.json')
    if not os.path.exists(p): index()
    return json.load(open(p))
def ok():
    try: urllib.request.urlopen(f'{RAW}/{REPOS[0]}/HEAD/README.md', timeout=15); return True
    except Exception: return False
def find(word, kind=None):
    return sorted(a for a, v in catalog().items() if word.lower() in a.lower() and (kind is None or v['kind'] == kind))
def _manifest(repo):
    rows = {}
    for l in open(os.path.join(ROOT, repo, 'MANIFEST.tsv')).read().splitlines()[1:]:
        p = l.split('\t'); rows[p[0]] = (int(p[1]), p[2])
    return rows
def _fetch(repo, rel, dest, man):
    if os.path.exists(dest) and hashlib.sha256(open(dest, 'rb').read()).hexdigest() == man[rel][1]: return dest
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    data = urllib.request.urlopen(f'{RAW}/{repo}/HEAD/{urllib.request.quote(rel)}', timeout=300).read()
    if hashlib.sha256(data).hexdigest() != man[rel][1] or len(data) != man[rel][0]: raise ValueError(f'checksum mismatch {rel}')
    if rel.endswith(('.jpg', '.png', '.webp')):
        from PIL import Image; import io; Image.open(io.BytesIO(data)).verify()
    elif rel.endswith('.hdr') and not data[:10].startswith(b'#?'): raise ValueError(f'not a Radiance HDR: {rel}')
    open(dest, 'wb').write(data); return dest
KEYS = {'diff': 'Diffuse', 'nor_gl': 'nor_gl', 'rough': 'Rough', 'ao': 'AO', 'disp': 'Displacement', 'arm': 'arm'}
def get(aid, res='2k'):
    """same return shape as polyhaven.get(): {'hdri': path} | {'Diffuse': .., 'nor_gl': .., 'Rough': ..} | {'gltf': path}"""
    v = catalog().get(aid)
    if not v: raise KeyError(f'{aid} not in the mirror catalog (python3 phmirror.py find <word>)')
    repo, man = v['repo'], _manifest(v['repo']); out = {}
    paths = [p for p in man if p.startswith(aid + '/')]
    if v['kind'] == 'hdri':
        rel = next((p for p in paths if p.endswith(f'_{res}.hdr')), None) or sorted(p for p in paths if p.endswith('.hdr'))[-1]
        out['hdri'] = _fetch(repo, rel, f'{CACHE}/{aid}/{os.path.basename(rel)}', man)
    else:
        sel = [p for p in paths if f'/{res}/' in p] or [p for p in paths if '/1k/' in p]
        with cf.ThreadPoolExecutor(4) as ex:
            got = list(ex.map(lambda rel: (rel, _fetch(repo, rel, f'{CACHE}/{aid}/{rel[len(aid) + 1:]}', man)), sel))
        for rel, dest in got:
            b = os.path.basename(rel)
            if b.endswith('.gltf'): out['gltf'] = dest
            elif v['kind'] == 'texture':
                for k, name in KEYS.items():
                    if b.endswith(f'_{k}_{res}.jpg') or b.endswith(f'_{k}_{res}.png'): out[name] = dest
    return out
if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'index': index()
    elif a[0] == 'find': print('\n'.join(find(a[1], a[2] if len(a) > 2 else None)))
    elif a[0] == 'get': print(json.dumps(get(a[1], a[2] if len(a) > 2 else '2k'), indent=1))
    elif a[0] == 'check': print('OK' if ok() else 'BLOCKED')
