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
def _aretes(g, vis, ppm, n=60):
    """points forts du contour de la photo : (u px, y px, 0 à 3 = bord gauche, bord droit, haut, bas d'un creux sombre, poids)"""
    z = cv2.GaussianBlur(cv2.cvtColor(g, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.1); z = np.log(z + 12); m = cv2.erode(vis.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0; out = []
    for c, (dx, dy) in enumerate(((1, 0), (0, 1))):
        S = cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3); S = cv2.boxFilter(S, -1, (3, 13) if c == 0 else (13, 3)); L = np.abs(S); k = np.ones((1, 5) if c == 0 else (5, 1), np.uint8); pic = (L >= cv2.dilate(L, k) - 1e-6) & m; L = np.where(pic, L, 0)
        if pic.sum() < 30: continue
        y, x = np.nonzero(L > np.percentile(L[pic], 60)); o = np.argsort(-L[y, x]); pris = np.zeros((g.shape[0] // 6 + 1, g.shape[1] // 6 + 1), np.uint8); q = 0
        for i in o:                                               # bien répartis : un point par case de 50 cm
            a, b = y[i] // 6, x[i] // 6
            if pris[a, b]: continue
            pris[a, b] = 1; out.append((x[i] + .5, y[i] + .5, 2 * c + int(S[y[i], x[i]] > 0), float(L[y[i], x[i]]))); q += 1
            if q >= n: break
    return out
def _fenetres(e, sol):
    """bords des vraies fenêtres lues par FAÇADES-PHOTO, corniches et balcons : (u, y, classe, poids)"""
    out = []; B = [l for l in e['li'] if l[0] == 'balcon']      # un balcon avance d'un mètre : vu d'en bas il se décale, et il cache le bas de ses fenêtres
    for k, (t, u, y, w, h, op) in enumerate(e['ou']):
        if op.get('s') or w < .5 or h < .8 or y < sol + 2.6 or y > sol + 24: continue
        cache = any(l[2] - .3 < u + w / 2 < l[3] + .3 and abs(l[1] - y) < 1.2 for l in B)
        for q in np.arange(y + (1.1 if cache else .12), y + h - .05, .30): out += [(u, q, 0, 1., k), (u + w, q, 1, 1., k)]
        for q in np.arange(u + .12, u + w - .05, .30): out += [(q, y + h, 2, .8, k)] + ([] if cache or op.get('b') else [(q, y, 3, .8, k)])
    for l in e['li']:
        if l[0] in ('corniche', 'bandeau') and sol + 2.8 < l[1] < sol + 24: out += [(q, l[1], 2, .3, 900) for q in np.arange(l[2] + .2, l[3], .6)]
    return out
def tuile_facades(I, J):
    """descriptions des façades du jeu : { 'id/k': façade }"""
    import tuiles as tu
    p = f'{tu.FAC}s_{I}_{J}.pk'
    if not os.path.exists(p): return {}
    return {f"{b['id']}/{k}": f for t in tu.lit(p)[0].values() for b in t['im'] for k, f in enumerate(b['f'])}
def fenetres_seules(I, J):
    """la référence sans les photos : bords des vraies fenêtres, corniches et bandeaux des paquets de façades (2 s par secteur ; suffit quand tout le quartier est accordé ensemble)"""
    out = {}; TU = tuile_facades(I, J)
    for b in fiche(I, J):
        for f in b['fa']:
            cle = f"{b['id']}/{f['k']}"; e = TU.get(cle)
            if e is None or e.get('syn') or e.get('mr') or f['L'] < 2.2: continue
            W = _fenetres(e, max(f['s']))
            if len(W) < 24: continue
            A = np.array(W, float); u, y = A[:, 0], A[:, 1]; out[cle] = dict(P=np.float32(np.c_[f['o'][0] + f['d'][0] * u, y, f['o'][1] + f['d'][1] * u]), c=np.int8(A[:, 2]), w=np.float32(A[:, 3]), g=np.int16(A[:, 4]), sol=max(f['s']))
    return out
def reference(I, J):
    """{ 'id/k': { P: (n, 3) points du monde, c: classe, w: poids, im: photo redressée (JPEG), v: masque (PNG), y0, y1 } } ; gardé dans eq_devantures/ref/"""
    p, src = f'{REF}s_{I}_{J}.pkl', f'{RAW}ville/s_{I}_{J}.pkl'
    if FERME: return pickle.load(open(p, 'rb')) if os.path.exists(p) else {}
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(src): return pickle.load(open(p, 'rb'))
    import base; from lumiere import apprete; from photos import assure
    if not os.path.exists(f'{RAW}ville/blocs/H_{I // 4}_{J // 4}.npy'): base.prepare(I, J)
    S = base.secteur(I, J); out = {}; TU = tuile_facades(I, J); ok = {f"{b['id']}/{f['k']}" for b in fiche(I, J) for f in b['fa']}; B = [b for T in S.values() for b in T]; assure(next((s['tex'] for f in b['facades'] for s in f['src']), '') for b in B)
    for b in B:
        for k, f in enumerate(b['facades']):
            cle = f"{b['id']}/{k}"
            if cle not in ok or f['L'] < 2.2 or not f['src']: continue
            sol = max(f['sol'] or [f['v0']]); e = TU.get(cle); W = _fenetres(e, sol) if e and not e.get('syn') and not e.get('mr') else []; a = apprete(f, PR, True)
            if a is None: continue
            y1 = f['v1']; bas = sol + 3.3; vis = ~a['cache']; h, w = vis.shape; lim = int((y1 - bas) * PR); vis[max(0, lim):] = False; haut = int((y1 - (sol + 17)) * PR)
            if haut > 0: vis[:haut] = False
            if vis.sum() < 5 * PR * PR: continue
            omb = (a['omb'] > .5).astype(np.uint8); bord = cv2.dilate(omb, np.ones((9, 9), np.uint8)) != cv2.erode(omb, np.ones((9, 9), np.uint8)); A = _aretes(a['g'], vis & ~bord, PR)      # le bord d'une ombre du matin de 2018 n'est pas une arête
            A = W + [(q[0] / PR, y1 - q[1] / PR, q[2], .4, -1) for q in A]
            if len(A) < 24: continue
            A = np.array(A); u, y = A[:, 0], A[:, 1]; P = np.c_[f['o'][0] + f['d'][0] * u, y, f['o'][1] + f['d'][1] * u]
            out[cle] = dict(P=np.float32(P), c=np.int8(A[:, 2]), w=np.float32(A[:, 3]), g=np.int16(A[:, 4]), im=cv2.imencode('.jpg', cv2.cvtColor(a['g'], cv2.COLOR_BGR2GRAY), [cv2.IMWRITE_JPEG_QUALITY, 70])[1].tobytes(), v=cv2.imencode('.png', vis.astype(np.uint8) * 255)[1].tobytes(), y1=y1, y0=f['v0'], sol=sol)
    os.makedirs(REF, exist_ok=True); pickle.dump(out, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p); return out
# ---------- contours du panorama
def contours(im, sig):
    """contours de l'image SD, normalisés localement puis floutés de sig pixels -> [(4, H, W) float32] ; classes : bord gauche, bord droit, haut, bas d'un creux sombre (signe compté pour 60 %)"""
    z = np.log(cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.0) + 12); z = cv2.copyMakeBorder(z, 0, 0, 24, 24, cv2.BORDER_WRAP); E = []
    for dx, dy in ((1, 0), (0, 1)):
        S = cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3); N = cv2.boxFilter(np.abs(S), -1, (81, 81)) + .04
        for sg in (-1, 1): E.append(np.minimum(.6 * np.maximum(sg * S, 0) * 2 / N + .4 * np.abs(S) / N, 5.))
    out = []
    for s in sig: q = [cv2.GaussianBlur(G, (0, 0), s)[:, 24:-24] for G in E]; out.append(np.stack([(G - G[250:620].mean()) / (G[250:620].std() + 1e-6) for G in q]).astype(np.float32))
    return out
def contours_vite(g, sig=1.5):
    """contours signés à mi-définition (4, 512, 1024), pour chercher une position à 20 cm près"""
    z = np.log(cv2.resize(g, (1024, 512), interpolation=cv2.INTER_AREA).astype(np.float32) + 12); z = cv2.copyMakeBorder(z, 0, 0, 24, 24, cv2.BORDER_WRAP); E = []
    for dx, dy in ((1, 0), (0, 1)):
        S = cv2.Sobel(z, cv2.CV_32F, dx, dy, ksize=3); N = cv2.boxFilter(np.abs(S), -1, (41, 41)) + .04
        for sg in (-1, 1): E.append(np.minimum(.6 * np.maximum(sg * S, 0) * 2 / N + .4 * np.abs(S) / N, 5.))
    q = [cv2.GaussianBlur(G, (0, 0), sig)[:, 24:-24] for G in E]; return np.stack([(G - G[125:310].mean()) / (G[125:310].std() + 1e-6) for G in q]).astype(np.float32)
def aplomb(im):
    """tangage et roulis de l'appareil, d'après les verticales de la rue : une droite verticale est vue dans un plan qui contient le zénith. (Certains appareils sont montés penchés de 10 à 15°.) -> (tangage, roulis, part des contours d'accord)"""
    z = cv2.GaussianBlur(cv2.cvtColor(cv2.resize(im, (1024, 512), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.); z = np.log(z + 12); z = cv2.copyMakeBorder(z, 0, 0, 4, 4, cv2.BORDER_WRAP); gx, gy = cv2.Scharr(z, cv2.CV_32F, 1, 0)[:, 4:-4], cv2.Scharr(z, cv2.CV_32F, 0, 1)[:, 4:-4]
    v0, v1 = 60, 330; gx, gy = gx[v0:v1], gy[v0:v1]; m = np.hypot(gx, gy); y, x = np.nonzero(m > np.percentile(m, 90)); a = (x + .5) / 1024 * 2 * np.pi - np.pi; e = np.pi / 2 - (y + v0 + .5) / 512 * np.pi; du, dv = -gy[y, x], gx[y, x]
    r = np.c_[np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)]; ta = np.c_[np.cos(e) * np.cos(a), np.zeros(len(a)), -np.cos(e) * np.sin(a)] * du[:, None] - np.c_[-np.sin(e) * np.sin(a), np.cos(e), -np.sin(e) * np.cos(a)] * dv[:, None]; n = np.cross(r, ta); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    w = np.minimum(m[y, x], np.percentile(m, 98)) * np.cos(e); Z = lambda t, q: np.array([np.sin(q) * np.cos(t), np.cos(q) * np.cos(t), np.sin(t)]); best = (-1, 0, 0)
    for lim, pas, larg in ((.035, 2., 24.), (.022, .5, 2.5), (.014, .15, .6)):
        T0, R0 = best[1], best[2]
        for t in np.radians(np.arange(-larg, larg + .01, pas)) + T0:
            for q in np.radians(np.arange(-larg, larg + .01, pas) if lim < .03 else np.arange(-12, 12.1, pas)) + R0:
                s = float((w * (np.abs(n @ Z(t, q)) < lim)).sum())
                if s > best[0] or best[0] < 0: best = (s, t, q)
        best = (-1, best[1], best[2]) if lim > .02 else best
    t, q = best[1], best[2]
    for _ in range(6):                                          # moindres carrés sur les contours d'accord
        d = n @ Z(t, q); k = np.abs(d) < .02
        if k.sum() < 200: break
        dt = np.array([-np.sin(q) * np.sin(t), -np.cos(q) * np.sin(t), np.cos(t)]); dq = np.array([np.cos(q) * np.cos(t), -np.sin(q) * np.cos(t), 0]); A = np.c_[n[k] @ dt, n[k] @ dq] * w[k][:, None]; s = np.linalg.lstsq(A, -d[k] * w[k], rcond=None)[0]; t += s[0]; q += s[1]
    return float(t), float(q), float((w * (np.abs(n @ Z(t, q)) < .014)).sum() / w.sum())
def ciel(im):
    """part de ciel, 0 à 1, image réduite de moitié : clair ou bleu, sans détail, relié au haut de l'image"""
    z = cv2.resize(im, (512, 256), interpolation=cv2.INTER_AREA); h = cv2.cvtColor(z, cv2.COLOR_BGR2HSV); g = cv2.cvtColor(z, cv2.COLOR_BGR2GRAY).astype(np.float32); b, v, r = [z[..., k].astype(np.int32) for k in range(3)]; d = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0)) + np.abs(cv2.Sobel(g, cv2.CV_32F, 0, 1))
    m = ((h[..., 2] > 120) & ((b >= r - 4) & (h[..., 1] < 170) | (h[..., 2] > 225) & (h[..., 1] < 40)) & (d < 38)).astype(np.uint8); m[170:] = 0; m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); w = np.concatenate([m, m], 1); w[:3] = 1; n, lab = cv2.connectedComponents(w, connectivity=4); m = np.isin(lab, np.unique(lab[1])[np.unique(lab[1]) > 0]); m = m[:, :512] | m[:, 512:]; return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2)
