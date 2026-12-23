"""Vêtements d'hiver et accessoires fabriqués autour du corps de chaque avatar (pose de repos, mètres) :
manteaux (volume gonflé autour du torse et des bras), écharpe, bonnet, sac à dos, sac porté, téléphone, parapluie, tablier.
Chaque pièce : dict(P, tri, uv, page, B=indices d'os (n,4), W=poids (n,4), opt=numéro d'option)."""
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import fast_simplification
from commun import OS

I = {n: k for k, n in enumerate(OS)}
PAGE = dict(corps=0, tete=1, cheveux=2, acc=3, manteau=4, doudoune=5, parka=6)
OPT = dict(base=0, manteau=1, echarpe=2, bonnet=3, sacados=4, sac=5, telephone=6, parapluie=7)

def lisse_pas(a, b, x): t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

def seme(P, tri, pas=0.011):
    """Points serrés sur une surface, avec l'indice du triangle."""
    a, b, c = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]; out, src = [], []
    L = np.maximum(np.maximum(np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1)), np.linalg.norm(c - a, axis=1)); N = np.clip(np.ceil(L / pas).astype(int), 1, 14)
    for n in np.unique(N):
        s = np.where(N == n)[0]
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n; out.append(a[s] * (1 - u - v) + b[s] * u + c[s] * v); src.append(s)
    return np.concatenate(out), np.concatenate(src)

def haut4(W):
    B = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, B, 1); w = np.where(w < 0.02, 0, w); return B, w / w.sum(1, keepdims=True)

TYPES = {   # ourlet (fraction de la hauteur du bassin), épaisseurs, évasement
    'manteau': dict(ourlet=0.52, torse=0.020, manche=0.013, evase=0.085, col=0.034, flou=1.5),
    'parka': dict(ourlet=0.76, torse=0.028, manche=0.018, evase=0.03, col=0.036, flou=1.5),
    'doudoune': dict(ourlet=0.965, torse=0.036, manche=0.024, evase=-0.01, col=0.042, flou=1.6),
}

