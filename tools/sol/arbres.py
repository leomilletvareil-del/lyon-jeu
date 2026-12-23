"""Place les arbres : relevés OSM (essence, hauteur), alignements, et couronnes visibles sur la photo aérienne (collines, cours, jardins) -> public/ville/sol/arbres.pk"""
import pickle, json, collections, zlib, cv2
from scipy.spatial import cKDTree
from surfaces_outils import *
import paquet
O = osm(); K = pickle.load(open(EQ + 'classes.pkl', 'rb')); C = pickle.load(open(EQ + 'chaussees.pkl', 'rb')); B = K['B']; R = Relief(); KT = np.load(EQ + 'trottoir_1m.npz')['K']; H = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
NOMS = ['platane_a', 'platane_b', 'platane_c', 'tilleul_a', 'tilleul_b', 'marronnier', 'feuillu_a', 'feuillu_b', 'jeune']; HT = [19, 16.5, 13, 13, 9, 12, 14, 10, 5.6]
eau = next(g for c, m, g in K['classes'] if c == 'eau'); pas = .5; N1, N2 = 2 * (X1 - X0) + 1, 2 * (Z1 - Z0) + 1; mb = masque(B, pas, X0, Z0, N1, N2); dbat = cv2.distanceTransform(1 - mb, cv2.DIST_L2, 5) * pas; mc = masque(C['chaussee'], pas, X0, Z0, N1, N2) | masque(eau, pas, X0, Z0, N1, N2)
def ix(x, z): return min(N2 - 1, max(0, int(round((z - Z0) / pas)))), min(N1 - 1, max(0, int(round((x - X0) / pas))))
E_, P_ = [], []
def essence(p, x, z):
    g = ' '.join(str(p.get(k, '')) for k in ('genus', 'species', 'genus:fr', 'species:fr', 'taxon')).lower(); r = H(x, z); d = dbat[ix(x, z)]
    if p.get('denotation') == 'urban' and False: pass
    if 'platan' in g: k = 0 if d > 7 and r < .6 else 1 if d > 5 else 2
    elif 'tili' in g or 'tilleul' in g: k = 3 if d > 4 else 4
    elif 'aescul' in g or 'marron' in g: k = 5
    elif 'celt' in g or 'micocou' in g: k = 6 if d > 4.5 else 7
    elif any(q in g for q in ('prunus', 'malus', 'magnol', 'lagerst', 'pyrus', 'cercis', 'olea', 'acer pseudo')): k = 8 if r < .5 else 4
    elif g.strip(): k = 6 if d > 5 and r < .5 else 7 if d > 3.4 else 4
    else: k = None
    return k, d
def pose(x, z, k, ech): E_.append((x, z, k, ech, H(z, x) * 6.283)); P_.append((x, z))
bel = next(g for p, g, c in O if p.get('name') == 'Place Bellecour' and p.get('place') == 'square')
quais = [g for p, g, c in O if g.geom_type == 'LineString' and p.get('highway') in AUTO and ('Quai' in p.get('name', '') or 'Boulevard' in p.get('name', '') or 'Avenue' in p.get('name', ''))]; tq = shapely.STRtree(quais)
n0 = 0
for p, g, c in O:
    if g.geom_type != 'Point' or p.get('natural') != 'tree' or not ZONE.contains(g) or not dehors(p): continue
    x, z = g.x, g.y; j, i = ix(x, z)
    if mc[j, i] or mb[j, i]: continue
    k, d = essence(p, x, z)
    if k is None:
        if bel.contains(g): k = 5 if z > 40 else 3
        elif tq.query(g, 'dwithin', 16).size and d > 5: k = 0 if H(x) < .45 else 1
        else: k = 6 if d > 6 and H(x) < .4 else 3 if d > 4 and H(x) < .8 else 4
    h = nombre(p.get('height')) or nombre(p.get('est_height')); age = p.get('start_date', '')
    if h and 2 < h < 32: k = 8 if h < 6.5 else k; e = np.clip(h / HT[k], .6, 1.35)
    elif age[:4].isdigit() and int(age[:4]) >= 2016: k, e = 8, 1.1
    else: e = .82 + .36 * H(x, 3)
    e = min(e, max(.45, (d + 2.2) / {0: 7.6, 1: 6.4, 2: 4.6, 3: 4.3, 4: 2.9, 5: 4.8, 6: 5.2, 7: 3.6, 8: 1.4}[k])); pose(x, z, k, e); n0 += 1
