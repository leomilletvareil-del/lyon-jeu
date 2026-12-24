"""Ouvrages d'art à la bonne hauteur, hors du centre. Le laser classe « sol » le ballast et beaucoup de tabliers, et mêle au bord des ponts des points du dessus et du dessous. Pour chaque pont d'OpenStreetMap :
1. le tablier est refait le long de son axe (hauteurs mesurées, écarts retirés, trous comblés, jusqu'à la terre ferme) ;  2. la rue, la voie ferrée ou le quai qui passe dessous retrouve son niveau, en ligne droite entre ses deux sorties ;
3. les bords à mi-hauteur et les petits morceaux de tablier sans pont sont retirés.
usage : dessous.py [--pose] [--zone=x0,z0,x1,z1 : seulement ces secteurs, pour essayer]     part de relief/avant_dessous/ s'il existe, sinon de relief/ ; écrit relief/essai/ (npz et pk) ; --pose : installe l'essai (relief/, relief/pk/ et public/ville/relief/, trottoirs de RUES gardés)
suite : roues.mjs --relief raw/laser/relief/essai/pk     sorties : relief/essai/dessous.json (secteurs changés, croisements)"""
import sys; POSE = '--pose' in sys.argv; ZONE = next(([float(v) for v in a[7:].split(',')] for a in sys.argv if a.startswith('--zone=')), None); sys.argv = sys.argv[:1] + ['--rapide']
import time, shutil, pickle, glob, cv2, shapely, shapely.ops, osm, paquet
import numba as nb
import ouvrages as O
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.ops import linemerge
from commun import *
from lecteur import Lecteur
R = LAS + 'relief/'; AV = R + 'avant_dessous/'; ES = R + 'essai/'; CACHE = LAS + 'osm/ouvrages.pkl'; LIBRE, NE = 2.2, 25                      # hauteur libre minimale sous un pont ; mètres suivis au-delà de chaque bout
NON = ('abandoned', 'razed', 'disused', 'proposed', 'construction', 'platform', 'corridor', 'elevator', 'station', 'turntable')
def voies():
    """ponts [(ligne, largeur, étage, nom, genre)] et voies au sol [(ligne, largeur, nom, genre)] d'OpenStreetMap, bouts à bouts réunis"""
    if os.path.exists(CACHE) and os.path.getmtime(CACHE) > os.path.getmtime(LAS + 'osm/voies.pkl'): return pickle.load(open(CACHE, 'rb'))
    A = shapely.union_all([shapely.box(*origine(*s), origine(*s)[0] + 512, origine(*s)[1] + 512) for s in fins()]).buffer(60); shapely.prepare(A); P, S = {}, {}
    for p, g in osm.lit('voies'):
        if g.geom_type != 'LineString' or not ('highway' in p or 'railway' in p) or p.get('railway') in NON or p.get('highway') in NON or p.get('indoor') == 'yes' or g.length < .5 or not A.intersects(g): continue
        h = p.get('highway', '').replace('_link', '') or p['railway']; n = O.nombre(p.get('lanes')); nom = p.get('name') or p.get('ref') or ''; pont = p.get('bridge') not in (None, 'no')
        if pont: P.setdefault((h, nom, int(O.nombre(p.get('layer')) or 1), round(O.nombre(p.get('width')) or (n * 3.2 + 2.5 if n else O.LARG.get(h, 5 if 'railway' in p else 3)), 1)), []).append(g)
        elif p.get('tunnel') in (None, 'no') and p.get('covered') != 'yes' and h != 'steps' and ('railway' in p or h in O.LARG): S.setdefault((h, nom, round(O.nombre(p.get('width')) or (n * 3.2 + 1.5 if n else O.LARG.get(h, 3)), 1)), []).append(g)
    f = lambda L: lignes(linemerge(L)) if len(L) > 1 else [L[0]]
    r = [(g, l, c, n, h) for (h, n, c, l), L in P.items() for g in f(L) if g.length >= 3], [(g, l, n, h) for (h, n, l), L in S.items() for g in f(L)]; pickle.dump(r, open(CACHE, 'wb')); return r
