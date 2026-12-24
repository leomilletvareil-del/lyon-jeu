"""Rues sous les ponts. Le laser classe « sol » le ballast et beaucoup de tabliers : la rue qui passe dessous montait dessus. À chaque croisement d'une rue et d'un pont d'OpenStreetMap,
le sol redevient la ligne droite entre les deux sorties, et ce qui était dessus devient tablier. Puis les bords des tabliers sont nettoyés (cases à mi-hauteur entre le pont et la rue).
usage : dessous.py [--essai]     agit sur raw/laser/relief/r_I_J.npz et relief/pk/ (hors centre) ; copie d'avant dans relief/avant_dessous/ ; suite : publie.py, roues.mjs. Sortie : la liste des secteurs changés, relief/dessous.json"""
import sys; ESSAI = '--essai' in sys.argv; sys.argv = sys.argv[:1] + ['--rapide']
import time, shutil, cv2, shapely, osm, paquet
import ouvrages as O
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from commun import *
from lecteur import Lecteur
R = LAS + 'relief/'; AV = R + 'avant_dessous/'; LIBRE = 2.4                       # hauteur libre minimale sous un pont
def ponts(V):
    """emprise des ponts d'OpenStreetMap, chacun avec sa largeur"""
    G = []
    for p, g in V:
        if p.get('bridge') in (None, 'no') or p.get('railway') in ('abandoned', 'razed', 'disused', 'proposed', 'construction', 'platform') or p.get('highway') in ('proposed', 'construction', 'corridor', 'elevator') or p.get('indoor') == 'yes': continue
        h = p.get('highway', '').replace('_link', ''); l = O.nombre(p.get('width')) or (O.nombre(p.get('lanes')) * 3.2 + 2.5 if O.nombre(p.get('lanes')) else O.LARG.get(h, 5 if 'railway' in p else 3)); G.append((p['_id'], g, l / 2 + 1))
    return G
