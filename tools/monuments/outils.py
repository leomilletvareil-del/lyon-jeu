"""Outils de dessin communs aux monuments, en plus de details.py : murs nus repeints, vitraux et portes dessinés, modillons, colonnettes, statues, balustrades, immeubles voisins."""
from details import *
from statues import statue_modelee
from plans import _tri


def nu(zone, tex='pierre', mat='taille', enfants=(), w=0.):
    """mur nu : pierre nette à joints dessinés à la place de la photo (ombres incrustées effacées)"""
    return R(zone, w, enfants, mat=mat, tex=tex)


# --- images dessinées --------------------------------------------------------
def vitrail(m, nom='vitrail', l=1.6, h=8., graine=1, dominante=0, cintre=.12):
    """vitrail inventé : bordure, fond de losanges, médaillons à figures simplifiées, plombs et barlotières"""
    if nom in m.ech: return m.ech[nom]
    e = 40; W, H = int(max(48, l * e)), int(h * e); r = np.random.default_rng(graine)
    pal = np.array([[(150, 60, 24), (190, 96, 36), (36, 34, 168), (60, 130, 214), (70, 120, 60), (196, 200, 206)], [(36, 34, 168), (150, 60, 24), (60, 130, 214), (190, 96, 36), (70, 120, 60), (196, 200, 206)], [(140, 96, 40), (90, 140, 70), (60, 130, 214), (40, 40, 160), (170, 80, 60), (200, 204, 206)]][dominante], float)   # BVR
    a = np.zeros((H, W, 3), np.uint8); a[:] = pal[0]; pas = max(9, W // 7)
    for j in range(-1, H // pas + 2):
        for i in range(-1, W // pas + 2):
            c = pal[0] * r.uniform(.7, 1.25) if (i + j) % 2 else pal[1] * r.uniform(.6, 1.1); x, y = i * pas + (j % 2) * pas // 2, j * pas; cv2.fillConvexPoly(a, np.array([[x, y - pas], [x + pas // 2, y], [x, y + pas], [x - pas // 2, y]]), tuple(int(v) for v in np.clip(c, 0, 255)), cv2.LINE_AA); cv2.polylines(a, [np.array([[x, y - pas], [x + pas // 2, y], [x, y + pas], [x - pas // 2, y]])], True, (14, 14, 14), 1, cv2.LINE_AA)
    R_ = int(W * .36); n = max(1, int(H / (R_ * 2.5)))
    for k in range(n):
        cy = int((k + .5) * H / n); cx = W // 2; cv2.circle(a, (cx, cy), R_, tuple(int(v) for v in pal[3 if k % 2 else 2]), -1, cv2.LINE_AA); cv2.circle(a, (cx, cy), int(R_ * .84), tuple(int(v) for v in pal[0] * .8), -1, cv2.LINE_AA)
        for q in range(1 + (k + graine) % 3):   # personnages : robe, manteau, tête nimbée
            x = int(cx + (q - (k + graine) % 3 / 2) * R_ * .52); b = int(cy + R_ * .68); t = int(cy - R_ * .30); c1 = pal[r.integers(2, 6)] * r.uniform(.8, 1.1); c2 = pal[r.integers(1, 5)] * r.uniform(.8, 1.1); w = int(R_ * .26)
            cv2.fillConvexPoly(a, np.array([[x - w, b], [x - w // 2, t], [x + w // 2, t], [x + w, b]]), tuple(int(v) for v in np.clip(c1, 0, 255)), cv2.LINE_AA); cv2.fillConvexPoly(a, np.array([[x, b], [x - w // 6, t], [x + w // 2, t], [x + w, b]]), tuple(int(v) for v in np.clip(c2, 0, 255)), cv2.LINE_AA)
            cv2.circle(a, (x, int(t - w * .5)), int(w * .72), tuple(int(v) for v in pal[3]), -1, cv2.LINE_AA); cv2.circle(a, (x, int(t - w * .42)), int(w * .42), (150, 180, 214), -1, cv2.LINE_AA); cv2.polylines(a, [np.array([[x - w, b], [x - w // 2, t], [x + w // 2, t], [x + w, b]])], True, (12, 12, 12), 1, cv2.LINE_AA)
        cv2.circle(a, (cx, cy), R_, (12, 12, 12), 2, cv2.LINE_AA); cv2.circle(a, (cx, cy), int(R_ * .84), (12, 12, 12), 1, cv2.LINE_AA)
    b = max(5, W // 11)
    for j in range(0, H, b):
        for x0 in (0, W - b): cv2.rectangle(a, (x0, j), (x0 + b, j + b), tuple(int(v) for v in pal[[2, 3, 5, 4][(j // b + (x0 > 0)) % 4]]), -1); cv2.rectangle(a, (x0, j), (x0 + b, j + b), (12, 12, 12), 1)
    for y in range(0, H, int(.62 * e)): cv2.line(a, (0, y), (W, y), (10, 10, 10), 2)
    a = np.clip(a * (1 + cv2.GaussianBlur(r.normal(0, 1.2, (H, W, 1)).astype(np.float32), (0, 0), 3)[..., None]), 0, 255).astype(np.uint8)
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return m.ech[nom]


def rosace_img(m, nom='rosace', n=12, graine=2):
    """rose : pétales en couronne, plombs"""
    if nom in m.ech: return m.ech[nom]
    W = 420; a = np.full((W, W, 3), 14, np.uint8); r = np.random.default_rng(graine); pal = [(150, 60, 24), (36, 34, 168), (60, 130, 214), (190, 96, 36), (70, 120, 60)]; c = W // 2
    for R0, R1, k in ((.98, .72, n * 2), (.72, .40, n), (.40, .14, n)):
        for i in range(k):
            t0, t1 = 2 * np.pi * i / k, 2 * np.pi * (i + 1) / k; t = np.linspace(t0, t1, 8); p = np.concatenate([np.stack([np.cos(t), np.sin(t)], 1) * R1, np.stack([np.cos(t[::-1]), np.sin(t[::-1])], 1) * R0]) * c * .99 + c; cv2.fillPoly(a, [p.astype(np.int32)], tuple(int(v * r.uniform(.75, 1.2)) for v in pal[(i + int(R0 * 10)) % 5]), cv2.LINE_AA)
            for q in range(3): x = (np.array([np.cos((t0 + t1) / 2), np.sin((t0 + t1) / 2)]) * (R1 + (R0 - R1) * (q + .5) / 3)) * c + c; cv2.circle(a, tuple(x.astype(int)), int(c * (R0 - R1) * .13), tuple(int(v) for v in pal[(i + q) % 5]), -1, cv2.LINE_AA); cv2.circle(a, tuple(x.astype(int)), int(c * (R0 - R1) * .13), (12, 12, 12), 1, cv2.LINE_AA)
            cv2.polylines(a, [p.astype(np.int32)], True, (12, 12, 12), 2, cv2.LINE_AA)
    cv2.circle(a, (c, c), int(c * .14), (60, 130, 214), -1, cv2.LINE_AA); m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return m.ech[nom]


def image_porte(m, nom='porte', couleur=(74, 48, 34), vantaux=2, rangs=4, cols=1, ferrures=False, imposte=0., h=512, w=300):
    """porte à panneaux ; couleur en RVB"""
    if nom in m.ech: return m.ech[nom]
    r = np.random.default_rng(5); c = np.array(couleur[::-1], float); a = np.ones((h, w, 3)) * c; a *= 1 + cv2.GaussianBlur(r.normal(0, 1.4, (h, w)), (0, 0), sigmaX=1.2, sigmaY=22)[..., None] * .5; H0 = int(h * imposte)
    def cad(x0, y0, x1, y1, e, k):
        cv2.rectangle(a, (x0, y0), (x1, y1), tuple(c * .38 * k), 2); cv2.rectangle(a, (x0 + e, y0 + e), (x1 - e, y1 - e), tuple(c * 1.32 * k), 1); a[y0 + 2:y0 + e, x0 + 2:x1 - 1] *= .72; a[y1 - e:y1 - 1, x0 + 2:x1 - 1] *= 1.25; a[y0 + e:y1 - e, x0 + e:x1 - e] *= .93
    for i in range(vantaux):
        x0, x1 = int(w * i / vantaux) + 5, int(w * (i + 1) / vantaux) - 5; cv2.rectangle(a, (x0 - 4, H0 + 2), (x1 + 4, h - 2), tuple(c * .3), 2)
        for j in range(rangs):
            y0, y1 = H0 + (h - H0) * j / rangs + 9, H0 + (h - H0) * (j + 1) / rangs - 9
            for k in range(cols): u0, u1 = x0 + (x1 - x0) * k / cols + 6, x0 + (x1 - x0) * (k + 1) / cols - 6; cad(int(u0), int(y0), int(u1), int(y1), 7, 1.)
        if ferrures:
            for y in (.18, .5, .82): yy = int(H0 + (h - H0) * y); cv2.rectangle(a, (x0, yy - 5), (x1 - 8, yy + 5), (26, 26, 28), -1); [cv2.circle(a, (x, yy), 2, (80, 80, 84), -1) for x in range(x0 + 6, x1 - 8, 14)]
    if H0: a[:H0] = (52, 46, 40); [cv2.line(a, (int(w * k / 6), 0), (int(w * k / 6), H0), tuple(c * .8), 4) for k in range(7)]; cv2.rectangle(a, (0, H0 - 6), (w, H0), tuple(c), -1)
    for s in (-1, 1): cv2.circle(a, (w // 2 + s * 12, int(H0 + (h - H0) * .52)), 5, (70, 130, 160), -1, cv2.LINE_AA)
    a[-26:] *= .8; m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return m.ech[nom]


def verriere_img(m, nom='verriere', cadre=(60, 64, 66), cols=6, rangs=8, w=384, h=512):
    if nom in m.ech: return m.ech[nom]
    r = np.random.default_rng(9); a = np.ones((h, w, 3)) * np.array([58, 50, 44]); a += cv2.GaussianBlur(r.normal(0, 60, (h, w, 1)), (0, 0), 18)[..., None]; c = tuple(cadre[::-1])
    for i in range(cols + 1): cv2.line(a, (int(i * (w - 1) / cols), 0), (int(i * (w - 1) / cols), h), c, 5 if i % 3 == 0 else 3)
    for j in range(rangs + 1): cv2.line(a, (0, int(j * (h - 1) / rangs)), (w, int(j * (h - 1) / rangs)), c, 5 if j % 4 == 0 else 3)
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return m.ech[nom]


# --- ornements ---------------------------------------------------------------
def modillons(m, f, u0, u1, v, h=.5, e=.45, l=.3, pas=.9, tex=None, w=0., L=0, arcs=False):
    """rang de corbeaux sous une corniche, avec petits arcs facultatifs ; v = bas"""
    n = max(1, int(round((u1 - u0) / pas))); p = (u1 - u0) / n; P = [(0, 0), (e * .35, h * .12), (e * .55, h * .45), (e * .95, h * .62), (e, h), (0, h)]; S = []; B = moulure([(-l / 2, 0, 0), (l / 2, 0, 0)], P, bouts=True)
    if (B.normales()[:, 2] * (B.centres()[:, 2] - .01)).sum() < 0: B.P = B.P[:, ::-1]
    for i in range(n + (1 if arcs else 0)):
        u = u0 + (i + (0 if arcs else .5)) * p
        if u < .02 or u > f.L - .02 or not f.union.buffer(.3).contains(Point(u, v + h * .5)): continue
        S.append(m.en_place(B, f, u, v, w))
    if not S: return
    s = joint(S); m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f), L=L)
    if arcs:
        for i in range(n):
            a, b = u0 + i * p + l * .5, u0 + (i + 1) * p - l * .5; r = (b - a) / 2; t = np.linspace(0, np.pi, 7); c = (a + b) / 2
            if c < .1 or c > f.L - .1: continue
            F_ = np.stack([c + r * np.cos(t), v + h * .7 + r * np.sin(t)], 1); top = v + h * .7 + r + .12; poly_ = Polygon(np.vstack([[(b + l * .5, v + h * .7), (b + l * .5, top), (a - l * .5, top), (a - l * .5, v + h * .7)], F_[::-1]])).buffer(0)
            for q in polys(poly_): x = _tri(q); g = Soupe(f.p3(x, np.full(x.shape[:2], w + e * .85)), O=1, A=20.); S2 = m.mappe(g, tex) if tex else m.projette(g, f); m.ajoute(S2, L=L)


def colonnettes(m, f, us, v0, v1, r=.12, w=0., tex='pierre', n=8, ordre=None, L=0):
    """petites colonnes : base, fût, chapiteau à corbeille"""
    h = v1 - v0; s = colonne(h, r, 2 * n, ordre) if ordre else joint([tour([(r * 1.7, 0), (r * 1.7, r * .9), (r * 1.25, r * 1.3), (r * 1.3, r * 1.6), (r, r * 2.), (r * .95, h - r * 3.4), (r * 1.15, h - r * 3.2), (r * .98, h - r * 3.), (r * 1.25, h - r * 1.6), (r * 1.75, h - r * .75), (r * 1.75, h)], n)])
    m.ajoute(m.mappe(joint([m.en_place(s, f, u, v0, w) for u in us]), tex), L=L)


def pose_statue(m, nom, pos, az, h, mat='pierre', tex='pierre', tri=1600, L=0, miroir=False, K=None):
    """statue modelée : pieds à pos, regarde vers l'azimut az (0 = nord, 90 = est)"""
    g = statue_modelee(nom, tri).bouge(e=(-h if miroir else h, h, h)).bouge(roty(np.radians(180 - az)), pos); return m.ajoute(g, mat, tex, L=L, K=K)


def statue_facade(m, nom, f, u, v, h, w=.0, tex='pierre', tri=1600, mat='pierre', L=0, tourne=0., miroir=False): a, n = f.repere(u); az = np.degrees(np.arctan2(n[0], -n[2])); return pose_statue(m, nom, f.p3([u, v], w), az + tourne, h, mat, tex, tri, L, miroir)


def etoile(u, v, r1, r2, n=8, a0=np.pi / 2): t = a0 + np.arange(2 * n) * np.pi / n; r = np.where(np.arange(2 * n) % 2 == 0, r1, r2); return Polygon(np.stack([u + r * np.cos(t), v + r * np.sin(t)], 1))
def quadrilobe(u, v, r): return unary_union([Point(u + dx * r * .5, v + dy * r * .5).buffer(r * .52, 6) for dx, dy in ((0, 1), (1, 0), (0, -1), (-1, 0))])
def trilobe(u0, v0, u1, vs, bulbe=.72):
    """baie à tête trilobée : rectangle jusqu'à vs, resserrement, lobe au sommet"""
    c, r = (u0 + u1) / 2, (u1 - u0) / 2; return unary_union([rect(u0, v0, u1, vs), Point(c - r * .55, vs).buffer(r * .47, 5), Point(c + r * .55, vs).buffer(r * .47, 5), Point(c, vs + r * .75).buffer(r * bulbe, 8)]).buffer(.01)


# --- immeubles voisins compris dans l'emprise ----------------------------------
def sol_sous(f, d=1.2):
    """hauteurs du sol du jeu au pied d'une façade : (gauche, droite, mini, maxi)"""
    hs = relief(); t = np.linspace(.3, max(f.L - .3, .4), 9); P = f.p3(np.stack([t, 0 * t], 1), d); y = hs(P[:, 0], P[:, 2]); return y[0], y[-1], y.min(), y.max()


def voisin(m, f, mur, pas=3.0, etage=3.5, rdc=3.7, l=1.05, h=1.9, volets=None, arcade=None, pierre=None, corniche=True, fen=None):
    """immeuble simple derrière un monument : enduit, fenêtres encadrées, volets, corniche ; part du sol du jeu"""
    fen = fen or image_fenetre(m); vit = image_fenetre(m, 'porte_vitree', (86, 74, 60), 2, 3, .28); g = pixels(m.ech[mur]).reshape(-1, 3).mean(0)[::-1]; pierre = pierre or m.uni('encadre' + mur, tuple(np.clip(g * .5 + np.array((214, 206, 188)) * .5, 0, 225)), 4); a, b, bas, hb = sol_sous(f); b0 = max(f.y0, hb); H = f.y1 - b0
    if volets and 'volet' not in m.ech: m.ech['volet'] = persienne(m, volets)
    if H < 2.6 or f.L < 2: m.sculpte(f, [R(f.union.buffer(.05), .002, tex=mur, mat='enduit')]); return
    n = max(1, int(round((f.L - .9) / pas))); p = (f.L - .9) / n; ne = max(0, int(round((H - rdc - .5) / etage))); et = (H - rdc - .5) / max(ne, 1); inn = f.union.buffer(-.18); C = []
    for i in range(n):
        u = .45 + (i + .5) * p; q = arc(u - .75, b0 + .05, u + .75, b0 + rdc - 1.6, 6) if arcade else rect(u - .6, b0 + .95, u + .6, b0 + 2.9)
        if i % 4 == 1 and not arcade: q = rect(u - .6, b0 + .02, u + .6, b0 + 2.6)
        if H > 3.4 and inn.contains(q): C.append(R(q.buffer(.16, join_style=2), .04, [R(q, -.24, img=vit if (arcade or i % 4 == 1) else fen, mat='verre', tex=pierre)], tex=pierre, bord=False))
        for k in range(ne):
            v = b0 + rdc + k * et + .55; hh = min(h, et - 1.1); q = rect(u - l / 2, v, u + l / 2, v + hh)
            if not inn.contains(q): continue
            C.append(R(q.buffer(.13, join_style=2), .04, [R(q, -.2, img=fen, mat='verre', tex=pierre)], tex=pierre, bord=False))
            if volets and p > 2 * l + .6: C += [R(rect(u + s * (l / 2 + .14), v, u + s * (l / 2 + .14 + l * .52), v + hh), .05, img=m.ech['volet'], mat='bois', bord=False) for s in (-1, 1)]
    m.sculpte(f, [R(f.union.buffer(.05), .002, C, tex=mur, mat='enduit')])
    if corniche and f.union.area > .7 * f.L * (f.y1 - f.y0) and f.L > 3: m.corniche(f, 0, f.L, f.y1 - .42, .42, .38, tex=pierre)


def persienne(m, c=(96, 112, 104)):
    a = np.ones((160, 60, 3)) * np.array(c[::-1], float)
    for y in range(6, 154, 5): a[y] *= .62; a[y + 1] *= .8; a[y + 3] *= 1.12
    a[:, :4] *= 1.1; a[:, -4:] *= .9; a[76:84] = np.array(c[::-1]) * 1.05; return enregistre(f'{m.cle}:volet', a.clip(0, 255).astype(np.uint8))


def voisins(m, F, teintes=((222, 208, 180), (214, 190, 156), (228, 220, 204), (206, 178, 150)), **k):
    """habille une liste de façades ; même teinte pour les murs d'un même corps (hauteur de corniche proche)"""
    vu = []
    for f in F:
        for i, (y, c) in enumerate(vu):
            if abs(y - f.y1) < .35 and np.hypot(*(c - f.centre)[[0, 2]]) < 40: break
        else: vu.append((f.y1, f.centre)); i = len(vu) - 1
        nom = f'enduit{i % len(teintes)}'
        if nom not in m.ech: m.uni(nom, teintes[i % len(teintes)], 5)
        voisin(m, f, nom, **k)


# --- relevé automatique d'une façade bien photographiée ------------------------
def detecte(f, v0, v1, l, seuil=.52, part=.3, ferme=.35, u0=.15, u1=None):
    """axes des baies sombres de largeur voisine de l entre v0 et v1"""
    z = [q.bounds for q in sombre(f, rect(u0, v0, (f.L if u1 is None else u1) - .15, v1), seuil, amin=.06 * l * (v1 - v0), simp=.1, ferme=ferme)]; z.sort(); G = []
    for a, b, c, d in z:
        if G and a < G[-1][2] - .02 * l or G and c - G[-1][0] < 1.25 * l: G[-1] = [G[-1][0], min(b, G[-1][1]), max(c, G[-1][2]), max(d, G[-1][3])]
        else: G.append([a, b, c, d])
    return [(a + c) / 2 for a, b, c, d in G if .5 * l < c - a < 1.6 * l and d - b > part * (v1 - v0)]


def rangee(m, f, cs, v0, v1, l, cintre=0., prof=.34, cadre=.2, sc=.09, front=None, dv=.55, fh=.7, fe=.42, appui=.3, img=None, mat='verre', balustres=0., tex=None):
    """rangée de baies identiques : cadre saillant, baie creusée, appui, fronton 'tri' ou 'arc' ou 'plat'. cintre : 1 plein cintre, sinon flèche en mètres. -> couches à passer à sculpte"""
    C = []
    for u in cs:
        a, b = u - l / 2, u + l / 2; q = arc(a, v0, b, v1 - l / 2, 8) if cintre == 1 else surbaisse(a, v0, b, v1 - cintre, v1) if cintre else rect(a, v0, b, v1); inn = [R(q, -prof, img=img, mat=mat, tex=tex)]
        g = q.buffer(cadre, join_style=2).intersection(rect(a - 9, v0 - (.05 if appui else 0), b + 9, v1 + 9)); C.append(R(g, sc, inn, tex=tex) if cadre else inn[0])
        if appui: m.corniche(f, a - cadre - .1, b + cadre + .1, v0 - .2, .2, appui, bandeau)
        if front == 'plat': m.corniche(f, a - cadre - .18, b + cadre + .18, v1 + dv, .32, fe)
        elif front: fronton(m, f, u, l / 2 + cadre + .2, v1 + dv, fh, fe, arrondi=front == 'arc')
        if balustres: garde_balustres(m, f, a, b, v0 - balustres, balustres, w=.05)
    return C


def garde_balustres(m, f, u0, u1, v, h=.9, w=.1, pas=.27, tex=None, ep=.24):
    """balustrade posée devant une façade, de u0 à u1, pied à v"""
    n = max(1, int(round((u1 - u0) / pas))); B = balustre(h - .3, .085, 6); S = [m.en_place(B, f, u0 + (i + .5) * (u1 - u0) / n, v + .14, w) for i in range(n)]
    for a, b, d in ((0, .14, ep), (h - .16, h, ep + .06)): S.append(moulure(f.chemin(u0, u1, v + a, w - d / 2), [(0, 0), (d, 0), (d, b - a), (0, b - a)]))
    s = joint(S); m.ajoute(m.mappe(s, tex) if tex else m.projette(s, f)); return [R(rect(u0, v, u1, v + h), -.18, tex=tex)]


def colonne_engagee(m, f, us, v0, v1, r, w=0., evase=1.25, chap=None, L=0):
    """fût engagé qui garde la photo de la façade ; chapiteau évasé"""
    h = v1 - v0; k = chap or 2.2 * r
    for u in us: m.demicolonne(f, u, v0, v1, r, w) if False else m.ajoute(m.projette(m.en_place(tour([(r * 1.22, 0), (r * 1.22, .3 * r), (r * 1.05, .55 * r), (r, .7 * r), (r * .9, h - k), (r * 1.0, h - k * .96), (r * .93, h - k * .9), (r * evase, h - .25 * r), (r * evase, h)], 14, secteur=(-.12, np.pi + .12)), f, u, v0, w), f), L=L)


def lignes(m, f, L_, tex=None, bouts=False):
    """bandeaux et corniches : [(v, h, saillie[, 'b'])…]"""
    for q in L_:
        v, h, e = q[:3]
        if f.y0 + .2 < v < f.y1 - .15: m.corniche(f, 0, f.L, v, min(h, f.y1 - v), e, bandeau if len(q) > 3 else corniche_classique, bouts=bouts, tex=tex)


def couronne_murs(m, F, h=.42, e=.38, exclus=(), lmin=2.):
    """corniche au sommet des murs à bord horizontal"""
    ex = {id(f) for f in exclus}
    for f in F:
        if id(f) in ex or f.L < lmin or f.y1 - f.y0 < 3: continue
        l = f.union.intersection(LineString([(0, f.y1 - .12), (f.L, f.y1 - .12)])).length
        if l > .75 * f.L: m.corniche(f, 0, f.L, f.y1 - h, h, e, bouts=False)


def portail(u0, u1, v0, vs, haut, U0, U1, HAUT, prof, n, porte, img, tympan=None, w=.05):
    """portail à voussures ; porte = (a, b, sommet) ; tympan gardé en photo"""
    a, b, t = porte; return voussures(u0, u1, v0, vs, haut, U0, U1, HAUT, prof, n, [R(rect(a, v0, b, t), -prof - .35, img=img, mat='bois')], w)


def remplage(u0, v0, u1, vs, top, n=2, t=None):
    """fenêtre gothique : (contour, vitres) avec lancettes trilobées, rose quadrilobée et écoinçons"""
    W = u1 - u0; t = t or max(.07, W * .042); c = (u0 + u1) / 2; ext = ogive(u0, v0, u1, vs, top); inn = ext.buffer(-t); w = (W - (n + 1) * t) / n; hl = min(vs - v0 - .3, (vs - v0) * .86); L = []
    for i in range(n): a = u0 + t + i * (w + t); L.append(ogive(a, v0 + t, a + w, v0 + hl, v0 + hl + w * .95) if w > .25 else rect(a, v0 + t, a + w, v0 + hl))
    y = v0 + hl + w * .95; r = min(W * .25, (top - y) * .36, (top - vs) * .46); cy = max(y + r * .9, vs + (top - vs) * .30); G = [g.intersection(inn) for g in L]
    if r > .16:
        G += [quadrilobe(c, cy, r * .98)]; pris = unary_union([*[g.buffer(t) for g in L], Point(c, cy).buffer(r + t)]); reste = inn.intersection(rect(u0, v0 + hl * .9, u1, top)).difference(pris).buffer(-.025).buffer(.025); G += [p for p in polys(reste) if p.area > .035]
    return ext, [g for q in G for g in polys(q) if g.area > .02]


def gothique(m, f, cs, v0, top, l, n=2, vs=None, prof=.4, tex='pierre', vit='vitrail', cadre=.2):
    """rangée de fenêtres à remplage en vrai relief -> couches"""
    im = m.ech[vit]; C = []
    for u in cs:
        a, b = u - l / 2, u + l / 2; e, G = remplage(a, v0, b, vs or top - l * .62, top, n); C.append(R(e.buffer(cadre, join_style=2).intersection(rect(a - 5, v0, b + 5, top + 9)), .06, [R(e, -prof, [R(g, -prof - .1, img=im, mat='vitrail', cadre=cadre_vitrail(rect(a, v0, b, top), im)) for g in G], tex=tex)]))
    return C
