"""Arbres réels, secteur par secteur : couronnes découpées dans le laser 2023, mariées à l'inventaire officiel et au plan à 10 cm.
usage : arbres.py --secteurs="1,2 2,2"      (toute la ville : suite.py)
Sorties (contrat avec l'équipe RUES) :
  /home/claude/raw/laser/arbres/I_J.npz : x, z, y (sol), h (hauteur), r (rayon de couronne), hb (bas de la couronne), en m, float32 ; esp (rang dans especes.json), src (0 inventaire + laser, 1 plan à 10 cm + laser, 2 laser seul, 3 inventaire seul : planté depuis ou caché) ;
      dx, dz : décalage du centre de la couronne par rapport au pied, en m (platanes penchés sur la Saône) ;
      bu (n,5) : buissons et massifs x, z, y, h, r ; ha (n,7) : haies x0, z0, x1, z1, largeur, hauteur, y.
  /home/claude/raw/laser/haut/I_J.npz : d uint8 (1024, 1024), hauteur au-dessus du sol au pas de 0,5 m, unité 0,1 m (255 = 25,5 m et plus), case (i, j) centrée en x0 + (i + 0,5) / 2.
Un arbre appartient au secteur où tombe son pied."""
import time, argparse, pickle
import numba as nb, cv2
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from skimage.segmentation import watershed
from commun import *
from outils import bouche
import dalles as DA
VERSION = 1; MARGE = 24; SA = LAS + 'arbres/'; SH = LAS + 'haut/'
@functools.lru_cache(1)
def inventaire():
    """arbres officiels vivants : x, z, hauteur, rayon de couronne, bas de couronne, essence"""
    f = LAS + 'arbres_inventaire.pkl'
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    L, E = [], {}
    for q in json.load(open(OFF + 'couches/arbres.geojson'))['features']:
        p = q['properties']; g = p.get('genre')
        if not q.get('geometry') or g in (None, 'Souche', 'Emplacement libre') or p.get('architecture') == 'Sans arbre': continue
        X, Y = q['geometry']['coordinates'][:2]; h = p.get('hauteurtotale_m') or 0; e = p.get('essence') or g
        L.append((X - OX, OY - Y, h or 5., p.get('rayoncouronne_m') or max(.8, .18 * h), p.get('hauteurfut_m') or min(2., .35 * (h or 5.)), E.setdefault(e, len(E)), p.get('anneeplantation') or 0))
    A = np.array(L, np.float32); noms = [None] * len(E); fr = {}
    for q in json.load(open(OFF + 'couches/arbres.geojson'))['features']: p = q['properties']; fr[p.get('essence') or p.get('genre')] = p.get('essencefrancais')
    for e, k in E.items(): noms[k] = [e, fr.get(e)]
    P = []
    for a in range(1, 10):
        g = LAS + f'pcrs/{a}.npz'
        if os.path.exists(g):
            d = np.load(g)
            if 'arbres_p' in d.files: P.append(d['arbres_p'][d['arbres_i'][:-1]])
    P = np.concatenate(P)[:, :2] if P else np.zeros((0, 2), np.float32); d, i = cKDTree(A[:, :2]).query(P); d2, i2 = cKDTree(P).query(A[:, :2]); P = P[(d > 2) & ~((d < 4.5) & (i2[i] == np.arange(len(P))))]     # déjà dans l'inventaire (relevés décalés de quelques mètres) : écarté
    if len(P): P = P[[i for i, v in enumerate(cKDTree(P).query_ball_point(P, 1.)) if min(v) == i]]
    o = (A, noms, P); pickle.dump(o, open(f + '.tmp', 'wb')); os.replace(f + '.tmp', f); ecrit_json(SA + 'especes.json', [dict(latin=a, nom=b) for a, b in noms]); return o
@nb.njit(cache=True)
def sommets(C, mini):
    """maxima locaux dans une fenêtre qui grandit avec la hauteur"""
    nz, nx = C.shape; L = []
    for j in range(1, nz - 1):
        for i in range(1, nx - 1):
            h = C[j, i]
            if h < mini: continue
            r = min(max(.55 + .105 * h, .9), 3.3) / .5; R = int(np.ceil(r)); ok = True
            for b in range(max(0, j - R), min(nz, j + R + 1)):
                for a in range(max(0, i - R), min(nx, i + R + 1)):
                    if (a - i) ** 2 + (b - j) ** 2 <= r * r and (C[b, a] > h or (C[b, a] == h and (b < j or (b == j and a < i)))): ok = False; break
                if not ok: break
            if ok: L.append((j, i))
    return L
