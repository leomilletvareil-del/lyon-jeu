"""Arbres : charpente par colonisation de l'espace, rameaux de vraies feuilles aux extrémités, trois niveaux de détail -> public/assets/rues/arbres.pk + imposteurs.webp
Niveau 0 : 6 à 10 000 triangles, niveau 1 : 1 500, niveau 2 : panneau cuit (4 vues par essence)."""
import sys, os, json, cv2
import numpy as np, numba as nb
from scipy.spatial import cKDTree
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../ville')); import paquet
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); S = RAC + '/public/assets/rues/'
# nom : (hauteur, départ du houppier, rayon, forme, feuille, écorce, rayon du tronc, rameaux, taille des rameaux)
ESS = {
    'platane_a': (19, 5.2, 7.6, 'large', 0, 0, .42, 1500, 1.75), 'platane_b': (16.5, 4.6, 6.4, 'large', 0, 0, .36, 1200, 1.65), 'platane_c': (13, 4.0, 4.6, 'ovale', 0, 0, .27, 800, 1.5),
    'tilleul_a': (13, 3.4, 4.3, 'ovale', 1, 1, .24, 950, 1.35), 'tilleul_b': (9, 2.8, 2.9, 'ovale', 1, 1, .16, 560, 1.15),
    'marronnier': (12, 3.0, 4.8, 'dome', 2, 1, .30, 820, 1.6), 'feuillu_a': (14, 2.6, 5.2, 'dome', 3, 2, .28, 1000, 1.6), 'feuillu_b': (10, 2.0, 3.6, 'large', 3, 2, .2, 640, 1.4), 'jeune': (5.6, 2.1, 1.35, 'ovale', 1, 2, .065, 190, .85),
}
def houppier(f, n, rng, h, y0, r):
    """points d'attraction dans le volume du houppier (vides et lobes)"""
    P = []; lob = rng.normal(size=(9, 3)); lob /= np.linalg.norm(lob, axis=1)[:, None]; lob[:, 1] = abs(lob[:, 1]) * .8 + .05
    while len(P) < n:
        q = rng.uniform(-1, 1, 3); d = np.linalg.norm(q)
        if d > 1 or d < .25 and rng.random() < .6: continue
        u = q / max(d, 1e-6); b = .62 + .38 * np.clip(((u @ lob.T) - .55) / .45, 0, 1).max()             # lobes : contour bosselé
        if d > b: continue
        t = (q[1] + 1) / 2; larg = {'large': .62 + .38 * np.sin(np.pi * min(1, t * .95 + .12)), 'ovale': (.55 + .45 * np.sin(np.pi * (t * .85 + .1))), 'dome': 1.0 - .35 * t ** 2}[f]
        P.append([q[0] * r * larg, y0 + (h - y0) * t, q[2] * r * larg])
    return np.array(P)
def squelette(nom, rng):
    h, y0, r, f, *_ = ESS[nom]; rt = ESS[nom][6]; A = houppier(f, int(420 + 45 * r * r), rng, h, y0, r); pas = max(.28, h / 46)
    V = [np.array([0, 0, 0.])]; par = [-1]; pen = rng.normal(0, .035, 2)
    while V[-1][1] < y0 * .82: q = V[-1] + np.array([pen[0] + rng.normal(0, .03), 1, pen[1] + rng.normal(0, .03)]) * pas; V.append(q); par.append(len(V) - 2)
    # trois à cinq charpentières
    base = len(V) - 1; nb_ = {'large': 5, 'dome': 5, 'ovale': 4}[f]
    for k in range(nb_):
        a = k / nb_ * 6.283 + rng.uniform(-.4, .4); p = base; inc = rng.uniform(.75, 1.05) if f != 'ovale' else rng.uniform(.95, 1.25)
        for j in range(int(r * .55 / pas)): q = V[p] + np.array([np.cos(a) * np.cos(inc), np.sin(inc) + .05 * j * .2, np.sin(a) * np.cos(inc)]) * pas; V.append(q); par.append(p); p = len(V) - 1
    act = np.ones(len(A), bool); di, dk = r * .75 + 1.2, pas * 1.55
    for it in range(170):
        t = cKDTree(np.array(V)); d, i = t.query(A[act]); m = d < di
        if not m.any(): break
        D = {}
        for q, k in zip(A[act][m], i[m]): D.setdefault(int(k), []).append((q - V[k]) / np.linalg.norm(q - V[k]))
        n0 = len(V)
        for k, l in D.items():
            v = np.mean(l, 0) + rng.normal(0, .08, 3) + [0, .06, 0]; q = V[k] + v / max(np.linalg.norm(v), 1e-6) * pas
            if t.query(q)[0] > pas * .45: V.append(q); par.append(k)
        if len(V) == n0: break
        d, _ = cKDTree(np.array(V)).query(A[act]); z = np.where(act)[0]; act[z[d < dk]] = False
        if not act.any(): break
    V = np.array(V); par = np.array(par); enf = np.bincount(par[1:], minlength=len(V)); R = np.zeros(len(V)); e = 2.35
    for k in range(len(V) - 1, 0, -1):
        if enf[k] == 0: R[k] = .011 ** e
        R[par[k]] += R[k]
    R = R ** (1 / e); R *= rt / R[0]; R = np.maximum(R, .008); R[V[:, 1] < y0 * .8] = np.maximum(R[V[:, 1] < y0 * .8], rt * (1 - .25 * V[V[:, 1] < y0 * .8][:, 1] / y0))
    return V, par, R, enf