def manteau(genre, P, tri, W, R, cible=2300, h=0.0075):
    """Volume du manteau : distance au corps gonflée, jupe évasée, col, puis maillage simplifié, poids et UV."""
    T = TYPES[genre]; ph = R['Pelvis'][1, 3]; ech = ph / 0.91; ourlet = T['ourlet'] * ph; tete = R['Head'][:3, 3]; cou = R['Neck'][:3, 3]
    grp = np.zeros(len(OS), int)                                   # 1 torse, 2 bras, 3 hanches
    for n, k in I.items():
        if n in ('Spine', 'Spine1', 'Spine2', 'Neck') or 'Clavicle' in n: grp[k] = 1
        elif 'UpperArm' in n or 'Forearm' in n: grp[k] = 2
        elif n == 'Pelvis' or 'Thigh' in n: grp[k] = 3
    dom = grp[W.argmax(1)]; dt = dom[tri]; ok = (dt > 0).all(1) & (P[tri][:, :, 1].min(1) > ourlet - 0.02) & (P[tri][:, :, 1].max(1) < tete[1] - 0.01)
    pts, src = seme(P, tri[ok]); bras = (dt[ok][src] == 2).mean(1)
    lo = np.array([-0.66 * ech, ourlet - 0.03, -0.30]); hi = np.array([0.66 * ech, tete[1] + 0.03, 0.30]); n = np.ceil((hi - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32); X, Y, Z = G[..., 0], G[..., 1], G[..., 2]
    d, q = cKDTree(pts).query(G.reshape(-1, 3), distance_upper_bound=0.09, workers=2); d = np.minimum(d, 0.09).reshape(X.shape).astype(np.float32)
    r = np.full(len(pts) + 1, 0, np.float32); r[:-1] = T['torse'] * (1 - bras) + T['manche'] * bras; ep = ndimage.gaussian_filter(r[q].reshape(X.shape), 3)
    ep = np.where(d >= 0.09, T['torse'], ep); f = d - ep
    lab, _ = ndimage.label(f > 0); dehors = lab == lab[0, -1, 0]
    for c in ((-1, -1, 0), (0, -1, -1), (-1, -1, -1), (X.shape[0] // 2, -1, 0)): dehors |= lab == lab[c]
    f = np.where((f > 0) & ~dehors, -0.03, f); f = ndimage.gaussian_filter(f, T['flou'] * 0.0075 / h)
    # jupe : ellipse qui prolonge les hanches
    H = P[(dom != 2) & (np.abs(P[:, 0]) < 0.26 * ech) & (np.abs(P[:, 1] - ph * 1.0) < 0.05)]; zc = (H[:, 2].max() + H[:, 2].min()) / 2
    a0 = np.abs(H[:, 0]).max() + T['torse'] * 0.9; b0 = (H[:, 2].max() - H[:, 2].min()) / 2 + T['torse'] * 0.9
    k = np.clip((ph * 1.0 - Y) / (ph * 0.5), 0, 1.2); mont = lisse_pas(ph * 0.94, ph * 1.16, Y) * 0.055; a = a0 + T['evase'] * k - mont; b = b0 + T['evase'] * 1.1 * k - mont * 0.8
    if genre == 'doudoune': serre = lisse_pas(0.06, 0.0, Y - ourlet) * 0.018; a = a - serre; b = b - serre
    e = np.sqrt((X / a) ** 2 + ((Z - zc) / b) ** 2); jupe = np.maximum((e - 1) * np.minimum(a, b), Y - ph * 1.13); f = smin(f, jupe, 0.055)
    if genre == 'doudoune': f = np.where(Y < ourlet + 0.07, np.maximum(f, (e - 1) * np.minimum(a, b) - 0.002), f)
    # col : anneau autour du cou
    ax = tete - cou; yb = cou[1] - 0.015; yc = yb + 0.02 + T['col'] + 0.20 * (tete[1] - cou[1]); t = np.clip((Y - cou[1]) / ax[1], -1, 2); cx, cz = cou[0] + ax[0] * t, cou[2] + ax[2] * t + 0.004
    C = P[(dom == 1) & (np.abs(P[:, 1] - cou[1] - 0.03) < 0.03)]; rc = np.hypot(X - cx, (Z - cz) * 0.92); r0 = 0.074 * ech + T['torse'] * 0.55 + 0.022 * lisse_pas(yb + 0.05, yb - 0.02, Y)
    haut = yc - 0.26 * (Z - cz); col = np.maximum(np.maximum(rc - r0, yb - 0.03 - Y), Y - haut); f = smin(f, col, 0.022)
    f = np.maximum(f, np.where(rc < r0 + 0.05, Y - haut, -1)); creux = np.maximum(rc - (r0 - 0.013), haut - 0.055 - Y); f = np.maximum(f, -creux)
    # ourlet creux, manches coupées au poignet
    f = np.maximum(f, ourlet + (0.0 if genre == 'doudoune' else 0.09) * np.clip(1 - e / 0.97, 0, 0.35) / 0.35 - Y)
    for c in 'LR':
        m, av = R[c + ' Hand'][:3, 3], R[c + ' Forearm'][:3, 3]; u = (m - av) / np.linalg.norm(m - av); s = (X - m[0]) * u[0] + (Y - m[1]) * u[1] + (Z - m[2]) * u[2]
        f = np.where(X * np.sign(m[0]) > 0.3 * ech, np.maximum(f, s - 0.012), f)
    f = np.pad(f, 1, constant_values=0.05); V, F, _, _ = marching_cubes(f, 0.0, spacing=(h, h, h)); V = V + lo - h; F = F[:, ::-1]
    lab = composante(F, len(V)); g = np.bincount(lab[F[:, 0]]).argmax(); F = F[lab[F[:, 0]] == g]
    V = taubin(V, F, 8); V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_count=cible, agg=4); F = oriente(V, F)
    # poids : voisins du corps, lissés, puis jupe partagée entre bassin et cuisses
    sel = np.where((dom > 0) & (P[:, 1] > ourlet - 0.05))[0]; dd, qq = cKDTree(P[sel]).query(V, k=10); w = 1 / (dd + 0.006) ** 2; w /= w.sum(1, keepdims=True); WV = (W[sel][qq] * w[..., None]).sum(1)
    for n in OS:
        if 'Finger' in n or 'Hand' in n or n in ('Head', 'MJaw'): WV[:, I[n]] = 0
    WV /= WV.sum(1, keepdims=True); A = voisins(F, len(V))
    for _ in range(5): WV = 0.5 * WV + 0.5 * (A @ WV)
    t = lisse_pas(ph * 1.10, ph * 0.80, V[:, 1]) * (np.abs(V[:, 0]) < 0.30 * ech); s = lisse_pas(-0.09, 0.09, V[:, 0]); ex = np.clip((ph * 0.9 - V[:, 1]) / (ph * 0.38), 0, 1)
    J = np.zeros_like(WV); cu = 0.30 + 0.52 * lisse_pas(0, 1, ex); J[:, I['L Thigh']] = cu * s; J[:, I['R Thigh']] = cu * (1 - s); J[:, I['Pelvis']] = 1 - cu; WV = WV * (1 - t[:, None]) + J * t[:, None]
    B, w4 = haut4(WV)
    # UV : torse déroulé autour de l'axe du corps (haut de l'image), manches autour du bras (bas)
    tp = np.zeros(len(F), int); bw = WV[:, [I[c + b] for c in ('L ', 'R ') for b in ('UpperArm', 'Forearm')]].sum(1); tp[(bw[F].mean(1) > 0.62) & (np.abs(V[F][:, :, 0]).mean(1) > 0.17 * ech)] = 1
    cles, P2, UV, F2, src2 = {}, [], [], [], []
    top = yc + 0.02; axeZ = np.interp(V[:, 1], [ourlet, ph, cou[1], tete[1]], [zc, zc, cou[2], tete[2]])
    for fi, tr in enumerate(F):
        if tp[fi] == 0:
            th = np.arctan2(V[tr, 0], V[tr, 2] - axeZ[tr]) / (2 * np.pi)
            if th.max() - th.min() > 0.5: th = np.where(th < 0, th + 1, th)
            uv = np.stack([0.5 + th, 0.02 + 0.60 * (top - V[tr, 1]) / (top - ourlet)], 1); ch = 0
        else:
            c = 'L' if V[tr, 0].mean() > 0 else 'R'; ep_, co, po = (R[f'{c} {b}'][:3, 3] for b in ('UpperArm', 'Forearm', 'Hand')); L1 = np.linalg.norm(co - ep_); L2 = np.linalg.norm(po - co); u1 = (co - ep_) / L1; u2 = (po - co) / L2
            s1 = (V[tr] - ep_) @ u1; s2 = (V[tr] - co) @ u2; av = s1 > L1; s = np.where(av, L1 + np.maximum(s2, 0), s1); p = np.where(av[:, None], co + u2 * s2[:, None], ep_ + u1 * s1[:, None]); q_ = V[tr] - p
            e2 = np.cross(u1, [0, 0, 1.0]); e2 /= np.linalg.norm(e2); th = np.arctan2(q_[:, 2], q_ @ e2 * (1 if c == 'L' else -1)) / (2 * np.pi)
            if th.max() - th.min() > 0.5: th = np.where(th < 0, th + 1, th)
            uv = np.stack([0.5 + th, 0.66 + 0.32 * np.clip((s + 0.06) / (L1 + L2 + 0.08), 0, 1)], 1); ch = 1
        t3 = []
        for v, (u_, v_) in zip(tr, uv):
            k_ = (int(v), ch, round(float(u_), 2) > 0.99)
            if k_ not in cles: cles[k_] = len(P2); P2.append(V[v]); UV.append((u_, v_)); src2.append(v)
            t3.append(cles[k_])
        F2.append(t3)
    src2 = np.array(src2); N = normales(V, F)
    return dict(P=np.array(P2), N=N[src2], uv=np.array(UV), tri=np.array(F2), B=B[src2], W=w4[src2], page=PAGE[genre], opt=OPT['manteau']), dict(f=f, lo=lo - h, h=h, yc=yc, ourlet=ourlet)

def composante(F, n):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]
def voisins(F, n):
    from scipy.sparse import coo_matrix, diags
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1; return diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
def taubin(V, F, n):
    A = voisins(F, len(V)); V = V.copy()
    for _ in range(n): V = V + 0.5 * (A @ V - V); V = V - 0.53 * (A @ V - V)
    return V
def normales(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def oriente(V, F):
    """Faces vers l'extérieur (volume signé positif)."""
    v = np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum(); return F if v > 0 else F[:, ::-1]


# ---------- accessoires ----------
REG = dict(tricot=(0, 0, .5, .25), bonnet=(0, .25, .5, .25), sacados=(.5, 0, .5, .5), cuir=(0, .5, .5, .25), sangle=(.5, .5, .5, .0625), parapluie=(.5, .5625, .25, .25), noir=(.75, .5625, .25, .125), telephone=(.75, .6875, .25, .125), tablier=(0, .75, .5, .25))   # x, y, largeur, hauteur dans l'image « accessoires »
def region(nom, uv): x, y, l, h = REG[nom]; m = 0.006; return np.stack([x + m + (l - 2 * m) * np.clip(uv[:, 0], 0, 1), y + m + (h - 2 * m) * np.clip(uv[:, 1], 0, 1)], 1)

def grille(nu, nv, boucle_u=False):
    """Triangles d'une grille (nv lignes de nu points)."""
    j, i = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing='ij'); a = (j * nu + i).ravel(); return np.concatenate([np.stack([a, a + 1, a + nu], 1), np.stack([a + 1, a + nu + 1, a + nu], 1)])

def piece(P, tri, uv, os_, opt, page=PAGE['acc'], N=None, cache=0):
    """os_ : liste [(nom, poids)] rigide, ou (B, W) déjà prêts."""
    if isinstance(os_, list): B = np.zeros((len(P), 4), int); W = np.zeros((len(P), 4)); 
    if isinstance(os_, list):
        for k, (n, w) in enumerate(os_): B[:, k] = I[n]; W[:, k] = w
    else: B, W = os_
    if N is None: N = normales(P, tri)
    return dict(P=P, N=N, uv=uv, tri=tri, B=B, W=W, page=page, opt=opt, cache=cache)

def soude_normales(P, tri, tol=1e-5):
    _, inv = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); n = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); A = np.zeros((inv.max() + 1, 3))
    for k in range(3): np.add.at(A, inv[tri[:, k]], n)
    N = A[inv]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

