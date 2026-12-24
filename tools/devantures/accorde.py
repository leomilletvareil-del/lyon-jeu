"""Tous les panoramas d'un quartier accordés ensemble : les mêmes détails d'un mur, vus par plusieurs panoramas, doivent tomber au même endroit de ce mur.
Seul, un panorama se trompe parfois d'un étage ou d'une fenêtre ; ensemble, ils forment un assemblage rigide que tiennent en place le relevé de la Métropole (placé à 10-30 cm près), les vraies fenêtres, le sol et la hauteur (constante) de l'appareil.
  accorde(I, J, D) -> { id: { pose, acc (m, écart médian avec les autres prises), na (points communs), fen (m, écart médian aux fenêtres), nf, h, seq, t, dens } }"""
import time, collections
from poses import *
from recale import _note
from ensemble import carte
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
PT = 24; _sift = functools.lru_cache(maxsize=1)(lambda: cv2.SIFT_create(nfeatures=450, contrastThreshold=.018, edgeThreshold=14, sigma=1.3)); E_ = {}      # E_ : état commun lu par les ouvriers
def rayons(u, y, f, p):
    """points (u, y) du mur f vus depuis la pose p -> directions dans l'appareil"""
    X = np.c_[f['o'][0] + f['d'][0] * u, y, f['o'][1] + f['d'][1] * u] - p[:3]; X = X @ pano.matrice(*p[3:6]).T; return X / np.linalg.norm(X, axis=1, keepdims=True)
def traits(im, f, p, uc, w):
    """détails remarquables du mur f dans ce panorama -> (u, y, directions, signatures)"""
    s = max(f['s']); u0, u1 = max(0., uc - 1.7 * w), min(f['L'], uc + 1.7 * w); y0, y1 = s + .3, min(f['v1'], s + 15, p[1] + 1.5 * w)
    if u1 - u0 < 1.6 or y1 - y0 < 2: return None
    g = cv2.cvtColor(pano.redresse_sd(im, f, p, u0, u1, y0, y1, PT), cv2.COLOR_BGR2GRAY); g = cv2.createCLAHE(2.5, (4, 4)).apply(g); K = _sift().detect(g, None); vu = {}
    for k in K: k.angle = 0.; vu.setdefault((int(k.pt[0]), int(k.pt[1]), int(k.octave) & 255), k)
    K = list(vu.values())
    if len(K) < 8: return None
    K, S = _sift().compute(g, K); S = np.sqrt(S / (S.sum(1, keepdims=True) + 1e-6)); q = np.array([k.pt for k in K]); u, y = u0 + (q[:, 0] + .5) / PT, y1 - (q[:, 1] + .5) / PT; return np.float32(u), np.float32(y), np.float32(rayons(u, y, f, p)), np.uint8(np.clip(S * 400, 0, 255))
def liaisons(a, b, du=3., dy=1.6, maxi=30):
    """mêmes détails dans deux prises du même mur -> rangs (n, 2)"""
    D = (a[3].astype(np.float32) / 400) @ (b[3].astype(np.float32).T / 400); D = np.where((np.abs(a[0][:, None] - b[0][None]) < du) & (np.abs(a[1][:, None] - b[1][None]) < dy), D, 0); r = np.arange(len(D)); j = D.argmax(1); v = D[r, j]; ok = (v > .74) & (D.argmax(0)[j] == r)
    if ok.sum() < 8: return None
    loin = (np.abs(b[0][None] - b[0][j][:, None]) > .12) | (np.abs(b[1][None] - b[1][j][:, None]) > .12); ok &= (2 - 2 * v) < .72 * (2 - 2 * np.where(loin, D, 0).max(1))
    if ok.sum() < 8: return None
    i, j = np.nonzero(ok)[0], j[ok]; A, B = np.float32(np.c_[a[0][i], a[1][i]]), np.float32(np.c_[b[0][j], b[1][j]]); H, m = cv2.findHomography(A, B, cv2.RANSAC, .11, maxIters=800, confidence=.995)
    if H is None or m.sum() < 8: return None
    H = H / H[2, 2]
    if abs(H[0, 0] - 1) > .5 or abs(H[1, 1] - 1) > .5 or abs(H[0, 1]) > .35 or abs(H[1, 0]) > .35: return None
    k = np.nonzero(m.ravel())[0]; q = np.ptp(A[k], 0)
    if q[0] < 1.2 or q[1] < .8: return None
    if len(k) > maxi: k = k[np.linspace(0, len(k) - 1, maxi).astype(int)]
    return np.c_[i[k], j[k]]
