"""Vraie pose d'un panorama : la pose annoncée est à 2 à 4 m et quelques degrés près. On la cherche en posant les arêtes des murs officiels de 2018 (fenêtres, corniches, balcons des étages) sur les contours de l'image.
  1. reference(I, J) : arêtes 3D de chaque façade sur rue, tirées de la photo officielle redressée (parties cachées exclues)
  2. candidats(...) : recherche large (± 4 m le long de la rue, ± 3 m en travers, ± 8°, hauteur) puis affinage, quelques meilleures poses
  3. suite(...) : le long d'une séquence, les corrections varient peu : le meilleur enchaînement gagne
  4. erreur(...) : écart mesuré bloc par bloc entre la photo officielle et le panorama redressé, en mètres sur le mur"""
import os, sys, pickle, math, functools
import numpy as np, cv2, numba as nb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facades import *
import pano
sys.path[:0] = [R + '/tools/facades', R + '/tools/ville']
PR = 12                                                           # photos officielles redressées à 12 px par mètre
REF = EQ + 'ref/'
def _aretes(g, vis, ppm, n=170):
    """points forts du contour : (u px, y px, 0 vertical | 1 horizontal, poids)"""
    z = cv2.GaussianBlur(cv2.cvtColor(g, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.1); z = np.log(z + 12); m = vis.astype(np.float32); out = []
    for c, (dx, dy) in enumerate(((1, 0), (0, 1))):
        G = np.abs(cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3)); L = cv2.boxFilter(G, -1, (3, 13) if c == 0 else (13, 3)); k = np.ones((1, 5) if c == 0 else (5, 1), np.uint8); pic = (L >= cv2.dilate(L, k) - 1e-6) & (cv2.erode(m, np.ones((5, 5), np.uint8)) > 0); L = np.where(pic, L, 0); y, x = np.nonzero(L > (np.percentile(L[pic], 55) if pic.any() else 9))
        if len(y) < 8: continue
        o = np.argsort(-L[y, x]); pris = np.zeros((g.shape[0] // 5 + 1, g.shape[1] // 5 + 1), np.uint8); q = 0
        for i in o:                                               # bien répartis : un point par case de 40 cm
            a, b = y[i] // 5, x[i] // 5
            if pris[a, b]: continue
            pris[a, b] = 1; out.append((x[i] + .5, y[i] + .5, c, float(L[y[i], x[i]]))); q += 1
            if q >= n: break
    return out
def reference(I, J):
    """{ 'id/k': { P: (n, 3) points du monde, c: classe, w: poids, im: photo redressée (JPEG), v: masque (PNG), y0, y1 } } ; gardé dans eq_devantures/ref/"""
    p, src = f'{REF}s_{I}_{J}.pkl', f'{RAW}ville/s_{I}_{J}.pkl'
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(src): return pickle.load(open(p, 'rb'))
    import base; from lumiere import apprete; from photos import assure
    if not os.path.exists(f'{RAW}ville/blocs/H_{I // 4}_{J // 4}.npy'): base.prepare(I, J)
    S = base.secteur(I, J); out = {}; ok = {f"{b['id']}/{f['k']}" for b in fiche(I, J) for f in b['fa']}; B = [b for T in S.values() for b in T]; assure(next((s['tex'] for f in b['facades'] for s in f['src']), '') for b in B)
    for b in B:
        for k, f in enumerate(b['facades']):
            cle = f"{b['id']}/{k}"
            if cle not in ok or f['L'] < 2.2 or not f['src']: continue
            sol = max(f['sol'] or [f['v0']]); a = apprete(f, PR, True)
            if a is None: continue
            y1 = f['v1']; bas = sol + 3.3; vis = ~a['cache']; h, w = vis.shape; lim = int((y1 - bas) * PR); vis[max(0, lim):] = False; haut = int((y1 - (sol + 17)) * PR)
            if haut > 0: vis[:haut] = False
            if vis.sum() < 5 * PR * PR: continue
            A = _aretes(a['g'], vis, PR)
            if len(A) < 24: continue
            A = np.array(A); u, y = A[:, 0] / PR, y1 - A[:, 1] / PR; P = np.c_[f['o'][0] + f['d'][0] * u, y, f['o'][1] + f['d'][1] * u]
            out[cle] = dict(P=np.float32(P), c=np.int8(A[:, 2]), w=np.float32(A[:, 3] / A[:, 3].mean()), im=cv2.imencode('.jpg', a['g'], [cv2.IMWRITE_JPEG_QUALITY, 88])[1].tobytes(), v=cv2.imencode('.png', vis.astype(np.uint8) * 255)[1].tobytes(), y1=y1, y0=f['v0'], sol=sol)
    os.makedirs(REF, exist_ok=True); pickle.dump(out, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p); return out
# ---------- contours du panorama
def contours(im, sig):
    """arêtes verticales et horizontales de l'image SD, normalisées localement puis floutées de sig pixels -> (2, H, W) float32"""
    z = np.log(cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.0) + 12); z = cv2.copyMakeBorder(z, 0, 0, 24, 24, cv2.BORDER_WRAP); E = []
    for dx, dy in ((1, 0), (0, 1)): G = np.abs(cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3)); G = np.minimum(G / (cv2.boxFilter(G, -1, (81, 81)) + .04), 5.); E.append(G)
    out = []
    for s in sig: q = [cv2.GaussianBlur(G, (0, 0), s)[:, 24:-24] for G in E]; out.append(np.stack([(G - G[250:620].mean()) / (G[250:620].std() + 1e-6) for G in q]).astype(np.float32))
    return out
