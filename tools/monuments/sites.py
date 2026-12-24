"""Ruines à ciel ouvert maillées d'après le laser 2023 (sol à 0,5 m) et la photo aérienne 2023 : amphithéâtre des Trois-Gaules. Même méthode que theatres.py, sans gradins remontés."""
from theatres import *
from ortho import ortho
_p = lambda L, x0, z0, e: [(round(x0 + a * e, 2), round(z0 + b * e, 2)) for a, b in L]
LIEUX = {'amphitheatre_trois_gaules': dict(poly=_p([(136, 336), (240, 342), (412, 352), (416, 402), (447, 440), (449, 540), (446, 640), (408, 688), (386, 712), (250, 716), (112, 713), (46, 690), (6, 655), (6, 612), (66, 588), (136, 578), (150, 505), (166, 462), (122, 372)], -200, -1510, .16))}


def sans_poteaux(H, l=5, seuil=.9):
    """retire ce qui dépasse sans se prolonger dans aucune direction (poteaux, bornes, visiteurs) ; les murs, longs, restent"""
    h = H.astype(np.float32); d = np.eye(l, dtype=np.uint8); K = [np.ones((1, l), np.uint8), np.ones((l, 1), np.uint8), d, d[::-1].copy()]; o = np.max([cv2.morphologyEx(h, cv2.MORPH_OPEN, k) for k in K], 0); return np.where(h - o > seuil, o, h).astype(float)


def site_laser(m, cle, saut=.34, sable=((3, 22), 60)):
    P = Polygon(LIEUX[cle]['poly']); b = P.bounds; from dalles import fenetre; from scipy.ndimage import distance_transform_edt, median_filter
    m.taille = 4096; m.net = False; m.dens_mur = 18; m.k_eq = 0; m.cell = 512; m.err = (.03, .012); m.nuit = dict(bas=(1.0, .74, .44), haut=(1.0, .7, .42), force=.5)
    x0, z0 = int(np.floor(b[0] / 4) * 4) - 4, int(np.floor(b[1] / 4) * 4) - 4; cote = int(np.ceil((max(b[2] - x0, b[3] - z0) + 4) / 4) * 4); H = fenetre(x0, z0, cote, ('sol',))['sol'].astype(float); H[H < -32000] = np.nan; H /= 100; H = H[tuple(distance_transform_edt(np.isnan(H), return_distances=False, return_indices=True))]
    Hm = median_filter(H, 3); H = np.where(np.abs(H - Hm) > 1.2, Hm, H); H = sans_poteaux(H); lis = cv2.bilateralFilter(H.astype(np.float32), 5, .16, 1.0).astype(float); n = H.shape[0]; X, Z = np.meshgrid(x0 + np.arange(n) * .5, z0 + np.arange(n) * .5); M = contains_xy(P, X, Z)
    bord = distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1] * .5; lis = lis + LEVE - (LEVE + .5) * np.clip(1.6 - bord, 0, 1.1) / 1.1; bx, bz = b[0] - 4, b[1] - 4; c_ = max(b[2] - bx, b[3] - bz) + 4
    a = cv2.imread(ortho(bx, bz, c_, .05)); lab = cv2.cvtColor(a.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L = lab[..., 0]; om = (cv2.GaussianBlur(L, (0, 0), 1.2) < 34).astype(np.uint8); om = cv2.morphologyEx(om, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); w = cv2.GaussianBlur(om.astype(np.float32), (0, 0), 2.5); f = cv2.resize(om.astype(np.float32), None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA)
    lp = cv2.resize(L, None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA); g = lambda v, q, s_: cv2.resize(cv2.GaussianBlur(v * q, (0, 0), s_) / np.maximum(cv2.GaussianBlur(q, (0, 0), s_), .05), (L.shape[1], L.shape[0])); ref, lo = g(lp, 1 - f, 4.), g(lp, f, 1.2); lab[..., 0] = L * (1 + (np.clip(ref / np.maximum(lo, 6), 1, 3.) - 1) * w * .8); lab[..., 2] += 5 * w; a = (cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).clip(0, 1) * 255).astype(np.uint8)
    T = enregistre(f'{cle}:photo', a); nat = nature(a); h = cv2.cvtColor(cv2.blur(a, (15, 15)), cv2.COLOR_BGR2HSV); nat[(h[..., 0] >= sable[0][0]) & (h[..., 0] <= sable[0][1]) & (h[..., 1] > sable[1]) & (h[..., 2] > 120)] = 2; e = a.shape[0] / c_; uv = lambda xz: np.stack([(xz[..., 0] - bx) * e, (xz[..., 1] - bz) * e], -1); appareil(m)
    D, Kd, W, Kw = ruines(lis, M, x0, z0, saut=saut); s = quads(D, uv(D[..., [0, 2]]), T, 'pierre', A=28.); inv = s.normales()[:, 1] < 0; s.P[inv] = s.P[inv][:, ::-1]; s.U[inv] = s.U[inv][:, ::-1]; u = uv(D.mean(1)[:, [0, 2]]).astype(int); q = np.repeat(nat[u[:, 1].clip(0, a.shape[0] - 1), u[:, 0].clip(0, a.shape[1] - 1)], 2); s.M[:] = np.choose(q, [IDM['moellon'], IDM['vegetal'], IDM['enduit']]); m.ajoute(s, L=2)
    ce = np.stack([x0 + Kw[:, 1] * .5, z0 + Kw[:, 0] * .5], 1); mi = W[:, :2].mean(1)[:, [0, 2]]; vers = ce - mi; vers /= np.maximum(np.linalg.norm(vers, axis=1, keepdims=True), 1e-6); ax_ = np.where(np.abs(vers[:, 1]) > np.abs(vers[:, 0]), 0, 1)
    L_ = W[..., [0, 2]][np.arange(len(W)), :, ax_]; dep = np.floor(L_.min(1) / 4.8) * 4.8; hb = np.floor((W[..., 1].min(1) + 40) / 4.2) * 4.2 - 40; U = np.stack([(L_ - dep[:, None]).clip(0, 5.55) * 100, (470 - (W[..., 1] - hb[:, None]) * 100).clip(1, 479)], -1)
    w = quads(W, U, m.ech['opus'], 'moellon', A=24.); de = np.repeat(-vers, 2, 0); inv = (w.normales()[:, [0, 2]] * de).sum(1) < 0; w.P[inv] = w.P[inv][:, ::-1]; w.U[inv] = w.U[inv][:, ::-1]; m.ajoute(w.prend(w.aires() > 1e-4), L=2); m.tri = (16000, 2000)