def tubes(V, par, R, enf, rmin, seg, ecorce, h):
    """branches en tubes : suit à chaque fourche l'enfant le plus gros"""
    ench = {}; 
    for k in range(1, len(V)): ench.setdefault(par[k], []).append(k)
    P, N, U, I, O = [], [], [], [], []; b = 0; pile = [0]; deb = [(0, None)]
    while deb:
        k, p = deb.pop(); c = [p] if p is not None else []; c.append(k)
        while k in ench: l = sorted(ench[k], key=lambda q: -R[q]); deb += [(q, k) for q in l[1:] if R[q] > rmin]; k = l[0]; c.append(k) if R[k] > rmin or len(c) < 2 else None; 
        c = [q for q in c]; 
        if len(c) < 2: continue
        if seg < 6 and len(c) > 5: c = c[::3] + ([c[-1]] if (len(c) - 1) % 3 else [])
        X = V[c]; r = R[c].copy(); 
        if p is not None: r[0] = min(r[0], r[1] * 1.25)
        if seg >= 6 and r[0] < .09 and len(c) > 4: q_ = list(range(0, len(c), 2 if r[0] > .05 else 3)); q_ += [len(c) - 1] if q_[-1] != len(c) - 1 else []; X, r = X[q_], r[q_]
        n = max(3, min(seg, int(2.6 + 22 * r[0] ** .8))) if seg >= 6 else (5 if r[0] > .12 else 3); t = np.gradient(X, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1), 1e-9)[:, None]; up = np.array([1., 0, 0]) if abs(t[0][0]) < .8 else np.array([0, 0, 1.]); a = np.arange(n + 1) / n * 2 * np.pi; v = 0; m = n + 1
        tour = max(1, round(2 * np.pi * r[0] / .9))
        for j in range(len(X)):
            x = np.cross(up, t[j]); x /= np.linalg.norm(x); y = np.cross(t[j], x); up = y; d = np.outer(np.cos(a), x) + np.outer(np.sin(a), y); rr = r[j]
            if p is None and X[j][1] < .8: rr = r[j] * (1 + .45 * (1 - X[j][1] / .8) ** 2)            # empattement
            v += np.linalg.norm(X[j] - X[j - 1]) / 1.9 if j else 0; P.append(X[j] + d * rr); N.append(d); U.append(np.stack([(ecorce + .004 + .992 * np.arange(n + 1) / n) / 3, np.full(n + 1, v)], 1)); O.append(np.full(n + 1, 1.0))
        for j in range(len(X) - 1): i = np.arange(n) + j * m + b; I += [np.stack([i, i + 1, i + m + 1], 1), np.stack([i, i + m + 1, i + m], 1)]
        b += len(X) * m
    P, N, U, I = map(np.concatenate, (P, N, U, I)); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g = (f * N[I[:, 0]]).sum(1) < 0; I[g] = I[g][:, ::-1]; return P, N, U, I