print('relevés', n0, collections.Counter(NOMS[e[2]] for e in E_)); T = cKDTree(np.array(P_)); n1 = 0
for p, g, c in O:                                                              # alignements dessinés en ligne
    if p.get('natural') != 'tree_row' or g.geom_type != 'LineString' or not g.intersects(ZONE): continue
    for s in np.arange(3, g.length, 7.5):
        q = g.interpolate(s); j, i = ix(q.x, q.y)
        if mc[j, i] or mb[j, i] or T.query([q.x, q.y])[0] < 4.5: continue
        k, d = essence(p, q.x, q.y); k = k if k is not None else (1 if d > 6 else 4); pose(q.x, q.y, k, .8 + .3 * H(q.x)); n1 += 1
print('alignements', n1)
# couronnes sur la photo : vert et sombre (l'herbe est claire), à 1 m
im = cv2.imread(EQ + 'ortho_25.jpg'); s = cv2.resize(im, (X1 - X0, Z1 - Z0), interpolation=cv2.INTER_AREA).astype(np.float32); del im
s = cv2.GaussianBlur(s, (0, 0), 1.2); ex = 2 * s[:, :, 1] - s[:, :, 2] - s[:, :, 0]; lum = s.mean(2); g8 = cv2.cvtColor(np.clip(s, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32); var = np.sqrt(np.maximum(cv2.blur(g8 * g8, (9, 9)) - cv2.blur(g8, (9, 9)) ** 2, 0))
boism = masque(K['bois'], 1.0, X0, Z0, X1 - X0, Z1 - Z0) > 0
can = ((ex > 6) & (ex > .05 * lum) & (lum < 118) & ((var > 7) | boism)) | (boism & (ex > 0)); can &= (cv2.resize(dbat, (X1 - X0, Z1 - Z0)) > 1.6) & (cv2.resize(mc, (X1 - X0, Z1 - Z0), interpolation=cv2.INTER_NEAREST) == 0)
can = cv2.morphologyEx(can.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); ray = cv2.distanceTransform(can, cv2.DIST_L2, 5); print('couronnes', round(float(can.mean()), 3))
j, i = np.where(can > 0); w = np.array([H(int(a), int(b)) for a, b in zip(i[::3], j[::3])]) - np.minimum(ray[j[::3], i[::3]], 4) * .12; o = np.argsort(w); gr = {}
for x, z in P_: gr.setdefault((int(x // 6), int(z // 6)), []).append((x, z))
sen = masque(C['chaussee'].buffer(1.2), 1.0, X0, Z0, X1 - X0, Z1 - Z0); n2 = 0
for q in o:
    x, z = X0 + i[::3][q] + .5, Z0 + j[::3][q] + .5; c = (int(x // 6), int(z // 6)); r = 5.6 if boism[j[::3][q], i[::3][q]] else 6.4
    if any((x - a) ** 2 + (z - b) ** 2 < r * r for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b in gr.get((c[0] + u, c[1] + v), ())): continue
    if sen[j[::3][q], i[::3][q]]: continue
    gr.setdefault(c, []).append((x, z)); d = dbat[ix(x, z)]; h = H(x, z); k = (6 if h < .5 else 7 if h < .8 else 3) if d > 4 else (7 if h < .5 else 4); pose(x, z, k, min(.75 + .5 * H(z), max(.5, (d + 1.5) / 4.5))); n2 += 1
print('collines, cours et jardins', n2)
A = np.array(E_); gy = R.sol(A[:, 0], A[:, 1]) + KT[(A[:, 1] - Z0).round().astype(int).clip(0, KT.shape[0] - 1), (A[:, 0] - X0).round().astype(int).clip(0, KT.shape[1] - 1)]
o = np.lexsort((A[:, 0] // 64, A[:, 1] // 64)); A, gy = A[o], gy[o]; D = np.stack([A[:, 0], gy - .05, A[:, 1]], 1).astype(np.float32); V = np.stack([A[:, 2], np.round(A[:, 3] * 100), np.round(A[:, 4] / 6.2832 * 255), np.arange(len(A)) % 4], 1).clip(0, 255).astype(np.uint8)
haies = []
for p, g, c in O:
    if p.get('barrier') == 'hedge' and g.geom_type == 'LineString' and g.intersects(ZONE):
        q = np.array(g.simplify(.2).coords)[:, :2]; haies.append([round(min(nombre(p.get('height')) or 1.3, 2.5), 2), .8, [round(float(v), 2) for v in q.ravel()]])
from retouches import HAIES, _B
haies += [[1.5, 1.6, [round(v, 2) for q in _B(h) for v in q]] for h in HAIES]
paquet.ecrit(RAC + '/public/ville/sol/arbres.pk', {'noms': (NOMS, 'json'), 'pos': (D, 'bin.gz'), 'div': (V, 'bin.gz'), 'haies': (haies, 'json.gz')}); print(len(A), 'arbres', len(haies), 'haies', os.path.getsize(RAC + '/public/ville/sol/arbres.pk') // 1024, 'Ko', collections.Counter(NOMS[int(k)] for k in A[:, 2]))
