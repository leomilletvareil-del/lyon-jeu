"""Tous les panoramas d'un quartier accordés ensemble : les mêmes détails d'un mur, vus par plusieurs panoramas, doivent tomber au même endroit de ce mur.
Seul, un panorama se trompe parfois d'un étage ou d'une fenêtre ; ensemble, ils forment un assemblage rigide que les vraies fenêtres, le sol et la hauteur (constante) de l'appareil tiennent en place.
  accorde(I, J, D) -> { id: { pose, acc (m, écart médian avec les autres prises), na (liaisons), fen (m, écart médian aux fenêtres), nf, h, seq, t, dens } }"""
import time, collections
from poses import *
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
PT = 24; _sift = functools.lru_cache(maxsize=1)(lambda: cv2.SIFT_create(nfeatures=700, contrastThreshold=.015, edgeThreshold=14, sigma=1.3))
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
    K, S = _sift().compute(g, K); S = np.sqrt(S / (S.sum(1, keepdims=True) + 1e-6)); q = np.array([k.pt for k in K]); u, y = u0 + (q[:, 0] + .5) / PT, y1 - (q[:, 1] + .5) / PT; return np.float32(u), np.float32(y), np.float32(rayons(u, y, f, p)), np.float32(S)
def liaisons(a, b, du=3., dy=1.6, maxi=36):
    """mêmes détails dans deux prises du même mur -> rangs (n, 2)"""
    D = a[3] @ b[3].T; G = (np.abs(a[0][:, None] - b[0][None]) < du) & (np.abs(a[1][:, None] - b[1][None]) < dy); D = np.where(G, D, 0); r = np.arange(len(D)); j = D.argmax(1); v = D[r, j]; E = D.copy(); E[r, j] = 0; loin = (np.abs(a[0][:, None] * 0 + b[0][None] - b[0][j][:, None]) > .12) | (np.abs(b[1][None] - b[1][j][:, None]) > .12); s = np.where(loin, E, 0).max(1); ok = (v > .74) & (2 - 2 * v < .72 * (2 - 2 * s)) & (D.argmax(0)[j] == r)
    if ok.sum() < 8: return None
    i, j = np.nonzero(ok)[0], j[ok]; A, B = np.float32(np.c_[a[0][i], a[1][i]]), np.float32(np.c_[b[0][j], b[1][j]]); H, m = cv2.findHomography(A, B, cv2.RANSAC, .11, maxIters=1500, confidence=.999)
    if H is None or m.sum() < 8: return None
    H = H / H[2, 2]
    if abs(H[0, 0] - 1) > .5 or abs(H[1, 1] - 1) > .5 or abs(H[0, 1]) > .35 or abs(H[1, 0]) > .35: return None
    k = np.nonzero(m.ravel())[0]; q = np.ptp(A[k], 0)
    if q[0] < 1.2 or q[1] < .8: return None
    if len(k) > maxi: k = k[np.linspace(0, len(k) - 1, maxi).astype(int)]
    return np.c_[i[k], j[k]]
def coupe(d, p, O, Dd, N):
    """rayons d (n, 3) des appareils p (n, 6) -> (u, y) sur les murs (O origine, Dd direction, N normale)"""
    s, c = np.sin(p[:, 3]), np.cos(p[:, 3]); ct, st, cr, sr = np.cos(p[:, 4]), np.sin(p[:, 4]), np.cos(p[:, 5]), np.sin(p[:, 5]); a, b = cr * d[:, 0] - sr * d[:, 1], sr * d[:, 0] + cr * d[:, 1]; e, g = ct * b + st * d[:, 2], -st * b + ct * d[:, 2]; X, Y, Z = c * a + s * g, e, s * a - c * g
    v = X * N[:, 0] + Z * N[:, 1]; v = np.where(np.abs(v) < 1e-3, -1e-3, v); t = -((p[:, 0] - O[:, 0]) * N[:, 0] + (p[:, 2] - O[:, 1]) * N[:, 1]) / v; return (p[:, 0] + t * X - O[:, 0]) * Dd[:, 0] + (p[:, 2] + t * Z - O[:, 1]) * Dd[:, 1], p[:, 1] + t * Y