def amphitheatre_trois_gaules(m): site_laser(m, 'amphitheatre_trois_gaules')


def gros_caillou(m):
    """le Gros Caillou de la Croix-Rousse : bloc de quartzite laissé par le glacier ; contour et hauteurs du laser 2023 (cases de 50 cm), grain et cassures déduits"""
    from dalles import fenetre; from scipy.ndimage import gaussian_filter1d, map_coordinates
    m.taille = 1024; m.net = False; m.dens_mur = 150; m.dens_toit = 150; m.k_eq = 0; m.cell = 512; m.err = (.004, .004); m.tri = (2600, 260); m.nuit = dict(bas=(1.0, .8, .56), haut=(1.0, .8, .56), force=.55)
    cx, cz, x0, z0 = 187.4, -1867.75, 180, -1876; Q = fenetre(x0, z0, 16, ('sol', 'autre')); sol = Q['sol'].astype(float) / 100; a = Q['autre'].astype(float); a[a < -32000] = np.nan; s0 = float(np.median(sol[14:19, 12:18])); H = np.where(np.isnan(a), sol, a / 100); r = np.random.default_rng(7)
    h = lambda x, z: map_coordinates(H, [np.atleast_1d(np.asarray(z) - z0) * 2., np.atleast_1d(np.asarray(x) - x0) * 2.], order=1, mode='nearest'); n, k = 72, 26; t = np.linspace(0, 2 * np.pi, n, endpoint=False); ro = np.arange(.4, 2.5, .05)
    R_ = np.array([max([.8, *ro[h(cx + ro * np.cos(u), cz + ro * np.sin(u)) > s0 + .55]]) for u in t]) + .12; R_ = gaussian_filter1d(R_, 2.2, mode='wrap'); P = np.zeros((n, k, 3)); f = np.linspace(0, 1, k)
    for i, u in enumerate(t):
        q = R_[i] * np.sin(f * np.pi / 2) ** .92; x, z = cx + q * np.cos(u), cz + q * np.sin(u); y = gaussian_filter1d(np.maximum(h(x, z), s0 + .9), 2., mode='nearest'); y = s0 - .3 + (y + .06 - s0 + .3) * np.sqrt(np.maximum(1 - (q / R_[i]) ** 5.5, 0)); P[i] = np.stack([x, y, z], 1)
    P[:, 0] = P[:, 0].mean(0); d = P - [cx, s0 + .6, cz]; e = d / np.maximum(np.linalg.norm(d, axis=2, keepdims=True), 1e-6); b = np.zeros((n, k))
    for f_, am in ((1.1, .10), (2.3, .055), (5.1, .024)):                                  # bosses, puis cassures : crêtes franches là où le bruit change de signe
        w = r.normal(0, 1, (3, 5)); v = np.zeros((n, k))
        for j in range(5): v += np.sin((P * (w[:, j] * f_)).sum(2) * 1.9 + j * 1.7)
        b += am * (1 - np.abs(v) / 2.4)
    b[:, 0] = b[:, 0].mean(); P += e * (b * np.clip(f * 5, 0, 1))[..., None]
    g = 512; N = sum(cv2.resize(r.normal(0, 1, (c, c)).astype(np.float32), (g, g), interpolation=cv2.INTER_CUBIC) * w for c, w in ((6, 9), (18, 8), (60, 8), (200, 9))); im = np.stack([124 + N * .92, 134 + N, 140 + N * 1.05], -1); v = np.abs(cv2.resize(r.normal(0, 1, (14, 14)).astype(np.float32), (g, g), interpolation=cv2.INTER_CUBIC)); im *= (1 - .32 * np.exp(-(v / .035) ** 2))[..., None]; m.ech['roche'] = enregistre('gros_caillou:roche', im.clip(0, 255).astype(np.uint8))
    s = grille(P, True); s.A[:] = 38; s = s.prend(s.aires() > 1e-6)
    if (s.normales() * (s.centres() - [cx, s0 + .5, cz])).sum() < 0: s.P = s.P[:, ::-1]
    m.ajoute(m.mappe(s, 'roche'), 'moellon', L=2); print('  bloc de', round(2 * R_.mean(), 1), 'm, sommet à', round(P[..., 1].max() - s0, 2), 'm du sol', round(s0, 2))