def vote(a, b, du=8.5, dy=1.3):
    """de combien glisser la prise a le long du mur pour qu'elle recouvre la prise b : chaque détail commun vote, le bon décalage gagne nettement -> (décalage, voix) ou None"""
    D = (a[3].astype(np.float32) / 400) @ (b[3].astype(np.float32).T / 400); U = b[0][None] - a[0][:, None]; D = np.where((np.abs(U) < du) & (np.abs(b[1][None] - a[1][:, None]) < dy), D, 0); r = np.arange(len(D)); j = D.argmax(1); ok = (D[r, j] > .70) & (D.argmax(0)[j] == r)
    if ok.sum() < 8: return None
    d = U[r, j][ok]; y = (b[1][j] - a[1])[ok]; g = np.arange(-du, du + .01, .1); H = np.exp(-.5 * ((g[:, None] - d[None]) / .16) ** 2); Y = np.arange(-dy, dy + .01, .2); K = (H[:, None] * np.exp(-.5 * ((Y[:, None] - y[None]) / .2) ** 2)[None]).sum(2); i, q = np.unravel_index(K.argmax(), K.shape); v = K[i, q]; loin = np.abs(g - g[i]) > .8; second = K[loin].max()
    return (float(g[i]), float(v)) if v > 8 and v > 1.6 * second else None
def _axes(d, p): s, c = np.sin(p[:, 3]), np.cos(p[:, 3]); ct, st, cr, sr = np.cos(p[:, 4]), np.sin(p[:, 4]), np.cos(p[:, 5]), np.sin(p[:, 5]); a, b = cr * d[:, 0] - sr * d[:, 1], sr * d[:, 0] + cr * d[:, 1]; e, g = ct * b + st * d[:, 2], -st * b + ct * d[:, 2]; return c * a + s * g, e, s * a - c * g
def coupe(d, p, O, Dd, N):
    """rayons d (n, 3) des appareils p (n, 6) -> (u, y) sur les murs (O origine, Dd direction, N normale)"""
    X, Y, Z = _axes(d, p); v = X * N[:, 0] + Z * N[:, 1]; v = np.where(np.abs(v) < 1e-3, -1e-3, v); t = -((p[:, 0] - O[:, 0]) * N[:, 0] + (p[:, 2] - O[:, 1]) * N[:, 1]) / v; return (p[:, 0] + t * X - O[:, 0]) * Dd[:, 0] + (p[:, 2] + t * Z - O[:, 1]) * Dd[:, 1], p[:, 1] + t * Y
def confiance(d, p, N):
    """faible quand le rayon rase le mur"""
    X, _, Z = _axes(d, p); return np.clip((np.abs(X * N[:, 0] + Z * N[:, 1]) - .15) / .35, 1e-3, 1) ** 2
PAS = np.array([.01, .01, .01, .001, .001, .001])
def derive(d, a, Q, O, Dd, N):
    p = Q[a]; u, y = coupe(d, p, O, Dd, N); J = np.empty((2, len(a), 6))
    for k in range(6): e = np.zeros(6); e[k] = PAS[k]; u1, y1 = coupe(d, p + e, O, Dd, N); u0, y0 = coupe(d, p - e, O, Dd, N); J[0, :, k] = (u1 - u0) / (2 * PAS[k]); J[1, :, k] = (y1 - y0) / (2 * PAS[k])
    return u, y, J