@nb.njit(cache=True)
def mesures(L, C, V, n):
    """par couronne : aire, sommet, barycentre de la moitié haute, histogramme vertical (bandes de 1 m)"""
    A = np.zeros(n + 1); H = np.zeros(n + 1); X = np.zeros((n + 1, 3)); T = np.zeros((n + 1, 32)); Y = np.zeros((n + 1, 2)); nz, nx = L.shape
    for j in range(nz):
        for i in range(nx):
            k = L[j, i]
            if k > 0: A[k] += 1; H[k] = max(H[k], C[j, i]); Y[k, 0] += i; Y[k, 1] += j
    for j in range(nz):
        for i in range(nx):
            k = L[j, i]
            if k == 0: continue
            v = V[j, i]
            for b in range(32):
                if (v >> np.uint32(b)) & np.uint32(1): T[k, b] += 1
            if C[j, i] > .55 * H[k]: w = C[j, i] - .5 * H[k]; X[k, 0] += w * i; X[k, 1] += w * j; X[k, 2] += w
    return A, H, X, T, Y
def base(t, a, h):
    """bas de la couronne d'après l'histogramme vertical : on descend depuis le gros du feuillage jusqu'à ce qu'il s'éclaircisse nettement"""
    n = int(min(32, np.ceil(h))); q = t[:n] / max(a, 1)
    if n < 3: return .3
    m = int(np.argmax(q)); s = .32 * q[m]; k = m
    while k > 0 and q[k - 1] > s: k -= 1
    return float(np.clip(k + (.5 if k else 0), .3, .72 * h))