@nb.njit(cache=True, fastmath=True)
def _note(poses, P, c, w, E, C, T, st, fc):
    """note de chaque pose : contours de l'image sous les arêtes projetées, plus le ciel à sa place (T : points juste au-dessus des toits, st = 1, et juste en dessous, st = -1 ; C : carte du ciel ; fc : force)"""
    n = len(poses); H, W = E.shape[1], E.shape[2]; hc, wc = C.shape; out = np.empty(n, np.float32); som = w.sum(); nt = len(T)
    for k in range(n):
        x, y, z, cap, t, r = poses[k]; s, co = np.sin(cap), np.cos(cap); ct, si, cr, sr = np.cos(t), np.sin(t), np.cos(r), np.sin(r); tot = 0.
        for i in range(len(P)):
            dx, dy, dz = P[i, 0] - x, P[i, 1] - y, P[i, 2] - z; a = co * dx + s * dz; f = s * dx - co * dz; b = ct * dy - si * f; f2 = si * dy + ct * f; a2 = cr * a + sr * b; b2 = -sr * a + cr * b
            u = (np.arctan2(a2, f2) / 6.283185307179586 + .5) * W - .5; v = (.5 - np.arctan2(b2, np.sqrt(a2 * a2 + f2 * f2)) / 3.141592653589793) * H - .5
            u0 = int(np.floor(u)); v0 = int(np.floor(v))
            if v0 < 0 or v0 >= H - 1: continue
            fu, fv = u - u0, v - v0; i0 = u0 % W; i1 = (u0 + 1) % W; q = E[c[i]]
            e = (q[v0, i0] * (1 - fu) + q[v0, i1] * fu) * (1 - fv) + (q[v0 + 1, i0] * (1 - fu) + q[v0 + 1, i1] * fu) * fv
            tot += w[i] * min(e, 3.5)
        m = 0.
        for i in range(nt):
            dx, dy, dz = T[i, 0] - x, T[i, 1] - y, T[i, 2] - z; a = co * dx + s * dz; f = s * dx - co * dz; b = ct * dy - si * f; f2 = si * dy + ct * f; a2 = cr * a + sr * b; b2 = -sr * a + cr * b
            iu = int((np.arctan2(a2, f2) / 6.283185307179586 + .5) * wc) % wc; iv = int((.5 - np.arctan2(b2, np.sqrt(a2 * a2 + f2 * f2)) / 3.141592653589793) * hc); iv = min(max(iv, 0), hc - 1); m += st[i] * (C[iv, iu] - .5)
        out[k] = tot / som + (fc * 2 * m / nt if nt else 0.)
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
def dans_la_rue(x, z, emps, F, vois):
    """le point de la rue le plus proche (hors des immeubles, à 1,8 m des murs) de la position annoncée"""
    import shapely
    g = np.arange(-7, 7.1, .7); X, Z_ = [q.ravel() for q in np.meshgrid(x + g, z + g)]; pt = shapely.points(X, Z_); d = np.full(len(X), 99.)
    for j in emps[0].query(shapely.Point(x, z).buffer(12)): d = np.minimum(d, shapely.distance(emps[1][j], pt))
    r = np.hypot(X - x, Z_ - z); ok = (d > 1.4) & (r < 7); return (X[ok], Z_[ok], d[ok], r[ok]) if ok.any() else None
