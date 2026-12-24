"""Bâtiments remarquables du reste de la ville : tours, équipements, gares, halles.
Tours et façades répétitives : redessinées au propre d'après la photo mesurée (`trame`) ; vues de loin : une seule image de colonne répétée."""
from outils import *
from plans import _tri


# ===================================================================== outils
def quads(m, P, U, img, mat, K=0, L=0, O=1, A=20., teinte=None, N=None):
    """quadrilatères (n,4,3) dans le sens direct vus de face, uv (n,4,2) en pixels de l'image img (nom) ; N = tirage de nuit par quadrilatère"""
    P = np.asarray(P, float).reshape(-1, 4, 3); U = np.broadcast_to(np.asarray(U, float), P.shape[:2] + (2,)); i = [[0, 1, 2], [0, 2, 3]]
    s = Soupe(P[:, i].reshape(-1, 3, 3), U[:, i].reshape(-1, 3, 2), m.ech[img] if isinstance(img, str) else img, A=A)
    if N is not None: s.N[:] = np.repeat(np.broadcast_to(N, len(P)), 2)
    return m.ajoute(s, mat, None, K, L, O, teinte)


def carrele(m, f, zone, lx, ly, u0, v0, noms, mat='rideau', w=0., K=0, L=1, graine=0, part=.35, O=0, ordre=None):
    """couvre une zone de la façade f avec des images de lx × ly mètres calées sur (u0, v0), coupées au contour ; un tirage de nuit par carreau (étages plus ou moins occupés)"""
    r = np.random.default_rng(graine + int(abs(f.az) * 7)); a, b, c, d = zone.bounds; i0, i1 = int(np.floor((a - u0) / lx + 1e-6)), int(np.ceil((c - u0) / lx - 1e-6)); j0, j1 = int(np.floor((b - v0) / ly + 1e-6)), int(np.ceil((d - v0) / ly - 1e-6)); G = {}
    from shapely import prepare; prepare(zone); etage = r.random(max(j1 - j0, 1))
    for j in range(j0, j1):
        for i in range(i0, i1):
            x, y = u0 + i * lx, v0 + j * ly; q = rect(x, y, x + lx, y + ly); k = (ordre(i, j) if ordre else int(r.integers(len(noms)))) % len(noms); n = 1 + int(126 * r.random()) + (128 if r.random() < part * (.35 + 1.3 * etage[j - j0]) else 0)
            if zone.contains(q): t = np.array([[[x, y], [x + lx, y], [x + lx, y + ly]], [[x, y], [x + lx, y + ly], [x, y + ly]]])
            elif zone.intersects(q):
                t = [_tri(p) for p in polys(zone.intersection(q)) if p.area > 1e-3]
                if not t: continue
                t = np.concatenate(t)
            else: continue
            h_, w_ = pixels(m.ech[noms[k]]).shape[:2]; U = np.stack([((t[..., 0] - x) / lx).clip(.002, .998) * w_, (1 - ((t[..., 1] - y) / ly).clip(.002, .998)) * h_], -1); G.setdefault(k, []).append((t, U, np.full(len(t), n)))
    for k, X in G.items():
        t, U, n = [np.concatenate(z) for z in zip(*X)]; q = Soupe(f.p3(t, np.full(t.shape[:2], float(w))), U, m.ech[noms[k]], A=20.); q.N[:] = n
        if (q.normales() @ f.n).sum() < 0: q.P = q.P[:, ::-1]; q.U = q.U[:, ::-1]
        m.ajoute(q, mat, None, K, L, O)