def resout(n, ns, B):
    """une étape de Gauss-Newton ; B : blocs ([(rang de panorama, jacobien (m, 6))…], écarts, poids, rang de séquence ou None) -> (pas des poses, pas des hauteurs d'appareil)"""
    L, C, V, R_ = [], [], [], []; m0 = 0
    for blocs, r, w, h in B:
        m = len(r); q = np.sqrt(w)
        for a, J in blocs: L.append(np.repeat(np.arange(m) + m0, 6)); C.append((6 * a[:, None] + np.arange(6)).ravel()); V.append((J * q[:, None]).ravel())
        if h is not None: L.append(np.arange(m) + m0); C.append(6 * n + h[0]); V.append(h[1] * q)
        R_.append(r * q); m0 += m
    A = coo_matrix((np.concatenate(V), (np.concatenate(L), np.concatenate(C))), (m0, 6 * n + ns)).tocsc(); r = np.concatenate(R_); H = (A.T @ A).tocsc(); H.setdiag(H.diagonal() + np.r_[np.tile([6., 6., 6., 2500., 2500., 2500.], n), np.full(ns, 6.)]); d = splu(H).solve(-(A.T @ r)); return d[:6 * n].reshape(-1, 6), d[6 * n:]
def cauchy(r, w, k): return w / (1 + w * r * r / (k * k))
# ---------- travaux par panorama ou par mur (en parallèle sur la ferme)
def _traits(a):
    im = pano.image_sd(E_['ids'][a]); p = E_['Q'][a]; F, _, A, emps = E_['M']; out = []
    if im is None: return a, out
    for k in visibles(p[0], p[2], F, A, emps, 24.):
        f = F[k]; dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; uc = dx * f['d'][0] + dz * f['d'][1]; t = traits(im, f, p, uc, max(w, 1.5))
        if t is not None: out.append((k, uc, w, t))
    return a, out
def _lie(k):
    L, sq, out, vieux = E_['par'][k], E_['sq'], [], set(); gl = E_['gl']
    if E_['votes']:                                               # prises du relevé de la Métropole (bien placé) contre les autres : de combien celles-ci sont-elles décalées ?
        for a, ua, wa, ta in L:
            if gl[a]: continue
            for _, i in sorted((abs(ua - ub), i) for i, (b, ub, wb, _) in enumerate(L) if gl[b] and abs(ua - ub) < 14)[:3]:
                v = vote(ta, L[i][3])
                if v: out.append(('vote', a, k, v[0], v[1]))
    for a, ua, wa, ta in L:
        V = sorted((abs(ua - ub) + (6 if sq[a] != sq[b] else 0) + 2 * abs(math.log(max(wa, 1.5) / max(wb, 1.5))), b, i) for i, (b, ub, wb, _) in enumerate(L) if b != a); choix = [(b, i) for _, b, i in V if sq[b] == sq[a]][:4]; vu = collections.Counter()
        for _, b, i in V if E_['croise'] else ():
            if sq[b] != sq[a] and vu[sq[b]] < 2 and sum(vu.values()) < 4: choix.append((b, i)); vu[sq[b]] += 1
        for b, i in choix:
            if (min(a, b), max(a, b)) in vieux: continue
            vieux.add((min(a, b), max(a, b))); g = liaisons(ta, L[i][3], *E_['cherche'])
            if g is not None: out.append((a, b, k, ta[2][g[:, 0]], L[i][3][2][g[:, 1]]))
    return out
def _gris(a):
    im = pano.image_sd(E_['ids'][a])
    if im is not None: E_['gris'][a] = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), .8)
    return im is not None