def surface(base, sans=(3,)):
    """Points et normales de l'extérieur (manteau s'il existe, sinon corps) pour poser des choses dessus."""
    man = base['opt'] == OPT['manteau']; t = base['tri']; tc = man[t[:, 0]]
    if base.get('_toujours') is not None: tc = tc | (base['page'][t[:, 0]] >= 4)
    vis = tc if tc.any() else np.isin(base['page'][t[:, 0]], (0,)) ; vis = vis | ((base['page'][t[:, 0]] == 0) & (base['cache'][t].max(1) == 0))
    p, s = seme(base['P'], t[vis], 0.012); tt = t[vis]; n = np.cross(base['P'][tt[:, 1]] - base['P'][tt[:, 0]], base['P'][tt[:, 2]] - base['P'][tt[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return p, n[s], cKDTree(p), tt, s

def poids_de(base, S, Q, k=6):
    p, n, kd, tt, s = S; d, q = kd.query(Q, k=k); W = np.zeros((len(Q), len(OS))); w = 1 / (d + .004) ** 2; w /= w.sum(1, keepdims=True)
    for a in range(k):
        t = tt[s[q[:, a]]]
        for c in range(3):
            for e in range(4): np.add.at(W, (np.arange(len(Q)), base['B'][t[:, c], e]), base['W'][t[:, c], e] * w[:, a] / 3)
    for nn in OS:
        if 'Finger' in nn or 'Hand' in nn: W[:, I[nn]] = 0
    return haut4(W / (W.sum(1, keepdims=True) + 1e-9))

def pose_sur(S, Q, dist, it=6):
    """Projette des points à `dist` au-dessus de la surface."""
    p, n, kd, *_ = S; Q = Q.copy()
    for _ in range(it):
        d, q = kd.query(Q, k=8); w = 1 / (d + .003); w /= w.sum(1, keepdims=True); c = (p[q] * w[..., None]).sum(1); m = (n[q] * w[..., None]).sum(1); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
        Q = Q + m * (dist - ((Q - c) * m).sum(1))[:, None]
    return Q, m

def devant(S, x, y, z0, r=0.022):
    k = (np.abs(S[0][:, 0] - x) < r) & (np.abs(S[0][:, 1] - y) < r); return (S[0][k, 2].max() if z0 > 0 else S[0][k, 2].min()) if k.any() else z0 * .12
def recale(S, C, cou):
    return [(x, y, devant(S, x, y, z - cou[2]) + np.sign(z - cou[2]) * .02) if abs(z - cou[2]) > .03 else (x, y, z) for x, y, z in C]

def reech(C, n):
    C = np.asarray(C, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; from scipy.interpolate import make_interp_spline
    return make_interp_spline(l, C, k=min(3, len(C) - 1))(np.linspace(0, l[-1], n))

def ruban(base, S, C, largeur, ep, n, reg, opt, dist=0.006):
    """Sangle posée sur la surface le long des points C : section rectangulaire à 4 coins."""
    Q, m = pose_sur(S, reech(C, n), dist)
    for _ in range(3): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    Q, m = pose_sur(S, Q, dist, 6); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); L = np.cross(T, m); L /= np.linalg.norm(L, axis=1, keepdims=True) + 1e-9
    sec = [(-.5, 0), (-.5, 1), (.5, 1), (.5, 0)]; P = np.concatenate([Q + L * largeur * a + m * ep * b for a, b in sec]); tri = []
    for a in range(3):
        for i in range(n - 1): o, q = a * n + i, (a + 1) * n + i; tri += [(o, q, o + 1), (q, q + 1, o + 1)]
    tri = np.array(tri); uv = np.concatenate([np.stack([np.linspace(0, 1, n), np.full(n, v)], 1) for v in (0, .1, .9, 1)])
    c = P[tri].mean(1); nn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); d = nn[2 * (n - 1):4 * (n - 1)] * np.repeat(m[:-1], 2, 0)
    if d.sum() < 0: tri = tri[:, ::-1]
    return piece(P, tri, region(reg, uv), poids_de(base, S, np.tile(Q, (4, 1))), opt)

def echarpe(base, P0, tri0, W, R, champ, info, cfg):
    """Écharpe : deux tours autour du cou et un pan qui descend devant."""
    S = surface(base); cou, tete = R['Neck'][:3, 3], R['Head'][:3, 3]; e = R['Pelvis'][1, 3] / 0.91; pts = [S[0]]
    m = base['page'] == 1; pts.append(P0[(base['page'][:len(P0)] == 1) & (P0[:, 1] < tete[1] + 0.02)]); pts = np.concatenate(pts); rng = np.random.default_rng(abs(hash(info['id'])) % 999); out = []; nu, nv = 30, 9
    for tour, (dy, pench, rt, sort) in enumerate(((0.022, 0.10, 0.028, 0.0), (-0.010, 0.26, 0.032, 0.010))):
        ph = np.linspace(0, 2 * np.pi, nu + 1); cy = cou[1] + (dy + 0.012) * e - pench * 0.075 * np.cos(ph - 0.25) ; cz = cou[2] + (cy - cou[1]) * (tete[2] - cou[2]) / (tete[1] - cou[1]) + 0.004; a = np.arctan2(pts[:, 0] - cou[0], pts[:, 2] - cou[2] - 0.004); r = np.hypot(pts[:, 0] - cou[0], pts[:, 2] - cou[2] - 0.004); Rr = np.zeros(nu)
        for i in range(nu):
            da = np.abs((a - ph[i] + np.pi) % (2 * np.pi) - np.pi); k = (da < 0.16) & (np.abs(pts[:, 1] - cy[i]) < 0.026 * e) & (r < 0.17 * e); Rr[i] = np.percentile(r[k], 80) if k.sum() > 3 else np.nan
        Rr = np.where(np.isnan(Rr), np.nanmedian(Rr), Rr); Rr = np.minimum(Rr, 0.125 * e)
        for _ in range(4): Rr = (np.roll(Rr, 1) + 2 * Rr + np.roll(Rr, -1)) / 4
        Rr = np.r_[Rr, Rr[0]] + rt * 0.42 + sort; ks = np.arange(nu + 1); b1 = 1 + 0.10 * np.sin(3 * ph + tour * 2) + 0.07 * np.sin(5 * ph + 1); V = []
        for j in range(nv + 1):
            t = 2 * np.pi * j / nv; pli = 1 + 0.16 * np.sin(3 * t + 2.3 * np.sin(ph * 2 + tour) + tour * 2.1); rr = Rr + np.cos(t) * rt * 0.62 * b1 * pli; yy = cy + np.sin(t) * rt * 1.05 * b1 * pli * e; V.append(np.stack([cou[0] + np.sin(ph) * rr, yy, cz + np.cos(ph) * rr], 1))
        V = np.concatenate(V); tri = grille(nu + 1, nv + 1); tri = oriente(V, tri); uv = np.stack([np.tile(ph / (2 * np.pi), nv + 1), np.repeat(np.linspace(0, 1, nv + 1), nu + 1)], 1); out.append(piece(V, tri, region('tricot', uv), [('Neck', 0.45), ('Spine2', 0.55)], OPT['echarpe'], N=soude_normales(V, tri)))
    # pan devant
    cote = 1 if rng.random() < 0.5 else -1; n = 9; ys = np.linspace(cou[1] - 0.02, cou[1] - 0.34 * e, n); cx = cote * (np.linspace(0.030, 0.050, n) + 0.012 * np.sin(np.linspace(0, 3.4, n))) * e; lar = np.linspace(0.040, 0.060, n) * e; V = []; m_ = 7
    for i in range(n):
        for j in range(m_): V.append((cx[i] + (j / (m_ - 1) - .5) * 2 * lar[i], ys[i], 0.16))
    V = np.array(V); zz = np.full(len(V), -9.0)
    for i, v in enumerate(V):
        k = (np.abs(S[0][:, 0] - v[0]) < 0.018) & (np.abs(S[0][:, 1] - v[1]) < 0.022); zz[i] = S[0][k, 2].max() if k.any() else np.nan
    zz = np.where(np.isnan(zz), np.nanmedian(zz), zz).reshape(n, m_); zz = np.maximum.accumulate(zz[::-1], 0)[::-1] * 0.5 + zz * 0.5; zz = ndimage.gaussian_filter(zz, 1.0, mode='nearest'); onde = 0.011 * np.sin(np.linspace(0, 2.6 * np.pi, m_))[None] * np.linspace(1, .6, n)[:, None]
    av = V.copy(); av[:, 2] = (zz + 0.024 + onde).ravel(); ar = V.copy(); ar[:, 2] = (zz + 0.006).ravel(); av[:m_, 2] += 0.02; tri = grille(m_, n); u, v_ = np.meshgrid(np.linspace(0, .28, m_), np.linspace(0, 1, n)); uv = np.stack([u.ravel(), v_.ravel()], 1); tot = np.concatenate([av, ar]); f1, f2 = tri[:, ::-1], tri + len(av); bord = []
    for i in range(n - 1):
        for j, s_ in ((0, 1), (m_ - 1, -1)): a_, b_ = i * m_ + j, (i + 1) * m_ + j; q_ = [(a_, b_, a_ + len(av)), (b_, b_ + len(av), a_ + len(av))]; bord += [t[::-s_] for t in q_]
    for j in range(m_ - 1): a_, b_ = (n - 1) * m_ + j, (n - 1) * m_ + j + 1; bord += [(a_, a_ + len(av), b_), (b_, a_ + len(av), b_ + len(av))]
    ce = np.array([tot[i_ * m_:(i_ + 1) * m_].mean(0) * .5 + tot[len(av) + i_ * m_:len(av) + (i_ + 1) * m_].mean(0) * .5 for i_ in range(n)]); bord = np.array(bord); lig = (bord % len(av)) // m_
    nb_ = np.cross(tot[bord[:, 1]] - tot[bord[:, 0]], tot[bord[:, 2]] - tot[bord[:, 0]]); mauv = (nb_ * (tot[bord].mean(1) - ce[lig].mean(1) - np.where((lig == n - 1).all(1)[:, None], np.array([[0, .2, 0]]) * -1, 0) * -1)).sum(1) < 0; mauv = np.where((lig == n - 1).all(1), nb_[:, 1] > 0, mauv); bord[mauv] = bord[mauv][:, ::-1]
    tt = np.concatenate([f1, f2, bord]); out.append(piece(tot, tt, region('tricot', np.concatenate([uv, uv])), poids_de(base, S, tot), OPT['echarpe']))
    return out

def bonnet(base, P0, tri0, W, R, champ, info, cfg):
    """Bonnet à revers : enveloppe lissée du crâne, bord sous le front."""
    oe = R['Paupieres'][:3, 3]; e = 1.0 if info['sexe'] in 'hf' else 0.97; c = np.array([0, oe[1] + 0.028, oe[2] - 0.088 * e]); ax = np.array([0.0805, 0.112, 0.104]) * (1.0 if info['sexe'] == 'h' else 0.96) * e; nu, nv = 26, 11; V, uv = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            ph = 2 * np.pi * i / nu; av = np.cos(ph); bas = -0.10 - 0.42 * (1 - av) / 2 + 0.33 * max(0, av) ; t = j / nv; 
            if j <= 3: el = bas + 0.30 * j / 3; g = 1.095 + 0.03 * np.sin(np.pi * min(1, j / 3)); g = 1.03 if j == 0 else g
            else: el = (bas + 0.30) + (np.pi / 2 - bas - 0.30) * ((j - 3) / (nv - 3)) ** 0.9; g = 1.055 + 0.05 * np.sin((j - 3) / (nv - 3) * np.pi) * (0.6 - 0.4 * av) + 0.02 * (j - 3) / (nv - 3)
            d = np.array([np.sin(ph) * np.cos(el), np.sin(el), np.cos(ph) * np.cos(el)]); r = 1 / np.linalg.norm(d / ax); V.append(c + d * r * g); uv.append((i / nu * 3 % 1.0001 if False else i / nu, 1 - t))
    V = np.array(V); tri = oriente(V, grille(nu + 1, nv + 1)); info['bonnet'] = dict(c=c.tolist(), ax=ax.tolist())
    # cheveux et crâne : rentrés sous le bonnet
    P = base['P'][:len(P0)]; tete = np.isin(base['page'][:len(P0)], (1, 2)); d = P - c; el = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])); av = np.cos(np.arctan2(d[:, 0], d[:, 2])); bas = -0.10 - 0.42 * (1 - av) / 2 + 0.33 * np.maximum(0, av); k = np.linalg.norm(d / ax, axis=1); sous = tete & (el > bas + 0.02)
    base['cache'][:len(P0)][sous & (base['page'][:len(P0)] == 2)] |= 2
    if cfg.get('bonnet') == 'toujours': trop = sous & (k > 1.0); base['P'][:len(P0)][trop] = c + d[trop] / k[trop, None]
    return piece(V, tri, region('bonnet', np.array(uv)), [('Head', 1.0)], OPT['bonnet'], N=soude_normales(V, tri))

