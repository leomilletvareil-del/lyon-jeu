"""Ponts et passerelles que le laser n'a pas classés : tablier refait le long de la voie d'OpenStreetMap, puis contrôle des rues (trous, marches).
usage : ouvrages.py [--controle]     agit sur raw/laser/relief/r_I_J.npz (hors centre), avant couture.py ; --controle : ne change rien
Sortie : /home/claude/raw/laser/controle_rues.json [{x, z, saut, nom, genre}] et un résumé."""
import shapely, shapely.ops, osm, time, cv2
import numba as nb
from scipy import ndimage as ndi
from shapely.geometry import LineString
from shapely.ops import linemerge
from scipy.spatial import cKDTree
from commun import *
from lecteur import Lecteur
from outils import bouche
LARG = {'motorway': 12, 'trunk': 11, 'primary': 11, 'secondary': 10, 'tertiary': 9, 'unclassified': 7, 'residential': 7.5, 'living_street': 6, 'service': 4.5, 'pedestrian': 5, 'cycleway': 3.5, 'busway': 7, 'footway': 2.6, 'path': 2.6, 'steps': 2.4, 'track': 3}
def nombre(v):
    try: return float(str(v).replace(',', '.').split(';')[0])
    except ValueError: return None
def centre(x, z): return (x >= CENTRE[0]) & (x <= CENTRE[2]) & (z >= CENTRE[1]) & (z <= CENTRE[3])
@nb.njit(cache=True)
def profil(a, b, pont, pas):
    """suite de hauteurs la plus régulière le long d'une rue, à chaque pas sur le sol (0) ou sur le tablier (1)"""
    n = len(a); C = np.zeros((n, 2)); R = np.zeros((n, 2), np.int8); Y = np.stack((a, np.where(np.isfinite(b), b, 1e5)), 1)
    for i in range(n):
        for k in range(2):
            c = 1e7 if Y[i, k] > 9e4 else .02 if pont and k == 0 and Y[i, 1] < 9e4 else 0.
            if i:
                m = 1e18
                for q in range(2):
                    d = abs(Y[i, k] - Y[i - 1, q]); v = C[i - 1, q] + max(0., d - .12 * pas) + (.01 if q != k else 0.)
                    if v < m: m = v; R[i, k] = q
                c += m
            C[i, k] = c
    o = np.zeros(n, np.int8); o[-1] = 0 if C[-1, 0] <= C[-1, 1] else 1
    for i in range(n - 1, 0, -1): o[i - 1] = R[i, o[i]]
    y = np.empty(n)
    for i in range(n): y[i] = Y[i, o[i]]
    return y, o
def rues(V):
    """[(nom, genre, pont, largeur, points tous les 0,5 m)] des rues carrossables à l'air libre, bouts à bouts réunis par nom"""
    G = {}
    for p, g in V:
        h = p.get('highway', '').replace('_link', '')
        if h not in LARG or h in ('footway', 'path', 'steps', 'track', 'cycleway', 'pedestrian') or p.get('tunnel') not in (None, 'no') or p.get('covered') == 'yes' or g.length < 3 or (h == 'service' and g.length < 20): continue
        l = nombre(p.get('width')) or (nombre(p.get('lanes')) * 3.2 + 1.5 if nombre(p.get('lanes')) else LARG[h]); G.setdefault((p.get('name') or p.get('ref') or p['_id'], h, p.get('oneway') if h in ('motorway', 'trunk') else ''), []).append((g, l, p.get('bridge') not in (None, 'no')))
    M = []
    for (nom, h, _), L in G.items():
        B = shapely.union_all([g.buffer(.5) for g, _, b in L if b]) if any(b for _, _, b in L) else None; l = max(l for _, l, _ in L)
        for g in lignes(linemerge([g for g, _, _ in L]) if len(L) > 1 else L[0][0]):
            if g.length >= 3: M.append((nom, h, l, B, np.asarray(g.coords)[:, :2]))
    cle = lambda c: (round(float(c[0]), 1), round(float(c[1]), 1)); N = {}
    for i, m in enumerate(M):
        for k, c in enumerate(m[4]): N.setdefault(cle(c), []).append((i, k))
    def suite_(i, bout):
        """16 m de la rue qui continue le mieux au-delà d'un bout : les culées sont à cheval sur deux voies d'OpenStreetMap"""
        c = M[i][4]; p, u = (c[0], c[0] - c[1]) if bout == 0 else (c[-1], c[-1] - c[-2]); u = u / max(np.hypot(*u), 1e-6); best = None
        for j, k in N.get(cle(p), []):
            if j == i: continue
            for sens in (1, -1):
                q = M[j][4][k:] if sens > 0 else M[j][4][k::-1]
                if len(q) < 2: continue
                v = q[1] - q[0]; e = float(u @ v) / max(np.hypot(*v), 1e-6)
                if e > .35 and (best is None or e > best[0]): best = (e, q)
        if best is None: return None
        g = shapely.LineString(best[1]); return shapely.get_coordinates(shapely.ops.substring(g, 0, min(16, g.length)))
    for i, (nom, h, l, B, c) in enumerate(M):
        a, b = suite_(i, 0), suite_(i, 1); c = np.concatenate(([a[::-1][:-1]] if a is not None and len(a) > 1 else []) + [c] + ([b[1:]] if b is not None and len(b) > 1 else [])); g = LineString(c)
        if g.length < 4: continue
        q = shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(0, g.length, .5))); yield nom, h, (shapely.contains_xy(B, q[:, 0], q[:, 1]).any() if B is not None else False), l, q