def toits(x, z, vis, F, REFS):
    """points juste au-dessus (ciel attendu) et juste en dessous du haut des murs proches"""
    T, s = [], []
    for i in vis:
        f = F[i]
        if math.hypot(f['o'][0] + f['d'][0] * f['L'] / 2 - x, f['o'][1] + f['d'][1] * f['L'] / 2 - z) > 24 or f['v1'] - max(f['s']) < 5: continue
        for u in np.arange(.8, f['L'] - .5, 1.6): X, Z_ = f['o'][0] + f['d'][0] * u, f['o'][1] + f['d'][1] * u; T += [(X, f['v1'] + 1.6, Z_), (X, f['v1'] - 1.2, Z_)]; s += [1., -1.]
    return np.array(T, np.float64).reshape(-1, 3), np.array(s, np.float64)
def points(x, z, vis, F, REFS, maxi=900):
    """arêtes des façades visibles, moins de poids aux murs lointains ou pris de biais -> (P, classe, poids, façade, fenêtre)"""
    T = []
    for i in vis:
        r = REFS.get(F[i]['cle'])
        if r is None: continue
        q = r['P']; d = np.hypot(q[:, 0] - x, q[:, 2] - z); f = F[i]; cs = ((x - q[:, 0]) * f['n'][0] + (z - q[:, 2]) * f['n'][1]) / np.maximum(d, .1); k = (cs > .28) & (d < 32) & (np.abs(q[:, 1] - r['sol'] - 2.4) < 2.4 * d)
        if k.any(): T.append((q[k], r['c'][k], r['w'][k] * np.sqrt(np.maximum(cs[k], .05)) / (1 + d[k] / 14), np.full(k.sum(), i), r['g'][k]))
    if not T: return None
    P, c, w, fa, g = [np.concatenate(q) for q in zip(*T)]
    if len(P) > maxi: o = np.random.default_rng(1).choice(len(P), maxi, replace=False, p=w / w.sum()); P, c, w, fa, g = P[o], c[o], np.ones(maxi, np.float32), fa[o], g[o]
    return np.float64(P), c.astype(np.int64), np.float32(w), fa, g