def points(g, pas): return shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(0, g.length + pas / 2, pas)))
@nb.njit(cache=True)
def niveaux(A, H, haut):
    """hauteurs possibles d'un tablier à chaque pas : les niveaux distincts mesurés dans la largeur, puis le sol ; et le prix de chacun"""
    n = len(A); Y = np.full((n, 5), np.nan); K = np.zeros((n, 5))
    for i in range(n):
        v = np.sort(A[i][np.isfinite(A[i])]); m = 0; Y[i, 4] = H[i]; K[i, 4] = .03 if len(v) == 0 else .12
        if haut[i] or len(v) == 0: continue
        a = 0
        for b in range(1, len(v) + 1):
            if b == len(v) or v[b] - v[b - 1] > .3:
                if m < 4: Y[i, m] = np.median(v[a:b]); K[i, m] = .02 + .1 * (1 - (b - a) / A.shape[1]); m += 1
                a = b
    return Y, K
@nb.njit(cache=True)
def chemin(Y, K, pente=.1, vide=.12, loin=70):
    """le chemin le plus régulier d'un bout à l'autre du pont ; il peut sauter par-dessus un trou de mesure. Hauteurs retenues, NaN ailleurs"""
    n, m = Y.shape; C = np.full((n, m), 1e18); R = np.full((n, m), -1, np.int64)
    for i in range(n):
        for k in range(m):
            if not np.isfinite(Y[i, k]): continue
            b = i * vide; r = -1
            for j in range(max(0, i - loin), i):
                for q in range(m):
                    if C[j, q] > 1e17: continue
                    v = C[j, q] + (i - j - 1) * vide + max(0., abs(Y[i, k] - Y[j, q]) - pente * (i - j))
                    if v < b: b = v; r = j * m + q
            C[i, k] = b + K[i, k]; R[i, k] = r
    o = np.full(n, np.nan); b = 1e18; r = -1
    for i in range(n):
        for k in range(m):
            v = C[i, k] + (n - 1 - i) * vide
            if v < b: b = v; r = i * m + k
    while r >= 0: i, k = r // m, r % m; o[i] = Y[i, k]; r = R[i, k]
    return o
def tablier(A, H, haut):
    """hauteur du tablier tous les mètres, bouts compris. A : tabliers mesurés dans la largeur ; H : sol dans l'axe ; haut : sous un pont plus haut"""
    y = chemin(*niveaux(A, H, haut)); ok = np.isfinite(y)
    if ok.sum() < 4: return None
    i = np.arange(len(y)); return ndi.gaussian_filter1d(ndi.median_filter(np.interp(i, i[ok], y[ok]), 5, mode='nearest'), 1.5, mode='nearest')
def tabliers(P, L, F):
    """[(points, hauteurs, demi-largeur, étage, bout solide avant, après, indice)]"""
    B = []; X = []; O_ = []
    for n_, (g, l, c, nom, h) in enumerate(P):
        q = points(g, 1.); bouts = []
        for e, p_, u in ((F(n_)[0][::-1], q[0], q[0] - q[1]), (F(n_)[2], q[-1], q[-1] - q[-2])):      # au-delà du pont : la rue qui le continue, ou tout droit
            u = u / max(np.hypot(*u), 1e-6); c_ = np.concatenate([p_[None], e]); l_ = shapely.LineString(c_).length if len(c_) > 1 else 0.; c_ = c_ if l_ >= NE + .5 else np.concatenate([c_, (c_[-1] + (u if len(c_) < 2 else (c_[-1] - c_[-2]) / max(np.hypot(*(c_[-1] - c_[-2])), 1e-6)) * (NE + 1 - l_))[None]])
            bouts.append(shapely.get_coordinates(shapely.line_interpolate_point(shapely.LineString(c_), np.arange(1, NE + 1))))
        q = np.concatenate([bouts[0][::-1], q, bouts[1]]); t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
        o = np.linspace(-1, 1, 9) * min(l / 2, 9.); X.append((q[:, None] + np.c_[-t[:, 1], t[:, 0]][:, None] * o[None, :, None]).reshape(-1, 2)); B.append(q); O_.append(o)
    FS = set(fins()); X = np.concatenate(X); p, s = L.pont(X[:, 0], X[:, 1]).reshape(-1, 9), L.sol(X[:, 0], X[:, 1]).reshape(-1, 9); i = 0; S = []; T = shapely.STRtree([g.buffer(l / 2 + .5) for g, l, *_ in P])
    for n_, ((g, l, c, nom, h), q) in enumerate(zip(P, B)):
        n = len(q); a, b = p[i:i + n], s[i:i + n]; i += n; hc = np.median(b[:, 3:6], 1); haut = np.zeros(n, bool)
        for k in T.query(g, predicate='intersects'):                          # sous un pont plus haut : ce n'est pas le nôtre qu'on a mesuré
            if P[k][2] > c: haut |= shapely.contains_xy(T.geometries[k], q[:, 0], q[:, 1])
        y = tablier(a, hc, haut)
        if y is None or not all(secteur(*c_) in FS for c_ in q[::6]): continue      # à cheval sur la limite du relief fin : on garde les mesures
        S.append((q, y, l / 2 + .3, c, bool((np.abs(hc[:NE] - y[:NE]) < .35).sum() > 3), bool((np.abs(hc[-NE:] - y[-NE:]) < .35).sum() > 3), n_))
    return S