RUES = []
def mesures(L, V):
    """toutes les rues, avec le sol et le tablier lus d'un seul coup"""
    if not RUES: RUES.extend(rues(V))
    Q = np.concatenate([r[4] for r in RUES]); A, B = L.sol(Q[:, 0], Q[:, 1]), L.pont(Q[:, 0], Q[:, 1]); i = 0
    for r in RUES: n = len(r[4]); yield (*r, A[i:i + n], B[i:i + n]); i += n
def repare(V):
    """bouche les trous des tabliers, puis les creux et les bosses de moins de 16 m qui coupent une rue : (points de tablier à ajouter, points de sol à corriger)"""
    n = 0
    for I, J in fins():
        if 0 <= I <= 3 and 0 <= J <= 5: continue
        f = LAS + f'relief/r_{I}_{J}.npz'; d = dict(np.load(f)); p = d['p']; k = np.isfinite(p)
        if not k.any(): continue
        g = bouche(np.nan_to_num(p), ~k, 2, (4, 2)); y, x = np.nonzero(k); s = (slice(max(y.min() - 8, 0), y.max() + 9), slice(max(x.min() - 8, 0), x.max() + 9)); w = g.copy(); w[s] = ndi.median_filter(g[s], 11); faux = k & (np.abs(p - w) > .4) & (cv2.blur(k.astype(np.float32), (9, 9)) > .5)      # points classés « pont » au-dessus ou au-dessous du tablier
        if I == 4 and 0 <= J <= 5: faux[:, :CENTRE[2] - origine(I, J)[0] + 1] = False
        if faux.any(): p = np.where(cv2.dilate(faux.astype(np.uint8), np.ones((3, 3), np.uint8)) & k, w, p).astype(np.float32); d['p'] = np.round(p, 3); n += int(faux.sum())
        m = cv2.morphologyEx(np.pad(k.astype(np.uint8), 8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))[8:-8, 8:-8] > 0; m = ndi.binary_fill_holes(m) & (cv2.blur(k.astype(np.float32), (9, 9)) > .45) | k; ox, oz = origine(I, J)
        if I == 4 and 0 <= J <= 5: m[:, :CENTRE[2] - ox + 1] = k[:, :CENTRE[2] - ox + 1]
        q = m & ~k; v = np.where(m, bouche(np.nan_to_num(p), ~k, 6, (4, 2)), np.nan); q &= v - d['h'] > .25; p = np.where(q, v, p); k = np.isfinite(p)
        e, i = ndi.distance_transform_edt(~k, return_indices=True); w = p[tuple(i)]; T = ~k & (e <= 9) & (np.abs(d['h'] - w) < .5)      # culée : entre le tablier et le haut du mur au même niveau, pas de fente
        if T.any():
            c = ~k & (e <= 5) & (d['h'] < w - .25) & (ndi.distance_transform_edt(~T) <= 4)
            if I == 4 and 0 <= J <= 5: c[:, :CENTRE[2] - ox + 1] = False
            p = np.where(c, w, p); q |= c
        if not q.any() and not faux.any(): continue
        d['p'] = np.round(p, 3).astype(np.float32); sauve(f, **d); n += int(q.sum())
    print('tabliers nettoyés et trous bouchés :', n, 'm2'); L = Lecteur(); T, S = [], []
    for nom, h, pont, l, q, a, b in mesures(L, V):
        y, o = profil(a, b, pont, .5); j = np.nonzero(np.abs(np.diff(y)) > .3)[0]; i = 0
        while i < len(j):
            u = j[i]; k = None
            for w in range(i, len(j)):                                       # le ressaut qui ramène à la bonne hauteur
                v = j[w] + 1
                if v - u > 32: break
                if w > i and abs(y[v] - y[u]) < .08 * (v - u) + .25: k = w
            if k is None: i += 1; continue
            v = j[k] + 1; e = np.interp(np.arange(u + 1, v), [u, v], [y[u], y[v]]); z = y[u + 1:v]; r = l / 2 + 1.2
            for c, w, g, t in zip(q[u + 1:v], e, z, o[u + 1:v]): 
                if centre(c[0], c[1]): continue
                (T if g < w - .15 else S).append((c[0], c[1], w, r, t))
            i = k + 1
    return T, S