@nb.njit(cache=True, fastmath=True)
def _note(poses, P, c, w, E):
    """note de chaque pose : moyenne pondérée des contours de l'image sous les arêtes projetées"""
    n = len(poses); H, W = E.shape[1], E.shape[2]; out = np.empty(n, np.float32); som = w.sum()
    for k in range(n):
        x, y, z, cap, t, r = poses[k]; s, co = np.sin(cap), np.cos(cap); ct, st, cr, sr = np.cos(t), np.sin(t), np.cos(r), np.sin(r); tot = 0.
        for i in range(len(P)):
            dx, dy, dz = P[i, 0] - x, P[i, 1] - y, P[i, 2] - z; a = co * dx + s * dz; f = s * dx - co * dz; b = ct * dy - st * f; f2 = st * dy + ct * f; a2 = cr * a + sr * b; b2 = -sr * a + cr * b
            u = (np.arctan2(a2, f2) / 6.283185307179586 + .5) * W - .5; v = (.5 - np.arctan2(b2, np.sqrt(a2 * a2 + f2 * f2)) / 3.141592653589793) * H - .5
            u0 = int(np.floor(u)); v0 = int(np.floor(v))
            if v0 < 0 or v0 >= H - 1: continue
            fu, fv = u - u0, v - v0; i0 = u0 % W; i1 = (u0 + 1) % W; q = E[c[i]]
            e = (q[v0, i0] * (1 - fu) + q[v0, i1] * fu) * (1 - fv) + (q[v0 + 1, i0] * (1 - fu) + q[v0 + 1, i1] * fu) * fv
            tot += w[i] * min(e, 3.5)
        out[k] = tot / som
    return out
def visibles(x, z, F, arbre, emps, rmax=30.):
    """façades vues de face depuis (x, z), sans immeuble devant : rangs dans F"""
    import shapely
    out = []
    for i in arbre.query_ball_point([x, z], rmax + 12):
        f = F[i]; dx, dz = x - f['o'][0], z - f['o'][1]; w = dx * f['n'][0] + dz * f['n'][1]; u = dx * f['d'][0] + dz * f['d'][1]
        if not 1.2 < w < rmax: continue
        q = min(max(u, 0), f['L'])
        if abs(u - q) > 2.6 * w or math.hypot(u - q, w) > rmax: continue
        bon = 0
        for t in (.15, .5, .85):
            l = shapely.LineString([(x, z), (f['o'][0] + f['d'][0] * f['L'] * t + f['n'][0] * .5, f['o'][1] + f['d'][1] * f['L'] * t + f['n'][1] * .5)]); bon += not any(emps[1][j].intersection(l).length > .8 for j in emps[0].query(l))
        if bon >= 2: out.append(i)
    return out