def candidats(im, x, z, cap, sol, pts, tt, libre, haut=2.35, garde=6, pente=None, avant=None):
    """[(note, pose)] : meilleures poses, cherchées dans toute la rue à moins de 7 m de la position annoncée"""
    P, c, w = pts[:3]; T, st = tt; C = ciel(im); Es = contours(im, (6., 2.6, 1.3)); X, Z_, d, r = libre; tg, ro = (pente or aplomb(im))[:2]; phi = np.radians(np.arange(-9., 9.1, 1.5)); g = np.array([haut - .3, haut + .2])
    if avant is not None:                                      # l'image d'avant est recalée : même décalage à peu de chose près
        dx, dz, dc, h = avant; a_ = np.arange(-1.6, 1.61, .4); X, Z_ = [q.ravel() for q in np.meshgrid(x + dx + a_, z + dz + a_)]; r = np.hypot(X - x - dx, Z_ - z - dz); phi = dc + np.radians(np.arange(-3.6, 3.7, 1.2)); g = np.array([h - .1, h + .1]); r = r * 2; cap0 = dc
    else: cap0 = 0.
    n = len(X)
    k, a, b = [q.ravel() for q in np.meshgrid(np.arange(n), phi, g, indexing='ij')]; k = k.astype(int); pos = np.c_[X[k], sol + b, Z_[k], cap + a, np.full(len(k), tg), np.full(len(k), ro)]; s = _note(pos, P, c, w, Es[0], C, T, st, .30) - .010 * (r[k] / 2.5) ** 2 - .010 * (np.degrees(a - cap0) / 5) ** 2
    o = np.argsort(-s); choix = []
    for i in o[:900]:
        if all(math.hypot(pos[i, 0] - pos[j, 0], pos[i, 2] - pos[j, 2]) > 1.1 or abs(a[i] - a[j]) > .07 for j in choix): choix.append(i)
        if len(choix) >= garde: break
    J = (P, c, w, C, T, st, tg, ro); out = []
    for i in choix: p = affine(pos[i], J, Es); out.append((float(_note(p[None], P, c, w, Es[1], C, T, st, .30)[0]), p))
    out.sort(key=lambda t: -t[0]); return out, (Es, J)
