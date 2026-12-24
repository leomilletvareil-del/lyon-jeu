"""Peinture routière relevée sur la photo aérienne 2023 (5 cm) : lignes, passages piétons, flèches, lettres, zébras, stationnements.
usage : peinture.py [--image] I_J …   (après plan.py)  -> eq_rues/peinture/I_J.pkl  {'r': rectangles (n, 6) x z cap longueur largeur couleur, 'p': [(contour, trous, couleur, netteté)], 's': symboles reconnus [(nom, x, z, direction, longueur, largeur, note)], 'autos': véhicules vus, 'cache': part de chaussée cachée}
couleur : 0 blanc, 1 jaune, 2 bleu, 3 rouge brique (aplats de résine)"""
import sys, os, pickle, math, time, collections, functools, json
import numpy as np, cv2, shapely
from shapely.geometry import Polygon, Point, LineString, box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
import ortho5
from plan import EQ, X0, Z0, C, polys, U
PAS = .05
def remplit(g, x0, z0, w, h, pas=PAS):
    m = np.zeros((h, w), np.uint8); o = np.array([x0 + pas / 2, z0 + pas / 2])
    for p in polys(g): cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - o) / pas * 16).astype(np.int32) for r in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4)
    return m
def fond(L, m, s):
    """clarté du revêtement alentour, sans la peinture ni les taches ; calculée à demi-définition, la fenêtre fait plus de 2 m"""
    h, w = L.shape; d = (max(1, w // 2), max(1, h // 2)); k0 = cv2.resize(m.astype(np.float32), d, interpolation=cv2.INTER_AREA); l = cv2.resize(L * m, d, interpolation=cv2.INTER_AREA) / np.maximum(k0, 1e-3); m2 = k0 > .5; s = s // 2 | 1; k = m2.astype(np.float32); f = lambda k: cv2.blur(cv2.blur(l * k, (s, s)), (s, s)) / np.maximum(cv2.blur(cv2.blur(k, (s, s)), (s, s)), 1e-3)
    for t in (.35, .22, .16): b = f(k); k = (m2 & (np.abs(l / np.maximum(b, 1) - 1) < t)).astype(np.float32)
    g = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_LINEAR); return g(f(k)), g(cv2.blur(k, (s, s)))
def bloc(im, route, auto, x0, z0):
    """masque de peinture d'une vignette : (masque uint8 0 rien, 1 blanc, 2 jaune, 3 bleu ; rapport de clarté ; visible ; ombre)"""
    f = im.astype(np.float32); L = f @ np.array([.11, .59, .30], np.float32); ex = 2 * f[..., 1] - f[..., 0] - f[..., 2]; veg = ((ex > 13) & (ex > .10 * L)).astype(np.uint8); veg = cv2.dilate(cv2.morphologyEx(veg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), np.ones((13, 13), np.uint8)) > 0
    ok = (route > 0) & (auto == 0) & ~veg & (L > 3)
    if ok.sum() < 200: return None
    b, dens = fond(L, ok, 45); r = L / np.maximum(b, 8); ombre = b < 78; r1 = cv2.GaussianBlur(r, (0, 0), .7); hi, lo = np.full(L.shape, 1.34, np.float32), np.full(L.shape, 1.20, np.float32)
    # à l'ombre le contraste est faible mais le grain aussi : seuils tirés du bruit mesuré
    q = ok & ombre
    if q.sum() > 400: v = r1[q][::7]; sg = 1.4826 * float(np.median(np.abs(v - np.median(v)))); lo[ombre] = 1 + max(.10, min(3.2 * sg, .22)); hi[ombre] = 1 + max(.16, min(5. * sg, .36))
    # lisière d'une ombre : le fond y change trop vite, on n'y croit qu'aux forts contrastes
    gb = cv2.GaussianBlur(b, (0, 0), 6); bo = np.hypot(cv2.Sobel(gb, cv2.CV_32F, 1, 0), cv2.Sobel(gb, cv2.CV_32F, 0, 1)) / np.maximum(gb, 8); m = (bo > .045) & ombre; lo[m] = np.maximum(lo[m], 1.3); hi[m] = np.maximum(hi[m], 1.5)
    w = (ok & (r1 > lo) & (dens > .02)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(w, connectivity=8); fort = np.zeros(n, bool); fort[np.unique(lab[ok & (r1 > hi)])] = True; fort[0] = False; w = fort[lab]
    Bl, G, R = f[..., 0], f[..., 1], f[..., 2]; c = np.where(w, 1, 0).astype(np.uint8); c[w & (Bl < .74 * (R + G) / 2)] = 2; c[w & (Bl > 1.32 * R) & ~ombre] = 3; c[w & (R > 1.35 * G)] = 0
    return c, r1, ok | w, ombre
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TAILLES = {'BUS': [(1.6, 1.9), (2.6, 2.0)], 'velo': [(1.3, .78), (1.9, 1.1)], 'fleche_s': [(4.0, .55), (2.8, .5)], 'fleche_g': [(4.0, .95), (2.8, .8)], 'fleche_d': [(4.0, .95), (2.8, .8)], 'fleche_sg': [(4.0, .95)], 'fleche_sd': [(4.0, .95)], '30': [(1.9, 1.5)], 'chevrons': [(.95, .8)], 'fauteuil': [(1.2, .95)]}      # longueur le long de la voie, largeur (m), mesurées sur la photo
@functools.lru_cache(1)
def gabarits():
    """symboles de l'atlas à leur taille réelle : (nom, longueur, largeur, image)"""
    from PIL import Image
    A = np.asarray(Image.open(RAC + '/public/assets/rues/decalques.webp').convert('RGBA'))[..., 3].astype(np.float32) / 255; AT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'atlas.json'))); o = []
    for n, T in TAILLES.items():
        x, y, w, h = AT[n]; m = A[y:y + h, x:x + w]; ys, xs = np.where(m > .3); m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        for lo, la in T: o.append((n, lo, la, cv2.GaussianBlur(cv2.resize(m, (max(5, round(la / PAS)), round(lo / PAS)), interpolation=cv2.INTER_AREA), (0, 0), 1.1)))
    # le vélo vu d'avion à 5 cm : deux roues pleines côte à côte à l'arrière, le cadre qui se resserre vers l'avant
    for lo, la in ((1.35, .78), (1.9, 1.1)):
        k = 8; H_, W_ = round(lo / PAS), round(la / PAS); m = np.zeros((H_ * k, W_ * k), np.float32); q = lambda x, y: (int((.5 + x) * W_ * k), int((.5 - y) * H_ * k))
        for x in (-.27, .27): cv2.ellipse(m, q(x, -.32), (int(.20 * W_ * k), int(.16 * H_ * k)), 0, 0, 360, 1., -1); cv2.line(m, q(x, -.28), q(0, .10), 1., int(.15 * W_ * k))
        cv2.line(m, q(0, .05), q(0, .44), 1., int(.13 * W_ * k)); o.append(('velo', lo, la, cv2.GaussianBlur(cv2.resize(m, (W_, H_), interpolation=cv2.INTER_AREA), (0, 0), 1.1)))
    return o
