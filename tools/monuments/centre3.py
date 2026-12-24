"""Églises de la première mission, tirées des immeubles ordinaires (depuis_ordinaire.py) : façades redessinées d'après la photo aérienne 2018, hauteurs et sol au laser 2023.
La photo est plaquée sur le plan de la corniche : les parties en retrait y paraissent plus hautes d'autant (0,7 à 1,6 m), c'est corrigé ici."""
from outils import *
from ville3 import panneau
from details import garde_corps


def pilastre(m, f, u, v0, v1, l, e, w=0., ordre='corinthien', n=7, tex='pierre', lc=1.36):
    """pilastre plat cannelé : base, fût, chapiteau ; v1 = dessus du chapiteau, e = saillie devant le mur (à w), lc = largeur du chapiteau / largeur du fût"""
    r = l * lc / 2.5; hc = {'corinthien': 2.3, 'ionique': 1.0}[ordre] * r; hb = .42 * l; a, b = v0 + hb, v1 - hc
    c = colonne(hc + 4 * r, r, 14, ordre); c = c.prend((c.centres()[:, 1] > 4 * r + .02) & (c.P[..., 2].max(1) > -.02)); c = c.bouge(e=(1, 1, (e + .16) / (1.3 * r)), t=(0, -4 * r, 0)); m.ajoute(m.mappe(m.en_place(c, f, u, b, w), tex), 'pierre', L=1)
    p = [(-l / 2, 0), (-l / 2, e)]; g = l / (n + .35); k = .22 * g
    for i in range(n): x = -l / 2 + (i + .5 + .175) * g; q = (g - k) / 2; p += [(x - q, e), (x - q * .7, e - q * .62), (x, e - q * .86), (x + q * .7, e - q * .62), (x + q, e)]
    p = np.array(p + [(l / 2, e), (l / 2, 0)]); G = np.stack([np.stack([p[:, 0], np.full(len(p), y), p[:, 1]], 1) for y in (0, b - a)]); s = grille(G).matiere(A=25.)
    if (s.normales()[:, 2]).sum() < 0: s.P = s.P[:, ::-1]
    m.ajoute(m.mappe(m.en_place(s, f, u, a, w), tex), 'pierre', L=0); m.ajoute(m.mappe(m.en_place(boite(-l / 2, 0, 0, l / 2, b - a, e), f, u, a, w), tex), 'pierre', K=1, L=2)
    for y, h, x in ((0, .2, .13), (.2, .12, .05), (.32, .1, .09)): m.ajoute(m.mappe(m.en_place(boite(-l / 2 - x * l, y * l, 0, l / 2 + x * l, (y + h) * l, e + x * l), f, u, v0, w), tex), 'pierre', L=1 if y == 0 else 0)


def facade_nette(m, f, couches):
    """façade entièrement redessinée : la photo (toits d'en face, passants) disparaît à tous les niveaux"""
    m.sculpte(f, couches); m.ajouts[-1].L[:] = 2; m.s.K[f.idx] = 9


def maisons(m, f, d=28, **k):
    """murs voisins tournés vers la même rue que f : enduit et fenêtres à la place de la photo masquée par les toits d'en face"""
    F = [q for q in m.F if q is not f and abs((q.az - f.az + 180) % 360 - 180) < d and q.aire > 12 and q.L > 2 and q.y0 < f.y0 + 3 and not m.s.K[q.idx].any()]
    n = len(m.ajouts); voisins(m, F, **k)
    for a in m.ajouts[n:]: a.L[:] = 2                                                  # visibles à tous les niveaux : la photo est retirée partout
    for q in F: m.s.K[q.idx] = 9
    return F


def pignons(m, F, teinte=(194, 184, 176), nom='platre'):
    """murs de côté que la photo aérienne ne montre pas (elle y plaque les toits voisins, des fenêtres baveuses et des ombres noires) : enduit uni, sans rien y inventer"""
    m.uni(nom, teinte, 6)
    for q in F: facade_nette(m, q, [R(q.union.buffer(.05), .0, tex=nom, mat='enduit')])
    return F