def prolonge(S, P):
    """F(i, m) : la voie i (S puis P) suivie de m mètres au-delà de chaque bout par celles qui la continuent : (avant, elle-même, après)"""
    cle = lambda c: (round(float(c[0]), 1), round(float(c[1]), 1)); C = [np.asarray(g.coords)[:, :2] for g, *_ in list(S) + list(P)]; N = {}
    for i, c in enumerate(C):
        for k, p in enumerate(c): N.setdefault(cle(p), []).append((i, k))
    def suite(i, bout, reste):
        c = C[i] if bout else C[i][::-1]; p, u = c[-1], c[-1] - c[-2]; r = []; vu = {i}
        while reste > 1:
            u = u / max(np.hypot(*u), 1e-6); best = None
            for j, k in N.get(cle(p), []):
                if j in vu: continue
                for q in (C[j][k:], C[j][k::-1]):
                    if len(q) > 1: v = q[1] - q[0]; e = float(u @ v) / max(np.hypot(*v), 1e-6); best = (e, q, j) if e > .35 and (best is None or e > best[0]) else best
            if best is None: break
            g = shapely.LineString(best[1]); q = shapely.get_coordinates(shapely.ops.substring(g, 0, min(reste, g.length))); reste -= g.length; vu.add(best[2])
            if len(q) < 2: break
            r.append(q[1:]); p, u = q[-1], q[-1] - q[-2]
        return np.concatenate(r) if r else np.zeros((0, 2))
    return lambda i, m: (suite(i, 0, m)[::-1], C[i], suite(i, 1, m))
