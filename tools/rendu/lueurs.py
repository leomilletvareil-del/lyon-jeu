"""Lumières lointaines de la ville, la nuit : lampadaires et circulation, au-delà de ce que le jeu anime près de nous.
   tools/verrou.sh python3 tools/rendu/lueurs.py [apercu.png]      -> public/assets/ciel/lueurs.pk (15 s)
Sources : le mobilier du jeu (public/ville/sol/mobilier.pk et m_I_J.pk, équipe RUES) là où il existe ; ailleurs les lampadaires d'OpenStreetMap (ODbL), puis des lampadaires supposés, tous les 30 m, le long des rues qui n'en ont pas.
Contenu : p = int16 [x, z] au quart de mètre, y = int16 en décimètres (altitude de la lampe), c = uint8 (genre 0..3 + teinte << 2), t = int16 [x0, z0, x1, z1] et ty (circulation des grands axes, sens de la marche)."""
import sys, os, json, subprocess, glob, numpy as np
from collections import defaultdict
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..')
for q in ('ville', 'laser'): sys.path.insert(0, os.path.join(D, '..', q))
import paquet; from pyproj import Transformer; from lecteur import Lecteur
OSM = '/home/claude/raw/osm/lyon_entier.geojsonseq'; tr = Transformer.from_crs(4326, 3946, always_xy=True); OX, OY = tr.transform(4.83205, 45.75780); R = 8100
LAMPES = {'candelabre': [(0, 3.85, 0)], 'candelabre_double': [(-.68, 4.55, 0), (.68, 4.55, 0), (0, 5.2, 0)], 'mat_crosse': [(0, 6.6, 1.9)], 'mat_place': [(0, 4.35, 0)], 'console': [(0, -.3, .82)]}  # comme src/mobilier/index.js
FORT = {'candelabre': 0, 'candelabre_double': 0, 'mat_crosse': 1, 'mat_place': 0, 'console': 0}
def monde(c): x, y = tr.transform(*np.asarray(c, float).T); return np.stack([np.asarray(x) - OX, OY - np.asarray(y)], 1)
g = np.random.default_rng(7); P = []  # x, z, y ou nan, hauteur du mât, genre
# --- le mobilier du jeu
f = os.path.join(RAC, 'public/ville/sol/mobilier.pk'); zone = None
if os.path.exists(f):
    d = paquet.lit(f); T = np.frombuffer(d['inst'], np.float32).reshape(-1, 4); L = []
    for nom, l in LAMPES.items():
        if nom not in d['objets']: continue
        a, n = d['objets'][nom]; q = T[a:a + n]
        for dx, dy, dz in l: s, c = np.sin(q[:, 3]), np.cos(q[:, 3]); L.append(np.stack([q[:, 0] + dx * c + dz * s, q[:, 2] - dx * s + dz * c, q[:, 1] + dy, np.zeros(n), np.full(n, FORT[nom])], 1))
    P.append(np.concatenate(L)); zone = (T[:, 0].min(), T[:, 2].min(), T[:, 0].max(), T[:, 2].max()); print('mobilier du centre :', len(P[0]), 'lampes', [round(float(v)) for v in zone])
dans = lambda a: (a[:, 0] > zone[0]) & (a[:, 0] < zone[2]) & (a[:, 1] > zone[1]) & (a[:, 1] < zone[3]) if zone else np.zeros(len(a), bool)
# --- OpenStreetMap
txt = subprocess.run(['grep', '-a', '"highway"', OSM], capture_output=True, text=True).stdout.split('\n'); nd, voies = [], []
GENRE = {'motorway': 2, 'trunk': 2, 'motorway_link': 2, 'trunk_link': 2, 'primary': 1, 'secondary': 1, 'primary_link': 1, 'tertiary': 1, 'residential': 0, 'living_street': 0, 'unclassified': 0, 'pedestrian': 0, 'service': -1, 'footway': -1}
for l in filter(None, txt):
    o = json.loads(l.strip('\x1e\n ')); q = o['properties']; h = q.get('highway'); ge = o['geometry']
    if h == 'street_lamp' and ge['type'] == 'Point': nd.append(ge['coordinates'])
    elif ge['type'] == 'LineString' and GENRE.get(h, -1) >= 0 and q.get('tunnel') != 'yes' and q.get('lit') != 'no': voies.append((GENRE[h], q.get('oneway') == 'yes' or h == 'motorway', ge['coordinates'], q.get('area') == 'yes'))