def piedestal(m, f, u0, u1, v0, v1, e, w=0., tex='pierre', base=.5, corn=.42):
    """dé à panneau creusé, socle et corniche"""
    c, l = (u0 + u1) / 2, u1 - u0; q = lambda x0, y0, x1, y1, z, L=1: m.ajoute(m.mappe(m.en_place(boite(x0, y0, 0, x1, y1, z), f, c, v0, w), tex), 'pierre', L=L)
    h = v1 - v0; q(-l / 2, 0, l / 2, h, e, 2); q(-l / 2 - .14, 0, l / 2 + .14, base, e + .14, 2); q(-l / 2 - .08, base, l / 2 + .08, base + .12, e + .08, 0); q(-l / 2 - .1, h - corn, l / 2 + .1, h - corn * .55, e + .1, 0); q(-l / 2 - .2, h - corn * .55, l / 2 + .2, h, e + .2, 2)
    b = .22; [q(x0, y0, x1, y1, e + .045, 0) for x0, y0, x1, y1 in ((-l / 2, base + .12, -l / 2 + b, h - corn), (l / 2 - b, base + .12, l / 2, h - corn), (-l / 2 + b, base + .12, l / 2 - b, base + .12 + b), (-l / 2 + b, h - corn - b, l / 2 - b, h - corn))]