def calcule(ox, oz, cote=COTE):
    x0, z0 = ox - MARGE, oz - MARGE; F = DA.fenetre(x0, z0, cote + 2 * MARGE, ('sol', 'soln', 'veg', 'vegn', 'vegm', 'bati', 'autrex', 'eau'))
    if F is None: return None
    S = F['sol']; vide = S == DA.RIEN; sol = bouche(np.where(vide, 0, S).astype(np.float32) / 100, vide, 4, (6, 3)) if not vide.all() else np.zeros(S.shape, np.float32)
    hv = F['veg'] != DA.RIEN; C = np.where(hv, F['veg'] / 100. - sol, 0).astype(np.float32); C[(C < 0) | (C > 48)] = 0; hv &= C > 0
    b = F['bati']; b = np.where(b == DA.RIEN, -999, b * .04).astype(np.float32); k = np.ones((3, 3), np.uint8); B = cv2.dilate(b, k)[::2, ::2]; bat = B > sol + 1.8
    C[bat & (C < B - sol + 1.2)] = 0                                                                  # lierre, terrasses plantées, bords de toit
    trou = (C == 0) & (cv2.blur((C > 1.5).astype(np.float32), (3, 3)) > .5) & ~bat; C = np.where(trou, cv2.dilate(C, k), C)      # petits manques dans les couronnes
    a, b2, c = (cv2.GaussianBlur(C, (0, 0), s) for s in (.8, 1.5, 2.3)); D = np.where(C > 15, c, np.where(C > 6, b2, a)).astype(np.float32); D[C <= 0] = 0
    inv, noms, plan = inventaire(); n5 = C.shape[0]; q = lambda x, z: (np.round((x - x0) * 2).astype(int), np.round((z - z0) * 2).astype(int))
    dans = lambda t: (t[:, 0] > x0 + 1) & (t[:, 0] < x0 + (n5 - 3) / 2) & (t[:, 1] > z0 + 1) & (t[:, 1] < z0 + (n5 - 3) / 2)
    iv = inv[dans(inv)]; pl = plan[dans(plan)]; G = []                                             # graines : x, z, h, source, essence
    mx = cv2.dilate(D, np.ones((5, 5), np.uint8)); perdus = []
    for t in iv:
        i, j = q(t[0], t[1])
        if mx[j, i] > max(1.8, .3 * min(t[2], 12)): G.append((t[0], t[1], mx[j, i], 0, t[5], max(t[3], .12 * t[2])))
        else: perdus.append(t)
    for t in pl:
        i, j = q(t[0], t[1])
        if mx[j, i] > 2: G.append((t[0], t[1], mx[j, i], 1, -1, 0))
    P = np.array(sommets(D, 2.2), np.int64).reshape(-1, 2); g = np.array(G, np.float32).reshape(-1, 6)
    if len(g) and len(P):                                                                           # un sommet sous la couronne d'un arbre connu n'est pas un autre arbre
        t = cKDTree(g[:, :2]); h = D[P[:, 0], P[:, 1]]; d, i = t.query(np.c_[x0 + P[:, 1] / 2, z0 + P[:, 0] / 2]); P = P[d > np.where(g[i, 3] == 0, np.maximum(np.clip(.16 * np.maximum(h, g[i, 2]) + .6, 1.3, 4.2), 1.05 * g[i, 5] + .8), np.clip(.27 * np.maximum(h, g[i, 2]) + .4, 1.3, 7.5))]
    E = F['eau']; e = cv2.resize((E != DA.RIEN).astype(np.uint8), (n5, n5), interpolation=cv2.INTER_NEAREST) > 0; mouille = e & vide; terre = ndi.distance_transform_edt(mouille, return_distances=False, return_indices=True)
    if len(g) and len(P): d, _ = t.query(np.c_[x0 + P[:, 1] / 2, z0 + P[:, 0] / 2]); P = P[~(mouille[P[:, 0], P[:, 1]] & (d < 13))]      # houppier penché sur le fleuve
    s = np.c_[x0 + P[:, 1] / 2, z0 + P[:, 0] / 2, D[P[:, 0], P[:, 1]], np.full(len(P), 2), np.full(len(P), -1), np.zeros(len(P))].astype(np.float32) if len(P) else np.zeros((0, 6), np.float32)
    g = np.concatenate([g, s]); n = len(g); mq = np.zeros(C.shape, np.int32); i, j = q(g[:, 0], g[:, 1])
    for k_ in range(n - 1, -1, -1): cv2.circle(mq, (int(i[k_]), int(j[k_])), 1, k_ + 1, -1)
    W = watershed(-D, mq, mask=(D > 1.6) | ((mq > 0) & (C > 0)), compactness=.22) if n else np.zeros(C.shape, np.int32); W = np.where(C > np.maximum(1.4, .3 * np.r_[0, g[:, 2]][W]), W, 0).astype(np.int64)
    A, H, X, T, Y = mesures(W, C, F['vegm'], n); R = []
    for k_ in range(1, n + 1):
        x, z, h0, src, e, _ = g[k_ - 1]; aire = A[k_] * .25; h = H[k_]
        if h < 2 or aire < .7: 
            if src == 0: perdus.append(iv[np.argmin(np.hypot(iv[:, 0] - x, iv[:, 1] - z))])
            continue
        if src == 2 and X[k_, 2] > 0:
            x, z = x0 + X[k_, 0] / X[k_, 2] / 2, z0 + X[k_, 1] / X[k_, 2] / 2; i_, j_ = int(round((x - x0) * 2)), int(round((z - z0) * 2))
            if mouille[j_, i_]:                                                                      # tronc dans l'eau : ramené sur la berge la plus proche
                i_, j_ = int(terre[1][j_, i_]), int(terre[0][j_, i_]); x, z = x0 + i_ / 2, z0 + j_ / 2
        r = min(math.sqrt(aire / math.pi) * 1.04, .5 * h + 2.5); cx, cz = x0 + Y[k_, 0] / A[k_] / 2 - x, z0 + Y[k_, 1] / A[k_] / 2 - z; w = min(1., .8 * r / max(math.hypot(cx, cz), 1e-3)); R.append((x, z, h, r, base(T[k_], A[k_], h), e, src, cx * w, cz * w))
    for t in perdus: R.append((t[0], t[1], t[2], max(t[3], .5), t[4], t[5], 3, 0, 0))
    R = np.array(R, np.float32).reshape(-1, 9); m = (R[:, 0] >= ox) & (R[:, 0] < ox + cote) & (R[:, 1] >= oz) & (R[:, 1] < oz + cote); T_ = R
    # essence probable : celle des arbres connus voisins et de même taille
    conn = inv; t = cKDTree(conn[:, :2]); R = T_[m]; rng = np.random.default_rng(int(ox + 1e4) * 100003 + int(oz + 1e4)); f = slice(2 * MARGE, 2 * (MARGE + cote))
    for a in np.nonzero(R[:, 5] < 0)[0]:
        d, i = t.query(R[a, :2], k=12, distance_upper_bound=260); i = i[np.isfinite(d)]; d = d[np.isfinite(d)]
        if len(i): w = np.exp(-d / 60) * np.exp(-2 * np.abs(np.log(np.maximum(conn[i, 2], 2) / max(R[a, 2], 2)))) + 1e-9; R[a, 5] = conn[rng.choice(i, p=w / w.sum()), 5]
    i, j = q(R[:, 0], R[:, 1]); y = sol[j, i] if len(R) else np.zeros(0)
    bu, ha = buissons(C, W, sol, bat, x0, z0, ox, oz, cote); d = np.clip(np.where(bat, np.maximum(B - sol, C), C)[f, f] * 10, 0, 255); au = F['autrex'][f, f]; au = np.where(au == DA.RIEN, 0, np.clip((au / 100. - sol[f, f]) * 10, 0, 255))
    return dict(x=R[:, 0], z=R[:, 1], y=y.astype(np.float32), h=R[:, 2], r=R[:, 3], hb=R[:, 4], esp=R[:, 5].astype(np.int16), src=R[:, 6].astype(np.uint8), dx=R[:, 7], dz=R[:, 8], bu=bu, ha=ha, version=VERSION), np.maximum(d, au).round().astype(np.uint8), (C, W, x0, z0)