def rameaux(V, par, R, enf, nom, n, taille, rng, y0, h, r):
    """cartes de feuilles aux extrémités, normales gonflées depuis le centre du houppier"""
    fe = ESS[nom][4]; bout = np.where((R < .035) & (V[:, 1] > y0 * .8))[0]; poids = 1 + 2. * (enf[bout] == 0); c = rng.choice(bout, n, p=poids / poids.sum(), replace=n > len(bout)); cen = np.array([0, y0 + (h - y0) * .42, 0]); P, N, U, O, I = [], [], [], [], []
    for k, i in enumerate(c):
        p = V[i] + rng.normal(0, taille * .12, 3); dv = V[i] - V[par[i]]; ext = p - cen; ext /= np.array([r, (h - y0) * .55, r]); pr = min(np.linalg.norm(ext), 1.15); e = ext / max(np.linalg.norm(ext), 1e-6)
        d = dv / max(np.linalg.norm(dv), 1e-6) * .5 + e * .7 + rng.normal(0, .35, 3) + [0, -.12, 0]; d /= np.linalg.norm(d); w = np.cross(d, rng.normal(size=3)); w /= np.linalg.norm(w); s = taille * rng.uniform(.75, 1.2); f = np.cross(w, d)
        q = np.array([p - d * s * .12 - w * s / 2, p - d * s * .12 + w * s / 2, p + d * s * .9 + w * s / 2 - f * s * .16, p + d * s * .9 - w * s / 2 - f * s * .16]); no = (q - cen) / np.array([r, (h - y0) * .55, r]); no = no / np.maximum(np.linalg.norm(no, axis=1), 1e-6)[:, None] * .8 + [0, .28, 0] + f * np.sign(f @ e or 1) * .22
        v = rng.integers(2); u0, v0 = fe / 4, v / 2; mi = rng.random() < .5; uu = np.array([[0, 1], [1, 1], [1, 0], [0, 0]], float); uu[:, 0] = 1 - uu[:, 0] if mi else uu[:, 0]; uu = uu * [.25 - .004, .5 - .008] + [u0 + .002, v0 + .004]
        om = np.clip(.42 + .62 * pr ** 1.6, .4, 1.05) * (.80 + .22 * np.clip((p[1] - y0) / (h - y0), 0, 1)) * rng.uniform(.88, 1.1)
        P.append(q); N.append(no); U.append(uu); O.append(np.full(4, om)); I.append(np.array([[0, 1, 2], [0, 2, 3]]) + 4 * k)
    P, N, U, O, I = map(np.concatenate, (P, N, U, O, I)); return P, N / np.linalg.norm(N, axis=1)[:, None], U, O, I
# ---------- cuisson des panneaux lointains ----------
@nb.njit(cache=True)
def cuit(P, U, C, N, I, T, seuil, rep, W, H, ox, oy, ech, col, nor, z, alp):
    th, tw = T.shape[:2]
    for t in range(len(I)):
        a, b, c = I[t]; x0, y0, x1, y1, x2, y2 = (P[a, 0] - ox) * ech, (oy - P[a, 1]) * ech, (P[b, 0] - ox) * ech, (oy - P[b, 1]) * ech, (P[c, 0] - ox) * ech, (oy - P[c, 1]) * ech; D = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(D) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for i in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                u = ((y1 - y2) * (i + .5 - x2) + (x2 - x1) * (j + .5 - y2)) / D; v = ((y2 - y0) * (i + .5 - x2) + (x0 - x2) * (j + .5 - y2)) / D; w = 1 - u - v
                if u < 0 or v < 0 or w < 0: continue
                q = u * P[a, 2] + v * P[b, 2] + w * P[c, 2]
                if q <= z[j, i]: continue
                s = u * U[a, 0] + v * U[b, 0] + w * U[c, 0]; r = u * U[a, 1] + v * U[b, 1] + w * U[c, 1]
                if rep: r = r - np.floor(r)
                k = min(th - 1, max(0, int(r * th))); l = min(tw - 1, max(0, int(s * tw)))
                if T[k, l, 3] < seuil: continue
                z[j, i] = q; o = u * C[a] + v * C[b] + w * C[c]; alp[j, i] = 1
                for m in range(3): col[j, i, m] = T[k, l, m] * o; nor[j, i, m] = u * N[a, m] + v * N[b, m] + w * N[c, m]