def cadran(m, nom='cadran'):
    """cadran d'horloge blanc à chiffres romains"""
    if nom in m.ech: return m.ech[nom]
    W = 256; a = np.full((W, W, 3), (228, 234, 236), np.uint8); c = W // 2; cv2.circle(a, (c, c), 126, (60, 62, 64), 3, cv2.LINE_AA); cv2.circle(a, (c, c), 118, (150, 154, 156), 1, cv2.LINE_AA); cv2.circle(a, (c, c), 78, (170, 174, 176), 1, cv2.LINE_AA)
    for i, t in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')):
        v = np.zeros((44, 64), np.uint8); (l, h), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_COMPLEX, .72, 2); cv2.putText(v, t, (32 - l // 2, 22 + h // 2), cv2.FONT_HERSHEY_COMPLEX, .72, 255, 2, cv2.LINE_AA); g = i * 30; M = cv2.getRotationMatrix2D((32, 22), -g if g <= 90 or g >= 270 else 180 - g, 1); v = cv2.warpAffine(v, M, (64, 44)); x, y = int(c + 97 * np.sin(np.radians(g))), int(c - 97 * np.cos(np.radians(g))); z = a[y - 22:y + 22, x - 32:x + 32]; k = v[:z.shape[0], :z.shape[1], None] / 255.; z[:] = (z * (1 - k) + np.array((26, 26, 28)) * k).astype(np.uint8)
    for i in range(60): t = np.radians(i * 6); cv2.line(a, (int(c + 118 * np.sin(t)), int(c - 118 * np.cos(t))), (int(c + (112 if i % 5 else 106) * np.sin(t)), int(c - (112 if i % 5 else 106) * np.cos(t))), (40, 40, 42), 1 if i % 5 else 3, cv2.LINE_AA)
    for g, l, e in ((52, 60, 8), (138, 90, 5)): t = np.radians(g); cv2.line(a, (int(c - 18 * np.sin(t)), int(c + 18 * np.cos(t))), (int(c + l * np.sin(t)), int(c - l * np.cos(t))), (22, 22, 24), e, cv2.LINE_AA)
    cv2.circle(a, (c, c), 8, (22, 22, 24), -1, cv2.LINE_AA); m.ech[nom] = enregistre(f'{m.cle}:{nom}', a); return m.ech[nom]


def ellipse(u, v, a, b, n=36): t = np.linspace(0, 2 * np.pi, n, endpoint=False); return Polygon(np.stack([u + a * np.cos(t), v + b * np.sin(t)], 1))


def fronton_triangle(m, f, u0, um, u1, v, haut, e, w, tex, L=0, dent=.55, retrait=0.):
    """corniche horizontale à modillons et deux rampants"""
    modillons(m, f, u0 + .25, u1 - .25, v - .36, .3, e * .75, .24, dent, tex=tex, w=w, L=0); m.corniche(f, u0, u1, v - .1, .62, e, w=w, tex=tex, L=2)
    for a in (u0, u1): m.rampant(f, (a, v + .42), (um, haut), .55, e, w, tex=tex, L=2)


# ===================================================================== Saint-Polycarpe (façade de 1756), rue René-Leynaud
def saint_polycarpe(m):
    m.taille = 2048; m.dens_mur = 34; m.dens_toit = 10; m.cible = 205; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .7, .4), force=.95)
    f = [q for q in m.F if abs(q.az - 167) < 3 and q.L > 20][0]; m.echantillon('pierre', f, 7.7, 31.6, 9.3, 34.6); s0 = 16.0; b = f.y0; w = -1.45; A, B, C_, D, X = 4.04, 6.65, 15.4, 18.0, 11.03
    porte = image_porte(m, 'porte', (92, 66, 46), 2, 4, 1, imposte=0.); fen = image_fenetre(m, 'fen', (206, 200, 186), 2, 5); m.uni('ardoise_', (104, 108, 112), 6); panneau(m, 'bardage', 2.6, 3., (150, 156, 150), 60, (tuple(i / 9 for i in range(10)), ()), 4.)
    # nu du mur 1,45 m derrière le bord du toit (laser), donc tout ce que la photo montre sur le mur y paraît 1,60 m trop haut ; hauteurs contrôlées sur les vues de rue de 2023 et 2025
    aile = [Polygon([(-.1, 41.), (-.1, 29.0), *[(.1 + 2.75 * t, 29.0 + 4.6 * t ** 2.6) for t in np.linspace(0, 1, 9)], (2.85, 41.)]), Polygon([(f.L + .1, 41.), (f.L + .1, 29.0), *[(f.L - .1 - 2.4 * t, 29.0 + 4.6 * t ** 2.6) for t in np.linspace(0, 1, 9)], (f.L - 2.5, 41.)])]
    Z = lambda d: w + d; pi = dict(tex='pierre', mat='taille')
    K = [R(rect(X - 1.9, 29.4, X + 1.9, 34.75), Z(.14), [R(rect(X - 1.18, 30.1, X + 1.18, 34.15), Z(-.42), [R(rond(X, 32.55, 1.0, 36), Z(.10), img=cadran(m), mat='enduit', cadre=(X - 1.0, 31.55, X + 1.0, 33.55), tex='pierre')], img=fen, mat='verre', tex='pierre')], **pi),
         R(rect(X - 2.55, b, X + 2.55, 23.0), Z(.16), [R(rect(X - 1.3, 17.4, X + 1.3, 21.75), Z(-.6), img=porte, mat='bois', tex='pierre')], **pi)]
    for c, l in (((A + B) / 2, 4.6), ((C_ + D) / 2, 4.6)): K.append(R(rect(c - l / 2, b, c + l / 2, 37.6), Z(.12), **pi))
    facade_nette(m, f, [R(f.union.buffer(.05), w, K + [R(z, Z(-2.2), tex='ardoise_', mat='ardoise') for z in aile] + [R(poly((2.4, 40.55), (19.75, 40.55), (X, 44.35)), Z(.1), tex='bardage', mat='bois')], **pi)])
    for u in (A, B, C_, D): pilastre(m, f, u, 18.45, 36.0, 1.65, .34, w + .12); piedestal(m, f, u - 1.05, u + 1.05, s0 - .3, 18.45, .62, w)
    # entablement : architrave à deux bandes, frise, corniche, fronton
    c0, c1 = 2.75, 19.35
    for v, h, e in ((36.0, .55, .62), (36.55, .55, .72)): m.ajoute(m.mappe(m.en_place(boite(c0 - f.L / 2, 0, 0, c1 - f.L / 2, h, e), f, f.L / 2, v, w), 'pierre'), 'pierre', L=2)
    m.corniche(f, c0, c1, 37.1, .26, .86, bandeau, w, tex='pierre', L=1); m.ajoute(m.mappe(m.en_place(boite(c0 - f.L / 2, 0, 0, c1 - f.L / 2, 2.0, .6), f, f.L / 2, 37.36, w), 'pierre'), 'pierre', L=2); fronton_triangle(m, f, c0 - .25, X, c1 + .25, 39.35, 44.4, 1.55, w, 'pierre')
    # bandeau à mi-hauteur, fenêtre de l'horloge, portail
    for a, c in ((-.05, A - 1.0), (B + 1.0, X - 2.7), (X + 2.7, C_ - 1.0), (D + 1.0, f.L + .05), (A + 1.0, B - 1.0), (C_ + 1.0, D - 1.0)):
        if c - a > .3: m.corniche(f, a, c, 27.95, .55, .34, bandeau, w, tex='pierre')
    m.corniche(f, X - 2.05, X + 2.05, 34.7, .34, .5, w=w, tex='pierre', L=1); m.corniche(f, X - 1.75, X + 1.75, 29.45, .28, .55, bandeau, w, tex='pierre', L=1); [m.ajoute(m.mappe(m.en_place(boite(-.16, 0, 0, .16, .55, .42), f, u, 28.9, w), 'pierre'), 'pierre', L=0) for u in (X - 1.35, X + 1.35)]
    m.corniche(f, X - 2.7, X + 2.7, 22.05, .3, .3, bandeau, w, tex='pierre', L=1); fronton(m, f, X, 2.95, 23.4, 1.15, .95, w, arrondi=True, L=1, ep=.34, tex='pierre'); [m.ajoute(m.mappe(m.en_place(boite(-.2, 0, 0, .2, .85, .62), f, u, 22.2, w), 'pierre'), 'pierre', L=0) for u in (X - 1.95, X + 1.95)]
    for s_, mi in ((-1, False), (1, True)): statue_facade(m, 'ange', f, X + s_ * 1.25, 24.5, 1.7, w + .45, 'pierre', 900, tourne=s_ * 12, miroir=mi)
    m.ajoute(m.mappe(m.en_place(tour([(0, 0), (.62, .05), (.78, .3), (.7, .62), (.3, .8), (0, .84)], 20).bouge(np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0.]])).bouge(e=(1, 1.35, .5)), f, X, 26.4, w + .1), 'pierre'), 'pierre', L=0)
    # perron à trois pans, sept marches : seuil à 17,40 m, rue à 16,20 m (laser 2023), forme des vues de rue
    m.uni('marche', (176, 168, 152), 6)
    for i in range(7): m.ajoute(m.mappe(m.en_place(boite(X - 1.95 - .39 * i, s0 - .4, w - .3, X + 1.95 + .39 * i, 17.4 - .171 * i, w + .62 + .42 * i), f, 0, 0, 0), 'marche'), 'taille', L=1 if i else 2)
    cote = lambda q: abs((q.az - f.az + 180) % 360 - 180) >= 28 or q.L < 3.2
    P_ = pignons(m, [q for q in m.F if q is not f and q.y0 < 17 and q.y1 - q.y0 > 5 and q.L > .8 and cote(q)]); vus = {tuple(q.centre.round(1)) for q in P_}
    autres(m, [f, *P_, *[q for q in maisons(m, f) if tuple(q.centre.round(1)) not in vus]], 30, seuil=.45, amin=.5, simp=.12)