def boite(c, X, Y, Z, dim, n=5, exp=4.0, reg='noir', uvb=None):
    """Boîte arrondie (super-ellipsoïde) : axes X, Y, Z, dimensions dim ; la face +Z reçoit l'image entière."""
    F = []; T = []; U = []; o = 0; g = np.linspace(-1, 1, n)
    for ax, s in ((2, 1), (2, -1), (0, 1), (0, -1), (1, 1), (1, -1)):
        a, b = np.meshgrid(g, g); q = np.zeros((n * n, 3)); i1, i2 = (ax + 1) % 3, (ax + 2) % 3; q[:, ax] = s; q[:, i1] = a.ravel(); q[:, i2] = b.ravel(); r = (np.abs(q) ** exp).sum(1) ** (-1 / exp); q = q * r[:, None]
        t = grille(n, n); t = t if s > 0 else t[:, ::-1]; F.append(q); T.append(t + o); o += len(q)
        w = np.stack([(q[:, 0] + 1) / 2, (1 - q[:, 1]) / 2], 1) if ax == 2 and s > 0 else np.stack([0.02 + 0.1 * (q[:, 2] + 1) / 2, (1 - q[:, 1 if ax != 1 else 0]) / 2], 1) if ax != 2 else np.stack([0.02 + .1 * (q[:, 0] + 1) / 2, (1 - q[:, 1]) / 2], 1); U.append(w)
    q = np.concatenate(F); V = c + (q[:, :1] * X * dim[0] + q[:, 1:2] * Y * dim[1] + q[:, 2:] * Z * dim[2]) / 2; t = oriente(V - np.asarray(c), np.concatenate(T)); return V, t, region(reg, np.concatenate(U))