def croisements(V, L):
    """[(x, z, hauteur de la rue, rayon, dans l'emprise du pont)] pour chaque rue qui passe dessous et dont le sol monte"""
    G = ponts(V); T = shapely.STRtree([g.buffer(l) for _, g, l in G]); axes = shapely.STRtree([g.buffer(.6) for _, g, _ in G]); P = []; noms = []
    for nom, h, pont, l, q, a, b in O.mesures(L, V):
        ligne = shapely.LineString(q) if len(q) > 1 else None
        if ligne is None: continue
        c = T.query(ligne, predicate='intersects')
        if not len(c): continue
        pt = shapely.points(q); sur = np.zeros(len(q), bool); dedans = np.zeros(len(q), bool)
        for k in axes.query(ligne, predicate='intersects'):                    # la rue est elle-même sur ce pont : elle le suit sur plus de 8 m d'affilée
            m = shapely.contains_xy(axes.geometries[k], q[:, 0], q[:, 1])
            if m.sum() > 16: sur |= m
        for k in c:
            m = shapely.contains_xy(T.geometries[k], q[:, 0], q[:, 1]); g = G[k][1]
            if m.sum() and not (m & sur).sum() > .6 * m.sum(): dedans |= m
        dedans &= ~sur
        if not dedans.any(): continue
        ferme = ndi.binary_closing(np.pad(dedans, 40), iterations=14)[40:-40] & ~sur; lab, n = ndi.label(ferme)
        for k in range(1, n + 1):
            i = np.nonzero(lab == k)[0]; i0, i1 = max(i[0] - 6, 0), min(i[-1] + 6, len(q) - 1)
            for _ in range(28):                                               # la bosse déborde du pont : on recule jusqu'au bas de la pente
                if i0 > 1 and a[i0] - a[i0 - 2] > .14: i0 -= 1
                if i1 < len(q) - 2 and a[i1] - a[i1 + 2] > .14: i1 += 1
            if i1 - i0 < 4 or i1 - i0 > 260 or i0 == 0 and dedans[0] or i1 == len(q) - 1 and dedans[-1]: continue
            g0, g1 = float(np.median(a[max(0, i0 - 4):i0 + 1])), float(np.median(a[i1:i1 + 5])); e = np.interp(np.arange(i0, i1 + 1), [i0, i1], [g0, g1]); z = a[i0:i1 + 1]; t = b[i0:i1 + 1]
            bosse = z - e > .7; tas = np.isfinite(t) & (t - e < LIBRE)
            if abs(g1 - g0) > .1 * (i1 - i0) / 2 + .6 or not (bosse.any() or tas.any()): continue
            if bosse.any() and (z - e).max() < 1.6: continue                    # vraie bosse de la rue, pas un pont
            noms.append((nom, h, round(float(q[(i0 + i1) // 2, 0])), round(float(q[(i0 + i1) // 2, 1])), round((i1 - i0) / 2), round(float((z - e).max()), 1)))
            P += [(x, y, w, l / 2 + 2.2, float(ferme[j])) for (x, y), w, j in zip(q[i0:i1 + 1], e, range(i0, i1 + 1))]
    return np.array(P, float).reshape(-1, 5), noms
def bords(p):
    """cases à mi-hauteur entre un tablier et ce qui passe dessous : plus de 60 cm sous un voisin proche, et presque personne à leur niveau"""
    k = np.isfinite(p)
    if not k.any(): return np.zeros_like(k)
    v = np.where(k, p, -1e3).astype(np.float32); M = cv2.dilate(v, np.ones((5, 5), np.uint8)); s = np.zeros(p.shape, np.float32); q = np.pad(v, 2, constant_values=-1e3); n, m = p.shape
    for dj in range(5):
        for di in range(5): s += np.abs(q[dj:dj + n, di:di + m] - v) < .2
    return k & (M - v > .6) & (s < 9)
def applique(P):
    """repeint le sol et le tablier de chaque croisement ; rend les secteurs changés"""
    F = O.fins(); T = cKDTree(P[:, :2]) if len(P) else None; faits = {}; Rm = P[:, 3].max() if len(P) else 0; os.makedirs(AV, exist_ok=True)
    for I, J in F:
        if 0 <= I <= 3 and 0 <= J <= 5: continue
        f = R + f'r_{I}_{J}.npz'; d = dict(np.load(f)); ox, oz = origine(I, J); h, p = d['h'].copy(), d['p'].copy(); h0, p0 = h.copy(), p.copy(); libre = ~O.centre(*np.meshgrid(np.arange(513) + ox, np.arange(513) + oz)); n = 0
        c = T.query_ball_point((ox + 256, oz + 256), 256 * 1.42 + Rm) if T is not None else []
        if c:
            m = np.zeros((513, 513), bool)
            for x, z, w, r, _ in P[c]: i0, i1, j0, j1 = max(int(x - ox - r), 0), min(int(x - ox + r) + 2, 513), max(int(z - oz - r), 0), min(int(z - oz + r) + 2, 513); m[j0:max(j1, 0), i0:max(i1, 0)] = True
            j, i = np.nonzero(m & libre)
            if len(j):
                e, a = T.query(np.c_[i + ox, j + oz]); ok = e <= P[a, 3]; j, i, w, s = j[ok], i[ok], P[a[ok], 2], P[a[ok], 4] > 0; haut = h[j, i] > w + .25; pas = np.isnan(p[j, i])
                k = haut & pas & s & (h[j, i] > w + LIBRE); p[j[k], i[k]] = h[j[k], i[k]]; h[j[haut], i[haut]] = w[haut]; bas = p[j, i] < w + LIBRE; p[j[bas], i[bas]] = np.nan; n = int(haut.sum())
                z = np.zeros((513, 513), bool); z[j[s], i[s]] = True; k = np.isfinite(p); g = cv2.morphologyEx(np.pad(k.astype(np.uint8), 8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))[8:-8, 8:-8] > 0; t = z & g & ~k      # trous du tablier au-dessus de la rue
                if t.any() and k.any(): ix = ndi.distance_transform_edt(~k, return_distances=False, return_indices=True); v = p[tuple(ix)]; t &= v - h > LIBRE; p[t] = v[t]
        b = bords(p) & libre; p[b] = np.nan; dp = (np.isfinite(p) != np.isfinite(p0)) | (np.abs(np.nan_to_num(p) - np.nan_to_num(p0)) > .02); dh = np.abs(h - h0) > .02
        if not dp.any() and not dh.any(): continue
        faits[f'{I}_{J}'] = dict(sol=int(dh.sum()), tablier=int(dp.sum()), bords=int(b.sum()))
        if ESSAI: continue
        if not os.path.exists(AV + f'r_{I}_{J}.npz'): shutil.copyfile(f, AV + f'r_{I}_{J}.npz')
        d['h'], d['p'] = np.round(h, 3).astype(np.float32), np.round(p, 3).astype(np.float32); sauve(f, **d); g = R + f'pk/r_{I}_{J}.pk'; v = paquet.lit(g); H2 = np.frombuffer(v['h'], np.int16).reshape(257, 257).copy(); p2 = np.frombuffer(v['p'], np.int16).reshape(257, 257).copy() if 'p' in v else np.full((257, 257), -32768, np.int16)
        kh, kp = dh[::2, ::2], dp[::2, ::2]; H2[kh] = np.round(h[::2, ::2][kh] * 100).astype(np.int16); q = p[::2, ::2]; p2[kp] = np.where(np.isfinite(q[kp]), np.round(np.nan_to_num(q[kp]) * 100), -32768).astype(np.int16)
        out = {'meta': (v['meta'], 'json'), 'h': (H2, 'bin.gz')}
        if (p2 > -32768).any(): out['p'] = (p2, 'bin.gz')
        for c_, ty, fo in (('t', np.int8, (513, 513)), ('k', np.uint8, (257, 257))):
            if c_ in v: out[c_] = (np.frombuffer(v[c_], ty).reshape(fo), 'bin.gz')
        paquet.ecrit(g + '.tmp', out); os.replace(g + '.tmp', g)
    return faits
if __name__ == '__main__':
    t0 = time.time(); A = arrondissements().buffer(150); V = [(p, g) for p, g in osm.lit('voies') if g.geom_type == 'LineString' and ('highway' in p or 'railway' in p) and A.intersects(g)]; P, N = croisements(V, Lecteur())
    print(len(N), 'rues sous un pont à reprendre', round(time.time() - t0), 's'); [print('  ', n) for n in sorted(N, key=lambda n: -n[5])[:60]]; f = applique(P); s = {k: v for k, v in f.items() if v['sol']}
    print(len(f), 'secteurs changés, dont', len(s), 'pour le sol :', ' '.join(s), '; m2 de sol', sum(v['sol'] for v in f.values()), ', de tablier', sum(v['tablier'] for v in f.values()), ', dont bords retirés', sum(v['bords'] for v in f.values()), round(time.time() - t0), 's')
    if not ESSAI: ecrit_json(R + 'dessous.json', dict(secteurs=f, croisements=N))