N = monde(nd); N = N[(np.abs(N) < R).all(1) & ~dans(N)]; print('OpenStreetMap :', len(nd), 'lampadaires, gardés', len(N), ';', len(voies), 'voies')
pres = defaultdict(list)
def note(a):
    for x, z in a: pres[int(x // 40), int(z // 40)].append((x, z))
def libre(x, z, r):
    i, j = int(x // 40), int(z // 40)
    for a in (i - 1, i, i + 1):
        for b in (j - 1, j, j + 1):
            for u, v in pres.get((a, b), ()):
                if (u - x) ** 2 + (v - z) ** 2 < r * r: return False
    return True
note(N); sup, traf = [], []
for ge, sens, c, aire in voies:
    q = monde(c); e = np.hypot(*(q[1:] - q[:-1]).T); s = np.r_[0, np.cumsum(e)]; L = s[-1]
    if L < 12 or (np.abs(q) > R).all(1).any(): continue
    pas, dec, mat = (38, 7.5, 11) if ge == 2 else (30, 5.5, 8.5) if ge == 1 else (28, 3.6, 6)
    n = max(1, int(round(L / pas))); u = (np.arange(n) + g.uniform(.3, .7)) * L / n; x, z = np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1]); k = np.clip(np.searchsorted(s, u) - 1, 0, len(e) - 1); t = (q[k + 1] - q[k]) / np.maximum(e[k], 1e-6)[:, None]
    cote = np.where(np.arange(n) % 2 == 0, 1, -1) if ge else np.ones(n); X = np.stack([x - t[:, 1] * dec * cote, z + t[:, 0] * dec * cote], 1); X = X[~dans(X)]
    for a in X:
        if libre(a[0], a[1], 21): sup.append((*a, mat, ge)); note([a])
    if ge and not aire:  # circulation : tronçons presque droits
        i = 0
        while i < len(q) - 1:
            j = i + 1
            while j < len(q) - 1 and s[j + 1] - s[i] < 420 and np.hypot(*(np.array([np.interp(s[i:j + 2], [s[i], s[j + 1]], [q[i, m], q[j + 1, m]]) for m in (0, 1)]).T - q[i:j + 2]).T).max() < 3.: j += 1
            if s[j] - s[i] > 45: traf.append((*q[i], *q[j], ge, sens))
            i = j
sup = np.array(sup); print('lampadaires supposés :', len(sup), '; tronçons de circulation :', len(traf))
P.append(np.stack([N[:, 0], N[:, 1], np.full(len(N), np.nan), np.full(len(N), 6.5), np.zeros(len(N))], 1)); P.append(np.stack([sup[:, 0], sup[:, 1], np.full(len(sup), np.nan), sup[:, 2], sup[:, 3]], 1)); P = np.concatenate(P)
rel = Lecteur(os.path.join(RAC, 'public/ville/relief/')); rel.d = '/home/claude/raw/laser/relief/'; loin = Lecteur(os.path.join(RAC, 'public/ville/relief/')); loin.c = defaultdict(lambda: None)
def sol(x, z):  # relief fin là où il existe (tablier des ponts compris), fond à 16 m ailleurs
    o = rel._lit('h', x, z); m = ~np.isfinite(o)
    if m.any(): loin.secteur = lambda I, J: None; o[m] = loin.sol(x[m], z[m])
    q = rel._lit('p', x, z); return np.where(np.isfinite(q) & (q > o - .5), q, o)
o = np.lexsort((P[:, 0], np.floor(P[:, 1] / 512), np.floor(P[:, 0] / 512))); P = P[o]; m = ~np.isfinite(P[:, 2]); P[m, 2] = sol(P[m, 0], P[m, 1]) + P[m, 3]
t = np.array(traf, float); ta, tb = sol(t[:, 0], t[:, 1]), sol(t[:, 2], t[:, 3]); double = t[:, 5] == 0
def cote(t, ta, tb, d): v = t[:, 2:4] - t[:, :2]; v /= np.maximum(np.hypot(*v.T), 1e-6)[:, None]; n = np.stack([-v[:, 1], v[:, 0]], 1) * d; return np.concatenate([t[:, :2] + n, t[:, 2:4] + n], 1), ta, tb
A = cote(t, ta, tb, 2.); B = cote(t[double][:, [2, 3, 0, 1, 4, 5]], tb[double], ta[double], 2.); Tx = np.concatenate([A[0], B[0]]); Ty = np.stack([np.concatenate([A[1], B[1]]), np.concatenate([A[2], B[2]])], 1); ge = np.concatenate([t[:, 4], t[double, 4]])
teinte = g.choice(4, len(P), p=[.46, .30, .16, .08])  # blanc chaud, ambre, blanc neutre, sodium ; par quartier, pas au hasard lampe par lampe
bloc = (np.floor(P[:, 0] / 190 + .3 * np.sin(P[:, 1] / 260)).astype(int) * 73856093) ^ (np.floor(P[:, 1] / 230 + .3 * np.sin(P[:, 0] / 300)).astype(int) * 19349663); par = np.array([0, 0, 1, 0, 1, 2, 0, 1, 3, 0, 2, 0, 1, 0, 3, 0])[np.abs(bloc) % 16]; teinte = np.where(g.random(len(P)) < .82, par, teinte)
c = (P[:, 4].astype(np.uint8) & 3) | (teinte.astype(np.uint8) << 2)
sort = os.path.join(RAC, 'public/assets/ciel/lueurs.pk'); paquet.ecrit(sort + '.tmp', {'meta': (dict(n=len(P), nt=len(Tx)), 'json'), 'p': (np.round(P[:, :2] * 4).astype(np.int16), 'bin.gz'), 'y': (np.round(P[:, 2] * 10).astype(np.int16), 'bin.gz'), 'c': (c, 'bin.gz'), 't': (np.round(Tx * 4).astype(np.int16), 'bin.gz'), 'ty': (np.round(Ty * 10).astype(np.int16), 'bin.gz'), 'tg': (ge.astype(np.uint8), 'bin.gz')}); os.replace(sort + '.tmp', sort)
print(len(P), 'lampes,', len(Tx), 'tronçons,', os.path.getsize(sort) // 1024, 'Ko ; altitudes', np.percentile(P[:, 2], [1, 50, 99]).round(1))
if len(sys.argv) > 1:
    import cv2
    a = np.zeros((1400, 1400, 3), np.uint8); q = ((P[:, :2] + R) / (2 * R) * 1400).astype(int).clip(0, 1399); C = np.array([[150, 205, 255], [90, 160, 255], [230, 235, 255], [60, 130, 255]], np.uint8); a[q[:, 1], q[:, 0]] = C[teinte]
    for s in Tx: cv2.line(a, tuple(((s[:2] + R) / (2 * R) * 1400).astype(int).tolist()), tuple(((s[2:] + R) / (2 * R) * 1400).astype(int).tolist()), (60, 40, 90), 1)
    cv2.imwrite(sys.argv[1], a)