def peint(P, couche):
    """couche 'p' : tablier ajouté sous la rue ; 'h' : sol ramené à la hauteur de la rue"""
    if not P: return 0
    P = np.array(P, float); T = cKDTree(P[:, :2]); R = P[:, 3].max(); n = 0; F = set(fins())
    for I, J in {secteur(a + dx, b + dz) for a, b in P[:, :2] for dx in (-R, 0, R) for dz in (-R, 0, R)} & F:
        if 0 <= I <= 3 and 0 <= J <= 5: continue
        f = LAS + f'relief/r_{I}_{J}.npz'; d = dict(np.load(f)); ox, oz = origine(I, J); m = np.zeros((513, 513), bool)
        for a, b, w, r in P[T.query_ball_point((ox + 256, oz + 256), 256 * 1.42 + R)][:, :4]: i0, i1, j0, j1 = max(int(a - ox - r), 0), min(int(a - ox + r) + 2, 513), max(int(b - oz - r), 0), min(int(b - oz + r) + 2, 513); m[j0:max(j1, 0), i0:max(i1, 0)] = True
        j, i = np.nonzero(m); k = ~centre(i + ox, j + oz); j, i = j[k], i[k]
        if not len(j): continue
        e, a = cKDTree(P[:, :2]).query(np.c_[i + ox, j + oz]); ok = e <= P[a, 3]; j, i, w, t = j[ok], i[ok], P[a[ok], 2], P[a[ok], 4]; h, p = d['h'].copy(), d['p'].copy()
        if couche == 'p': k = (w - h[j, i] > .15) & ~(np.isfinite(p[j, i]) & (np.abs(p[j, i] - w) < .4)); p[j[k], i[k]] = w[k]
        else: k = (t == 1) & np.isfinite(p[j, i]) & (p[j, i] > w + .15); p[j[k], i[k]] = w[k]; q = (t == 0) & (h[j, i] > w + .15) & (h[j, i] < w + 6); h[j[q], i[q]] = w[q]; k = k | q
        d['h'], d['p'] = np.round(h, 3).astype(np.float32), np.round(p, 3).astype(np.float32); sauve(f, **d); n += int(k.sum())
    return n