# ===================================================================== Saint-Just (façade du début du XVIIIe siècle), rue des Farges
def saint_just(m):
    m.taille = 2048; m.dens_mur = 34; m.dens_toit = 10; m.cible = 200; m.nuit = dict(bas=(1.0, .72, .42), haut=(1.0, .7, .4), force=.9)
    f = [q for q in m.F if abs(q.az - 327) < 3 and q.L > 14 and q.y0 < 83][0]; m.uni('pierre', (204, 188, 166), 7); b, s0, w, X = f.y0, 83.28, -.35, 7.38; U = (1.96, 3.72, 11.06, 12.84)
    porte = image_porte(m, 'porte', (84, 112, 128), 2, 4, 1, imposte=.16); ver = verriere_img(m, 'oculus', (46, 48, 50), 7, 9); m.uni('zinc_', (142, 146, 150), 5)
    Z = lambda d: w + d; pi = dict(tex='pierre', mat='taille')
    K = [R(ellipse(X, 96.15, 2.2, 2.68), Z(.16), [R(ellipse(X, 96.15, 1.98, 2.46), Z(.05), [R(ellipse(X, 96.15, 1.78, 2.26), Z(-.55), img=ver, mat='verre', cadre=(X - 1.8, 93.85, X + 1.8, 98.45), tex='pierre')], **pi)], **pi),
         R(rect(5.0, b, 9.76, 90.1), Z(.22), [R(rect(5.75, b, 9.0, 88.9), Z(.06), [R(rect(5.98, b, 8.78, 88.65), Z(-.62), img=porte, mat='bois', cadre=(5.98, 83.3, 8.78, 88.65), tex='pierre')], **pi)], **pi),
         R(rect(.95, b, 4.75, 99.9), Z(.12), **pi), R(rect(10.05, b, 13.85, 99.9), Z(.12), **pi)]
    facade_nette(m, f, [R(f.union.buffer(.05), w, K, **pi)])
    for u in U: pilastre(m, f, u, 88.55, 99.7, 1.2, .26, w + .12, 'ionique', 0, lc=1.2)            # pilastres lisses (vue de rue 2022)
    for a, c in ((1.1, 4.6), (10.2, 13.7)): piedestal(m, f, a, c, s0 - .4, 88.55, .62, w, base=1.15, corn=.95)
    l = f.L / 2
    for v, h, e in ((99.7, .32, .50), (100.02, .36, .44)): m.ajoute(m.mappe(m.en_place(boite(-l + .7, 0, 0, l - .7, h, e), f, l, v, w), 'pierre'), 'pierre', L=2)
    m.corniche(f, .55, f.L - .55, 100.38, .62, .95, w=w, tex='pierre', L=2)
    for a in (.55, f.L - .55): m.rampant(f, (a, 100.95), (7.74, 102.75), .3, .8, w, tex='zinc_', L=2)
    # auvent de la porte sur consoles, clef sculptée
    m.corniche(f, 4.75, 10.0, 90.15, .95, 1.0, w=w, tex='pierre', L=2)
    for u in (5.4, 9.35): m.ajoute(m.mappe(m.en_place(joint([boite(-.2, 0, 0, .2, 1.35, .3), boite(-.2, .75, .3, .2, 1.35, .72), boite(-.26, 1.28, 0, .26, 1.42, .8)]), f, u, 88.75, w + .2), 'pierre'), 'pierre', L=0)
    m.ajoute(m.mappe(m.en_place(tour([(0, 0), (.42, .05), (.5, .22), (.3, .45), (0, .5)], 16).bouge(np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0.]])).bouge(e=(1.1, .9, .7)), f, X, 89.45, w + .2), 'pierre'), 'pierre', L=0)
    for u0, u1 in ((-.07, .02), (f.L - .02, f.L + .07)): m.ajoute(m.mappe(m.en_place(boite(u0, 82.1, -2.7, u1, 100.3, w), f, 0, 0, 0), 'pierre'), 'taille', L=2)      # retours du corps central, en photo floue dans la maquette
    # croix et pots à feu du fronton ; ailes basses : porte cintrée, bas-relief, corniche, volute, statue. L'aile droite est dans la maquette, la gauche est sa jumelle (vue de rue 2022)
    m.ajoute(m.mappe(m.en_place(croix(1.5, .45, .08), f, 7.74, 102.9, w + .2), 'zinc_'), 'fer', L=1)
    for u in (1.0, f.L - 1.0): m.ajoute(m.mappe(m.en_place(tour([(.34, 0), (.34, .3), (.2, .42), (.36, .9), (.4, 1.15), (.24, 1.35), (.12, 1.7), (0, 1.95)], 14), f, u, 101.35, w + .3), 'pierre'), 'pierre', L=1)
    q = [q for q in m.F if abs(q.az - 328) < 3 and 4 < q.L < 5 and 91 < q.y1 < 92.5]; q = q[0] if q else None; fait = [f]
    if q:
        n0, c, H, dehors = len(m.ajouts), q.L / 2, 91.5, np.sign((q.centre - f.centre) @ f.a); por2 = image_porte(m, 'porte2', (84, 112, 128), 2, 3, 1)
        facade_nette(m, q, [R(q.union.buffer(.05), .0, [R(arc(c - 1.2, b, c + 1.2, 86.4), .12, [R(arc(c - .92, b, c + .92, 86.4), -.35, img=por2, mat='bois', cadre=(c - .92, 83.3, c + .92, 87.4), tex='pierre')], **pi), R(rect(c - 1.25, 88.75, c + 1.25, 90.1), -.08, **pi)], **pi)])
        m.corniche(q, -.05, q.L + .05, 88.05, .32, .3, tex='pierre', L=1); m.corniche(q, -.1, q.L + .35, 90.75, .75, .75, tex='pierre', L=2)
        t = np.linspace(0, 1, 13); e = q.L / 2 + dehors * (q.L / 2 - .7) - dehors * t * (q.L - .5); y = H + 6.2 * t ** 2.6; av, ar = np.stack([np.stack([e, np.full(13, H - .1)], 1), np.stack([e, y], 1)]), .1
        for w0, w1, A_ in ((.12, .12, av), (-.5, -.5, av[::-1])): m.ajoute(m.mappe(grille(np.stack([q.p3(z, np.full(13, w0)) for z in A_])), 'pierre'), 'taille', L=2)
        g = grille(np.stack([q.p3(av[1], np.full(13, -.5)), q.p3(av[1], np.full(13, .3))])); g.P = g.P if (g.normales()[:, 1] > 0).mean() > .5 else g.P[:, ::-1]; m.ajoute(m.mappe(g, 'pierre'), 'taille', L=2)
        statue_facade(m, 'ange', q, q.L / 2 + dehors * (q.L / 2 - .45), H + .1, 2.1, .1, 'pierre', 1200)
        o = f.p3([X, 0]); neufs = m.ajouts[n0:]
        for g in neufs:                                                                  # jumelle : miroir par rapport à l'axe de la façade
            h = g.prend(np.ones(len(g), bool)); h.P = (h.P - 2 * ((h.P - o) @ f.a)[..., None] * f.a)[:, ::-1]; h.U = h.U[:, ::-1]; m.ajouts.append(h)
        fait.append(q)
    P_ = pignons(m, [x for x in m.F if x not in fait and x.y0 < 84 and x.y1 - x.y0 > 5 and x.L > .3 and min(np.hypot(*(x.p3([u, 0]) - f.centre)[[0, 2]]) for u in (0, x.L)) < 19 and (abs((x.az - f.az + 180) % 360 - 180) >= 28 or x.L < 1.2)], (198, 184, 164)); fait += P_
    autres(m, [*fait, *[x for x in maisons(m, f) if x not in fait]], 25, seuil=.45, amin=.5, simp=.12)