def buissons(C, W, sol, bat, x0, z0, ox, oz, cote):
    """végétation basse hors des couronnes : haies (formes allongées) et massifs (disques)"""
    m = (C > .55) & (W == 0) & ~bat; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0; lab, n = ndi.label(m, np.ones((3, 3))); BU, HA = [], []; obj = ndi.find_objects(lab)
    for k in range(1, n + 1):
        s = obj[k - 1]; q = lab[s] == k; a = q.sum() * .25
        if a < 1.2: continue
        j, i = np.nonzero(q); j = j + s[0].start; i = i + s[1].start; h = C[j, i]; p = np.c_[i, j] * .5; c = p.mean(0)
        if len(p) > 12:
            w, v = np.linalg.eigh(np.cov(p.T)); L, l = 3.46 * math.sqrt(max(w[1], 0)), 3.46 * math.sqrt(max(w[0], 0))
            if L > 4 and l < 2.6 and L > 3 * l and a > .55 * L * max(l, .5):                       # haie droite
                u = v[:, 1]; e = c - u * L / 2; f = c + u * L / 2; X, Z = x0 + c[0], z0 + c[1]
                if ox <= X < ox + cote and oz <= Z < oz + cote: HA.append((x0 + e[0], z0 + e[1], x0 + f[0], z0 + f[1], max(l, .6), float(np.percentile(np.maximum(h, .5), 75)), float(sol[j, i].mean())))
                continue
        K = max(1, int(round(a / 5.)))                                                              # massif : un disque pour 5 m2 environ
        if K > 1: K = min(K, 400); cr = p[np.linspace(0, len(p) - 1, K).astype(int)].astype(np.float32).copy(); cr = kmeans(p.astype(np.float32), cr)
        else: cr = c[None]
        d, w = cKDTree(cr).query(p); 
        for a_ in range(len(cr)):
            g = w == a_
            if g.sum() < 4: continue
            X, Z = x0 + cr[a_][0], z0 + cr[a_][1]
            if ox <= X < ox + cote and oz <= Z < oz + cote: BU.append((X, Z, float(sol[j[g], i[g]].mean()), float(np.percentile(np.maximum(h[g], .5), 80)), min(math.sqrt(g.sum() * .25 / math.pi) * 1.1, 2.6)))
    return np.array(BU, np.float32).reshape(-1, 5), np.array(HA, np.float32).reshape(-1, 7)
@nb.njit(cache=True)
def kmeans(p, c):
    n = len(p); K = len(c); w = np.zeros(n, np.int64)
    for _ in range(6):
        for i in range(n):
            m = 1e18
            for k in range(K):
                d = (p[i, 0] - c[k, 0]) ** 2 + (p[i, 1] - c[k, 1]) ** 2
                if d < m: m = d; w[i] = k
        s = np.zeros((K, 3))
        for i in range(n): s[w[i], 0] += p[i, 0]; s[w[i], 1] += p[i, 1]; s[w[i], 2] += 1
        for k in range(K):
            if s[k, 2] > 0: c[k, 0] = s[k, 0] / s[k, 2]; c[k, 1] = s[k, 1] / s[k, 2]
    return c
def fait(I, J):
    r = calcule(*origine(I, J))
    if r is None: return 'dalles absentes'
    d, h, _ = r; sauve(SH + f'{I}_{J}.npz', d=h); sauve(SA + f'{I}_{J}.npz', **d); return f"{len(d['x'])} arbres {np.bincount(d['src'], minlength=4).tolist()} {len(d['bu'])} buissons {len(d['ha'])} haies"
if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('--duree', type=float, default=200); q.add_argument('--secteurs', required=True); a = q.parse_args()
    for s in a.secteurs.split(): t = time.time(); print(s, fait(*(int(v) for v in s.split(','))), round(time.time() - t, 1), 's', flush=True)
