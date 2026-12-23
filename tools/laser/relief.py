"""Relief de toute la ville, secteur par secteur, du centre vers les bords.
usage : relief.py [--duree 200] [--secteurs="5,2 -2,1"]       code de sortie 3 = pas fini
Version 2 (calcule2) : points de sol du laser 2023 (dalles.py, 20 par m2) s'il est là, sinon 2018 (sol2018.py, 4 par m2), et points levés des géomètres ; toute la ville : tools/ferme/laser.sh. Version 1 (calcule) : modèle de terrain 2018 calé sur les points levés ; elle sert encore à boucher les grands trous.
Entrées : laser 2023 réduit (dalles/) là où il est là, sinon modèle de terrain 2018 (tin/h_1m.npy), laser 2018 au-delà (ept/h_2m.npy) ; points levés du plan à 10 cm (pcrs/points.npz) ; tabliers des maquettes (ponts/).
Sorties : /home/claude/raw/laser/relief/r_I_J.npz (1 m : h, p, eau, src ; x0, z0) et relief/pk/r_I_J.pk (2 m), publié par publie.py.
Au centre (relief.pk de l'équipe RUES), les valeurs sont reprises telles quelles ; le raccord se fait au-dehors, sur 32 m."""
import time, argparse, pickle, shapely
import cv2, numba as nb
from scipy import ndimage as ndi
from commun import *
from outils import *
import eaux, paquet
VERSION = 2; M = 64; N = COTE + 1 + 2 * M; R = LAS + 'relief/'; PK = R + 'pk/'
LARGEUR = {'motorway': 11, 'trunk': 11, 'primary': 10, 'secondary': 9, 'tertiary': 8, 'unclassified': 7, 'residential': 6.5, 'living_street': 5.5, 'service': 4, 'pedestrian': 6, 'cycleway': 3, 'busway': 6}
def nombre(v, d=None):
    try: return float(str(v).replace(',', '.').replace('m', '').split(';')[0].strip())
    except (ValueError, TypeError): return d
def fenetre(G, gx0, gz0, pas, x0, z0, n, vide=np.nan):
    """morceau n x n (pas de la grille) d'une grille générale, complété par du vide au bord"""
    o = np.full((n, n), vide, np.float32); i = int(round((x0 - gx0) / pas)); j = int(round((z0 - gz0) / pas)); a, b = max(i, 0), max(j, 0); c, d = min(i + n, G.shape[1]), min(j + n, G.shape[0])
    if c > a and d > b: o[b - j:d - j, a - i:c - i] = G[b:d, a:c]
    return o

class Sources:
    """ce qui sert à tous les secteurs, chargé une fois"""
    def __init__(s):
        f = LAS + 'tin/h_1m.npy'; s.tin = np.load(f, mmap_mode='r') if os.path.exists(f) else None           # version 1 seulement (tin.py, ept.py et fond.py les refont)
        f = LAS + 'ept/h_2m.npy'; s.ept = np.load(f, mmap_mode='r') if os.path.exists(f) else None
        s.p = np.load(LAS + 'pcrs/points_p.npy', mmap_mode='r'); s.deb = np.load(LAS + 'pcrs/points_debut.npy'); s.eaux = eaux.lit()
        f = LAS + 'ponts/tabliers.pkl'; s.ponts = pickle.load(open(f, 'rb')) if os.path.exists(f) else tabliers(f)
        f = LAS + 'osm/chaussees.pkl'; s.voies = pickle.load(open(f, 'rb')) if os.path.exists(f) else axes(f)
        d = paquet.lit(RAC + '/public/ville/relief.pk'); m = d['meta']; s.cm = m; forme = (m['nz'], m['nx'])
        s.ch = np.frombuffer(d['h'], np.int16).reshape(forme); s.cp = np.frombuffer(d['p'], np.int16).reshape(forme); s.ck = np.frombuffer(d['k'], np.uint8).reshape(forme)
        s.ct = np.frombuffer(d['t'], np.int8).reshape((m['nz'] - 1) * 2 + 1, (m['nx'] - 1) * 2 + 1)
    @functools.cached_property
    def _c(s): c = np.load(RAW + 'relief_1m.npz'); return c['h'], c['p']
    @property
    def h1(s): return s._c[0]
    @property
    def p1(s): return s._c[1]
    def points(s, x0, z0, x1, z1):
        I, J = secteur(x0, z0); K, L = secteur(x1, z1); nI = I1 - I0 + 3; q = [s.p[s.deb[k]:s.deb[k + 1]] for j in range(max(J, J0 - 1), min(L, J1 + 1) + 1) for i in range(max(I, I0 - 1), min(K, I1 + 1) + 1) for k in ((j - J0 + 1) * nI + i - I0 + 1,)]
        q = np.concatenate(q) if q else np.zeros((0, 3), np.float32); return q[(q[:, 0] > x0) & (q[:, 0] < x1) & (q[:, 1] > z0) & (q[:, 1] < z1)]