def imposte(m, nom='imposte', bois=(196, 202, 200)):
    """demi-rond vitré à rayons"""
    if nom in m.ech: return m.ech[nom]
    W, H = 320, 160; a = np.ones((H, W, 3)) * np.array((60, 54, 48.)); b = tuple(float(x) for x in bois[::-1])
    for i in range(1, 8): t = np.pi * i / 8; cv2.line(a, (W // 2, H), (int(W / 2 + 170 * np.cos(t)), int(H - 170 * np.sin(t))), b, 5, cv2.LINE_AA)
    cv2.ellipse(a, (W // 2, H), (156, 156), 0, 180, 360, b, 9, cv2.LINE_AA); cv2.ellipse(a, (W // 2, H), (52, 52), 0, 180, 360, b, -1, cv2.LINE_AA); cv2.ellipse(a, (W // 2, H), (40, 40), 0, 180, 360, (60, 54, 48), -1, cv2.LINE_AA); a[-9:] = b
    m.ech[nom] = enregistre(f'{m.cle}:{nom}', a.clip(0, 255).astype(np.uint8)); return m.ech[nom]


# ===================================================================== loge du Change (Soufflot, 1747-1750), Vieux Lyon
def temple_change(m):
    m.taille = 2048; m.dens_mur = 40; m.dens_toit = 10; m.cible = 210; m.nuit = dict(bas=(1.0, .74, .44), haut=(1.0, .72, .42), force=1.05)
    f = [q for q in m.F if abs(q.az - 84) < 4 and q.L > 15][0]; w = -.25; Z = lambda d: w + d; m.uni('pierre', (226, 214, 192), 7); m.uni('rose', (218, 196, 172), 7); m.uni('plomb', (146, 152, 156), 5); b = f.y0; s0 = 1.55; pi, ro = dict(tex='pierre', mat='taille'), dict(tex='rose', mat='taille')
    cs = (1.6, 5.47, 9.38, 13.24, 17.14); porte, imp, fen = image_porte(m, 'porte', (170, 184, 186), 2, 4, 1), imposte(m), image_fenetre(m, 'fen', (150, 164, 172), 2, 5); K = []; L_ = f.L
    for u in cs:
        K.append(R(rect(u - 1.75, b - 1, u + 1.75, 7.5), Z(.02), [R(arc(u - 1.62, b - 1, u + 1.62, 5.55), Z(.10), [R(rect(u - 1.36, s0, u + 1.36, 5.5), Z(-.5), img=porte, mat='bois', tex='rose'), R(arc(u - 1.36, 5.5, u + 1.36, 5.55).difference(rect(u - 2, 0, u + 2, 5.5)), Z(-.5), img=imp, mat='verre', tex='rose', cadre=(u - 1.36, 5.5, u + 1.36, 6.91))], **ro)], **ro))
        K.append(R(rect(u - 1.42, 8.8, u + 1.42, 14.4), Z(0.), [R(rect(u - 1.14, 9.55, u + 1.14, 13.72), Z(.10), [R(rect(u - .78, 9.7, u + .78, 13.3), Z(-.32), img=fen, mat='verre', tex='pierre')], **pi)], **pi))
    pr = unary_union([x.poly for x in K]); z = f.union.buffer(.05); K += [R(g, w, **(ro if g.centroid.y < 7.5 else pi)) for g in polys(z.difference(pr)) if g.area > .02]; facade_nette(m, f, K)
    for u in (.46, *[(a + c) / 2 for a, c in zip(cs, cs[1:])], L_ - .46):
        g = colonne(5.55, .37, 16, 'ionique'); g = g.prend(g.centres()[:, 2] > -.12); m.ajoute(m.mappe(m.en_place(g, f, u, 8.9, w + .1), 'pierre'), 'pierre', L=1); piedestal(m, f, u - .5, u + .5, 7.95, 8.9, .5, w, base=.12, corn=.16)
    for u in (.35, *[(a + c) / 2 for a, c in zip(cs, cs[1:])], L_ - .35): m.ajoute(m.mappe(m.en_place(boite(-.3, 0, 0, .3, 6.2, .16), f, u, s0, w), 'rose'), 'pierre', L=2); m.corniche(f, u - .38, u + .38, 5.35, .2, .24, bandeau, w, tex='rose')
    for u in cs:
        m.corniche(f, u - 1.3, u + 1.3, 13.72, .3, .42, w=w, tex='pierre', L=1); garde_balustres(m, f, u - 1.36, u + 1.36, 8.75, .85, w=w + .3, tex='pierre', pas=.24); m.ajoute(m.mappe(m.en_place(joint([boite(-.2, 0, 0, .2, .62, .3), boite(-.26, .56, 0, .26, .7, .36)]), f, u, 6.85, w), 'rose'), 'pierre', L=0)
    m.corniche(f, -.05, L_ + .05, 7.5, .75, .8, w=w, tex='pierre', L=2); m.corniche(f, -.05, L_ + .05, 8.2, .1, .82, bandeau, w, tex='plomb', L=2)
    m.ajoute(m.mappe(m.en_place(boite(-L_ / 2, 0, 0, L_ / 2, .85, .4), f, L_ / 2, 14.45, w), 'pierre'), 'pierre', L=2); m.corniche(f, -.05, L_ + .05, 15.25, .75, 1.0, w=w, tex='pierre', L=2); m.corniche(f, -.05, L_ + .05, 15.98, .1, 1.02, bandeau, w, tex='plomb', L=2); modillons(m, f, .2, L_ - .2, 15.0, .28, .6, .2, .5, tex='pierre', w=w)
    # attique : balustrades et cadran central
    for a, c in ((.5, 7.6), (L_ - 7.6, L_ - .5)): garde_balustres(m, f, a, c, 16.1, 1.05, w=w - .15, tex='pierre', pas=.3)
    m.ajoute(m.mappe(m.en_place(boite(-1.7, 0, -.7, 1.7, 1.75, .05), f, L_ / 2, 16.05, w), 'pierre'), 'pierre', L=2); m.corniche(f, L_ / 2 - 1.85, L_ / 2 + 1.85, 17.7, .3, .4, w=w, tex='pierre', L=1); g = tour([(0, .06), (.62, .06), (.66, 0)], 28).bouge(np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]).T); g = m.en_place(g, f, L_ / 2, 16.95, w + .05); q = f.plan(g.P); g.U = np.stack([(q[..., 0] - L_ / 2 + .66) / 1.32 * 255, (1 - (g.P[..., 1] - 16.29) / 1.32) * 255], -1); g.T[:] = cadran(m); m.ajoute(g, 'enduit', L=1)
    # perron relevé au laser 2023 : palier à 1,55 m, deux avancées, degré de sept marches entre elles
    bas, n_, ua, ub, e0, e1 = .3, 7, L_ * .25, L_ * .74, 2.0, 4.3; m.uni('fer', (44, 48, 50), 3); pt = lambda u, e: f.p3([u, 0], w + e)[[0, 2]]
    for u0, u1, d0, d1 in ((0, L_, -.1, e0), (0, ua, e0, e1), (ub, L_, e0, e1)): m.ajoute(m.mappe(m.en_place(boite(u0, bas - .6, d0, u1, s0, d1), f, 0, 0, w), 'pierre'), 'taille', L=2)
    m.ajoute(m.mappe(marches(pt(ua, e0), pt(ub, e0), f.n[[0, 2]], n_, (s0 - bas) / n_, .33, bas), 'pierre'), 'taille', L=1)
    for q in ([(.1, .3), (.1, e1 - .1), (ua - .12, e1 - .1), (ua - .12, e0)], [(L_ - .1, .3), (L_ - .1, e1 - .1), (ub + .12, e1 - .1), (ub + .12, e0)]): garde_corps(m, [pt(*x) for x in q], lambda p: np.full(len(p), s0), 'barreaux', 1.0, 0, pas=.14)
    autres(m, [f, *maisons(m, f)], 25, seuil=.45, amin=.5, simp=.12)


# ===================================================================== murs peints : la photo de la maquette officielle, telle quelle, sur un mur plat (rien n'y est creusé ni redessiné)
def mur_peint(m, vues):
    """vues = [(azimut, largeur minimale)] des pans peints ; les autres façades sont celles d'un immeuble ordinaire"""
    m.taille = 2048; m.dens_mur = 56; m.dens_toit = 10; m.net = False; m.k_eq = .12; m.cible = 182; m.nuit = dict(bas=(1.0, .86, .66), haut=(1.0, .86, .66), force=.7)
    f = [q for q in m.F if any(abs((q.az - a + 180) % 360 - 180) < 6 and q.L > l for a, l in vues)]; print('  pans peints :', [(round(q.az), round(q.L, 1)) for q in f]); autres(m, f, 25, seuil=.45, amin=.5, simp=.12)
    for i, q in enumerate(f):                                                             # photo prise à l'ombre : éclaircie sans toucher aux teintes, posée à plat à tous les niveaux
        p, M_ = q.photo(.036); p = p.astype(np.float32); Y = p.mean(2, keepdims=True) / 255; p = (p * np.minimum(np.maximum(Y, .02) ** (.68 - 1), 2.6) * 1.06).clip(0, 250).astype(np.uint8); k = (M_ == 0).astype(np.uint8)
        if k.any(): p = cv2.inpaint(p, k, 3, cv2.INPAINT_TELEA) if k.mean() < .2 else p
        facade_nette(m, q, [R(q.union, 0., img=enregistre(f'{m.cle}:peint{i}', p), mat='enduit', cadre=(0, q.y0, q.L, q.y1))])


def mur_canuts(m): mur_peint(m, [(9, 30)])


def fresque_lyonnais(m): mur_peint(m, [(21, 18), (286, 6), (98, 4)])