if __name__ == '__main__':
    TF = np.asarray(Image.open(S + 'feuilles.webp').convert('RGBA'), np.float32) / 255; TE = np.dstack([np.asarray(Image.open(S + 'ecorces.webp').convert('RGB'), np.float32) / 255, np.ones((1024, 1536), np.float32)]); it, meta = {}, {}; CW, CH = 256, 320; imc = np.zeros((CH * 5, CW * 8, 4), np.float32); imn = np.zeros((CH * 5, CW * 8, 3), np.float32) + .5
    for e, nom in enumerate(ESS):
        h, y0, r, f, fe, ec, rt, nr, ta = ESS[nom]; rng = np.random.default_rng(100 + e); V, par, R, enf = squelette(nom, rng); meta[nom] = dict(h=h, r=r, niv=[], y0=y0)
        for niv in (0, 1):
            B = tubes(V, par, R, enf, max(.028, .0021 * h) if niv == 0 else .085, 9 if niv == 0 else 5, ec, h); F = rameaux(V, par, R, enf, nom, nr if niv == 0 else int(nr * .3), ta if niv == 0 else ta * 1.72, np.random.default_rng(e), y0, h, r)
            d = []
            for part, (P, N, U, *x) in (('b', B), ('f', F)):
                I = x[-1]; O = x[0] if len(x) == 2 else np.clip(.7 + P[:, 1] * .25, .7, 1) * np.clip(1.1 - .5 * (P[:, 1] - y0) / (h - y0), .5, 1); q = np.concatenate([np.round(P * 1000 / 1).clip(-32767, 32767).astype(np.int16), np.zeros((len(P), 1), np.int16)], 1).tobytes(); q += np.concatenate([np.round(N * 127).astype(np.int8).view(np.uint8), np.round(O * 200).clip(0, 255).astype(np.uint8)[:, None]], 1).tobytes(); q += (np.round(U * [65535, 2048] if part == 'b' else U * 65535).astype(np.int64) & 65535).astype(np.uint16).tobytes(); q += I.astype(np.uint16).tobytes(); it[f'{nom}_{niv}_{part}'] = (q, 'bin.gz'); d.append([len(P), I.size])
            meta[nom]['niv'].append(d); print(nom, niv, 'nœuds', len(V), 'triangles', d[0][1] // 3, '+', d[1][1] // 3)
            if niv == 0:
                Bo = np.clip(.7 + B[0][:, 1] * .25, .7, 1) * np.clip(1.1 - .5 * (B[0][:, 1] - y0) / (h - y0), .5, 1); Lm = max(2.25 * r, h * CW / CH) * 1.04; ech = CW * 2 / Lm; Hm = Lm * CH / CW; meta[nom]['pan'] = [round(Lm, 3), round(Hm, 3)]
                for vue in range(4):
                    a = vue * np.pi / 2 + .3; el = .16; ca, sa = np.cos(a), np.sin(a); M = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]); Me = np.array([[1, 0, 0], [0, np.cos(el), -np.sin(el)], [0, np.sin(el), np.cos(el)]]) @ M; col = np.zeros((CH * 2, CW * 2, 3)); nor = np.zeros_like(col); z = np.full((CH * 2, CW * 2), -1e9); al = np.zeros((CH * 2, CW * 2))
                    cuit(B[0] @ Me.T, B[2], Bo, B[1] @ Me.T, B[3], TE, .1, True, CW * 2, CH * 2, -Lm / 2, Hm * .985, ech, col, nor, z, al); cuit(F[0] @ Me.T, F[2], F[3], F[1] @ Me.T, F[4], TF, .45, False, CW * 2, CH * 2, -Lm / 2, Hm * .985, ech, col, nor, z, al)
                    k = e * 4 + vue; x, y = (k % 8) * CW, (k // 8) * CH; al2 = cv2.resize(al, (CW, CH), interpolation=cv2.INTER_AREA); w = np.maximum(al2, 1e-3)[:, :, None]
                    imc[y:y + CH, x:x + CW, :3] = cv2.resize(col, (CW, CH), interpolation=cv2.INTER_AREA) / w; imc[y:y + CH, x:x + CW, 3] = al2; imn[y:y + CH, x:x + CW] = cv2.resize(nor, (CW, CH), interpolation=cv2.INTER_AREA) / w * .5 + .5
    a = imc[:, :, 3]; w = (a > .4).astype(np.float32)
    for im in (imc[:, :, :3], imn):
        f = im * w[:, :, None]; wa = w.copy(); im[wa < .5] = 0
        for s in (2, 6, 18, 50): g = cv2.GaussianBlur(f, (0, 0), s); q = cv2.GaussianBlur(w, (0, 0), s); m = (wa < .5) & (q > 1e-3); im[m] = (g / np.maximum(q, 1e-4)[:, :, None])[m]; wa[m] = 1
    im = (np.clip(imc, 0, 1) * 255).astype(np.uint8); Image.fromarray(im, 'RGBA').save(S + 'imposteurs.webp', quality=84, method=6, exact=True); Image.fromarray((np.clip(imn, 0, 1) * 255).astype(np.uint8)).save(S + 'imposteurs_n.webp', quality=80, method=6)
    paquet.ecrit(S + 'arbres.pk', {'meta': (meta, 'json'), **it}); v = im[:, :, :3] * (im[:, :, 3:] / 255.) + np.array([190, 200, 215]) * (1 - im[:, :, 3:] / 255.); cv2.imwrite('/tmp/imp.jpg', v[:, :, ::-1]); print({f: os.path.getsize(S + f) // 1024 for f in os.listdir(S)})