def points(x, z, vis, F, REFS, maxi=900):
    """arêtes des façades visibles, moins de poids aux murs lointains ou pris de biais"""
    P, c, w = [], [], []
    for i in vis:
        r = REFS.get(F[i]['cle'])
        if r is None: continue
        q = r['P']; d = np.hypot(q[:, 0] - x, q[:, 2] - z); f = F[i]; cs = ((x - q[:, 0]) * f['n'][0] + (z - q[:, 2]) * f['n'][1]) / np.maximum(d, .1); k = (cs > .28) & (d < 32) & (np.abs(q[:, 1] - r['sol'] - 2.4) < 1.6 * d); P.append(q[k]); c.append(r['c'][k]); w.append(r['w'][k] * np.sqrt(np.maximum(cs[k], .05)) / (1 + d[k] / 14))
    if not P: return None
    P, c, w = np.concatenate(P), np.concatenate(c), np.concatenate(w)
    if len(P) > maxi: o = np.random.default_rng(1).choice(len(P), maxi, replace=False, p=w / w.sum()); P, c, w = P[o], c[o], np.ones(maxi, np.float32)
    return np.float64(P), c.astype(np.int64), np.float32(w)
def candidats(im, x, z, cap, sol, pts, axe, haut=2.35, garde=5, large=True):
    """[(note, pose)] : meilleures poses. axe = direction de la rue (dx, dz) ; sol = altitude de la chaussée"""
    P, c, w = pts; E3, E2, E1 = contours(im, (6., 2.6, 1.3)); a = np.arange(-4.5, 4.6, .5) if large else np.arange(-1.5, 1.6, .5); b = np.arange(-3., 3.1, .6) if large else np.arange(-1.2, 1.3, .4); phi = np.radians(np.arange(-9., 9.1, 1.5)) if large else np.radians(np.arange(-3., 3.1, 1.)); g = np.array([haut - .35, haut + .15] if large else [haut])
    A, B, Ph, G = [q.ravel() for q in np.meshgrid(a, b, phi, g, indexing='ij')]; pos = np.c_[x + axe[0] * A - axe[1] * B, sol + G, z + axe[1] * A + axe[0] * B, cap + Ph, np.zeros((len(A), 2))]; s = _note(pos, P, c, w, E3) - .012 * (A / 1.5) ** 2 - .012 * (B / 1.2) ** 2 - .010 * (np.degrees(Ph) / 4) ** 2
    o = np.argsort(-s); choix = []
    for i in o[:400]:
        if all(math.hypot(A[i] - A[j], B[i] - B[j]) > .9 or abs(Ph[i] - Ph[j]) > .06 for j in choix): choix.append(i)
        if len(choix) >= garde: break
    out = []
    for i in choix:
        p = affine(pos[i], pts, (E3, E2, E1)); out.append((float(_note(p[None], P, c, w, E2)[0]), p))
    out.sort(key=lambda t: -t[0]); return out, (E3, E2, E1)
def affine(p, pts, Es, pas0=(.35, .15, .35, .02, .004, .004)):
    """montée par essais (motif de Hooke et Jeeves) du flou vers le net"""
    P, c, w = pts; p = p.copy(); pas = np.array(pas0)
    for k, E in enumerate(Es):
        pas_ = pas / (1, 2.2, 5)[k]; v = _note(p[None], P, c, w, E)[0] - pen(p)
        for _ in range(60):
            D = np.concatenate([np.diag(pas_), -np.diag(pas_)]); q = p + D; s = _note(q, P, c, w, E) - np.array([pen(t) for t in q]); i = int(np.argmax(s))
            if s[i] > v + 1e-5:
                e = q[i] - p; p, v = q[i], s[i]
                while True:                                   # on poursuit dans la bonne direction
                    t = p + e; m = _note(t[None], P, c, w, E)[0] - pen(t)
                    if m <= v + 1e-5: break
                    p, v = t, m
            else:
                pas_ = pas_ / 2
                if pas_[0] < (.05, .02, .006)[k]: break
    return p