def tuile(m, nom, l, h, verre, fond=None, bandes=(), lignes_=(), meneaux=(.9, .055), couleur=(52, 56, 60), d=40, graine=0, stores=.2, teinte_store=(196, 196, 192), nuance=.12, ailes=None):
    """un étage de façade vitrée sur l mètres : verre nuancé d'un carreau à l'autre, bandes pleines [(v0, v1, rvb)], lignes horizontales [(v, épaisseur)], meneaux (pas, largeur), quelques stores"""
    if nom in m.ech: return nom
    H, W = int(round(h * d)), int(round(l * d)); r = np.random.default_rng(graine + 11); a = np.ones((H, W, 3)); n = max(1, int(round(l / meneaux[0]))) if meneaux else 1; X = [int(round(i * W / n)) for i in range(n + 1)]; c = np.array(verre[::-1], float)
    for i in range(n):
        a[:, X[i]:X[i + 1]] = c * (1 + nuance * r.normal(0, .6)) + r.normal(0, 3, 3) * nuance * 4
        if r.random() < stores: k = int(H * r.uniform(.15, .8)); z = np.ones((k, 1, 3)) * np.array(teinte_store[::-1], float) * r.uniform(.62, .85); z[::4] *= .86; a[:k, X[i]:X[i + 1]] = z
    a *= 1 + .10 * (np.linspace(1, -1, H)[:, None, None]); a += bruit_doux(H, W, 1.5, 6, 6, graine)
    m_ = np.array(couleur[::-1], float)
    if meneaux:
        g = max(1, int(round(meneaux[1] * d / 2)))
        for x in X: a[:, max(0, x - g):x + g] = m_ * 1.0
    for v0, v1, col in bandes: y0, y1 = int(round((h - v1) * d)), int(round((h - v0) * d)); b = np.ones((max(1, y1 - y0), W, 3)) * np.array(col[::-1], float); b += bruit_doux(b.shape[0], W, 3., 14, 5, graine + 3); b[:max(1, int(.03 * d))] *= 1.08; b[-max(1, int(.05 * d)):] *= .72; a[max(0, y0):y1] = b[-(y1 - max(0, y0)):]
    for v, e in lignes_: y = int(round((h - v) * d)); g = max(1, int(round(e * d / 2))); a[max(0, y - g):min(H, y + g)] = m_ * .8
    if ailes:                                                                                    # nervures claires : (pas, largeur, rvb), ombre portée à droite
        g = max(1, int(round(ailes[1] * d / 2)))
        for i in range(int(round(l / ailes[0])) + 1):
            x = int(round(i * ailes[0] * d)); a[:, max(0, x):min(W, x + 2 * g)] *= .72; a[:, max(0, x - g):min(W, x + g)] = np.array(ailes[2][::-1], float); a[:, max(0, x + g - max(1, g // 3)):min(W, x + g)] *= .86
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return nom


def mosaique(m, nom, etages, lx, nx, y0, y1, d, graine=4):
    """élévation nx tuiles de large, de y0 à y1, pour les vues lointaines"""
    r = np.random.default_rng(graine); W, H = max(4, int(round(lx * nx * d))), max(4, int(round((y1 - y0) * d))); a = np.zeros((H, W, 3), np.uint8)
    for v0, v1, ly, noms, part in etages:
        for j in range(int(np.ceil((v1 - v0) / ly - 1e-6))):
            for i in range(nx): t = pixels(m.ech[noms[r.integers(len(noms))]]); y = v0 + j * ly; h = min(ly, v1 - y); t = t[int(t.shape[0] * (1 - h / ly)):]; colle(a, t, i * lx * d, (y1 - y - h) * d, (i + 1) * lx * d, (y1 - y) * d)
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return nom


def mur_vitre(m, f, zone, lx, etages, x0=0., graine=0, mat='rideau', nx=3, w=0.):
    """façade vitrée à trois niveaux : tuiles d'un étage de près et à mi-distance, une seule grande image de loin. etages = [(v0, v1, hauteur de tuile, noms, part allumée)], hauteurs du jeu"""
    a, b, c, d = zone.bounds; E = [(max(v0, -1e3), v1, ly, n, p) for v0, v1, ly, n, p in etages]
    for v0, v1, ly, noms, part in E:
        z = zone.intersection(rect(a - 1, v0, c + 1, v1))
        if not z.is_empty and z.area > .05: carrele(m, f, z, lx, ly, x0, v0, noms, mat, w, 0, 1, graine, part)
    y0, y1 = min(e[0] for e in E), max(e[1] for e in E); g = 'loin_' + E[-1][3][0] + E[0][3][0] + f'_{y1 - y0:.0f}_{len(E)}'
    if g not in m.ech: mosaique(m, g, E, lx, nx, y0, y1, max(2.5, min(8., 1300 / (y1 - y0))), graine)
    carrele(m, f, zone.intersection(rect(a - 1, y0, c + 1, y1)), lx * nx, y1 - y0, x0, y0, [g], mat, w, 2, 2, graine); m.ajouts[-1].N[:] = 0


def remplace_murs(m, F):
    """ces façades de la maquette disparaissent à tous les niveaux"""
    k = np.concatenate([f.idx for f in F]) if F else np.zeros(0, int); m.s.K[k] = 9


def jusquau_sol(f, zone, marge=.4):
    """prolonge le bas d'une zone jusqu'au sol du jeu"""
    a, b, c, d = zone.bounds; y = min(sol_sous(f)[2] - marge, f.y0); return unary_union([zone, zone.intersection(rect(a, f.y0 - 1, c, f.y0 + .3)).buffer(0) if False else rect(a, y, c, f.y0 + .02)]) if y < f.y0 - .05 else zone


def cadre_uv(m, img, a=0., b=1., c=0., d=1.):
    """uv d'un quadrilatère bas-gauche, bas-droite, haut-droite, haut-gauche couvrant la part a..b, c..d (du bas) de l'image"""
    h, w = pixels(m.ech[img]).shape[:2]; return np.array([[a * w, (1 - c) * h], [b * w, (1 - c) * h], [b * w, (1 - d) * h], [a * w, (1 - d) * h]])


def colonnes_cylindre(c, r, a0, a1, n):
    """n travées planes entre les azimuts a0 > a1 (vues de dehors, de gauche à droite) -> origines (à y = 0), tangentes, normales, largeur"""
    a = np.radians(np.linspace(a0, a1, n + 1)); p = np.stack([c[0] + r * np.sin(a), 0 * a, c[1] - r * np.cos(a)], 1); d = p[1:] - p[:-1]; l = np.linalg.norm(d, axis=1); t = d / l[:, None]; return p[:-1], t, np.stack([-t[:, 2], 0 * l, t[:, 0]], 1), float(l[0])


def colonnes_mur(f, u0, u1, n):
    """n travées sur une façade plane"""
    u = np.linspace(u0, u1, n + 1)[:-1]; o = f.p3(np.stack([u, 0 * u], 1)); o = o * [1, 0, 1]; t = f.p3([1., 0.]) - f.p3([0., 0.]); return o, np.repeat(t[None], n, 0), np.repeat(np.asarray(f.n, float)[None], n, 0), (u1 - u0) / n


def pt(o, t, n, u, v, w): return o + t * np.asarray(u)[..., None] + UP * np.asarray(v)[..., None] + n * np.asarray(w)[..., None]


def trame(m, col, rangs, ouv, mur, vitres_, tableau, prof=.5, biais=(.12, .12, .12), mats=('enduit', 'verre'), saut=None, graine=0, K=0, L=0):
    """relief d'une façade répétitive. col = (origines, tangentes, normales, largeur) ; rangs = [(y0, y1, v0, v1)] cellule et baie ; ouv = (a, b) baie dans la travée ;
    mur = image d'une cellule entière ; vitres_ = images de vitrage tirées au sort ; tableau = image des côtés ; biais = côtés, appui, linteau. saut(i, j) vrai : mur plein"""
    O, T, N, l = col; r = np.random.default_rng(graine); R_ = np.asarray(rangs, float); I, J = np.meshgrid(np.arange(len(O)), np.arange(len(R_)), indexing='ij'); I, J = I.reshape(-1), J.reshape(-1)
    k = np.array([bool(saut and saut(i, j)) for i, j in zip(I, J)]); H, W = pixels(m.ech[mur]).shape[:2]
    def q(I, J, u0, v0, u1, v1, w=0.):
        o, t, n = O[I], T[I], N[I]; P = np.stack([pt(o, t, n, u, v, np.full(len(I), w)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], 1); y0, y1 = R_[J, 0], R_[J, 1]
        U = np.stack([np.stack([u / l * W, (1 - (v - y0) / (y1 - y0)) * H], -1) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], 1); return P, U
    un = lambda I, x: np.full(len(I), float(x)); S = []
    if k.any(): i, j = I[k], J[k]; S.append(q(i, j, un(i, 0), R_[j, 0], un(i, l), R_[j, 1]))
    I, J = I[~k], J[~k]; a, b = un(I, ouv[0]), un(I, ouv[1]); y0, y1, v0, v1 = R_[J].T; z, e = un(I, 0), un(I, l)
    S += [q(I, J, z, y0, a, y1), q(I, J, b, y0, e, y1), q(I, J, a, y0, b, v0), q(I, J, a, v1, b, y1)]
    quads(m, np.concatenate([s[0] for s in S]), np.concatenate([s[1] for s in S]), mur, mats[0], K, L)
    c, s, h = biais; o, t, n = O[I], T[I], N[I]; A = [(a, v0), (b, v0), (b, v1), (a, v1)]; B = [(a + c, v0 + s), (b - c, v0 + s), (b - c, v1 - h), (a + c, v1 - h)]; F_ = [pt(o, t, n, u, v, z) for u, v in A]; G = [pt(o, t, n, u, v, z - prof) for u, v in B]; h_, w_ = pixels(m.ech[tableau]).shape[:2]
    for i in range(4): j = (i + 1) % 4; quads(m, np.stack([F_[i], F_[j], G[j], G[i]], 1), np.array([[3, h_ - 3], [w_ - 3, h_ - 3], [w_ - 3, 3], [3, 3]]), tableau, mats[0], K, L)
    v = r.integers(0, len(vitres_), len(I)); P = np.stack(G, 1)
    for i, nom in enumerate(vitres_):
        if (v == i).any(): quads(m, P[v == i], cadre_uv(m, nom, .01, .99, .01, .99), nom, mats[1], K, L, 0)


def bruit_doux(h, w, force, tx, ty=None, graine=1): r = np.random.default_rng(graine); a = cv2.GaussianBlur(r.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=tx, sigmaY=ty or tx); return (a / max(a.std(), 1e-6) * force)[..., None]


def vitre_bureau(m, nom, l, h, cadre=(58, 54, 50), store=0., pan=1, e=.05, traverse=0., d=56, graine=0, verre=(44, 52, 58), teinte_store=(206, 204, 198)):
    """vitrage de bureau : profilés, store baissé d'une part `store`, reflet doux ; RVB"""
    if nom in m.ech: return nom
    H, W = int(h * d), int(l * d); r = np.random.default_rng(graine + 7); y = np.linspace(0, 1, H)[:, None, None]; a = np.ones((H, W, 3)) * (np.array(verre[::-1], float) * (1.25 - .5 * y)); a += bruit_doux(H, W, 3., 9, 14, graine)
    if store:
        n = int(H * store); b = np.array(teinte_store[::-1], float) * (.80 + .2 * r.random()); z = np.ones((n, W, 3)) * b; z[np.arange(n) % 5 == 0] *= .82; a[:n] = z; a[n:n + 5] *= .55
    c = tuple(float(x) for x in cadre[::-1]); g = max(2, int(e * d))
    for i in range(pan + 1): x = int(i * (W - g) / pan); a[:, x:x + g] = c
    for yy in (0, H - g, *([int(H * (1 - traverse))] if traverse else [])): a[yy:yy + g] = c
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return nom


def panneau(m, nom, l, h, rvb, d=48, joints=((0., 1.), (0., 1.)), force=5., e=.014, coulures=.10, graine=3):
    """panneau de façade : teinte, grain, joints (parts de largeur, parts de hauteur depuis le bas), coulures sous les joints horizontaux"""
    H, W = int(h * d), int(l * d); a = np.ones((H, W, 3)) * np.array(rvb[::-1], float); a += bruit_doux(H, W, force * .6, 1., graine=graine) + bruit_doux(H, W, force, W / 5, H / 3, graine + 1); y = np.linspace(0, 1, H)[:, None]; a *= 1 - (coulures * bruit_doux(H, W, .5, 2.2, H / 4, graine + 2)[..., 0] * (1 - y))[..., None]
    g = max(1, int(round(e * d)))
    for u in joints[0]: x = int(np.clip(u * W, g, W - g)); a[:, x - g:x + g] *= .62
    for v in joints[1]: yy = int(np.clip((1 - v) * H, g, H - g)); a[yy - g:yy + g] *= .62; a[yy + g:yy + 2 * g + 1] *= 1.06
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return nom


def colle(a, b, x0, y0, x1, y1):
    """pose l'image b dans le rectangle de a (pixels)"""
    x0, y0, x1, y1 = [int(round(v)) for v in (x0, y0, x1, y1)]; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, a.shape[1]), min(y1, a.shape[0])
    if x1 - x0 > 0 and y1 - y0 > 0: a[y0:y1, x0:x1] = cv2.resize(b, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)


def image_colonne(m, nom, l, y0, y1, rangs, ouv, mur, vitres_, prof, n=4, d=16, graine=5):
    """élévation de n travées, pour les vues moyenne et lointaine ; y0..y1 en mètres"""
    H, W = int((y1 - y0) * d), int(l * n * d); a = np.zeros((H, W, 3), np.uint8); a[:] = pixels(m.ech[mur]).reshape(-1, 3).mean(0); r = np.random.default_rng(graine); Y = lambda v: (y1 - v) * d
    for i in range(n):
        for c0, c1, v0, v1 in rangs:
            colle(a, pixels(m.ech[mur]), i * l * d, Y(c1), (i + 1) * l * d, Y(c0)); x0, x1 = (i * l + ouv[0]) * d, (i * l + ouv[1]) * d; s = prof * .35 * d
            a[int(Y(v1)):int(Y(v0)), int(x0):int(x1)] = (a[int(Y(v1)):int(Y(v0)), int(x0):int(x1)] * .55).astype(np.uint8); colle(a, pixels(m.ech[vitres_[r.integers(len(vitres_))]]), x0 + s * .4, Y(v1) + s, x1 - s * .4, Y(v0))
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return nom


# ===================================================================== tour Part-Dieu, « le Crayon » (1977)
RANGS_CRAYON = [(136.58, 134.98), (134.18, 132.58), (131.62, 129.82), (129.06, 127.42), (126.46, 124.7), (123.9, 122.06), (121.14, 119.5), (117.42, 113.46), (111.06, 108.86), (107.3, 104.14), (103.34, 100.9), (100.1, 97.82), (96.86, 94.58), (93.78, 91.46), (90.54, 88.22), (87.3, 84.26), (83.38, 81.02), (80.06, 77.98), (76.98, 74.7), (73.78, 71.46), (70.7, 68.18), (67.38, 64.22),
                (63.46, 61.14), (60.18, 57.94), (57.14, 54.7), (53.86, 51.38), (50.7, 48.3), (47.38, 44.34), (43.42, 41.06), (40.14, 37.86), (36.9, 34.62), (33.82, 31.34), (30.74, 28.3), (27.5, 24.5), (23.58, 21.22), (20.34, 18.22)]


def tour_part_dieu(m):
    """fût refait au propre : 57 travées de 2,40 m, 36 rangs relevés sur la photo dépliée, fente au sud-ouest, socle à piliers, pyramide nervurée ; aucune enseigne"""
    m.dens_mur = 60; m.dens_toit = 14; m.taille = 4096; m.err = (.012, .012); m.nuit = dict(bas=(1.0, .70, .42), haut=(1.0, .74, .5), force=.9)
    C = (1679.45, -401.40); R0 = 22.33; s = m.s; tour_ = s.fid < 100000; n = s.normales(); y = s.P[..., 1]
    m.retire(tour_ & (np.abs(n[:, 1]) < .3) & (y.max(1) < 141.1)); pyr = tour_ & (y.max(1) > 144) & (n[:, 1] > .3); m.retire(pyr)
    beton = (158, 116, 92); panneau(m, 'cellule', 2.4, 3.3, beton, 48, ((0., 1.), (.5,)), 4.); panneau(m, 'lisse', 2.4, 3.6, (164, 122, 97), 40, ((0., .5, 1.), (0., 1.)), 4.); panneau(m, 'tableau', .6, .6, (140, 102, 80), 40, ((), ()), 4.)
    V = [vitre_bureau(m, f'v{i}', 1.5, 2.2, (70, 56, 46), st, 2, graine=i) for i, st in enumerate((0, 0, .22, .4, .62, .1, .85, 0))]
    b = [(a + c) / 2 for a, c in zip([137.0] + [q[1] for q in RANGS_CRAYON[:-1]], [q[0] for q in RANGS_CRAYON])]; b[0] = 137.0; bas = b[1:] + [17.6]; rangs = [(bas[i], b[i], q[1] - .12, q[0] + .10) for i, q in enumerate(RANGS_CRAYON)]
    col = colonnes_cylindre(C, R0, 215.8 + 360, 224.4, 57); l = col[3]; ouv = (.40, l - .40); trame(m, col, rangs, ouv, 'cellule', V, 'tableau', .55, (.16, .22, .06))
    # vues moyenne et lointaine
    O, T, N, _ = col; image_colonne(m, 'colonne', l, 17.6, 137., rangs, ouv, 'cellule', V, .55, 4, 16); i = np.arange(57)
    q = lambda y0, y1, w=0.: np.stack([pt(O, T, N, np.full(57, u), np.full(57, v), np.full(57, w)) for u, v in ((0, y0), (l, y0), (l, y1), (0, y1))], 1)
    U = np.stack([cadre_uv(m, 'colonne', j / 4, (j + 1) / 4) for j in range(4)]); quads(m, q(17.6, 137.), U[i % 4], 'colonne', 'rideau', K=1, L=2)
    # bandeaux pleins du haut et du socle
    for y0, y1 in ((137., 141.), (14., 17.6)): quads(m, q(y0, y1), cadre_uv(m, 'lisse'), 'lisse', 'enduit', K=0, L=2)
    ci = lambda r, yy, a0, a1, k: np.stack([C[0] + r * np.sin(np.radians(np.linspace(a0, a1, k + 1))), np.full(k + 1, yy), C[1] - r * np.cos(np.radians(np.linspace(a0, a1, k + 1)))], 1)
    # socle : 35 piliers, panneaux de métal en retrait, appliques
    n_ = 35; Os, Ts, Ns, ls = colonnes_cylindre(C, R0, 215.8 + 360, 224.4, n_); un = np.ones(n_); p = .44; d = 1.05; panneau(m, 'metal', 3.1, 14.6, (92, 98, 106), 24, ((0., .5, 1.), (0., .22, .44, .66, .88)), 3.); panneau(m, 'pilier', .9, 14.6, beton, 30, ((), (.25, .5, .75)), 4.)
    Z = lambda u0, v0, u1, v1, w0, w1=None: np.stack([pt(Os, Ts, Ns, un * u, un * v, un * w) for u, v, w in ((u0, v0, w0), (u1, v0, w0 if w1 is None else w1), (u1, v1, w0 if w1 is None else w1), (u0, v1, w0))], 1)
    for a, c, w0, w1, im, mt in ((0, p, 0, None, 'pilier', 'enduit'), (ls - p, ls, 0, None, 'pilier', 'enduit'), (p, p, 0, -d, 'pilier', 'enduit'), (ls - p, ls - p, -d, 0, 'pilier', 'enduit'), (p, ls - p, -d, None, 'metal', 'fer')): quads(m, Z(a, -1.2, c, 14., w0, w1), cadre_uv(m, im), im, mt, K=0, L=2)
    quads(m, np.stack([pt(Os, Ts, Ns, un * u, un * 14., un * w) for u, w in ((p, -d), (ls - p, -d), (ls - p, 0), (p, 0))], 1), cadre_uv(m, 'tableau', .1, .9, .1, .9), 'tableau', 'enduit', L=1); m.uni('lampe', (240, 236, 224), 2)
    quads(m, Z(ls / 2 - .22, 11.2, ls / 2 + .22, 12.4, -d + .12), cadre_uv(m, 'lampe', .2, .8, .2, .8), 'lampe', 'lumiere', L=1, O=0)
    # fente verticale
    F_ = [(215.8, R0), (216.1, 18.3), (218.1, 18.2), (218.0, 19.4), (222.3, 21.2), (224.4, R0)][::-1]; F_ = [np.array([C[0] + r * np.sin(np.radians(a)), 0, C[1] - r * np.cos(np.radians(a))]) for a, r in F_]; Y = np.arange(-1.2, 141.1, 3.555); P = []; Uf = []
    for a, c in zip(F_[:-1], F_[1:]):
        for v0, v1 in zip(Y[:-1], Y[1:]): P.append([a + UP * v0, c + UP * v0, c + UP * v1, a + UP * v1]); k = min(1., np.linalg.norm(c - a) / 2.4); Uf.append(cadre_uv(m, 'lisse', 0, k))
    quads(m, P, Uf, 'lisse', 'enduit', K=0, L=2)
    # pyramide : bacs de métal nervurés
    h, w = 760, 512; a = np.ones((h, w, 3)) * np.array((168, 166, 162.)); a += bruit_doux(h, w, 5, 40, 60); a[np.arange(h) % 9 < 2] *= .62; a[np.arange(h) % 9 == 3] *= 1.12; a[:, np.arange(w) % 34 < 2] *= .8; m.ech['nervures'] = enregistre(f'{m.cle}:nervures', a.clip(0, 255).astype(np.uint8)); som = np.array([C[0], 163.9, C[1]])
    B = [np.array([C[0] + 20.6 * np.sin(np.radians(z)), 143.75, C[1] - 20.6 * np.cos(np.radians(z))]) for z in (80, 351, 261, 172)]
    for i in range(4): g = Soupe([[B[i], B[(i + 1) % 4], som]], [[[4, h - 4], [w - 4, h - 4], [w / 2, 4]]], m.ech['nervures'], A=10.); m.ajoute(g, 'metal_toit', K=0, L=2)
    ar = joint([tube([b_, som], .16, 5) for b_ in B]); m.uni('fer', (120, 122, 124), 3); m.ajoute(ar, 'fer', 'fer', L=0)
    m.uni('feu', (255, 60, 40), 0); m.ajoute(tour([(.3, 0), (.3, .5), (0, .7)], 8).bouge(t=tuple(som)), 'lumiere', 'feu', L=2)


# ===================================================================== tour Incity (2015)
def tour_incity(m):
    """verre à lignes horizontales tous les 1,94 m, façade nord rayée de brise-soleil blancs, socle et couronne à meneaux seuls, mât"""
    m.dens_mur = 44; m.taille = 2048; m.nuit = dict(bas=(.8, .9, 1.0), haut=(.8, .9, 1.0), force=.35); C = (62, 80, 98)
    V = [tuile(m, f'v{i}', 8.1, 3.87, C, lignes_=((0., .10), (1.94, .06)), graine=i, stores=(0, .07, .14)[i]) for i in range(3)]
    B = [tuile(m, f'b{i}', 8.1, 3.87, C, bandes=((0., 1.93, (214, 210, 196)),), lignes_=((1.93, .05),), graine=i + 5, stores=.06 * i) for i in range(3)]
    H = [tuile(m, f'h{i}', 8.1, 11.58, (70, 88, 104), graine=i + 9, stores=0) for i in range(2)]
    F = [f for f in m.F if f.y1 - f.y0 > 20 and m.s.fid[f.idx[0]] < 100000 and f.n[1] ** 2 < .05]
    for f in F:
        z = jusquau_sol(f, f.union); nord = abs((f.az + 180) % 360 - 180) < 40; b, h = f.y0 + 7.72, f.y0 + 147.; T = B if nord else V; x = 0. if f.L > 8 else -(f.idx[0] % 7) * .9; T = T if f.L > 8 else T[:1]
        mur_vitre(m, f, z, 8.1, [(b - 11.58, b, 11.58, H, .8), (b, h, 3.87, T, .42), (h, h + 30.88, 7.72, H, 0.)], x, int(f.az))
    remplace_murs(m, F); m._F = None; autres_modernes(m)


def teintes(f, px=.2):
    """(part vitrée, teinte du mur, teinte du verre) lues sur la photo ; RVB"""
    a, M = f.photo(px); q = a[M > 0].astype(float)
    if len(q) < 20: return 0., np.array((190, 186, 178.)), np.array((60, 70, 80.))
    l = q @ (.11, .59, .3); v = (l < 88) | ((q[:, 0] - q[:, 2] > 14) & (l < 165)); mur = np.median(q[~v], 0)[::-1] if (~v).sum() > 20 else np.array((150, 150, 150.)); ver = np.median(q[v], 0)[::-1] if v.sum() > 20 else np.array((60, 70, 80.)); return float(v.mean()), mur, ver


def periode(x, d, lo, hi):
    """pas dominant d'un profil (mètres) par autocorrélation, et sa netteté 0..1"""
    x = x - cv2.GaussianBlur(x.astype(np.float32).reshape(-1, 1), (0, 0), hi / d * .6).reshape(-1); n = len(x)
    if n < 2.2 * lo / d or x.std() < 1.2: return 0., 0.
    f = np.correlate(x, x, 'full')[n - 1:]; f = f / (f[0] + 1e-9) * n / np.maximum(n - np.arange(n), 1); a, b = int(lo / d), min(int(hi / d), n * 2 // 3)
    if b - a < 4: return 0., 0.
    k = a + int(f[a:b].argmax()); return k * d, float(f[k])


def mesuree(m, f):
    """façade moderne trop floue sur la photo : étages, travées, bandes vitrées et teintes mesurés sur elle, puis redessinés au net ; chaque étage garde sa vraie teinte moyenne. Sans motif régulier mesurable, la photo reste."""
    px = .1; a, M = f.photo(px); k = M > 0
    if k.mean() < .35 or min(a.shape[:2]) < 25: return
    g = a.astype(np.float32).mean(2); g[~k] = np.median(g[k]); lig, col = np.median(g, 1), np.median(g, 0); e, qe = periode(lig, px, 2.5, 5.); t, qt = periode(col, px, .9, 6.)
    if qe < .3: return
    H = len(lig); n = int(np.ceil((f.y1 - f.y0) / e)) + 1; ph = np.arange(H) * px % e; pas = int(round(e / px)); prof = np.array([np.median(lig[(ph / px).astype(int) == i]) if ((ph / px).astype(int) == i).any() else np.median(lig) for i in range(pas)]); prof = cv2.GaussianBlur(np.r_[prof, prof, prof].astype(np.float32).reshape(-1, 1), (0, 0), .8).reshape(-1)[pas:2 * pas]
    seuil = (np.percentile(prof, 85) + np.percentile(prof, 15)) / 2; som = prof < seuil; r0 = int(np.argmin(prof)); a0 = r0
    while som[(a0 - 1) % pas] and r0 - a0 < pas - 2: a0 -= 1
    b0 = r0
    while som[(b0 + 1) % pas] and b0 - a0 < pas - 2: b0 += 1
    h = float(np.clip((b0 - a0 + 1) * px, .9, e - .35)); haut = (a0 % pas) * px                                                            # bande sombre : hauteur, et distance du haut de la façade au premier haut de bande
    ls = np.concatenate([a[i][k[i]] for i in range(H) if som[int(ph[i] / px) % pas]] or [a[k]]); lc = np.concatenate([a[i][k[i]] for i in range(H) if not som[int(ph[i] / px) % pas]] or [a[k]]); verre = np.clip(np.median(ls, 0)[::-1] * .72, 24, 130); mur = np.median(lc, 0)[::-1]; mur = np.array(releve(mur, 184)); q = lambda c: tuple(int(round(v / 10) * 10) for v in c); verre, mur = q(verre), q(mur)
    tr = t if qt > .3 else 1.35; lx = tr * max(2, int(round(6.5 / tr))); v1 = f.y1 - haut; bas = e - h; c = f'{e:.1f}_{h:.1f}_{tr:.1f}_{mur[0]}{mur[1]}{mur[2]}_{verre[0]}{verre[2]}'; plein = qt > .3 and tr > 1.7
    T = [tuile(m, f'g{i}_{c}', lx, e, verre, bandes=((0., bas, mur),), meneaux=(tr / (2 if tr > 2.2 else 1), .07), couleur=(70, 72, 74), graine=i, stores=.04 * i, ailes=(tr, min(.42 * tr, 1.1), mur) if plein else None) for i in range(3)]
    z = f.union; y0 = v1 - e * n; carrele(m, f, z, lx, e, 0., y0, T, 'rideau', 0., 0, 2, f.idx[0], .35); m.s.K[f.idx] = 9


def releve(c, but=186, mini=120):
    """teinte de mur ramenée à une lumière neutre (la photo était à l'ombre ou au soleil)"""
    c = np.asarray(c, float); g = c @ (.3, .59, .11); k = np.clip(but / max(g, 40), .8, 1.5) if g > 70 else 1.25; return tuple(np.clip(g + (c - g) * .85, 0, 255) * k * (1 if g > mini else .95))


def autres_modernes(m, exclus=(), aire=8., etage=3.6, rdc=4.2, bandeau_=None, mur=None, verre=None, vitrine=True, F=None):
    """le reste d'un ensemble moderne : bardage, bandeaux vitrés ou mur-rideau d'après la photo, rez-de-chaussée vitré ; net, sans enseigne ni passant"""
    ex = {id(f) for f in exclus}; L = [f for f in (F if F is not None else m.F) if id(f) not in ex and f.aire > aire and f.L > .6 and f.n[1] ** 2 < .05]
    if vitrine and 'vitrine0' not in m.ech: [tuile(m, f'vitrine{i}', 6., rdc, (40, 44, 48), lignes_=((.35, .12), (rdc - .7, .16)), bandes=((rdc - .62, rdc, (74, 76, 78)),), meneaux=(1.5, .07), couleur=(46, 46, 48), graine=i + 20, stores=0) for i in range(2)]
    for f in L:
        v, cm, cv_ = teintes(f); cm = np.array(mur if mur is not None else releve(cm)); cv_ = np.array(verre if verre is not None else np.clip(cv_ * .62, 26, 110)); q = lambda c: tuple(int(round(x / 12) * 12) for x in c); cm, cv_ = q(cm), q(cv_); b = sol_sous(f); sol = b[3]; H = f.y1 - f.y0; pied = f.y0 < sol + 1.6
        z = jusquau_sol(f, f.union) if pied else f.union; y = f.y0
        if pied and vitrine and H > rdc + 1.5 and f.L > 3.5 and v > .12:
            y = max(f.y0, sol) + rdc; carrele(m, f, z.intersection(rect(-1, -99, f.L + 1, y)), 6., rdc, .4, y - rdc, ['vitrine0', 'vitrine1'], 'verre', 0., 0, 2, f.idx[0], .6)
        g = z.intersection(rect(-1, y, f.L + 1, 999)) if y > f.y0 else z
        if g.is_empty: continue
        n = max(1, int(round((f.y1 - y) / etage))); e = (f.y1 - y) / n if H > 2.6 else H; k = f'{cm[0]}_{cm[1]}_{cm[2]}_{e:.1f}'
        if v > .58: T = [tuile(m, f'r{i}_{cv_[0]}_{cv_[1]}_{cv_[2]}_{e:.1f}', 6., e, cv_, lignes_=((0., .10), (.9, .05)), meneaux=(1.5, .06), graine=i, stores=.06 * i) for i in range(2)]; mat = 'rideau'
        elif v > .14 and e > 2.6: h = np.clip(v * e * 1.15, 1.1, 2.3); T = [tuile(m, f'n{i}_{k}_{h:.1f}', 6., e, cv_, bandes=((0., .95, cm), (.95 + h, e, cm)), meneaux=(1.5, .07), graine=i, stores=.12 * i) for i in range(2)]; mat = 'rideau'
        else: T = [panneau(m, f'p_{k}', 6., max(e, .5), cm, 40, ((0., .25, .5, .75, 1.), (0., 1.)), 4.)]; mat = 'enduit'
        carrele(m, f, g, 6., max(e, .5), .4, y, T, mat, 0., 0, 2, f.idx[0], .35, O=1 if mat == 'enduit' else 0)
    remplace_murs(m, L)


# ===================================================================== tour Oxygène (2010) et son centre commercial
def tour_oxygene(m):
    """tour à nervures blanches tous les 2,40 m, allèges grises, verre indigo ; socle bardé de grès clair, boîte de verre vert"""
    m.dens_mur = 44; m.taille = 2048; m.nuit = dict(bas=(.9, .92, 1.0), haut=(.8, .88, 1.0), force=.45); C = (52, 58, 88)
    V = [tuile(m, f'v{i}', 7.2, 5.15, C, bandes=((0., .22, (120, 126, 126)), (.30, 1.2, (150, 156, 156)), (1.28, 1.72, (128, 134, 134))), meneaux=(.6, .035), couleur=(70, 74, 92), graine=i, stores=(0, .05, .1)[i], ailes=(2.4, .30, (210, 218, 216))) for i in range(3)]
    G = [f for f in m.F if m.s.fid[f.idx[0]] < 100000 and f.n[1] ** 2 < .05]; F = [f for f in G if f.y1 > 60 and f.y1 - f.y0 > 12]
    for f in F: y = f.y0 + 3.5 - 5.15 if f.y0 < 5 else .7 + 3.5 + np.floor((f.y0 - 4.2) / 5.15) * 5.15; n = int(np.ceil((f.y1 - y) / 5.15)); mur_vitre(m, f, jusquau_sol(f, f.union) if f.y0 < 5 else f.union, 7.2, [(y, y + n * 5.15, 5.15, V if f.L > 6 else V[:1], .42)], 0. if f.L > 6 else -(f.idx[0] % 3) * 2.4, int(f.az))
    P = [f for f in G if f.y1 < 60 and f.aire > 700]; panneau(m, 'bardage', 6., 4.2, (190, 184, 172), 40, ((0., .25, .5, .75, 1.), (0., 1.)), 4.)
    for f in P: carrele(m, f, jusquau_sol(f, f.union), 6., 4.2, 0., f.y0, ['bardage'], 'enduit', K=0, L=2, O=1)
    remplace_murs(m, F + P); m._F = None; autres_modernes(m, etage=4.2)


def murs_trames(m, F, l, h, v0, ouv, vh, mur, vitres_, tableau, prof=.14, biais=(.03, .03, .03), n4=4, d=14, mats=('enduit', 'verre')):
    """façades planes à fenêtres régulières : travées de l mètres, étages de h mètres à partir de v0 (au-dessus du pied de la façade) ; ouv = (a, b) et vh = (bas, haut) de la baie dans sa cellule ; relief de près, une image répétée au-delà"""
    for f in F:
        n = max(1, int(round(f.L / l))); col = colonnes_mur(f, 0, f.L, n); k = col[3] / l; y0 = f.y0 + v0; e = int((f.y1 - y0 + .05) / h); rangs = [(y0 + j * h, y0 + (j + 1) * h, y0 + j * h + vh[0], y0 + j * h + vh[1]) for j in range(e)]; o = (ouv[0] * k, ouv[1] * k)
        g = [(a, b, c, min(b_, f.y1 - .3)) for a, b, c, b_ in rangs]; trame(m, col, g, o, mur, vitres_, tableau, prof, biais, mats, graine=int(f.az)); y1 = y0 + e * h; nom = f'col{e}_{l}'
        if nom not in m.ech: image_colonne(m, nom, l, 0, e * h, [(j * h, (j + 1) * h, j * h + vh[0], j * h + vh[1]) for j in range(e)], ouv, mur, vitres_, prof, n4, d)
        O, T, N, lw = col; i = np.arange(n); z = lambda u, v: pt(O, T, N, np.full(n, u), np.full(n, v), np.zeros(n)); U = np.stack([cadre_uv(m, nom, j / n4, (j + 1) / n4) for j in range(n4)]); quads(m, np.stack([z(0, y0), z(lw, y0), z(lw, y1), z(0, y1)], 1), U[i % n4], nom, 'rideau', K=1, L=2)
        for a, b in ((f.y0, y0), (y1, f.y1)):
            if b - a > .05: carrele(m, f, f.union.intersection(rect(-1, a, f.L + 1, b)), l * 4, h, 0, a, [mur], mats[0], K=0, L=2, O=1)
    remplace_murs(m, F); m._F = None


# ===================================================================== tours de la Villette et de la rue Servient
def tour_villette(m):
    """prisme de verre bleu, carreaux de 0,85 × 1,80 m ; l'enseigne du sommet disparaît avec la photo"""
    m.dens_mur = 44; m.taille = 2048; m.nuit = dict(bas=(.9, .92, 1.0), haut=(.8, .88, 1.0), force=.35); V = [tuile(m, f'v{i}', 6.8, 3.6, (56, 76, 102), lignes_=((0., .09), (1.8, .05)), meneaux=(.85, .05), couleur=(36, 42, 52), graine=i, stores=(0, .05, .1)[i], nuance=.2) for i in range(3)]
    F = [f for f in m.F if f.y1 - f.y0 > 30 and f.n[1] ** 2 < .05]
    for f in F: y = f.y0 + (f.y1 - f.y0) % 3.6 - 3.6; mur_vitre(m, f, jusquau_sol(f, f.union), 6.8, [(y - 3.6, f.y1, 3.6, V if f.L > 5 else V[:1], .42)], 0. if f.L > 5 else -(f.idx[0] % 7) * .85, int(f.az))
    remplace_murs(m, F); m._F = None; autres_modernes(m)


def tour_servient(m):
    """tour de 1977 : panneaux brun-gris, fenêtres de 1,35 m tous les 2,25 m, socle bas en béton"""
    m.dens_mur = 50; m.taille = 2048; m.nuit = dict(bas=(1.0, .76, .5), haut=(1.0, .8, .6), force=.5); c = (128, 119, 109); panneau(m, 'cellule', 2.25, 3.8, c, 48, ((0., .2, .8, 1.), (0., .47)), 4.); panneau(m, 'tableau', .3, .3, (96, 90, 84), 30, ((), ()), 3.)
    V = [vitre_bureau(m, f'w{i}', 1.35, 1.82, (74, 70, 66), st, 1, graine=i) for i, st in enumerate((0, 0, .3, .55, 0, .9))]; F = [f for f in m.F if f.y1 - f.y0 > 30 and f.aire > 900]
    murs_trames(m, F, 2.25, 3.8, .6, (.45, 1.80), (1.9, 3.72), 'cellule', V, 'tableau'); autres_modernes(m)


def lettres(m, f, u, v, h, texte, rvb=(236, 236, 232), droite=False, gras=1.6, w=.06, mat='enduit', K=0, L=1, N=0):
    """texte en lettres simples posé sur une façade (nom du lieu, jamais un logo) : h = hauteur des capitales, (u, v) = coin bas gauche (ou bas droit)"""
    from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties; from shapely.geometry.polygon import orient
    p = TextPath((0, 0), texte, size=h / .72, prop=FontProperties(family='DejaVu Sans', weight='bold')); P = [Polygon(q) for q in p.to_polygons() if len(q) > 3]; P = [q.buffer(0) for q in P]; z = P[0]
    for q in P[1:]: z = z.symmetric_difference(q)
    a, b, c, d = z.bounds; z = affinity.translate(z, (u - c) if droite else (u - a), v); nom = m.uni('lettres%02x%02x%02x' % rvb, rvb, 1); S = []
    for q in polys(z.simplify(h * .012)):
        t = _tri(q); g = Soupe(f.p3(t, np.full(t.shape[:2], w)), A=20.)
        if len(g) and (g.normales() @ f.n).sum() < 0: g.P = g.P[:, ::-1]
        S.append(g)
    s = m.mappe(joint(S), nom); s.N[:] = N; return m.ajoute(s, mat, None, K, L, 0)


# ===================================================================== bibliothèque de la Part-Dieu (1972)
def bibliotheque(m):
    """silo de dix-sept niveaux : carreaux sombres, fentes vitrées tous les 1,45 m, poutre de béton sur piliers en V ; bâtiment bas à bandeaux blancs"""
    m.dens_mur = 40; m.taille = 4096; m.cible = 200; m.nuit = dict(bas=(1.0, .76, .5), haut=(.9, .85, .8), force=.7); G = m.F; T = [f for f in G if f.y1 > 40 and f.aire > 300]
    d = 56; H, W = int(3.25 * d), int(5.8 * d); a = np.ones((H, W, 3)) * np.array((84, 78, 74.)); r = np.random.default_rng(3); y, x = np.arange(H), np.arange(W); g = max(1, d // 40)          # écailles de 45 × 15 cm
    k = np.kron(r.normal(1, .06, (H // (d * 15 // 100) + 1, W // (d * 45 // 100) + 1)), np.ones((d * 15 // 100, d * 45 // 100)))[:H, :W]; a *= k[..., None]; a[y % (d * 15 // 100) < g] *= .72; a[(y % (d * 15 // 100) == g)] *= 1.18; a[:, x % (d * 45 // 100) < g] *= .84; a += bruit_doux(H, W, 2.5, 60, 60); a[:, x % int(2.9 * d) < g] = (150, 150, 150)
    m.ech['ecailles'] = enregistre(f'{m.cle}:ecailles', a.clip(0, 255).astype(np.uint8)); b = np.zeros((int(3.25 * d), int(.3 * d), 3), np.uint8); b[:] = (74, 60, 48); b[: int(.55 * d)] = (222, 220, 214); b[int(.55 * d):int(.62 * d)] = (30, 28, 26); b[:, :3] = (52, 48, 46); b[:, -3:] = (52, 48, 46); m.ech['fente'] = enregistre(f'{m.cle}:fente', b)
    c = a.copy(); [colle(c, b, (i + .5) * 1.45 * d - .15 * d, 0, (i + .5) * 1.45 * d + .15 * d, H) for i in range(4)]; m.ech['fentes'] = enregistre(f'{m.cle}:fentes', c.clip(0, 255).astype(np.uint8)); panneau(m, 'beton', 3., 2.6, (168, 166, 160), 40, ((0., 1.), ()), 5.); m.uni('ombre', (34, 34, 36), 3)
    for f in T:
        long_ = f.L > 40; v0, v1 = f.y0 + 3.4, f.y0 + 6.1; haut = f.union.intersection(rect(-1, v1 if f.y0 < 5 else f.y0, f.L + 1, 99)); base = v1 if f.y0 < 5 else f.y0
        if long_:
            n = 28; u0 = 6.7; S = [rect(u0 + i * 1.45 - .15, v1 + .02, u0 + i * 1.45 + .15, f.y1 - .5) for i in range(n)]; fe = unary_union(S); carrele(m, f, haut.difference(fe), 5.8, 3.25, u0 - .725, base, ['ecailles'], 'enduit', K=0, L=0, O=1)
            for i in range(n): u = u0 + i * 1.45; carrele(m, f, S[i], .3, 3.25, u - .15, base, ['fente'], 'verre', -.22, 0, 0, i, .3)
            P = [[f.p3([x_, y0], w0), f.p3([x_, y0], w1), f.p3([x_, y1], w1), f.p3([x_, y1], w0)] for q in S for x_, y0, y1, w0, w1 in ((q.bounds[0], q.bounds[1], q.bounds[3], 0, -.22), (q.bounds[2], q.bounds[1], q.bounds[3], -.22, 0))]; quads(m, P, cadre_uv(m, 'ombre', .1, .9, .1, .9), 'ombre', 'enduit')
            z = rect(u0 - .725, base, u0 + (n - .5) * 1.45, f.y1 - .5); carrele(m, f, haut.intersection(z), 5.8, 3.25, u0 - .725, base, ['fentes'], 'enduit', K=1, L=1); carrele(m, f, haut.difference(z), 5.8, 3.25, 0, base, ['ecailles'], 'enduit', K=1, L=1)
        else: carrele(m, f, haut, 5.8, 3.25, 0, base, ['ecailles'], 'enduit', K=0, L=1, O=1)
        e = [(base, f.y1, 3.25, ['fentes' if long_ else 'ecailles'], 0.)]; mosaique(m, f'loin_{long_}', e, 5.8, 3, base, f.y1, 10); carrele(m, f, haut, 17.4, f.y1 - base, 0, base, [f'loin_{long_}'], 'enduit', K=2, L=2)
        if f.y0 < 5:
            V = [((6.9, 8.8), (8.5, 10.0)), ((12.6, 13.9), (10.7, 12.4))] if long_ else [((.6, 2.4), (2.1, 3.6)), ((5.3, 7.0), (3.6, 5.1)), ((9.7, 11.3), (11.1, 12.7)), ((14.1, 16.), (12.3, 13.9))]; V = [((a0 + k_ * 8.45, a1 + k_ * 8.45), (b0 + k_ * 8.45, b1 + k_ * 8.45)) for k_ in range(-1 if long_ else 0, 6 if long_ else 1) for (a0, a1), (b0, b1) in V]
            sol = min(sol_sous(f)[2] - .3, f.y0); pl = [poly((b0, sol), (b1, sol), (a1, v0), (a0, v0)).intersection(rect(.05, sol, f.L - .05, v0)) for (a0, a1), (b0, b1) in V]; m.ajouts.append(sculpte(f, [R(rect(0, sol, f.L, v0), -1.6, [R(q, -.1, tex='beton', mat='enduit') for q in pl if not q.is_empty and q.geom_type == 'Polygon'], tex='ombre', mat='enduit')], mappe=m.mappe)); m.ajouts[-1] = m.ajouts[-1].prend(np.abs(m.ajouts[-1].centres()[:, 1] - (sol + v0) / 2) <= (v0 - sol) / 2 + .01); m.ajouts[-1].K[:] = 0; m.ajouts[-1].L[:] = 2
            carrele(m, f, rect(0, v0, f.L, v1), 3., 2.7, 0, v0, ['beton'], 'enduit', .02, 0, 2, O=1)
    f = [f for f in T if abs(f.az - 81) < 4 and f.y0 < 5][0]
    for i, t in enumerate(('BIBLIOTHÈQUE', 'MUNICIPALE', 'DE LYON')): lettres(m, f, 9.1, f.y0 + 30 + 12.4 - i * .92, .5, t, droite=True, w=.12, N=90)
    remplace_murs(m, T); m._F = None; autres(m, T, 20, seuil=.42, amin=.5, simp=.12)


# ===================================================================== musée des Confluences (2014)
def musee_confluences(m):
    """nuage d'inox et cristal de verre : la maquette donne les volumes ; matières d'après la place des photos (verre en haut à gauche, inox en haut à droite, béton ailleurs)"""
    m.taille = 4096; m.dens_mur = 20; m.dens_toit = 13; m.k_eq = .3; m.cible = 200; m.nuit = dict(bas=(.86, .92, 1.0), haut=(.8, .9, 1.0), force=.9); s = m.s
    t = [i for i, p in enumerate(IMGS) if p.endswith('311_BT_2.jpg')]
    if t:
        h, w = pixels(t[0]).shape[:2]; u = s.U.mean(1) / (w, h); k = s.T == t[0]; verre = k & (u[:, 0] < .49) & (u[:, 1] < .385); inox = k & ~verre & ((u[:, 1] < .40) | ((u[:, 0] < .115) & (u[:, 1] < .56)))
        s.M[verre] = IDM['rideau']; s.M[inox] = IDM['metal_toit']; s.M[k & ~verre & ~inox] = IDM['enduit']; s.A[inox] = 12.; s.O[verre] = 0
    autres(m, [f for f in m.F if (s.M[f.idx] != IDM['enduit']).any()], 20, seuil=.42, amin=.6, simp=.15)


# ===================================================================== parc de la Tête d'Or : grandes serres, jardin botanique, pavillons du zoo
class Pan:
    """plan quelconque (versant, pignon) vu comme une façade : u à l'horizontale, v dans la pente"""
    def __init__(p, n, o): p.n = n / np.linalg.norm(n); t = np.cross(UP, p.n); p.t = t / np.linalg.norm(t); p.b = np.cross(p.n, p.t); p.o = o; p.az = np.degrees(np.arctan2(p.n[0], -p.n[2]))
    def p3(p, q, w=0.): q = np.asarray(q, float); return p.o + q[..., :1] * p.t + q[..., 1:2] * p.b + np.asarray(w, float)[..., None] * p.n
    def plan(p, P): d = P - p.o; return np.stack([d @ p.t, d @ p.b], -1)


def verriere(m, idx, toit, mur, l, soubassement, arete='arete', ep=.07, L=2):
    """verrière redessinée : chaque pan de la maquette carrelé de vitrages nets, arêtes en fer, soubassement maçonné sous la cote donnée ; idx = triangles à remplacer"""
    s = m.s; N = s.normales()[idx]; a = s.aires()[idx]; P = s.P[idx]; reste = np.ones(len(idx), bool); reste[a < .05] = False; vus = set()
    while reste.any():
        i = np.nonzero(reste)[0][np.argmax(a[reste])]; w = reste & (N @ N[i] > .996) & (np.abs((P.mean(1) - P[i].mean(0)) @ N[i]) < .25); reste &= ~w
        n = (N[w] * a[w, None]).sum(0); q = P[w].reshape(-1, 3); f = Pan(n, q[np.argmin(q[:, 1])]); z = unary_union([Polygon(x).buffer(.004) for x in f.plan(P[w])]).buffer(-.004).simplify(.05); droit = abs(f.n[1]) < .3
        for g in polys(z):
            if g.area < .3: continue
            if droit: v0 = soubassement - f.o[1]; bas, g_ = g.intersection(rect(-999, -99, 999, v0)), g.intersection(rect(-999, v0, 999, 99))
            else: bas, g_ = None, g
            u0 = g.bounds[0] + ((g.bounds[2] - g.bounds[0]) % l) / 2 - l
            for h in polys(g_): carrele(m, f, h, l, l, u0, (soubassement - f.o[1]) if droit else g.bounds[1], [mur if droit else toit], 'verre', 0., 0, L, 0, 0.)
            for h in (polys(bas) if bas is not None else []):
                if h.area > .05: t = _tri(h); q = Soupe(f.p3(t, np.full(t.shape[:2], .02)), t * 0., None, A=20.); q.P = q.P[:, ::-1] if (q.normales() @ f.n).sum() < 0 else q.P; m.ajoute(m.mappe(q, 'pierre'), 'enduit', None, 0, L)
            c = f.p3(np.array(g_.exterior.coords if g_.geom_type == 'Polygon' else g.exterior.coords), np.zeros(1)); B = []
            for p0, p1 in zip(c[:-1], c[1:]):
                k = tuple(sorted((tuple(np.round(p0 * 2).astype(int)), tuple(np.round(p1 * 2).astype(int)))))
                if np.linalg.norm(p1 - p0) < 1.2 or k in vus: continue
                vus.add(k); e = (p1 - p0) / np.linalg.norm(p1 - p0); v = np.cross(e, f.n) * ep; o = f.n * ep; G = np.array([[p0 + v + o, p1 + v + o], [p0 - v + o, p1 - v + o], [p0 - v - o, p1 - v - o], [p0 + v - o, p1 + v - o]]); q = grille(G, True)
                if (q.normales() * (q.centres() - (p0 + p1) / 2)).sum() < 0: q.P = q.P[:, ::-1]
                q.A[:] = 20; B.append(q)
            if B: m.ajoute(m.mappe(joint(B), arete), 'fer', L=1)
    k = np.zeros(len(m.s), bool); k[idx] = True; m.retire(k)


def parc_tete_or(m):
    """grandes serres du jardin botanique (1865-1881) : seules pièces gardées de la maquette du parc (les pavillons restent aux immeubles ordinaires) ; cinq nefs vitrées redessinées, petites serres en photo"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    m.taille = 2048; m.net = False; m.dens_mur = 24; m.dens_toit = 20; m.k_eq = .3; m.tri = (12000, 2600); m.nuit = dict(bas=(1.0, .8, .55), haut=(1.0, .8, .55), force=.2); s = m.s
    m.uni('pierre', (196, 188, 172), 7); m.uni('arete', (206, 212, 210), 4); k = dict(verre=(74, 92, 90), couleur=(214, 220, 218), stores=0, nuance=.2, d=60)
    tuile(m, 'toit', 2.4, 2.4, lignes_=[(0, .09), (.8, .04), (1.6, .04), (2.4, .09)], meneaux=(.4, .045), **k); tuile(m, 'mur', 2.4, 2.4, lignes_=[(0, .1), (1.2, .06), (2.4, .1)], meneaux=(.6, .06), graine=4, **k)
    _, j = np.unique(np.round(s.P.reshape(-1, 3) * 20).astype(int), axis=0, return_inverse=True); j = j.reshape(-1, 3); n = j.max() + 1; g = connected_components(coo_matrix((np.ones(2 * len(j)), (np.r_[j[:, 0], j[:, 1]], np.r_[j[:, 1], j[:, 2]])), (n, n)), directed=False)[1][j[:, 0]]
    c = s.centres(); i = np.nonzero(g == g[np.argmax(c[:, 1])])[0]; sol = float(relief()(np.array([1731.]), np.array([-1738.]))[0]); verriere(m, i, 'toit', 'mur', 2.4, sol + .75)


# ===================================================================== tour To-Lyon (Dominique Perrault, 2023), absente de la maquette de 2018 : plan OpenStreetMap, hauteurs du laser 2023, dessin d'après les vues de rue de 2023 et 2026
def tour_to_lyon(m):
    """fût de 25 x 50 m et 170 m de haut, socle de dix étages au sud ; trame noire, un étage = une bande de vitrages étroits"""
    m.taille = 2048; m.net = False; m.dens_mur = 26; m.dens_toit = 8; m.k_eq = 0; m.err = (.01, .01); m.tri = (5200, 420); m.nuit = dict(bas=(1.0, .85, .65), haut=(1.0, .9, .75), force=.15)
    s0, H, S, e = -.6, 166.0, 40.0, 3.86; a, b, c, d, ab, cd = (np.array(q) for q in ((2060.5, -204.4), (2110.1, -211.7), (2113.8, -186.7), (2064.2, -179.4), (2115.3, -176.6), (2065.7, -169.3)))
    m.uni('noir', (38, 40, 44), 4); m.uni('toit_', (120, 122, 124), 5); k = dict(meneaux=(1.35, .30), couleur=(38, 40, 44), stores=.30, teinte_store=(150, 158, 160), d=44)
    for i in range(3): tuile(m, f'e{i}', 5.4, e, (92, 110, 118), bandes=[(0, .85, (40, 42, 46)), (3.62, e, (34, 36, 40))], graine=11 + i, **k)
    tuile(m, 'couronne', 5.4, 4.0, (58, 64, 68), bandes=[(0, .5, (36, 38, 42)), (3.6, 4.0, (44, 46, 50))], meneaux=(.68, .2), couleur=(44, 46, 50), d=44, graine=4, stores=0); tuile(m, 'pied', 5.4, 5.0, (34, 40, 46), bandes=[(4.5, 5.0, (30, 32, 35))], meneaux=(2.7, .14), couleur=(30, 32, 35), d=40, graine=5, stores=0)
    def face(p, q, y0, y1, pied=False, haut=False):
        """mur de p à q (sens direct vu du dessus : dehors à droite), étages calés sur le sol"""
        t = (q - p) / np.linalg.norm(q - p); n = np.array([-t[1], 0, t[0]]); f = Pan(n, np.array([p[0], s0, p[1]])); L = np.linalg.norm(q - p); u = float(f.plan(np.array([[q[0], s0, q[1]]]))[0, 0]); g = lambda v0, v1: rect(min(0, u), v0 - s0, max(0, u), v1 - s0); n_ = round(L / 5.4); lx = L / n_; x0 = min(0, u); v = y0
        if pied: carrele(m, f, g(y0, y0 + 10), lx, 5.0, x0, y0 - s0, ['pied'], 'rideau', 0., 0, 2, 7, .5); v = y0 + 10
        r = round((y1 - v) / e); h = (y1 - v) / r
        carrele(m, f, g(v, y1), lx, h, x0, v - s0, ['e0', 'e1', 'e2'], 'rideau', 0., 0, 1, 3, .3); carrele(m, f, g(v, y1), lx * max(1, n_ // 2), h * 4, x0, v - s0, ['loin_'], 'rideau', 0., 2, 2, 3, .3)
        if haut: carrele(m, f, g(y1, y1 + 4), lx, 4.0, x0, y1 - s0, ['couronne'], 'verre', 0., 0, 2, 1, 0.)
        for z in (x0, x0 + L): m.ajoute(m.mappe(barre_(f, z, y0 - s0, y1 + (4 if haut else 0) - s0, .32), 'noir'), 'fer', L=2)
    def barre_(f, u, v0, v1, r): g = boite(-r, 0, -r, r, v1 - v0, r); return Soupe(f.p3(np.stack([g.P[..., 0] + u, g.P[..., 1] + v0], -1), g.P[..., 2]), g.U, None, A=20.)
    x = np.tile(np.concatenate([pixels(m.ech[f'e{i % 3}'])[::4, ::4] for i in range(4)], 0), (1, 5, 1)); m.ech['loin_'] = enregistre(f'{m.cle}:loin_', x)
    for p, q, y0, y1, z in ((b, a, s0, H, 1), (a, d, s0, H, 1), (c, b, s0, H, 1), (d, c, S, H, 0)): face(p, q, y0, y1, bool(z), True)
    for p, q in ((d, cd), (cd, ab), (ab, c)): face(p, q, s0, S, True)
    def dalle(L, y): t = _tri(Polygon(L)); q = Soupe(np.stack([t[..., 0], np.full(t.shape[:2], y), t[..., 1]], -1), t * 0., None, A=20.); q.P = q.P[:, ::-1] if q.normales()[:, 1].sum() < 0 else q.P; m.ajoute(m.mappe(q, 'toit_'), 'toit' if False else 'metal_toit', L=2)
    dalle([a, b, c, d], H + .4); dalle([d, c, ab, cd], S)
    w = (b - a) / np.linalg.norm(b - a); v = (d - a) / np.linalg.norm(d - a)
    for u0, u1, v0, v1 in ((5, 24, 3.5, 21), (27, 37, 6, 19), (39, 46, 5, 20)):                    # locaux techniques en toiture (laser)
        P = [a + w * i + v * j for i, j in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]; g = boite(0, 0, 0, 1, 1, 1); G = g.P.copy(); g.P = np.stack([a[0] + w[0] * (u0 + G[..., 0] * (u1 - u0)) + v[0] * (v0 + G[..., 2] * (v1 - v0)), H + G[..., 1] * 3.7, a[1] + w[1] * (u0 + G[..., 0] * (u1 - u0)) + v[1] * (v0 + G[..., 2] * (v1 - v0))], -1); g.P = g.P if (g.normales() * (g.centres() - g.P.reshape(-1, 3).mean(0))).sum() > 0 else g.P[:, ::-1]; m.ajoute(m.mappe(g, 'noir'), 'fer', L=2)