def sacados(base, P0, tri0, W, R, champ, info, cfg):
    S = surface(base); e = R['Pelvis'][1, 3] / 0.91; s2, cou = R['Spine2'][:3, 3], R['Neck'][:3, 3]; h = 0.43 * e; yc = cou[1] - 0.055 * e - h / 2
    k = (np.abs(S[0][:, 0]) < 0.12 * e) & (np.abs(S[0][:, 1] - yc) < h * 0.4); zb = np.percentile(S[0][k, 2], 3); pr = 0.15 * e; out = []
    k1 = (np.abs(S[0][:, 0]) < 0.10 * e) & (np.abs(S[0][:, 1] - yc - h * .4) < 0.03); k2 = (np.abs(S[0][:, 0]) < 0.10 * e) & (np.abs(S[0][:, 1] - yc + h * .4) < 0.03); pen = np.clip((S[0][k1, 2].min() - S[0][k2, 2].min()) / (h * .8), -.25, .25); Y = np.array([0, 1, pen]); Y /= np.linalg.norm(Y); Z = np.array([0, pen, -1]); Z /= np.linalg.norm(Z); X = np.array([-1.0, 0, 0]); osd = [('Spine2', 0.72), ('Spine1', 0.28)]
    V, t, uv = boite(np.array([0, yc, zb - pr / 2 + 0.012]), X, Y, Z, (0.29 * e, h, pr), 6, 5.0, 'sacados'); out.append(piece(V, t, uv, osd, OPT['sacados'], N=soude_normales(V, t)))
    V, t, uv = boite(np.array([0, yc - h * .20, zb - pr - 0.012]), X, Y, Z, (0.23 * e, h * .46, 0.07), 5, 4.0, 'sacados'); uv[:, 1] = uv[:, 1] * .5 + .25; out.append(piece(V, t, uv, osd, OPT['sacados'], N=soude_normales(V, t)))
    for c in (1, -1):
        x = 0.095 * e * c; C = [(x * .75, yc + h * .43, zb - .02), (x * .95, cou[1] + .02, cou[2] - 0.02), (x * 1.12, cou[1] - .03 * e, cou[2] + .10), (x * 1.18, cou[1] - .16 * e, cou[2] + .14), (x * 1.35, cou[1] - .27 * e, cou[2] + .11), (x * 1.72, cou[1] - .34 * e, cou[2] + .02), (x * 1.55, yc - h * .42, zb + .04)]
        out.append(ruban(base, S, recale(S, C, cou), 0.052 * e, 0.007, 18, 'sangle', OPT['sacados']))
    return out