def tabliers(f):
    """triangles des tabliers de ponts des maquettes 2018 : [(boîte, (n,3,3) x, y NGF - 168, z)]"""
    L, vus = [], set()
    for a in range(1, 10):
        g = LAS + f'ponts/pont_{a}.pkl'
        for ob in pickle.load(open(g, 'rb')) if os.path.exists(g) else []:
            T = np.array([s['rings'][0][[0, i, i + 1]] for s in ob['surfs'] for i in range(1, len(s['rings'][0]) - 2)], np.float64)
            if not len(T): continue
            q = T.reshape(-1, 3); c = tuple(q.min(0).round(1)); e = np.ptp(q, 0)
            if c in vus or e[0] + e[2] < 12: continue
            vus.add(c); T[:, :, 1] -= Y0; L.append(((q[:, 0].min(), q[:, 2].min(), q[:, 0].max(), q[:, 2].max()), T))
    pickle.dump(L, open(f, 'wb')); return L
def axes(f):
    """axes des voies où l'on roule : [(boîte, largeur, points, pont, tunnel)]"""
    import osm; L = []
    for p, g in osm.lit('voies'):
        h = p.get('highway', '').replace('_link', '')
        if g.geom_type != 'LineString' or h not in LARGEUR: continue
        l = nombre(p.get('width')) or (nombre(p.get('lanes'), 0) * 3.1 + 1 if nombre(p.get('lanes')) else LARGEUR[h]); L.append((g.bounds, l, np.asarray(g.coords)[:, :2], p.get('bridge') not in (None, 'no'), p.get('tunnel') not in (None, 'no')))
    pickle.dump(L, open(f, 'wb')); return L

def masque_voies(S, x0, z0):
    m = np.zeros((N, N), np.uint8)
    for b, l, q, pont, tunnel in S.voies:
        if pont or tunnel or b[2] < x0 or b[0] > x0 + N or b[3] < z0 or b[1] > z0 + N: continue
        cv2.polylines(m, [np.round((q - [x0, z0]) * 16).astype(np.int32)], False, 1, max(1, int(round(l + 1))), shift=4)
    return m > 0
def eau_fenetre(S, x0, z0):
    """(niveau de l'eau dans chaque plan d'eau, NaN ailleurs)"""
    E = np.full((N, N), np.nan, np.float32); B = shapely.box(x0 - 2, z0 - 2, x0 + N + 2, z0 + N + 2)
    for nom, t, y, g in S.eaux:
        if g.intersects(B): E[masque(shapely.intersection(g, B), x0, z0, N, N) > 0] = y
    return E
def met_eau(H, E):
    """aplanit l'eau ; au bord, la terre un peu plus haute que l'eau reste de la terre"""
    m = np.isfinite(E)
    if not m.any(): return H, m
    d = ndi.distance_transform_edt(np.pad(m, 1, mode='edge'))[1:-1, 1:-1]; i = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True); Y = E[tuple(i)]; pres = ndi.binary_dilation(m, iterations=12)
    plan = (d > 7) | ((d > 1.5) & (H < Y + 1.1)) | (m & (H < Y + .5)); H = np.where(plan | (pres & (H < Y)), Y, H).astype(np.float32); return H, plan