def _fenetre(a):
    """bords de vraies fenêtres retrouvés dans ce panorama -> [(panorama, mur, rayon, u ou y vrai, vertical ?, poids, groupe)]"""
    F, REFS, A, emps = E_['M']; p = E_['Q'][a]; cher = E_['cher']; out = []
    if not E_['ok'][a]: return out
    t = points(p[0], p[2], visibles(p[0], p[2], F, A, emps, 22.), F, REFS, 2600); t = None if t is None else [q[t[4] != -1] for q in t]
    if t is None or len(t[0]) < 24: return out
    Pp, c, w, fa, g = t; de, fo, ob, N, px = ecarts(LOG[E_['gris'][a]], p, t, F, cher); ok = fo > 1.6; grp = fa * 1000 + g; o = np.lexsort((c, grp)); cl = grp[o] * 4 + c[o]; deb = np.r_[0, np.nonzero(np.diff(cl))[0] + 1, len(o)]
    for i, j in zip(deb[:-1], deb[1:]):                          # un bord de fenêtre se décale d'un bloc : une seule mesure par bord
        q = o[i:j]; q = q[ok[q]]
        if len(q) < 3: continue
        q = q[np.abs(de[q] - np.median(de[q])) < .06]
        if len(q) < 3 or len(q) < .4 * (j - i): continue
        f = F[fa[q[0]]]; v = c[q[0]] < 2; P = Pp[q].mean(0); u = (P[0] - f['o'][0]) * f['d'][0] + (P[2] - f['o'][1]) * f['d'][1]; m = de[q].mean(); out.append((a, int(fa[q[0]]), rayons(np.array([u + (m if v else 0)]), np.array([P[1] + (0 if v else m)]), f, p)[0], u, P[1], v, float(w[q].mean()), int(grp[q[0]])))
    return out
GRILLE = np.arange(-9., 9.01, .25)
def _emission(a):
    """à quel point les vraies fenêtres et le bord des toits tombent juste, si l'on glisse ce panorama le long de la rue -> note par décalage"""
    F, REFS, A, emps = E_['M']; p, t = E_['Q'][a], E_['axe'][a]
    if not E_['ok'][a]: return None
    vis = visibles(p[0], p[2], F, A, emps, 26.); pts = points(p[0], p[2], vis, F, REFS, 1000); tt = toits(p[0], p[2], vis, F, REFS)
    if pts is None or len(pts[0]) < 80: return None
    im = pano.image_sd(E_['ids'][a]); E = contours_vite(E_['gris'][a]); G, W = np.meshgrid(GRILLE, (-.5, 0., .5), indexing='ij'); q = np.repeat(p[None], G.size, 0); q[:, 0] += G.ravel() * t[0] - W.ravel() * t[1]; q[:, 2] += G.ravel() * t[1] + W.ravel() * t[0]; nf = _note(q, pts[0], pts[1], pts[2], E, ciel(im), tt[0], tt[1], .30).reshape(G.shape).max(1)
    X, K, B = [], [], []                                          # d'une fenêtre à la suivante tout se ressemble ; pas d'un immeuble à l'autre : chacun est d'une seule teinte entre ses deux bords, et ces bords se voient
    for k in vis:
        f = F[k]; s = max(f['s']); dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; uc = dx * f['d'][0] + dz * f['d'][1]; y = np.arange(s + 4.2, min(f['v1'] - .6, s + 13), .8); u = np.arange(.3, f['L'] - .2, .4); u = u[np.abs(u - uc) < 2.6 * w]; pt = lambda U, Y: np.c_[f['o'][0] + f['d'][0] * U, Y, f['o'][1] + f['d'][1] * U]
        if len(y) > 2 and len(u) > 3: U, Y = np.meshgrid(u, y); X.append(pt(U.ravel(), Y.ravel())); K.append(np.full(U.size, k))
        for e in (0., f['L']):
            if abs(e - uc) < 2.4 * w and f['v1'] > s + 5: Y = np.arange(s + 1., min(f['v1'], s + 14), .35); B.append(pt(np.full(len(Y), e), Y))
    if len(X) < 2 or not B: return nf
    X, K, B = np.concatenate(X), np.concatenate(K), np.concatenate(B); L_ = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 3), cv2.COLOR_BGR2LAB).astype(np.float32) * (.5, 1.4, 1.4); V_ = np.maximum(E[0], E[1]); mu = np.unique(K)
    for i, g in enumerate(GRILLE):
        z = p.copy(); z[0] += g * t[0]; z[2] += g * t[1]; c, l = pano.projette(X, z); v = L_[np.clip(l, 0, 1023).astype(int), c.astype(int) % 2048]; tot = np.minimum(np.abs(v - np.median(v, 0)).sum(1), 60).sum(); ded = sum(np.minimum(np.abs(v[K == k] - np.median(v[K == k], 0)).sum(1), 60).sum() for k in mu); c, l = pano.projette(B, z, 1024, 512); nf[i] += 2. * (1 - ded / max(tot, 1.)) + .4 * float(np.clip(V_[np.clip(l, 0, 511).astype(int), c.astype(int) % 1024], -1, 3.5).mean())
    return nf