def sac(base, P0, tri0, W, R, champ, info, cfg):
    """Sac en bandoulière sur la hanche gauche, sangle croisée."""
    S = surface(base); e = R['Pelvis'][1, 3] / 0.91; ph = R['Pelvis'][1, 3]; cou = R['Neck'][:3, 3]; yb = ph * 0.985; k = (np.abs(S[0][:, 1] - yb) < 0.05) & (S[0][:, 0] > 0) & (S[0][:, 0] < 0.33 * e) & (np.abs(S[0][:, 2] - cou[2]) < .12); xb = np.percentile(S[0][k, 0], 97); a = 0.38; X = np.array([-np.sin(a), 0, -np.cos(a)]); Z = np.array([np.cos(a), 0, -np.sin(a)]); Y = np.array([0, 1.0, 0]); c = np.array([xb * .90 + 0.03, yb - 0.02, cou[2] - 0.075 * e]); out = []
    V, t, uv = boite(c, X, Y, Z, (0.27 * e, 0.21 * e, 0.075 * e), 6, 6.0, 'cuir'); out.append(piece(V, t, uv, [('Pelvis', .55), ('Spine', .45)], OPT['sac'], N=soude_normales(V, t)))
    f, r = c - X * .125 * e + Y * .09 * e, c + X * .125 * e + Y * .09 * e
    C1 = [f, (0.09 * e, cou[1] - .33 * e, cou[2] + .16), (0.0, cou[1] - .18 * e, cou[2] + .16), (-0.075 * e, cou[1] - .04 * e, cou[2] + .09), (-0.095 * e, cou[1] + .035 * e, cou[2])]; C2 = [C1[-1], (-0.08 * e, cou[1] - .05 * e, cou[2] - .11), (0.0, cou[1] - .20 * e, cou[2] - .14), (0.09 * e, cou[1] - .35 * e, cou[2] - .13), r]
    out.append(ruban(base, S, recale(S, C1 + C2[1:], cou), 0.032, 0.004, 34, 'sangle', OPT['sac'])); return out