def pen(p): return 40. * (p[4] ** 2 + p[5] ** 2)              # l'appareil est presque d'aplomb
def erreur(im, pose, vis, F, REFS, ppm=PR, bloc=2.6, cher=.6):
    """écart mesuré, bloc par bloc, entre la photo officielle et le panorama redressé -> [(cle, u, y, du, dy, corrélation)] en mètres"""
    out = []; X = lambda g: np.stack([cv2.Sobel(cv2.GaussianBlur(np.log(g.astype(np.float32) + 12), (0, 0), 1.), cv2.CV_32F, a, b, ksize=3) for a, b in ((1, 0), (0, 1))], 2)
    for i in vis:
        f = F[i]; r = REFS.get(f['cle'])
        if r is None: continue
        ref = cv2.imdecode(np.frombuffer(r['im'], np.uint8), 0); v = cv2.imdecode(np.frombuffer(r['v'], np.uint8), 0) > 0; h, w = ref.shape; dx, dz = pose[0] - f['o'][0], pose[2] - f['o'][1]; wd = dx * f['n'][0] + dz * f['n'][1]; uc = dx * f['d'][0] + dz * f['d'][1]
        y0, y1 = max(r['sol'] + 3.3, r['y1'] - h / ppm), r['y1']; u0, u1 = max(0., uc - 1.7 * wd), min(f['L'], uc + 1.7 * wd)
        if u1 - u0 < 2.2 or y1 - y0 < 2.4: continue
        g = pano.redresse_sd(im, f, pose, 0, w / ppm, r['y1'] - h / ppm, r['y1'], ppm); g = cv2.cvtColor(g, cv2.COLOR_BGR2GRAY); A, B = np.abs(X(ref)), np.abs(X(g)); b = int(bloc * ppm); s = int(cher * ppm)
        for y in range(s, h - b - s, b):
            for x in range(s, w - b - s, b):
                if v[y:y + b, x:x + b].mean() < .75 or not u0 <= (x + b / 2) / ppm <= u1 or (r['y1'] - (y + b / 2) / ppm) > r['sol'] + 1.6 * wd + 2.4: continue
                t = A[y:y + b, x:x + b]
                if t.std() < .03: continue
                q = cv2.matchTemplate(B[y - s:y + b + s, x - s:x + b + s], t, cv2.TM_CCOEFF_NORMED); _, m, _, (qx, qy) = cv2.minMaxLoc(q)
                if m < .22 or not 0 < qx < 2 * s or not 0 < qy < 2 * s: continue
                fx = (q[qy, qx + 1] - q[qy, qx - 1]) / (2 * (2 * m - q[qy, qx + 1] - q[qy, qx - 1]) + 1e-9); fy = (q[qy + 1, qx] - q[qy - 1, qx]) / (2 * (2 * m - q[qy + 1, qx] - q[qy - 1, qx]) + 1e-9)
                out.append((f['cle'], (x + b / 2) / ppm, r['y1'] - (y + b / 2) / ppm, (qx - s + fx) / ppm, -(qy - s + fy) / ppm, float(m)))
    return out
def resserre(pose, E, F, tours=3):
    """la pose qui annule les écarts mesurés bloc par bloc (moindres carrés robustes)"""
    from scipy.optimize import least_squares
    if len(E) < 8: return pose, None
    par = {f['cle']: f for f in F}; P = np.array([[par[c]['o'][0] + par[c]['d'][0] * u, y, par[c]['o'][1] + par[c]['d'][1] * u] for c, u, y, *_ in E]); Q = np.array([[par[c]['o'][0] + par[c]['d'][0] * (u + a), y + b, par[c]['o'][1] + par[c]['d'][1] * (u + a)] for c, u, y, a, b, _ in E]); m = np.sqrt(np.array([e[5] for e in E])); vu = np.stack(pano.projette(Q, pose), 1)      # où l'image montre vraiment le point P
    def res(d): u, v = pano.projette(P, pose + d); a = u - vu[:, 0]; a = (a + 1024) % 2048 - 1024; return np.r_[a * m, (v - vu[:, 1]) * m, d[4:6] * 60]
    s = least_squares(res, np.zeros(6), loss='soft_l1', f_scale=1.2, x_scale=[.1, .1, .1, .01, .01, .01], max_nfev=40); return pose + s.x, None
