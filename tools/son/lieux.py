# Points sonores vrais de Lyon -> public/assets/son/lieux.json : fontaines, bouches de métro, marchés (jours et heures), églises (hauteur de cloche tirée de la taille). Sources : Métropole de Lyon (Licence Ouverte), OpenStreetMap (ODbL).
import json, subprocess, os, sys, collections
C = '/home/claude/raw/officiel/couches/'; X = lambda p: (round(p[0] - 1842511.1137, 1), round(-(p[1] - 5174721.0176), 1)); Z = (-4700, 5200, -5650, 5600)
def plat(g):
    if g['type'] == 'Point': return [g['coordinates']]
    if g['type'] == 'MultiPoint': return g['coordinates']
    l = g['coordinates'][0]; return l[0] if g['type'] == 'MultiPolygon' else l
def centre(g): p = plat(g); x = [q[0] for q in p]; y = [q[1] for q in p]; m = ((min(x) + max(x)) / 2, (min(y) + max(y)) / 2); return X(m), round(max(max(x) - min(x), max(y) - min(y)) / 2)
dans = lambda p: Z[0] < p[0] < Z[1] and Z[2] < p[1] < Z[3]
F = [centre(f['geometry'])[0] for f in json.load(open(C + 'fontaines.geojson'))['features']]; M = {}
for f in json.load(open(C + 'entrees_metro.geojson'))['features']:
    p = centre(f['geometry'])[0]
    if dans(p): M[p] = f['properties']['nom']
mar = json.load(open(C + 'marches.geojson'))['features']; print({k: v for k, v in mar[0]['properties'].items()}); L = []
for f in mar:
    p, r = centre(f['geometry']); q = f['properties']
    if dans(p): L.append([*p, min(r, 160), q.get('nom') or q.get('adresse') or '', q])
r = subprocess.run("grep -a -E 'place_of_worship|\"building\":\"(church|cathedral|chapel)\"' /home/claude/raw/osm/lyon_entier.geojsonseq", shell=True, capture_output=True, text=True).stdout; E = {}
sys.path.insert(0, '/home/claude/lyon-jeu/tools')
from math import radians, tan, log, sin, pi, cos
def cc46(lon, lat):  # Lambert CC46 (EPSG:3946)
    a, e = 6378137.0, 0.0818191910428158; g = lambda f: log(tan(pi / 4 + f / 2) * ((1 - e * sin(f)) / (1 + e * sin(f))) ** (e / 2)); N = lambda f: a / (1 - (e * sin(f)) ** 2) ** .5
    f1, f2, f0, l0 = radians(45.25), radians(46.75), radians(46), radians(3); n = log(N(f2) * cos(f2) / (N(f1) * cos(f1))) / (g(f1) - g(f2)); c = N(f1) * cos(f1) / n * 2.718281828459045 ** (n * g(f1)); from math import exp
    R = lambda f: c * exp(-n * g(f)); t = n * (radians(lon) - l0); return 1700000 + R(radians(lat)) * sin(t), 5200000 + R(f0) - R(radians(lat)) * cos(t)
for l in r.splitlines():
    try: o = json.loads(l.strip('\x1e \n'))
    except Exception: continue
    t = o['properties']; t = t.get('tags', t) if isinstance(t.get('tags'), dict) else t
    if t.get('religion', 'christian') != 'christian' or not t.get('name') or t.get('building') == 'chapel' or 'hapelle' in t['name']: continue
    g = o['geometry']
    if g['type'] == 'LineString': P = g['coordinates']
    else: P = plat(g)
    P = [cc46(*q[:2]) for q in P]; x = [q[0] for q in P]; y = [q[1] for q in P]; p = X(((min(x) + max(x)) / 2, (min(y) + max(y)) / 2)); d = max(max(x) - min(x), max(y) - min(y))
    if dans(p) and (t['name'] not in E or E[t['name']][2] < d): E[t['name']] = [*p, round(d), t.get('denomination', '')]
J = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']; R = []
for x, z, r, n, q in L:
    j = ''.join('1' if str(q.get(d, '')).startswith('Oui') else '0' for d in J)
    if '1' in j: R.append([x, z, r, n.split('/')[-1].split('_')[0].strip(), j])
NON = ('protestant', 'evangel', 'baptist', 'jehovah', 'adventist', 'lutheran', 'reformed', 'apostolic', 'orthodox', 'pentecostal'); K = []
for n, (x, z, d, o) in E.items():
    if any(w in o for w in NON) or d < 26 or not n.lower().startswith(('église', 'eglise', 'basilique', 'cathédrale', 'notre-dame', 'saint')) or any(w in n for w in ('rotestant', 'vang', 'Temple', 'Réform', 'dventiste', 'postolique', 'funéraire', 'Luth')): continue
    K.append([n, x, z, d])
F = [list(p) for p in F if dans(p)]; O = {'F': F, 'M': [[*p, n] for p, n in M.items()], 'R': R, 'E': K}
print({k: len(v) for k, v in O.items()}, [k[0] for k in K][:12], R[:3]); D = '/home/claude/lyon-jeu/public/assets/son'; os.makedirs(D, exist_ok=True); json.dump(O, open(D + '/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); print(os.path.getsize(D + '/lieux.json'))