def brut(S, x0, z0):
    """sol sans les ponts : (altitude, provenance 1 = modèle 2018, 2 = laser 2018, 3 = laser 2023)"""
    T = fenetre(S.tin, GX0, GZ0, 1, x0, z0, N); src = np.isfinite(T).astype(np.uint8); trou = src == 0
    if trou.any():                                                       # petits trous du modèle : bouchés de proche en proche
        lab, n = ndi.label(trou); r = ndi.maximum(ndi.distance_transform_edt(trou), lab, np.arange(n + 1)) if (~trou).any() else np.full(n + 1, 99.); r[0] = 99; petit = (r < 12)[lab]
        if petit.any(): T = np.where(petit, bouche(np.nan_to_num(T), trou, 10), T); src[petit] = 1; trou &= ~petit
    if trou.any():
        if S.ept is None: raise LookupError('laser 2018 pas encore là')
        e = fenetre(S.ept, GX0 - 512, GZ0 - 512, 2, x0, z0, N // 2 + 1); L = cv2.warpAffine(e, np.float64([[2, 0, 0], [0, 2, 0]]), (N, N), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if (~trou).any():                                                # recalé sur le modèle 2018 à la limite, sur 40 m
            dd, i = ndi.distance_transform_edt(trou, return_indices=True); ec = np.clip(cv2.blur(np.where(trou, 0, T - L).astype(np.float32), (9, 9)) / np.maximum(cv2.blur((~trou).astype(np.float32), (9, 9)), 1e-6), -2, 2); w = np.clip(1 - dd / 40, 0, 1); L = L + ec[tuple(i)] * w * w * (3 - 2 * w)
        T = np.where(trou, L, T); src[trou] = 2
    return T.astype(np.float32), src
def cale(S, H, x0, z0):
    """ramène le modèle 2018 (± 0,3 m) sur les points levés du plan à 10 cm"""
    p = S.points(x0, z0, x0 + N - 1, z0 + N - 1)
    if len(p) < 10: return H, 0
    u, v = p[:, 0] - x0, p[:, 1] - z0; d = p[:, 2] - bil(H, u, v); k = np.abs(d) < .9
    if k.sum() < 10: return H, 0
    return H + champ(u[k], v[k], np.clip(d[k], -.7, .7), H.shape), int(k.sum())

def tablier(S, H, E, x0, z0, P0=None):
    P = np.full((N, N), np.nan, np.float32)
    for b, T in S.ponts:
        if b[2] > x0 and b[0] < x0 + N and b[3] > z0 and b[1] < z0 + N:
            if P0 is None: tri_haut(T, P, x0, z0); continue
            Q = np.full((N, N), np.nan, np.float32); tri_haut(T, Q, x0, z0); k = np.isfinite(Q); vu = np.isfinite(P0[k]).mean() if k.any() else 1
            if vu < .4: P = np.where(k & ~np.isfinite(P0), Q, P)                                      # tablier que le laser n'a pas classé : celui de la maquette
    if P0 is not None: P = np.where(np.isfinite(P0), P0, P)
    if not np.isfinite(P).any(): return P
    P[P < H + .05] = np.nan; ok = np.isfinite(P); ok = grandes(ok, 60)
    if not ok.any(): return np.full_like(P, np.nan)
    P = np.where(ok, bilateral(np.where(ok, P, 0), ok.astype(np.uint8), 9, 4., .6), np.nan)
    A = grandes(ok & (np.nan_to_num(P, nan=-99) - H > .3), 60); eau = np.isfinite(E) & (H < np.nan_to_num(E, nan=-99) + 1.5)     # culées : le tablier s'arrête où il touche la terre, et la rejoint en pente douce sur 10 m
    terre = ~A & ~eau & ndi.binary_dilation(A, iterations=3) & (np.abs(np.nan_to_num(P, nan=1e6) - H) < 1.2) | (~A & ok)
    if terre.any(): d, i = ndi.distance_transform_edt(~terre, return_indices=True); w = np.clip(1 - (d - 1) / 10, 0, 1); w = w * w * (3 - 2 * w); q = H[tuple(i)] - P; P = P + np.where(np.abs(q) < 1.5, q * w, 0)
    return np.where(A, P, np.nan).astype(np.float32)
def grandes(m, aire):
    lab, n = ndi.label(m)
    if not n: return m
    s = np.bincount(lab.ravel()); g = s >= aire; g[0] = False
    for b in (lab[0], lab[-1], lab[:, 0], lab[:, -1]): g[b] = True
    g[0] = False; return g[lab]

def raccord(S, H, P, x0, z0):
    """valeurs de l'équipe RUES au centre ; au-dehors, l'écart au bord s'efface : les détails sur 3 m, l'écart moyen sur 32 m"""
    cx0, cz0, cx1, cz1 = CENTRE
    if getattr(S, 'sans_centre', False) or x0 > cx1 + 40 or z0 > cz1 + 40 or x0 + N < cx0 - 40 or z0 + N < cz0 - 40: return H, P, np.zeros(H.shape, bool)
    x = np.arange(N) + x0; z = np.arange(N) + z0; X = np.clip(x, cx0, cx1); Z = np.clip(z, cz0, cz1); C = S.h1[(Z - cz0)[:, None], (X - cx0)[None]]; Q = S.p1[(Z - cz0)[:, None], (X - cx0)[None]]
    dedans = ((z >= cz0) & (z <= cz1))[:, None] & ((x >= cx0) & (x <= cx1))[None]; d = np.hypot((x - X)[None], (z - Z)[:, None]); f = lambda r: (lambda w: w * w * (3 - 2 * w))(np.clip(1 - d / r, 0, 1))
    iz, ix = np.clip(Z - z0, 0, N - 1), np.clip(X - x0, 0, N - 1); e = C - H[iz[:, None], ix[None]]; e = np.where(np.abs(e) < 2.5, e, 0).astype(np.float32); bord = dedans & (cv2.erode(dedans.astype(np.uint8), np.ones((3, 3), np.uint8), borderType=cv2.BORDER_REPLICATE) == 0) if dedans.any() else None
    if bord is not None and bord.any():
        g = np.where(bord, C - H, 0).astype(np.float32); g = np.where(np.abs(g) < 2.5, g, 0); w = bord.astype(np.float32); m = cv2.GaussianBlur(g, (0, 0), 9) / np.maximum(cv2.GaussianBlur(w, (0, 0), 9), 1e-5); m = m[iz[:, None], ix[None]]
    else: m = e
    H2 = np.where(dedans, C, H + m * f(32) + (e - m) * f(3)); return H2.astype(np.float32), np.where(dedans, Q, P).astype(np.float32), dedans

def calcule(S, I, J):
    ox, oz = origine(I, J); x0, z0 = ox - M, oz - M; t = time.time()
    H, src = brut(S, x0, z0); E = eau_fenetre(S, x0, z0); H, npts = cale(S, H, x0, z0); eau = np.isfinite(E)
    H = bosses(H, 11, .45, 90, eau); H, plan = met_eau(H, E)
    v = masque_voies(S, x0, z0); m = np.ones((N, N), np.uint8); m[v] = 2; m[plan] = 0
    H = bilateral(H, m, 5, 2.2, .35); r = (m == 2).astype(np.uint8) * 2; H = bilateral(H, r, 9, 4.5, .45); H = bilateral(H, m, 3, 1.3, .3)
    P = tablier(S, H, E, x0, z0); H, plan = met_eau(H, E); H, P, dedans = raccord(S, H, P, x0, z0)
    s = slice(M, M + COTE + 1); H, P, E, src, plan, dedans = (a[s, s] for a in (H, P, E, src, plan, dedans)); E = np.where(plan | (dedans & (H <= -5.995)), np.where(np.isfinite(E), E, -6.), np.nan).astype(np.float32); src = np.where(dedans, 1, src).astype(np.uint8)
    return dict(h=np.round(H, 3).astype(np.float32), p=np.round(P, 3).astype(np.float32), eau=E, src=src, x0=ox, z0=oz, pas=1), npts, time.time() - t
@nb.njit(cache=True)
def noeuds(s, n, N, tol):
    """médianes au pas de 0,5 m -> nœuds de 1 m : moyenne des cases voisines à la même hauteur que la case du nœud (les murs restent francs)"""
    o = np.full((N, N), np.nan, np.float32); v = np.empty(25); w = np.empty(25); L = s.shape[0]
    for j in range(N):
        for i in range(N):
            for R in (1, 2):
                m = 0; c = -1
                for b in range(max(0, 2 * j - R), min(L, 2 * j + R + 1)):
                    for a in range(max(0, 2 * i - R), min(L, 2 * i + R + 1)):
                        if s[b, a] == -32768: continue
                        d = abs(a - 2 * i) + abs(b - 2 * j)
                        if d == 0: c = m
                        v[m] = s[b, a] * .01; w[m] = min(n[b, a], 4) * (4. if d == 0 else 2. if d == 1 else 1. if d == 2 else .4); m += 1
                if m >= 2: break
            if m == 0: continue
            r = v[c] if c >= 0 else np.sort(v[:m])[m // 2]; S = 0.; W = 0.
            for k in range(m):
                if abs(v[k] - r) <= tol: S += v[k] * w[k]; W += w[k]
            o[j, i] = S / W
    return o
def marche(S, I, J, x0, z0):
    """hauteur des trottoirs au-dessus de la chaussée (à retrancher) : couches t et k de RUES si elles sont faites, sinon 12 cm hors des chaussées officielles"""
    R = S.chaussees.image(x0, z0, N); d = cv2.distanceTransform(1 - R, cv2.DIST_L2, 5)[::4, ::4] / 4; m = .12 * np.clip(d / .6, 0, 1); f = RAW + f'eq_rues/tk/{I}_{J}.npz'
    if os.path.exists(f): q = np.load(f); t = q['t'].astype(np.float32) * .02; k = cv2.resize(q['k'].astype(np.float32) / 1000, (513, 513), interpolation=cv2.INTER_LINEAR); m[M:M + 513, M:M + 513] = np.where(t > 0, k * np.minimum(1, t / .08), 0)
    return m.astype(np.float32), d < .3
def dessous(S, G, P, x0, z0):
    """rues qui passent sous un tablier : on prolonge leur profil d'un bout à l'autre de l'ombre du pont"""
    from scipy.spatial import cKDTree
    trou = ~np.isfinite(G); q = []; 
    if not (trou & np.isfinite(P)).any(): return G
    ombre = cv2.dilate((trou & np.isfinite(P)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    for b, l, c, pont, tunnel in S.voies:
        if pont or b[2] < x0 or b[0] > x0 + N or b[3] < z0 or b[1] > z0 + N: continue
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; s = np.arange(0, d[-1], 1.); u = np.interp(s, d, c[:, 0]) - x0; v = np.interp(s, d, c[:, 1]) - z0; i, j = np.round(u).astype(int), np.round(v).astype(int); k = (i >= 0) & (j >= 0) & (i < N) & (j < N)
        if k.sum() < 4 or not ombre[j[k], i[k]].any(): continue
        y = np.full(len(s), np.nan); y[k] = G[j[k], i[k]]; ok = np.isfinite(y)
        if not ok.any(): continue
        z = np.interp(s, s[ok], y[ok]); g = k & ~ok; q += [(u[a], v[a], z[a], l / 2 + 2) for a in np.nonzero(g)[0]]
    if not q: return G
    q = np.array(q); j, i = np.nonzero(trou & ombre); d, k = cKDTree(q[:, :2]).query(np.c_[i, j]); m = d <= q[k, 3]; G = G.copy(); G[j[m], i[m]] = q[k[m], 2]; return G
def calcule2(S, I, J):
    ox, oz = origine(I, J); x0, z0 = ox - M, oz - M; t = time.time(); F = S.nuage.fenetre((I, J)); import dalles as DA
    V = DA.fenetre(x0, z0, N - 1, ('sol', 'soln')); p23 = 0.
    if V is not None:                                                      # laser 2023, cinq fois plus dense et plus récent : il passe devant, 2018 bouche ses trous
        m = V['sol'] != DA.RIEN; deux = m & (F['sol'] != DA.RIEN) & (F['soln'] > 1) & (V['soln'] > 2); e = V['sol'].astype(np.int32) - F['sol']; e = e[deux & (np.abs(e) < 40)]; dz = int(np.median(e)) if len(e) > 500 else 0
        vide = cv2.blur((~m).astype(np.float32), (9, 9)) > .97                # 2018 ne sert que là où 2023 n'a rien sur 4 m (chantiers fermés, nouveaux bâtiments exclus plus loin)
        F['sol'] = np.where(m, V['sol'], np.where(vide & (F['sol'] != DA.RIEN), F['sol'] + dz, DA.RIEN)).astype(np.int16); F['soln'] = np.where(m, V['soln'], np.where(vide, F['soln'], 0)).astype(np.uint8); p23 = float(m[M * 2:-M * 2, M * 2:-M * 2].mean())
    G = noeuds(F['sol'], F['soln'], N, .12); P0 = noeuds(F['pont'], F['pontn'], N, .3); mch, rue = marche(S, I, J, x0, z0); G -= mch
    k = np.isfinite(P0); k2 = cv2.morphologyEx(k.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) > 0; k2 = grandes(k2 & (cv2.blur(k.astype(np.float32), (7, 7)) > .3), 25); P0 = np.where(k2, bouche(np.nan_to_num(P0), ~k, 6, (4, 2)), np.nan) if k.any() else P0      # voitures et lampadaires sur les ponts
    E = eau_fenetre(S, x0, z0); eau = np.isfinite(E); G = np.where(eau & ~(G > np.nan_to_num(E, nan=-99) + .5), E, G); part = float(np.isfinite(G).mean()); G = dessous(S, G, P0, x0, z0); trou = ~np.isfinite(G)
    if trou.mean() > .9: raise LookupError('presque aucun point de sol')
    dd = ndi.distance_transform_edt(trou); H = bouche(np.nan_to_num(G), trou, 30)
    H = bosses(H, 5, .5, 14, eau); p = S.points(x0, z0, x0 + N - 1, z0 + N - 1); n = 0
    if len(p) > 10:                                                        # points levés : au centimètre, dans les rues
        u, v = p[:, 0] - x0, p[:, 1] - z0; d = p[:, 2] - bil(mch, u, v) - bil(H, u, v); k = np.abs(d) < np.where(dd[np.round(v).astype(int), np.round(u).astype(int)] > 2, .8, .3); n = int(k.sum())
        if n > 10: H = H + champ(u[k], v[k], np.clip(d[k], -.6, .6), H.shape, (1.5, 4), .04)
    H, plan = met_eau(H, E); m = np.ones((N, N), np.uint8); m[rue] = 2; m[plan] = 0; H = bilateral(H, m, 2, 1., .1, .6); H = bilateral(H, (m == 2).astype(np.uint8) * 2, 4, 2.2, .09); P = tablier(S, H, E, x0, z0, P0); H, plan = met_eau(H, E); H, P, dedans = raccord(S, H, P, x0, z0)
    s = slice(M, M + COTE + 1); H, P, E, plan, dedans = (a[s, s] for a in (H, P, E, plan, dedans)); E = np.where(plan | (dedans & (H <= -5.995)), np.where(np.isfinite(E), E, -6.), np.nan).astype(np.float32); src = np.where(dedans, 1, 3 if p23 > .1 else 2).astype(np.uint8)
    return dict(h=np.round(H, 3).astype(np.float32), p=np.round(P, 3).astype(np.float32), eau=E, src=src, x0=ox, z0=oz, pas=1, part=round(part, 3), part23=round(p23, 3)), n, time.time() - t
def version(I, J):
    f = PK + f'r_{I}_{J}.pk'; t = RAW + f'eq_rues/tk/{I}_{J}.npz'
    if os.path.exists(f) and os.path.exists(t) and os.path.getmtime(t) > os.path.getmtime(f): return 1                  # trottoirs mesurés arrivés depuis : à refaire
    try: return paquet.lit(f)['meta']['version'] if os.path.exists(f) else 0
    except Exception: return 0
def ecrit_pk(S, I, J, d):
    """paquet du jeu, au pas de 2 m ; au centre, mêmes octets que relief.pk, trottoirs compris"""
    ox, oz = origine(I, J); h = np.round(d['h'][::2, ::2] * 100).astype(np.int16); p = d['p'][::2, ::2]; p = np.where(np.isfinite(p), np.round(np.nan_to_num(p) * 100), -32768).astype(np.int16); m = S.cm; it = {}
    i, j = (ox - m['x0']) // 2, (oz - m['z0']) // 2; n = COTE // 2 + 1; a, b = max(0, -i), min(n, m['nx'] - i); c, e = max(0, -j), min(n, m['nz'] - j)
    if getattr(S, 'sans_centre', False): b = a
    if b > a and e > c: h[c:e, a:b] = S.ch[c + j:e + j, a + i:b + i]; p[c:e, a:b] = S.cp[c + j:e + j, a + i:b + i]
    f = RAW + f'eq_rues/tk/{I}_{J}.npz'
    if os.path.exists(f): q = np.load(f); it = {'t': (q['t'], 'bin.gz'), 'k': (q['k'], 'bin.gz')}
    g = RAC + f'/public/ville/relief/r_{I}_{J}.pk'
    if b - a > 1 and e - c > 1 and os.path.exists(g):                       # partie du centre : trottoirs actuellement en service (RUES les change elle-même, tk_relief.py)
        v = paquet.lit(g)
        if 't' in v: t = np.frombuffer(v['t'], np.int8).reshape(513, 513).copy(); k = np.frombuffer(v['k'], np.uint8).reshape(n, n).copy(); w = 2 * b - 1; q = it.get('t', (t,))[0], it.get('k', (k,))[0]; t[:, w:] = q[0][:, w:]; k[:, b:] = q[1][:, b:]; it = {'t': (t, 'bin.gz'), 'k': (k, 'bin.gz')}
    e = d['eau'][::2, ::2]; noms = niveaux(S, ox, oz); y = [q[1] for q in noms]
    meta = dict(I=I, J=J, pas=2, n=n, ech=.01, version=VERSION, source=int(np.bincount(d['src'].ravel(), minlength=4).argmax())); 
    if np.isfinite(e).any() and y: meta['eau'] = y[0]; meta['eaux'] = noms
    out = {'meta': (meta, 'json'), 'h': (h, 'bin.gz')}
    if (p > -32768).any(): out['p'] = (p, 'bin.gz')
    out.update(it); os.makedirs(PK, exist_ok=True); f = PK + f'r_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', out); os.replace(f + '.tmp', f); return os.path.getsize(f)
def niveaux(S, ox, oz):
    B = shapely.box(ox, oz, ox + COTE, oz + COTE); L = [(shapely.intersection(g, B).area, n, y) for n, t, y, g in S.eaux if g.intersects(B)]; return [[n, y] for a, n, y in sorted(L, reverse=True) if a > 40]
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--duree', type=float, default=200); q.add_argument('--secteurs'); q.add_argument('--un', action='store_true', help='trois secteurs : une douzaine de secondes de processeur, sans passer par la file'); q.add_argument('--centre', action='store_true', help='version 2 des 30 secteurs du centre, à part, dans relief/centre2/'); a = q.parse_args(); t0 = time.time()
    if a.centre: globals().update(PK=LAS + 'relief/centre2/', R=LAS + 'relief/centre2/')
    L = [tuple(int(v) for v in s.split(',')) for s in a.secteurs.split()] if a.secteurs else [(I, J) for I in range(5) for J in range(6) if version(I, J) < VERSION] if a.centre else [s for s in fins() if version(*s) < VERSION and not (0 <= s[0] <= 3 and 0 <= s[1] <= 5)]; a.un or print(len(L), 'secteurs à faire', flush=True)
    if not L: sys.exit()
    import sol2018, chaussee
    S = Sources(); S.chaussees = chaussee.Chaussees(S.voies); S.nuage = sol2018.Nuage(L); S.sans_centre = a.centre
    for i, (I, J) in enumerate(L):
        if time.time() - t0 > a.duree: S.nuage.ex.shutdown(wait=False, cancel_futures=True); sys.exit(3)
        if a.un and i > 2: S.nuage.ex.shutdown(wait=False, cancel_futures=True); sys.exit(3)
        for q in L[i:i + 2]: S.nuage.prepare(q)
        fe = LAS + 'echecs_relief.json'; ec = json.load(open(fe)) if os.path.exists(fe) else {}
        try:
            if ec.get(f'{I}_{J}', 0) >= 3: raise LookupError('trois échecs')
            ecrit_json(fe, {**ec, f'{I}_{J}': ec.get(f'{I}_{J}', 0) + 1}); d, n, t = calcule2(S, I, J); ecrit_json(fe, ec)       # compté d'avance : un processus tué compte aussi
        except LookupError as e: print(f'{I}_{J}', 'version 1 gardée :', e, flush=True); d = dict(np.load(R + f'r_{I}_{J}.npz')); n = t = 0
        sauve(R + f'r_{I}_{J}.npz', **d); o = ecrit_pk(S, I, J, d); S.nuage.fini((I, J))
        print(f'{I}_{J}', 'h', round(float(d['h'].min()), 1), round(float(d['h'].max()), 1), 'eau', round(float(np.isfinite(d['eau']).mean()), 2), 'ponts', int(np.isfinite(d['p']).sum()), 'points levés', n, 'sol vu', d.get('part'), o // 1024, 'Ko', round(t, 1), 's', flush=True)