def principal(agit):
    t0 = time.time(); L = Lecteur(); F = set(fins()); A = arrondissements().buffer(150); V = [(p, g) for p, g in osm.lit('voies') if g.geom_type == 'LineString' and ('highway' in p or 'railway' in p) and A.intersects(g)]; G = {}
    for p, g in V:
        if p.get('bridge') in (None, 'no') or p.get('railway') in ('abandoned', 'razed', 'disused', 'proposed', 'construction', 'platform') or p.get('highway') in ('proposed', 'construction', 'platform', 'corridor', 'elevator') or p.get('indoor') == 'yes': continue
        h = p.get('highway', '').replace('_link', ''); l = nombre(p.get('width')) or (nombre(p.get('lanes')) * 3.2 + 2.5 if nombre(p.get('lanes')) else LARG.get(h, 5 if 'railway' in p else 3)); G.setdefault((h or p.get('railway'), p.get('name') or '', p.get('layer') or '1', round(l, 1)), []).append(g)
    P = []; manque = 0; liste = []
    for (h, nom, c, l), gs in G.items():
        m = linemerge(gs) if len(gs) > 1 else gs[0]
        for g in lignes(m):
            if g.length < 3: continue
            s = np.arange(0, g.length + .5, 1.); q = np.array([g.interpolate(a).coords[0][:2] for a in s]); t = q[1] - q[0]; t2 = q[-1] - q[-2]; b0 = q[0] - t / max(np.hypot(*t), 1e-6) * np.array([[1.5], [3], [4.5]]); b1 = q[-1] + t2 / max(np.hypot(*t2), 1e-6) * np.array([[1.5], [3], [4.5]])
            y = L.pont(q[:, 0], q[:, 1]); sol = L.sol(q[:, 0], q[:, 1]); bout = lambda b: float(np.nanmedian([a if np.isfinite(a) else e for a, e in zip(L.pont(b[:, 0], b[:, 1]), L.sol(b[:, 0], b[:, 1]))])); ok = np.isfinite(y); S = np.r_[-1.5, s[ok], g.length + 1.5]; Y = np.r_[bout(b0), y[ok], bout(b1)]; v = np.interp(s, S, Y); trou = ~ok & (v - sol > .5) & ~centre(q[:, 0], q[:, 1])
            if trou.sum() < 3: continue
            if ok.sum() < 3 and (np.abs(np.diff(Y)) > .16 * g.length + 1).any(): continue                                   # bouts incohérents : on ne devine pas
            manque += int(trou.sum()); liste.append((round(float(trou.sum())), nom or h, h, round(float(q[trou][0, 0])), round(float(q[trou][0, 1])))); P += [(a, b, w, l / 2 + .4) for (a, b), w in zip(q[trou], v[trou])]
    if not RAPIDE: print(len(G), 'groupes de voies sur ponts,', len(liste), 'à compléter,', manque, 'm ;', sorted(liste, reverse=True)[:14])
    if agit and P:
        P = np.array(P); T = cKDTree(P[:, :2]); R = P[:, 3].max(); n = 0
        for I, J in {secteur(a + dx, b + dz) for a, b in P[:, :2] for dx in (-R, 0, R) for dz in (-R, 0, R)} & F:
            if 0 <= I <= 3 and 0 <= J <= 5: continue
            f = LAS + f'relief/r_{I}_{J}.npz'; d = dict(np.load(f)); ox, oz = origine(I, J); k = [i for i in T.query_ball_point((ox + 256, oz + 256), 256 * 1.42 + R)]
            if not k: continue
            q = P[k]; X, Z = np.meshgrid(np.arange(513) + ox, np.arange(513) + oz); m = np.zeros((513, 513), bool)
            for a, b, w, r in q: i0, i1, j0, j1 = max(int(a - ox - r), 0), min(int(a - ox + r) + 2, 513), max(int(b - oz - r), 0), min(int(b - oz + r) + 2, 513); m[j0:j1, i0:i1] = True
            j, i = np.nonzero(m & ~np.isfinite(d['p']) & ~centre(X, Z)); e, a = cKDTree(q[:, :2]).query(np.c_[X[j, i], Z[j, i]]); ok = (e <= q[a, 3]) & (q[a, 2] - d['h'][j, i] > .15); p = d['p'].copy(); p[j[ok], i[ok]] = q[a[ok], 2]; d['p'] = np.round(p, 3).astype(np.float32); sauve(f, **d); n += int(ok.sum())
        print('tabliers ajoutés :', n, 'm2'); L = Lecteur()
    if agit:
        for passe in (1, 2):
            T, B = repare(V); print('passe', passe, ': creux comblés sous les rues', peint(T, 'p'), 'm2, bosses rabotées', peint(B, 'h'), 'm2', flush=True)
        L = Lecteur()
    # contrôle : on suit chaque rue carrossable à l'air libre, sur le sol ou le tablier
    E = []; km = 0; F = set(fins())
    for nom, h, pont, l, q, a, b in mesures(L, V):
        y, o = profil(a, b, pont, .5); km += len(q) / 2000; e = np.zeros(len(y)); e[2:] = y[2:] - y[:-2]
        for i in np.nonzero(np.abs(e) > .45)[0]:
            if secteur(*q[i]) in F and abs(e[i]) >= np.abs(e[max(0, i - 6):i + 7]).max(): E.append(dict(x=round(float(q[i, 0]), 1), z=round(float(q[i, 1]), 1), saut=round(float(e[i]), 2), nom=nom, genre=h, pont=bool(pont)))
    E = list({(round(e['x']) // 3, round(e['z']) // 3): e for e in E}.values()); C = [e for e in E if centre(e['x'], e['z'])]; H = [e for e in E if not centre(e['x'], e['z'])]; ecrit_json(LAS + 'controle_rues.json', H); v = lambda L_: [e for e in L_ if e['genre'] != 'service']
    print(round(km), 'km de rues suivies : ressauts de plus de 45 cm sur un mètre : centre', len(v(C)), '(et', len(C) - len(v(C)), 'dessertes privées), ailleurs', len(v(H)), '(et', len(H) - len(v(H)), ') ; les pires :', [(e['saut'], e['nom'][:28], e['genre'][:6], round(e['x']), round(e['z'])) for e in sorted(v(H), key=lambda e: -abs(e['saut']))[:26]], round(time.time() - t0), 's')
RAPIDE = '--rapide' in sys.argv                                             # sans refaire la liste des ponts
if __name__ == '__main__': principal('--controle' not in sys.argv)