def poids(d, p, N):
    """confiance d'un rayon : faible quand il rase le mur"""
    s, c = np.sin(p[:, 3]), np.cos(p[:, 3]); ct, st, cr, sr = np.cos(p[:, 4]), np.sin(p[:, 4]), np.cos(p[:, 5]), np.sin(p[:, 5]); a, b = cr * d[:, 0] - sr * d[:, 1], sr * d[:, 0] + cr * d[:, 1]; g = -st * b + ct * d[:, 2]; return np.clip((np.abs((c * a + s * g) * N[:, 0] + (s * a - c * g) * N[:, 1]) - .15) / .35, 1e-3, 1) ** 2
PAS = np.array([.01, .01, .01, .001, .001, .001])
def derive(d, a, Q, O, Dd, N):
    p = Q[a]; u, y = coupe(d, p, O, Dd, N); J = np.empty((2, len(a), 6))
    for k in range(6):
        e = np.zeros(6); e[k] = PAS[k]; u1, y1 = coupe(d, p + e, O, Dd, N); u0, y0 = coupe(d, p - e, O, Dd, N); J[0, :, k] = (u1 - u0) / (2 * PAS[k]); J[1, :, k] = (y1 - y0) / (2 * PAS[k])
    return u, y, J
class Assemblage:
    """moindres carrés robustes sur toutes les poses à la fois"""
    def __init__(s, Q, seq): s.Q = Q.copy(); s.seqs = {q: k for k, q in enumerate(sorted(set(seq)))}; s.sq = np.array([s.seqs[q] for q in seq]); s.n = len(Q)
    def pas(s, B):
        """B : blocs (lignes [ (rang pano, jacobien (m, 6)) …], écart (m), poids (m), [rang de séquence]) ; une étape de Gauss-Newton"""
        nv = 6 * s.n + len(s.seqs); L, C, V, R_ = [], [], [], []; m0 = 0
        for blocs, r, w, h in B:
            m = len(r); q = np.sqrt(w)
            for a, J in blocs: L.append(np.repeat(np.arange(m) + m0, 6)); C.append((6 * a[:, None] + np.arange(6)).ravel()); V.append((J * q[:, None]).ravel())
            if h is not None: L.append(np.arange(m) + m0); C.append(6 * s.n + h); V.append(-q)
            R_.append(r * q); m0 += m
        A = coo_matrix((np.concatenate(V), (np.concatenate(L), np.concatenate(C))), (m0, nv)).tocsc(); r = np.concatenate(R_); H = (A.T @ A).tocsc(); H.setdiag(H.diagonal() + np.r_[np.tile([6., 6., 6., 2500., 2500., 2500.], s.n), np.full(len(s.seqs), 6.)]); d = splu(H).solve(-(A.T @ r)); return d[:6 * s.n].reshape(-1, 6), d[6 * s.n:]