def glisse(Q, sq, tm, gl, n, dit, VO=(), Q1=None):
    """d'une fenêtre à la suivante, une rue se ressemble : le bon calage est celui qui convient à toute la séquence (programmation dynamique) -> décalage le long de la rue par panorama, gain"""
    F, _, A, _ = E_['M']; axe = np.zeros((n, 2)); o = np.lexsort((tm, sq))
    for a in range(n):
        k = [i for i in A.query_ball_point([Q[a, 0], Q[a, 2]], 24)]; d = np.array([F[i]['d'] for i in k]).reshape(-1, 2); w = np.array([F[i]['L'] for i in k]); 
        if not len(k): axe[a] = (1, 0); continue
        z = (w * np.exp(2j * np.arctan2(d[:, 1], d[:, 0]))).sum(); an = np.angle(z) / 2; axe[a] = (math.cos(an), math.sin(an))
    for i, j in zip(o[:-1], o[1:]):
        if sq[i] == sq[j] and axe[i] @ axe[j] < 0: axe[j] *= -1
    E_['Q'], E_['axe'] = Q, axe; M = carte(_emission, range(n)); m = len(GRILLE); out, gain = np.zeros(n), np.zeros(n); anc = np.zeros((n, m)); nv = np.zeros(n, int)
    for _, a, k, du, v in VO:                                     # le vote dit de combien le mur vu par a doit avancer de du le long de f['d'] : l'appareil avance d'autant
        c = float(np.dot(F[k]['d'], axe[a]))
        if abs(c) < .85: continue                                 # un mur de la rue de travers ne dit rien du décalage le long de celle-ci
        x = du * c + float((Q1[a, [0, 2]] - Q[a, [0, 2]]) @ axe[a]); anc[a] += min(v / 12., 2.) * np.exp(-.5 * ((GRILLE - x) / .3) ** 2); nv[a] += 1
    for s in np.unique(sq):
        L = [i for i in o if sq[i] == s]
        if gl[L[0]]: continue
        S = np.zeros(m); T = []
        for r, a in enumerate(L):
            e = np.zeros(m) if M[a] is None else M[a] - np.median(M[a])
            if r:
                b = L[r - 1]; g = float(np.hypot(*(Q[a, [0, 2]] - Q[b, [0, 2]]))); sg = .10 + .02 * g if tm[a] - tm[b] < 60 and g < 40 else 9.; D = S[None] - .5 * ((GRILLE[:, None] - GRILLE[None]) / sg) ** 2; k = D.argmax(1); T.append(k); S = D[np.arange(m), k]
            S = S + (2.5 if nv[L].sum() > 3 else 6) * e - .03 * GRILLE ** 2 + 4. * np.minimum(anc[a], 4.)
        j = int(S.argmax()); 
        for r in range(len(L) - 1, -1, -1):
            a = L[r]; out[a] = GRILLE[j]; gain[a] = 0 if M[a] is None else M[a][j] - M[a][m // 2]
            if r: j = int(T[r - 1][j])
        dit('  glissement le long de la rue, séquence', int(s), ':', [round(float(out[a]), 2) for a in L][::max(1, len(L) // 12)], 'gain', round(float(gain[L].mean()), 3), ';', int(nv[L].sum()), 'votes du relevé, écart', round(float(np.mean([abs(GRILLE[anc[a].argmax()] - out[a]) for a in L if nv[a]] or [0])), 2), 'm', flush=True)
    return out, axe
LOG = np.log(np.arange(256, dtype=np.float32) + 12)
def accorde(I, J, D, M=None, dit=print, tours=((None, 4), (None, 4), (.5, 2), (.36, 2), (.26, 2), (.2, 2), (.15, 2), (.12, 3))):
    M = M or monde(I, J); F, REFS, A, emps = M; ids = [i for i, d in D.items() if 'pose' in d]; n = len(ids)
    if n < 3: return {}
    t0 = time.time(); Q = np.array([D[i]['pose'] for i in ids], float); sn = {q: k for k, q in enumerate(sorted({D[i]['seq'] for i in ids}))}; sq = np.array([sn[D[i]['seq']] for i in ids]); ns = len(sn); P = index(); rang = {q.decode(): k for k, q in enumerate(P['id'])}; gps = np.array([[P['x'][rang[i]], P['z'][rang[i]]] for i in ids], float); tm = np.array([D[i]['t'] for i in ids]); capg = np.radians(np.array([float(P['cap'][rang[i]]) for i in ids])) + np.array([D[i].get('quart', 0.) for i in ids]); pente = np.array([D[i]['pente'][:2] for i in ids]); pfort = np.array([D[i]['pente'][2] for i in ids]); note = np.array([D[i]['note'] for i in ids]); fia = np.array([1. if bonne(D[i]) else .35 for i in ids]) * np.clip(note, .1, 1); gl = np.array([D[i]['dens'] > 20 for i in ids])
    tour_ = lambda x: (x + np.pi) % (2 * np.pi) - np.pi; S = np.array([sol_ici(p, F, A) for p in Q]); S = np.where(np.isfinite(S), S, Q[:, 1] - 2.2)
    Q[gl, 0], Q[gl, 2], Q[gl, 3], Q[gl, 1] = gps[gl, 0], gps[gl, 1], capg[gl], S[gl] + 2.1; Q[gl, 4:] = pente[gl]; P0 = Q.copy(); fia[gl] = 1.; hs = np.full(ns, 2.15)      # le relevé de la Métropole (dens > 20) est bien placé : il tient tout le reste
    for q in range(ns):
        k = (sq == q) & ~gl
        if k.sum() > 2: hs[q] = np.clip(mediane((Q[:, 1] - S)[k], fia[k]), 1.7, 2.7)
    o = np.lexsort((tm, sq)); succ = [(int(a), int(b)) for a, b in zip(o[:-1], o[1:]) if sq[a] == sq[b] and tm[b] - tm[a] < 60 and np.hypot(*(gps[a] - gps[b])) < 50]
    from multiprocessing import RawArray
    E_.update(M=M, ids=ids, sq=sq, Q=Q, gris=np.frombuffer(RawArray('B', n * 2048 * 1024), np.uint8).reshape(n, 1024, 2048)); E_['ok'] = carte(_gris, range(n))
    def lie(Q, croise, cherche, votes=False):
        E_.update(Q=Q, croise=croise, cherche=cherche, votes=votes, gl=gl); par = collections.defaultdict(list)
        for a, L in carte(_traits, range(n)):
            for k, uc, w, t in L: par[k].append((a, uc, w, t))
        E_['par'] = par; return [l for L in carte(_lie, [k for k in par if len(par[k]) > 1]) for l in L]
    def blocs_liens(LI, Q, sig, ks):
        a, b, k = [np.concatenate([np.full(len(l[3]), l[c]) for l in LI]) for c in range(3)]; da, db = [np.concatenate([l[c] for l in LI]).astype(np.float64) for c in (3, 4)]; O, Dd, N = [np.array([F[i][c] for i in k]) for c in 'odn']; pl = np.concatenate([np.full(len(l[3]), 3 / math.sqrt(len(l[3]))) for l in LI]); ua, ya, Ja = derive(da, a, Q, O, Dd, N); ub, yb, Jb = derive(db, b, Q, O, Dd, N); r = np.hypot(ua - ub, ya - yb); w = cauchy(r, pl / sig ** 2 * np.minimum(confiance(da, Q[a], N), confiance(db, Q[b], N)), ks); return [([(a, Ja[0]), (b, -Jb[0])], ua - ub, w, None), ([(a, Ja[1]), (b, -Jb[1])], ya - yb, w, None)], (a, b, r)
    def blocs_tenue(Q, hs, fort):
        e = np.eye(6); B = []; t = np.arange(n); un = lambda k, m=n: np.repeat(e[k][None], m, 0); r = Q[:, 1] - S - hs[sq]; B.append(([(t, un(1))], r, cauchy(r, np.full(n, 1 / .10 ** 2), 2.), (sq, -1.))); B.append(([], hs - 2.15, np.full(ns, 1 / .3 ** 2), (np.arange(ns), 1.)))
        for k, j in ((4, 0), (5, 1)): r = Q[:, k] - pente[:, j]; B.append(([(t, un(k))], r, cauchy(r, np.clip(pfort * 3, .1, 1.5) / math.radians(.5) ** 2, 2.), None))
        for k in (0, 2): r = Q[:, k] - P0[:, k]; B.append(([(t, un(k))], r, np.where(gl, 1 / .25 ** 2, cauchy(r, fia * fort / .5 ** 2, 1.)), None)); r = np.where(gl, np.sign(r) * np.maximum(np.abs(r) - .4, 0), 0); B.append(([(t, un(k))], r, np.where(np.abs(r) > 0, 3000., 0.), None))
        r = tour_(Q[:, 3] - P0[:, 3]); B.append(([(t, un(3))], r, np.where(gl, 1 / math.radians(.5) ** 2, cauchy(r, fia * fort / math.radians(1.5) ** 2, 1.)), None)); r = np.where(gl, np.sign(r) * np.maximum(np.abs(r) - .02, 0), 0); B.append(([(t, un(3))], r, np.where(np.abs(r) > 0, 2e6, 0.), None))
        if succ:
            a, b = np.array(succ).T; g = np.hypot(*(gps[a] - gps[b]).T); m = len(a)
            for k, j in ((0, 0), (2, 1)): r = (Q[a, k] - gps[a, j]) - (Q[b, k] - gps[b, j]); B.append(([(a, un(k, m)), (b, -un(k, m))], r, cauchy(r, 1 / (.7 + .06 * g) ** 2, 2.), None))
            r = tour_(Q[a, 3] - Q[b, 3] - capg[a] + capg[b]); B.append(([(a, un(3, m)), (b, -un(3, m))], r, cauchy(r, np.full(m, 1 / math.radians(6) ** 2), 2.), None))
        return B
    def blocs_fenetres(Q, cher):
        E_['Q'], E_['cher'] = Q, cher; T = [t for L in carte(_fenetre, range(n)) for t in L]
        if len(T) < 20: return [], None
        a, k, ray, uu, yy, v, w, g = [np.array(q) for q in zip(*T)]; O, Dd, N = [np.array([F[i][c] for i in k]) for c in 'odn']; u, y, Jx = derive(ray, a, Q, O, Dd, N); r = np.where(v, u - uu, y - yy); Jm = np.where(v[:, None], Jx[0], Jx[1]); part = (g * 7919 + 13) % 5 == 0; w = w / np.median(w); return [([(a, Jm)], r, np.where(part, 0, cauchy(r, np.clip(w, .2, 2) / .12 ** 2, 1.)), None)], (a, r, part)
    LI, repris, VO, Q1 = [], [], [], Q
    for ph, (cher, fois) in enumerate(tours):
        if ph == 1 and LI:                                       # peu de points communs, ou décalage qui jure avec ses voisins : on repart du décalage des voisins
            _, (la, lb, lr) = blocs_liens(LI, Q, .15, 1.5); nl = np.bincount(np.r_[la[lr < .3], lb[lr < .3]], minlength=n); de = np.c_[Q[:, 0] - gps[:, 0], Q[:, 2] - gps[:, 1], tour_(Q[:, 3] - capg), Q[:, 1] - S]; bon = nl >= 30
            for a in np.nonzero(~gl)[0]:
                v = np.nonzero((sq == sq[a]) & bon & (np.abs(tm - tm[a]) < 90) & (np.arange(n) != a))[0]
                if len(v) < 2: continue
                m = np.median(de[v[np.argsort(np.abs(tm[v] - tm[a]))[:6]]], 0)
                if nl[a] < 30 or math.hypot(*(de[a, :2] - m[:2])) > 2.5: Q[a] = [gps[a, 0] + m[0], S[a] + m[3], gps[a, 1] + m[1], capg[a] + m[2], *pente[a]]; P0[a] = Q[a]; fia[a] = .1; repris.append(a)
        if ph == 2:                                              # l'assemblage est rigide : on fait glisser chaque séquence jusqu'à ce que tout tombe juste, et seulement alors on relie les séquences entre elles (avant, elles se raccrochaient à la fenêtre d'à côté)
            if 'LYON_GARDE' in os.environ: pickle.dump(dict(Q=Q, hs=hs, LI=LI, P0=P0, fia=fia, ids=ids), open(EQ + 'poses/garde.pkl', 'wb'))
            g, axe = glisse(Q, sq, tm, gl, n, dit, VO, Q1); Q = Q.copy(); Q[:, 0] += g * axe[:, 0]; Q[:, 2] += g * axe[:, 1]; P0 = np.where(gl[:, None], P0, Q); dit('  ', round(time.time() - t0), 's', flush=True)
        if ph < 3:
            Q1 = Q.copy(); LI = lie(Q, ph == 2, (1.1, .7) if ph == 2 else (3., 1.6), ph == 1); VO = [l for l in LI if l[0] == 'vote'] if ph == 1 else VO if ph == 2 else []; LI = [l for l in LI if l[0] != 'vote']; dit('  liaisons :', len(LI), 'paires,', sum(len(l[3]) for l in LI), 'points ;', len(repris), 'panoramas repris d’après leurs voisins', round(time.time() - t0), 's', flush=True)
        if not LI: return {}
        for _ in range(fois * (3 if cher is None else 1)):
            B = blocs_liens(LI, Q, .05 if ph else .15, 1.5)[0] + blocs_tenue(Q, hs, 1. if cher is None else .3 if ph == 2 else .05)
            if cher is not None: B += blocs_fenetres(Q, cher)[0]
            d, dh = resout(n, ns, B); d[:, :3] = np.clip(d[:, :3], -.8, .8); d[:, 3:] = np.clip(d[:, 3:], -.12, .12); Q = Q + d; hs = hs + np.clip(dh, -.3, .3)
    _, (la, lb, lr) = blocs_liens(LI, Q, .05, 1.5); _, fe = blocs_fenetres(Q, .3); out = {}
    for a in range(n):
        k = (la == a) | (lb == a); r = fe[1][fe[0] == a] if fe is not None else np.array([]); out[ids[a]] = dict(pose=Q[a].copy(), acc=float(np.median(lr[k])) if k.sum() > 7 else None, na=int(k.sum()), fen=float(np.median(np.abs(r))) if len(r) > 5 else None, nf=len(r), biais=float(np.median(r)) if len(r) > 5 else None, h=float(Q[a, 1] - S[a]), seq=D[ids[a]]['seq'], t=int(tm[a]), dens=D[ids[a]]['dens'], note=float(note[a]), dep=float(math.hypot(Q[a, 0] - P0[a, 0], Q[a, 2] - P0[a, 2])), gps=float(math.hypot(Q[a, 0] - gps[a, 0], Q[a, 2] - gps[a, 1])))
    if fe is not None: dit('  accord entre prises', round(float(np.median(lr)), 3), 'm ; vraies fenêtres', round(float(np.median(np.abs(fe[1]))), 3), 'm, tenues à part', round(float(np.median(np.abs(fe[1][fe[2]]))), 3), 'm (', int(fe[2].sum()), ') ; relevé de la Métropole déplacé de', [round(float(v), 2) for v in np.percentile([out[ids[a]]['gps'] for a in np.nonzero(gl)[0]] or [0], (50, 90))], 'm', round(time.time() - t0), 's', flush=True)
    dit('  hauteurs d’appareil', {q: round(float(hs[k]), 2) for q, k in sn.items()}, flush=True); E_.clear(); return out
def mediane(v, w): o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, c[-1] / 2)])
def chauffe():
    """compile une fois pour toutes les fonctions rapides, avant de lancer les ouvriers"""
    E = np.zeros((4, 8, 16), np.float32); _note(np.zeros((1, 6)), np.ones((2, 3)), np.zeros(2, np.int64), np.ones(2, np.float32), E, np.zeros((8, 16), np.float32), np.ones((1, 3)), np.ones(1), .3); pano.cartes(dict(o=(0, 5), d=(1, 0), n=(0, -1)), np.zeros(6), 0., 1., 0., 1., 4)