def affine(p, J, Es, pas0=(.35, .15, .35, .02, .004, .004), depuis=0):
    """montée par essais (motif de Hooke et Jeeves) du flou vers le net"""
    P, c, w, C, T, st, tg, ro = J; pen = lambda p: 160. * ((p[4] - tg) ** 2 + (p[5] - ro) ** 2); p = p.copy(); pas = np.array(pas0); N = lambda q, E: _note(q, P, c, w, E, C, T, st, .15)
    for k, E in enumerate(Es):
        if k < depuis: continue
        pas_ = pas / (1, 2.2, 5)[k]; v = N(p[None], E)[0] - pen(p)
        for _ in range(60):
            D = np.concatenate([np.diag(pas_), -np.diag(pas_)]); q = p + D; s = N(q, E) - np.array([pen(t) for t in q]); i = int(np.argmax(s))
            if s[i] > v + 1e-5:
                e = q[i] - p; p, v = q[i], s[i]
                while True:                                   # on poursuit dans la bonne direction
                    t = p + e; m = N(t[None], E)[0] - pen(t)
                    if m <= v + 1e-5: break
                    p, v = t, m
            else:
                pas_ = pas_ / 2
                if pas_[0] < (.05, .02, .006)[k]: break
    return p
def ecarts(gris, pose, pts, F, cher, ppm_min=9.):
    """pour chaque arête connue, de combien (m, le long du mur) le contour de l'image est à côté : profil perpendiculaire à l'arête, dans le bon sens (mur clair -> creux sombre) -> (décalage, force, pixels observés, normales)"""
    P, c, w, fa, g = pts; n = len(P); D = np.zeros((n, 3)); v = c < 2; D[v] = [[F[i]['d'][0], 0, F[i]['d'][1]] for i in fa[v]] if v.any() else D[v]; D[~v] = [0, 1, 0]; m = 25; t = np.linspace(-cher - .08, cher + .08, m); Q = (P[:, None] + D[:, None] * t[None, :, None]).reshape(-1, 3); u, y = pano.projette(Q, pose); I = cv2.remap(gris, u.astype(np.float32).reshape(n, m), y.astype(np.float32).reshape(n, m), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    pas = t[1] - t[0]; e = max(1, int(round(.05 / pas))); G = np.zeros((n, m)); G[:, e:-e] = I[:, 2 * e:] - I[:, :-2 * e]; sg = np.array([-1, 1, -1, 1])[c]; sg = np.where(c == 2, -1, np.where(c == 3, 1, sg)); G = G * sg[:, None]      # bord gauche : clair puis sombre ; haut de fenêtre, en montant : sombre puis clair
    G = np.where((c == 2)[:, None], -G, G); G = np.where((c == 3)[:, None], -G, G); S = G * np.exp(-(t / (cher * .75)) ** 2)[None]; k = S[:, 1:-1].argmax(1) + 1; r = np.arange(n); f = S[r, k]; a, b_ = S[r, k - 1], S[r, k + 1]; sub = np.where(2 * f - a - b_ > 1e-9, .5 * (b_ - a) / np.maximum(2 * f - a - b_, 1e-9), 0); de = t[k] + np.clip(sub, -.5, .5) * pas; force = f / (np.abs(G).mean(1) + .02)
    U, Y = u.reshape(n, m), y.reshape(n, m); du, dy = U[:, -1] - U[:, 0], Y[:, -1] - Y[:, 0]; du = (du + 1024) % 2048 - 1024; q = np.hypot(du, dy) + 1e-9; N = np.c_[du / q, dy / q]; px = q / (t[-1] - t[0]); ob = pano.projette(P + D * de[:, None], pose); return de, np.where((f > .035) & (px > ppm_min), force, 0), np.c_[ob[0], ob[1]], N, px
def serre(im, pose, pts, F, REFS=None, tours=(.55, .4, .28, .18, .13, .10), tenue=.25, graine=0):
    """la pose qui amène les contours de l'image sur les arêtes connues (moindres carrés robustes, une fenêtre sur quatre gardée à part pour mesurer) -> (pose, erreur médiane en m sur les fenêtres gardées à part, nombre)"""
    from scipy.optimize import least_squares
    gris = np.log(cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), .8) + 12); P, c, w, fa, g = pts; k = g != -1; pts = P, c, w, fa, g = P[k], c[k], w[k], fa[k], g[k]
    if len(P) < 40: return pose, None, 0
    grp = fa * 1000 + g; al = np.random.default_rng(graine); G = np.unique(grp); part = np.isin(grp, al.choice(G, int(len(G) * tenue), replace=False)); p = pose.copy()
    for cher in tours:
        de, fo, ob, N, px = ecarts(gris, p, pts, F, cher); ok = (fo > 1.6) & ~part
        for q in np.unique(grp[ok]):                           # un bord de fenêtre se décale d'un bloc : les points isolés sont écartés
            for cl in range(4):
                j = np.nonzero(ok & (grp == q) & (c == cl))[0]
                if len(j) >= 3: md = np.median(de[j]); ok[j[np.abs(de[j] - md) > .06]] = False
                elif len(j): ok[j] = False
        if ok.sum() < 24: return p, None, 0
        Po, Oo, No, Wo = P[ok], ob[ok], N[ok], np.sqrt(w[ok])
        def res(d): u, v = pano.projette(Po, p + d); a = (u - Oo[:, 0] + 1024) % 2048 - 1024; return np.r_[(a * No[:, 0] + (v - Oo[:, 1]) * No[:, 1]) * Wo, d[:3] * .4, d[3:] * 12]
        s = least_squares(res, np.zeros(6), loss='soft_l1', f_scale=.8, x_scale=[.1, .1, .1, .01, .01, .01], max_nfev=25); p = p + s.x
    de, fo, ob, N, px = ecarts(gris, p, pts, F, .3); E = []
    for q in np.unique(grp[part]):
        for cl in range(4):
            j = np.nonzero(part & (grp == q) & (c == cl) & (fo > 1.6))[0]
            if len(j) >= 3: E.append(float(np.median(de[j])))
    return p, float(np.median(np.abs(E))) if len(E) >= 6 else None, len(E)