def symbole(r, vis, a, b, cx, cz, t):
    """reconnaît un symbole autour de (cx, cz), dans l'axe t de la voie : (nom, x, z, direction, longueur, largeur, note) ou None"""
    W, H = 108, 150; k = np.array([-t[1], t[0]]); o = np.array([(cx - a) / PAS - .5, (cz - b) / PAS - .5]); M = np.array([[k[0], -t[0], o[0] - k[0] * W / 2 + t[0] * H / 2], [k[1], -t[1], o[1] - k[1] * W / 2 + t[1] * H / 2]]); q = lambda z, v: cv2.warpAffine(z, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=v); c = np.clip(q(r, 1.), .8, 1.7)
    if q(vis.astype(np.float32), 0.)[H // 4:-H // 4, W // 4:-W // 4].mean() < .75: return None
    L = []
    for n, lo, la, g in gabarits():
        for sg in (1, -1):
            gh, gw = g.shape; h, w = H - gh + 1, W - gw + 1; y0, x0, y1, x1 = max(0, h // 2 - 20), max(0, w // 2 - 17), min(h, h // 2 + 21), min(w, w // 2 + 18); z = cv2.matchTemplate(c[y0:y1 + gh - 1, x0:x1 + gw - 1], g if sg > 0 else g[::-1, ::-1].copy(), cv2.TM_CCOEFF_NORMED); v = float(z.max())
            if v > SEUIL.get(n, .75): y, x = np.unravel_index(int(z.argmax()), z.shape); L.append((v + (.12 if n in ('BUS', '30', 'velo') else 0), v, n, sg, lo, la, x + x0 + g.shape[1] / 2 - W / 2, y + y0 + g.shape[0] / 2 - H / 2, c[y + y0:y + y0 + g.shape[0], x + x0:x + x0 + g.shape[1]]))
    for _, v, n, sg, lo, la, u, w, z in sorted(L, key=lambda q: -q[0]):
        if n not in ('BUS', '30', 'velo') and barre(z) > v - .05: continue     # un simple trait ressemble à une flèche
        p = np.array([cx, cz]) + k * u * PAS - t * w * PAS
        if n == 'BUS' and (v < .55 and not (-1280 < p[0] < 1280 and -2176 < p[1] < 896) or any(np.hypot(*(p - q)) < 6 for q in FAUX_BUS)): continue      # au centre, les 153 inscriptions ont été relues une à une sur la photo (shots/rues/bus_photo_aerienne.jpg)
        return (n, float(p[0]), float(p[1]), (float(t[0] * sg), float(t[1] * sg)), lo, la, v)
    return None
FAUX_BUS = [(-397, 124), (672, 294), (100, 167), (736, 320), (696, -20), (-106, -243), (-207, -137), (710, -326), (728, -70)]      # « 30 », « ZONE », pavés
SEUIL = {'BUS': .50, 'velo': .77, '30': .60, 'chevrons': .62, 'fauteuil': .66}
def barre(z):
    """ressemblance d'une vignette avec un simple trait, entier ou interrompu"""
    h, w = z.shape; a = z - z.mean(); na = np.sqrt((a * a).sum()) or 1; X = np.arange(w)[None] + .5; Y = np.arange(h)[:, None] + .5; m = 0.
    for e in (2.4, 3.6, 5.5):
        for x in np.arange(0, w + 1, 1.5):
            c = np.clip(e / 2 + .5 - np.abs(X - x), 0, 1)
            for y0, y1 in ((0, h), (0, h * .5), (h * .5, h), (0, h * .75), (h * .25, h)):
                b = np.broadcast_to(c, (h, w)) * ((Y > y0) & (Y < y1)); b = b - b.mean(); nb = np.sqrt((b * b).sum())
                if nb > 0: m = max(m, float((a * b).sum() / na / nb))
    return m
class Axes:
    def __init__(s, V):
        P, T = [], []
        for v in V: N = np.asarray(v['N']); P.append(np.asarray(v['XZ'])); T.append(np.c_[N[:, 1], -N[:, 0]])
        s.T = cKDTree(np.concatenate(P)) if P else None; s.t = np.concatenate(T) if P else None
    def dir(s, x, z): d, i = s.T.query([x, z]) if s.T else (99, 0); return s.t[i] if d < 16 else None
def passages(rects, Rp, G, x0, z0):
    """passages piétons : bandes manquantes (voiture, ombre) rétablies au pas mesuré, jusqu'aux bordures tant que rien ne les contredit"""
    k = np.where((rects[:, 3] > 1.5) & (rects[:, 3] < 7.5) & (rects[:, 4] > .28) & (rects[:, 4] < .8) & (rects[:, 5] == 0))[0]
    if len(k) < 2: return rects, 0
    Q = rects[k]; T = cKDTree(Q[:, :2]); par = list(range(len(k)))
    def rac(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i, j in T.query_pairs(2.9):
        d = (Q[i, 2] - Q[j, 2] + math.pi / 2) % math.pi - math.pi / 2; t = np.array([math.cos(Q[i, 2]), math.sin(Q[i, 2])]); e = Q[j, :2] - Q[i, :2]; al, la = abs(e @ t), abs(e @ np.array([-t[1], t[0]]))
        if abs(d) < .12 and al < .45 * min(Q[i, 3], Q[j, 3]) and .55 < la < 2.8: par[rac(i)] = rac(j)
    grp = collections.defaultdict(list); [grp[rac(i)].append(i) for i in range(len(k))]; ote, aj = [], []
    def preuve(p, t, n, L, w):
        """clarté de la place d'une bande par rapport à ses deux côtés ; None si cachée"""
        def moy(c):
            a = np.linspace(-.42, .42, 9) * L; q = c + np.outer(a, t); i, j = ((q[:, 0] - x0) * 10).astype(int), ((q[:, 1] - z0) * 10).astype(int); ok = (i >= 0) & (j >= 0) & (i < G.shape[1]) & (j < G.shape[0]); v = G[j[ok], i[ok]]; v = v[v > 0]; return v.mean() / 100. if len(v) > 4 else None
        a, b, c = moy(p), moy(p + n * w), moy(p - n * w); return None if a is None or b is None and c is None else a - np.mean([v for v in (b, c) if v is not None])
    for g in grp.values():
        if len(g) < 2: continue
        q = Q[g]; a = q[0, 2]; an = a + np.mean([(v - a + math.pi / 2) % math.pi - math.pi / 2 for v in q[:, 2]]); t = np.array([math.cos(an), math.sin(an)]); n = np.array([-t[1], t[0]]); L, w = float(np.median(q[:, 3])), float(np.median(q[:, 4])); u = q[:, :2] @ n; o = np.argsort(u); q, u = q[o], u[o]; d = np.diff(u); d = d[d > .5]
        if not len(d): continue
        p = float(np.median(d[d < 1.7])) if (d < 1.7).any() else float(np.median(d)) / 2
        if not .6 < p < 1.6: continue
        al = np.polyfit(u, q[:, :2] @ t, 1) if len(u) > 2 else [0, float(np.mean(q[:, :2] @ t))]; m = int(round((u[-1] - u[0]) / p)); pl = [u[0] + (u[-1] - u[0]) * i / max(m, 1) for i in range(m + 1)]; pos = lambda v: n * v + t * float(np.polyval(al, v))
        for sg, v0 in ((-1, u[0]), (1, u[-1])):
            for i in range(1, 14):
                v = v0 + sg * i * p; c = pos(v)
                if not shapely.contains_xy(Rp, *(c + n * sg * w * .4)): break
                e = preuve(c, t, n, L, w)
                if e is not None and e < .035: break
                pl.append(v)
        for v in pl:
            if np.abs(u - v).min() > p * .4: c = pos(v); aj.append((c[0], c[1], an, L, w, 0, 1.2))
        for i, r in zip(o, q): ote.append(k[g[i]]); aj.append((*(n * (r[:2] @ n) + t * (.5 * float(np.polyval(al, r[:2] @ n)) + .5 * (r[:2] @ t))), an, .5 * L + .5 * r[3], .5 * w + .5 * r[4], 0, r[6]))
    r = np.delete(rects, ote, 0); return (np.vstack([r, np.array(aj)]) if aj else r), len(aj) - len(ote)
def releve(I, J, zones=None):
    """zones : pour un essai, ne traite que les vignettes qui touchent ces boîtes et n'écrit rien"""
    t0 = time.time(); P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); R = P['R'].union(P.get('R_pont') or Polygon()); x0, z0 = X0 + I * C, Z0 + J * C; S = box(x0, z0, x0 + C, z0 + C); Rz = R.intersection(S.buffer(6)); f = f'{EQ}peinture/{I}_{J}.pkl'; os.makedirs(EQ + 'peinture', exist_ok=True); av = pickle.load(open(f, 'rb')) if os.path.exists(f) else {}
    if 'autos' in av: A = av['autos']
    else:
        import autos; A = []
        for bx in range(4):
            for bz in range(4):
                b = (x0 + bx * 128 - 4, z0 + bz * 128 - 4, x0 + bx * 128 + 132, z0 + bz * 128 + 132)
                if Rz.intersects(box(*b)): A += [a for a in autos.autos(*b, utile=lambda *q: Rz.intersects(box(*q))) if b[0] + 4 <= a[0] < b[2] - 4 and b[1] + 4 <= a[1] < b[3] - 4]
        print('  véhicules', len(A), round(time.time() - t0), 's', flush=True)
    pas = 64; mg = 6; rects, pol, sym, bord = [], [], [], []; vus = cach = 0.; Ax = Axes(P['voies']); G = np.zeros((C * 10, C * 10), np.uint8); shapely.prepare(Rz); fauxr = 0
    for bx in range(C // pas):
        for bz in range(C // pas):
            a, b = x0 + bx * pas - mg, z0 + bz * pas - mg; n = int(round((pas + 2 * mg) / PAS)); q = shapely.clip_by_rect(Rz, a, b, a + pas + 2 * mg, b + pas + 2 * mg)
            if q.is_empty or q.area < 4 or zones and not any(box(a + mg, b + mg, a + mg + pas, b + mg + pas).intersects(box(*y)) for y in zones): continue
            # seulement la boîte de la chaussée, calée sur la grille de 10 cm
            ta, tb = a, b; u0, v0, u1, v1 = q.bounds; a = ta + max(0, math.floor((u0 - 1.6 - ta) * 10)) / 10; b = tb + max(0, math.floor((v0 - 1.6 - tb) * 10)) / 10; nx = min(n - int(round((a - ta) / PAS)), 2 * math.ceil((u1 + 1.6 - a) * 10)); ny = min(n - int(round((b - tb) / PAS)), 2 * math.ceil((v1 + 1.6 - b) * 10))
            route = remplit(q.buffer(-.04), a, b, nx, ny); au = np.zeros((ny, nx), np.uint8)
            for x, z, l, w, th, c, g in A:
                if a - 8 < x < a + nx * PAS + 8 and b - 8 < z < b + ny * PAS + 8 and l * w > 2.6: cv2.fillConvexPoly(au, np.round(cv2.boxPoints((((x - a) / PAS, (z - b) / PAS), ((l + .5) / PAS, (w + .5) / PAS), math.degrees(th)))).astype(np.int32), 1)
            im = ortho5.vue(a, b, a + nx * PAS, b + ny * PAS, PAS, False); o = bloc(im, route, au, a, b); vus += float(route.sum())
            if o is None: cach += float(route.sum()); continue
            m, r, vis, omb = o; cach += float(((route > 0) & ~vis).sum()); g = np.where(vis, np.clip(r * 100, 1, 255), 0).astype(np.uint8)[::2, ::2]; gi, gj = int(round((a - x0) * 10)), int(round((b - z0) * 10)); i0, j0, i1, j1 = max(gi, bx * 640), max(gj, bz * 640), min(gi + g.shape[1], bx * 640 + 640), min(gj + g.shape[0], bz * 640 + 640); divers = []
            if i1 > i0 and j1 > j0: G[j0:j1, i0:i1] = g[j0 - gj:j1 - gj, i0 - gi:i1 - gi]
            dr = cv2.distanceTransform((route > 0).astype(np.uint8), cv2.DIST_L2, 5) * PAS
            for coul in (1, 2, 3):
                k = (m == coul).astype(np.uint8)
                if k.sum() < 8: continue
                if coul == 1: k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
                N, lab, st, ce = cv2.connectedComponentsWithStats(k, connectivity=8)
                for i in range(1, N):
                    X, Y, w, h, s = st[i]; cx, cz = a + (ce[i][0] + .5) * PAS, b + (ce[i][1] + .5) * PAS
                    if s < 9 or not (x0 + bx * pas <= cx < x0 + bx * pas + pas and z0 + bz * pas <= cz < z0 + bz * pas + pas): continue
                    d = np.pad((lab[Y:Y + h, X:X + w] == i).astype(np.uint8), 2); dt = cv2.distanceTransform(d, cv2.DIST_L2, 5); ep = float(dt.max()) * PAS
                    if ep > .43 or s * PAS * PAS > 14: continue                # toit de voiture, reflet, dalle claire
                    pts = np.argwhere(d)[:, ::-1].astype(np.float32); (rx, ry), (rw, rh), an = cv2.minAreaRect(pts); rw += 1; rh += 1
                    if rw < rh: rw, rh, an = rh, rw, an + 90
                    aire = s * PAS * PAS; lo, la = rw * PAS, rh * PAS; plein = s / (rw * rh); u = lab[Y:Y + h, X:X + w] == i; net = float(r[Y:Y + h, X:X + w][u].mean()); so = omb[Y:Y + h, X:X + w][u].mean() > .5; ox, oz = a + (X - 2) * PAS, b + (Y - 2) * PAS; t = Ax.dir(cx, cz); ob = 0. if t is None else abs((math.radians(an) - math.atan2(t[1], t[0]) + math.pi / 4) % (math.pi / 2) - math.pi / 4)   # écart à l'axe de la voie ou à sa perpendiculaire
                    if aire < .035 and lo < .4: continue
                    if coul == 1 and lo > .8 and (dr[Y:Y + h, X:X + w][u] < .42).mean() > .55:             # pierre claire de la bordure ou du caniveau… sauf la dernière bande d'un passage piéton (voir plus bas)
                        if 1.8 < lo < 6.5 and .36 < la < .8 and plein > .8: bord.append((ox + (rx + .5) * PAS, oz + (ry + .5) * PAS, math.radians(an), lo, aire / lo if plein < .9 else 2 * aire / (2 * lo), 0, net))
                        continue
                    if plein > .70 and la < .85 and (lo > 1.6 * la or aire > .05):
                        if so and ob > .21: fauxr += 1; continue               # reflet de fenêtre sur une rue à l'ombre
                        e = 2 * aire / max(2 * lo, 1e-6) if plein > .9 else aire / lo; rects.append((ox + (rx + .5) * PAS, oz + (ry + .5) * PAS, math.radians(an), lo, max(e, .06), coul - 1, net)); continue
                    if ep < .03: continue
                    divers.append((cx, cz, aire, so, coul, d, ox, oz, net, plein, lo, la, ob, float(dr[Y:Y + h, X:X + w][u].mean())))
            # symboles : amas de morceaux reconnus d'après l'atlas, dans l'axe de la voie
            pris, essais = [], []
            for cx, cz, aire, so, coul, *_ in sorted(divers, key=lambda q: -q[2]):
                if coul == 2 or aire < .09 or any(abs(cx - p[1]) < 1.7 and abs(cz - p[2]) < 1.7 for p in pris) or any((cx - p) ** 2 + (cz - q) ** 2 < .25 for p, q in essais): continue
                essais.append((cx, cz))
                t = Ax.dir(cx, cz)
                if t is None: continue
                z = symbole(r, vis, a, b, cx, cz, np.asarray(t))
                if z: pris.append(z)
            sym += [z for z in pris if not any((z[1] - y[1]) ** 2 + (z[2] - y[2]) ** 2 < 1.2 for y in sym)]
            for cx, cz, aire, so, coul, d, ox, oz, net, plein, lo, la, ob, drm in divers:
                dans = False
                for nom, x, z, t, l_, w_, v in pris:
                    e = np.array([cx - x, cz - z]); dans |= abs(e @ np.array(t)) < l_ / 2 + .25 and abs(e @ np.array([-t[1], t[0]])) < w_ / 2 + .25
                if dans or lo > 3 and drm < 1.3 or aire < .16 or aire < .32 and (net < 1.3 or plein < .5) or so and (ob > .17 or plein < .4 or net < 1.2): continue
                g = cv2.GaussianBlur(cv2.resize(d * 255, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR), (0, 0), 1.6); cs, hi = cv2.findContours((g > 118).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE); T = []
                for c in cs: q = cv2.approxPolyDP(c, 1.4, True)[:, 0]; T.append(q * PAS / 2 + [ox + PAS / 4, oz + PAS / 4])
                if hi is None: continue
                for j, c in enumerate(T):
                    if hi[0][j][3] < 0 and len(c) > 2: pol.append((c, [T[u] for u in range(len(T)) if hi[0][u][3] == j and len(T[u]) > 2 and Polygon(T[u]).area > .02], coul - 1, net))
    rects = np.array(rects, float).reshape(-1, 7)
    for q in bord:                                                          # bande au ras du trottoir : gardée si une voisine lui ressemble (même longueur, même largeur, parallèle, au pas d'un passage)
        t = np.array([math.cos(q[2]), math.sin(q[2])]); e = rects[:, :2] - q[:2]; al, la_ = np.abs(e @ t), np.abs(e @ np.array([-t[1], t[0]])); da = np.abs((rects[:, 2] - q[2] + math.pi / 2) % math.pi - math.pi / 2)
        if ((da < .12) & (al < .35 * q[3]) & (la_ > .6) & (la_ < 1.9) & (np.abs(rects[:, 3] / q[3] - 1) < .3) & (np.abs(rects[:, 4] / q[4] - 1) < .35) & (rects[:, 5] == 0)).any(): rects = np.vstack([rects, q])
    for nom, x, z, t, l_, w_, v in sym:                                      # les barres d'une lettre ne sont pas des lignes
        e = rects[:, :2] - [x, z]; rects = rects[~((np.abs(e @ np.array(t)) < l_ / 2) & (np.abs(e @ np.array([-t[1], t[0]])) < w_ / 2) & (rects[:, 3] < l_ + .3))]
    rects, nb = passages(rects, Rz, G, x0, z0); d = dict(r=rects, p=pol, s=sym, autos=A, cache=cach / max(vus, 1))
    if not zones: pickle.dump(d, open(f + '.tmp', 'wb'), protocol=5); os.replace(f + '.tmp', f)
    print(I, J, 'rectangles', len(rects), 'dont bandes rétablies', nb, 'symboles', dict(collections.Counter(q[0] for q in sym)), 'formes', len(pol), 'reflets écartés', fauxr, 'caché', round(d['cache'], 2), round(time.time() - t0), 's', flush=True)
    return d, S
def controle(d, S, f, b=None, ppm=10, photo=True):
    b = b or S.bounds; w, h = int((b[2] - b[0]) * ppm), int((b[3] - b[1]) * ppm); im = cv2.resize(ortho5.vue(*b, 1 / ppm, False), (w, h)); o = np.full_like(im, 78); C_ = [(235, 235, 235), (40, 190, 250), (230, 130, 40), (60, 60, 200)]
    for x, z, t, l, la, c, n in d['r']:
        if b[0] - 9 < x < b[2] + 9 and b[1] - 9 < z < b[3] + 9: cv2.fillConvexPoly(o, np.round(cv2.boxPoints((((x - b[0]) * ppm, (z - b[1]) * ppm), (l * ppm, la * ppm), math.degrees(t))) * 16).astype(np.int32), C_[int(c)], cv2.LINE_AA, 4)
    for c, tr, k, n in d['p']:
        if b[0] - 9 < c[0][0] < b[2] + 9 and b[1] - 9 < c[0][1] < b[3] + 9: cv2.fillPoly(o, [np.round((np.asarray(q) - b[:2]) * ppm * 16).astype(np.int32) for q in [c, *tr]], C_[k], cv2.LINE_AA, 4)
    for nom, x, z, t, l, la, v in d.get('s', []):
        if b[0] < x < b[2] and b[1] < z < b[3]: q = cv2.boxPoints((((x - b[0]) * ppm, (z - b[1]) * ppm), (l * ppm, la * ppm), math.degrees(math.atan2(t[1], t[0])))); cv2.polylines(o, [np.round(q).astype(np.int32)], True, (80, 255, 80), 1); cv2.putText(o, f'{nom} {v:.2f}', tuple(np.round(q[1]).astype(int).tolist()), 0, .35, (80, 255, 80), 1); cv2.line(o, (int((x - b[0]) * ppm), int((z - b[1]) * ppm)), (int((x - b[0] + t[0]) * ppm), int((z - b[1] + t[1]) * ppm)), (0, 255, 255), 1)
    cv2.imwrite(f, np.hstack([im, o]), [1, 90])
if __name__ == '__main__':
    for a in sys.argv[1:]:
        if a.startswith('--'): continue
        I, J = map(int, a.split('_')); d, S = releve(I, J)
        if '--image' in sys.argv: controle(d, S, f'/tmp/rues/peint_{I}_{J}.jpg', ppm=4)