def dans_main(R, c, p, X, Y, Z):
    m = R[c + ' Hand']; return m[:3, :3] @ np.asarray(p, float) + m[:3, 3], *(m[:3, :3] @ np.asarray(v, float) for v in (X, Y, Z))

def telephone(base, P0, tri0, W, R, champ, info, cfg):
    k = 1; d = np.array([0.96, 0, 0.28]); d /= np.linalg.norm(d); n = np.array([0, 1.0, 0]); c, X, Y, Z = dans_main(R, 'R', (0.108 * k, 0.030 * k, 0.012), np.cross(d, n), d, n)
    V, t, uv = boite(c, X, Y, Z, (0.074, 0.152, 0.0085), 4, 9.0, 'telephone'); return piece(V, t, uv, [('R Hand', 1.0)], OPT['telephone'], N=soude_normales(V, t))

def parapluie(base, P0, tri0, W, R, champ, info, cfg):
    """Parapluie tenu dans la main gauche : manche et toile à huit pans."""
    u = np.array([0.33, -0.13, -0.93]); u /= np.linalg.norm(u); a = np.cross(u, [0, 1.0, 0]); a /= np.linalg.norm(a); c, X, Y, Z = dans_main(R, 'L', (0.085, 0.028, 0.0), a, u, np.cross(a, u)); h = 0.88; r = 0.52; out = []; O = [('L Hand', 1.0)]
    def tube(y0, y1, ra, n=6, reg='noir'):
        ph = np.linspace(0, 2 * np.pi, n + 1); V = np.concatenate([c + Y * y + (X * np.cos(ph)[:, None] + Z * np.sin(ph)[:, None]) * ra for y in (y0, y1)]); t = oriente(V - c, grille(n + 1, 2)); return piece(V, t, region(reg, np.stack([np.tile(ph / 7, 2), np.repeat([0, 1.0], n + 1)], 1)), O, OPT['parapluie'], N=soude_normales(V, t))
    out += [tube(-0.10, 0.05, 0.014), tube(0.05, h + 0.24, 0.005, 5)]; nu, nv = 24, 6
    for dessous in (0, 1):
        V, uv = [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                ph = 2 * np.pi * i / nu; s = j / nv; creux = 0.045 * s * s * (1 - abs(np.cos(4 * ph))) ; rr = r * np.sin(s * 1.12) / np.sin(1.12) * (1 - 0.055 * s * (1 - abs(np.cos(4 * ph)))); y = h + 0.20 - 0.26 * (1 - np.cos(s * 1.25)) / (1 - np.cos(1.25)) + creux * .6 - dessous * .004; V.append(c + Y * y + (X * np.cos(ph) + Z * np.sin(ph)) * rr); uv.append((.5 + .49 * s * np.cos(ph), .5 + .49 * s * np.sin(ph)))
        V = np.array(V); t = grille(nu + 1, nv + 1); n = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]).sum(0) @ Y; t = t if (n > 0) != bool(dessous) else t[:, ::-1]; out.append(piece(V, t, region('parapluie', np.array(uv)), O, OPT['parapluie']))
    return out