def cauchy(r, w, k): return w / (1 + w * r * r / (k * k))
def accorde(I, J, D, M=None, dit=print, garde=lambda d: 'pose' in d, tours=((None, 4), (None, 4), (.5, 2), (.36, 2), (.26, 2), (.2, 2), (.15, 2), (.12, 3)), images=pano.image_sd):
    F, REFS, A, emps = M or monde(I, J); ids = [i for i, d in D.items() if garde(d)]
    if len(ids) < 3: return {}
    t0 = time.time(); P0 = np.array([D[i]['pose'] for i in ids]); seq = [D[i]['seq'] for i in ids]; n = len(ids); X = Assemblage(P0, seq); Q = X.Q; P = index(); rang = {q.decode(): k for k, q in enumerate(P['id'])} if n > 400 else {i: int(np.nonzero(P['id'] == i.encode())[0][0]) for i in ids}; gps = np.array([[P['x'][rang[i]], P['z'][rang[i]]] for i in ids]); tm = np.array([D[i]['t'] for i in ids]); capg = np.array([D[i]['pose'][3] - D[i]['dcap'] for i in ids]); pente = np.array([D[i]['pente'][:2] for i in ids]); pfort = np.array([D[i]['pente'][2] for i in ids])
    note = np.array([D[i]['note'] for i in ids]); fia = np.array([1. if bonne(D[i]) else .35 for i in ids]) * np.clip(note, .1, 1); hs = np.zeros(len(X.seqs))
    # sol sous chaque appareil : pied des murs voisins
    mil = np.array([[f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2] for f in F])
    def sol(p):
        v = []
        for k in A.query_ball_point([p[0], p[2]], 22):
            f = F[k]; dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; u = min(max(dx * f['d'][0] + dz * f['d'][1], 0), f['L']); r = math.hypot(dx - f['d'][0] * u, dz - f['d'][1] * u)
            if w > .5 and r < 16: v.append((f['s'][0] + (f['s'][1] - f['s'][0]) * u / f['L'], 1 / (1 + r * r)))
        if not v: return np.nan
        v = np.array(v); o = np.argsort(v[:, 0]); c = np.cumsum(v[o, 1]); return v[o, 0][np.searchsorted(c, c[-1] / 2)]
    S = np.array([sol(p) for p in Q]); S = np.where(np.isfinite(S), S, Q[:, 1] - 2.2); h0 = Q[:, 1] - S
    for q in range(len(hs)): k = X.sq == q; hs[q] = np.clip(mediane(h0[k], fia[k]), 1.6, 3.2) if k.sum() > 2 else 2.3
    gl = np.array([D[i]['dens'] > 20 for i in ids]); Q[gl, 0], Q[gl, 2], Q[gl, 3] = gps[gl, 0], gps[gl, 1], capg[gl]; Q[gl, 1] = S[gl] + 2.1; Q[gl, 4:] = pente[gl]; P0 = Q.copy(); fia[gl] = 1.      # le relevé de la Métropole est placé à 10-30 cm : il tient tout le reste
    succ = [(a, b) for a, b in suivants(X.sq, tm, gps)]; ims = {}; LI = []; TR = {}
    def lie(Q, vieux):
        """liaisons entre prises, d'après les poses du moment"""
        TR.clear(); par = collections.defaultdict(list)
        for a in range(n):
            im = images(ids[a])
            if im is None: continue
            p = Q[a]
            for k in visibles(p[0], p[2], F, A, emps, 24.):
                f = F[k]; dx, dz = p[0] - f['o'][0], p[2] - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; uc = dx * f['d'][0] + dz * f['d'][1]; t = traits(im, f, p, uc, max(w, 1.5))
                if t is not None: TR[a, k] = t; par[k].append((a, uc, w))
        out = []
        for k, L in par.items():
            f = F[k]
            for a, ua, wa in L:
                V = sorted(((abs(ua - ub) + (6 if X.sq[a] != X.sq[b] else 0) + 2 * abs(math.log(max(wa, 1.5) / max(wb, 1.5))), b) for b, ub, wb in L if b != a)); memes = [b for _, b in V if X.sq[b] == X.sq[a]][:5]; autres, vu = [], collections.Counter()
                for _, b in V:
                    if X.sq[b] != X.sq[a] and vu[X.sq[b]] < 2 and len(autres) < 5: autres.append(b); vu[X.sq[b]] += 1
                for b in memes + autres:
                    if (min(a, b), max(a, b), k) in vieux: continue
                    vieux[min(a, b), max(a, b), k] = 1; g = liaisons(TR[a, k], TR[b, k])
                    if g is not None: out.append((a, b, k, TR[a, k][2][g[:, 0]], TR[b, k][2][g[:, 1]]))
        return out
    def blocs_liens(LI, Q, sig, ks):
        a = np.concatenate([np.full(len(l[3]), l[0]) for l in LI]); b = np.concatenate([np.full(len(l[3]), l[1]) for l in LI]); k = np.concatenate([np.full(len(l[3]), l[2]) for l in LI]); da, db = np.concatenate([l[3] for l in LI]).astype(np.float64), np.concatenate([l[4] for l in LI]).astype(np.float64); O = np.array([F[i]['o'] for i in k]); Dd = np.array([F[i]['d'] for i in k]); N = np.array([F[i]['n'] for i in k]); pl = np.concatenate([np.full(len(l[3]), 1 / math.sqrt(len(l[3]))) for l in LI]) * 3
        ua, ya, Ja = derive(da, a, Q, O, Dd, N); ub, yb, Jb = derive(db, b, Q, O, Dd, N); r = np.hypot(ua - ub, ya - yb); w = cauchy(r, pl / sig ** 2 * np.minimum(poids(da, Q[a], N), poids(db, Q[b], N)), ks); return [([(a, Ja[0]), (b, -Jb[0])], ua - ub, w, None), ([(a, Ja[1]), (b, -Jb[1])], ya - yb, w, None)], (a, b, r)
    def blocs_tenue(Q, hs, fort, dep):
        e = np.eye(6); B = []; t = np.arange(n); un = lambda k: np.repeat(e[k][None], n, 0)
        r = Q[:, 1] - S - hs[X.sq]; B.append(([(t, un(1))], r, cauchy(r, np.full(n, 1 / .10 ** 2), 2.), X.sq)); q = np.arange(len(hs)); r = hs - 2.15; B.append(([], r, np.full(len(hs), 1 / .3 ** 2), q))
        for k, j in ((4, 0), (5, 1)): r = Q[:, k] - pente[:, j]; B.append(([(t, un(k))], r, cauchy(r, np.clip(pfort * 3, .1, 1.5) / math.radians(.5) ** 2, 2.), None))
        for k, j in ((0, 0), (2, 1)): r = Q[:, k] - P0[:, k]; B.append(([(t, un(k))], r, np.where(gl, 1 / .2 ** 2, cauchy(r, fia * fort / .5 ** 2, 1.)), None))
        r = (Q[:, 3] - P0[:, 3] + np.pi) % (2 * np.pi) - np.pi; B.append(([(t, un(3))], r, np.where(gl, 1 / math.radians(.4) ** 2, cauchy(r, fia * fort / math.radians(1.5) ** 2, 1.)), None))
        if succ:
            a, b = np.array(succ).T; g = np.hypot(*(gps[a] - gps[b]).T); m = len(a); ea = lambda k: np.repeat(e[k][None], m, 0)
            for k, j in ((0, 0), (2, 1)): r = (Q[a, k] - gps[a, j]) - (Q[b, k] - gps[b, j]); B.append(([(a, ea(k)), (b, -ea(k))], r, cauchy(r, 1 / (.7 + .06 * g) ** 2, 2.), None))
            r = (Q[a, 3] - Q[b, 3] - capg[a] + capg[b] + np.pi) % (2 * np.pi) - np.pi; B.append(([(a, ea(3)), (b, -ea(3))], r, cauchy(r, np.full(m, 1 / math.radians(6) ** 2), 2.), None))
        return B
    gris, pts, mesure = {}, {}, {}
    def blocs_fenetres(Q, cher, dernier):
        B = ([], [], [], [], [], [], [], []); 
        for a in range(n):
            if a not in gris: im = images(ids[a]); gris[a] = None if im is None else np.log(cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), .8).astype(np.float32) + 12).astype(np.float16)
            if gris[a] is None: continue
            if a not in pts or cher > .3:
                t = points(Q[a][0], Q[a][2], visibles(Q[a][0], Q[a][2], F, A, emps, 22.), F, REFS, 2600); pts[a] = None if t is None else [q[t[4] != -1] for q in t]
            t = pts[a]
            if t is None or len(t[0]) < 24: continue
            Pp, c, w, fa, g = t; de, fo, ob, N, px = ecarts(gris[a].astype(np.float32), Q[a], t, F, cher); ok = fo > 1.6; grp = fa * 1000 + g; o = np.lexsort((c, grp)); cl = grp[o] * 4 + c[o]; deb = np.r_[0, np.nonzero(np.diff(cl))[0] + 1, len(o)]
            for i, j in zip(deb[:-1], deb[1:]):                  # un bord de fenêtre se décale d'un bloc : une seule mesure par bord
                q = o[i:j]; q = q[ok[q]]
                if len(q) < 3: continue
                m = np.median(de[q]); q = q[np.abs(de[q] - m) < .06]
                if len(q) < 3 or len(q) < .4 * (j - i): continue
                f = F[fa[q[0]]]; v = c[q[0]] < 2; p = Pp[q].mean(0); u = (p[0] - f['o'][0]) * f['d'][0] + (p[2] - f['o'][1]) * f['d'][1]; m = de[q].mean(); B[0].append(a); B[1].append(fa[q[0]]); B[2].append(rayons(np.array([u + (m if v else 0)]), np.array([p[1] + (0 if v else m)]), f, Q[a])[0]); B[3].append(u); B[4].append(p[1]); B[5].append(v); B[6].append(float(w[q].mean())); B[7].append(grp[q[0]])
        if len(B[0]) < 20: return [], None
        a, k = np.array(B[0]), B[1]; O, Dd, N = [np.array([F[i][c] for i in k]) for c in 'odn']; u, y, Jx = derive(np.array(B[2]), a, Q, O, Dd, N); v = np.array(B[5]); r = np.where(v, u - np.array(B[3]), y - np.array(B[4])); Jm = np.where(v[:, None], Jx[0], Jx[1]); part = (np.array(B[7]) * 7919 + 13) % 5 == 0; w = np.array(B[6]); w = w / np.median(w); return [([(a, Jm)], r, np.where(part, 0, cauchy(r, np.clip(w, .2, 2) / .12 ** 2, 1.)), None)], (a, r, part)
    vieux = {}; repris = []
    for ph, (cher, fois) in enumerate(tours):
        if ph == 0 or ph == 1:
            if ph == 1:
                Bl, (la, lb, lr) = blocs_liens(LI, Q, .15, 1.5); nl = np.bincount(np.r_[la[lr < .3], lb[lr < .3]], minlength=n); de = np.c_[Q[:, 0] - gps[:, 0], Q[:, 2] - gps[:, 1], (Q[:, 3] - capg + np.pi) % (2 * np.pi) - np.pi, Q[:, 1] - S]; bon = nl >= 30
                for a in np.nonzero(~gl)[0]:                     # peu de liaisons, ou décalage qui jure avec ses voisins : on repart du décalage des voisins
                    v = np.nonzero((X.sq == X.sq[a]) & bon & (np.abs(tm - tm[a]) < 90) & (np.arange(n) != a))[0]
                    if len(v) < 2: continue
                    v = v[np.argsort(np.abs(tm[v] - tm[a]))[:6]]; m = np.median(de[v], 0)
                    if nl[a] < 30 or math.hypot(*(de[a, :2] - m[:2])) > 2.5: Q[a] = [gps[a, 0] + m[0], S[a] + m[3], gps[a, 1] + m[1], capg[a] + m[2], *pente[a]]; P0[a] = Q[a]; fia[a] = .1; repris.append(a)
                vieux = {}; LI = []; dit('  repris d’après leurs voisins :', len(repris), flush=True)
            LI += lie(Q, vieux); dit('  liaisons :', len(LI), 'paires,', sum(len(l[3]) for l in LI), 'points', round(time.time() - t0), 's', flush=True)
            if not LI: return {}
        for _ in range(fois):
            for _ in range(3 if cher is None else 1):
                Bl, inf = blocs_liens(LI, Q, .05 if ph else .15, 1.5); B = Bl + blocs_tenue(Q, hs, 1. if cher is None else .02, None); fe = None
                if cher is not None: b, fe = blocs_fenetres(Q, cher, False); B += b
                d, dh = X.pas(B); d[:, :3] = np.clip(d[:, :3], -.8, .8); d[:, 3:] = np.clip(d[:, 3:], -.12, .12); Q += d; hs += np.clip(dh, -.3, .3)
    Bl, (la, lb, lr) = blocs_liens(LI, Q, .05, 1.5); _, fe = blocs_fenetres(Q, .3, True); out = {}
    for a in range(n):
        k = (la == a) | (lb == a); acc = float(np.median(lr[k])) if k.sum() > 7 else None; f = fe is not None and (fe[0] == a); r = fe[1][f] if fe is not None else np.array([]); out[ids[a]] = dict(pose=Q[a].copy(), acc=acc, na=int(k.sum()), fen=float(np.median(np.abs(r))) if len(r) > 5 else None, nf=len(r), biais=float(np.median(r)) if len(r) > 5 else None, h=float(Q[a, 1] - S[a]), seq=seq[a], t=int(tm[a]), dens=D[ids[a]]['dens'], note=float(note[a]), dep=float(math.hypot(Q[a, 0] - P0[a, 0], Q[a, 2] - P0[a, 2])))
    if fe is not None: dit('  accord entre prises', round(float(np.median(lr)), 3), 'm ; fenêtres', round(float(np.median(np.abs(fe[1]))), 3), 'm, tenues à part', round(float(np.median(np.abs(fe[1][fe[2]]))), 3), 'm (', int(fe[2].sum()), ')', round(time.time() - t0), 's', flush=True)
    dit('  hauteurs d’appareil', {q: round(float(hs[k]), 2) for q, k in X.seqs.items()}, flush=True); return out
def mediane(v, w): o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, c[-1] / 2)])
def suivants(sq, t, gps):
    o = np.lexsort((t, sq)); return [(int(a), int(b)) for a, b in zip(o[:-1], o[1:]) if sq[a] == sq[b] and t[b] - t[a] < 60 and np.hypot(*(gps[a] - gps[b])) < 50]