def porte_enfants_rhone(m):
    """porte des Enfants du Rhône, grille monumentale du parc de la Tête d'Or : place du plan OpenStreetMap, travées et hauteurs mesurées sur une vue de rue de 2024 (Panoramax) ; volutes et rosaces simplifiées. Vantaux du milieu ouverts, comme le jour"""
    m.taille = 1024; m.net = False; m.dens_mur = 40; m.dens_toit = 40; m.k_eq = 0; m.cell = 512; m.err = (.004, .004); m.tri = (6500, 900); m.nuit = dict(bas=(1.0, .8, .56), haut=(1.0, .8, .56), force=.5)
    m.uni('vert', (24, 58, 48), 4); m.uni('dore', (214, 164, 62), 4); m.uni('verre_', (250, 232, 190), 3); m.uni('socle_', (176, 170, 158), 5)
    a, b = np.array((978.3, -2175.4)), np.array((967.9, -2192.8)); t = (b - a) / np.linalg.norm(b - a); n = np.array((-t[1], t[0])); n = n if n[0] > 0 else -n; y0 = float(relief()(np.array([973.1]), np.array([-2184.1]))[0]); X = lambda u, v, w=0.: np.array([a[0] + t[0] * u + n[0] * w, y0 + v, a[1] + t[1] * u + n[1] * w])
    V, D, G = [], [], []                                                                    # vert, doré, verre
    def fer(p, q, r, ou): # barre carrée d'un point à l'autre
        p, q = np.asarray(p, float), np.asarray(q, float); e = q - p; l = np.linalg.norm(e); e = e / l; c = np.cross(e, UP) if abs(e[1]) < .9 else np.cross(e, [1., 0, 0]); c = c / np.linalg.norm(c) * r; d = np.cross(e, c); g = grille(np.array([[p + c + d, q + c + d], [p - c + d, q - c + d], [p - c - d, q - c - d], [p + c - d, q + c - d]]), True)
        if (g.normales() * (g.centres() - (p + q) / 2)).sum() < 0: g.P = g.P[:, ::-1]
        g.A[:] = 20; g.gros = r >= .033; ou.append(g)
    def pose(g, u, v, w, ou): P = g.P; g.P = np.stack([a[0] + t[0] * (u + P[..., 0]) + n[0] * (w + P[..., 2]), y0 + v + P[..., 1], a[1] + t[1] * (u + P[..., 0]) + n[1] * (w + P[..., 2])], -1); g.P = g.P if (g.normales() * (g.centres() - g.P.reshape(-1, 3).mean(0))).sum() > 0 else g.P[:, ::-1]; ou.append(g)
    def bouton(u, v, r, w=0., k=8): [pose(tour([(0, -r * .5), (r * .75, -r * .4), (r, 0), (r * .75, r * .4), (0, r * .5)], k).bouge(np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0.]])), u, v, w, D)]
    def volute(u, v, r, s_=1, w=0.): z = np.linspace(0, 2.6 * np.pi, 15); q = r * (1 - z / (3.4 * np.pi)); P = [X(u + s_ * k * np.cos(x), v + k * np.sin(x), w) for k, x in zip(q, z)]; [fer(p, q_, .022, D) for p, q_ in zip(P[:-1], P[1:])]
    U = (2.4, 6.7, 12.1, 16.4); solides = []
    for i, u in enumerate(U):                                                             # quatre piliers : cage de fer, guirlande dorée, chapiteau, lanterne
        for du in (-.24, .24):
            for w in (-.24, .24): fer(X(u + du, .5, w), X(u + du, 5.3, w), .045, V)
        pose(boite(-.2, 0, -.2, .2, 4.8, .2), u, .5, 0, V); pose(boite(-.42, 0, -.42, .42, .5, .42), u, 0, 0, V); pose(boite(-.38, 0, -.38, .38, .16, .38), u, 5.3, 0, V); pose(boite(-.3, 0, -.3, .3, .12, .3), u, 5.46, 0, D)
        for w in (-.25, .25):
            for k in range(9): bouton(u, .95 + k * .5, .085 if k % 4 else .16, w, 7)
            volute(u - .1, 1.2, .3, -1, w); volute(u + .1, 1.2, .3, 1, w)
        fer(X(u, 5.58), X(u, 6.35), .05, V); pose(tour([(.05, 0), (.17, .08), (.05, .2)], 10), u, 6.1, 0, D)
        pose(tour([(.14, 0), (.27, .72), (.0, .72)], 6), u, 6.35, 0, G); pose(tour([(.32, 0), (.24, .12), (.12, .34), (.05, .42), (.09, .5), (0, .62)], 8), u, 7.07, 0, D)
        for z in range(6): x = z * np.pi / 3; fer(X(u + .14 * np.cos(x), 6.35, .14 * np.sin(x)), X(u + .27 * np.cos(x), 7.07, .27 * np.sin(x)), .012, V)
    def barreaux(u0, u1, haut, bas=.1, w=0., pas=.14, f=lambda u, w: (u, w), jambe=True):
        N_ = max(2, int(round((u1 - u0) / pas)))
        for k in range(1, N_): u = u0 + (u1 - u0) * k / N_; h = haut(u) if callable(haut) else haut; x, z = f(u, w); fer(X(x, bas, z), X(x, h, z), .013, V)
    for u0, u1 in ((U[0] + .3, U[1] - .3), (U[2] + .3, U[3] - .3)):                         # portes latérales : cadre, soubassement à rosaces, linteau perlé, couronnement
        c = (u0 + u1) / 2
        for v, r in ((.12, .05), (.95, .035), (4.55, .05), (5.05, .06)): fer(X(u0, v), X(u1, v), r, V)
        for u in (u0, c - .04, c + .04, u1): fer(X(u, .1), X(u, 5.05), .04, V)
        barreaux(u0, u1, 4.55); [bouton(u0 + (u1 - u0) * (k + .5) / 8, .53, .15, w) for k in range(8) for w in (-.04, .04)]; [bouton(u0 + (u1 - u0) * (k + .5) / 14, 4.8, .07, w, 6) for k in range(14) for w in (-.05, .05)]
        for d in (-1, 1): q = c + d * (u1 - u0) / 4; [bouton(q, 3.75, .3, w, 12) for w in (-.04, .04)]; volute(q - .12, 3.2, .26, -1); volute(q + .12, 3.2, .26, 1); volute(q, 1.45, .3, d); fer(X(q, 2.), X(q, 3.4), .02, D)
        fer(X(u0 + .5, 5.05), X(u0 + .8, 5.55), .035, V); fer(X(u1 - .5, 5.05), X(u1 - .8, 5.55), .035, V); fer(X(u0 + .8, 5.55), X(u1 - .8, 5.55), .045, V); [volute(c + d * .32, 5.95, .32, d) for d in (-1, 1)]; [volute(c + d * .2, 6.5, .22, d) for d in (-1, 1)]; fer(X(c, 5.55), X(c, 7.0), .03, D); bouton(c, 6.2, .24, 0, 10); bouton(c, 7.05, .13, 0, 8); solides.append((u0, u1))
    u0, u1 = U[1] + .3, U[2] - .3; c, r = (u0 + u1) / 2, (u1 - u0) / 2; arc_ = lambda u: 5.05 + 1.55 * np.sqrt(max(0, 1 - ((u - c) / r) ** 2)); z = np.linspace(-1, 1, 17) * r + c
    for p, q in zip(z[:-1], z[1:]): fer(X(p, arc_(p)), X(q, arc_(q)), .07, V); fer(X(p, arc_(p) - .28), X(q, arc_(q) - .28), .04, V); [bouton((p + q) / 2, (arc_(p) + arc_(q)) / 2 - .14, .07, w, 6) for w in (-.05, .05)]
    [fer(X(u, .0), X(u, 5.05), .06, V) for u in (u0, u1)]; [volute(c + d * .36, 7.05, .36, d) for d in (-1, 1)]; [volute(c + d * .24, 7.75, .26, d) for d in (-1, 1)]; fer(X(c - 1.1, 6.72), X(c + 1.1, 6.72), .05, V); fer(X(c, 6.6), X(c, 8.8), .03, D); bouton(c, 7.35, .28, 0, 10); bouton(c, 8.9, .16, 0, 8)
    for d, g0 in ((1, u0), (-1, u1)):                                                       # vantaux ouverts vers le parc
        o = np.radians(76); f = lambda u, w, g0=g0, d=d: (g0 + d * abs(u - g0) * np.cos(o), .06 + abs(u - g0) * np.sin(o)); h = lambda u, g0=g0: arc_(u) - .34; e = c - d * .03
        for v, rr in ((.12, .045), (.95, .035)): fer(X(*[f(g0, 0)[0], v, f(g0, 0)[1]]), X(*[f(e, 0)[0], v, f(e, 0)[1]]), rr, V)
        for u in (g0 + d * .04, e): x, w = f(u, 0); fer(X(x, .1, w), X(x, h(u), w), .04, V)
        s_ = np.linspace(g0 + d * .04, e, 7); [fer(X(f(p, 0)[0], h(p), f(p, 0)[1]), X(f(q, 0)[0], h(q), f(q, 0)[1]), .035, V) for p, q in zip(s_[:-1], s_[1:])]; barreaux(min(g0, e), max(g0, e), h, f=f)
        x, w = f((g0 + e) / 2, 0); B_ = len(D); [bouton(x, y, rr, w, 10) for y, rr in ((4.1, .3), (.53, .15), (2.4, .12))]
    for L_ in ([(978.3, -2175.4), (977.9, -2172.9), (977.1, -2171.5), (975.1, -2169.6)], [(967.9, -2192.8), (967.4, -2193.4), (965.6, -2193.9), (965.1, -2194.2), (963.7, -2194.0), (962.2, -2193.1)]):   # grilles basses, jusqu'aux piliers
        q = np.array(L_); q = np.r_[[a + t * (U[0] - .3) if q[0, 0] > 975 else a + t * (U[3] + .3)], q]; l = LineString(q); y = lambda p: float(relief()(np.array([p[0]]), np.array([p[1]]))[0]); N_ = int(l.length / .14); P = np.array([l.interpolate(k / N_, True).coords[0] for k in range(N_ + 1)]); Y = np.linspace(y(P[0]), y(P[-1]), len(P)); p3 = lambda k, v: np.array([P[k][0], Y[k] + v, P[k][1]])
        for k in range(N_ + 1): fer(p3(k, .08), p3(k, 3.3 if k % 12 else 3.5), .012 if k % 12 else .035, V)
        for v, r in ((.15, .03), (2.95, .025), (3.3, .03)): K = [*range(0, N_, 4), N_]; [fer(p3(i, v), p3(j, v), r, V) for i, j in zip(K[:-1], K[1:])]
        for k in range(2, N_, 4): g = tour([(0, -.05), (.06, 0), (0, .05)], 6); g.P = g.P + p3(k, 3.12); D.append(g)
        for k in range(0, N_, 8): j = min(N_, k + 8); m.solides = [*getattr(m, 'solides', []), grille(np.array([[p3(k, 0), p3(k, 3.2)], [p3(j, 0), p3(j, 3.2)]]))]
    for u0, u1 in solides: m.solides = [*getattr(m, 'solides', []), grille(np.array([[X(u0, 0), X(u0, 5.)], [X(u1, 0), X(u1, 5.)]]))]
    gros = lambda g: getattr(g, 'gros', False) or np.ptp(g.P.reshape(-1, 3), 0).max() > .9 and g.aires().sum() > .30
    for L_, tex, mat in ((V, 'vert', 'fer'), (D, 'dore', 'or'), (G, 'verre_', 'lumiere')):
        A_, B_ = [g for g in L_ if gros(g) or tex == 'verre_'], [g for g in L_ if not (gros(g) or tex == 'verre_')]
        if A_: m.ajoute(m.mappe(joint(A_), tex), mat, L=2)
        if B_: m.ajoute(m.mappe(joint(B_), tex), mat, L=0)
    print('  porte : pied', round(y0, 2), len(V), 'barres vertes', len(D), 'pièces dorées')