def tablier(base, P0, tri0, W, R, champ, info, cfg):
    """Tablier de serveur : demi-jupe devant, de la taille aux genoux (toujours porté)."""
    ph = R['Pelvis'][1, 3]; dom = W.argmax(1); H = P0[(np.abs(P0[:, 0]) < .25) & (np.abs(P0[:, 1] - ph) < .05) & (base['page'][:len(P0)] == 0)]; zc = (H[:, 2].max() + H[:, 2].min()) / 2; a, b = np.abs(H[:, 0]).max() + .010, (H[:, 2].max() - H[:, 2].min()) / 2 + .014; nu, nv = 17, 9; V, uv = [], []
    for j in range(nv + 1):
        for i in range(nu + 1): t = j / nv; ph_ = (i / nu - .5) * 2 * 1.95; y = ph * 1.10 - t * ph * .56; k = 1 + .05 * t - .06 * max(0, 1 - t * 5); V.append((np.sin(ph_) * a * k, y, zc + np.cos(ph_) * b * k + .006 * np.sin(ph_ * 5) * t)); uv.append((i / nu, t))
    V = np.array(V); t = grille(nu + 1, nv + 1); t = np.concatenate([t[:, ::-1], t]); V2 = V.copy(); V2[:, 2] -= .003; t[len(t) // 2:] += len(V); s = lisse_pas(-.09, .09, V[:, 0]); cu = .15 + .65 * lisse_pas(1.02 * ph, .72 * ph, V[:, 1]); WV = np.zeros((len(V), len(OS))); WV[:, I['L Thigh']] = cu * s; WV[:, I['R Thigh']] = cu * (1 - s); WV[:, I['Pelvis']] = 1 - cu; B, w = haut4(WV); return piece(np.concatenate([V, V2]), t, region('tablier', np.tile(np.array(uv), (2, 1))), (np.tile(B, (2, 1)), np.tile(w, (2, 1))), OPT['base'])

def sort_cheveux(base, n0, champ, marge=0.010):
    """Cheveux longs : passés par-dessus le manteau au lieu de le traverser."""
    f, lo, h = champ['f'], champ['lo'], champ['h']; P = base['P'][:n0]; s = (base['page'][:n0] == 2); q = P[s]
    from scipy.ndimage import map_coordinates
    v = lambda p: map_coordinates(f, ((p - lo) / h).T, order=1, mode='constant', cval=0.05)
    for _ in range(14):
        d = v(q); g = np.stack([v(q + e) - v(q - e) for e in np.eye(3) * 0.012], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; q = q + g * np.clip(marge - d, 0, 0.012)[:, None]
    P = P.copy(); P[s] = q; base['P'][:n0] = P