def croisements(P, T_, S, L, F):
    """[(x, z, niveau de la voie, rayon, sous l'emprise du pont, bosse à raboter)] pour chaque voie au sol qui passe sous un pont"""
    G = [shapely.LineString(q[NE:len(q) - NE] if len(q) > 2 * NE + 1 else q).buffer(w + 1) for q, _, w, *_ in T_]; A = shapely.STRtree(G); M = []; Q = []
    for i in np.unique(shapely.STRtree([g for g, *_ in S]).query(shapely.union_all(G), predicate='intersects')): q = points(shapely.LineString(np.concatenate(F(i, 45.))), .5); M.append((i, q)); Q.append(q)
    Z = np.concatenate(Q); a_, b_ = L.sol(Z[:, 0], Z[:, 1]), L.pont(Z[:, 0], Z[:, 1]); o = 0; R_ = []; BO = []; noms = []; KD = [cKDTree(q) for q, *_ in T_]
    for i, q in M:
        n = len(q); a, _ = O.profil(a_[o:o + n], b_[o:o + n], False, .5); o += n; g, l, nom, h = S[i]; D = np.full(n, np.nan)
        if n < 12: continue
        for k in A.query(shapely.LineString(q), predicate='intersects'):
            if (shapely.distance(P[T_[k][6]][0], shapely.points(q)) < .6).sum() > 16: continue      # la voie passe elle-même sur ce pont
            m = shapely.contains_xy(G[k], q[:, 0], q[:, 1])
            if m.any(): D[m] = np.fmax(D[m], T_[k][1][KD[k].query(q[m])[1]])
        dedans = np.isfinite(D) & (D - a > -1.5)
        if O.LARG.get(h, 0) > 4: v = np.isfinite(D) & (D - a > .3) & (D - a < LIBRE); BO += [(x, y, l / 2) for x, y in q[v]]       # rue qui longe un tablier bas : il ne déborde pas sur elle
        if not dedans.any(): continue
        lab, nb = ndi.label(ndi.binary_closing(np.pad(dedans, 40), iterations=14)[40:-40])
        for k in range(1, nb + 1):
            j = np.nonzero(lab == k)[0]; i0, i1 = max(j[0] - 6, 0), min(j[-1] + 6, n - 1)
            for _ in range(28):                                               # la bosse déborde du pont : on recule jusqu'au bas de la pente
                if i0 > 1 and a[i0] - a[i0 - 2] > .14: i0 -= 1
                if i1 < n - 2 and a[i1] - a[i1 + 2] > .14: i1 += 1
            if i1 - i0 < 4 or i1 - i0 > 300 or j[0] < 2 or j[-1] > n - 3: continue
            g0, g1 = float(np.median(a[max(0, i0 - 4):i0 + 1])), float(np.median(a[i1:i1 + 5])); r = np.arange(i0, i1 + 1); e = np.interp(r, [i0, i1], [g0, g1]); z = a[r]; d = D[r]
            if np.nanmedian(d - e) < LIBRE or abs(g1 - g0) > .1 * (i1 - i0) / 2 + .6: continue     # la voie est au niveau du pont, ou ses sorties ne se répondent pas
            bosse = (z - e).max() > .9; dans = lab[r] == k; noms.append((nom, h, round(float(q[(i0 + i1) // 2, 0])), round(float(q[(i0 + i1) // 2, 1])), round((i1 - i0) / 2), round(float((z - e).max()), 1), round(float(np.nanmedian(d - e)), 1)))
            R_ += [(x, y, w, l / 2 + (2.2 if h in O.LARG and O.LARG[h] > 4 else 1.4), float(s), float(bosse)) for (x, y), w, s in zip(q[r], e, dans)]
    return np.array(R_, float).reshape(-1, 6), noms, np.array(BO, float).reshape(-1, 3)
def soutien(p):
    """nombre de cases à la même hauteur (à 50 cm près) dans un carré de 9 m : moins de 30, c'est un arc, un câble ou un poteau"""
    v = np.where(np.isfinite(p), p, -1e3).astype(np.float32); s = np.zeros(p.shape, np.int32); q = np.pad(v, 4, constant_values=-5e3); n, m = p.shape
    for dj in range(9):
        for di in range(9): s += np.abs(q[dj:dj + n, di:di + m] - v) < .5
    return s
def melange(p):
    """cases à mi-hauteur entre un tablier et ce qui passe dessous (plus de 60 cm sous un voisin proche), ou perchées au-dessus (parapets, arcs, câbles), et presque personne à leur niveau"""
    v = np.where(np.isfinite(p), p, -1e3).astype(np.float32); M = cv2.dilate(v, np.ones((5, 5), np.uint8)); s = np.zeros(p.shape, np.float32); q = np.pad(v, 2, constant_values=-1e3); n, m = p.shape
    for dj in range(5):
        for di in range(5): s += np.abs(q[dj:dj + n, di:di + m] - v) < .2
    b = cv2.erode(np.where(np.isfinite(p), p, 1e3).astype(np.float32), np.ones((5, 5), np.uint8)); return np.isfinite(p) & ((M - v > .6) | (v - b > .45)) & (s < 10)
def cases(P, r, ox, oz):
    """cases d'un secteur à moins de r de leur point le plus proche : (j, i, indice du point)"""
    k = np.nonzero((P[:, 0] > ox - r.max()) & (P[:, 0] < ox + 512 + r.max()) & (P[:, 1] > oz - r.max()) & (P[:, 1] < oz + 512 + r.max()))[0]; m = np.zeros((513, 513), np.uint8)
    if not len(k): return (np.zeros(0, int),) * 3
    for x, z, w in np.c_[P[k], r[k]]: cv2.circle(m, (int(round((x - ox) * 16)), int(round((z - oz) * 16))), int((w + .8) * 16), 1, -1, cv2.LINE_8, 4)
    j, i = np.nonzero(m); e, a = cKDTree(P[k]).query(np.c_[i + ox, j + oz]); ok = e <= r[k][a]; return j[ok], i[ok], k[a[ok]]
def refait(I, J, T_, C, D, BO):
    f = AV + f'r_{I}_{J}.npz'; f = f if os.path.exists(f) else R + f'r_{I}_{J}.npz'; d = dict(np.load(f)); ox, oz = origine(I, J); h, p = d['h'].copy(), d['p'].copy(); h0, p0 = h.copy(), p.copy(); st = {}
    if len(C):
        j, i, a = cases(C[:, :2], C[:, 3], ox, oz); w = C[a, 2]; k = (C[a, 5] > 0) & (h[j, i] > w + .25); q = k & (C[a, 4] > 0) & np.isnan(p[j, i]) & (h[j, i] > w + LIBRE); p[j[q], i[q]] = h[j[q], i[q]]; h[j[k], i[k]] = w[k]; b = p[j, i] < w + LIBRE; p[j[b], i[b]] = np.nan; st['sol'] = int(k.sum())
    vu = np.zeros((513, 513), bool); cote = np.zeros((513, 513), bool)
    if len(BO): j, i, a = cases(BO[:, :2], BO[:, 2], ox, oz); cote[j, i] = np.isnan(p0[j, i])
    for c in sorted(D):                                                       # du pont le plus bas au plus haut
        X, Y, W, B, V = D[c]; j, i, a = cases(X, W, ox, oz)
        if not len(j): continue
        y = Y[a]; q = p[j, i]; vide = y - h[j, i] > .45; pr = np.nonzero((X[:, 0] > ox - 40) & (X[:, 0] < ox + 552) & (X[:, 1] > oz - 40) & (X[:, 1] < oz + 552))[0]; e, v = cKDTree(X[pr]).query(np.c_[i + ox, j + oz], k=min(12, len(pr))); e, v = e.reshape(len(j), -1), pr[v.reshape(len(j), -1)]
        juste = ((e <= W[v] + .5) & (np.abs(Y[v] - q[:, None]) <= .45)).any(1); juste |= np.isfinite(q) & (B[a] | (q > y + 1.5) & (soutien(p)[j, i] >= 30)); k = vide & ~juste & np.where(B[a], V[a], True) & ~cote[j, i]; p[j[k], i[k]] = y[k]; vu[j, i] = True; st['tablier'] = st.get('tablier', 0) + int(k.sum())      # une mesure n'est gardée que si un des ponts d'ici passe à cette hauteur, ou si c'est un large tablier plus haut (pas un arc)
    for _ in range(2):
        b = melange(p)
        if b.any(): p[b] = np.nan
    k = np.isfinite(p)
    if k.any():
        lab, n = ndi.label(k, np.ones((3, 3))); aire = np.bincount(lab.ravel(), minlength=n + 1); touche = np.zeros(n + 1, bool); touche[np.unique(lab[cv2.dilate(vu.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0])] = True; seul = ~touche & (aire < 90); seul[0] = False; q = seul[lab]; p[q] = np.nan; st['seuls'] = int(q.sum()); k = np.isfinite(p)
    if k.any():
        lab, n = ndi.label(~k); aire = np.bincount(lab.ravel(), minlength=n + 1); bord = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); petit = aire < 160; petit[bord] = False; petit[0] = False
        g = petit[lab] | (cv2.morphologyEx(np.pad(k.astype(np.uint8), 8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))[8:-8, 8:-8] > 0); t = g & ~k
        if t.any(): ix = ndi.distance_transform_edt(~k, return_distances=False, return_indices=True); v = p[tuple(ix)]; t &= v - h > .3; p[t] = v[t]
    m = O.centre(*np.meshgrid(np.arange(513) + ox, np.arange(513) + oz)); h[m], p[m] = h0[m], p0[m]; dh = np.abs(h - h0) > .02; dp = (np.isfinite(p) != np.isfinite(p0)) | (np.abs(np.nan_to_num(p) - np.nan_to_num(p0)) > .02)
    if not dh.any() and not dp.any(): return None
    d['h'], d['p'] = np.round(h, 3).astype(np.float32), np.round(p, 3).astype(np.float32); sauve(ES + f'r_{I}_{J}.npz', **d); os.makedirs(ES + 'pk', exist_ok=True); paquet_(RAC + f'/public/ville/relief/r_{I}_{J}.pk', ES + f'pk/r_{I}_{J}.pk', d, m); return dict(sol=int(dh.sum()), tablier=int(dp.sum()), **{k + '_': v for k, v in st.items()})
def paquet_(src, dst, d, m):
    """le paquet publié avec le nouveau sol et le nouveau tablier ; tout le reste (trottoirs de RUES, eaux, centre) tel quel"""
    v = paquet.lit(src); H = np.frombuffer(v['h'], np.int16).reshape(257, 257).copy(); q = ~m[::2, ::2]; H[q] = np.round(d['h'][::2, ::2][q] * 100).astype(np.int16); P = np.frombuffer(v['p'], np.int16).reshape(257, 257).copy() if 'p' in v else np.full((257, 257), -32768, np.int16); a = d['p'][::2, ::2]; P[q] = np.where(np.isfinite(a[q]), np.round(np.nan_to_num(a[q]) * 100), -32768).astype(np.int16)
    out = {'meta': (v['meta'], 'json'), 'h': (H, 'bin.gz')}
    if (P > -32768).any(): out['p'] = (P, 'bin.gz')
    for c, t, f in (('t', np.int8, (513, 513)), ('k', np.uint8, (257, 257))):
        if c in v: out[c] = (np.frombuffer(v[c], t).reshape(f), 'bin.gz')
    paquet.ecrit(dst + '.tmp', out); os.replace(dst + '.tmp', dst)
def pose():
    """installe l'essai ; les originaux restent dans avant_dessous/"""
    os.makedirs(AV, exist_ok=True); E = json.load(open(ES + 'dessous.json'))['secteurs']
    for s in E:
        I, J = map(int, s.split('_')); f = f'r_{s}.npz'; g = RAC + f'/public/ville/relief/r_{s}.pk'
        if not os.path.exists(AV + f): shutil.copyfile(R + f, AV + f)
        shutil.copyfile(ES + f, R + f + '.tmp'); os.replace(R + f + '.tmp', R + f); d = dict(np.load(R + f)); m = O.centre(*np.meshgrid(np.arange(513) + origine(I, J)[0], np.arange(513) + origine(I, J)[1])); paquet_(g, g, d, m); shutil.copyfile(g, R + f'pk/r_{s}.pk')
    print(len(E), 'secteurs posés')
if __name__ == '__main__' and POSE: pose()
elif __name__ == '__main__':
    t0 = time.time(); P, S = voies(); L = Lecteur(R); t1 = time.time(); FI = fins()
    if ZONE: Z_ = shapely.box(*ZONE); P, S = [q for q in P if q[0].intersects(Z_)], [q for q in S if q[0].intersects(Z_.buffer(60))]; FI = [s for s in FI if shapely.box(*origine(*s), origine(*s)[0] + 512, origine(*s)[1] + 512).intersects(Z_)]
    else: shutil.rmtree(ES, ignore_errors=True)
    W_ = prolonge(S, P); FP = lambda i: W_(len(S) + i, NE + 1.)
    if glob.glob(AV + 'r_*.npz'):                                             # toujours à partir des originaux
        s = L.secteur; av = Lecteur(AV); L.secteur = lambda I, J: av.secteur(I, J) or s(I, J)
    T_ = tabliers(P, L, FP); t2 = time.time(); C, N, BO = croisements(P, T_, S, L, W_); t3 = time.time(); D = {}
    for q, y, w, c, a, b, k in T_: n = len(q); s = np.arange(n); bout = (s < NE) | (s >= n - NE); D.setdefault(c, []).append((q, y, np.where(bout, max(w - .5, .8), w), bout, np.where(s < NE, a, b)))
    D = {c: tuple(np.concatenate(v) for v in zip(*L_)) for c, L_ in D.items()}; F = {}
    for I, J in FI:
        if 0 <= I <= 3 and 0 <= J <= 5: continue
        r = refait(I, J, T_, C, D, BO)
        if r: F[f'{I}_{J}'] = r
    ecrit_json(ES + ('zone.json' if ZONE else 'dessous.json'), dict(secteurs=F, croisements=N)); so = [k for k, v in F.items() if v['sol'] > 6]; bo = [n for n in N if n[5] > .9]
    print(len(P), 'ponts,', len(T_), 'tabliers refaits ;', len(N), 'voies dessous, dont', len(bo), 'à redescendre ;', len(F), 'secteurs changés, dont', len(so), 'pour le sol ; m2 de sol', sum(v['sol'] for v in F.values()), ', de tablier', sum(v['tablier'] for v in F.values()), ', morceaux seuls', sum(v.get('seuls_', 0) for v in F.values()), '| s :', *[round(b - a) for a, b in ((t0, t1), (t1, t2), (t2, t3), (t3, time.time()))])
    for n in sorted(bo, key=lambda n: -n[5])[:50]: print('  ', n)
